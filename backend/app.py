"""FastAPI backend: exposes the /chat endpoint backed by the LangGraph workflow."""

import logging
import os
import uuid

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessage, HumanMessage
from pydantic import BaseModel

import voice
from graph import graph

logger = logging.getLogger("app")
logging.basicConfig(level=logging.INFO)

STANDARD_ERROR_MESSAGE = (
    "Sorry, I am having trouble responding right now. Please try again in a moment."
)

app = FastAPI(title="Swity — Swish Support Assistant")

origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory conversation store, keyed by conversation_id. No persistent memory in
# Iteration 1. Each entry tracks message history plus the conversation's single
# open ticket (if any), so repeat escalations reuse the same ticket.
conversations: dict[str, dict] = {}


class ChatRequest(BaseModel):
    conversation_id: str | None = None
    message: str


class ChatResponse(BaseModel):
    conversation_id: str
    response: str
    escalated: bool
    ticket_id: str | None = None


class TranscribeResponse(BaseModel):
    text: str


class SpeakRequest(BaseModel):
    text: str


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest) -> ChatResponse:
    conversation_id = request.conversation_id or str(uuid.uuid4())
    convo = conversations.get(conversation_id, {"messages": [], "ticket_id": None})

    try:
        result = graph.invoke(
            {
                "messages": convo["messages"] + [HumanMessage(content=request.message)],
                "retrieved_context": "",
                "escalate": False,
                "declined": False,
                "ticket_id": convo["ticket_id"],
            }
        )
    except Exception:
        logger.exception("Chat request failed for conversation %s", conversation_id)
        raise HTTPException(status_code=503, detail=STANDARD_ERROR_MESSAGE)

    conversations[conversation_id] = {
        "messages": result["messages"],
        "ticket_id": result.get("ticket_id"),
    }
    assistant_message = next(
        m for m in reversed(result["messages"]) if isinstance(m, AIMessage)
    )

    return ChatResponse(
        conversation_id=conversation_id,
        response=assistant_message.content,
        escalated=result.get("escalate", False),
        ticket_id=result.get("ticket_id"),
    )


@app.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(audio: UploadFile = File(...)) -> TranscribeResponse:
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload.")

    try:
        text = voice.transcribe(audio_bytes, audio.filename or "recording.webm")
    except Exception:
        logger.exception("Transcription failed")
        raise HTTPException(status_code=503, detail=STANDARD_ERROR_MESSAGE)

    return TranscribeResponse(text=text)


@app.post("/speak")
def speak(request: SpeakRequest) -> StreamingResponse:
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="text must not be empty.")

    stream = voice.synthesize_stream(request.text)
    try:
        # Pull the first chunk before responding, so provider errors still surface
        # as a clean 503 instead of a stream that breaks mid-response.
        first_chunk = next(stream, b"")
    except Exception:
        logger.exception("Speech synthesis failed")
        raise HTTPException(status_code=503, detail=STANDARD_ERROR_MESSAGE)

    def chunks():
        yield first_chunk
        yield from stream

    # Raw 24kHz 16-bit mono PCM — the frontend's streaming player (useSpeechPlayer)
    # is hardcoded to this format.
    return StreamingResponse(chunks(), media_type="audio/pcm")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}

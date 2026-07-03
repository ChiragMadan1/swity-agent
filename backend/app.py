"""FastAPI backend: exposes the /chat endpoint backed by the LangGraph workflow."""

import logging
import os
import uuid

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from langchain_core.messages import AIMessage, HumanMessage
from pydantic import BaseModel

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


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}

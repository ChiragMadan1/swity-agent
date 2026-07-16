"""Voice mode helpers: OpenAI speech-to-text and text-to-speech wrappers."""

import logging
import os
import re
from collections.abc import Iterator

from openai import OpenAI

STT_MODEL = os.getenv("OPENAI_STT_MODEL", "gpt-4o-mini-transcribe")
TTS_MODEL = os.getenv("OPENAI_TTS_MODEL", "gpt-4o-mini-tts")
TTS_VOICE = os.getenv("OPENAI_TTS_VOICE", "nova")

# Biases transcription toward domain vocabulary (brand names, support terms).
STT_PROMPT = (
    "Customer support query for Swish, a 10-minute food delivery app. "
    "May mention orders, refunds, wallets, delivery fees, or the assistant Swity."
)

# Carries Swity's persona into the synthesized voice.
TTS_INSTRUCTIONS = (
    "You are Swity, a warm, upbeat customer support assistant for a food delivery "
    "app. Speak in a friendly, clear tone at a natural conversational pace."
)

# The "(Ticket #SW-XXXXXX)" suffix appended by the escalation node reads fine in a
# chat bubble but sounds wrong spoken aloud.
_TICKET_SUFFIX_RE = re.compile(r"\s*\(Ticket #SW-[0-9A-F]{6}\)\s*$")
_MARKDOWN_MARKERS_RE = re.compile(r"[*_`#]+")

logger = logging.getLogger("voice")

_client = None


def get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI()
    return _client


def clean_for_speech(text: str) -> str:
    """Strip chat-only artifacts (ticket suffix, markdown markers) before synthesis."""
    text = _TICKET_SUFFIX_RE.sub("", text)
    return _MARKDOWN_MARKERS_RE.sub("", text).strip()


def transcribe(audio_bytes: bytes, filename: str) -> str:
    """Transcribe recorded microphone audio into text."""
    result = get_client().audio.transcriptions.create(
        model=STT_MODEL,
        file=(filename, audio_bytes),
        prompt=STT_PROMPT,
    )
    logger.info("Transcribed %d bytes of audio (%s)", len(audio_bytes), STT_MODEL)
    return result.text.strip()


TTS_CHUNK_SIZE = 4096  # ~85ms of audio per chunk at 24kHz 16-bit mono


def synthesize_stream(text: str) -> Iterator[bytes]:
    """Stream synthesized speech as raw PCM chunks (24kHz, 16-bit, mono).

    PCM rather than mp3 so the frontend can play each chunk the moment it
    arrives, instead of waiting for the whole file to be generated and
    downloaded.
    """
    speech_text = clean_for_speech(text)
    logger.info(
        "Synthesizing %d chars of speech (%s, voice=%s)", len(speech_text), TTS_MODEL, TTS_VOICE
    )
    with get_client().audio.speech.with_streaming_response.create(
        model=TTS_MODEL,
        voice=TTS_VOICE,
        input=speech_text,
        instructions=TTS_INSTRUCTIONS,
        response_format="pcm",
    ) as response:
        yield from response.iter_bytes(TTS_CHUNK_SIZE)

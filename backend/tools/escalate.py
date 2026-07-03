"""Escalation tool: records unsupported conversations and notifies a webhook if configured."""

import json
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

import requests

LOG_PATH = Path(__file__).resolve().parent.parent / "escalations.log"

logger = logging.getLogger("escalation")
logging.basicConfig(level=logging.INFO)


def generate_ticket_id() -> str:
    """Generate a short, human-shareable ticket ID for a new escalation."""
    return f"SW-{uuid.uuid4().hex[:6].upper()}"


def escalate(
    question: str,
    conversation: list[dict],
    ticket_id: str,
    title: str,
    conversation_id: str,
    user_id: str,
) -> dict:
    """Log an escalation locally and forward it to a webhook if ESCALATION_WEBHOOK_URL is set."""
    payload = {
        "ticket_id": ticket_id,
        "title": title,
        "question": question,
        "conversation": conversation,
        "conversation_id": conversation_id,
        "user_id": user_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    with LOG_PATH.open("a") as f:
        f.write(json.dumps(payload) + "\n")
    logger.info("Escalated conversation | ticket=%s | title=%s", ticket_id, title)

    webhook_url = os.getenv("ESCALATION_WEBHOOK_URL")
    if webhook_url:
        try:
            requests.post(webhook_url, json=payload, timeout=5)
        except requests.RequestException as exc:
            logger.warning("Failed to deliver escalation webhook: %s", exc)

    return payload

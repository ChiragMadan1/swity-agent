# Swity — A Conversational Support Layer for Swish

> Retrieval-augmented, LangGraph-orchestrated customer support chatbot — built as an independent proof of concept, using [Swish](https://justswish.in) (a 10-minute food delivery company) as the case study.

**Status:** Proof of concept · Local-only · Not affiliated with or endorsed by Swish

---

## Table of contents

- [Background](#background)
- [What it does](#what-it-does)
- [Architecture](#architecture)
- [How a message is processed](#how-a-message-is-processed)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Running the app](#running-the-app)
- [API reference](#api-reference)
- [Key behaviors and nuances](#key-behaviors-and-nuances)
- [Known limitations](#known-limitations)
- [Presentation deck](#presentation-deck)

---

## Background

Most "Help & Support" experiences are a static list of questions someone has to search through, usually at the moment they're least equipped to — a late order, an unclear charge, a refund that hasn't shown up. This project started as a personal exploration of whether a guided conversation, grounded in real FAQ/policy content, could offer a more direct path to an answer than a page of accordions — with a clear signal when something genuinely needs a person.

Swish was chosen as the backdrop because it's a real, well-designed food delivery product with a public FAQ to ground the assistant in. **This is an independent, unofficial project** — built to learn Retrieval-Augmented Generation (RAG) and LangGraph hands-on, and shared as a possible extension of Swish's customer support experience, not a product built by or for Swish. See [`deck/index.html`](deck/index.html) for the write-up this was built alongside, and [`plan.md`](plan.md) for the original design spec.

## What it does

- Answers customer questions **grounded only in a local FAQ** (RAG over ChromaDB) — never from the model's general knowledge.
- Politely **declines** off-topic requests, requests for sensitive/restricted information, and jailbreak/prompt-injection attempts, without ever paging a human for them.
- **Escalates** genuinely unanswerable questions to a human, raising exactly one ticket per conversation, with a short LLM-generated title and a structured webhook payload.
- Maintains multi-turn conversation state with a bounded sliding window, so input tokens don't grow unbounded as a conversation gets longer.
- Fails gracefully — a standard, friendly response on any backend or LLM-provider error, never a raw stack trace or status code shown to the user.

## Architecture

```mermaid
flowchart LR
    User(("User")) --> UI["React Chat UI"]
    UI -- "POST /chat" --> API["FastAPI"]
    API --> Graph["LangGraph Workflow"]
    Graph --> Vector[("ChromaDB<br/>vector store")]
    Graph --> LLM["OpenAI<br/>chat + embeddings"]
    Graph --> Hook["Escalation Webhook"]
    API -- "response, escalated, ticket_id" --> UI
```

Every component above is independently swappable — the vector store, the LLM provider, and the webhook target are all accessed through thin wrappers (`rag.py`, `llm.py`, `tools/escalate.py`).

## How a message is processed

```mermaid
flowchart TD
    START(["START"]) --> RC["Retrieve Context<br/>embed query → similarity search in ChromaDB"]
    RC --> GR["Generate Response<br/>system prompt + FAQ context + last 10 messages → OpenAI"]
    GR --> DEC{"Escalate?"}
    DEC -- "no" --> END1(["END<br/>answered directly"])
    DEC -- "yes, no open ticket yet" --> ESC["Escalate Node<br/>new ticket · LLM writes a title · webhook fires"]
    DEC -- "yes, ticket already open" --> END3(["END<br/>references existing ticket"])
    ESC --> END2(["END<br/>ticket handed to a human"])
```

`declined` (off-topic / sensitive / jailbreak attempts) is enforced independently of what the model reports for `escalate` — `graph.py` never routes a declined message to the escalation node, regardless of the model's own output.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19 + Vite | Fast dev loop, no framework ceremony for a single-page chat widget |
| Styling | Tailwind CSS v4 | Utility-first, CSS-native `@theme` tokens for the brand palette |
| Backend | FastAPI | Async-friendly, typed, auto-generated OpenAPI docs |
| Orchestration | LangChain + LangGraph | Explicit state machine for retrieve → generate → conditionally escalate, instead of nested conditionals |
| LLM | OpenAI (`gpt-4o-mini` by default) | Structured output (tool-calling) for `{response, escalate, declined}` and ticket titles |
| Embeddings | OpenAI `text-embedding-3-small` | Cheap, fast, sufficient for a small FAQ corpus |
| Vector store | ChromaDB | Local, zero-infrastructure, persists to disk |

## Project structure

```
call-center/
├── frontend/
│   ├── src/
│   │   ├── App.jsx                 Chat screen: header, message list, floating input bar
│   │   ├── LandingScreen.jsx        Pre-chat landing screen + Start Chat animation
│   │   ├── TransitionOverlay.jsx     Landing → chat transition (avatar grow + fade)
│   │   ├── ChatMessage.jsx           Message bubble, typewriter effect, ticket widget hookup
│   │   ├── TicketWidget.jsx          Support-ticket card (assignee, call/email actions)
│   │   ├── api.js                    fetch wrapper for POST /chat
│   │   ├── index.css                 Tailwind theme tokens, keyframe animations
│   │   └── assets/                   Brand imagery (avatar, logos, backgrounds)
│   └── public/favicon.png
├── backend/
│   ├── app.py                   FastAPI app, /chat + /health endpoints
│   ├── graph.py                  LangGraph workflow (nodes, routing, escalation)
│   ├── rag.py                    ChromaDB retrieval
│   ├── ingest.py                  FAQ chunking + indexing script
│   ├── llm.py                     LLM wrapper: structured output, sliding window, logging
│   ├── prompts/agent.md           System prompt (persona + grounding + scope rules)
│   ├── tools/escalate.py          Ticket ID generation, webhook + local escalation log
│   ├── data/faq.md                 FAQ + company-info source content
│   ├── chroma/                     Persisted vector index (generated, gitignored)
│   ├── escalations.log             Escalation ticket log (generated, gitignored)
│   └── llm_interactions.log        Per-run LLM request/response log (generated, gitignored)
├── deck/index.html               Project write-up / presentation notes (open directly in a browser)
├── plan.md                       Original design spec
├── requirements.txt
└── README.md
```

## Prerequisites

- Python 3.12+
- Node.js 20+ and npm
- An OpenAI API key (used for both chat completions and embeddings)

## Getting started

### 1. Backend

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp backend/.env.example backend/.env
# edit backend/.env and set OPENAI_API_KEY
```

Index the FAQ into ChromaDB (run once, and again whenever `backend/data/faq.md` changes):

```bash
cd backend
python ingest.py
```

### 2. Frontend

```bash
cd frontend
npm install
```

## Environment variables

Set these in `backend/.env` (copy from `backend/.env.example`):

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | Yes | — | Used for both chat completions and embeddings |
| `OPENAI_CHAT_MODEL` | No | `gpt-4o-mini` | Chat model for grounded responses and ticket titles |
| `OPENAI_EMBEDDING_MODEL` | No | `text-embedding-3-small` | Embedding model for indexing and query time |
| `CHROMA_PERSIST_DIR` | No | `./chroma` | Where the vector index is persisted |
| `ESCALATION_WEBHOOK_URL` | No | *(unset)* | Where escalation payloads are POSTed. If unset, escalations are only logged locally |
| `CORS_ORIGINS` | No | `http://localhost:5173` | Comma-separated list of allowed frontend origins |

## Running the app

Two terminals:

```bash
# Terminal 1 — backend
source .venv/bin/activate
cd backend
uvicorn app:app --reload --port 8000
```

```bash
# Terminal 2 — frontend
cd frontend
npm run dev
```

- Frontend: `http://localhost:5173` (the Vite dev server proxies `/chat` to `http://localhost:8000`)
- Backend health check: `http://localhost:8000/health`
- Interactive API docs: `http://localhost:8000/docs`

## API reference

### `POST /chat`

**Request**

```json
{ "conversation_id": "optional-existing-id", "message": "Where is my refund?" }
```

**Response**

```json
{
  "conversation_id": "uuid",
  "response": "Wallet refunds are usually instant...",
  "escalated": false,
  "ticket_id": null
}
```

`ticket_id` is populated once a conversation has an open ticket (see [Key behaviors](#key-behaviors-and-nuances)).

### `GET /health`

Returns `{"status": "ok"}` — used for basic liveness checking.

## Key behaviors and nuances

- **One ticket per conversation.** The first time a conversation escalates, a ticket ID is generated (`SW-XXXXXX`), a short title is generated by an LLM call, and the escalation webhook fires exactly once. Later turns in the same conversation reference the existing ticket instead of creating a new one.
- **Declines are not escalations.** Off-topic questions, requests for sensitive/restricted data, and jailbreak/prompt-injection attempts are answered with a direct, polite response and never reach the escalation path — enforced in code (`graph.py`), not just by prompt instruction.
- **Bounded context window.** Only the last 10 messages of a conversation are sent to the LLM (`llm.py`), keeping input tokens roughly constant regardless of how long a conversation runs. Full history is still kept for escalation transcripts.
- **Prompt caching-friendly structure.** The system prompt is sent as its own leading, byte-for-byte identical message on every call, so providers that support prompt caching can discount the repeated portion.
- **Every LLM call is logged.** `backend/llm_interactions.log` captures the full request/response payload for every call (chat replies and ticket-title generation), truncated fresh on each app start.
- **Graceful failure.** Any exception inside the LangGraph workflow returns a standard, friendly 503 response — no raw error text or stack trace reaches the frontend.
- **Dummy, clearly-marked placeholders.** The thumbs up/down feedback buttons, the header's menu/profile icons, and the ticket widget's assignee are intentionally non-functional placeholders — see inline comments at each usage site before wiring them to something real.

## Known limitations

Deliberately out of scope for this proof of concept (see `plan.md`):

- No authentication or user accounts — `conversation_id`/`user_id` in the escalation payload are placeholders.
- No persistent storage — conversation history lives in memory and is lost on backend restart.
- No deployment tooling, rate limiting, or monitoring/observability beyond the local log files described above.
- FAQ content is a mix of real, published Swish information and illustrative demo policy text (refund windows, fee structure, etc.) — not verified Swish policy.

## Presentation deck

[`deck/index.html`](deck/index.html) is a single, dependency-light HTML page covering the motivation, architecture, and workflow behind this project — open it directly in a browser.

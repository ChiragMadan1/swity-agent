# AI Customer Support Assistant (RAG MVP)

## Overview

This project is a proof-of-concept AI-powered customer support assistant built for a food delivery application.

The objective is to demonstrate how a traditional static FAQ section can be transformed into a conversational AI experience using Retrieval-Augmented Generation (RAG). The project is intentionally scoped as an MVP modern AI engineering concepts.

This is **not** intended to replace a human support team. Instead, it serves as an intelligent first layer capable of answering frequently asked questions and escalating conversations that require human intervention.

---

# Goals

* Build a conversational customer support experience.
* Answer questions grounded only in the company's FAQ.
* Prevent hallucinations by restricting responses to retrieved context.
* Maintain conversational context across messages.
* Escalate unsupported queries via a webhook.
* Keep the architecture modular enough to extend in future iterations.
* Run everything locally without deployment.

---

# Out of Scope (Iteration 1)

The following are intentionally excluded from the MVP:

* Authentication
* User accounts
* Order tracking APIs
* Real support ticket creation
* Human-in-the-loop workflows
* Long-term memory
* Multi-agent orchestration
* Analytics dashboards
* Production deployment
* Monitoring & observability
* Streaming responses
* Docker/Kubernetes

---

# High-Level Architecture

```text
                 React Frontend
                        │
                        ▼
                  FastAPI Backend
                        │
                        ▼
                 LangGraph Workflow
                        │
          ┌─────────────┴─────────────┐
          │                           │
          ▼                           ▼
   Retrieve FAQ                 Escalation
    (ChromaDB)                   (Webhook)
          │                           │
          └─────────────┬─────────────┘
                        ▼
                   LLM Response
                        │
                        ▼
                   Return Answer
```

---

# User Flow

User enters a question
↓
Conversation history loaded
↓
Query embedding generated
↓
Top-K FAQ chunks retrieved from ChromaDB
↓
Prompt constructed

System Prompt
+
Retrieved Context
+
Conversation History
+
User Query

↓
LLM generates response
↓
If answer is supported
↓

Return response

Else
↓
Escalate via webhook
```

---

# Technology Stack

## Frontend

* React
* Tailwind CSS

Responsibilities:

* Chat interface
* Conversation history
* Display loading state
* Render assistant responses

---

## Backend

* Python 3.12+
* FastAPI

Responsibilities:

* Receive chat requests
* Invoke LangGraph
* Manage conversation state
* Return responses

---

## AI Framework

* LangChain
* LangGraph

Responsibilities:

* Workflow orchestration
* Conversation state
* Retrieval integration
* Escalation routing

---

## LLM

(to be decided.)

Responsibilities:

* Generate grounded responses
* Follow system instructions
* Decide when to escalate

---

## Embeddings

OpenAI Embeddings

Recommended:

* text-embedding-3-small

---

## Vector Database

ChromaDB

Responsibilities:

* Store FAQ embeddings
* Similarity search
* Retrieve relevant context

---

# Project Structure

call-center/

├── frontend/
│
├── backend/
│   ├── app.py
│   ├── graph.py
│   ├── rag.py
│   ├── ingest.py
│   ├── llm.py
│   │
│   ├── prompts/
│   │     agent.md
│   │
│   ├── tools/
│   │     escalate.py
│   │
│   ├── data/
│   │     faq.md
│   │
│   └── chroma/
│
├── README.md
└── requirements.txt
```

---

# FAQ Ingestion Pipeline

Iteration 1 assumes FAQ data already exists. Create demo example.

---

# Retrieval Pipeline

```text
User Query
↓
Generate Query Embedding
↓
Similarity Search
↓
Retrieve Top-K Chunks
↓
Pass Context to LLM


# Prompt Strategy

The assistant should behave consistently across all conversations.

A dedicated `agent.md` prompt file will contain instructions such as:

* You are a customer support assistant.
* Only answer using the provided FAQ context.
* Never invent information.
* Be concise.
* Be polite.
* If the answer is not present in the context, escalate the conversation.
* Never fabricate company policies.

---

# Conversation State

LangGraph will maintain conversation history.

Initial state:

```python
messages

retrieved_context

escalate
```

This allows:

* Follow-up questions
* Context retention
* Better conversational experience

No persistent user memory is required in Iteration 1.

---

# LangGraph Workflow

```text
START

↓

Retrieve Context

↓

Generate Response

↓

Should Escalate?

↓

END
```

---

# Escalation Flow

When the assistant cannot confidently answer a question:

```text
LLM

↓

ESCALATE

↓

Webhook

↓

Return acknowledgement
```

Webhook payload example:

```json
{
  "question": "...",
  "conversation": "...",
  "timestamp": "..."
}
```

For the MVP, the webhook can simply log the request locally.

Future iterations may:

* Create support tickets
* Notify Slack
* Send email
* Trigger human support

---

# Frontend Features

Iteration 1:

* Chat interface
* User input box
* Assistant messages
* Loading indicator
* Scrollable conversation

Not required:

* Authentication
* Typing indicators
* Attachments
* Voice support

---

# API Design

## POST /chat

Request

```json
{
  "conversation_id": "...",
  "message": "Where is my refund?"
}
```

Response

```json
{
  "response": "...",
  "escalated": false
}

# Development Roadmap

## Phase 1

* Set up React frontend
* Set up FastAPI backend
* Configure LangChain & LangGraph
* Connect LLM placeholder
* Create chat endpoint

---

## Phase 2

* Prepare FAQ dataset
* Chunk documents
* Generate embeddings
* Store in ChromaDB

---

## Phase 3

* Build retrieval pipeline
* Generate grounded responses
* Maintain conversation history

---

## Phase 4

* Implement escalation webhook
* Handle unsupported questions
* Display escalation response

---

# Success Criteria

The MVP is considered complete when:

* Users can ask natural-language questions.
* The assistant retrieves relevant FAQ context.
* Responses are grounded in retrieved documentation.
* Multi-turn conversations work correctly.
* Unsupported questions trigger escalation.
* Everything runs locally through a React frontend and FastAPI backend.

---

# Guiding Principles

* Keep the implementation simple.
* Prioritize correctness over feature count.
* Build a clean, extensible architecture.
* Avoid unnecessary abstraction.
* Demonstrate sound AI engineering practices rather than maximizing complexity.

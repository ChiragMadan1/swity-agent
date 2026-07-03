"""LangGraph workflow: retrieve FAQ context, generate a grounded response, escalate if needed."""

from typing import Annotated, TypedDict

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage
from langgraph.graph import END, StateGraph
from langgraph.graph.message import add_messages

from llm import generate_reply, summarize_for_ticket
from rag import retrieve
from tools.escalate import escalate as escalate_webhook
from tools.escalate import generate_ticket_id

# No auth/accounts in this iteration (see plan.md) — these stand in for the
# identifiers a real deployment would pull from the session.
DUMMY_CONVERSATION_ID = "conv_demo_00001"
DUMMY_USER_ID = "user_demo_00001"


class ConversationState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    retrieved_context: str
    escalate: bool
    declined: bool
    ticket_id: str | None


def _last_user_message(messages: list[BaseMessage]) -> str:
    return next(m.content for m in reversed(messages) if isinstance(m, HumanMessage))


def retrieve_context(state: ConversationState) -> dict:
    context = retrieve(_last_user_message(state["messages"]))
    return {"retrieved_context": context}


def generate_response(state: ConversationState) -> dict:
    reply = generate_reply(
        state["messages"], state["retrieved_context"], ticket_id=state.get("ticket_id")
    )
    return {
        "messages": [AIMessage(content=reply.response)],
        # Declined questions (off-topic, sensitive, jailbreak attempts) are never
        # escalated, regardless of what the model set escalate to.
        "escalate": reply.escalate and not reply.declined,
        "declined": reply.declined,
    }


def _messages_as_json(messages: list[BaseMessage]) -> list[dict]:
    return [
        {"role": "user" if isinstance(m, HumanMessage) else "assistant", "content": m.content}
        for m in messages
    ]


def escalate_node(state: ConversationState) -> dict:
    if state.get("ticket_id"):
        # This conversation already has an open ticket — don't file a second one.
        return {}

    ticket_id = generate_ticket_id()
    title = summarize_for_ticket(state["messages"])

    escalate_webhook(
        question=_last_user_message(state["messages"]),
        conversation=_messages_as_json(state["messages"]),
        ticket_id=ticket_id,
        title=title,
        conversation_id=DUMMY_CONVERSATION_ID,
        user_id=DUMMY_USER_ID,
    )

    # Annotate the just-generated response with the new ticket ID. Reusing the same
    # message id makes the add_messages reducer replace it in place instead of
    # appending a duplicate.
    last_response = state["messages"][-1]
    annotated_response = AIMessage(
        content=f"{last_response.content}\n\n(Ticket #{ticket_id})",
        id=last_response.id,
    )
    return {"ticket_id": ticket_id, "messages": [annotated_response]}


def should_escalate(state: ConversationState) -> str:
    return "escalate" if state.get("escalate") else END


def build_graph():
    workflow = StateGraph(ConversationState)
    workflow.add_node("retrieve_context", retrieve_context)
    workflow.add_node("generate_response", generate_response)
    workflow.add_node("escalate", escalate_node)

    workflow.set_entry_point("retrieve_context")
    workflow.add_edge("retrieve_context", "generate_response")
    workflow.add_conditional_edges(
        "generate_response", should_escalate, {"escalate": "escalate", END: END}
    )
    workflow.add_edge("escalate", END)

    return workflow.compile()


graph = build_graph()

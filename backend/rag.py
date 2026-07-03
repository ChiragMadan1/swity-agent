"""Retrieval pipeline: embeds queries and fetches relevant FAQ chunks from ChromaDB."""

import os

from langchain_chroma import Chroma
from langchain_openai import OpenAIEmbeddings

PERSIST_DIR = os.getenv("CHROMA_PERSIST_DIR", "./chroma")
EMBEDDING_MODEL = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small")
COLLECTION_NAME = "faq"

_vectorstore = None


def get_vectorstore() -> Chroma:
    global _vectorstore
    if _vectorstore is None:
        embeddings = OpenAIEmbeddings(model=EMBEDDING_MODEL)
        _vectorstore = Chroma(
            collection_name=COLLECTION_NAME,
            embedding_function=embeddings,
            persist_directory=PERSIST_DIR,
        )
    return _vectorstore


def retrieve(query: str, k: int = 4) -> str:
    """Return the top-k most relevant FAQ chunks for a query, joined into one context string."""
    results = get_vectorstore().similarity_search(query, k=k)
    if not results:
        return ""
    return "\n\n---\n\n".join(doc.page_content for doc in results)

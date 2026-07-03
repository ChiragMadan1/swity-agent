"""Chunks backend/data/faq.md by section and indexes it into ChromaDB.

faq.md mixes heading levels: "#" for top-level company/product sections, "##" for
subsections and individual Q&A entries, and "###" for FAQ category labels. Every
level is split on, headers are kept in the chunk text (not stripped to metadata
only) so each chunk is self-describing both for embedding and for what the LLM
sees when it's retrieved, and pure-header chunks (e.g. a "###" category label
with no body text before the next heading) are merged into the chunk that
follows instead of being indexed as their own near-empty entry.

Run once (or whenever the FAQ changes):
    python ingest.py
"""

import re
from pathlib import Path

from dotenv import load_dotenv
from langchain_core.documents import Document
from langchain_text_splitters import MarkdownHeaderTextSplitter

from rag import get_vectorstore

load_dotenv()

DATA_PATH = Path(__file__).parent / "data" / "faq.md"

HEADERS_TO_SPLIT_ON = [("#", "h1"), ("##", "h2"), ("###", "h3")]
HORIZONTAL_RULE_RE = re.compile(r"^-{3,}$", re.MULTILINE)


def _merge_header_only_chunks(chunks: list[Document]) -> list[Document]:
    """Fold chunks with no body text (just a heading) into the chunk that follows."""
    merged = []
    carry = ""
    for chunk in chunks:
        body_lines = [
            line for line in chunk.page_content.splitlines() if not line.strip().startswith("#")
        ]
        has_body = any(line.strip() for line in body_lines)
        if not has_body:
            carry += chunk.page_content + "\n"
            continue
        if carry:
            chunk.page_content = carry + chunk.page_content
            carry = ""
        merged.append(chunk)
    if carry.strip():
        merged.append(Document(page_content=carry.strip()))
    return merged


def load_faq_chunks() -> list[Document]:
    text = DATA_PATH.read_text()
    splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=HEADERS_TO_SPLIT_ON, strip_headers=False
    )
    chunks = splitter.split_text(text)
    chunks = _merge_header_only_chunks(chunks)

    for chunk in chunks:
        chunk.page_content = HORIZONTAL_RULE_RE.sub("", chunk.page_content).strip()

    return [c for c in chunks if c.page_content]


def main():
    chunks = load_faq_chunks()
    vectorstore = get_vectorstore()

    # Reset the collection so re-running ingest.py doesn't duplicate entries.
    existing_ids = vectorstore.get()["ids"]
    if existing_ids:
        vectorstore.delete(ids=existing_ids)

    vectorstore.add_documents(chunks)
    print(f"Indexed {len(chunks)} FAQ chunks into ChromaDB.")


if __name__ == "__main__":
    main()

import re
import faiss
import numpy as np


class Store:
    """In-memory application state (documents, chunks, FAISS index, run history)."""

    def __init__(self):
        self.documents = {}
        self.chunks = []
        self.chunk_by_id = {}
        self.embeddings = None
        self.index = None
        self.settings = {"chunk_size": 800, "overlap": 150}
        self.build_info = None
        self.stale = False
        self.runs = []
        self.uploads = 0

    def chunk_count(self, doc_id):
        return sum(1 for c in self.chunks if c["doc_id"] == doc_id) if self.index is not None else None

    def build(self, chunks, vectors):
        self.chunks = chunks
        self.chunk_by_id = {c["id"]: c for c in chunks}
        self.embeddings = vectors
        self.index = faiss.IndexFlatIP(vectors.shape[1])
        self.index.add(vectors)
        self.stale = False

    def search(self, query_vec, k, doc_id=None):
        """Return [(chunk, cosine_score)] sorted best-first."""
        if self.index is None:
            raise RuntimeError("The index has not been built yet. Build it in Document Studio.")
        fetch = len(self.chunks) if doc_id else min(k, len(self.chunks))
        scores, ids = self.index.search(query_vec.reshape(1, -1), fetch)
        out = []
        for s, i in zip(scores[0], ids[0]):
            if i < 0:
                continue
            c = self.chunks[i]
            if doc_id and c["doc_id"] != doc_id:
                continue
            out.append((c, float(s)))
        return out[:k]


STOP = set("the a an and or of to in on for is are was were be by with as at from that this it its what which who how why when".split())


def terms(text):
    return [w for w in re.findall(r"[a-zA-Z0-9]+", text.lower()) if len(w) > 2 and w not in STOP]


def keyword_search(query, chunks, k, doc_id=None):
    """Plain keyword baseline: counts exact query-word matches (no meaning involved)."""
    q = set(terms(query))
    scored = []
    for c in chunks:
        if doc_id and c["doc_id"] != doc_id:
            continue
        words = terms(c["text"])
        matched = sorted(q.intersection(words))
        if matched:
            scored.append((c, sum(words.count(m) for m in matched), matched))
    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:k]


store = Store()

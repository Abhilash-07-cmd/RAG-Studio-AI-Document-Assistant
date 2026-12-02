from services.vector_store import store


def _avg(values):
    values = [v for v in values if v is not None]
    return round(sum(values) / len(values), 1) if values else None


def collect():
    """Aggregate real numbers only. Anything missing is returned as None (UI shows 'unavailable')."""
    docs = list(store.documents.values())
    runs = store.runs
    per_run = []
    for i, r in enumerate(runs, start=1):
        st = r["stages"]
        retrieval = sum(st.get(k, {}).get("duration_ms", 0) for k in ("query_embedding", "vector_search"))
        u = r.get("usage") or {}
        per_run.append({
            "n": i, "question": r["question"], "ok": r["ok"], "not_found": r.get("not_found", False),
            "retrieval_ms": round(retrieval, 1) if "vector_search" in st else None,
            "llm_ms": st.get("gemini", {}).get("duration_ms"),
            "total_ms": r["total_ms"],
            "prompt_tokens": u.get("prompt_tokens"), "output_tokens": u.get("output_tokens"),
            "total_tokens": u.get("total_tokens"),
            "scores": [s["score"] for s in r.get("sources", [])],
        })
    tokens = [p["total_tokens"] for p in per_run if p["total_tokens"] is not None]
    return {
        "uploaded_pdfs": len(docs),
        "pages": sum(d["page_count"] for d in docs),
        "characters": sum(d["characters"] for d in docs),
        "chunks": len(store.chunks) if store.index is not None else None,
        "embeddings": int(store.embeddings.shape[0]) if store.embeddings is not None else None,
        "questions": len(runs),
        "avg_retrieval_ms": _avg([p["retrieval_ms"] for p in per_run]),
        "avg_llm_ms": _avg([p["llm_ms"] for p in per_run]),
        "avg_total_ms": _avg([p["total_ms"] for p in per_run]),
        "total_tokens": sum(tokens) if tokens else None,
        "build": store.build_info,
        "runs": per_run,
    }

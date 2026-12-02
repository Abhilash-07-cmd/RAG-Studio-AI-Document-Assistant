import json
import time
import uuid
import numpy as np
import config
from services import embedding_service, gemini_service
from services.vector_store import store

STAGES = ["question", "query_embedding", "vector_search", "retrieved_chunks",
          "context", "gemini", "answer"]


def sse(event, data):
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


def _public(chunk, score=None, n=None):
    d = {k: chunk[k] for k in ("id", "filename", "page_start", "page_end", "text", "index")}
    if score is not None:
        d["score"] = round(score, 4)
    if n is not None:
        d["n"] = n
    return d


def run_rag(question, top_k, doc_id=None):
    """Execute the 7 stages for real and yield an SSE event at every boundary."""
    run = {"id": uuid.uuid4().hex[:10], "question": question, "stages": {},
           "started_at": time.time(), "ok": True}
    ctx = {"question": question, "top_k": top_k, "doc_id": doc_id}

    def s_question(c):
        q = c["question"].strip()
        if not q:
            raise ValueError("The question is empty.")
        c["question"] = q
        return {"raw": c["question"]}, {"question": q, "characters": len(q)}

    def s_embed(c):
        vec = embedding_service.embed([c["question"]])[0]
        c["qvec"] = vec
        return ({"text": c["question"], "model": config.EMBED_MODEL},
                {"dimension": int(vec.shape[0]), "norm": round(float(np.linalg.norm(vec)), 4),
                 "preview": [round(float(v), 4) for v in vec[:12]]})

    def s_search(c):
        hits = store.search(c["qvec"], c["top_k"], c["doc_id"])
        c["hits"] = hits
        return ({"top_k": c["top_k"], "index_size": len(store.chunks), "metric": "cosine (inner product)"},
                {"results": [{"chunk_id": h[0]["id"], "score": round(h[1], 4)} for h in hits]})

    def s_retrieved(c):
        c["sources"] = [_public(ch, sc, i + 1) for i, (ch, sc) in enumerate(c["hits"])]
        return {"chunk_ids": [s["id"] for s in c["sources"]]}, {"chunks": c["sources"]}

    def s_context(c):
        blocks = [f"[{s['n']}] (file: {s['filename']}, page {s['page_start']})\n{s['text']}"
                  for s in c["sources"]]
        context = "\n\n".join(blocks)
        c["prompt"] = (
            "You are a document assistant. Answer the question using ONLY the context below.\n"
            "Cite the sources you use as [1], [2], etc. Use Markdown.\n"
            f'If the answer is not in the context, reply exactly: "{config.NOT_FOUND_TEXT}"\n\n'
            f"CONTEXT:\n{context}\n\nQUESTION: {c['question']}\n\nANSWER:")
        return {"chunks_used": len(blocks)}, {"context_chars": len(context), "prompt": c["prompt"]}

    def s_gemini(c):
        text, usage = gemini_service.generate(c["prompt"])
        c["raw"], c["usage"] = text, usage
        return {"model": config.GEMINI_MODEL, "prompt_chars": len(c["prompt"])}, \
               {"characters": len(text), "usage": usage}

    def s_answer(c):
        not_found = c["raw"].startswith(config.NOT_FOUND_TEXT[:30])
        c["not_found"] = not_found
        return {"raw_chars": len(c["raw"])}, {"answer": c["raw"], "not_found": not_found}

    steps = [s_question, s_embed, s_search, s_retrieved, s_context, s_gemini, s_answer]
    yield sse("run_start", {"run_id": run["id"], "stages": STAGES})

    for name, fn in zip(STAGES, steps):
        yield sse("stage_start", {"stage": name})
        t0 = time.perf_counter()
        try:
            inp, out = fn(ctx)
        except Exception as e:  # report honestly, stop the run
            ms = round((time.perf_counter() - t0) * 1000, 1)
            run["stages"][name] = {"status": "error", "error": str(e), "duration_ms": ms}
            run["ok"] = False
            yield sse("stage_error", {"stage": name, "message": str(e), "duration_ms": ms})
            break
        ms = round((time.perf_counter() - t0) * 1000, 1)
        run["stages"][name] = {"status": "done", "input": inp, "output": out, "duration_ms": ms}
        yield sse("stage_end", {"stage": name, "input": inp, "output": out, "duration_ms": ms})

    run["total_ms"] = round((time.time() - run["started_at"]) * 1000, 1)
    run["answer"] = ctx.get("raw") if run["ok"] else None
    run["not_found"] = ctx.get("not_found", False)
    run["sources"] = ctx.get("sources", [])
    run["usage"] = ctx.get("usage")
    store.runs.append(run)
    yield sse("run_end", run)

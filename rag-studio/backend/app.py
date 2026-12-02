import os
import time
import uuid
from flask import Flask, request, jsonify, send_file, Response, stream_with_context
from flask_cors import CORS

import config
from services import pdf_service, chunk_service, embedding_service, pipeline, metrics
from services.vector_store import store, keyword_search

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024
CORS(app)


@app.errorhandler(Exception)
def handle_error(e):
    code = getattr(e, "code", 500)
    return jsonify({"error": str(getattr(e, "description", e))}), code if isinstance(code, int) else 500


def doc_public(d, with_pages=False):
    out = {k: d[k] for k in ("id", "filename", "size_bytes", "page_count", "characters", "processing_ms")}
    out["chunk_count"] = store.chunk_count(d["id"])
    if with_pages:
        out["pages"] = d["pages"]
    return out


def chunk_public(c):
    return {k: v for k, v in c.items()}


def index_status():
    return {
        "built": store.index is not None, "stale": store.stale,
        "model": config.EMBED_MODEL, "gemini_model": config.GEMINI_MODEL,
        "gemini_configured": bool(config.GEMINI_API_KEY),
        "chunks": len(store.chunks) if store.index is not None else 0,
        "dimension": int(store.embeddings.shape[1]) if store.embeddings is not None else None,
        "settings": store.settings, "build": store.build_info,
    }


@app.get("/api/status")
def status():
    return jsonify(index_status())


# ---------- documents ----------
@app.post("/api/documents")
def upload():
    f = request.files.get("file")
    if not f or not f.filename.lower().endswith(".pdf"):
        return jsonify({"error": "Please upload a PDF file."}), 400
    doc_id = uuid.uuid4().hex[:8]
    path = os.path.join(config.UPLOAD_DIR, f"{doc_id}.pdf")
    f.save(path)
    t0 = time.perf_counter()
    try:
        pages = pdf_service.extract_pages(path)
    except Exception as e:
        os.remove(path)
        return jsonify({"error": f"Could not read this PDF: {e}"}), 422
    chars = sum(len(p["text"]) for p in pages)
    if chars == 0:
        os.remove(path)
        return jsonify({"error": "No extractable text found. Scanned PDFs need OCR, which this app does not do."}), 422
    doc = {"id": doc_id, "filename": f.filename, "size_bytes": os.path.getsize(path), "path": path,
           "pages": pages, "page_count": len(pages), "characters": chars,
           "processing_ms": round((time.perf_counter() - t0) * 1000, 1)}
    store.documents[doc_id] = doc
    store.stale = True
    store.uploads += 1
    return jsonify(doc_public(doc, with_pages=True)), 201


@app.get("/api/documents")
def list_docs():
    return jsonify([doc_public(d) for d in store.documents.values()])


@app.get("/api/documents/<doc_id>")
def get_doc(doc_id):
    d = store.documents.get(doc_id)
    return (jsonify(doc_public(d, with_pages=True)) if d else (jsonify({"error": "Document not found"}), 404))


@app.get("/api/documents/<doc_id>/pdf")
def get_pdf(doc_id):
    d = store.documents.get(doc_id)
    if not d:
        return jsonify({"error": "Document not found"}), 404
    return send_file(d["path"], mimetype="application/pdf")


@app.delete("/api/documents/<doc_id>")
def delete_doc(doc_id):
    d = store.documents.pop(doc_id, None)
    if d and os.path.exists(d["path"]):
        os.remove(d["path"])
    store.stale = True
    return jsonify({"ok": True})


# ---------- chunking ----------
@app.post("/api/chunks/preview")
def chunk_preview():
    b = request.get_json(force=True)
    d = store.documents.get(b.get("doc_id"))
    if not d:
        return jsonify({"error": "Document not found"}), 404
    try:
        full, chunks = chunk_service.chunk_pages(d["pages"], int(b.get("chunk_size", 800)), int(b.get("overlap", 150)))
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    return jsonify({"full_text": full, "chunks": chunks, "count": len(chunks)})


@app.get("/api/chunks")
def built_chunks():
    return jsonify([chunk_public(c) for c in store.chunks])


# ---------- index ----------
@app.post("/api/index/build")
def build_index():
    if not store.documents:
        return jsonify({"error": "Upload at least one PDF first."}), 400
    b = request.get_json(silent=True) or {}
    size, overlap = int(b.get("chunk_size", 800)), int(b.get("overlap", 150))
    t0 = time.perf_counter()
    chunks = []
    try:
        for d in store.documents.values():
            _, doc_chunks = chunk_service.chunk_pages(d["pages"], size, overlap)
            for c in doc_chunks:
                c.update({"id": f"{d['id']}-{c['index']}", "doc_id": d["id"], "filename": d["filename"]})
                chunks.append(c)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    chunk_ms = (time.perf_counter() - t0) * 1000
    t1 = time.perf_counter()
    vectors = embedding_service.embed([c["text"] for c in chunks])
    embed_ms = (time.perf_counter() - t1) * 1000
    t2 = time.perf_counter()
    store.build(chunks, vectors)
    index_ms = (time.perf_counter() - t2) * 1000
    store.settings = {"chunk_size": size, "overlap": overlap}
    store.build_info = {"chunking_ms": round(chunk_ms, 1), "embedding_ms": round(embed_ms, 1),
                        "indexing_ms": round(index_ms, 1), "total_ms": round(chunk_ms + embed_ms + index_ms, 1)}
    return jsonify(index_status())


# ---------- embeddings ----------
@app.get("/api/embeddings/projection")
def projection():
    if store.embeddings is None or len(store.chunks) < 2:
        return jsonify({"error": "Build the index with at least 2 chunks first."}), 400
    coords, var = embedding_service.project_2d(store.embeddings)
    pts = [{"chunk_id": c["id"], "x": float(coords[i][0]), "y": float(coords[i][1]),
            "filename": c["filename"], "page": c["page_start"]} for i, c in enumerate(store.chunks)]
    return jsonify({"points": pts, "explained_variance": var, "method": "PCA (2 components)"})


@app.get("/api/embeddings/<chunk_id>")
def embedding(chunk_id):
    c = store.chunk_by_id.get(chunk_id)
    if c is None or store.embeddings is None:
        return jsonify({"error": "Chunk not found. Build the index first."}), 404
    i = store.chunks.index(c)
    v = store.embeddings[i]
    return jsonify({"chunk": chunk_public(c), "model": config.EMBED_MODEL, "dimension": int(v.shape[0]),
                    "norm": float(sum(float(x) ** 2 for x in v) ** 0.5), "values": [float(x) for x in v]})


# ---------- search ----------
@app.post("/api/search")
def search():
    b = request.get_json(force=True)
    q, k, doc_id = (b.get("query") or "").strip(), int(b.get("top_k", 5)), b.get("doc_id")
    if not q:
        return jsonify({"error": "Enter a question first."}), 400
    t0 = time.perf_counter()
    qv = embedding_service.embed([q])[0]
    embed_ms = (time.perf_counter() - t0) * 1000
    t1 = time.perf_counter()
    hits = store.search(qv, k, doc_id)
    search_ms = (time.perf_counter() - t1) * 1000
    kw = keyword_search(q, store.chunks, k, doc_id)
    return jsonify({
        "query": {"text": q, "dimension": int(qv.shape[0]), "preview": [float(x) for x in qv[:16]]},
        "timings": {"embed_ms": round(embed_ms, 1), "search_ms": round(search_ms, 2)},
        "results": [{"rank": i + 1, "score": round(s, 4), "chunk": chunk_public(c)} for i, (c, s) in enumerate(hits)],
        "keyword_results": [{"rank": i + 1, "matches": n, "terms": t, "chunk": chunk_public(c)}
                            for i, (c, n, t) in enumerate(kw)],
    })


# ---------- RAG (streaming) ----------
@app.post("/api/rag/stream")
def rag_stream():
    b = request.get_json(force=True)
    gen = pipeline.run_rag(b.get("question", ""), int(b.get("top_k", 4)), b.get("doc_id"))
    return Response(stream_with_context(gen), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/api/analytics")
def analytics():
    return jsonify(metrics.collect())


if __name__ == "__main__":
    os.makedirs(config.UPLOAD_DIR, exist_ok=True)
    app.run(port=5000, debug=False, threaded=True)

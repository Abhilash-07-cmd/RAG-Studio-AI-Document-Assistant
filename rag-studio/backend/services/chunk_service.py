import math


def build_full_text(pages):
    """Join pages into one string and remember which page owns which character range."""
    full, spans = "", []
    for p in pages:
        start = len(full)
        full += p["text"] + "\n\n"
        spans.append((start, len(full), p["page"]))
    return full, spans


def chunk_pages(pages, chunk_size, overlap):
    """Sliding-window chunking with page tracking.

    Returns (full_text, chunks). Each chunk records its character range, the
    pages it touches and how many characters it shares with the previous chunk.
    """
    if chunk_size < 100:
        raise ValueError("chunk_size must be at least 100 characters")
    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("overlap must be >= 0 and smaller than chunk_size")

    full, spans = build_full_text(pages)
    chunks, pos, prev_end = [], 0, 0
    while pos < len(full):
        end = min(pos + chunk_size, len(full))
        if end < len(full):  # prefer to cut at a space instead of mid-word
            cut = full.rfind(" ", pos + int(chunk_size * 0.7), end)
            if cut > pos:
                end = cut
        text = full[pos:end]
        if text.strip():
            covered = [pg for s, e, pg in spans if s < end and e > pos]
            chunks.append({
                "index": len(chunks),
                "start": pos,
                "end": end,
                "page_start": covered[0] if covered else 1,
                "page_end": covered[-1] if covered else 1,
                "text": text,
                "chars": len(text),
                "approx_tokens": math.ceil(len(text) / 4),  # estimate only
                "overlap_chars": max(0, prev_end - pos) if chunks else 0,
            })
            prev_end = end
        if end >= len(full):
            break
        pos = max(end - overlap, pos + 1)
    return full, chunks

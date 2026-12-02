from pypdf import PdfReader


def extract_pages(path):
    """Return [{'page': 1, 'text': '...'}, ...] using pypdf."""
    reader = PdfReader(path)
    pages = []
    for number, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        pages.append({"page": number, "text": text})
    return pages

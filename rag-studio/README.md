# RAG Studio

An interactive RAG learning platform: Flask + Sentence Transformers + FAISS + Gemini on the backend, React + Vite on the frontend.

## Structure
```
rag-studio/
  backend/
    app.py                 Flask routes
    config.py              settings from .env
    requirements.txt
    .env.example           copy to .env and add GEMINI_API_KEY
    services/
      pdf_service.py       pypdf text extraction per page
      chunk_service.py     page-aware sliding-window chunking
      embedding_service.py SentenceTransformer + PCA projection
      vector_store.py      FAISS index, app state, keyword baseline
      gemini_service.py    Gemini call + token usage
      pipeline.py          7-stage run, streams SSE events
      metrics.py           real analytics aggregation
    storage/               uploaded PDFs
  frontend/
    package.json  vite.config.js  index.html
    src/
      main.jsx  App.jsx  content.js
      api/client.js        all backend calls + SSE reader
      context/AppContext.jsx   shared state, ask() streaming
      components/ui.jsx    Card, Stat, Learn, Term, Empty...
      modules/             the 7 modules + SourceViewer
      styles/app.css       design tokens + components
```

## Run it
Backend (terminal 1):
```
cd backend
python -m venv venv
venv\Scripts\activate          # Windows   (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env         # macOS/Linux: cp .env.example .env   then add your Gemini key
python app.py
```
Frontend (terminal 2):
```
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## First test
1. Document Studio: drop a text-based PDF, click Build index (first run downloads the embedding model).
2. Vector Search Lab: search with your own words.
3. Pipeline Explorer or Chat: ask a question.

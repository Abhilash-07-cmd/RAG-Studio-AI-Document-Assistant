# RAG Studio – AI Document Assistant

An AI-powered document question-answering application built using Retrieval-Augmented Generation (RAG). Upload PDF documents and ask questions to receive relevant, context-aware answers based on the uploaded content.

## 🚀 Project Overview

RAG Studio allows users to upload PDF documents and interact with their content through an AI chatbot.

Instead of generating answers only from an LLM's existing knowledge, the application retrieves relevant information from uploaded documents and uses it to generate accurate, context-based responses.

## ✨ Features

- Upload and process PDF documents.
- Extract text from PDF files.
- Split documents into smaller text chunks.
- Generate embeddings using Sentence Transformers.
- Store and search vector embeddings using FAISS.
- Retrieve relevant document content based on user questions.
- Generate answers using Google Gemini API.
- Interactive React-based chatbot interface.
- Context-aware question answering.

## 🛠️ Tech Stack

**Frontend**
- React.js
- JavaScript
- HTML
- CSS
- Vite

**Backend**
- Python
- Flask
- Flask-CORS

**AI & RAG**
- Google Gemini API
- Sentence Transformers
- FAISS (Facebook AI Similarity Search)
- PyPDF

**Database / Vector Search**
- FAISS Vector Index

## 🧠 How RAG Works

1. **Document Upload:** User uploads a PDF document.
2. **Text Extraction:** PyPDF extracts text from the document.
3. **Text Chunking:** Extracted text is divided into smaller chunks.
4. **Embedding Generation:** Sentence Transformers converts chunks into numerical vectors.
5. **Vector Storage:** FAISS stores the vectors for similarity searching.
6. **Question Processing:** User submits a question.
7. **Retrieval:** FAISS retrieves the most relevant document chunks.
8. **Answer Generation:** Gemini receives the question and retrieved context to generate an answer.

## 📂 Project Structure

```text
rag-studio/
│
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   ├── .env
│   └── .env.example
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── index.html
│
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Abhilash-07-cmd/RAG-Studio-AI-Document-Assistant.git
```

```bash
cd RAG-Studio-AI-Document-Assistant
```

### 2. Backend Setup

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the backend folder.

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
EMBED_MODEL=sentence-transformers/all-MiniLM-L6-v2
```

Replace the placeholder with your Google Gemini API key.

### 4. Run the Backend

```bash
python app.py
```

### 5. Frontend Setup

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed by Vite in your browser.

## 🎯 Learning Outcomes

Through this project, I gained practical experience in:

- Understanding Large Language Models (LLMs).
- Implementing Retrieval-Augmented Generation (RAG).
- Working with text embeddings.
- Understanding vector databases and similarity search.
- Integrating Google Gemini API with Python.
- Building REST APIs using Flask.
- Developing interactive frontend applications using React.
- Connecting AI models with real-world applications.

## 🔮 Future Enhancements

- Support multiple document formats.
- Add chat history and conversation memory.
- Improve document retrieval accuracy.
- Add source citations for generated answers.
- Deploy the application to the cloud.

## 👨‍💻 Developer

**Sai Abhilash Kancharla**

GitHub: https://github.com/Abhilash-07-cmd

---

⭐ If you find this project useful, consider giving it a star!

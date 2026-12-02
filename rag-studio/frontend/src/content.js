// All teaching text lives here so it is easy to edit.
export const STAGES = [
  { id: 'question', label: 'User Question',
    simple: 'Your question arrives as plain text. Nothing smart happens yet; we only check it is not empty.',
    why: 'Every later step depends on a clean question.',
    example: 'Example: "What is the refund policy?" becomes the text we will search with.' },
  { id: 'query_embedding', label: 'Query Embedding',
    simple: 'The question is turned into a list of numbers (a vector) that captures its meaning.',
    why: 'Computers compare numbers, not meaning. The same model that embedded the chunks must embed the question, otherwise the numbers are not comparable.',
    example: 'Example: "refund policy" and "money back rules" give vectors that point in similar directions.' },
  { id: 'vector_search', label: 'Vector Search',
    simple: 'FAISS compares the question vector with every chunk vector and keeps the closest ones.',
    why: 'Sending the whole document to the LLM is slow, costly and often too long. Search picks only the relevant parts.',
    example: 'Example: top 4 of 120 chunks, with cosine scores such as 0.71, 0.64, 0.60, 0.52.' },
  { id: 'retrieved_chunks', label: 'Retrieved Chunks',
    simple: 'The winning vectors are mapped back to their original text, file name and page.',
    why: 'Vectors cannot be read by an LLM. We need the real words, and the page number for citations.',
    example: 'Example: chunk 17 of report.pdf, page 4, score 0.71.' },
  { id: 'context', label: 'Context Construction',
    simple: 'The chunks are pasted into a prompt together with rules and your question.',
    why: 'The prompt is how we tell the model to answer only from the documents and to cite sources.',
    example: 'Example: "Use ONLY the context below... [1] ... [2] ... QUESTION: ..."' },
  { id: 'gemini', label: 'Gemini API',
    simple: 'The prompt is sent to Gemini, which writes an answer grounded in the supplied context.',
    why: 'The LLM turns raw excerpts into a clear, readable answer.',
    example: 'Example: input = 2,300 prompt tokens, output = 180 tokens.' },
  { id: 'answer', label: 'Generated Answer',
    simple: 'The reply is checked, and shown with its sources. If the model says it cannot find the answer, we say so clearly.',
    why: 'Honest "not found" answers are what separates RAG from guessing.',
    example: 'Example: "Refunds are available within 30 days [1]."' },
]

export const LEARN = {
  studio: [
    { q: 'What happens when I upload a PDF?', a: 'The backend uses pypdf to read the text of every page. Scanned PDFs are images, so they contain no text to extract.' },
    { q: 'Why build an index?', a: 'Building the index chunks every document, converts each chunk into a vector and stores the vectors in FAISS so they can be searched quickly.' },
  ],
  chunks: [
    { q: 'What is chunking?', a: 'Splitting a long document into smaller passages that can be searched and sent to an LLM individually.' },
    { q: 'Why is chunking required?', a: 'Embedding models and LLMs have input limits, and one vector for a whole book would blur every topic together. Small focused chunks give precise matches.' },
    { q: 'What is chunk size?', a: 'The maximum number of characters in one chunk. Here it is measured in characters; tokens are roughly 4 characters each (an estimate).' },
    { q: 'What is overlap?', a: 'The number of characters repeated between neighbouring chunks, so a sentence cut at a boundary still appears whole in one of them. Overlap is highlighted in yellow.' },
    { q: 'Too large or too small?', a: 'Too large: chunks mix topics, scores get vague and prompts become expensive. Too small: a chunk loses its surrounding meaning, so answers lack context.' },
  ],
  embeddings: [
    { q: 'What are embeddings?', a: 'A list of numbers that represents the meaning of a text. Texts with similar meanings get similar lists.' },
    { q: 'How is text converted to a vector?', a: 'A neural network (a Sentence Transformers model) reads the text and outputs a fixed-length vector.' },
    { q: 'What are dimensions?', a: 'The length of the vector. MiniLM uses 384 numbers per text. Each dimension is not individually readable; meaning is spread across all of them.' },
    { q: 'Why does the 2D map look the way it does?', a: 'Real vectors have hundreds of dimensions. PCA squeezes them into 2 axes that keep as much variation as possible. It is a lossy projection, so distances on the map are only approximate.' },
  ],
  search: [
    { q: 'What is FAISS?', a: 'A library from Meta for fast similarity search over vectors. This app uses a flat index, which compares the query with every vector exactly.' },
    { q: 'What is semantic search?', a: 'Search by meaning. "car" can match "automobile" even though the words differ. Keyword search only matches the exact words, shown on the right for comparison.' },
    { q: 'What is cosine similarity?', a: 'It measures the angle between two vectors. 1 means the same direction (very similar), 0 means unrelated. Vectors are normalised, so FAISS inner product equals cosine similarity.' },
    { q: 'How are chunks retrieved?', a: 'Embed the question, score it against all chunk vectors, and return the K highest-scoring chunks.' },
  ],
  pipeline: [
    { q: 'What is this view?', a: 'Each node lights up only when the backend reports that stage started, and turns green only when the backend reports it finished. Click a node to see its real input and output.' },
    { q: 'What is step-by-step mode?', a: 'It replays the most recent real run one stage at a time, using the data that run recorded.' },
  ],
  chat: [
    { q: 'How do citations work?', a: 'Chunks sent to Gemini are numbered. When the answer mentions [1], that is chunk 1. Click a citation to see the excerpt and open the PDF page.' },
  ],
  analytics: [
    { q: 'Where do these numbers come from?', a: 'From the backend: measured timings, counts and the token usage Gemini reports. Metrics that were not measured are shown as unavailable. Nothing is simulated.' },
  ],
}

export const GLOSSARY = {
  overlap: 'Characters repeated between neighbouring chunks.',
  embedding: 'A vector of numbers representing meaning.',
  'cosine similarity': 'Angle-based similarity between vectors (1 = same direction).',
  FAISS: 'Fast vector similarity search library by Meta.',
  PCA: 'A method that projects many dimensions onto 2 while keeping most variation.',
  token: 'A piece of text the model reads, roughly 4 characters.',
  'top-K': 'The K best matching chunks.',
}

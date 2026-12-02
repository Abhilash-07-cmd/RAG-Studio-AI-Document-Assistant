// Every call to the Flask backend lives here. Components never call fetch directly.
async function req(path, options = {}) {
  const res = await fetch('/api' + path, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

const json = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  status: () => req('/status'),
  listDocs: () => req('/documents'),
  getDoc: (id) => req(`/documents/${id}`),
  deleteDoc: (id) => req(`/documents/${id}`, { method: 'DELETE' }),
  pdfUrl: (id) => `/api/documents/${id}/pdf`,
  previewChunks: (body) => req('/chunks/preview', json(body)),
  builtChunks: () => req('/chunks'),
  buildIndex: (body) => req('/index/build', json(body)),
  embedding: (id) => req(`/embeddings/${id}`),
  projection: () => req('/embeddings/projection'),
  search: (body) => req('/search', json(body)),
  analytics: () => req('/analytics'),

  // Upload with real progress (fetch cannot report upload progress, XHR can).
  upload(file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      const form = new FormData()
      form.append('file', file)
      xhr.open('POST', '/api/documents')
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
      xhr.onload = () => {
        let data = {}
        try { data = JSON.parse(xhr.responseText) } catch { /* ignore */ }
        xhr.status < 300 ? resolve(data) : reject(new Error(data.error || 'Upload failed'))
      }
      xhr.onerror = () => reject(new Error('Cannot reach the backend. Is Flask running on port 5000?'))
      xhr.send(form)
    })
  },
}

// POST + Server-Sent Events. EventSource only supports GET, so we parse the stream by hand.
export async function streamRag(body, onEvent) {
  const res = await fetch('/api/rag/stream', json(body))
  if (!res.ok || !res.body) throw new Error('Could not start the RAG run.')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop()
    for (const part of parts) {
      const event = /event: (.*)/.exec(part)?.[1]
      const data = /data: (.*)/s.exec(part)?.[1]
      if (event && data) onEvent(event, JSON.parse(data))
    }
  }
}

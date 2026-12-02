import { X, ExternalLink } from 'lucide-react'
import { api } from '../api/client'

// Opens the cited PDF page in the browser's built-in viewer.
// "#page=N&search=..." is honoured by Chrome and Firefox; highlighting is best-effort.
export default function SourceViewer({ source, onClose }) {
  if (!source) return null
  const phrase = source.text.replace(/\s+/g, ' ').trim().split(' ').slice(0, 6).join(' ')
  const docId = source.id.split('-')[0]
  const url = `${api.pdfUrl(docId)}#page=${source.page_start}&search=${encodeURIComponent(phrase)}`
  return (
    <aside className="drawer" aria-label="Source viewer">
      <header>
        <div><b>[{source.n}] {source.filename}</b><small>Page {source.page_start}{source.score != null ? ` · score ${source.score}` : ''}</small></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </header>
      <h4>Cited excerpt</h4>
      <pre className="text-view small"><mark>{source.text}</mark></pre>
      <h4>PDF page <a href={url} target="_blank" rel="noreferrer"><ExternalLink size={14} />open in new tab</a></h4>
      <iframe key={url} src={url} title="PDF page" />
      <small className="muted">Text highlighting depends on your browser's PDF viewer and works only for text-based PDFs.</small>
    </aside>
  )
}

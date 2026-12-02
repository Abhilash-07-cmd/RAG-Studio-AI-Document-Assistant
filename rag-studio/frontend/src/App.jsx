import { useState } from 'react'
import { FileText, Scissors, Boxes, Search, Workflow, MessageSquare, BarChart3, GraduationCap, Menu, Sparkles } from 'lucide-react'
import { useApp } from './context/AppContext'
import { ErrorBox } from './components/ui'
import DocumentStudio from './modules/DocumentStudio'
import ChunkExplorer from './modules/ChunkExplorer'
import EmbeddingLab from './modules/EmbeddingLab'
import VectorSearchLab from './modules/VectorSearchLab'
import PipelineExplorer from './modules/PipelineExplorer'
import DocumentChat from './modules/DocumentChat'
import Analytics from './modules/Analytics'

const MODULES = [
  { id: 'studio', label: 'Document Studio', icon: FileText, view: DocumentStudio },
  { id: 'chunks', label: 'Chunk Explorer', icon: Scissors, view: ChunkExplorer },
  { id: 'embeddings', label: 'Embedding Lab', icon: Boxes, view: EmbeddingLab },
  { id: 'search', label: 'Vector Search Lab', icon: Search, view: VectorSearchLab },
  { id: 'pipeline', label: 'RAG Pipeline Explorer', icon: Workflow, view: PipelineExplorer },
  { id: 'chat', label: 'AI Document Chat', icon: MessageSquare, view: DocumentChat },
  { id: 'analytics', label: 'RAG Analytics', icon: BarChart3, view: Analytics },
]

export default function App() {
  const { module, setModule, learning, setLearning, status, backendError, refresh } = useApp()
  const [open, setOpen] = useState(false)
  const View = MODULES.find((m) => m.id === module).view

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand"><Sparkles size={22} /><span>RAG Studio</span></div>
        <nav>
          {MODULES.map(({ id, label, icon: Icon }) => (
            <button key={id} className={module === id ? 'active' : ''} onClick={() => { setModule(id); setOpen(false) }} title={label}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <button className={`learn-toggle ${learning ? 'on' : ''}`} onClick={() => setLearning(!learning)} aria-pressed={learning}>
            <GraduationCap size={18} /><span>Learning Mode</span><i className="switch" />
          </button>
          <div className="side-status">
            <span className={`dot ${status?.built ? 'ok' : 'idle'}`} />{status?.built ? `Index: ${status.chunks} chunks` : 'No index yet'}
            <span className={`dot ${status?.gemini_configured ? 'ok' : 'err'}`} />{status?.gemini_configured ? 'Gemini key set' : 'Gemini key missing'}
          </div>
        </div>
      </aside>
      <main>
        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Toggle menu"><Menu size={20} /></button>
        {backendError && <ErrorBox>Cannot reach the backend: {backendError} <button className="link" onClick={refresh}>Retry</button></ErrorBox>}
        <div className="content" key={module}><View /></div>
      </main>
    </div>
  )
}

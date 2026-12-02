import { useRef, useState } from 'react'
import { UploadCloud, FileText, Trash2, Database, CheckCircle2 } from 'lucide-react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import { LEARN } from '../content'
import { Card, Stat, Header, Learn, Progress, Spinner, ErrorBox, Empty, fmtBytes, ms } from '../components/ui'

export default function DocumentStudio() {
  const { docs, activeDoc, setActiveDocId, refresh, status, settings } = useApp()
  const [phase, setPhase] = useState('idle') // idle | uploading | processing | error
  const [pct, setPct] = useState(0)
  const [error, setError] = useState(null)
  const [drag, setDrag] = useState(false)
  const [full, setFull] = useState(null)
  const [page, setPage] = useState(1)
  const [building, setBuilding] = useState(false)
  const input = useRef()

  const loadDoc = async (id) => {
    setActiveDocId(id)
    setPage(1)
    setFull(await api.getDoc(id))
  }

  const upload = async (file) => {
    if (!file) return
    setError(null); setPhase('uploading'); setPct(0)
    try {
      const doc = await api.upload(file, (p) => { setPct(p); if (p >= 1) setPhase('processing') })
      await refresh()
      setActiveDocId(doc.id); setFull(doc); setPage(1); setPhase('idle')
    } catch (e) { setError(e.message); setPhase('error') }
  }

  const build = async () => {
    setBuilding(true); setError(null)
    try { await api.buildIndex(settings); await refresh() } catch (e) { setError(e.message) }
    setBuilding(false)
  }

  const remove = async (id) => { await api.deleteDoc(id); if (full?.id === id) setFull(null); refresh() }
  const shown = full && full.id === activeDoc?.id ? full : null
  const pageText = shown?.pages?.find((p) => p.page === page)?.text

  return (
    <>
      <Header title="Document Studio" subtitle="Upload PDFs, inspect the extracted text and build the search index." />
      <Learn items={LEARN.studio} />

      <Card>
        <div className={`dropzone ${drag ? 'over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files[0]) }}
          onClick={() => input.current.click()} role="button" tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && input.current.click()}>
          <UploadCloud size={32} />
          <strong>Drop a PDF here or click to browse</strong>
          <span>Text-based PDFs up to 50 MB</span>
          <input ref={input} type="file" accept="application/pdf" hidden onChange={(e) => upload(e.target.files[0])} />
        </div>
        {phase === 'uploading' && <div className="stack"><Spinner label={`Uploading ${Math.round(pct * 100)}%`} /><Progress value={pct} /></div>}
        {phase === 'processing' && <div className="stack"><Spinner label="Extracting text from every page..." /><Progress value={0.9} /></div>}
        {error && <ErrorBox>{error}</ErrorBox>}
      </Card>

      {docs.length === 0 ? (
        <Card><Empty title="No documents yet" text="Upload your first PDF to start exploring the RAG pipeline." /></Card>
      ) : (
        <>
          <Card title="Library" action={
            <button className="btn primary" onClick={build} disabled={building}>
              {building ? <Spinner label="Embedding chunks..." /> : <><Database size={16} />{status?.built && !status.stale ? 'Rebuild index' : 'Build index'}</>}
            </button>}>
            <div className="doc-list">
              {docs.map((d) => (
                <div key={d.id} className={`doc-row ${d.id === activeDoc?.id ? 'active' : ''}`} onClick={() => loadDoc(d.id)}>
                  <FileText size={20} />
                  <div className="doc-meta"><strong>{d.filename}</strong>
                    <span>{fmtBytes(d.size_bytes)} · {d.page_count} pages · {d.characters.toLocaleString()} characters</span></div>
                  <span className={`badge ${d.chunk_count != null ? 'ok' : 'warn'}`}>
                    {d.chunk_count != null ? `${d.chunk_count} chunks` : 'Not indexed'}</span>
                  <button className="icon-btn" aria-label={`Delete ${d.filename}`} onClick={(e) => { e.stopPropagation(); remove(d.id) }}><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
            {status?.stale && status.built && <div className="alert alert-warn">Documents changed since the last build. Rebuild the index so search matches them.</div>}
            {status?.built && !status.stale && <div className="alert alert-ok"><CheckCircle2 size={16} />Index ready: {status.chunks} chunks, {status.dimension} dimensions.</div>}
          </Card>

          {activeDoc && (
            <>
              <div className="grid-4">
                <Stat label="File" value={activeDoc.filename} />
                <Stat label="Size" value={fmtBytes(activeDoc.size_bytes)} />
                <Stat label="Pages" value={activeDoc.page_count} />
                <Stat label="Extraction time" value={ms(activeDoc.processing_ms)} />
                <Stat label="Characters" value={activeDoc.characters.toLocaleString()} />
                <Stat label="Chunks" value={activeDoc.chunk_count} hint={activeDoc.chunk_count == null ? 'Build the index' : undefined} />
                <Stat label="Status" value={activeDoc.chunk_count != null ? 'Indexed' : 'Extracted'} />
              </div>
              <Card title="Extracted text">
                {!shown ? <button className="btn" onClick={() => loadDoc(activeDoc.id)}>Load extracted text</button> : (
                  <>
                    <div className="page-tabs">
                      {shown.pages.map((p) => (
                        <button key={p.page} className={p.page === page ? 'on' : ''} onClick={() => setPage(p.page)}>{p.page}</button>
                      ))}
                    </div>
                    <pre className="text-view">{pageText || 'This page has no extractable text.'}</pre>
                    <small className="muted">{(pageText || '').length.toLocaleString()} characters on page {page}</small>
                  </>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import { LEARN } from '../content'
import { Card, Header, Learn, Spinner, ErrorBox, Empty, Term } from '../components/ui'

const PRESETS = [
  { label: 'Too small', size: 200, overlap: 0, note: 'Chunks lose surrounding meaning.' },
  { label: 'Balanced', size: 800, overlap: 150, note: 'Focused, with context preserved at the edges.' },
  { label: 'Too large', size: 3000, overlap: 300, note: 'Chunks mix several topics.' },
]
const SHOW_CHARS = 6000

// Splits the text into segments and counts how many chunks cover each one.
function buildSegments(text, chunks) {
  const cuts = new Set([0, Math.min(text.length, SHOW_CHARS)])
  chunks.forEach((c) => { if (c.start < SHOW_CHARS) cuts.add(c.start); if (c.end < SHOW_CHARS) cuts.add(c.end) })
  const pts = [...cuts].sort((a, b) => a - b)
  const segs = []
  for (let i = 0; i < pts.length - 1; i++) {
    const [s, e] = [pts[i], pts[i + 1]]
    const cover = chunks.filter((c) => c.start <= s && c.end >= e)
    segs.push({ s, e, text: text.slice(s, e), overlap: cover.length > 1, idx: cover[0]?.index ?? 0 })
  }
  return segs
}

export default function ChunkExplorer() {
  const { activeDoc, docs, setActiveDocId, settings, setSettings, refresh } = useApp()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState(null)
  const [applying, setApplying] = useState(false)

  useEffect(() => {
    if (!activeDoc) return
    setLoading(true)
    const t = setTimeout(async () => { // debounce slider changes
      try { setData(await api.previewChunks({ doc_id: activeDoc.id, chunk_size: settings.chunk_size, overlap: settings.overlap })); setError(null) }
      catch (e) { setError(e.message) }
      setLoading(false)
    }, 250)
    return () => clearTimeout(t)
  }, [activeDoc?.id, settings.chunk_size, settings.overlap])

  const segs = useMemo(() => (data ? buildSegments(data.full_text, data.chunks) : []), [data])
  const set = (patch) => setSettings((s) => {
    const n = { ...s, ...patch }
    if (n.overlap >= n.chunk_size) n.overlap = Math.floor(n.chunk_size / 2)
    return n
  })
  const apply = async () => { setApplying(true); try { await api.buildIndex(settings); await refresh() } catch (e) { setError(e.message) } setApplying(false) }

  if (!activeDoc) return <><Header title="Chunk Explorer" subtitle="See how documents are split." /><Card><Empty title="No document" text="Upload a PDF in Document Studio first." /></Card></>

  const avg = data ? Math.round(data.chunks.reduce((a, c) => a + c.chars, 0) / Math.max(1, data.chunks.length)) : 0
  const chosen = data?.chunks[sel]

  return (
    <>
      <Header title="Chunk Explorer" subtitle="Change the settings and watch the backend re-split your document.">
        {docs.length > 1 && <select value={activeDoc.id} onChange={(e) => setActiveDocId(e.target.value)}>{docs.map((d) => <option key={d.id} value={d.id}>{d.filename}</option>)}</select>}
      </Header>
      <Learn items={LEARN.chunks} />

      <Card title="Settings" action={loading && <Spinner label="Chunking..." />}>
        <div className="presets">
          {PRESETS.map((p) => (
            <button key={p.label} className="preset" onClick={() => setSettings({ chunk_size: p.size, overlap: p.overlap })}>
              <strong>{p.label}</strong><span>{p.size} / {p.overlap}</span><small>{p.note}</small>
            </button>
          ))}
        </div>
        <div className="sliders">
          <label>Chunk size: <b>{settings.chunk_size}</b> characters (≈ {Math.round(settings.chunk_size / 4)} tokens)
            <input type="range" min="200" max="3000" step="50" value={settings.chunk_size} onChange={(e) => set({ chunk_size: +e.target.value })} /></label>
          <label><Term term="overlap">Overlap</Term>: <b>{settings.overlap}</b> characters
            <input type="range" min="0" max={Math.floor(settings.chunk_size / 2)} step="10" value={settings.overlap} onChange={(e) => set({ overlap: +e.target.value })} /></label>
        </div>
        {error && <ErrorBox>{error}</ErrorBox>}
        <div className="row">
          {data && <span className="muted">{data.count} chunks · average {avg} characters · token counts are estimates (characters ÷ 4)</span>}
          <button className="btn primary" onClick={apply} disabled={applying}>{applying ? <Spinner label="Rebuilding..." /> : 'Use these settings for the index'}</button>
        </div>
      </Card>

      {data && (
        <div className="grid-2">
          <Card title="Original text, colored by chunk">
            <div className="legend"><span className="sw a" />Chunk text<span className="sw o" />Overlap (in two chunks)</div>
            <div className="text-view flow">
              {segs.map((s) => (
                <span key={s.s} className={s.overlap ? 'seg overlap' : `seg c${s.idx % 2}`} onClick={() => setSel(s.idx)} title={`Chunk ${s.idx}`}>{s.text}</span>
              ))}
              {data.full_text.length > SHOW_CHARS && <em className="muted"> ... showing the first {SHOW_CHARS.toLocaleString()} characters</em>}
            </div>
          </Card>
          <Card title={chosen ? `Chunk ${chosen.index} detail` : 'Chunks from the backend'}>
            {chosen && (
              <div className="detail">
                <div className="chips"><span>Pages {chosen.page_start}{chosen.page_end !== chosen.page_start ? `-${chosen.page_end}` : ''}</span><span>{chosen.chars} chars</span><span>≈ {chosen.approx_tokens} tokens</span><span>{chosen.overlap_chars} overlap with previous</span></div>
                <pre className="text-view small"><mark>{chosen.text.slice(0, chosen.overlap_chars)}</mark>{chosen.text.slice(chosen.overlap_chars)}</pre>
              </div>
            )}
            <div className="chunk-list">
              {data.chunks.slice(0, 40).map((c) => (
                <button key={c.index} className={`chunk-row ${sel === c.index ? 'on' : ''}`} onClick={() => setSel(c.index)}>
                  <b>#{c.index}</b><span>p.{c.page_start}</span><span>{c.chars} ch</span><span>≈{c.approx_tokens} tok</span>
                  <i>{c.text.slice(0, 70)}...</i>
                </button>
              ))}
              {data.chunks.length > 40 && <small className="muted">Showing 40 of {data.chunks.length} chunks.</small>}
            </div>
          </Card>
        </div>
      )}
    </>
  )
}

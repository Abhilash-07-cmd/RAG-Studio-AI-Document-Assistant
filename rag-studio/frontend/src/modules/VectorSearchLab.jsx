import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Search } from 'lucide-react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import { LEARN } from '../content'
import { Card, Header, Learn, Spinner, ErrorBox, NeedIndex, Stat, Empty } from '../components/ui'

// Wraps query words in <mark> so users can see where the text matches.
export function Highlight({ text, query }) {
  const words = [...new Set(query.toLowerCase().split(/\W+/).filter((w) => w.length > 2))]
  if (!words.length) return text
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return text.split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))
}

export default function VectorSearchLab() {
  const { status, topK, setTopK, activeDocId, docs } = useApp()
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState('all')
  const [res, setRes] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [cmp, setCmp] = useState([])

  if (!status?.built) return <><Header title="Vector Search Lab" subtitle="Semantic search playground." /><NeedIndex /></>

  const run = async (e) => {
    e?.preventDefault()
    if (!query.trim()) return
    setLoading(true); setError(null); setCmp([])
    try { setRes(await api.search({ query, top_k: topK, doc_id: scope === 'all' ? null : activeDocId })) }
    catch (err) { setError(err.message) }
    setLoading(false)
  }
  const toggle = (id) => setCmp((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-2)))
  const bars = res?.results.map((r) => ({ name: `#${r.rank} ${r.chunk.filename.slice(0, 14)} p.${r.chunk.page_start}`, score: r.score })) || []
  const pair = res?.results.filter((r) => cmp.includes(r.chunk.id)) || []

  return (
    <>
      <Header title="Vector Search Lab" subtitle="Embed a question, search FAISS, and read the real cosine scores." />
      <Learn items={LEARN.search} />
      <Card>
        <form className="search-bar" onSubmit={run}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ask something about your documents..." aria-label="Search query" />
          <label className="inline">Top-K <input type="number" min="1" max="10" value={topK} onChange={(e) => setTopK(Math.min(10, Math.max(1, +e.target.value)))} /></label>
          {docs.length > 1 && <select value={scope} onChange={(e) => setScope(e.target.value)}><option value="all">All documents</option><option value="active">Active document</option></select>}
          <button className="btn primary" disabled={loading}>{loading ? <Spinner label="Searching" /> : <><Search size={16} />Search</>}</button>
        </form>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Card>

      {!res ? <Card><Empty title="Run a search" text="Try a question in your own words, not copied from the document, to see semantic search at work." /></Card> : (
        <>
          <div className="grid-4">
            <Stat label="Query embedding" value={`${res.timings.embed_ms} ms`} hint={`${res.query.dimension} dimensions`} />
            <Stat label="FAISS search" value={`${res.timings.search_ms} ms`} hint={`${status.chunks} vectors scanned`} />
            <Stat label="Results" value={res.results.length} />
            <Stat label="Best cosine score" value={res.results[0]?.score ?? null} />
          </div>
          <Card title="Ranking (cosine similarity, higher is closer)">
            <ResponsiveContainer width="100%" height={Math.max(120, bars.length * 44)}>
              <BarChart data={bars} layout="vertical" margin={{ left: 20, right: 20 }}>
                <XAxis type="number" domain={[0, 1]} /><YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} />
                <Tooltip /><Bar dataKey="score" radius={4}>{bars.map((_, i) => <Cell key={i} fill={i === 0 ? '#7C5CFF' : '#3B82F6'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <div className="grid-2">
            <Card title="Semantic results (FAISS)">
              {res.results.map((r) => (
                <article key={r.chunk.id} className="result">
                  <header><b>#{r.rank}</b><span>{r.chunk.filename}, page {r.chunk.page_start}</span><span className="badge ok">score {r.score}</span>
                    <label className="inline"><input type="checkbox" checked={cmp.includes(r.chunk.id)} onChange={() => toggle(r.chunk.id)} />compare</label></header>
                  <p><Highlight text={r.chunk.text.slice(0, 420)} query={query} />{r.chunk.text.length > 420 && '...'}</p>
                </article>
              ))}
            </Card>
            <Card title="Keyword search (exact words only)">
              <p className="note">Keyword search counts exact word matches. It cannot match "car" with "automobile". Compare the two lists.</p>
              {res.keyword_results.length === 0 && <Empty title="No keyword matches" text="None of your words appear in the text, but semantic search can still find related meaning." />}
              {res.keyword_results.map((r) => (
                <article key={r.chunk.id} className="result">
                  <header><b>#{r.rank}</b><span>{r.chunk.filename}, page {r.chunk.page_start}</span><span className="badge warn">{r.matches} word matches</span></header>
                  <p><Highlight text={r.chunk.text.slice(0, 300)} query={query} />...</p>
                </article>
              ))}
            </Card>
          </div>
          {pair.length > 0 && (
            <Card title={`Compare retrieved chunks (${pair.length}/2 selected)`}>
              <div className="grid-2">{pair.map((r) => <div key={r.chunk.id}><b>#{r.rank} · score {r.score} · page {r.chunk.page_start}</b><pre className="text-view small"><Highlight text={r.chunk.text} query={query} /></pre></div>)}</div>
            </Card>
          )}
          <Card title="Query embedding preview"><code className="code-line">[{res.query.preview.map((v) => v.toFixed(3)).join(', ')}, ...]</code><small className="muted"> first 16 of {res.query.dimension} real values</small></Card>
        </>
      )}
    </>
  )
}

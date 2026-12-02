import { useEffect, useState } from 'react'
import { ScatterChart, Scatter, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import { LEARN } from '../content'
import { Card, Stat, Header, Learn, Spinner, ErrorBox, NeedIndex, Term } from '../components/ui'

export default function EmbeddingLab() {
  const { status } = useApp()
  const [chunks, setChunks] = useState([])
  const [sel, setSel] = useState(null)
  const [emb, setEmb] = useState(null)
  const [proj, setProj] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!status?.built) return
    api.builtChunks().then((c) => { setChunks(c); if (c[0]) setSel(c[0].id) }).catch((e) => setError(e.message))
    api.projection().then(setProj).catch((e) => setError(e.message))
  }, [status?.built, status?.build?.total_ms])

  useEffect(() => {
    if (!sel) return
    setLoading(true)
    api.embedding(sel).then(setEmb).catch((e) => setError(e.message)).finally(() => setLoading(false))
  }, [sel])

  if (!status?.built) return <><Header title="Embedding Lab" subtitle="See how text becomes vectors." /><NeedIndex /></>

  const maxAbs = emb ? Math.max(...emb.values.map(Math.abs)) : 1
  const points = proj?.points.map((p) => ({ ...p, selected: p.chunk_id === sel })) || []

  return (
    <>
      <Header title="Embedding Lab" subtitle="Real vectors produced by the embedding model, nothing simulated." />
      <Learn items={LEARN.embeddings} />
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="grid-4">
        <Stat label="Embedding model" value={status.model.split('/').pop()} />
        <Stat label="Vector dimension" value={status.dimension} />
        <Stat label="Embedded chunks" value={status.chunks} />
        <Stat label="Embedding time" value={`${status.build.embedding_ms} ms`} hint="for the whole index" />
      </div>

      <div className="grid-2">
        <Card title="2D embedding map (PCA projection)">
          {proj ? (
            <>
              <ResponsiveContainer width="100%" height={300}>
                <ScatterChart margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                  <XAxis type="number" dataKey="x" tick={false} name="PC1" /><YAxis type="number" dataKey="y" tick={false} name="PC2" />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ payload }) => payload?.[0] ? <div className="tip">{payload[0].payload.filename}<br />page {payload[0].payload.page} · {payload[0].payload.chunk_id}</div> : null} />
                  <Scatter data={points} onClick={(p) => setSel(p.chunk_id)}>
                    {points.map((p) => <Cell key={p.chunk_id} fill={p.selected ? '#7C5CFF' : '#93B4F5'} r={p.selected ? 8 : 5} cursor="pointer" />)}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
              <p className="note">This is a <Term term="PCA">PCA</Term> projection of {status.dimension}-dimensional vectors onto 2 axes ({(proj.explained_variance[0] * 100).toFixed(1)}% and {(proj.explained_variance[1] * 100).toFixed(1)}% of variance kept). Information is lost, so distances are only approximate. Click a dot to inspect it.</p>
            </>
          ) : <Spinner label="Projecting..." />}
        </Card>

        <Card title="Chunks">
          <div className="chunk-list tall">
            {chunks.map((c) => (
              <button key={c.id} className={`chunk-row ${sel === c.id ? 'on' : ''}`} onClick={() => setSel(c.id)}>
                <b>#{c.index}</b><span>p.{c.page_start}</span><i>{c.text.slice(0, 80)}...</i>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Selected chunk" action={loading && <Spinner label="Loading vector..." />}>
        {emb && (
          <>
            <pre className="text-view small">{emb.chunk.text}</pre>
            <div className="grid-4">
              <Stat label="Source" value={`${emb.chunk.filename}, p.${emb.chunk.page_start}`} />
              <Stat label="Dimension" value={emb.dimension} />
              <Stat label="Vector length (L2 norm)" value={emb.norm.toFixed(4)} hint="1.0 = normalised" />
              <Stat label="Model" value={emb.model.split('/').pop()} />
            </div>
            <h4>First 48 of {emb.dimension} values</h4>
            <div className="vec">
              {emb.values.slice(0, 48).map((v, i) => (
                <div key={i} className="cell" title={`dim ${i}: ${v}`}
                  style={{ background: `rgba(${v >= 0 ? '124,92,255' : '59,130,246'}, ${Math.abs(v) / maxAbs})` }}>
                  <span>{v.toFixed(3)}</span>
                </div>
              ))}
            </div>
            <small className="muted">Violet = positive, blue = negative, stronger color = larger magnitude.</small>
          </>
        )}
      </Card>
    </>
  )
}

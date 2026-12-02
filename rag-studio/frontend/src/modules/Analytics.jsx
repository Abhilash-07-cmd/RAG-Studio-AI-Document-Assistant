import { useEffect, useState } from 'react'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from 'recharts'
import { api } from '../api/client'
import { LEARN } from '../content'
import { useApp } from '../context/AppContext'
import { Card, Stat, Header, Learn, ErrorBox, Empty, Skeleton, ms } from '../components/ui'

export default function Analytics() {
  const { liveRun, status } = useApp()
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { api.analytics().then(setD).catch((e) => setError(e.message)) }, [liveRun.status, status?.built])

  if (error) return <><Header title="RAG Analytics" subtitle="" /><ErrorBox>{error}</ErrorBox></>
  if (!d) return <><Header title="RAG Analytics" subtitle="Loading..." /><Skeleton h={120} /></>

  const lat = d.runs.map((r) => ({ q: `Q${r.n}`, Retrieval: r.retrieval_ms, 'LLM (Gemini)': r.llm_ms }))
  const tok = d.runs.filter((r) => r.total_tokens != null).map((r) => ({ q: `Q${r.n}`, Prompt: r.prompt_tokens, Output: r.output_tokens }))
  const top = d.runs.map((r) => ({ q: `Q${r.n}`, 'Top score': r.scores[0] ?? null }))

  return (
    <>
      <Header title="RAG Analytics" subtitle="Measured by the backend. Missing metrics are labeled unavailable, never invented." />
      <Learn items={LEARN.analytics} />
      <div className="grid-4">
        <Stat label="Uploaded PDFs" value={d.uploaded_pdfs} />
        <Stat label="Processed pages" value={d.pages} />
        <Stat label="Chunks" value={d.chunks} hint={d.chunks == null ? 'Index not built' : undefined} />
        <Stat label="Embeddings" value={d.embeddings} />
        <Stat label="Questions asked" value={d.questions} />
        <Stat label="Avg retrieval latency" value={ms(d.avg_retrieval_ms)} hint="embedding + FAISS" />
        <Stat label="Avg LLM latency" value={ms(d.avg_llm_ms)} />
        <Stat label="Avg total per question" value={ms(d.avg_total_ms)} />
        <Stat label="Total tokens (Gemini)" value={d.total_tokens?.toLocaleString()} hint="reported by the API" />
        <Stat label="Index build time" value={d.build ? ms(d.build.total_ms) : null} hint={d.build ? `embedding ${ms(d.build.embedding_ms)}` : undefined} />
      </div>
      {d.runs.length === 0 ? <Card><Empty title="No questions yet" text="Ask a question in AI Document Chat or the Pipeline Explorer to see latency, token and score charts." /></Card> : (
        <>
          <div className="grid-2">
            <Card title="Latency per question (ms)">
              <ResponsiveContainer width="100%" height={260}><BarChart data={lat}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="q" /><YAxis /><Tooltip /><Legend />
                <Bar dataKey="Retrieval" stackId="a" fill="#3B82F6" /><Bar dataKey="LLM (Gemini)" stackId="a" fill="#7C5CFF" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
            </Card>
            <Card title="Best retrieval score per question">
              <ResponsiveContainer width="100%" height={260}><LineChart data={top}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="q" /><YAxis domain={[0, 1]} /><Tooltip />
                <Line dataKey="Top score" stroke="#7C5CFF" strokeWidth={2} dot /></LineChart></ResponsiveContainer>
            </Card>
          </div>
          <Card title="Token usage per question">
            {tok.length ? <ResponsiveContainer width="100%" height={240}><BarChart data={tok}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="q" /><YAxis /><Tooltip /><Legend />
              <Bar dataKey="Prompt" stackId="t" fill="#3B82F6" /><Bar dataKey="Output" stackId="t" fill="#7C5CFF" /></BarChart></ResponsiveContainer>
              : <p className="muted">Unavailable: the API did not report token usage for these runs.</p>}
          </Card>
          <Card title="Question log">
            <table className="table"><thead><tr><th>#</th><th>Question</th><th>Retrieval</th><th>LLM</th><th>Tokens</th><th>Scores</th><th>Result</th></tr></thead>
              <tbody>{d.runs.map((r) => (
                <tr key={r.n}><td>{r.n}</td><td>{r.question}</td><td>{ms(r.retrieval_ms) ?? 'n/a'}</td><td>{ms(r.llm_ms) ?? 'n/a'}</td>
                  <td>{r.total_tokens ?? 'n/a'}</td><td>{r.scores.join(', ') || 'n/a'}</td>
                  <td><span className={`badge ${!r.ok ? 'err' : r.not_found ? 'warn' : 'ok'}`}>{!r.ok ? 'Error' : r.not_found ? 'Not found' : 'Answered'}</span></td></tr>))}</tbody></table>
          </Card>
        </>
      )}
    </>
  )
}

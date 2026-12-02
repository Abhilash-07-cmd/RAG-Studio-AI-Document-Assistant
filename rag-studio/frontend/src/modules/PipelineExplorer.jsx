import { useMemo, useState } from 'react'
import ReactFlow, { Background, Controls, Handle, Position } from 'reactflow'
import 'reactflow/dist/style.css'
import { ChevronLeft, ChevronRight, Play, Layers } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { STAGES, LEARN } from '../content'
import { Card, Header, Learn, Spinner, ms } from '../components/ui'

function StageNode({ data }) {
  return (
    <div className={`node ${data.state} ${data.selected ? 'sel' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <b>{data.label}</b>
      <small>{data.state === 'done' ? ms(data.ms) : data.state === 'active' ? 'running...' : data.state === 'error' ? 'failed' : 'waiting'}</small>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
const nodeTypes = { stage: StageNode }

export default function PipelineExplorer() {
  const { liveRun, lastRun, ask, learning, status, setModule } = useApp()
  const [question, setQuestion] = useState('')
  const [mode, setMode] = useState('full') // full | step
  const [step, setStep] = useState(0)
  const [selected, setSelected] = useState('question')

  const running = liveRun.status === 'running'
  // Step mode replays the last finished run. Full mode shows the live run.
  const replay = mode === 'step' && lastRun
  const stageData = (id) => {
    if (replay) {
      const i = STAGES.findIndex((s) => s.id === id)
      const rec = lastRun.stages[id]
      if (i > step || !rec) return { status: 'idle' }
      return i === step && rec.status !== 'error' ? { ...rec, status: 'active-done' } : rec
    }
    return liveRun.stages[id] || { status: 'idle' }
  }
  const uiState = (id) => { const s = stageData(id).status; return s === 'active-done' ? 'active' : s === 'idle' ? 'idle' : s }

  const nodes = STAGES.map((s, i) => ({
    id: s.id, type: 'stage', position: { x: i * 190, y: i % 2 ? 70 : 0 }, draggable: false,
    data: { label: s.label, state: uiState(s.id), ms: stageData(s.id).duration_ms, selected: selected === s.id },
  }))
  const edges = STAGES.slice(1).map((s, i) => {
    const from = uiState(STAGES[i].id), to = uiState(s.id)
    return { id: `e${i}`, source: STAGES[i].id, target: s.id, animated: from === 'done' && to === 'active',
      className: from === 'done' ? (to === 'idle' ? 'edge-done' : 'edge-live') : 'edge-idle' }
  })

  const sd = stageData(selected)
  const meta = STAGES.find((s) => s.id === selected)
  const hasRun = running || liveRun.status !== 'idle' || lastRun
  const canRun = status?.built && question.trim() && !running

  const go = (d) => { const n = Math.min(STAGES.length - 1, Math.max(0, step + d)); setStep(n); setSelected(STAGES[n].id) }
  const enterStep = () => { setMode('step'); setStep(0); setSelected(STAGES[0].id) }

  return (
    <>
      <Header title="RAG Pipeline Explorer" subtitle="Every node reflects a real event streamed from the backend.">
        <div className="seg-ctl">
          <button className={mode === 'full' ? 'on' : ''} onClick={() => setMode('full')}><Layers size={14} />Complete view</button>
          <button className={mode === 'step' ? 'on' : ''} onClick={enterStep} disabled={!lastRun}>Step by step</button>
        </div>
      </Header>
      <Learn items={LEARN.pipeline} />

      <Card>
        <form className="search-bar" onSubmit={(e) => { e.preventDefault(); if (canRun) { setMode('full'); ask(question) } }}>
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a question and watch the pipeline run..." aria-label="Question" />
          <button className="btn primary" disabled={!canRun}>{running ? <Spinner label="Running" /> : <><Play size={16} />Run pipeline</>}</button>
        </form>
        {!status?.built && <div className="alert alert-warn">Build the index first in <button className="link" onClick={() => setModule('studio')}>Document Studio</button>.</div>}
      </Card>

      <Card className="flow-card">
        <div className="flow">
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.1 }}
            onNodeClick={(_, n) => setSelected(n.id)} nodesConnectable={false} zoomOnScroll={false} proOptions={{ hideAttribution: true }}>
            <Background gap={20} /><Controls showInteractive={false} />
          </ReactFlow>
        </div>
        {mode === 'step' && lastRun && (
          <div className="stepper">
            <button className="btn" onClick={() => go(-1)} disabled={step === 0}><ChevronLeft size={16} />Previous</button>
            <span>Stage {step + 1} of {STAGES.length}: <b>{STAGES[step].label}</b></span>
            <button className="btn primary" onClick={() => go(1)} disabled={step === STAGES.length - 1}>Next<ChevronRight size={16} /></button>
          </div>
        )}
      </Card>

      {!hasRun ? null : (
        <div className="grid-2">
          <Card title={`${meta.label}${sd.duration_ms != null ? ` · ${ms(sd.duration_ms)}` : ''}`}>
            {sd.status === 'idle' && <p className="muted">This stage has not run yet.</p>}
            {sd.status === 'active' && <Spinner label="Running on the backend..." />}
            {sd.status === 'error' && <div className="alert alert-error">Stage failed: {sd.error || sd.message}</div>}
            {sd.input && <><h4>Input</h4><pre className="json">{JSON.stringify(sd.input, null, 2)}</pre></>}
            {sd.output && selected === 'context' && <><h4>Prompt sent to Gemini</h4><pre className="json prompt">{sd.output.prompt}</pre><small className="muted">The API key is never part of the prompt.</small></>}
            {sd.output && selected === 'retrieved_chunks' && <><h4>Retrieved context</h4>{sd.output.chunks.map((c) => <div key={c.id} className="result"><header><b>[{c.n}]</b><span>{c.filename}, p.{c.page_start}</span><span className="badge ok">{c.score}</span></header><p>{c.text.slice(0, 300)}...</p></div>)}</>}
            {sd.output && selected === 'answer' && <><h4>Final response</h4><div className={`alert ${sd.output.not_found ? 'alert-warn' : 'alert-ok'}`}>{sd.output.not_found ? 'Not found in documents.' : ''} {sd.output.answer}</div></>}
            {sd.output && !['context', 'retrieved_chunks', 'answer'].includes(selected) && <><h4>Output</h4><pre className="json">{JSON.stringify(sd.output, null, 2)}</pre></>}
          </Card>
          {(learning || mode === 'step') && (
            <Card title="Learning Mode: what is happening">
              <p className="lead">{meta.simple}</p>
              <h4>Why this stage exists</h4><p>{meta.why}</p>
              <h4>Small example</h4><p className="example">{meta.example}</p>
              <div className="row">{STAGES.map((s) => <button key={s.id} className={`dot ${selected === s.id ? 'on' : ''}`} onClick={() => { setSelected(s.id); setStep(STAGES.indexOf(s)) }} aria-label={s.label} title={s.label} />)}</div>
            </Card>
          )}
        </div>
      )}
    </>
  )
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, streamRag } from '../api/client'
import { STAGES } from '../content'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const emptyRun = () => ({ status: 'idle', stages: {}, current: null, result: null, question: '' })

export function AppProvider({ children }) {
  const [module, setModule] = useState('studio')
  const [docs, setDocs] = useState([])
  const [activeDocId, setActiveDocId] = useState(null)
  const [status, setStatus] = useState(null)
  const [settings, setSettings] = useState({ chunk_size: 800, overlap: 150 })
  const [learning, setLearning] = useState(false)
  const [topK, setTopK] = useState(4)
  const [messages, setMessages] = useState([])
  const [liveRun, setLiveRun] = useState(emptyRun())
  const [lastRun, setLastRun] = useState(null) // finished run (for step-by-step replay)
  const [backendError, setBackendError] = useState(null)

  const refresh = useCallback(async () => {
    try {
      const [d, s] = await Promise.all([api.listDocs(), api.status()])
      setDocs(d)
      setStatus(s)
      setBackendError(null)
      setActiveDocId((cur) => (d.find((x) => x.id === cur) ? cur : d[0]?.id ?? null))
    } catch (e) {
      setBackendError(e.message)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const ask = useCallback(async (question, { docId = null } = {}) => {
    setMessages((m) => [...m, { role: 'user', content: question }])
    setLiveRun({ ...emptyRun(), status: 'running', question })
    try {
      await streamRag({ question, top_k: topK, doc_id: docId }, (event, data) => {
        if (event === 'stage_start') {
          setLiveRun((r) => ({ ...r, current: data.stage, stages: { ...r.stages, [data.stage]: { status: 'active' } } }))
        } else if (event === 'stage_end') {
          setLiveRun((r) => ({ ...r, stages: { ...r.stages, [data.stage]: { status: 'done', ...data } } }))
        } else if (event === 'stage_error') {
          setLiveRun((r) => ({ ...r, stages: { ...r.stages, [data.stage]: { status: 'error', ...data } } }))
        } else if (event === 'run_end') {
          setLiveRun((r) => ({ ...r, status: data.ok ? 'done' : 'error', current: null, result: data }))
          setLastRun(data)
          const failed = Object.values(data.stages).find((s) => s.status === 'error')
          setMessages((m) => [...m, data.ok
            ? { role: 'assistant', content: data.answer, sources: data.sources, notFound: data.not_found, runId: data.id }
            : { role: 'assistant', error: failed?.error || 'The run failed.', runId: data.id }])
        }
      })
    } catch (e) {
      setLiveRun((r) => ({ ...r, status: 'error' }))
      setMessages((m) => [...m, { role: 'assistant', error: e.message }])
    }
  }, [topK])

  const value = useMemo(() => ({
    module, setModule, docs, activeDocId, setActiveDocId, status, refresh, settings, setSettings,
    learning, setLearning, topK, setTopK, messages, setMessages, liveRun, lastRun, ask, backendError,
    activeDoc: docs.find((d) => d.id === activeDocId) || null, stageList: STAGES,
  }), [module, docs, activeDocId, status, refresh, settings, learning, topK, messages, liveRun, lastRun, ask, backendError])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

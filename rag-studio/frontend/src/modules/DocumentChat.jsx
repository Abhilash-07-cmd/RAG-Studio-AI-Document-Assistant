import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Send, Trash2, Bot, User, FileText } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { LEARN } from '../content'
import { Card, Header, Learn, Spinner, NeedIndex } from '../components/ui'
import SourceViewer from './SourceViewer'

export default function DocumentChat() {
  const { messages, setMessages, ask, liveRun, status, docs } = useApp()
  const [text, setText] = useState('')
  const [source, setSource] = useState(null)
  const end = useRef()
  const running = liveRun.status === 'running'
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, running])

  if (!status?.built) return <><Header title="AI Document Chat" subtitle="Ask questions about your PDFs." /><NeedIndex /></>

  const send = (q) => { const v = (q ?? text).trim(); if (!v || running) return; setText(''); ask(v) }
  const suggestions = ['Summarize the main points of the document.', 'What are the key terms or definitions?', `What is ${docs[0]?.filename.replace(/\.pdf$/i, '')} about?`]
  const stage = liveRun.current

  return (
    <>
      <Header title="AI Document Chat" subtitle="Answers are grounded in your uploaded documents, with clickable sources.">
        <button className="btn" onClick={() => setMessages([])} disabled={!messages.length}><Trash2 size={16} />Clear chat</button>
      </Header>
      <Learn items={LEARN.chat} />
      <div className={`chat-layout ${source ? 'with-drawer' : ''}`}>
        <Card className="chat">
          <div className="messages">
            {messages.length === 0 && (
              <div className="suggest"><Bot size={32} /><h4>Ask your first question</h4>
                {suggestions.map((s) => <button key={s} className="chip-btn" onClick={() => send(s)}>{s}</button>)}</div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>
                <span className="avatar">{m.role === 'user' ? <User size={16} /> : <Bot size={16} />}</span>
                <div className="bubble">
                  {m.error ? <div className="alert alert-error">{m.error}</div> : (
                    <>
                      {m.notFound && <div className="alert alert-warn">Not found in the uploaded documents.</div>}
                      {m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : <p>{m.content}</p>}
                      {m.sources?.length > 0 && !m.notFound && (
                        <div className="sources">{m.sources.map((s) => (
                          <button key={s.id} className="cite" onClick={() => setSource(s)}><FileText size={13} />[{s.n}] {s.filename.slice(0, 22)} p.{s.page_start}</button>))}</div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
            {running && <div className="msg assistant"><span className="avatar"><Bot size={16} /></span><div className="bubble"><Spinner label={`Working: ${stage ? stage.replace('_', ' ') : 'starting'}...`} /></div></div>}
            <div ref={end} />
          </div>
          <form className="composer" onSubmit={(e) => { e.preventDefault(); send() }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about your documents..." aria-label="Message" />
            <button className="btn primary" disabled={running || !text.trim()}><Send size={16} />Send</button>
          </form>
        </Card>
        <SourceViewer source={source} onClose={() => setSource(null)} />
      </div>
    </>
  )
}

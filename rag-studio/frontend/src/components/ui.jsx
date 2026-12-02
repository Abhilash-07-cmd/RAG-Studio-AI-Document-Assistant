import { useState } from 'react'
import { ChevronDown, Loader2, AlertTriangle, Inbox, Info } from 'lucide-react'
import { GLOSSARY } from '../content'
import { useApp } from '../context/AppContext'

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || action) && (
      <header className="card-head">
        <h3>{title}</h3>
        {action}
      </header>
    )}
    {children}
  </section>
)

export const Stat = ({ label, value, hint }) => (
  <div className="stat">
    <span className="stat-value">{value ?? <span className="na">Unavailable</span>}</span>
    <span className="stat-label">{label}</span>
    {hint && <span className="stat-hint">{hint}</span>}
  </div>
)

export const Spinner = ({ label }) => (
  <span className="spinner"><Loader2 size={16} className="spin" />{label}</span>
)

export const ErrorBox = ({ children }) => (
  <div className="alert alert-error" role="alert"><AlertTriangle size={16} />{children}</div>
)

export const Empty = ({ title, text, action }) => (
  <div className="empty">
    <Inbox size={36} />
    <h4>{title}</h4>
    <p>{text}</p>
    {action}
  </div>
)

export const Progress = ({ value }) => (
  <div className="progress"><div style={{ width: `${Math.round((value ?? 0) * 100)}%` }} /></div>
)

export const Skeleton = ({ h = 16 }) => <div className="skeleton" style={{ height: h }} />

// Hover/focus tooltip for glossary terms.
export const Term = ({ children, term }) => {
  const key = term || children
  return <abbr className="term" tabIndex={0} data-tip={GLOSSARY[key] || ''}>{children}</abbr>
}

// Collapsible "Learn" panel. Opens automatically while Learning Mode is on.
export function Learn({ items, title = 'Learn: how this works' }) {
  const { learning } = useApp()
  const [open, setOpen] = useState(null)
  return (
    <details className="learn" open={learning || undefined}>
      <summary><Info size={16} />{title}<ChevronDown size={16} className="chev" /></summary>
      <div className="learn-body">
        {items.map((it, i) => (
          <div key={it.q} className={`qa ${open === i || learning ? 'open' : ''}`}>
            <button onClick={() => setOpen(open === i ? null : i)}>{it.q}<ChevronDown size={14} /></button>
            <p>{it.a}</p>
          </div>
        ))}
      </div>
    </details>
  )
}

export const Header = ({ title, subtitle, children }) => (
  <div className="page-head">
    <div><h1>{title}</h1><p>{subtitle}</p></div>
    <div className="page-actions">{children}</div>
  </div>
)

export const NeedIndex = () => {
  const { setModule } = useApp()
  return (
    <Empty title="No index yet" text="Upload a PDF and build the index in Document Studio first."
      action={<button className="btn primary" onClick={() => setModule('studio')}>Go to Document Studio</button>} />
  )
}

export const fmtBytes = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
export const ms = (v) => (v == null ? null : `${Number(v).toFixed(v < 10 ? 1 : 0)} ms`)

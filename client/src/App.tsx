import { useEffect, useState } from 'react'
import { ask, deleteDocument, getDocuments, uploadPdf, type Doc, type Source } from './api'
import Markdown from 'react-markdown'
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  ChevronDown,
  FileText,
  MessageCircle,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import './App.css'

// Purely visual: example questions shown in the empty state
const EXAMPLES = [
  'How do I keep a user logged in?',
  'What is a closure?',
  'Why does setTimeout run after a promise?',
]

export default function App() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [selected, setSelected] = useState('') // '' = search all files
  const [uploading, setUploading] = useState(false)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [sources, setSources] = useState<Source[]>([])
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')

  const refresh = () => getDocuments().then(setDocs)
  useEffect(() => {
    refresh()
  }, [])

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      await uploadPdf(file)
      await refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  async function onDelete(name: string) {
    await deleteDocument(name)
    if (selected === name) setSelected('')
    await refresh()
  }

  async function onAsk(e: React.FormEvent) {
    e.preventDefault()
    if (!question.trim() || asking) return
    setAnswer('')
    setSources([])
    setError('')
    setAsking(true)
    try {
      await ask(question, selected || undefined, (event) => {
        if (event.type === 'sources') setSources(event.sources)
        if (event.type === 'token') setAnswer((prev) => prev + event.text)
        if (event.type === 'error') setError(event.message)
      })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setAsking(false)
    }
  }

  // Show each file+page only once
  const uniqueSources = [...new Map(sources.map((s) => [`${s.source}#${s.page}`, s])).values()]

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo-mark" aria-hidden="true">
            <BookOpen size={18} strokeWidth={2.25} />
          </span>
          <span className="brand-name">NoteBot</span>
        </div>
        <p className="topbar-sub">Upload your notes, then ask questions about them.</p>
      </header>

      <main className="layout">
        <aside className="card sidebar">
          <div className="card-head">
            <h2>Your notes</h2>
            {docs.length > 0 && <span className="count">{docs.length}</span>}
          </div>

          <label className={`dropzone${uploading ? ' is-busy' : ''}`}>
            {uploading ? (
              <>
                <span className="spinner" aria-hidden="true" />
                <span className="dz-title">Reading and embedding…</span>
                <span className="dz-help">This can take a few seconds</span>
              </>
            ) : (
              <>
                <span className="dz-icon" aria-hidden="true">
                  <UploadCloud size={22} />
                </span>
                <span className="dz-title">Upload a PDF</span>
                <span className="dz-help">PDF up to 10 MB</span>
              </>
            )}
            <input type="file" accept="application/pdf" onChange={onUpload} disabled={uploading} hidden />
          </label>

          {docs.length === 0 && <p className="muted empty-docs">No notes yet.</p>}
          <ul className="docs">
            {docs.map((d) => (
              <li key={d.source} className={`doc${selected === d.source ? ' is-active' : ''}`}>
                <span className="doc-icon" aria-hidden="true">
                  <FileText size={18} />
                </span>
                <span className="doc-text">
                  <span className="doc-name" title={d.source}>{d.source}</span>
                  <span className="doc-meta">{d.chunks} chunks</span>
                </span>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => onDelete(d.source)}
                  aria-label={`Delete ${d.source}`}
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="card chat">
          <div className="card-head chat-head">
            <h2>Ask your notes</h2>
            <span className="scope">
              <Search size={14} aria-hidden="true" />
              {selected || 'All notes'}
            </span>
          </div>

          <div className="chat-body">
            {error && (
              <div className="error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {!answer && !asking ? (
              <div className="empty">
                <div className="illustration" aria-hidden="true">
                  <span className="blob" />
                  <span className="paper paper-back" />
                  <span className="paper paper-front">
                    <i /><i /><i />
                  </span>
                  <span className="bubble-badge">
                    <MessageCircle size={20} />
                  </span>
                  <Sparkles className="spark" size={18} />
                </div>
                <h3>Ask anything about your notes</h3>
                <p className="muted">Pick an example or type your own question below.</p>
                <div className="pills">
                  {EXAMPLES.map((q) => (
                    <button type="button" key={q} className="pill" onClick={() => setQuestion(q)}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="thread">
                {question.trim() && <div className="q-bubble">{question}</div>}
                <div className="answer-row">
                  <span className="avatar" aria-hidden="true">
                    <Sparkles size={16} />
                  </span>
                  <div className="answer">
                    {asking && !answer ? (
                      <div className="thinking" aria-live="polite">
                        <span className="shimmer">Thinking…</span>
                        <span className="shimmer-line" />
                        <span className="shimmer-line short" />
                      </div>
                    ) : (
                      <div className="markdown">
                        <Markdown>{answer}</Markdown>
                        {asking && <span className="cursor">▍</span>}
                      </div>
                    )}
                    {uniqueSources.length > 0 && (
                      <div className="sources">
                        {uniqueSources.map((s) => (
                          <span key={`${s.source}#${s.page}`} className="chip">
                            <FileText size={13} aria-hidden="true" />
                            {s.source} · p.{s.page}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={onAsk} className="ask-bar">
            <div className="ask-pill">
              <label className="filter">
                <span className="sr-only">Search in</span>
                <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                  <option value="">All notes</option>
                  {docs.map((d) => (
                    <option key={d.source} value={d.source}>{d.source}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="filter-caret" aria-hidden="true" />
              </label>
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. How do I keep a user logged in?"
                aria-label="Your question"
              />
              <button
                className="send"
                disabled={asking || docs.length === 0}
                aria-label={asking ? 'Thinking…' : 'Ask'}
                title={asking ? 'Thinking…' : 'Ask'}
              >
                {asking ? <span className="spinner light" aria-hidden="true" /> : <ArrowUp size={18} strokeWidth={2.5} />}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  )
}

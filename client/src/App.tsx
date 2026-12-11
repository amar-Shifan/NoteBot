import { useEffect, useState } from 'react'
import { ask, deleteDocument, getDocuments, uploadPdf, type Doc, type Source } from './api'
import Markdown from 'react-markdown'
import './App.css'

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
    <div className="page">
      <h1>📚 NoteBot</h1>
      <p className="sub">Upload your notes, then ask questions about them.</p>

      <section className="card">
        <h2>Your notes</h2>
        <label className="upload">
          {uploading ? 'Reading and embedding…' : '＋ Upload a PDF'}
          <input type="file" accept="application/pdf" onChange={onUpload} disabled={uploading} hidden />
        </label>
        {docs.length === 0 && <p className="muted">No notes yet.</p>}
        <ul className="docs">
          {docs.map((d) => (
            <li key={d.source}>
              <span>📄 {d.source}</span>
              <span className="muted">{d.chunks} chunks</span>
              <button className="link" onClick={() => onDelete(d.source)}>Delete</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Ask</h2>
        <form onSubmit={onAsk} className="ask">
          <select value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">All notes</option>
            {docs.map((d) => (
              <option key={d.source} value={d.source}>{d.source}</option>
            ))}
          </select>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. How do I keep a user logged in?"
          />
          <button disabled={asking || docs.length === 0}>{asking ? 'Thinking…' : 'Ask'}</button>
        </form>

        {error && <p className="error">{error}</p>}
        {(answer || asking) && (
          <div className="answer">
            <Markdown>{answer}</Markdown>
            {asking && <span className="cursor">▍</span>}
          </div>
        )}
        {uniqueSources.length > 0 && (
          <div className="sources">
            {uniqueSources.map((s) => (
              <span key={`${s.source}#${s.page}`} className="chip">
                {s.source} · p.{s.page}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

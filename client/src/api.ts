export type Doc = { source: string; chunks: number }
export type Source = { source: string; page: number }

type AskEvent =
  | { type: 'sources'; sources: Source[] }
  | { type: 'token'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string }

export async function getDocuments(): Promise<Doc[]> {
  const res = await fetch('/api/documents')
  return res.json()
}

export async function uploadPdf(file: File) {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch('/api/upload', { method: 'POST', body: form })
  if (!res.ok) throw new Error((await res.json()).error ?? 'Upload failed')
  return res.json() as Promise<{ fileName: string; chunks: number }>
}

export async function deleteDocument(name: string) {
  await fetch(`/api/documents/${encodeURIComponent(name)}`, { method: 'DELETE' })
}

// Reads the SSE stream from POST /api/ask and calls onEvent for every message
export async function ask(question: string, source: string | undefined, onEvent: (e: AskEvent) => void) {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, source }),
  })
  if (!res.ok || !res.body) throw new Error('Ask failed')

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    // Each SSE message ends with a blank line ("\n\n")
    const messages = buffer.split('\n\n')
    buffer = messages.pop() ?? '' // keep the unfinished last piece for next time
    for (const msg of messages) {
      if (msg.startsWith('data: ')) onEvent(JSON.parse(msg.slice(6)))
    }
  }
}

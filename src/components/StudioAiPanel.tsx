import { useEffect, useRef, useState } from 'react'
import { Check, Copy, CornerDownLeft, Send, Sparkles, Trash2 } from 'lucide-react'
import { getApiBase } from '../lib/api'

type AiMsg = {
  id: string
  role: 'user' | 'assistant'
  content: string
  fallback?: boolean
}

const SESSION_KEY = 'salticor_studio_ai_history'
const QUICK_CHIPS = ['Explain this file', 'Find bugs', 'Write starter code', 'Add comments']

function loadHistory(): AiMsg[] {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as AiMsg[]).slice(-24) : []
  } catch {
    return []
  }
}

function parseCodeBlocks(text: string): Array<{ type: 'text' | 'code'; lang?: string; value: string }> {
  const parts: Array<{ type: 'text' | 'code'; lang?: string; value: string }> = []
  const re = /```([a-zA-Z0-9+-]*)\n([\s\S]*?)```/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push({ type: 'text', value: text.slice(last, m.index) })
    parts.push({ type: 'code', lang: m[1] || '', value: m[2].replace(/\n$/, '') })
    last = re.lastIndex
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) })
  return parts
}

export function StudioAiPanel({
  filePath,
  codeContext,
  onInsertCode,
}: {
  filePath: string
  codeContext: string
  onInsertCode: (code: string) => void
}) {
  const [messages, setMessages] = useState<AiMsg[]>(loadHistory)
  const [includeFile, setIncludeFile] = useState(true)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [insertedId, setInsertedId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(messages.slice(-24)))
    } catch {
      // Ignore quota errors
    }
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  const sendPrompt = async (raw: string) => {
    const prompt = raw.trim()
    if (!prompt || busy) return
    const userMsg: AiMsg = { id: `u-${Date.now()}`, role: 'user', content: prompt }
    const nextHist = [...messages, userMsg]
    setMessages(nextHist)
    setInput('')
    setBusy(true)

    const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/studio-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          filePath: includeFile ? filePath : '',
          language: includeFile ? ext : '',
          codeContext: includeFile ? codeContext.slice(0, 12000) : '',
          history: messages.slice(-6).map(m => ({ role: m.role, content: m.content })),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; reply?: string; fallback?: boolean }
      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply || 'SALTICOR AI could not respond right now. Please try again.',
          fallback: Boolean(data.fallback || !res.ok),
        },
      ])
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: 'Could not reach SALTICOR AI service. Check connectivity and retry.',
          fallback: true,
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  const copySnippet = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1300)
    } catch {
      // Ignore
    }
  }

  const fileName = filePath ? filePath.split('/').pop() : ''

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#0e1014' }}>
      <div style={{ padding: '8px 12px', background: '#0c0e12', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#f4f4f5' }}>
          <Sparkles size={13} color="#e11d48" /> SALTICOR AI
        </span>
        <div style={{ display: 'flex', gap: 5 }}>
          <button
            type="button"
            onClick={() => setIncludeFile(v => !v)}
            disabled={!filePath}
            style={{
              padding: '3px 7px',
              borderRadius: 5,
              border: `1px solid ${includeFile && filePath ? 'rgba(16,185,129,0.4)' : 'rgba(255,255,255,0.1)'}`,
              background: includeFile && filePath ? 'rgba(16,185,129,0.12)' : 'transparent',
              color: includeFile && filePath ? '#6ee7b7' : '#71717a',
              fontSize: 10.5,
              cursor: filePath ? 'pointer' : 'not-allowed',
            }}
          >
            {includeFile && filePath ? `Context: ${fileName}` : 'Include Open File'}
          </button>
          <button
            type="button"
            className="ps-ghost-btn"
            style={{ height: 24, padding: '0 5px' }}
            title="Clear chat"
            onClick={() => setMessages([])}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      <div style={{ padding: '8px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {QUICK_CHIPS.map(chip => (
          <button
            key={chip}
            type="button"
            className="ps-btn ps-btn-secondary ps-btn-sm"
            style={{ height: 26, fontSize: 11, padding: '0 8px' }}
            disabled={busy}
            onClick={() => void sendPrompt(chip)}
          >
            {chip}
          </button>
        ))}
      </div>

      <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'grid', gap: 10, alignContent: 'start' }}>
        {messages.length === 0 ? (
          <div className="ps-nested" style={{ fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.6 }}>
            Ask SALTICOR AI to explain code, spot bugs, write starter templates, or help with DSA, Git, Linux, and Cybersecurity.
          </div>
        ) : (
          messages.map(msg => (
            <div
              key={msg.id}
              style={{
                padding: '9px 11px',
                borderRadius: 8,
                background: msg.role === 'user' ? 'rgba(225,29,72,0.14)' : '#14171d',
                border: `1px solid ${msg.role === 'user' ? 'rgba(225,29,72,0.3)' : 'rgba(255,255,255,0.08)'}`,
                fontSize: 13,
                lineHeight: 1.55,
                color: msg.fallback ? '#fcd34d' : '#e4e4e7',
                display: 'grid',
                gap: 8,
              }}
            >
              {msg.role === 'user' ? (
                <span style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</span>
              ) : (
                parseCodeBlocks(msg.content).map((part, idx) => {
                  const key = `${msg.id}-${idx}`
                  if (part.type === 'text') {
                    return (
                      <div key={key} style={{ whiteSpace: 'pre-wrap' }}>
                        {part.value.trim()}
                      </div>
                    )
                  }
                  return (
                    <div key={key} style={{ background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, overflow: 'hidden' }}>
                      <div style={{ padding: '4px 8px', background: '#0c0e12', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="ps-mono" style={{ fontSize: 10.5, color: '#71717a' }}>{part.lang || 'code'}</span>
                        <div style={{ display: 'flex', gap: 5 }}>
                          <button type="button" className="ps-ghost-btn" style={{ height: 22, fontSize: 10.5 }} onClick={() => void copySnippet(key, part.value)}>
                            {copiedId === key ? <Check size={11} /> : <Copy size={11} />} {copiedId === key ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            className="ps-ghost-btn"
                            style={{ height: 22, fontSize: 10.5, color: '#6ee7b7' }}
                            disabled={!filePath}
                            onClick={() => {
                              onInsertCode(part.value)
                              setInsertedId(key)
                              setTimeout(() => setInsertedId(null), 1500)
                            }}
                          >
                            <CornerDownLeft size={11} /> {insertedId === key ? `Inserted into ${fileName}` : 'Insert into Editor'}
                          </button>
                        </div>
                      </div>
                      <pre className="ps-mono" style={{ margin: 0, padding: '8px 10px', fontSize: 12, color: '#e4e4e7', overflowX: 'auto' }}>
                        {part.value}
                      </pre>
                    </div>
                  )
                })
              )}
            </div>
          ))
        )}
        {busy && <div style={{ fontSize: 12, color: '#a1a1aa' }}>SALTICOR AI thinking…</div>}
      </div>

      <form
        onSubmit={e => {
          e.preventDefault()
          void sendPrompt(input)
        }}
        style={{ padding: 10, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', gap: 6, background: '#0c0e12' }}
      >
        <input
          type="text"
          className="ps-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask SALTICOR AI…"
          style={{ flex: 1, padding: '0 10px' }}
        />
        <button type="submit" className="ps-btn ps-btn-primary ps-btn-sm" style={{ height: 34 }} disabled={busy || !input.trim()} aria-label="Send prompt">
          <Send size={13} />
        </button>
      </form>
    </div>
  )
}

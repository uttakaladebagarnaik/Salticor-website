import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Maximize2, Minimize2, Terminal as TerminalIcon, Zap } from 'lucide-react'
import {
  createInitialTerminalState,
  getAutocompleteSuggestions,
  runTerminalLine,
  type TerminalState,
} from '../lib/cyberTerminal'

type LogEntry = { id: number; prompt?: string; text: string }

const QUICK_KEYS = ['TAB', '↑', '↓', '|', '/', '-', '~', 'Ctrl+L', 'Ctrl+C', 'help'] as const

export function CyberTerminal({
  liteMode,
  onToggleLiteMode,
}: {
  liteMode: boolean
  onToggleLiteMode: () => void
}) {
  const [termState, setTermState] = useState<TerminalState>(createInitialTerminalState)
  const [input, setInput] = useState('')
  const [histIdx, setHistIdx] = useState<number>(-1)
  const [fullscreen, setFullscreen] = useState(false)
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 0,
      text: 'SALTICOR Cyber Command Sandbox v1.0 (in-memory, zero remote execution).\nType `help` to list commands or `cat ~/README.txt` to begin.',
    },
  ])
  const seqRef = useRef(1)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const shortCwd = termState.cwd.replace('/home/learner', '~') || '/'
  const promptText = `learner@salticor:${shortCwd}$`

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs])

  const submitCommand = async (rawLine: string) => {
    const line = rawLine
    setInput('')
    setHistIdx(-1)
    if (!line.trim()) {
      setLogs(prev => [...prev, { id: seqRef.current++, prompt: promptText, text: '' }])
      return
    }
    const res = await runTerminalLine(line, termState)
    setTermState(res.state)
    if (res.clear) {
      setLogs([])
      return
    }
    setLogs(prev => [
      ...prev,
      { id: seqRef.current++, prompt: `${promptText} ${line}`, text: res.output },
    ])
  }

  const handleAutocomplete = () => {
    const suggestions = getAutocompleteSuggestions(input, termState)
    if (suggestions.length === 1) {
      const parts = input.split(/\s+/)
      parts[parts.length - 1] = suggestions[0]
      setInput(parts.join(' '))
    } else if (suggestions.length > 1) {
      setLogs(prev => [
        ...prev,
        { id: seqRef.current++, prompt: `${promptText} ${input}`, text: suggestions.join('  ') },
      ])
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      void submitCommand(input)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      handleAutocomplete()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (termState.history.length === 0) return
      const nextIdx = histIdx === -1 ? termState.history.length - 1 : Math.max(0, histIdx - 1)
      setHistIdx(nextIdx)
      setInput(termState.history[nextIdx])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (histIdx === -1) return
      const nextIdx = histIdx + 1
      if (nextIdx >= termState.history.length) {
        setHistIdx(-1)
        setInput('')
      } else {
        setHistIdx(nextIdx)
        setInput(termState.history[nextIdx])
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault()
      setLogs([])
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault()
      setLogs(prev => [...prev, { id: seqRef.current++, prompt: `${promptText} ${input}^C`, text: '' }])
      setInput('')
      setHistIdx(-1)
    }
  }

  const handleQuickKey = (k: (typeof QUICK_KEYS)[number]) => {
    inputRef.current?.focus()
    if (k === 'TAB') handleAutocomplete()
    else if (k === '↑') {
      if (termState.history.length === 0) return
      const nextIdx = histIdx === -1 ? termState.history.length - 1 : Math.max(0, histIdx - 1)
      setHistIdx(nextIdx)
      setInput(termState.history[nextIdx])
    } else if (k === '↓') {
      if (histIdx === -1) return
      const nextIdx = histIdx + 1
      setHistIdx(nextIdx >= termState.history.length ? -1 : nextIdx)
      setInput(nextIdx >= termState.history.length ? '' : termState.history[nextIdx])
    } else if (k === 'Ctrl+L') setLogs([])
    else if (k === 'Ctrl+C') {
      setInput('')
      setHistIdx(-1)
    } else if (k === 'help') void submitCommand('help')
    else setInput(prev => prev + k)
  }

  return (
    <div
      style={{
        position: fullscreen ? 'fixed' : 'relative',
        inset: fullscreen ? 12 : undefined,
        zIndex: fullscreen ? 80 : undefined,
        background: '#0e1014',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 12,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        flex: fullscreen ? undefined : 1,
        minHeight: fullscreen ? 'calc(100vh - 24px)' : 480,
        maxHeight: fullscreen ? 'calc(100vh - 24px)' : 'calc(100vh - 140px)',
      }}
    >
      {/* Top Bar */}
      <div style={{ padding: '9px 12px', background: '#0c0e12', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="ps-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#a1a1aa' }}>
          <TerminalIcon size={14} color="#e11d48" /> {promptText}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={onToggleLiteMode}
            title="Pause 3D background for low-RAM devices"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 9px',
              background: liteMode ? 'rgba(34,197,94,0.18)' : 'rgba(255,255,255,0.05)',
              border: `1px solid ${liteMode ? 'rgba(74,222,128,0.45)' : 'rgba(200,214,232,0.2)'}`,
              color: liteMode ? '#86efac' : '#cbd5e1',
              fontFamily: 'monospace',
              fontSize: 10.5,
              cursor: 'pointer',
            }}
          >
            <Zap size={11} /> Lite Mode: {liteMode ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => setFullscreen(f => !f)}
            aria-label="Toggle fullscreen terminal"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 8px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(200,214,232,0.2)',
              color: '#cbd5e1',
              fontFamily: 'monospace',
              fontSize: 10.5,
              cursor: 'pointer',
            }}
          >
            {fullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>
      </div>

      {/* Scrollable Output */}
      <div
        ref={scrollRef}
        onClick={() => inputRef.current?.focus()}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: 14,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 13,
          lineHeight: 1.55,
          color: '#e2e8f0',
        }}
      >
        {logs.map(entry => (
          <div key={entry.id} style={{ marginBottom: 8 }}>
            {entry.prompt && <div style={{ color: '#7dd3fc' }}>{entry.prompt}</div>}
            {entry.text && (
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#cbd5e1', fontFamily: 'inherit' }}>
                {entry.text}
              </pre>
            )}
          </div>
        ))}
      </div>

      {/* Input Line */}
      <div style={{ padding: '10px 12px', borderTop: '1px solid rgba(200,214,232,0.14)', display: 'flex', alignItems: 'center', gap: 8, background: '#04070d' }}>
        <span style={{ fontFamily: 'monospace', fontSize: 12.5, color: '#ff6b6b', flexShrink: 0 }}>$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Type a command (try: ls -la or help)"
          aria-label="Virtual terminal input"
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: '#f8fafc',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13.5,
          }}
        />
      </div>

      {/* Android Quick-Key Bar */}
      <div style={{ padding: '8px 10px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexWrap: 'nowrap', overflowX: 'auto', gap: 6, background: '#14171d' }}>
        {QUICK_KEYS.map(k => (
          <button
            key={k}
            type="button"
            onClick={() => handleQuickKey(k)}
            className="ps-mono"
            style={{
              padding: '5px 10px',
              borderRadius: 6,
              background: '#0e1014',
              border: '1px solid rgba(255,255,255,0.09)',
              color: '#d4d4d8',
              fontSize: 11.5,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  )
}

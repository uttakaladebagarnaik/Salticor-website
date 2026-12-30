import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Maximize2, Minimize2, Terminal as TerminalIcon, Zap } from 'lucide-react'
import {
  createInitialTerminalState,
  getAutocompleteSuggestions,
  runTerminalLine,
  type TerminalState,
} from '../lib/cyberTerminal'

export type TerminalLogEntry = { id: number; prompt?: string; text: string }

const QUICK_KEYS = ['TAB', '↑', '↓', '|', '/', '-', '~', 'Ctrl+L', 'Ctrl+C', 'help'] as const

export function CyberTerminal({
  liteMode,
  onToggleLiteMode,
  controlledState,
  onStateChange,
  externalLogs,
  onClearExternalLogs,
}: {
  liteMode: boolean
  onToggleLiteMode: () => void
  controlledState?: TerminalState
  onStateChange?: (next: TerminalState) => void
  externalLogs?: TerminalLogEntry[]
  onClearExternalLogs?: () => void
}) {
  const [localState, setLocalState] = useState<TerminalState>(createInitialTerminalState)
  const termState = controlledState ?? localState
  const updateState = (next: TerminalState) => {
    if (onStateChange) onStateChange(next)
    else setLocalState(next)
  }

  const [input, setInput] = useState('')
  const [histIdx, setHistIdx] = useState<number>(-1)
  const [fullscreen, setFullscreen] = useState(false)
  const [logs, setLogs] = useState<TerminalLogEntry[]>([
    {
      id: 0,
      text: 'SALTICOR Studio Terminal (in-memory sandbox). Type `help` for commands or run code with node/python/gcc/g++/java.',
    },
  ])
  const seqRef = useRef(1)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const shortCwd = termState.cwd.replace('/home/learner', '~') || '/'
  const promptText = `learner@salticor:${shortCwd}$`

  const combinedLogs = externalLogs ? [...logs, ...externalLogs] : logs

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [combinedLogs.length])

  const submitCommand = async (rawLine: string) => {
    const line = rawLine
    setInput('')
    setHistIdx(-1)
    if (!line.trim()) {
      setLogs(prev => [...prev, { id: seqRef.current++, prompt: promptText, text: '' }])
      return
    }
    const res = await runTerminalLine(line, termState)
    updateState(res.state)
    if (res.clear) {
      setLogs([])
      onClearExternalLogs?.()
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
      onClearExternalLogs?.()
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
    } else if (k === 'Ctrl+L') {
      setLogs([])
      onClearExternalLogs?.()
    } else if (k === 'Ctrl+C') {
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
        border: fullscreen ? '1px solid rgba(255,255,255,0.14)' : 'none',
        borderRadius: fullscreen ? 12 : 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: fullscreen ? 'calc(100vh - 24px)' : 180,
        height: '100%',
      }}
    >
      <div style={{ padding: '7px 12px', background: '#0c0e12', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="ps-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 11.5, color: '#a1a1aa' }}>
          <TerminalIcon size={13} color="#e11d48" /> {promptText}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={onToggleLiteMode}
            title="Toggle Lite Mode"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 8px',
              borderRadius: 5,
              background: liteMode ? 'rgba(16,185,129,0.14)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${liteMode ? 'rgba(16,185,129,0.4)' : 'rgba(255,255,255,0.1)'}`,
              color: liteMode ? '#6ee7b7' : '#a1a1aa',
              fontFamily: 'monospace',
              fontSize: 10.5,
              cursor: 'pointer',
            }}
          >
            <Zap size={11} /> Lite: {liteMode ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => setFullscreen(f => !f)}
            aria-label="Toggle fullscreen terminal"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '3px 7px',
              borderRadius: 5,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#a1a1aa',
              cursor: 'pointer',
            }}
          >
            {fullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onClick={() => inputRef.current?.focus()}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '10px 12px',
          fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 12.5,
          lineHeight: 1.55,
          color: '#e4e4e7',
        }}
      >
        {combinedLogs.map(entry => (
          <div key={entry.id} style={{ marginBottom: 6 }}>
            {entry.prompt && <div style={{ color: '#a1a1aa' }}>{entry.prompt}</div>}
            {entry.text && (
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#e4e4e7', fontFamily: 'inherit' }}>
                {entry.text}
              </pre>
            )}
          </div>
        ))}
      </div>

      <div style={{ padding: '8px 12px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: 8, background: '#09090b' }}>
        <span className="ps-mono" style={{ fontSize: 12, color: '#e11d48', flexShrink: 0 }}>$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Type command (ls, cat, node, python, gcc, g++, java)…"
          aria-label="Virtual terminal input"
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: '#f4f4f5',
            fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13,
          }}
        />
      </div>

      <div style={{ padding: '6px 10px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexWrap: 'nowrap', overflowX: 'auto', gap: 5, background: '#14171d' }}>
        {QUICK_KEYS.map(k => (
          <button
            key={k}
            type="button"
            onClick={() => handleQuickKey(k)}
            className="ps-mono"
            style={{
              padding: '4px 9px',
              borderRadius: 5,
              background: '#0e1014',
              border: '1px solid rgba(255,255,255,0.09)',
              color: '#d4d4d8',
              fontSize: 11,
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

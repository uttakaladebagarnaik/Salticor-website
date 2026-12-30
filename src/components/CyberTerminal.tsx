import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, ChevronUp, Maximize2, Minimize2, Terminal as TerminalIcon, Trash2, Zap } from 'lucide-react'
import {
  createInitialTerminalState,
  getAutocompleteSuggestions,
  runTerminalLine,
  type TerminalState,
} from '../lib/cyberTerminal'
import { getFileBadge } from '../lib/syntaxHighlight'

export type TerminalLogEntry = { id: number; prompt?: string; text: string }

const QUICK_KEYS = ['TAB', '↑', '↓', '|', '/', '-', '~', 'Ctrl+L', 'Ctrl+C', 'help'] as const

function renderColoredLine(line: string) {
  if (/^(Command not found|fatal:|error:|.+?: No such|.+?: missing|.+?: usage|.+?: invalid|.+?: refusing|Rate limit|Compiler service|Exited with code|-\s)/i.test(line.trim())) {
    return <span style={{ color: '#fb7185' }}>{line}</span>
  }
  if (/^\s*(staged:|new file:|Staged |Initialized empty|Reinitialized|Switched to|Created branch|Added remote|Simulated check OK|\+\s|\[.+\s[0-9a-f]{7}\])/.test(line)) {
    return <span style={{ color: '#34d399' }}>{line}</span>
  }
  if (/^\s*(modified:|untracked:|On branch |\* |commit [0-9a-f]{7}|diff --git)/.test(line)) {
    return <span style={{ color: '#fbbf24' }}>{line}</span>
  }
  if (/^(Available commands:|git commands:|  Navigation:|  Files\/Logs:|  System:|  Crypto:|  Run Code:|  Git:|  Redirect:)/.test(line)) {
    return <span style={{ color: '#fbbf24', fontWeight: 600 }}>{line}</span>
  }
  if (/(Preview refreshed|Saved \d+|Linked device folder|Imported \d+|Exported workspace|updated .+ ->)/i.test(line)) {
    return <span style={{ color: '#34d399' }}>{line}</span>
  }
  // Colorize ls-style entries
  if (line.includes('  ') && !line.includes(': ')) {
    return (
      <>
        {line.split(/(\s{2,})/).map((part, i) => {
          if (/^\s+$/.test(part)) return <span key={i}>{part}</span>
          if (part.endsWith('/')) return <span key={i} style={{ color: '#38bdf8', fontWeight: 700 }}>{part}</span>
          if (/\.[a-z0-9]+$/i.test(part)) {
            const b = getFileBadge(part)
            return <span key={i} style={{ color: b.color }}>{part}</span>
          }
          return <span key={i}>{part}</span>
        })}
      </>
    )
  }
  return <span>{line}</span>
}

function renderColoredPrompt(prompt: string) {
  const m = prompt.match(/^([^:]+):([^\s$]+)\$\s?(.*)$/)
  if (!m) return <span style={{ color: '#7dd3fc' }}>{prompt}</span>
  return (
    <>
      <span style={{ color: '#34d399', fontWeight: 600 }}>{m[1]}</span>
      <span style={{ color: '#71717a' }}>:</span>
      <span style={{ color: '#38bdf8' }}>{m[2]}</span>
      <span style={{ color: '#f43f5e', fontWeight: 700 }}> $ </span>
      <span style={{ color: '#f4f4f5' }}>{m[3]}</span>
    </>
  )
}

export function CyberTerminal({
  liteMode,
  onToggleLiteMode,
  controlledState,
  onStateChange,
  externalLogs,
  onClearExternalLogs,
  collapsed = false,
  onToggleCollapse,
}: {
  liteMode: boolean
  onToggleLiteMode: () => void
  controlledState?: TerminalState
  onStateChange?: (next: TerminalState) => void
  externalLogs?: TerminalLogEntry[]
  onClearExternalLogs?: () => void
  collapsed?: boolean
  onToggleCollapse?: () => void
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
  const [runningCmd, setRunningCmd] = useState(false)
  const [logs, setLogs] = useState<TerminalLogEntry[]>([
    {
      id: 0,
      text: 'SALTICOR Studio Terminal (in-memory sandbox). Type `help` for commands.',
    },
  ])
  const seqRef = useRef(1)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const shortCwd = termState.cwd.replace('/home/learner', '~') || '/'
  const promptText = `learner@salticor:${shortCwd}$`
  const combinedLogs = externalLogs ? [...logs, ...externalLogs] : logs

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [combinedLogs.length])

  const clearAll = () => {
    setLogs([])
    onClearExternalLogs?.()
  }

  const submitCommand = async (rawLine: string) => {
    const line = rawLine
    setInput('')
    setHistIdx(-1)
    if (!line.trim()) {
      setLogs(prev => [...prev, { id: seqRef.current++, prompt: promptText, text: '' }])
      return
    }
    setRunningCmd(true)
    try {
      const res = await runTerminalLine(line, termState)
      updateState(res.state)
      if (res.clear) {
        clearAll()
        return
      }
      setLogs(prev => [...prev, { id: seqRef.current++, prompt: `${promptText} ${line}`, text: res.output }])
    } finally {
      setRunningCmd(false)
    }
  }

  const handleAutocomplete = () => {
    const suggestions = getAutocompleteSuggestions(input, termState)
    if (suggestions.length === 1) {
      const parts = input.split(/\s+/)
      parts[parts.length - 1] = suggestions[0]
      setInput(parts.join(' '))
    } else if (suggestions.length > 1) {
      setLogs(prev => [...prev, { id: seqRef.current++, prompt: `${promptText} ${input}`, text: suggestions.join('  ') }])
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
      clearAll()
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
    } else if (k === 'Ctrl+L') clearAll()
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
        background: '#0b0e14',
        border: fullscreen ? '1px solid rgba(255,255,255,0.14)' : 'none',
        borderRadius: fullscreen ? 12 : 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        height: '100%',
      }}
    >
      <div style={{ padding: '7px 12px', background: '#0c0e12', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="ps-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 11.5 }}>
          <TerminalIcon size={13} color="#e11d48" />
          <span style={{ color: '#34d399', fontWeight: 600 }}>TERMINAL</span>
          <span style={{ color: '#71717a' }}>{shortCwd}</span>
          {runningCmd && <span style={{ color: '#fbbf24' }}>• running…</span>}
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          <button type="button" onClick={clearAll} title="Clear output" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 7px', borderRadius: 5, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', color: '#a1a1aa', fontSize: 10.5, cursor: 'pointer' }}>
            <Trash2 size={11} /> Clear
          </button>
          <button
            type="button"
            onClick={onToggleLiteMode}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 7px',
              borderRadius: 5,
              background: liteMode ? 'rgba(16,185,129,0.14)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${liteMode ? 'rgba(16,185,129,0.4)' : 'rgba(255,255,255,0.09)'}`,
              color: liteMode ? '#6ee7b7' : '#a1a1aa',
              fontSize: 10.5,
              cursor: 'pointer',
            }}
          >
            <Zap size={11} /> Lite
          </button>
          {onToggleCollapse && !fullscreen && (
            <button type="button" onClick={onToggleCollapse} aria-label="Toggle terminal height" style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 6px', borderRadius: 5, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', color: '#a1a1aa', cursor: 'pointer' }}>
              {collapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          )}
          <button type="button" onClick={() => setFullscreen(f => !f)} aria-label="Toggle fullscreen terminal" style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 6px', borderRadius: 5, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', color: '#a1a1aa', cursor: 'pointer' }}>
            {fullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          <div
            ref={scrollRef}
            onClick={() => inputRef.current?.focus()}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '10px 14px',
              fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 12.5,
              lineHeight: 1.65,
              color: '#e4e4e7',
            }}
          >
            {combinedLogs.map(entry => (
              <div key={entry.id} style={{ marginBottom: 7 }}>
                {entry.prompt && <div>{renderColoredPrompt(entry.prompt)}</div>}
                {entry.text && (
                  <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                    {entry.text.split('\n').map((ln, idx) => (
                      <div key={idx}>{renderColoredLine(ln)}</div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ padding: '8px 14px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: 6, background: '#09090b' }}>
            <span className="ps-mono" style={{ fontSize: 12, color: '#34d399', flexShrink: 0 }}>learner@salticor</span>
            <span className="ps-mono" style={{ fontSize: 12, color: '#71717a', flexShrink: 0 }}>:</span>
            <span className="ps-mono" style={{ fontSize: 12, color: '#38bdf8', flexShrink: 0 }}>{shortCwd}</span>
            <span className="ps-mono" style={{ fontSize: 12, color: '#f43f5e', fontWeight: 700, flexShrink: 0 }}>$</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ls, cat, node, python, gcc, g++, java…"
              aria-label="Virtual terminal input"
              style={{
                flex: 1,
                minWidth: 0,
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
                style={{ padding: '4px 9px', borderRadius: 5, background: '#0e1014', border: '1px solid rgba(255,255,255,0.09)', color: '#d4d4d8', fontSize: 11, cursor: 'pointer', flexShrink: 0 }}
              >
                {k}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

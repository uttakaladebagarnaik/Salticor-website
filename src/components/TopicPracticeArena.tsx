import { useEffect, useMemo, useState } from 'react'
import {
  Bookmark,
  Briefcase,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Lightbulb,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react'
import type { PracticeDifficulty } from '../data/practiceBank'
import { ALL_TOPIC_CHALLENGES, TOPIC_DOMAINS, type TopicChallenge, type TopicDomain } from '../data/topicPractice'
import type { ArenaExecutionResult } from '../lib/practiceRunner'
import { runTopicChallenge } from '../lib/topicValidator'

type StatusFilter = 'All' | 'Solved' | 'Unsolved' | 'Saved'

const TOPIC_DRAFTS_KEY = 'salticor_topic_drafts'

function loadTopicDrafts(): Record<string, string> {
  try {
    const raw = localStorage.getItem(TOPIC_DRAFTS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') out[k] = v
    }
    return out
  } catch {
    return {}
  }
}

function diffClass(diff: PracticeDifficulty) {
  if (diff === 'Beginner') return 'easy'
  if (diff === 'Intermediate') return 'medium'
  return 'hard'
}

export type TopicPracticeArenaProps = {
  solvedIds: string[]
  bookmarks: string[]
  onAwardSolvedOnce: (challenge: TopicChallenge) => boolean
  onToggleBookmark: (id: string) => void
  onRecordAttempt?: (challenge: TopicChallenge, passed: boolean, durationMs: number) => void
  onOpenInScratchpad?: (filename: string, content: string) => void
  onAskTutor: (ctx: {
    challenge: TopicChallenge
    code: string
    terminalError: string
  }) => void
}

function getToolExt(tool: string, execLang?: string): string {
  const t = (execLang || tool).toLowerCase()
  if (t.includes('python') || t.includes('pandas') || t.includes('numpy')) return '.py'
  if (t.includes('javascript')) return '.js'
  if (t.includes('typescript')) return '.ts'
  if (t.includes('sql') || t.includes('postgres')) return '.sql'
  if (t.includes('bash') || t.includes('linux')) return '.sh'
  if (t.includes('html') || t.includes('css')) return '.html'
  if (t.includes('docker')) return '.dockerfile'
  if (t.includes('yaml') || t.includes('kubernetes') || t.includes('ci/cd')) return '.yml'
  if (t.includes('json')) return '.json'
  if (t.includes('c')) return '.c'
  return '.txt'
}

export function TopicPracticeArena({
  solvedIds,
  bookmarks,
  onAwardSolvedOnce,
  onToggleBookmark,
  onRecordAttempt,
  onOpenInScratchpad,
  onAskTutor,
}: TopicPracticeArenaProps) {
  const [domain, setDomain] = useState<'All' | TopicDomain>('All')
  const [toolFilter, setToolFilter] = useState('All')
  const [diffFilter, setDiffFilter] = useState<'All' | PracticeDifficulty>('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [search, setSearch] = useState('')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobilePane, setMobilePane] = useState<'list' | 'workspace'>('workspace')

  const [selectedId, setSelectedId] = useState(ALL_TOPIC_CHALLENGES[0]?.id ?? '')
  const [drafts, setDrafts] = useState<Record<string, string>>(loadTopicDrafts)
  const [copiedCode, setCopiedCode] = useState(false)
  const [revealedHints, setRevealedHints] = useState<Record<string, number>>({})

  const [execBusy, setExecBusy] = useState(false)
  const [execStatus, setExecStatus] = useState('')
  const [execMode, setExecMode] = useState<'run' | 'submit' | null>(null)
  const [execResult, setExecResult] = useState<ArenaExecutionResult | null>(null)
  const [terminalNote, setTerminalNote] = useState('')
  const [terminalTab, setTerminalTab] = useState<'output' | 'checks'>('output')
  const [lastErrors, setLastErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    try {
      localStorage.setItem(TOPIC_DRAFTS_KEY, JSON.stringify(drafts))
    } catch {
      // ignore quota
    }
  }, [drafts])

  const domainPool = useMemo(() => {
    if (domain === 'All') return ALL_TOPIC_CHALLENGES
    return ALL_TOPIC_CHALLENGES.filter(c => c.domain === domain)
  }, [domain])

  const availableTools = useMemo(
    () => ['All', ...Array.from(new Set(domainPool.map(c => c.tool))).sort()],
    [domainPool],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return domainPool.filter(c => {
      if (toolFilter !== 'All' && c.tool !== toolFilter) return false
      if (diffFilter !== 'All' && c.difficulty !== diffFilter) return false
      const isSolved = solvedIds.includes(c.id)
      const isSaved = bookmarks.includes(c.id)
      if (statusFilter === 'Solved' && !isSolved) return false
      if (statusFilter === 'Unsolved' && isSolved) return false
      if (statusFilter === 'Saved' && !isSaved) return false
      if (q && !`${c.title} ${c.domain} ${c.tool} ${c.scenario}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [domainPool, toolFilter, diffFilter, statusFilter, search, solvedIds, bookmarks])

  useEffect(() => {
    if (filtered.length > 0 && !filtered.some(c => c.id === selectedId)) {
      setSelectedId(filtered[0].id)
      setExecResult(null)
      setTerminalNote('')
      setTerminalTab('output')
    }
  }, [filtered, selectedId])

  const selected = useMemo(
    () => filtered.find(c => c.id === selectedId) ?? filtered[0] ?? ALL_TOPIC_CHALLENGES[0],
    [filtered, selectedId],
  )

  const domainSolvedCount = useMemo(
    () => domainPool.filter(c => solvedIds.includes(c.id)).length,
    [domainPool, solvedIds],
  )
  const domainPct = Math.round((domainSolvedCount / Math.max(1, domainPool.length)) * 100)

  const draftKey = `${selected.id}:${selected.tool}`
  const currentCode = drafts[draftKey] ?? selected.starterCode
  const isSolved = solvedIds.includes(selected.id)
  const isSaved = bookmarks.includes(selected.id)
  const hintsShown = revealedHints[selected.id] ?? 0
  const latestError = lastErrors[selected.id] ?? ''

  const runChallenge = async (mode: 'run' | 'submit') => {
    if (execBusy) return
    setExecBusy(true)
    setExecMode(mode)
    setExecStatus(
      selected.mode === 'executable'
        ? mode === 'submit'
          ? `Running all visible & hidden tests (${selected.execLang})…`
          : `Running sample tests (${selected.execLang})…`
        : `Validating ${selected.tool} syntax, structure & safety rules…`,
    )
    setTerminalNote('')
    setTerminalTab('output')

    const result = await runTopicChallenge({
      challenge: selected,
      code: currentCode,
      mode,
      onStatus: msg => setExecStatus(msg),
    })

    setExecResult(result)
    setExecBusy(false)
    setExecStatus('')

    const passedRun = Boolean(result.ok && result.exitCode === 0)
    onRecordAttempt?.(selected, passedRun, result.durationMs)

    if (!passedRun) {
      const errMsg = result.stderr || 'Validation failed. Submit is locked until all errors are fixed.'
      setLastErrors(prev => ({ ...prev, [selected.id]: errMsg }))
      if (mode === 'submit') {
        setTerminalNote('[PRACTICE-ONLY · BLOCKED] Zero-error requirement not met — fix errors or failing checks.')
      }
      if (result.caseResults.length > 0) setTerminalTab('checks')
      return
    }

    setLastErrors(prev => {
      const next = { ...prev }
      delete next[selected.id]
      return next
    })

    if (mode === 'submit') {
      const awarded = onAwardSolvedOnce(selected)
      if (awarded) {
        setTerminalNote(`[PRACTICE-ONLY · PASSED] All ${result.caseResults.length}/${result.caseResults.length} checks passed! Recorded in local progress.`)
      } else {
        setTerminalNote('[ALREADY COMPLETED] All checks passed — no duplicate reward recorded.')
      }
    } else {
      setTerminalNote(`[SAMPLE PASSED] ${result.caseResults.length}/${result.caseResults.length} checks passed (Practice-Only).`)
    }
    setTerminalTab('checks')
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 1400)
    } catch {
      setCopiedCode(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      {/* Boxed Domain Switcher Strip + Skill Readiness Meter */}
      <div className="ps-domain-strip">
        <div className="ps-domain-pills" role="tablist" aria-label="Career domain filter">
          <button
            type="button"
            className={`ps-domain-pill${domain === 'All' ? ' is-selected' : ''}`}
            onClick={() => {
              setDomain('All')
              setToolFilter('All')
            }}
          >
            All Domains <span className="ps-mono ps-domain-count">{ALL_TOPIC_CHALLENGES.length}</span>
          </button>
          {TOPIC_DOMAINS.map(d => {
            const count = ALL_TOPIC_CHALLENGES.filter(c => c.domain === d).length
            return (
              <button
                key={d}
                type="button"
                className={`ps-domain-pill${domain === d ? ' is-selected' : ''}`}
                onClick={() => {
                  setDomain(d)
                  setToolFilter('All')
                }}
              >
                {d} <span className="ps-mono ps-domain-count">{count}</span>
              </button>
            )
          })}
        </div>

        <div className="ps-readiness-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.03em' }}>
              {domain === 'All' ? 'Skill Readiness' : domain}
            </span>
            <span className="ps-mono" style={{ fontSize: 11, color: '#00d5ff', fontWeight: 700 }}>
              {domainSolvedCount} / {domainPool.length} Solved
            </span>
          </div>
          <div className="ps-progress-track" style={{ width: '100%' }} aria-hidden="true">
            <div className="ps-progress-fill" style={{ width: `${domainPct}%` }} />
          </div>
        </div>
      </div>

      {/* Mobile List/Workspace Toggle */}
      <div className="ps-mobile-pane-switch">
        <button type="button" className={`ps-mobile-pane-btn${mobilePane === 'list' ? ' is-current' : ''}`} onClick={() => setMobilePane('list')}>
          Challenges ({filtered.length})
        </button>
        <button type="button" className={`ps-mobile-pane-btn${mobilePane === 'workspace' ? ' is-current' : ''}`} onClick={() => setMobilePane('workspace')}>
          Workspace
        </button>
      </div>

      <div className={`ps-split${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}>
        {/* Left Sidebar */}
        {!sidebarCollapsed && (
          <aside className={`ps-sidebar${mobilePane === 'workspace' ? ' is-hidden-mobile' : ''}`}>
            <div className="ps-sidebar-filters">
              <div style={{ position: 'relative' }}>
                <Search size={14} color="#71717a" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="ps-input"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search challenges…"
                  style={{ width: '100%', boxSizing: 'border-box', paddingLeft: 32, paddingRight: 10 }}
                />
              </div>
              <div className="ps-filter-row">
                <select className="ps-select" aria-label="Filter by tool" value={toolFilter} onChange={e => setToolFilter(e.target.value)}>
                  {availableTools.map(t => (
                    <option key={t} value={t}>{t === 'All' ? 'All Tools' : t}</option>
                  ))}
                </select>
                <select className="ps-select" aria-label="Filter by difficulty" value={diffFilter} onChange={e => setDiffFilter(e.target.value as 'All' | PracticeDifficulty)}>
                  <option value="All">All Difficulty</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <select className="ps-select" aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)}>
                  <option value="All">All Status</option>
                  <option value="Solved">Solved</option>
                  <option value="Unsolved">Unsolved</option>
                  <option value="Saved">Saved</option>
                </select>
              </div>
            </div>

            <div className="ps-list-scroll">
              {filtered.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', fontSize: 13, color: '#71717a' }}>No challenges match your filters.</div>
              ) : (
                filtered.map(ch => {
                  const sel = ch.id === selected.id
                  const sol = solvedIds.includes(ch.id)
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(ch.id)
                        setMobilePane('workspace')
                        setExecResult(null)
                        setTerminalNote('')
                        setTerminalTab('output')
                      }}
                      className={`ps-list-row${sel ? ' is-selected' : ''}${sol ? ' is-solved' : ''}`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {sol ? <CheckCircle2 size={14} color="#10b981" style={{ flexShrink: 0 }} /> : <Circle size={14} color="#52525b" style={{ flexShrink: 0 }} />}
                        <span style={{ fontSize: 13.5, fontWeight: 500, color: '#f4f4f5', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ch.title}
                        </span>
                        {sol ? (
                          <span className="ps-solved-chip">SOLVED</span>
                        ) : (
                          <span className="ps-mono" style={{ fontSize: 11.5 }}>+{ch.xp} XP</span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, paddingLeft: 22, fontSize: 11.5, color: '#94a3b8' }}>
                        <span className={`ps-diff-dot ${diffClass(ch.difficulty)}`} />
                        <span>{ch.difficulty}</span>
                        <span>· {ch.tool}</span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </aside>
        )}

        {/* Right Workspace Pane */}
        <section className={`ps-workspace${mobilePane === 'list' ? ' is-hidden-mobile' : ''}`}>
          <div className="ps-workspace-scroll">
            {/* Header Card */}
            <div className="ps-problem-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className="ps-btn ps-btn-secondary ps-btn-sm ps-sidebar-toggle-desktop"
                    onClick={() => setSidebarCollapsed(v => !v)}
                    title={sidebarCollapsed ? 'Expand challenge list' : 'Collapse challenge list'}
                    aria-label={sidebarCollapsed ? 'Expand challenge list' : 'Collapse challenge list'}
                  >
                    {sidebarCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
                  </button>
                  <h1 style={{ margin: 0, fontSize: 'clamp(1.18rem, 2.3vw, 1.48rem)', fontWeight: 600, letterSpacing: -0.3 }}>
                    {selected.title}
                  </h1>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <span className={`ps-badge ${diffClass(selected.difficulty)}`}>{selected.difficulty}</span>
                  <span className="ps-badge">{selected.domain}</span>
                  <span className="ps-badge ps-tool-badge">{selected.tool}</span>
                  <span className="ps-badge">{selected.mode === 'executable' ? 'Live Runner' : 'Query / Rule Validator'}</span>
                  {isSolved ? (
                    <span className="ps-solved-chip">SOLVED ✓</span>
                  ) : (
                    <span className="ps-mono" style={{ fontSize: 12, color: '#a1a1aa' }}>+{selected.xp} XP</span>
                  )}
                </div>
              </div>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => onToggleBookmark(selected.id)} aria-label="Toggle bookmark">
                <Bookmark size={14} fill={isSaved ? '#f59e0b' : 'none'} color={isSaved ? '#f59e0b' : 'currentColor'} />
                {isSaved ? 'Saved' : 'Save'}
              </button>
            </div>

            {/* Real-World Context Banner */}
            <div className="ps-context-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 800, color: '#00d5ff', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <Briefcase size={13} /> Real-World Context · Why Companies Ask This
              </div>
              <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.55 }}>{selected.whyItMatters}</div>
            </div>

            {/* Scenario & Deliverable */}
            <div style={{ display: 'grid', gap: 8 }}>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: '#e2e8f0' }}>{selected.scenario}</p>
              <div className="ps-nested" style={{ fontSize: 13, color: '#cbd5e1', borderLeft: '4px solid #e63946' }}>
                <strong style={{ color: '#f8fafc' }}>Deliverable:</strong> {selected.deliverable}
              </div>
            </div>

            {/* Examples */}
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#00d5ff', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Examples</div>
              {selected.examples.map((ex, i) => (
                <div key={i} className="ps-nested ps-example-card ps-mono" style={{ fontSize: 12.5, display: 'grid', gap: 4 }}>
                  <div><span style={{ color: '#64748b' }}>Input:  </span><span style={{ color: '#f1f5f9' }}>{ex.input}</span></div>
                  <div><span style={{ color: '#64748b' }}>Output: </span><span style={{ color: '#6ee7b7' }}>{ex.output}</span></div>
                  <div style={{ color: '#94a3b8', fontFamily: 'inherit', fontSize: 12, marginTop: 2 }}>{ex.explanation}</div>
                </div>
              ))}
            </div>

            {/* Constraints */}
            <div style={{ display: 'grid', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#fda4af', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Constraints &amp; Rules</div>
              <div className="ps-constraints-card">
                <ul style={{ margin: 0, paddingLeft: 18, color: '#cbd5e1', fontSize: 13, lineHeight: 1.65 }}>
                  {selected.constraints.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Code / Formula / Query Editor */}
            <div className="ps-editor-card">
              <div className="ps-editor-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="ps-badge ps-tool-badge">{selected.tool}</span>
                  <span className="ps-mono" style={{ fontSize: 11, color: '#64748b' }}>
                    {selected.mode === 'executable' ? 'Executable Test Harness' : 'Strict Syntax & Rule Validator'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {onOpenInScratchpad && (
                    <button
                      type="button"
                      className="ps-ghost-btn"
                      style={{ height: 28, color: '#00d5ff' }}
                      title="Open this challenge inside the Scratchpad Monaco IDE"
                      onClick={() => {
                        const ext = getToolExt(selected.tool, selected.execLang)
                        onOpenInScratchpad(`${selected.id}${ext}`, currentCode)
                      }}
                    >
                      <ExternalLink size={12} /> Open in Scratchpad
                    </button>
                  )}
                  <button type="button" className="ps-ghost-btn" style={{ height: 28 }} onClick={() => void copyCode()}>
                    {copiedCode ? <Check size={12} /> : <Copy size={12} />} {copiedCode ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    className="ps-ghost-btn"
                    style={{ height: 28 }}
                    onClick={() => {
                      setDrafts(prev => {
                        const next = { ...prev }
                        delete next[draftKey]
                        return next
                      })
                      setExecResult(null)
                      setTerminalNote('')
                    }}
                  >
                    <RotateCcw size={12} /> Reset
                  </button>
                </div>
              </div>
              <textarea
                value={currentCode}
                onChange={e => setDrafts(prev => ({ ...prev, [draftKey]: e.target.value }))}
                onKeyDown={e => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault()
                    void runChallenge(e.shiftKey ? 'submit' : 'run')
                  }
                }}
                spellCheck={false}
                aria-label={`${selected.tool} solution editor`}
                className="ps-editor-textarea"
                style={{ minHeight: 220 }}
              />
              <div className="ps-editor-footer">
                <div className="ps-mono" style={{ fontSize: 11, color: '#64748b' }}>
                  Auto-saved · Ctrl+Enter Run · Ctrl+Shift+Enter Submit
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="ps-btn ps-btn-run ps-btn-sm" disabled={execBusy} onClick={() => void runChallenge('run')}>
                    <Play size={13} /> {execBusy && execMode === 'run' ? 'Running…' : 'Run'}
                  </button>
                  <button type="button" className="ps-btn ps-btn-submit ps-btn-sm" disabled={execBusy} onClick={() => void runChallenge('submit')}>
                    <CheckCircle2 size={13} /> {execBusy && execMode === 'submit' ? 'Verifying…' : 'Submit'}
                  </button>
                </div>
              </div>
            </div>

            {/* Integrated Terminal & Validation Console */}
            <div className="ps-terminal-card" aria-label="Topic Practice terminal console">
              <div className="ps-terminal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="ps-terminal-badge">
                    <Terminal size={12} /> TERMINAL
                  </span>
                  {execBusy ? (
                    <span className="ps-exit-pill is-running">RUNNING</span>
                  ) : execResult ? (
                    <span className={`ps-exit-pill ${execResult.timedOut ? 'is-timeout' : execResult.ok && execResult.exitCode === 0 ? 'is-pass' : 'is-fail'}`}>
                      {execResult.timedOut ? 'TIMEOUT' : `EXIT ${execResult.exitCode}`}
                    </span>
                  ) : (
                    <span className="ps-exit-pill is-idle">READY</span>
                  )}
                  {execResult && !execBusy && (
                    <span className="ps-mono" style={{ fontSize: 11, color: '#94a3b8' }}>
                      {execResult.durationMs} ms · {execResult.engine}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="ps-ghost-btn"
                  style={{ height: 26 }}
                  onClick={() => {
                    setExecResult(null)
                    setTerminalNote('')
                    setExecStatus('')
                  }}
                >
                  <Trash2 size={12} /> Clear
                </button>
              </div>

              <div className="ps-terminal-tabs">
                <button type="button" className={`ps-terminal-tab${terminalTab === 'output' ? ' is-selected' : ''}`} onClick={() => setTerminalTab('output')}>
                  Output
                </button>
                <button type="button" className={`ps-terminal-tab${terminalTab === 'checks' ? ' is-selected' : ''}`} onClick={() => setTerminalTab('checks')}>
                  {selected.mode === 'executable' ? 'Test Cases' : 'Checks'}
                  {execResult?.caseResults.length ? (
                    <span className="ps-mono" style={{ fontSize: 10.5, marginLeft: 5 }}>
                      {execResult.caseResults.filter(c => c.passed).length}/{execResult.caseResults.length}
                    </span>
                  ) : null}
                </button>
              </div>

              <div className="ps-terminal-body">
                {execBusy && <div style={{ color: '#00d5ff', fontSize: 12.5 }}>&gt; {execStatus || 'Executing…'}</div>}

                {!execBusy && terminalNote && (
                  <div className={`ps-terminal-note${execResult?.ok ? ' is-pass' : ' is-fail'}`}>{terminalNote}</div>
                )}

                {!execBusy && terminalTab === 'output' && (
                  !execResult ? (
                    <div style={{ color: '#64748b', fontSize: 12.5 }}>
                      Click <strong style={{ color: '#cbd5e1' }}>Run</strong> (<span className="ps-mono">Ctrl+Enter</span>) to test or validate your {selected.tool} solution, or <strong style={{ color: '#cbd5e1' }}>Submit</strong> (<span className="ps-mono">Ctrl+Shift+Enter</span>) to verify all checks and earn XP.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {execResult.stdout && (
                        <div>
                          <div className="ps-terminal-label">stdout</div>
                          <pre className="ps-terminal-pre">{execResult.stdout}</pre>
                        </div>
                      )}
                      {execResult.stderr && (
                        <div>
                          <div className="ps-terminal-label is-err">stderr / diagnostics</div>
                          <pre className="ps-terminal-pre is-err">{execResult.stderr}</pre>
                        </div>
                      )}
                    </div>
                  )
                )}

                {!execBusy && terminalTab === 'checks' && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {selected.mode === 'executable' && selected.testCases ? (
                      <>
                        {selected.testCases.visible.map(tc => {
                          const res = execResult?.caseResults.find(r => r.id === tc.id)
                          return (
                            <div key={tc.id} className={`ps-testcase-card${res ? (res.passed ? ' is-pass' : ' is-fail') : ''}`}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: '#e2e8f0' }}>{tc.label}</span>
                                <span className={`ps-case-pill ${res ? (res.passed ? 'is-pass' : 'is-fail') : 'is-pending'}`}>
                                  {res ? (res.passed ? 'PASS' : 'FAIL') : 'NOT RUN'}
                                </span>
                              </div>
                              <div className="ps-mono" style={{ fontSize: 12, display: 'grid', gap: 3, marginTop: 6 }}>
                                <div><span style={{ color: '#64748b' }}>Input:    </span><span style={{ color: '#f1f5f9' }}>{tc.inputDisplay}</span></div>
                                <div><span style={{ color: '#64748b' }}>Expected: </span><span style={{ color: '#6ee7b7' }}>{tc.expectedDisplay}</span></div>
                                {res && <div><span style={{ color: '#64748b' }}>Got:      </span><span style={{ color: res.passed ? '#6ee7b7' : '#fda4af' }}>{res.gotDisplay}</span></div>}
                              </div>
                            </div>
                          )
                        })}
                        <div className="ps-testcase-card">
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>
                            Hidden Edge Cases ({selected.testCases.hidden.length}) — evaluated on Submit
                          </div>
                        </div>
                      </>
                    ) : (
                      (selected.rules ?? []).map(rule => {
                        const res = execResult?.caseResults.find(r => r.id === rule.id)
                        return (
                          <div key={rule.id} className={`ps-testcase-card${res ? (res.passed ? ' is-pass' : ' is-fail') : ''}`}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontSize: 12, fontWeight: 700, color: '#e2e8f0' }}>{rule.label}</span>
                              <span className={`ps-case-pill ${res ? (res.passed ? 'is-pass' : 'is-fail') : 'is-pending'}`}>
                                {res ? (res.passed ? 'PASS' : 'FAIL') : 'CHECK'}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: res && !res.passed ? '#fda4af' : '#94a3b8', marginTop: 4 }}>
                              {rule.message}
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            {hintsShown > 0 && (
              <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#fcd34d' }}>
                  Guided Hints ({hintsShown}/{selected.hints.length})
                </div>
                {selected.hints.slice(0, hintsShown).map((h, i) => (
                  <div key={i} style={{ fontSize: 13, color: '#d4d4d8', lineHeight: 1.55 }}>
                    <strong style={{ color: '#f4f4f5' }}>
                      {i === 0 ? 'Hint 1 (Concept):' : i === 1 ? 'Hint 2 (Direction):' : 'Hint 3 (Debug):'}
                    </strong>{' '}
                    {h}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="ps-actionbar">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="ps-btn ps-btn-run" disabled={execBusy} onClick={() => void runChallenge('run')}>
                <Play size={14} /> Run
              </button>
              <button
                type="button"
                className={`ps-btn ${isSolved ? 'ps-btn-solved' : 'ps-btn-submit'}`}
                disabled={execBusy}
                onClick={() => void runChallenge('submit')}
              >
                <CheckCircle2 size={15} /> {isSolved ? 'Solved ✓ (Re-submit)' : `Submit (+${selected.xp} XP)`}
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="ps-btn ps-btn-secondary"
                disabled={hintsShown >= selected.hints.length}
                onClick={() => setRevealedHints(prev => ({ ...prev, [selected.id]: Math.min(selected.hints.length, (prev[selected.id] ?? 0) + 1) }))}
              >
                <Lightbulb size={14} /> Hint ({hintsShown}/{selected.hints.length})
              </button>
              <button
                type="button"
                className="ps-btn ps-btn-secondary"
                onClick={() => onAskTutor({ challenge: selected, code: currentCode, terminalError: latestError })}
              >
                <Sparkles size={14} color="#e11d48" /> Ask AI Tutor
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

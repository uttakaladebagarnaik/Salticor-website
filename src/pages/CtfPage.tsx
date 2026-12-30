import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Lightbulb,
  Share2,
  Terminal,
  Wrench,
  X,
} from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import {
  CTF_CATEGORIES,
  CTF_MISSIONS,
  type CtfCategory,
  type CtfDifficulty,
  type CtfMission,
} from '../data/ctfBank'
import { Practice3DShell } from '../components/Practice3DShell'
import { syncLocalXpToLeaderboard, type SyncStatus } from '../lib/xpSync'

type StatusFilter = 'All' | 'Solved' | 'Unsolved'
type TrackFilter = 'all' | 'core' | 'pro'

type CtfProgress = {
  solvedIds: string[]
  xp: number
  attempts: Record<string, number>
}

const STORAGE_KEY = 'salticor_ctf_progress'

function loadProgress(): CtfProgress {
  const empty: CtfProgress = { solvedIds: [], xp: 0, attempts: {} }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const p = JSON.parse(raw) as Partial<CtfProgress>
    return {
      solvedIds: Array.isArray(p.solvedIds) ? p.solvedIds.filter(x => typeof x === 'string') : [],
      xp: typeof p.xp === 'number' && Number.isFinite(p.xp) ? Math.max(0, Math.round(p.xp)) : 0,
      attempts: p.attempts && typeof p.attempts === 'object' ? p.attempts : {},
    }
  } catch {
    return empty
  }
}

function getRankTitle(xp: number): string {
  if (xp >= 2200) return 'Cyber Spider'
  if (xp >= 1500) return 'Sentinel'
  if (xp >= 900) return 'Analyst'
  if (xp >= 350) return 'Scout'
  return 'Webling'
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

function rot13(input: string): string {
  return input.replace(/[a-zA-Z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base)
  })
}

function hexToAscii(input: string): string {
  const clean = input.replace(/[^0-9a-fA-F]/g, '')
  if (!clean || clean.length % 2 !== 0) return 'Enter an even number of hex characters.'
  let out = ''
  for (let i = 0; i < clean.length; i += 2) {
    out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16))
  }
  return out
}

function diffClass(d: CtfDifficulty) {
  if (d === 'Easy') return 'easy'
  if (d === 'Medium') return 'medium'
  return 'hard'
}

export function CtfPage() {
  const [progress, setProgress] = useState<CtfProgress>(loadProgress)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all')
  const [diffFilter, setDiffFilter] = useState<'All' | CtfDifficulty>('All')
  const [catFilter, setCatFilter] = useState<'All' | CtfCategory>('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [selectedId, setSelectedId] = useState<string>(CTF_MISSIONS[0].id)
  const [mobilePane, setMobilePane] = useState<'list' | 'workspace'>('workspace')

  const [flagInput, setFlagInput] = useState('')
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [hintsShown, setHintsShown] = useState<Record<string, number>>({})
  const [copied, setCopied] = useState(false)
  const [showFlex, setShowFlex] = useState(false)

  const [decoderOpen, setDecoderOpen] = useState(false)
  const [decInput, setDecInput] = useState('')
  const [decOutput, setDecOutput] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    } catch {
      // Ignore storage quota errors
    }
  }, [progress])

  const triggerSync = async () => {
    setSyncStatus('syncing')
    const status = await syncLocalXpToLeaderboard()
    setSyncStatus(status)
  }

  useEffect(() => {
    if (progress.xp <= 0 && progress.solvedIds.length <= 0) return
    const timer = setTimeout(() => {
      void triggerSync()
    }, 900)
    return () => clearTimeout(timer)
  }, [progress.xp, progress.solvedIds.length])

  const coreCount = useMemo(() => CTF_MISSIONS.filter(m => (m.track ?? 'core') === 'core').length, [])
  const proCount = useMemo(() => CTF_MISSIONS.filter(m => m.track === 'pro').length, [])

  const filtered = useMemo(
    () =>
      CTF_MISSIONS.filter(m => {
        const mTrack = m.track ?? 'core'
        if (trackFilter !== 'all' && mTrack !== trackFilter) return false
        if (diffFilter !== 'All' && m.difficulty !== diffFilter) return false
        if (catFilter !== 'All' && m.category !== catFilter) return false
        const isSolved = progress.solvedIds.includes(m.id)
        if (statusFilter === 'Solved' && !isSolved) return false
        if (statusFilter === 'Unsolved' && isSolved) return false
        return true
      }),
    [trackFilter, diffFilter, catFilter, statusFilter, progress.solvedIds],
  )

  useEffect(() => {
    if (filtered.length > 0 && !filtered.some(m => m.id === selectedId)) {
      setSelectedId(filtered[0].id)
    }
  }, [filtered, selectedId])

  const selected: CtfMission = useMemo(() => filtered.find(m => m.id === selectedId) ?? filtered[0] ?? CTF_MISSIONS[0], [filtered, selectedId])
  const rankTitle = getRankTitle(progress.xp)
  const isSolved = progress.solvedIds.includes(selected.id)
  const shownHints = hintsShown[selected.id] ?? 0

  const copyArtifact = async () => {
    try {
      await navigator.clipboard.writeText(selected.artifacts)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopied(false)
    }
  }

  const verifyFlag = async () => {
    const candidate = flagInput.trim()
    if (!candidate || verifying) return
    setVerifying(true)
    setFeedback(null)
    try {
      const digest = await sha256Hex(candidate)
      setProgress(prev => ({
        ...prev,
        attempts: { ...prev.attempts, [selected.id]: (prev.attempts[selected.id] ?? 0) + 1 },
      }))
      if (digest === selected.flagHash) {
        if (!progress.solvedIds.includes(selected.id)) {
          setProgress(prev => ({
            ...prev,
            solvedIds: prev.solvedIds.includes(selected.id) ? prev.solvedIds : [...prev.solvedIds, selected.id],
            xp: prev.solvedIds.includes(selected.id) ? prev.xp : prev.xp + selected.xp,
          }))
          setFeedback({ ok: true, text: `Flag verified · +${selected.xp} CTF XP awarded.` })
          if (selected.track === 'pro') {
            setShowFlex(true)
          }
        } else {
          setFeedback({ ok: true, text: 'Flag verified. Mission already cleared.' })
        }
        setFlagInput('')
      } else {
        setFeedback({ ok: false, text: 'Incorrect flag hash. Check formatting, hints, or open the Decoder.' })
      }
    } catch {
      setFeedback({ ok: false, text: 'Web Crypto is unavailable in this browser.' })
    } finally {
      setVerifying(false)
    }
  }

  const runDecoder = async (op: 'b64e' | 'b64d' | 'hex' | 'rot13' | 'url' | 'sha256') => {
    try {
      if (op === 'b64e') setDecOutput(btoa(unescape(encodeURIComponent(decInput))))
      else if (op === 'b64d') setDecOutput(decodeURIComponent(escape(atob(decInput.trim()))))
      else if (op === 'hex') setDecOutput(hexToAscii(decInput))
      else if (op === 'rot13') setDecOutput(rot13(decInput))
      else if (op === 'url') setDecOutput(decodeURIComponent(decInput))
      else setDecOutput(await sha256Hex(decInput.trim()))
    } catch {
      setDecOutput('Could not decode input with that operation.')
    }
  }

  return (
    <Practice3DShell
      hudStats={[{ label: 'CTF XP', value: progress.xp }]}
      syncStatus={syncStatus}
      onSyncXp={() => void triggerSync()}
    >
      {/* Compact Control Bar */}
      <div className="ps-controlbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
          <span style={{ fontWeight: 600, color: '#f4f4f5' }}>Weekly Mini-CTF</span>
          <span className="ps-mono" style={{ fontSize: 12, color: '#71717a' }}>
            {progress.solvedIds.length}/{CTF_MISSIONS.length} Solved · {progress.xp} XP · {rankTitle}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`ps-btn ps-btn-sm ${trackFilter === 'all' ? 'ps-btn-primary' : 'ps-btn-secondary'}`}
            onClick={() => setTrackFilter('all')}
          >
            All ({CTF_MISSIONS.length})
          </button>
          <button
            type="button"
            className={`ps-btn ps-btn-sm ${trackFilter === 'core' ? 'ps-btn-primary' : 'ps-btn-secondary'}`}
            onClick={() => setTrackFilter('core')}
          >
            Core Missions ({coreCount})
          </button>
          <button
            type="button"
            className={`ps-btn ps-btn-sm ${trackFilter === 'pro' ? 'ps-btn-primary' : 'ps-btn-secondary'}`}
            onClick={() => setTrackFilter('pro')}
          >
            Pro Labs ({proCount})
          </button>
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setDecoderOpen(true)}>
            <Wrench size={13} /> Decoder
          </button>
          <Link to="/terminal" className="ps-btn ps-btn-secondary ps-btn-sm">
            <Terminal size={13} /> Open in Terminal
          </Link>
        </div>
      </div>

      <div className="ps-mobile-pane-switch">
        <button type="button" className={`ps-mobile-pane-btn${mobilePane === 'list' ? ' is-current' : ''}`} onClick={() => setMobilePane('list')}>
          Missions ({filtered.length})
        </button>
        <button type="button" className={`ps-mobile-pane-btn${mobilePane === 'workspace' ? ' is-current' : ''}`} onClick={() => setMobilePane('workspace')}>
          Briefing
        </button>
      </div>

      {/* Full-Height Split-Pane */}
      <div className="ps-split">
        <aside className={`ps-sidebar${mobilePane === 'workspace' ? ' is-hidden-mobile' : ''}`}>
          <div className="ps-sidebar-filters">
            <div className="ps-filter-row">
              <select className="ps-select" value={diffFilter} onChange={e => setDiffFilter(e.target.value as 'All' | CtfDifficulty)}>
                <option value="All">All Difficulty</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <select className="ps-select" value={catFilter} onChange={e => setCatFilter(e.target.value as 'All' | CtfCategory)}>
                <option value="All">All Categories</option>
                {CTF_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select className="ps-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)}>
                <option value="All">All Status</option>
                <option value="Solved">Solved</option>
                <option value="Unsolved">Unsolved</option>
              </select>
            </div>
          </div>

          <div className="ps-list-scroll">
            {filtered.map(m => {
              const isSel = m.id === selected.id
              const solved = progress.solvedIds.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(m.id)
                    setFeedback(null)
                    setFlagInput('')
                    setMobilePane('workspace')
                  }}
                  className={`ps-list-row${isSel ? ' is-selected' : ''}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 500, color: solved ? '#6ee7b7' : '#f4f4f5' }}>
                      {solved ? '✓ ' : ''}
                      {m.title}
                    </span>
                    {m.track === 'pro' ? (
                      <span className="ps-badge easy" style={{ fontSize: 9.5, height: 18, padding: '0 6px' }}>
                        Pro Lab · Free Launch
                      </span>
                    ) : m.featured ? (
                      <span className="ps-badge hard" style={{ fontSize: 9.5, height: 18, padding: '0 6px' }}>
                        THIS WEEK&apos;S DROP
                      </span>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11.5, color: '#71717a' }}>
                    <span className={`ps-diff-dot ${diffClass(m.difficulty)}`} />
                    <span>{m.difficulty}</span>
                    <span>· {m.category}</span>
                    <span className="ps-mono" style={{ marginLeft: 'auto' }}>+{m.xp} XP</span>
                  </div>
                </button>
              )
            })}
          </div>
        </aside>

        <section className={`ps-workspace${mobilePane === 'list' ? ' is-hidden-mobile' : ''}`}>
          <div className="ps-workspace-scroll">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'grid', gap: 8 }}>
                <h1 style={{ margin: 0, fontSize: 'clamp(1.25rem, 2.5vw, 1.55rem)', fontWeight: 600, letterSpacing: -0.3 }}>
                  {selected.title}
                </h1>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <span className="ps-badge">{selected.weekLabel}</span>
                  {selected.track === 'pro' && <span className="ps-badge easy">Pro Lab · Free Launch</span>}
                  <span className={`ps-badge ${diffClass(selected.difficulty)}`}>{selected.difficulty}</span>
                  <span className="ps-badge">{selected.category}</span>
                  <span className="ps-mono" style={{ fontSize: 12, color: '#a1a1aa' }}>+{selected.xp} XP</span>
                </div>
              </div>
              {isSolved && (
                <span className="ps-badge easy">
                  <CheckCircle2 size={12} /> Cleared
                </span>
              )}
            </div>

            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: '#d4d4d8' }}>{selected.briefing}</p>

            <div className="ps-editor-card">
              <div className="ps-editor-bar">
                <span className="ps-mono" style={{ fontSize: 11.5, color: '#a1a1aa', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Terminal size={13} /> Mission Artifact
                </span>
                <button type="button" className="ps-ghost-btn" style={{ height: 26 }} onClick={() => void copyArtifact()}>
                  <Copy size={12} /> {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre
                className="ps-mono"
                style={{ margin: 0, padding: 16, fontSize: 13, lineHeight: 1.65, color: '#e4e4e7', background: '#111318', overflowX: 'auto', whiteSpace: 'pre-wrap' }}
              >
                {selected.artifacts}
              </pre>
            </div>

            <form
              onSubmit={e => {
                e.preventDefault()
                void verifyFlag()
              }}
              style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}
            >
              <div style={{ position: 'relative', flex: '1 1 240px' }}>
                <KeyRound size={14} color="#71717a" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="ps-input ps-mono"
                  value={flagInput}
                  onChange={e => setFlagInput(e.target.value)}
                  placeholder="Enter verified flag (SALTICOR{...})"
                  style={{ width: '100%', boxSizing: 'border-box', height: 38, paddingLeft: 32, paddingRight: 12 }}
                />
              </div>
              <button type="submit" className="ps-btn ps-btn-primary" style={{ height: 38 }} disabled={verifying || !flagInput.trim()}>
                {verifying ? 'Checking…' : 'Submit Flag'}
              </button>
            </form>

            {feedback && (
              <div className="ps-nested" style={{ fontSize: 13, color: feedback.ok ? '#6ee7b7' : '#fda4af' }}>
                {feedback.text}
              </div>
            )}

            {shownHints > 0 && (
              <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#fcd34d' }}>Hints ({shownHints}/{selected.hints.length})</div>
                {selected.hints.slice(0, shownHints).map((h, i) => (
                  <div key={i} style={{ fontSize: 13, color: '#d4d4d8', lineHeight: 1.55 }}>
                    <strong>{i + 1}.</strong> {h}
                  </div>
                ))}
              </div>
            )}

            {isSolved && (
              <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#6ee7b7' }}>Solution Summary</div>
                  <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setShowFlex(true)}>
                    <Share2 size={12} /> Share Card
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: 13.5, color: '#d4d4d8', lineHeight: 1.6 }}>{selected.solutionSummary}</p>
              </div>
            )}
          </div>

          <div className="ps-actionbar">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="ps-btn ps-btn-secondary"
                disabled={shownHints >= selected.hints.length}
                onClick={() => setHintsShown(prev => ({ ...prev, [selected.id]: Math.min(selected.hints.length, (prev[selected.id] ?? 0) + 1) }))}
              >
                <Lightbulb size={14} /> Hint ({shownHints}/{selected.hints.length})
              </button>
              <button type="button" className="ps-btn ps-btn-secondary" onClick={() => setDecoderOpen(true)}>
                <Wrench size={14} /> Open Decoder
              </button>
              <Link to="/terminal" className="ps-btn ps-btn-secondary">
                <Terminal size={14} /> Open in Terminal
              </Link>
            </div>
            <span className="ps-mono" style={{ fontSize: 12, color: '#71717a' }}>
              Rank: {rankTitle}
            </span>
          </div>
        </section>
      </div>

      {/* Mini Cyber Decoder Drawer */}
      {decoderOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mini Cyber Decoder"
          onClick={() => setDecoderOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 90, display: 'flex', justifyContent: 'flex-end' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ width: 'min(100%, 420px)', height: '100%', background: '#0c0e12', borderLeft: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column' }}
          >
            <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: '#f4f4f5' }}>Mini Cyber Decoder</div>
                <div style={{ fontSize: 12, color: '#71717a' }}>Client-side encoding &amp; hashing tools</div>
              </div>
              <button type="button" className="ps-ghost-btn" onClick={() => setDecoderOpen(false)} aria-label="Close decoder">
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: 14, display: 'grid', gap: 12, overflowY: 'auto' }}>
              <textarea
                value={decInput}
                onChange={e => setDecInput(e.target.value)}
                rows={4}
                placeholder="Paste encoded text, hex bytes, URL string, or flag candidate…"
                className="ps-editor-textarea"
                style={{ minHeight: 110, borderRadius: 8, border: '1px solid rgba(255,255,255,0.09)' }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {([
                  ['b64d', 'Base64 Decode'],
                  ['b64e', 'Base64 Encode'],
                  ['hex', 'Hex → ASCII'],
                  ['rot13', 'ROT13'],
                  ['url', 'URL Decode'],
                  ['sha256', 'SHA-256 Hash'],
                ] as const).map(([op, label]) => (
                  <button key={op} type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => void runDecoder(op)}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 11, color: '#71717a' }}>Output</div>
                <pre className="ps-mono" style={{ margin: 0, minHeight: 68, fontSize: 12.5, color: '#6ee7b7', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {decOutput || 'Decoded output will appear here.'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
      {showFlex && (
        <FlexCardModal
          payload={{
            title: selected.track === 'pro' ? 'Pro CTF Lab Cleared' : 'CTF Mission Cleared',
            subtitle: `${selected.title} · ${selected.category}`,
            metricLabel: 'Mission XP',
            metricValue: `+${selected.xp} XP`,
            accent: '#10b981',
          }}
          onClose={() => setShowFlex(false)}
        />
      )}
    </Practice3DShell>
  )
}

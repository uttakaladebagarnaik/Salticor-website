import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Flag,
  KeyRound,
  Lightbulb,
  ShieldCheck,
  Terminal,
  Trophy,
  Wrench,
  X,
} from 'lucide-react'
import {
  CTF_CATEGORIES,
  CTF_MISSIONS,
  type CtfCategory,
  type CtfDifficulty,
  type CtfMission,
} from '../data/ctfBank'
import { Practice3DShell, Tilt3DCard } from '../components/Practice3DShell'
import { syncLocalXpToLeaderboard, type SyncStatus } from '../lib/xpSync'

type StatusFilter = 'All' | 'Solved' | 'Unsolved'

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

function diffStyle(d: CtfDifficulty) {
  if (d === 'Easy') return { text: '#4ade80', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.34)' }
  if (d === 'Medium') return { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.34)' }
  return { text: '#f87171', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.38)' }
}

export function CtfPage() {
  const [progress, setProgress] = useState<CtfProgress>(loadProgress)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [diffFilter, setDiffFilter] = useState<'All' | CtfDifficulty>('All')
  const [catFilter, setCatFilter] = useState<'All' | CtfCategory>('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [selectedId, setSelectedId] = useState<string>(CTF_MISSIONS[0].id)

  const [flagInput, setFlagInput] = useState('')
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [hintsShown, setHintsShown] = useState<Record<string, number>>({})
  const [copied, setCopied] = useState(false)

  // Mini Cyber Decoder drawer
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

  const filtered = useMemo(
    () =>
      CTF_MISSIONS.filter(m => {
        if (diffFilter !== 'All' && m.difficulty !== diffFilter) return false
        if (catFilter !== 'All' && m.category !== catFilter) return false
        const isSolved = progress.solvedIds.includes(m.id)
        if (statusFilter === 'Solved' && !isSolved) return false
        if (statusFilter === 'Unsolved' && isSolved) return false
        return true
      }),
    [diffFilter, catFilter, statusFilter, progress.solvedIds],
  )

  useEffect(() => {
    if (filtered.length > 0 && !filtered.some(m => m.id === selectedId)) {
      setSelectedId(filtered[0].id)
    }
  }, [filtered, selectedId])

  const selected: CtfMission = useMemo(
    () => filtered.find(m => m.id === selectedId) ?? filtered[0] ?? CTF_MISSIONS[0],
    [filtered, selectedId],
  )

  const categoriesCleared = useMemo(() => {
    const cleared = new Set<string>()
    for (const m of CTF_MISSIONS) {
      if (progress.solvedIds.includes(m.id)) cleared.add(m.category)
    }
    return cleared.size
  }, [progress.solvedIds])

  const rankTitle = getRankTitle(progress.xp)
  const isSolved = progress.solvedIds.includes(selected.id)
  const shownHints = hintsShown[selected.id] ?? 0

  const copyArtifact = async () => {
    try {
      await navigator.clipboard.writeText(selected.artifacts)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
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
          setFeedback({ ok: true, text: `Flag verified! +${selected.xp} CTF XP awarded.` })
        } else {
          setFeedback({ ok: true, text: 'Flag verified! Mission already cleared.' })
        }
        setFlagInput('')
      } else {
        setFeedback({ ok: false, text: 'Incorrect flag hash. Check formatting, hints, or the Mini Cyber Decoder.' })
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
      setDecOutput('Could not decode input with that operation. Check formatting.')
    }
  }

  const cardStyle = {
    background: 'rgba(9,15,25,0.78)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    border: '1px solid rgba(200,214,232,0.16)',
    boxShadow: '0 12px 34px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.06)',
  }

  return (
    <Practice3DShell
      hudStats={[
        { label: 'CTF XP', value: progress.xp, accent: '#38bdf8' },
        { label: 'SOLVED', value: `${progress.solvedIds.length}/${CTF_MISSIONS.length}`, accent: '#4ade80' },
        { label: 'RANK', value: rankTitle, accent: '#fde68a' },
      ]}
      syncStatus={syncStatus}
      onSyncXp={() => void triggerSync()}
    >
      <div style={{ display: 'grid', gap: 18 }}>
        {/* 3D Arena Header */}
        <Tilt3DCard
          intensity={4}
          style={{
            ...cardStyle,
            padding: '20px 22px',
            background:
              'linear-gradient(125deg, rgba(229,57,53,0.16), rgba(9,15,25,0.88) 46%, rgba(56,189,248,0.14))',
            border: '1px solid rgba(56,189,248,0.32)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'monospace', fontSize: 11, color: '#ff6b6b', letterSpacing: 1.5, marginBottom: 4 }}>
                <Flag size={13} /> SALTICOR // WEEKLY MINI-CTF ARENA
              </div>
              <h1 style={{ margin: 0, fontSize: 'clamp(1.7rem, 4vw, 2.5rem)', letterSpacing: -0.6, lineHeight: 1.08 }}>
                Defensive Cyber <span style={{ color: '#38bdf8' }}>CTF Arena</span>
              </h1>
              <p style={{ margin: '8px 0 0', color: '#a8bbd4', fontSize: 13.5, maxWidth: 660 }}>
                Safe, educational missions covering encoding, log triage, web defense, Linux CLI, AI prompt safety, and networking. All flags are verified locally with SHA-256.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDecoderOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
              gap: 7,
              padding: '10px 16px',
              background: 'linear-gradient(135deg, rgba(56,189,248,0.2), rgba(59,130,246,0.14))',
              border: '1px solid rgba(56,189,248,0.45)',
              color: '#e0f2fe',
              fontFamily: 'monospace',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Wrench size={14} /> MINI CYBER DECODER
          </button>
          </div>
        </Tilt3DCard>

        {/* Top Stats Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>MISSIONS SOLVED</div>
            <div style={{ marginTop: 6, fontSize: 28, fontWeight: 800 }}>
              {progress.solvedIds.length} <span style={{ fontSize: 14, color: '#7f93af', fontFamily: 'monospace' }}>/ {CTF_MISSIONS.length}</span>
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>CTF XP</div>
            <div style={{ marginTop: 6, fontSize: 28, fontWeight: 800, color: '#38bdf8' }}>{progress.xp}</div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>CURRENT RANK TITLE</div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800, color: '#fde68a', display: 'flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={19} color="#fbbf24" /> {rankTitle}
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>CATEGORIES CLEARED</div>
            <div style={{ marginTop: 6, fontSize: 28, fontWeight: 800, color: '#4ade80' }}>
              {categoriesCleared} <span style={{ fontSize: 14, color: '#7f93af', fontFamily: 'monospace' }}>/ {CTF_CATEGORIES.length}</span>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div style={{ ...cardStyle, padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {(['All', 'Easy', 'Medium', 'Hard'] as const).map(d => (
            <button
              key={d}
              type="button"
              onClick={() => setDiffFilter(d)}
              style={{
                padding: '6px 11px',
                fontFamily: 'monospace',
                fontSize: 11.5,
                cursor: 'pointer',
                background: diffFilter === d ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.03)',
                border: `1px solid ${diffFilter === d ? '#38bdf8' : 'rgba(200,214,232,0.16)'}`,
                color: diffFilter === d ? '#e0f2fe' : '#9fb3ce',
              }}
            >
              {d}
            </button>
          ))}
          <select
            value={catFilter}
            onChange={e => setCatFilter(e.target.value as 'All' | CtfCategory)}
            aria-label="Filter by category"
            style={{ padding: '6px 10px', background: '#070b12', border: '1px solid rgba(200,214,232,0.2)', color: '#dce8f6', fontFamily: 'monospace', fontSize: 11.5 }}
          >
            <option value="All">All Categories</option>
            {CTF_CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filter by status"
            style={{ padding: '6px 10px', background: '#070b12', border: '1px solid rgba(200,214,232,0.2)', color: '#dce8f6', fontFamily: 'monospace', fontSize: 11.5 }}
          >
            <option value="All">Status: All</option>
            <option value="Solved">Status: Solved</option>
            <option value="Unsolved">Status: Unsolved</option>
          </select>
        </div>

        {/* Mission Grid + Workspace */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, alignItems: 'start' }}>
          {/* Mission List */}
          <div style={{ ...cardStyle, padding: 12, display: 'grid', gap: 8, maxHeight: 740, overflowY: 'auto' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', display: 'flex', justifyContent: 'space-between' }}>
              <span>MISSIONS</span>
              <span>{filtered.length} shown</span>
            </div>
            {filtered.map(m => {
              const picked = m.id === selected.id
              const solved = progress.solvedIds.includes(m.id)
              const c = diffStyle(m.difficulty)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(m.id)
                    setFeedback(null)
                    setFlagInput('')
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px',
                    cursor: 'pointer',
                    background: picked ? 'rgba(56,189,248,0.12)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${picked ? 'rgba(56,189,248,0.5)' : m.featured ? 'rgba(229,57,53,0.45)' : 'rgba(200,214,232,0.1)'}`,
                    color: '#f4f7fb',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: solved ? '#86efac' : '#f4f7fb' }}>
                      {solved ? '✓ ' : ''}
                      {m.title}
                    </span>
                    {m.featured && (
                      <span style={{ padding: '2px 6px', fontFamily: 'monospace', fontSize: 9.5, background: 'rgba(229,57,53,0.22)', border: '1px solid #ff6b6b', color: '#fecaca' }}>
                        THIS WEEK&apos;S DROP
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontFamily: 'monospace', fontSize: 10.5 }}>
                    <span style={{ padding: '2px 6px', color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>{m.difficulty}</span>
                    <span style={{ color: '#94a8c4' }}>{m.category}</span>
                    <span style={{ color: '#7dd3fc', marginLeft: 'auto' }}>+{m.xp} XP</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Interactive Workspace */}
          <div style={{ ...cardStyle, padding: 20, display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4' }}>{selected.weekLabel}</span>
                  {(() => {
                    const c = diffStyle(selected.difficulty)
                    return <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>{selected.difficulty}</span>
                  })()}
                  <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: '#bae6fd', background: 'rgba(56,189,248,0.12)' }}>{selected.category}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc' }}>+{selected.xp} XP</span>
                </div>
                <h2 style={{ margin: 0, fontSize: 22 }}>{selected.title}</h2>
              </div>
              {isSolved && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', background: 'rgba(34,197,94,0.16)', border: '1px solid rgba(74,222,128,0.45)', color: '#86efac', fontFamily: 'monospace', fontSize: 11 }}>
                  <CheckCircle2 size={14} /> CLEARED
                </span>
              )}
            </div>

            <p style={{ margin: 0, color: '#dce8f6', fontSize: 14, lineHeight: 1.65 }}>{selected.briefing}</p>

            {/* Terminal Artifact Viewer */}
            <div style={{ background: '#05080d', border: '1px solid rgba(200,214,232,0.18)', overflow: 'hidden' }}>
              <div style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(200,214,232,0.12)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc' }}>
                  <Terminal size={13} /> MISSION ARTIFACT
                </span>
                <button
                  type="button"
                  onClick={() => void copyArtifact()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 9px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(200,214,232,0.2)', color: '#e2e8f0', fontFamily: 'monospace', fontSize: 10.5, cursor: 'pointer' }}
                >
                  <Copy size={12} /> {copied ? 'Copied!' : 'Copy Artifact'}
                </button>
              </div>
              <pre style={{ margin: 0, padding: 14, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12.5, lineHeight: 1.6, color: '#a5f3fc', overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                {selected.artifacts}
              </pre>
            </div>

            {/* Flag Submission */}
            <form
              onSubmit={e => {
                e.preventDefault()
                void verifyFlag()
              }}
              style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}
            >
              <div style={{ position: 'relative', flex: '1 1 220px' }}>
                <KeyRound size={14} color="#7f93af" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={flagInput}
                  onChange={e => setFlagInput(e.target.value)}
                  placeholder="Enter verified flag (SALTICOR{...})"
                  aria-label="Flag input"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px 10px 32px', background: '#05080d', border: '1px solid rgba(200,214,232,0.22)', color: '#f4f7fb', fontFamily: 'monospace', fontSize: 13 }}
                />
              </div>
              <button
                type="submit"
                disabled={verifying || !flagInput.trim()}
                style={{ padding: '10px 18px', background: '#e53935', border: '1px solid #ff6b6b', color: '#fff', fontFamily: 'monospace', fontSize: 12, fontWeight: 700, cursor: verifying || !flagInput.trim() ? 'not-allowed' : 'pointer' }}
              >
                {verifying ? 'Checking…' : 'SUBMIT FLAG'}
              </button>
            </form>

            {feedback && (
              <div style={{ padding: '10px 13px', background: feedback.ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)', border: `1px solid ${feedback.ok ? 'rgba(74,222,128,0.4)' : 'rgba(248,113,113,0.4)'}`, color: feedback.ok ? '#86efac' : '#fca5a5', fontSize: 13 }}>
                {feedback.text}
              </div>
            )}

            {/* Hints & Decoder Trigger */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                disabled={shownHints >= selected.hints.length}
                onClick={() => setHintsShown(prev => ({ ...prev, [selected.id]: Math.min(selected.hints.length, (prev[selected.id] ?? 0) + 1) }))}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(200,214,232,0.2)', color: shownHints >= selected.hints.length ? '#64748b' : '#e2e8f0', fontFamily: 'monospace', fontSize: 11.5, cursor: shownHints >= selected.hints.length ? 'not-allowed' : 'pointer' }}
              >
                <Lightbulb size={13} /> Hint ({shownHints}/{selected.hints.length})
              </button>
              <button
                type="button"
                onClick={() => setDecoderOpen(true)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.4)', color: '#e0f2fe', fontFamily: 'monospace', fontSize: 11.5, cursor: 'pointer' }}
              >
                <Wrench size={13} /> Open Decoder
              </button>
              <Link
                to="/terminal"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(200,214,232,0.22)', color: '#e2e8f0', fontFamily: 'monospace', fontSize: 11.5, textDecoration: 'none' }}
              >
                <Terminal size={13} /> Open in Terminal
              </Link>
            </div>

            {shownHints > 0 && (
              <div style={{ padding: 12, background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.28)', display: 'grid', gap: 6 }}>
                {selected.hints.slice(0, shownHints).map((h, i) => (
                  <div key={i} style={{ fontSize: 13, color: '#fef3c7', lineHeight: 1.5 }}>
                    <strong>Hint {i + 1}:</strong> {h}
                  </div>
                ))}
              </div>
            )}

            {isSolved && (
              <div style={{ padding: 14, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(74,222,128,0.34)', display: 'grid', gap: 5 }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#86efac', letterSpacing: 1 }}>SOLUTION SUMMARY</div>
                <p style={{ margin: 0, fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.55 }}>{selected.solutionSummary}</p>
              </div>
            )}
          </div>
        </div>

        {/* Zero-PII Hall of Fame Teaser */}
        <div style={{ ...cardStyle, padding: '16px 20px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Trophy size={24} color="#fbbf24" />
            <div>
              <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#fde68a', letterSpacing: 1 }}>HALL OF FAME</div>
              <div style={{ fontSize: 14, color: '#e2e8f0', marginTop: 2 }}>
                Your Rank: <strong>{rankTitle}</strong> · <strong>{progress.xp} CTF XP</strong> (saved privately in your browser)
              </div>
            </div>
          </div>
          <Link
            to="/leaderboard"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 15px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(200,214,232,0.22)', color: '#e2e8f0', fontFamily: 'monospace', fontSize: 12, textDecoration: 'none' }}
          >
            View Verified Leaderboard <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Mini Cyber Decoder Drawer */}
      {decoderOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mini Cyber Decoder"
          onClick={() => setDecoderOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.68)', zIndex: 90, display: 'flex', justifyContent: 'flex-end' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ width: 'min(100%, 440px)', height: '100%', background: '#080d16', borderLeft: '1px solid rgba(56,189,248,0.32)', display: 'flex', flexDirection: 'column', boxShadow: '-12px 0 40px rgba(0,0,0,0.6)' }}
          >
            <div style={{ padding: '16px 18px', borderBottom: '1px solid rgba(200,214,232,0.14)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc', letterSpacing: 1 }}>CLIENT-SIDE TOOLKIT</div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>Mini Cyber Decoder</div>
              </div>
              <button type="button" onClick={() => setDecoderOpen(false)} aria-label="Close decoder" style={{ background: 'transparent', border: '1px solid rgba(200,214,232,0.2)', color: '#cbd5e1', padding: 6, cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: 16, display: 'grid', gap: 12, overflowY: 'auto' }}>
              <textarea
                value={decInput}
                onChange={e => setDecInput(e.target.value)}
                rows={4}
                placeholder="Paste encoded text, hex bytes, URL string, or flag candidate…"
                style={{ width: '100%', boxSizing: 'border-box', padding: 10, background: '#05080d', border: '1px solid rgba(200,214,232,0.2)', color: '#f4f7fb', fontFamily: 'monospace', fontSize: 12.5 }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {([
                  ['b64d', 'Base64 Decode'],
                  ['b64e', 'Base64 Encode'],
                  ['hex', 'Hex → ASCII'],
                  ['rot13', 'ROT13'],
                  ['url', 'URL Decode'],
                  ['sha256', 'SHA-256 Hash'],
                ] as const).map(([op, label]) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => void runDecoder(op)}
                    style={{ padding: '7px 11px', background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.35)', color: '#e0f2fe', fontFamily: 'monospace', fontSize: 11.5, cursor: 'pointer' }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>OUTPUT</div>
                <pre style={{ margin: 0, minHeight: 80, padding: 12, background: '#05080d', border: '1px solid rgba(200,214,232,0.16)', color: '#86efac', fontFamily: 'monospace', fontSize: 12.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {decOutput || 'Decoded output will appear here.'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </Practice3DShell>
  )
}

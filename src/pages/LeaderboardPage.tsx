import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  ChevronDown,
  Copy,
  Crown,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react'
import { supabase } from '../supabase'
import { getApiBase } from '../lib/api'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { FlexCardModal } from '../components/FlexCardModal'

type LeaderboardEntry = {
  rank: number
  learner_id: string
  full_name: string
  department: string
  subtrack: string | null
  level: string | null
  score_percentage: number | null
  focus_verified: boolean
  xp_points: number
  practice_xp?: number
  practice_solved_count?: number
  ctf_xp?: number
  college_squad?: string | null
  portfolio_url?: string | null
  photo_data_url: string | null
}

type SortMode = 'xp' | 'score' | 'name'

const DEPT_TABS = [
  { id: '', label: 'All' },
  { id: 'software_dev', label: 'Software Dev' },
  { id: 'cybersecurity', label: 'Cybersecurity' },
  { id: 'ai_ml', label: 'AI & ML' },
  { id: 'data_analytics', label: 'Data Analytics' },
  { id: 'general_tech', label: 'General Tech' },
]

const SKILL_AXES = ['Python', 'Java', 'C/C++', 'Web', 'SQL', 'Linux/Net'] as const

function initials(name: string): string {
  return (name || 'SL')
    .split(/\s+/)
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function CyberSkillWeb({
  subtrack,
  department,
  score,
}: {
  subtrack?: string | null
  department: string
  score?: number | null
}) {
  const pct = Math.max(0, Math.min(100, Number(score ?? 70)))
  const hay = `${subtrack ?? ''} ${department}`.toLowerCase()
  const focusIdx = /python|ai|ml/.test(hay)
    ? 0
    : /java(?!script)/.test(hay)
    ? 1
    : /\bc\b|c\+\+/.test(hay)
    ? 2
    : /html|css|js|javascript|typescript|react|node|web/.test(hay)
    ? 3
    : /sql|data|analytic/.test(hay)
    ? 4
    : 5
  const values = SKILL_AXES.map((_, i) => (i === focusIdx ? pct : Math.round(pct * 0.35)))
  const cx = 130, cy = 115, r = 74
  const pt = (i: number, frac: number) => {
    const ang = -Math.PI / 2 + (Math.PI * 2 * i) / SKILL_AXES.length
    return [cx + Math.cos(ang) * r * frac, cy + Math.sin(ang) * r * frac] as const
  }
  const poly = values.map((v, i) => pt(i, v / 100).join(',')).join(' ')
  return (
    <div style={{ display: 'grid', justifyItems: 'center', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(200,214,232,0.14)' }}>
      <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1, marginBottom: 4 }}>
        SKILL WEB PASSPORT
      </div>
      <svg viewBox="0 0 260 230" width="230" height="204" role="img" aria-label="Learner skill web radar chart">
        {[0.33, 0.66, 1].map(f => (
          <polygon
            key={f}
            points={SKILL_AXES.map((_, i) => pt(i, f).join(',')).join(' ')}
            fill="none"
            stroke="rgba(200,214,232,0.18)"
            strokeWidth="1"
          />
        ))}
        {SKILL_AXES.map((_, i) => {
          const [x, y] = pt(i, 1)
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(200,214,232,0.18)" strokeWidth="1" />
        })}
        <polygon points={poly} fill="rgba(255,46,68,0.22)" stroke="#ff2e44" strokeWidth="2" />
        {SKILL_AXES.map((label, i) => {
          const [dx, dy] = pt(i, values[i] / 100)
          const [lx, ly] = pt(i, 1.24)
          return (
            <g key={label}>
              <circle cx={dx} cy={dy} r="3.2" fill="#eef3fa" />
              <text
                x={lx}
                y={ly}
                fill={i === focusIdx ? '#ffffff' : '#8fa6c4'}
                fontSize="10"
                fontFamily="monospace"
                fontWeight={i === focusIdx ? '700' : '500'}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function LeaderboardPage() {
  const [searchParams] = useSearchParams()
  const [rows, setRows] = useState<LeaderboardEntry[]>([])
  const [dept, setDept] = useState('')
  const [subtrackFilter, setSubtrackFilter] = useState('')
  const [squadFilter, setSquadFilter] = useState(() => searchParams.get('squad')?.trim() ?? '')
  const [squadCopied, setSquadCopied] = useState(false)
  const [flexSquad, setFlexSquad] = useState<{ name: string; rank: number; xp: number; members: number } | null>(null)
  const [squadInput, setSquadInput] = useState('')
  const [squadMsg, setSquadMsg] = useState('')
  const [squadBusy, setSquadBusy] = useState(false)
  const localLearner = useMemo(readVerifiedLearner, [])
  const [focusOnly, setFocusOnly] = useState(false)
  const [sortBy, setSortBy] = useState<SortMode>('xp')
  const [query, setQuery] = useState('')
  const [showHowTo, setShowHowTo] = useState(false)
  const [selected, setSelected] = useState<LeaderboardEntry | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let alive = true
    const run = async () => {
      setLoading(true)
      setErrorMsg('')
      if (!supabase) {
        setErrorMsg('Leaderboard service is not configured.')
        setLoading(false)
        return
      }
      try {
        const { data, error } = await supabase.rpc('get_learner_leaderboard', {
          p_limit: 50,
          p_department: dept || null,
        })
        if (!alive) return
        if (error) {
          setErrorMsg(`Leaderboard unavailable: ${error.message}`)
          setRows([])
        } else {
          setRows((data as LeaderboardEntry[]) ?? [])
          setSubtrackFilter('')
        }
      } catch {
        if (!alive) return
        setErrorMsg('Network error loading leaderboard. Please refresh to retry.')
        setRows([])
      } finally {
        if (alive) setLoading(false)
      }
    }
    void run()
    return () => { alive = false }
  }, [dept])

  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  const subtracks = useMemo(() => {
    const s = new Set<string>()
    for (const r of rows) {
      if (r.subtrack?.trim()) s.add(r.subtrack.trim())
    }
    return Array.from(s).sort()
  }, [rows])

  const stats = useMemo(() => {
    const total = rows.length
    const focusCount = rows.filter(r => r.focus_verified).length
    const topXp = rows.reduce((m, r) => Math.max(m, r.xp_points ?? 0), 0)
    const topScore = rows.reduce((m, r) => Math.max(m, Number(r.score_percentage ?? 0)), 0)
    return { total, focusCount, topXp, topScore }
  }, [rows])

  const squads = useMemo(() => {
    const s = new Set<string>()
    for (const r of rows) {
      if (r.college_squad?.trim()) s.add(r.college_squad.trim())
    }
    return Array.from(s).sort()
  }, [rows])

  const topSquads = useMemo(() => {
    const hasSquads = rows.some(r => r.college_squad?.trim())
    const map = new Map<string, { name: string; members: number; xp: number }>()
    for (const r of rows) {
      const label = hasSquads
        ? r.college_squad?.trim() || 'Independent'
        : r.subtrack?.trim() || r.department
      const cur = map.get(label) ?? { name: label, members: 0, xp: 0 }
      cur.members += 1
      cur.xp += Number(r.xp_points ?? 0)
      map.set(label, cur)
    }
    return {
      isCollegeMode: hasSquads,
      list: Array.from(map.values()).sort((a, b) => b.xp - a.xp).slice(0, 4),
    }
  }, [rows])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = rows.filter(r => {
      if (subtrackFilter && (r.subtrack ?? '').trim() !== subtrackFilter) return false
      if (squadFilter && (r.college_squad ?? '').trim() !== squadFilter) return false
      if (focusOnly && !r.focus_verified) return false
      if (!q) return true
      return (
        r.full_name.toLowerCase().includes(q) ||
        r.learner_id.toLowerCase().includes(q) ||
        (r.college_squad ?? '').toLowerCase().includes(q)
      )
    })
    return [...list].sort((a, b) => {
      if (sortBy === 'score') return Number(b.score_percentage ?? 0) - Number(a.score_percentage ?? 0) || b.xp_points - a.xp_points
      if (sortBy === 'name') return a.full_name.localeCompare(b.full_name)
      return b.xp_points - a.xp_points || Number(b.score_percentage ?? 0) - Number(a.score_percentage ?? 0)
    })
  }, [rows, subtrackFilter, squadFilter, focusOnly, query, sortBy])

  const copySquadLink = async () => {
    const target = squadFilter.trim()
    const url = target
      ? `${window.location.origin}/leaderboard?squad=${encodeURIComponent(target)}`
      : `${window.location.origin}/leaderboard`
    try {
      await navigator.clipboard.writeText(url)
      setSquadCopied(true)
      setTimeout(() => setSquadCopied(false), 1600)
    } catch {
      setSquadCopied(false)
    }
  }

  const resetFilters = () => {
    setDept('')
    setSubtrackFilter('')
    setSquadFilter('')
    setFocusOnly(false)
    setSortBy('xp')
    setQuery('')
  }

  const submitSquad = async () => {
    if (!localLearner?.learnerId || !squadInput.trim() || squadBusy) return
    setSquadBusy(true)
    setSquadMsg('')
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/set-squad`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learner_id: localLearner.learnerId, college_squad: squadInput.trim() }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; college_squad?: string; error?: string }
      if (!res.ok || !data.ok) {
        setSquadMsg(data.error || 'Could not update squad right now.')
        return
      }
      setRows(prev =>
        prev.map(r => (r.learner_id === localLearner.learnerId ? { ...r, college_squad: data.college_squad ?? squadInput.trim() } : r)),
      )
      setSquadMsg(`Joined squad: ${data.college_squad ?? squadInput.trim()}`)
      setSquadInput('')
    } catch {
      setSquadMsg('Network error updating squad.')
    } finally {
      setSquadBusy(false)
    }
  }

  // Podium order: #2 | #1 (elevated) | #3 on desktop
  const podiumEntries = filtered.slice(0, 3)
  const orderedPodium =
    podiumEntries.length === 3
      ? [podiumEntries[1], podiumEntries[0], podiumEntries[2]]
      : podiumEntries

  return (
    <div className="content-page wrap" style={{ maxWidth: 1080 }}>
      {/* Hero Header */}
      <div className="page-title">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          SALTICOR · COMPETITIVE ARENA
        </div>
        <h1>
          Learner <span>Leaderboard.</span>
        </h1>
        <p>Verified learners ranked strictly by server-computed XP, assessment scores, and FOCUS-VERIFIED integrity seals. <Link to="/verify-batch" style={{ color: '#7dd3fc', textDecoration: 'underline', marginLeft: 6 }}>Bulk Verify</Link></p>
      </div>

      {/* Live Stats Strip */}
      <div className="admin-stats" style={{ marginBottom: 16 }}>
        <div>
          <span>RANKED LEARNERS</span>
          <b>{stats.total}</b>
          <small>Verified records</small>
        </div>
        <div>
          <span>FOCUS-VERIFIED</span>
          <b>{stats.focusCount}</b>
          <small>Zero violation runs</small>
        </div>
        <div>
          <span>HIGHEST XP</span>
          <b>{stats.topXp}</b>
          <small>Top arena score</small>
        </div>
        <div>
          <span>TOP SCORE %</span>
          <b>{stats.topScore ? `${stats.topScore}%` : '—'}</b>
          <small>Peak accuracy</small>
        </div>
      </div>

      {/* Compact How to Rank Higher + Join & Compete CTA */}
      <div
        style={{
          background: 'linear-gradient(120deg, #08090c 0%, #10141f 100%)',
          border: '1px solid rgba(255,46,68,0.35)',
          padding: '12px 16px',
          marginBottom: 20,
          display: 'grid',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="text-button"
            onClick={() => setShowHowTo(v => !v)}
            style={{ color: '#eef3fa', fontFamily: 'monospace', fontSize: 12.5, fontWeight: 700 }}
          >
            <Sparkles size={14} color="#ff5d73" /> How to Rank Higher
            <ChevronDown size={14} style={{ transform: showHowTo ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
          </button>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/squad-quiz" className="button button-small button-outline">
              Create Club / Dept Quiz →
            </Link>
            <Link to="/join" target="_blank" rel="noopener noreferrer" className="button button-small button-red">
              JOIN &amp; COMPETE <ArrowRight size={14} />
            </Link>
          </div>
        </div>
        {showHowTo && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12.5, color: '#c8d6e8', borderTop: '1px solid rgba(200,214,232,0.14)', paddingTop: 10 }}>
            <span>• <strong>Exam Score × 10 XP</strong> (e.g. 90% = 900 XP)</span>
            <span>• <strong>+150 XP</strong> bonus for <strong>FOCUS-VERIFIED</strong> (zero tab/fullscreen violations)</span>
            <span>• Score <strong>70%+</strong> to earn your Verified Learner ID &amp; appear here</span>
          </div>
        )}
      </div>

      {/* Campus Wars: Top Squads Strip */}
      {topSquads.list.length > 0 && (
        <div className="eco-card" style={{ marginBottom: 16, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#fde68a', fontWeight: 700, letterSpacing: 1 }}>
              {topSquads.isCollegeMode ? 'CAMPUS WARS // TOP SQUADS' : 'TRACK WARS // TOP TRACKS'}
            </span>
            {localLearner && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <input
                  type="text"
                  value={squadInput}
                  onChange={e => setSquadInput(e.target.value)}
                  placeholder="Set College / Squad…"
                  maxLength={48}
                  style={{ padding: '5px 9px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 12, width: 170 }}
                />
                <button type="button" className="button button-small button-outline" disabled={squadBusy || squadInput.trim().length < 2} onClick={() => void submitSquad()}>
                  {squadBusy ? 'Saving…' : 'Save Squad'}
                </button>
              </div>
            )}
          </div>
          {squadMsg && <div style={{ fontSize: 12, color: '#7dd3fc' }}>{squadMsg}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            {topSquads.list.map((sq, idx) => (
              <div key={sq.name} style={{ padding: '10px 12px', background: '#060a13', border: '1px solid var(--line)', display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#f4f7fb' }}>#{idx + 1} {sq.name}</div>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>
                  {sq.members} member{sq.members === 1 ? '' : 's'} · <span style={{ color: '#ff5d73', fontWeight: 700 }}>{sq.xp} XP</span>
                </div>
                <button
                  type="button"
                  className="button button-small button-outline"
                  style={{ width: 'fit-content', fontSize: 11, padding: '4px 8px' }}
                  onClick={() => setFlexSquad({ name: sq.name, rank: idx + 1, xp: sq.xp, members: sq.members })}
                >
                  <Share2 size={11} /> Flex Squad Card
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pro Filter & Sort Toolbar */}
      <div className="eco-card" style={{ marginBottom: 20, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {DEPT_TABS.map(tab => (
            <button
              key={tab.id || 'all'}
              type="button"
              onClick={() => setDept(tab.id)}
              className={`button button-small ${dept === tab.id ? 'button-red' : 'button-outline'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <select
              value={subtrackFilter}
              onChange={e => setSubtrackFilter(e.target.value)}
              style={{ padding: '7px 10px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
            >
              <option value="">All Tracks</option>
              {subtracks.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            {squads.length > 0 && (
              <>
                <select
                  value={squadFilter}
                  onChange={e => setSquadFilter(e.target.value)}
                  style={{ padding: '7px 10px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
                >
                  <option value="">All Squads / Colleges</option>
                  {squads.map(sq => (
                    <option key={sq} value={sq}>{sq}</option>
                  ))}
                </select>
                <button type="button" className="button button-small button-outline" onClick={() => void copySquadLink()}>
                  <Copy size={13} /> {squadCopied ? 'Copied!' : 'Copy Squad Link'}
                </button>
              </>
            )}

            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortMode)}
              style={{ padding: '7px 10px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
            >
              <option value="xp">Sort: Highest XP</option>
              <option value="score">Sort: Highest Score %</option>
              <option value="name">Sort: Name (A–Z)</option>
            </select>

            <button
              type="button"
              onClick={() => setFocusOnly(v => !v)}
              className={`button button-small ${focusOnly ? 'button-blue' : 'button-outline'}`}
            >
              <ShieldCheck size={13} /> Focus-Verified Only
            </button>
          </div>

          <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 260 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: '#9bb2cf' }} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search name or SLC-LRN-XXXX…"
              style={{ width: '100%', padding: '7px 12px 7px 30px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
            />
          </div>
        </div>

        <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
          Showing <strong style={{ color: '#fff' }}>{filtered.length}</strong> of {rows.length} learners
        </div>
      </div>

      {errorMsg && <div className="form-error" role="alert" style={{ marginBottom: 16 }}>{errorMsg}</div>}

      {loading ? (
        <div className="eco-card">
          <div className="loading-state">Loading rankings…</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="eco-card" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
          <p className="dashboard-muted" style={{ margin: 0 }}>
            No verified learners matched your current filters.
          </p>
          <button type="button" className="button button-small button-outline" onClick={resetFilters}>
            <RotateCcw size={13} /> Reset Filters
          </button>
        </div>
      ) : (
        <>
          {/* Enhanced Top 3 Podium Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16, alignItems: 'end', marginBottom: 24 }}>
            {orderedPodium.map(entry => {
              const place = entry.rank
              const isFirst = place === 1
              const isSecond = place === 2
              const accent = isFirst ? '#ffd166' : isSecond ? '#dce6f5' : '#cd7f32'
              const glow = isFirst
                ? '0 0 28px rgba(255, 209, 102, 0.22)'
                : isSecond
                ? '0 0 18px rgba(220, 230, 245, 0.1)'
                : '0 0 18px rgba(205, 127, 50, 0.12)'
              return (
                <button
                  key={entry.learner_id}
                  type="button"
                  onClick={() => setSelected(entry)}
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    background: 'linear-gradient(160deg, #08090c 0%, #0f121a 65%, #08090c 100%)',
                    border: `1.5px solid ${isFirst ? accent : 'rgba(200,214,232,0.28)'}`,
                    boxShadow: glow,
                    padding: isFirst ? 24 : 18,
                    transform: isFirst ? 'translateY(-6px)' : 'none',
                    transition: 'transform 0.2s ease, border-color 0.2s ease',
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontWeight: 900, fontSize: isFirst ? 19 : 16, color: accent }}>
                      {isFirst ? <Crown size={18} /> : <Trophy size={15} />}
                      #{place}
                    </span>
                    <span style={{ padding: '3px 10px', background: 'rgba(255,46,68,0.14)', border: '1px solid #ff2e44', fontFamily: 'monospace', fontSize: 12.5, fontWeight: 800, color: '#fff' }}>
                      {entry.xp_points} XP
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {entry.photo_data_url ? (
                      <img
                        src={entry.photo_data_url}
                        alt={entry.full_name}
                        style={{
                          width: isFirst ? 60 : 50,
                          height: isFirst ? 60 : 50,
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: `2px solid ${accent}`,
                          background: '#0c1018',
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: isFirst ? 60 : 50,
                          height: isFirst ? 60 : 50,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          background: '#0c1018',
                          border: `2px solid ${accent}`,
                          fontFamily: 'monospace',
                          fontWeight: 800,
                          color: accent,
                          flexShrink: 0,
                        }}
                      >
                        {initials(entry.full_name)}
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ color: '#fff', fontSize: isFirst ? 17 : 15, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {entry.full_name}
                      </strong>
                      <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
                        {entry.learner_id}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 11.5 }}>
                    <span style={{ padding: '2px 8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(200,214,232,0.18)', color: '#d5e0ef' }}>
                      {entry.subtrack || entry.department}
                      {entry.level ? ` · ${entry.level}` : ''}
                    </span>
                    {entry.score_percentage !== null && (
                      <span style={{ fontFamily: 'monospace', color: '#fff', fontWeight: 700 }}>{entry.score_percentage}%</span>
                    )}
                    {entry.focus_verified && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 7px', border: '1px solid rgba(255,46,68,0.65)', fontFamily: 'monospace', fontSize: 10.5, color: '#eef3fa' }}>
                        <ShieldCheck size={11} color="#ff5d73" /> FOCUS-VERIFIED
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Clickable Ranked Table */}
          <div className="eco-card" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--line)', fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
                  <th style={{ padding: '10px 8px' }}>RANK</th>
                  <th style={{ padding: '10px 8px' }}>LEARNER</th>
                  <th style={{ padding: '10px 8px' }}>ID</th>
                  <th style={{ padding: '10px 8px' }}>TRACK</th>
                  <th style={{ padding: '10px 8px' }}>SCORE</th>
                  <th style={{ padding: '10px 8px' }}>SEAL</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>XP</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => (
                  <tr
                    key={r.learner_id}
                    onClick={() => setSelected(r)}
                    style={{ borderBottom: '1px solid rgba(200,214,232,0.1)', cursor: 'pointer' }}
                  >
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', fontWeight: 800, color: '#fff' }}>#{r.rank}</td>
                    <td style={{ padding: '10px 8px', color: '#eef3fa', fontWeight: 600 }}>
                      <span>{r.full_name}</span>
                      {r.college_squad?.trim() && (
                        <span style={{ marginLeft: 8, padding: '2px 6px', borderRadius: 4, fontSize: 10.5, fontFamily: 'monospace', background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.3)', color: '#7dd3fc' }}>
                          {r.college_squad.trim()}
                        </span>
                      )}
                      {r.portfolio_url?.trim() && /^https:\/\//i.test(r.portfolio_url.trim()) && (
                        <a
                          href={r.portfolio_url.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          style={{ marginLeft: 8, fontSize: 11, fontFamily: 'monospace', color: '#6ee7b7', textDecoration: 'none' }}
                        >
                          Portfolio ↗
                        </a>
                      )}
                    </td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', fontSize: 12, color: '#94a8c4' }}>{r.learner_id}</td>
                    <td style={{ padding: '10px 8px', color: '#c8d6e8' }}>
                      {r.subtrack || r.department}
                      {r.level ? <span style={{ color: '#8fa6c4', fontSize: 12 }}> ({r.level})</span> : null}
                    </td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', color: '#fff' }}>
                      {r.score_percentage !== null
                        ? `${r.score_percentage}%`
                        : (r.practice_solved_count ?? 0) > 0
                        ? `${r.practice_solved_count} Qs`
                        : <span style={{ fontSize: 11.5, color: '#8da2be' }}>Exam N/A</span>}
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      {r.focus_verified ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'monospace', fontSize: 10.5, color: '#eef3fa' }}>
                          <Award size={12} color="#ff2e44" /> FOCUS-VERIFIED
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 7px', border: '1px solid rgba(148,163,184,0.3)', background: 'rgba(148,163,184,0.08)', fontFamily: 'monospace', fontSize: 10, color: '#94a8c4', letterSpacing: 0.6 }}>
                          STANDARD
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 800, color: '#ff5d73' }}>
                      {r.xp_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Clickable Learner Quick-View Drawer / Modal (Zero PII) */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(2,4,9,0.82)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 500,
              background: 'linear-gradient(160deg, #08090c 0%, #0f1117 65%, #08090c 100%)',
              border: '1.5px solid #ff2e44',
              padding: 24,
              display: 'grid',
              gap: 16,
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 12, color: '#ff5d73' }}>
                RANK #{selected.rank} · LEARNER PROFILE
              </span>
              <button type="button" className="text-button" onClick={() => setSelected(null)}>
                <X size={16} /> Close
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {selected.photo_data_url ? (
                <img
                  src={selected.photo_data_url}
                  alt={selected.full_name}
                  style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '2px solid #ff2e44' }}
                />
              ) : (
                <div style={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#0c1018', border: '2px solid #ff2e44', fontFamily: 'monospace', fontWeight: 800, color: '#fff', fontSize: 20 }}>
                  {initials(selected.full_name)}
                </div>
              )}
              <div>
                <strong style={{ fontSize: 19, color: '#fff', display: 'block' }}>{selected.full_name}</strong>
                <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#94a8c4' }}>{selected.learner_id}</div>
                <div style={{ fontSize: 12.5, color: '#c8d6e8', marginTop: 2 }}>
                  {selected.department}
                  {selected.subtrack ? ` / ${selected.subtrack}` : ''}
                  {selected.level ? ` (${selected.level})` : ''}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontFamily: 'monospace' }}>
              <div style={{ padding: 12, background: '#060a13', border: '1px solid var(--line)' }}>
                <div style={{ fontSize: 10.5, color: '#94a8c4' }}>SCORE</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>
                  {selected.score_percentage !== null
                    ? `${selected.score_percentage}%`
                    : (selected.practice_solved_count ?? 0) > 0
                    ? `${selected.practice_solved_count} Qs`
                    : 'Exam N/A'}
                </div>
              </div>
              <div style={{ padding: 12, background: '#060a13', border: '1px solid var(--line)' }}>
                <div style={{ fontSize: 10.5, color: '#94a8c4' }}>XP POINTS</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#ff5d73' }}>{selected.xp_points}</div>
              </div>
            </div>

            {/* Achievement Badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {selected.focus_verified ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid #ff2e44', background: 'rgba(255,46,68,0.12)', fontFamily: 'monospace', fontSize: 11, color: '#fff' }}>
                  <ShieldCheck size={12} color="#ff5d73" /> FOCUS-VERIFIED
                </span>
              ) : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid rgba(148,163,184,0.34)', background: 'rgba(148,163,184,0.1)', fontFamily: 'monospace', fontSize: 11, color: '#94a8c4' }}>
                  STANDARD
                </span>
              )}
              {selected.rank <= 3 && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid #ffd166', background: 'rgba(255,209,102,0.12)', fontFamily: 'monospace', fontSize: 11, color: '#ffd166' }}>
                  <Crown size={12} /> Top 3 Podium
                </span>
              )}
              {Number(selected.score_percentage ?? 0) >= 90 && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid rgba(232,241,252,0.5)', fontFamily: 'monospace', fontSize: 11, color: '#eef3fa' }}>
                  <Award size={12} /> 90%+ Scorer
                </span>
              )}
            </div>

            <CyberSkillWeb subtrack={selected.subtrack} department={selected.department} score={selected.score_percentage} />
          </div>
        </div>
      )}

      {flexSquad && (
        <FlexCardModal
          payload={{
            title: `Squad #${flexSquad.rank}: ${flexSquad.name}`,
            subtitle: `${flexSquad.members} member${flexSquad.members === 1 ? '' : 's'} on Campus Wars`,
            metricLabel: 'Total Squad XP',
            metricValue: `${flexSquad.xp} XP`,
            accent: '#f59e0b',
          }}
          onClose={() => setFlexSquad(null)}
        />
      )}

      <div style={{ marginTop: 20 }}>
        <Link to="/" className="text-button">
          <ArrowLeft size={14} /> Return to SALTICOR Homepage
        </Link>
      </div>
    </div>
  )
}

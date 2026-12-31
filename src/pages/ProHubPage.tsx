import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  FileText,
  Maximize2,
  Printer,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Video,
  X,
} from 'lucide-react'
import '../styles/careerHub.css'
import { FlexCardModal } from '../components/FlexCardModal'
import { LearnerAccessGate, readVerifiedLearner } from '../components/LearnerAccessGate'
import { InterviewRoom } from '../components/career/InterviewRoom'
import { ResumeStudio } from '../components/career/ResumeStudio'
import { getApiBase } from '../lib/api'

type ProTab = 'cheatsheets' | 'interview' | 'review' | 'transcript'

type Entitlements = {
  freeLaunch?: boolean
  planTier: string
  proUntil: string | null
  unlocked: { cheatsheets: boolean; transcript: boolean; aiTools: boolean; proAll: boolean }
}

type Sheet = { id: string; title: string; lines: string[] }

type Transcript = {
  learner_id: string
  full_name: string
  department: string
  level: string
  score_percentage: number | null
  focus_verified: boolean
  xp_points: number
  practice_xp: number
  practice_solved_count: number
  ctf_xp: number
  college_squad: string | null
  issued_at: string
  generated_at: string
  plan_tier: string
  verify_url: string
}

const SHEET_ACCENTS = ['#ff6b2b', '#ec4899', '#e11d48', '#f59e0b', '#f43f5e', '#fb7185']

function getReadinessTier(xp: number): { tier: string; pct: number } {
  if (xp >= 2000) return { tier: 'Placement Ready', pct: 100 }
  if (xp >= 1200) return { tier: 'Interview Ready', pct: 82 }
  if (xp >= 600) return { tier: 'Builder', pct: 60 }
  if (xp >= 150) return { tier: 'Rising Learner', pct: 38 }
  return { tier: 'Kickoff', pct: 20 }
}

function CareerHubInner({ learnerId, learnerName }: { learnerId: string; learnerName: string }) {
  const bookmarkKey = `salticor_sheet_bm_v1_${learnerId}`

  const [tab, setTab] = useState<ProTab>('interview')
  const [ent, setEnt] = useState<Entitlements>({
    freeLaunch: true,
    planTier: 'free',
    proUntil: null,
    unlocked: { cheatsheets: true, transcript: true, aiTools: true, proAll: true },
  })
  const [loadingEnt, setLoadingEnt] = useState(true)

  // Cheat-sheets
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [sheetsErr, setSheetsErr] = useState('')
  const [sheetQuery, setSheetQuery] = useState('')
  const [bookmarks, setBookmarks] = useState<string[]>([])
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false)
  const [focusedSheet, setFocusedSheet] = useState<Sheet | null>(null)

  // Transcript
  const [transcript, setTranscript] = useState<Transcript | null>(null)
  const [transcriptErr, setTranscriptErr] = useState('')
  const [showFlex, setShowFlex] = useState(false)
  const [copiedVerify, setCopiedVerify] = useState(false)

  useEffect(() => {
    document.title = 'Career Hub | SALTICOR'
  }, [])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(bookmarkKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) setBookmarks(parsed.filter(x => typeof x === 'string'))
      }
    } catch {
      // ignore
    }
  }, [bookmarkKey])

  const toggleBookmark = (id: string) => {
    setBookmarks(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
      try {
        localStorage.setItem(bookmarkKey, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  useEffect(() => {
    if (!learnerId) {
      setLoadingEnt(false)
      return
    }
    let alive = true
    const apiBase = getApiBase().replace(/\/+$/, '')
    fetch(`${apiBase}/api/public/entitlements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ learner_id: learnerId }),
    })
      .then(r => r.json())
      .then((d: { ok?: boolean; freeLaunch?: boolean; planTier?: string; proUntil?: string | null; unlocked?: Entitlements['unlocked'] }) => {
        if (!alive) return
        if (d.ok && d.unlocked) {
          setEnt({ freeLaunch: Boolean(d.freeLaunch), planTier: d.planTier ?? 'free', proUntil: d.proUntil ?? null, unlocked: d.unlocked })
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingEnt(false)
      })
    return () => { alive = false }
  }, [learnerId])

  useEffect(() => {
    if (!ent.unlocked.cheatsheets || !learnerId || sheets.length > 0) return
    const apiBase = getApiBase().replace(/\/+$/, '')
    fetch(`${apiBase}/api/public/pro/cheatsheets?learner_id=${encodeURIComponent(learnerId)}`)
      .then(async r => {
        const d = await r.json().catch(() => ({}))
        if (!r.ok) {
          setSheetsErr(d.error || 'Could not load cheat-sheets.')
          return
        }
        setSheets(d.sheets ?? [])
      })
      .catch(() => setSheetsErr('Network error loading cheat-sheets.'))
  }, [ent.unlocked.cheatsheets, learnerId, sheets.length])

  useEffect(() => {
    if (!ent.unlocked.transcript || !learnerId || transcript) return
    const apiBase = getApiBase().replace(/\/+$/, '')
    fetch(`${apiBase}/api/public/pro/transcript`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ learner_id: learnerId }),
    })
      .then(async r => {
        const d = await r.json().catch(() => ({}))
        if (!r.ok) {
          setTranscriptErr(d.error || 'Could not load transcript.')
          return
        }
        setTranscript(d.transcript ?? null)
      })
      .catch(() => setTranscriptErr('Network error loading transcript.'))
  }, [ent.unlocked.transcript, learnerId, transcript])

  const filteredSheets = useMemo(() => {
    const q = sheetQuery.trim().toLowerCase()
    return sheets.filter(s => {
      if (bookmarkedOnly && !bookmarks.includes(s.id)) return false
      if (!q) return true
      return s.title.toLowerCase().includes(q) || s.lines.some(ln => ln.toLowerCase().includes(q))
    })
  }, [sheets, sheetQuery, bookmarkedOnly, bookmarks])

  const readiness = getReadinessTier(transcript?.xp_points ?? 0)

  const copyVerifyLink = async () => {
    if (!transcript?.verify_url) return
    try {
      await navigator.clipboard.writeText(transcript.verify_url)
      setCopiedVerify(true)
      setTimeout(() => setCopiedVerify(false), 1600)
    } catch {
      setCopiedVerify(false)
    }
  }

  return (
    <div className="ch-root">
      {/* Top Bar */}
      <header className="ch-topbar">
        <div className="ch-topbar-inner">
          <Link to="/" className="ch-brand">
            <span className="ch-brand-dot">S</span>
            <span>SALTICOR Career Hub</span>
          </Link>
          <nav className="ch-nav-links" aria-label="Career Hub navigation">
            <Link to="/" className="ch-nav-pill">Home</Link>
            <Link to="/practice" className="ch-nav-pill">Practice</Link>
            <Link to="/ctf" className="ch-nav-pill">CTF</Link>
            <Link to="/terminal" className="ch-nav-pill">Studio</Link>
            <Link to="/leaderboard" className="ch-nav-pill">Leaderboard</Link>
            <Link to="/placement" className="ch-nav-pill">Placement</Link>
            <Link to={`/u/${learnerId}`} className="ch-nav-pill">My Public Profile →</Link>
          </nav>
        </div>
      </header>

      <main className="ch-wrap">
        {/* Vibrant Animated Hero Banner */}
        <section className="ch-hero">
          <div className="ch-hero-top">
            <div>
              <span className="ch-badge" style={{ background: 'rgba(255,255,255,0.22)', color: '#fff', border: '1px solid rgba(255,255,255,0.38)' }}>
                Free Launch Mode · All 4 Career Studios Unlocked
              </span>
              <h1>Welcome back, {transcript?.full_name || learnerName}</h1>
              <p className="ch-hero-sub">
                Learner ID <strong className="ch-mono">{learnerId}</strong> · Build an ATS-ready resume, practice voice HR interviews with live CV grilling, revise fast, and showcase your official credential.
              </p>
            </div>
            <div className="ch-meter-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                <span>Career Readiness</span>
                <span>{readiness.pct}%</span>
              </div>
              <div className="ch-meter-track">
                <div className="ch-meter-fill" style={{ width: `${readiness.pct}%` }} />
              </div>
              <div style={{ fontSize: 11.5, opacity: 0.92 }}>
                Tier: <strong>{readiness.tier}</strong> · {transcript?.xp_points ?? 0} Verified XP
              </div>
            </div>
          </div>

          <div className="ch-quick-grid">
            {([
              ['interview', 'HR Interview Room', 'Voice + Animated Avatar', Video],
              ['review', 'ATS Resume Studio', '4 Templates + AI Score', Sparkles],
              ['cheatsheets', 'Cheat-Sheet Packs', 'Searchable A4 Sheets', BookOpen],
              ['transcript', 'Official Transcript', 'SLC-VERIFIED Certificate', Award],
            ] as const).map(([id, title, sub, Icon]) => (
              <button
                key={id}
                type="button"
                className={`ch-quick-card${tab === id ? ' is-current' : ''}`}
                onClick={() => setTab(id)}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 800 }}>
                  <Icon size={15} /> {title}
                </div>
                <span style={{ fontSize: 12, opacity: 0.88 }}>{sub}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Main Studio Body */}
        {loadingEnt ? (
          <div className="ch-card" style={{ padding: 36, textAlign: 'center', color: 'var(--ch-muted)', fontWeight: 600 }}>
            Preparing your Career Hub studio…
          </div>
        ) : tab === 'interview' ? (
          <InterviewRoom learnerId={learnerId} learnerName={transcript?.full_name || learnerName} />
        ) : tab === 'review' ? (
          <ResumeStudio
            learnerId={learnerId}
            learnerName={transcript?.full_name || learnerName}
            onPracticeRepo={summary => {
              try {
                localStorage.setItem(`salticor_cv_v1_${learnerId}`, JSON.stringify({ text: summary.slice(0, 6000), name: 'GitHub Repo Audit' }))
              } catch {
                // ignore
              }
              setTab('interview')
            }}
          />
        ) : tab === 'cheatsheets' ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="ch-card no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', padding: 14 }}>
              <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 380 }}>
                <Search size={15} color="#ec4899" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  className="ch-input"
                  style={{ paddingLeft: 34 }}
                  value={sheetQuery}
                  onChange={e => setSheetQuery(e.target.value)}
                  placeholder="Search commands, formulas, or topics…"
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className={`ch-btn ch-btn-sm ${bookmarkedOnly ? 'ch-btn-primary' : 'ch-btn-soft'}`}
                  onClick={() => setBookmarkedOnly(v => !v)}
                >
                  <Bookmark size={13} /> Saved ({bookmarks.length})
                </button>
                <button type="button" className="ch-btn ch-btn-primary ch-btn-sm" onClick={() => window.print()}>
                  <Printer size={13} /> Print / Save PDF
                </button>
              </div>
            </div>

            {sheetsErr && (
              <div className="ch-card" style={{ color: '#be123c', fontWeight: 600 }}>{sheetsErr}</div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
              {filteredSheets.map((s, idx) => {
                const isBm = bookmarks.includes(s.id)
                const accent = SHEET_ACCENTS[idx % SHEET_ACCENTS.length]
                return (
                  <article
                    key={s.id}
                    className="ch-sheet-card"
                    style={{ ['--sheet-accent' as string]: accent }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#18181b' }}>{s.title}</h3>
                      <div style={{ display: 'flex', gap: 6 }} className="no-print">
                        <button
                          type="button"
                          onClick={() => toggleBookmark(s.id)}
                          aria-label="Bookmark cheat-sheet"
                          style={{ border: 'none', background: isBm ? '#fff1f2' : '#f4f4f5', color: isBm ? '#e11d48' : '#71717a', width: 30, height: 30, borderRadius: 8, cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                        >
                          <Bookmark size={14} fill={isBm ? '#e11d48' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFocusedSheet(s)}
                          aria-label="Expand cheat-sheet"
                          style={{ border: 'none', background: '#f4f4f5', color: '#52525b', width: 30, height: 30, borderRadius: 8, cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                        >
                          <Maximize2 size={14} />
                        </button>
                      </div>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.65, color: '#3f3f46' }}>
                      {s.lines.map((ln, li) => (
                        <li key={li}>{ln}</li>
                      ))}
                    </ul>
                  </article>
                )
              })}
            </div>
            {filteredSheets.length === 0 && !sheetsErr && (
              <div className="ch-card" style={{ textAlign: 'center', color: 'var(--ch-muted)' }}>
                No cheat-sheets matched your filter.
              </div>
            )}
          </div>
        ) : (
          /* Official Animated SLC-VERIFIED Transcript Certificate */
          <div style={{ maxWidth: 860, width: '100%', margin: '0 auto', display: 'grid', gap: 16 }}>
            {transcriptErr && <div className="ch-card" style={{ color: '#be123c' }}>{transcriptErr}</div>}

            <div className="ch-cert-frame ch-print-only-area">
              <div className="ch-cert-inner">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14, borderBottom: '1px solid var(--ch-border)', paddingBottom: 16 }}>
                  <div>
                    <div className="ch-badge ch-badge-grad" style={{ marginBottom: 8 }}>
                      <ShieldCheck size={13} /> SLC-VERIFIED OFFICIAL CREDENTIAL
                    </div>
                    <h2 style={{ margin: 0, fontSize: 'clamp(1.45rem, 3vw, 2rem)', fontWeight: 900, letterSpacing: -0.5 }}>
                      {transcript?.full_name || learnerName}
                    </h2>
                    <div style={{ fontSize: 13.5, color: 'var(--ch-muted)', marginTop: 4 }}>
                      {transcript?.department || 'Technology Track'} · {transcript?.level || 'Verified Learner'}
                      {transcript?.college_squad ? ` · ${transcript.college_squad}` : ''}
                    </div>
                  </div>
                  <div
                    style={{
                      width: 82,
                      height: 82,
                      borderRadius: '50%',
                      background: 'var(--ch-grad)',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      textAlign: 'center',
                      boxShadow: '0 12px 28px -10px rgba(236,72,153,0.6)',
                      flexShrink: 0,
                    }}
                  >
                    <div>
                      <Award size={26} />
                      <div className="ch-mono" style={{ fontSize: 9, fontWeight: 800, letterSpacing: 0.6 }}>VERIFIED</div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
                  {[
                    ['LEARNER ID', transcript?.learner_id || learnerId],
                    ['TOTAL XP', `${transcript?.xp_points ?? 0} XP`],
                    ['PRACTICE SOLVED', `${transcript?.practice_solved_count ?? 0} Qs`],
                    ['CTF XP', `${transcript?.ctf_xp ?? 0} XP`],
                    ['READINESS TIER', readiness.tier],
                    ['INTEGRITY SEAL', transcript?.focus_verified ? 'FOCUS-VERIFIED' : 'STANDARD'],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: '#fff7f4',
                        border: '1px solid var(--ch-border)',
                      }}
                    >
                      <div className="ch-mono" style={{ fontSize: 10, fontWeight: 700, color: '#be123c', letterSpacing: 0.8 }}>{label}</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: '#18181b', marginTop: 4 }}>{val}</div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingTop: 12, borderTop: '1px solid var(--ch-border)' }}>
                  <div className="ch-mono" style={{ fontSize: 11.5, color: 'var(--ch-soft)', wordBreak: 'break-all' }}>
                    Verify publicly: {transcript?.verify_url || 'https://salticor-website.uttakaladeba-codes.workers.dev/verify-batch'}
                    {transcript?.generated_at ? ` · Issued ${new Date(transcript.generated_at).toLocaleDateString()}` : ''}
                  </div>
                  <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={() => void copyVerifyLink()}>
                      {copiedVerify ? <Check size={13} /> : <Copy size={13} />}
                      {copiedVerify ? 'Copied!' : 'Copy Verify Link'}
                    </button>
                    <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={() => setShowFlex(true)}>
                      <Share2 size={13} /> Share Flex Card
                    </button>
                    <button type="button" className="ch-btn ch-btn-primary ch-btn-sm" onClick={() => window.print()}>
                      <Printer size={13} /> Print Official Certificate PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Cheat-Sheet Focus Modal */}
      {focusedSheet && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setFocusedSheet(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(24,24,27,0.55)', backdropFilter: 'blur(6px)', display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <div className="ch-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 640, width: '100%', maxHeight: '85vh', overflowY: 'auto', display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <FileText size={18} color="#e11d48" />
                <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>{focusedSheet.title}</h2>
              </div>
              <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={() => setFocusedSheet(null)}>
                <X size={14} /> Close
              </button>
            </div>
            <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14.5, lineHeight: 1.8, color: '#27272a' }}>
              {focusedSheet.lines.map((ln, idx) => (
                <li key={idx}>{ln}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {showFlex && transcript && (
        <FlexCardModal
          payload={{
            title: 'SLC-VERIFIED Official Transcript',
            subtitle: `${transcript.department} · ${transcript.practice_solved_count} Qs Solved`,
            metricLabel: 'Verified XP',
            metricValue: `${transcript.xp_points} XP`,
            learnerId: transcript.learner_id,
            learnerName: transcript.full_name,
            squad: transcript.college_squad || undefined,
            accent: '#e11d48',
          }}
          onClose={() => setShowFlex(false)}
        />
      )}
    </div>
  )
}

export function ProHubPage() {
  const [session, setSession] = useState(() => readVerifiedLearner())

  return (
    <LearnerAccessGate session={session} onVerified={next => setSession(next)}>
      {session?.learnerId ? (
        <CareerHubInner learnerId={session.learnerId} learnerName={session.name || 'Verified Learner'} />
      ) : null}
    </LearnerAccessGate>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, FileText, LockKeyhole, MessageSquareCode, Printer, Send, Share2, Sparkles } from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import { Practice3DShell } from '../components/Practice3DShell'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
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

type ChatTurn = { role: 'user' | 'assistant'; content: string }

function LockedCard({ title, price, copy }: { title: string; price: string; copy: string }) {
  return (
    <div className="ps-card" style={{ maxWidth: 540, margin: '28px auto', padding: 28, textAlign: 'center', display: 'grid', gap: 14, justifyItems: 'center' }}>
      <div style={{ width: 42, height: 42, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'rgba(225,29,72,0.12)', border: '1px solid rgba(225,29,72,0.35)' }}>
        <LockKeyhole size={18} color="#fb7185" />
      </div>
      <div className="ps-badge hard">{price}</div>
      <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600, color: '#f4f4f5' }}>{title} Locked</h2>
      <p style={{ margin: 0, fontSize: 13.5, color: '#a1a1aa', lineHeight: 1.6 }}>{copy}</p>
      <Link to="/pricing" className="ps-btn ps-btn-primary">
        Pay via UPI &amp; Unlock <ArrowRight size={14} />
      </Link>
    </div>
  )
}

export function ProHubPage() {
  const session = readVerifiedLearner()
  const learnerId = session?.learnerId ?? ''

  const [tab, setTab] = useState<ProTab>('cheatsheets')
  const [ent, setEnt] = useState<Entitlements>({
    planTier: 'free',
    proUntil: null,
    unlocked: { cheatsheets: false, transcript: false, aiTools: false, proAll: false },
  })
  const [loadingEnt, setLoadingEnt] = useState(true)

  // Cheat-sheets
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [sheetsErr, setSheetsErr] = useState('')

  // Mock Interview
  const [role, setRole] = useState('Full-Stack Developer')
  const [difficulty, setDifficulty] = useState('Fresher')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [answerInput, setAnswerInput] = useState('')
  const [interviewBusy, setInterviewBusy] = useState(false)

  // Resume/GitHub Reviewer
  const [profileText, setProfileText] = useState('')
  const [reviewOut, setReviewOut] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)

  // Transcript
  const [transcript, setTranscript] = useState<Transcript | null>(null)
  const [transcriptErr, setTranscriptErr] = useState('')
  const [showFlex, setShowFlex] = useState(false)

  useEffect(() => {
    document.title = 'Career Hub | SALTICOR'
  }, [])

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

  const sendInterviewTurn = async (msg: string) => {
    if (!learnerId || interviewBusy) return
    setInterviewBusy(true)
    const userTurn: ChatTurn = { role: 'user', content: msg }
    const nextTurns = msg === 'Start the interview with Question 1.' ? [] : [...turns, userTurn]
    setTurns(nextTurns)
    setAnswerInput('')
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/pro/mock-interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learner_id: learnerId, role, difficulty, message: msg, history: nextTurns.slice(-6) }),
      })
      const d = (await res.json().catch(() => ({}))) as { reply?: string; error?: string }
      setTurns(prev => [...prev, { role: 'assistant', content: d.reply || d.error || 'Please retry.' }])
    } catch {
      setTurns(prev => [...prev, { role: 'assistant', content: 'Network error contacting AI interviewer.' }])
    } finally {
      setInterviewBusy(false)
    }
  }

  const runProfileReview = async () => {
    if (!learnerId || !profileText.trim() || reviewBusy) return
    setReviewBusy(true)
    setReviewOut('')
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/pro/review-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learner_id: learnerId, content: profileText.trim() }),
      })
      const d = (await res.json().catch(() => ({}))) as { review?: string; error?: string }
      setReviewOut(d.review || d.error || 'Could not generate review right now.')
    } catch {
      setReviewOut('Network error contacting AI reviewer.')
    } finally {
      setReviewBusy(false)
    }
  }

  return (
    <Practice3DShell>
      <style>{`@media print { .ps-topbar, .ps-controlbar, .no-print { display: none !important; } .print-sheet { background: #fff !important; color: #111 !important; border: 1px solid #cbd5e1 !important; } }`}</style>

      <div className="ps-controlbar">
        <div className="ps-tabs">
          {([
            ['cheatsheets', 'Cheat-Sheets', BookOpen, ent.unlocked.cheatsheets],
            ['interview', 'AI Mock Interview', MessageSquareCode, ent.unlocked.aiTools],
            ['review', 'Resume / GitHub Review', Sparkles, ent.unlocked.aiTools],
            ['transcript', 'Verified Transcript', FileText, ent.unlocked.transcript],
          ] as const).map(([id, label, Icon, isOpen]) => (
            <button key={id} type="button" className={`ps-tab${tab === id ? ' is-selected' : ''}`} onClick={() => setTab(id)}>
              <Icon size={13} /> {label}
              {!isOpen && <LockKeyhole size={11} color="#71717a" />}
            </button>
          ))}
        </div>
        <div className="ps-inline-stats">
          {ent.freeLaunch ? (
            <span className="ps-badge easy">Free Launch Access · All Tools Unlocked</span>
          ) : (
            <>
              <span className="ps-mono">Plan: {ent.planTier}</span>
              <Link to="/pricing" className="ps-btn ps-btn-secondary ps-btn-sm">Plans</Link>
            </>
          )}
        </div>
      </div>

      <div className="ps-container">
        {loadingEnt ? (
          <div className="ps-card" style={{ padding: 28, textAlign: 'center', color: '#a1a1aa' }}>
            Checking verified server entitlements…
          </div>
        ) : tab === 'cheatsheets' ? (
          !ent.unlocked.cheatsheets ? (
            <LockedCard
              title="Printable Cheat-Sheet Packs"
              price="From ₹19"
              copy="Unlock concise, A4-printable revision sheets covering Python, C, DSA, Linux, SQL, and Cybersecurity — fetched securely only after payment approval."
            />
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} className="no-print">
                <h1 style={{ margin: 0, fontSize: 20 }}>A4 Cheat-Sheet Packs</h1>
                <button type="button" className="ps-btn ps-btn-primary ps-btn-sm" onClick={() => window.print()}>
                  <Printer size={13} /> Print / Save PDF
                </button>
              </div>
              {sheetsErr && <div className="ps-nested" style={{ color: '#fb7185' }}>{sheetsErr}</div>}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
                {sheets.map(s => (
                  <div key={s.id} className="ps-card print-sheet" style={{ padding: 16, display: 'grid', gap: 8 }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{s.title}</div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6, color: '#d4d4d8' }}>
                      {s.lines.map((ln, idx) => (
                        <li key={idx}>{ln}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : tab === 'interview' ? (
          !ent.unlocked.aiTools ? (
            <LockedCard
              title="AI Mock Interviewer"
              price="From ₹39"
              copy="Practice real multi-turn technical interviews with instant X/10 scoring and constructive feedback for Full-Stack, Python, Cybersecurity, and C/DSA roles."
            />
          ) : (
            <div className="ps-card" style={{ padding: 20, display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <select className="ps-select" value={role} onChange={e => setRole(e.target.value)}>
                    <option>Full-Stack Developer</option>
                    <option>Python Developer</option>
                    <option>Cybersecurity Analyst</option>
                    <option>C / DSA Fresher</option>
                  </select>
                  <select className="ps-select" value={difficulty} onChange={e => setDifficulty(e.target.value)}>
                    <option>Fresher</option>
                    <option>Internship</option>
                    <option>Entry SDE</option>
                  </select>
                </div>
                <button type="button" className="ps-btn ps-btn-primary ps-btn-sm" disabled={interviewBusy} onClick={() => void sendInterviewTurn('Start the interview with Question 1.')}>
                  Start New Interview
                </button>
              </div>
              <div style={{ minHeight: 220, maxHeight: 420, overflowY: 'auto', display: 'grid', gap: 10, padding: 12, background: '#14171d', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
                {turns.length === 0 ? (
                  <div style={{ color: '#71717a', fontSize: 13 }}>Click “Start New Interview” to begin Question 1.</div>
                ) : (
                  turns.map((t, i) => (
                    <div key={i} style={{ padding: '9px 12px', borderRadius: 7, background: t.role === 'user' ? 'rgba(225,29,72,0.14)' : '#0e1014', whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.55 }}>
                      <strong style={{ fontSize: 11, color: '#a1a1aa', display: 'block', marginBottom: 3 }}>{t.role === 'user' ? 'You' : 'Interviewer'}</strong>
                      {t.content}
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={e => {
                  e.preventDefault()
                  if (answerInput.trim()) void sendInterviewTurn(answerInput.trim())
                }}
                style={{ display: 'flex', gap: 8 }}
              >
                <input className="ps-input" style={{ flex: 1, padding: '0 12px' }} value={answerInput} onChange={e => setAnswerInput(e.target.value)} placeholder="Type your interview answer…" />
                <button type="submit" className="ps-btn ps-btn-primary" disabled={interviewBusy || !answerInput.trim()}>
                  <Send size={14} /> Send
                </button>
              </form>
            </div>
          )
        ) : tab === 'review' ? (
          !ent.unlocked.aiTools ? (
            <LockedCard
              title="AI Resume & GitHub Reviewer"
              price="From ₹39"
              copy="Paste resume text, project notes, or GitHub README details to receive an estimated ATS score, top red flags, and crisp bullet rewrites."
            />
          ) : (
            <div className="ps-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
              <textarea
                rows={7}
                className="ps-editor-textarea"
                style={{ borderRadius: 8, border: '1px solid rgba(255,255,255,0.09)', minHeight: 170 }}
                value={profileText}
                onChange={e => setProfileText(e.target.value)}
                placeholder="Paste your resume bullets, GitHub bio, or project summary…"
              />
              <div>
                <button type="button" className="ps-btn ps-btn-primary" disabled={reviewBusy || !profileText.trim()} onClick={() => void runProfileReview()}>
                  <Sparkles size={14} /> {reviewBusy ? 'Reviewing…' : 'Review My Profile'}
                </button>
              </div>
              {reviewOut && (
                <div className="ps-nested" style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.65, color: '#e4e4e7' }}>
                  {reviewOut}
                </div>
              )}
            </div>
          )
        ) : !ent.unlocked.transcript ? (
          <LockedCard
            title="SLC-VERIFIED Transcript"
            price="From ₹29"
            copy="Generate a printable, verified proof-of-work transcript pulling your live XP, solved count, CTF score, and campus squad straight from Supabase."
          />
        ) : (
          <div className="ps-card print-sheet" style={{ padding: 26, display: 'grid', gap: 16, maxWidth: 760, margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div className="ps-mono" style={{ fontSize: 11, color: '#e11d48', letterSpacing: 1.2 }}>SLC-VERIFIED PROOF OF WORK</div>
                <h1 style={{ margin: '4px 0 0', fontSize: 22 }}>{transcript?.full_name || session?.name}</h1>
              </div>
              <div style={{ display: 'flex', gap: 8 }} className="no-print">
                <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setShowFlex(true)}>
                  <Share2 size={13} /> Share Card
                </button>
                <button type="button" className="ps-btn ps-btn-primary ps-btn-sm" onClick={() => window.print()}>
                  <Printer size={13} /> Print / Save PDF
                </button>
              </div>
            </div>
            {transcriptErr && <div style={{ color: '#fb7185' }}>{transcriptErr}</div>}
            {transcript && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, fontFamily: 'JetBrains Mono, monospace', fontSize: 12.5 }}>
                <div className="ps-nested"><div style={{ color: '#71717a', fontSize: 10.5 }}>LEARNER ID</div><div style={{ fontWeight: 700, marginTop: 4 }}>{transcript.learner_id}</div></div>
                <div className="ps-nested"><div style={{ color: '#71717a', fontSize: 10.5 }}>TOTAL XP</div><div style={{ fontWeight: 700, marginTop: 4 }}>{transcript.xp_points} XP</div></div>
                <div className="ps-nested"><div style={{ color: '#71717a', fontSize: 10.5 }}>PRACTICE SOLVED</div><div style={{ fontWeight: 700, marginTop: 4 }}>{transcript.practice_solved_count} Qs</div></div>
                <div className="ps-nested"><div style={{ color: '#71717a', fontSize: 10.5 }}>CTF XP</div><div style={{ fontWeight: 700, marginTop: 4 }}>{transcript.ctf_xp} XP</div></div>
                <div className="ps-nested"><div style={{ color: '#71717a', fontSize: 10.5 }}>TRACK / LEVEL</div><div style={{ marginTop: 4 }}>{transcript.department} ({transcript.level})</div></div>
                <div className="ps-nested"><div style={{ color: '#71717a', fontSize: 10.5 }}>SEAL</div><div style={{ marginTop: 4 }}>{transcript.focus_verified ? 'FOCUS-VERIFIED' : 'STANDARD'}</div></div>
              </div>
            )}
            {transcript && (
              <div className="ps-mono" style={{ fontSize: 11, color: '#71717a' }}>
                Verify publicly at: {transcript.verify_url} · Generated {new Date(transcript.generated_at).toLocaleDateString()}
              </div>
            )}
          </div>
        )}
      </div>
      {showFlex && transcript && (
        <FlexCardModal
          payload={{
            title: 'SLC-VERIFIED Profile',
            subtitle: `${transcript.department} · ${transcript.practice_solved_count} Qs Solved`,
            metricLabel: 'Verified XP',
            metricValue: `${transcript.xp_points} XP`,
            learnerId: transcript.learner_id,
            learnerName: transcript.full_name,
            squad: transcript.college_squad || undefined,
            accent: '#38bdf8',
          }}
          onClose={() => setShowFlex(false)}
        />
      )}
    </Practice3DShell>
  )
}

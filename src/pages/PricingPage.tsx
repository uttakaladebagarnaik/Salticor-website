import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, LockKeyhole, ShieldCheck, Sparkles, X } from 'lucide-react'
import { getApiBase } from '../lib/api'
import { readVerifiedLearner } from '../components/LearnerAccessGate'

type PlanItem = {
  code: string
  name: string
  price: number
  cycle: string
  accent: string
  badge?: string
  features: string[]
}

const PLANS: PlanItem[] = [
  {
    code: 'free',
    name: 'Free Learner',
    price: 0,
    cycle: 'Forever',
    accent: '#94a3b8',
    features: [
      '/join & Verified SLC-LRN-XXXX ID',
      '3D Practice OS (8,688+ Questions)',
      'Weekly Mini-CTF & /terminal Sandbox',
      'Public /leaderboard & /verify-batch',
    ],
  },
  {
    code: 'cheatsheet_19',
    name: 'Micro Cheat-Sheet Pack',
    price: 19,
    cycle: 'One-time',
    accent: '#38bdf8',
    features: [
      '1 selected topic A4 printable PDF pack',
      'Syntax, complexity & edge-case summary',
      'Instant exam revision format',
    ],
  },
  {
    code: 'transcript_29',
    name: 'Verified Transcript Pass',
    price: 29,
    cycle: '1 year',
    accent: '#fbbf24',
    features: [
      'Printable SLC-VERIFIED proof-of-work transcript',
      'Live Supabase XP, solved count & CTF score',
      'Public recruiter /verify-batch link included',
    ],
  },
  {
    code: 'ai_boost_39',
    name: 'AI Prep Boost',
    price: 39,
    cycle: '7 days',
    accent: '#a78bfa',
    features: [
      'Priority AI Tutor walkthroughs',
      '1 AI Resume / Project Roast review',
      'Targeted exam mistake plan',
    ],
  },
  {
    code: 'pro_pass_299',
    name: 'SALTICOR Pro Pass',
    price: 299,
    cycle: '1–3 months',
    accent: '#ff6b6b',
    badge: 'MOST POPULAR',
    features: [
      'Unlimited AI Tutor & Mock Interviewer',
      'Resume & GitHub Profile Roaster',
      'Pro CTF Labs & SLC-VERIFIED Transcript',
    ],
  },
  {
    code: 'placement_kit_399',
    name: 'Placement Selection Kit',
    price: 399,
    cycle: 'One-time',
    accent: '#4ade80',
    features: [
      'All printable topic Cheat-Sheets',
      'Full SALTICOR Pro Pass included',
      'Featured portfolio link on /leaderboard & /verify-batch',
    ],
  },
  {
    code: 'college_squad_999',
    name: 'College / Club Squad',
    price: 999,
    cycle: 'Per batch / month',
    accent: '#38bdf8',
    features: [
      'Private squad leaderboard',
      'Custom department assessment quiz',
      'Recruiter-ready /verify-batch CSV sheet',
    ],
  },
]

const UPI_ID = String(import.meta.env.VITE_SALTICOR_UPI_ID ?? '').trim() || 'CONFIGURE_SALTICOR_UPI_ID'

export function PricingPage() {
  const [selectedPlan, setSelectedPlan] = useState<PlanItem | null>(null)
  const [learnerId, setLearnerId] = useState('')
  const [utr, setUtr] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [unlocked, setUnlocked] = useState<{ cheatsheets: boolean; transcript: boolean; aiTools: boolean; proAll: boolean }>({
    cheatsheets: false,
    transcript: false,
    aiTools: false,
    proAll: false,
  })

  useEffect(() => {
    const local = readVerifiedLearner()
    if (!local?.learnerId) return
    setLearnerId(local.learnerId)
    const apiBase = getApiBase().replace(/\/+$/, '')
    fetch(`${apiBase}/api/public/entitlements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ learner_id: local.learnerId }),
    })
      .then(r => r.json())
      .then((d: { ok?: boolean; unlocked?: typeof unlocked }) => {
        if (d.ok && d.unlocked) setUnlocked(d.unlocked)
      })
      .catch(() => {})
  }, [])

  const isPlanUnlocked = (code: string) => {
    if (unlocked.proAll) return true
    if (code === 'cheatsheet_19') return unlocked.cheatsheets
    if (code === 'transcript_29') return unlocked.transcript
    if (code === 'ai_boost_39') return unlocked.aiTools
    return false
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedPlan) return
    const id = learnerId.trim().toUpperCase()
    const cleanUtr = utr.replace(/\D/g, '')
    setFeedback(null)

    if (!/^SLC-LRN-\d{4,}$/.test(id)) {
      setFeedback({ ok: false, text: 'Enter a valid SLC-LRN-XXXX Learner ID.' })
      return
    }
    if (!/^\d{12}$/.test(cleanUtr)) {
      setFeedback({ ok: false, text: 'UTR / Transaction Reference must be exactly 12 digits.' })
      return
    }

    setBusy(true)
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/plan-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          learner_id: id,
          plan_code: selectedPlan.code,
          amount_inr: selectedPlan.price,
          utr_ref: cleanUtr,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) {
        setFeedback({ ok: false, text: data.error || 'Could not submit request. Please check your UTR and retry.' })
        return
      }
      setFeedback({ ok: true, text: 'Request submitted! Founder verification will unlock your plan shortly.' })
      setUtr('')
    } catch {
      setFeedback({ ok: false, text: 'Network error while submitting request.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#05080d', color: '#f4f7fb', padding: '96px 16px 72px' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gap: 22 }}>
        <div style={{ display: 'grid', gap: 8, textAlign: 'center', justifyItems: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'monospace', fontSize: 11, color: '#ff6b6b', letterSpacing: 1.5 }}>
            <Sparkles size={13} /> ZERO GATEWAY FEES · STUDENT-FIRST PRICING
          </div>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.85rem, 4.5vw, 2.75rem)', letterSpacing: -0.6 }}>
            Simple Packs. <span style={{ color: '#38bdf8' }}>Built for Learners.</span>
          </h1>
          <p style={{ margin: 0, color: '#9fb3ce', fontSize: 14.5, maxWidth: 640 }}>
            Start free forever with 8,688+ practice questions, Weekly CTF, and the virtual terminal. Upgrade anytime via zero-fee manual UPI verification.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          {PLANS.map(plan => (
            <div
              key={plan.code}
              style={{
                padding: 20,
                background: 'rgba(11,17,27,0.9)',
                border: `1px solid ${plan.badge ? 'rgba(255,107,107,0.55)' : 'rgba(200,214,232,0.16)'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 800, color: '#f8fafc' }}>{plan.name}</span>
                {plan.badge && (
                  <span style={{ padding: '2px 7px', fontFamily: 'monospace', fontSize: 9.5, background: 'rgba(229,57,53,0.2)', border: '1px solid #ff6b6b', color: '#fecaca' }}>
                    {plan.badge}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
                <span style={{ fontSize: 32, fontWeight: 900, color: plan.accent }}>₹{plan.price}</span>
                <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#8da2be' }}>{plan.cycle}</span>
              </div>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 7, flex: 1 }}>
                {plan.features.map(feat => (
                  <li key={feat} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 13, color: '#cbd5e1', lineHeight: 1.4 }}>
                    <Check size={14} color={plan.accent} style={{ flexShrink: 0, marginTop: 2 }} /> {feat}
                  </li>
                ))}
              </ul>
              {plan.price === 0 ? (
                <Link
                  to="/join"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px 14px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(200,214,232,0.24)', color: '#f8fafc', fontFamily: 'monospace', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}
                >
                  Start Free <ArrowRight size={14} />
                </Link>
              ) : isPlanUnlocked(plan.code) ? (
                <Link
                  to="/pro"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px 14px', background: 'rgba(16,185,129,0.16)', border: '1px solid rgba(16,185,129,0.45)', color: '#6ee7b7', fontFamily: 'monospace', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}
                >
                  Open Tool <ArrowRight size={14} />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlan(plan)
                    setFeedback(null)
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px 14px', background: plan.badge ? '#e53935' : 'rgba(56,189,248,0.16)', border: `1px solid ${plan.badge ? '#ff6b6b' : 'rgba(56,189,248,0.45)'}`, color: '#f8fafc', fontFamily: 'monospace', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  <LockKeyhole size={13} /> Unlock via UPI →
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Manual UPI Unlock Modal */}
      {selectedPlan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manual UPI Unlock"
          onClick={() => setSelectedPlan(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', zIndex: 90, display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ width: 'min(100%, 460px)', background: '#080d16', border: '1px solid rgba(56,189,248,0.4)', padding: 22, display: 'grid', gap: 14 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#7dd3fc', letterSpacing: 1 }}>MANUAL UPI UNLOCK</div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{selectedPlan.name} · ₹{selectedPlan.price}</div>
              </div>
              <button type="button" onClick={() => setSelectedPlan(null)} aria-label="Close modal" style={{ background: 'transparent', border: '1px solid rgba(200,214,232,0.2)', color: '#cbd5e1', padding: 6, cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: 12, background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.28)', fontFamily: 'monospace', fontSize: 12, display: 'grid', gap: 4 }}>
              <span style={{ color: '#94a8c4', fontSize: 10.5 }}>SEND ₹{selectedPlan.price} TO UPI ID:</span>
              <span style={{ color: '#f8fafc', fontWeight: 700 }}>{UPI_ID}</span>
            </div>

            <form onSubmit={e => void handleSubmit(e)} style={{ display: 'grid', gap: 10 }}>
              <input
                type="text"
                value={learnerId}
                onChange={e => setLearnerId(e.target.value.toUpperCase())}
                placeholder="Your Learner ID (e.g. SLC-LRN-0001)"
                required
                style={{ padding: '10px 12px', background: '#05080d', border: '1px solid rgba(200,214,232,0.24)', color: '#f8fafc', fontFamily: 'monospace', fontSize: 13 }}
              />
              <input
                type="text"
                value={utr}
                onChange={e => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="12-digit UPI UTR / Reference Number"
                required
                style={{ padding: '10px 12px', background: '#05080d', border: '1px solid rgba(200,214,232,0.24)', color: '#f8fafc', fontFamily: 'monospace', fontSize: 13 }}
              />
              <button
                type="submit"
                disabled={busy}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '11px 16px', background: '#e53935', border: '1px solid #ff6b6b', color: '#fff', fontFamily: 'monospace', fontSize: 12, fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}
              >
                <ShieldCheck size={14} /> {busy ? 'Submitting…' : 'Submit UTR for Approval'}
              </button>
            </form>

            {feedback && (
              <div style={{ padding: '10px 12px', background: feedback.ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)', border: `1px solid ${feedback.ok ? 'rgba(74,222,128,0.4)' : 'rgba(248,113,113,0.4)'}`, color: feedback.ok ? '#86efac' : '#fca5a5', fontSize: 12.5 }}>
                {feedback.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

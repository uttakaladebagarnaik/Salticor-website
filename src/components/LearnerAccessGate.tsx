import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react'
import { getApiBase } from '../lib/api'
import { supabase } from '../supabase'

export const VERIFIED_LEARNER_STORAGE_KEY = 'salticor_verified_learner'

export type VerifiedLearnerSession = {
  learnerId: string
  name: string
  department?: string
  level?: string
  verifiedAt: string
}

const LEARNER_ID_REGEX = /^SLC-LRN-\d{4,}$/

export function readVerifiedLearner(): VerifiedLearnerSession | null {
  try {
    const raw = localStorage.getItem(VERIFIED_LEARNER_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<VerifiedLearnerSession>
    if (
      typeof parsed.learnerId === 'string' &&
      LEARNER_ID_REGEX.test(parsed.learnerId) &&
      typeof parsed.name === 'string' &&
      parsed.name.trim()
    ) {
      return {
        learnerId: parsed.learnerId,
        name: parsed.name.trim(),
        department: typeof parsed.department === 'string' ? parsed.department : undefined,
        level: typeof parsed.level === 'string' ? parsed.level : undefined,
        verifiedAt: typeof parsed.verifiedAt === 'string' ? parsed.verifiedAt : new Date().toISOString(),
      }
    }
    return null
  } catch {
    return null
  }
}

export function clearVerifiedLearner() {
  try {
    localStorage.removeItem(VERIFIED_LEARNER_STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

function saveVerifiedLearner(session: VerifiedLearnerSession) {
  try {
    localStorage.setItem(VERIFIED_LEARNER_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Ignore storage errors
  }
}

async function lookupLearnerId(learnerId: string): Promise<VerifiedLearnerSession | null> {
  // Primary: dedicated zero-PII rate-limited Worker endpoint (scales beyond top 100)
  try {
    const apiBase = getApiBase().replace(/\/+$/, '')
    const res = await fetch(`${apiBase}/api/public/check-learner-id?learner_id=${encodeURIComponent(learnerId)}`)
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        learner_id?: string
        full_name?: string
        department?: string
        level?: string
      }
      if (data.ok && data.learner_id && data.full_name) {
        return {
          learnerId: data.learner_id,
          name: data.full_name,
          department: data.department,
          level: data.level,
          verifiedAt: new Date().toISOString(),
        }
      }
      return null
    }
    if (res.status === 404) return null
  } catch {
    // Fall through to zero-PII public RPC backup
  }

  // Backup: existing zero-PII public leaderboard RPC (no PII returned)
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('get_learner_leaderboard', {
        p_limit: 100,
        p_department: null,
      })
      if (!error && Array.isArray(data)) {
        const hit = data.find(
          (row: { learner_id?: string; full_name?: string; department?: string; level?: string }) =>
            String(row.learner_id ?? '').toUpperCase() === learnerId,
        )
        if (hit && hit.learner_id && hit.full_name) {
          return {
            learnerId: String(hit.learner_id).toUpperCase(),
            name: String(hit.full_name),
            department: typeof hit.department === 'string' ? hit.department : undefined,
            level: typeof hit.level === 'string' ? hit.level : undefined,
            verifiedAt: new Date().toISOString(),
          }
        }
      }
    } catch {
      // Handled below
    }
  }

  return null
}

export function LearnerAccessGate({
  session,
  onVerified,
  children,
}: {
  session: VerifiedLearnerSession | null
  onVerified: (next: VerifiedLearnerSession) => void
  children: ReactNode
}) {
  const [input, setInput] = useState('')
  const [checking, setChecking] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  if (session) {
    return <>{children}</>
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const normalized = input.trim().toUpperCase()
    setErrorMsg('')

    if (!LEARNER_ID_REGEX.test(normalized)) {
      setErrorMsg('Enter a valid ID format like SLC-LRN-0001.')
      return
    }

    setChecking(true)
    try {
      const found = await lookupLearnerId(normalized)
      if (!found) {
        setErrorMsg('Learner ID not found. Pass the joining exam to earn your SLC-LRN-XXXX ID.')
        return
      }
      saveVerifiedLearner(found)
      onVerified(found)
    } finally {
      setChecking(false)
    }
  }

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 130px)',
        display: 'grid',
        placeItems: 'center',
        padding: '24px 8px',
      }}
    >
      <div
        style={{
          width: 'min(100%, 540px)',
          padding: 'clamp(24px, 5vw, 38px)',
          background: 'rgba(8,14,24,0.86)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid rgba(56,189,248,0.34)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)',
          display: 'grid',
          gap: 18,
          textAlign: 'center',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/" style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4', textDecoration: 'none' }}>
            ← Back to Home
          </Link>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '5px 12px',
              background: 'rgba(229,57,53,0.16)',
              border: '1px solid rgba(255,107,107,0.45)',
              color: '#fecaca',
              fontFamily: 'monospace',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 1.4,
            }}
          >
            <LockKeyhole size={13} /> LEARNER-ONLY WORKSPACE
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.6rem, 4.5vw, 2.25rem)', letterSpacing: -0.5, lineHeight: 1.12 }}>
            Unlock Your <span style={{ color: '#38bdf8' }}>SALTICOR Workspace</span>
          </h1>
          <p style={{ margin: 0, color: '#9fb3ce', fontSize: 13.5, lineHeight: 1.6 }}>
            8,688+ DSA &amp; Topic Questions · 18 CTF Labs · Studio IDE · Career Hub &amp; Voice HR Interview
          </p>
        </div>

        <form onSubmit={e => void handleSubmit(e)} style={{ display: 'grid', gap: 10, textAlign: 'left' }}>
          <label
            htmlFor="learner-gate-id"
            style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', letterSpacing: 1 }}
          >
            EXISTING VERIFIED LEARNER ID
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ position: 'relative', flex: '1 1 210px' }}>
              <KeyRound size={15} color="#7f93af" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
              <input
                id="learner-gate-id"
                type="text"
                autoComplete="off"
                value={input}
                onChange={e => setInput(e.target.value.toUpperCase())}
                placeholder="SLC-LRN-0001"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '11px 12px 11px 35px',
                  background: '#05080d',
                  border: '1px solid rgba(56,189,248,0.34)',
                  color: '#f8fafc',
                  fontFamily: 'monospace',
                  fontSize: 14,
                  letterSpacing: 0.8,
                }}
              />
            </div>
            <button
              type="submit"
              disabled={checking || !input.trim()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                padding: '11px 18px',
                background: 'linear-gradient(135deg, #0284c7, #2563eb)',
                border: '1px solid rgba(125,211,252,0.55)',
                color: '#f8fafc',
                fontFamily: 'monospace',
                fontSize: 12,
                fontWeight: 700,
                cursor: checking || !input.trim() ? 'not-allowed' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <ShieldCheck size={14} /> {checking ? 'Verifying…' : 'Unlock Arena →'}
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                background: 'rgba(239,68,68,0.12)',
                border: '1px solid rgba(248,113,113,0.42)',
                color: '#fca5a5',
                fontSize: 12.5,
                lineHeight: 1.45,
              }}
            >
              {errorMsg}
            </div>
          )}
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#64748b', fontFamily: 'monospace', fontSize: 11 }}>
          <span style={{ flex: 1, height: 1, background: 'rgba(200,214,232,0.12)' }} />
          NEW TO SALTICOR?
          <span style={{ flex: 1, height: 1, background: 'rgba(200,214,232,0.12)' }} />
        </div>

        <Link
          to="/join"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '12px 20px',
            background: '#e53935',
            border: '1px solid #ff6b6b',
            color: '#fff',
            fontFamily: 'monospace',
            fontSize: 12.5,
            fontWeight: 700,
            textDecoration: 'none',
            letterSpacing: 0.6,
          }}
        >
          JOIN SALTICOR <ArrowRight size={15} />
        </Link>

        <div style={{ fontSize: 11.5, color: '#7f93af' }}>
          Zero personal contact details are queried or stored on this screen.
        </div>
      </div>
    </div>
  )
}

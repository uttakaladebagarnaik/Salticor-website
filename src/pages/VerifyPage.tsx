import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowRight, ArrowUpRight, Check, LockKeyhole, ShieldAlert, ShieldCheck, Users, X } from 'lucide-react'
import { SpiderMark } from '../brand'
import { configured, supabase } from '../supabase'

type PublicVerificationProfile = {
  member_id: string
  full_name: string
  designation: string
  department?: string | null
  avatar_url?: string | null
  issued_at?: string | null
}

type VerifyState =
  | { phase: 'idle' }
  | { phase: 'scanning' }
  | { phase: 'result'; status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED' | 'PENDING_APPROVAL' | 'INVALID'; profile: PublicVerificationProfile | null }

export function VerifyPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const reduced = useReducedMotion()
  const [state, setState] = useState<VerifyState>(token ? { phase: 'scanning' } : { phase: 'idle' })

  useEffect(() => {
    if (!token) {
      setState({ phase: 'idle' })
      return
    }
    let active = true
    setState({ phase: 'scanning' })

    const minDelay = new Promise(resolve => window.setTimeout(resolve, reduced ? 0 : 1250))

    const runLookup = async (): Promise<VerifyState> => {
      const apiBase = import.meta.env.VITE_API_URL as string | undefined
      if (apiBase) {
        try {
          const res = await fetch(`${apiBase.replace(/\/$/, '')}/api/verify/${encodeURIComponent(token)}`)
          if (res.ok) {
            const payload = (await res.json()) as {
              status?: string
              profile?: PublicVerificationProfile
            }
            const normalized = (['ACTIVE', 'SUSPENDED', 'REVOKED', 'PENDING_APPROVAL'].includes(String(payload.status))
              ? payload.status
              : 'INVALID') as 'ACTIVE' | 'SUSPENDED' | 'REVOKED' | 'PENDING_APPROVAL' | 'INVALID'
            return { phase: 'result', status: normalized, profile: payload.profile ?? null }
          }
          return { phase: 'result', status: 'INVALID', profile: null }
        } catch {
          return { phase: 'result', status: 'INVALID', profile: null }
        }
      }

      if (supabase) {
        const { data } = await supabase.rpc('verify_member', { p_token: token })
        const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null
        if (!row) return { phase: 'result', status: 'INVALID', profile: null }
        const rawStatus = String(row.status ?? '').toUpperCase()
        const status =
          rawStatus === 'ACTIVE'
            ? 'ACTIVE'
            : rawStatus === 'SUSPENDED'
              ? 'SUSPENDED'
              : rawStatus === 'REVOKED'
                ? 'REVOKED'
                : 'PENDING_APPROVAL'
        return {
          phase: 'result',
          status,
          profile: {
            member_id: String(row.member_id),
            full_name: String(row.full_name),
            designation: String(row.designation),
            department: typeof row.department === 'string' ? row.department : null,
            avatar_url: typeof row.avatar_url === 'string' ? row.avatar_url : null,
            issued_at: typeof row.joined_at === 'string' ? row.joined_at : null,
          },
        }
      }

      return { phase: 'result', status: 'INVALID', profile: null }
    }

    Promise.all([runLookup(), minDelay]).then(([res]) => {
      if (active) setState(res)
    })

    return () => {
      active = false
    }
  }, [token, reduced])

  const statusMeta = {
    ACTIVE: { label: 'VERIFIED ACTIVE', tone: 'valid', icon: ShieldCheck, desc: 'This credential belongs to an active SALTICOR member.' },
    SUSPENDED: { label: 'MEMBERSHIP SUSPENDED', tone: 'warn', icon: AlertTriangle, desc: 'This credential is currently suspended and not valid for active access.' },
    REVOKED: { label: 'MEMBERSHIP REVOKED', tone: 'invalid', icon: ShieldAlert, desc: 'This credential has been permanently revoked by SALTICOR leadership.' },
    PENDING_APPROVAL: { label: 'PENDING APPROVAL', tone: 'warn', icon: LockKeyhole, desc: 'This membership has not been activated yet.' },
    INVALID: { label: 'INVALID VERIFICATION', tone: 'invalid', icon: X, desc: 'This token could not be matched to any valid SALTICOR record.' },
  } as const

  return (
    <div className="content-page wrap verify-page">
      <div className="verify-shell">
        <AnimatePresence mode="wait">
          {state.phase === 'idle' && (
            <motion.div key="idle" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="verify-heading">
                <div className="verify-logo">
                  <SpiderMark small />
                </div>
                <div className="eyebrow" style={{ justifyContent: 'center', marginTop: 18 }}>
                  <span className="eyebrow-dot" />
                  SALTICOR · IDENTITY VERIFICATION
                </div>
                <h1>Verify a member.</h1>
                <p>Scan a member’s official QR code or enter the opaque verification token printed on their SALTICOR ID.</p>
              </div>
              <form
                className="verify-form"
                onSubmit={e => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  const value = String(data.get('token') || '').trim()
                  if (value) navigate(`/verify/${encodeURIComponent(value)}`)
                }}
              >
                <label className="form-field">
                  <span>Verification token</span>
                  <input name="token" required placeholder="Enter secure QR token" autoComplete="off" />
                </label>
                <button className="button button-red">
                  Verify <ArrowRight size={15} />
                </button>
              </form>
              {!configured && (
                <div className="verification-note">
                  <LockKeyhole size={14} /> Configure Supabase or the Cloudflare Worker API (`VITE_API_URL`) to verify live credentials.
                </div>
              )}
            </motion.div>
          )}

          {state.phase === 'scanning' && (
            <motion.div
              key="scanning"
              className="verify-scanner-stage"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="status"
              aria-live="polite"
            >
              <div className="scanner-reticle">
                <span className="scanner-ring ring-red" />
                <span className="scanner-ring ring-blue" />
                <span className="scanner-beam" />
                <div className="scanner-emblem">
                  <SpiderMark />
                </div>
              </div>
              <div className="scanner-status-text">AUTHENTICATING CREDENTIAL</div>
              <div className="scanner-sub-text">VALIDATING TOKEN AGAINST SALTICOR REGISTRY…</div>
            </motion.div>
          )}

          {state.phase === 'result' && (() => {
            const meta = statusMeta[state.status]
            const Icon = meta.icon
            return (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="verify-heading">
                  <div className="verify-logo">
                    <SpiderMark small />
                  </div>
                  <div className="eyebrow" style={{ justifyContent: 'center', marginTop: 18 }}>
                    <span className="eyebrow-dot" />
                    VERIFICATION RESULT
                  </div>
                  <h1>{meta.label}</h1>
                  <p>{meta.desc}</p>
                </div>

                <div className={`verification-card verification-${meta.tone}`}>
                  <div className="verification-status">
                    <span>
                      {state.status === 'ACTIVE' ? <Check size={18} /> : <Icon size={18} />}
                    </span>
                    <div>
                      <b>{meta.label}</b>
                      <small>Limited public profile · Private data never exposed</small>
                    </div>
                  </div>

                  {state.profile ? (
                    <>
                      <div className="verification-person">
                        <div className="profile-avatar" style={{ width: 64, height: 64 }}>
                          {state.profile.avatar_url ? <img src={state.profile.avatar_url} alt={state.profile.full_name} /> : <Users size={22} />}
                        </div>
                        <div>
                          <b style={{ display: 'block', fontSize: 18 }}>{state.profile.full_name}</b>
                          <span style={{ fontSize: 13, color: '#9aa6b5' }}>{state.profile.designation}</span>
                        </div>
                      </div>
                      <div className="verification-facts">
                        <p>
                          <span>Member ID</span>
                          <b>{state.profile.member_id}</b>
                        </p>
                        {state.profile.department && (
                          <p>
                            <span>Department</span>
                            <b>{state.profile.department}</b>
                          </p>
                        )}
                        <p>
                          <span>Issued</span>
                          <b>{state.profile.issued_at || '—'}</b>
                        </p>
                        <p>
                          <span>Status</span>
                          <b>{state.status}</b>
                        </p>
                      </div>
                    </>
                  ) : (
                    <p style={{ fontSize: 13, color: '#a5b2c4', lineHeight: 1.7, margin: '16px 0 0' }}>
                      No matching active record exists for this token. Private member details are never exposed.
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
                  <Link to="/verify" className="text-link">
                    Scan another ID <ArrowRight size={14} />
                  </Link>
                  <Link to="/" className="text-link">
                    SALTICOR Home <ArrowUpRight size={14} />
                  </Link>
                </div>
              </motion.div>
            )
          })()}
        </AnimatePresence>
      </div>
    </div>
  )
}

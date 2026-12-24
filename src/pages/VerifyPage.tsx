import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowRight, ArrowUpRight, Check, LockKeyhole, Search, ShieldAlert, ShieldCheck, Users, X } from 'lucide-react'
import { SpiderMark } from '../brand'
import { supabase } from '../supabase'

type PublicVerificationProfile = {
  member_id: string
  full_name: string
  designation: string
  department?: string | null
  institution?: string | null
  avatar_url?: string | null
  issued_at?: string | null
}

type VerifyStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'REVOKED' | 'NOT_FOUND'

type VerifyState =
  | { phase: 'idle' }
  | { phase: 'scanning' }
  | { phase: 'result'; status: VerifyStatus; profile: PublicVerificationProfile | null; verifiedAt?: string; error?: string }

export function VerifyPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const reduced = useReducedMotion()
  const [inputValue, setInputValue] = useState('')
  const [state, setState] = useState<VerifyState>(token ? { phase: 'scanning' } : { phase: 'idle' })

  useEffect(() => {
    if (!token) {
      setState({ phase: 'idle' })
      return
    }
    let active = true
    setState({ phase: 'scanning' })

    const minDelay = new Promise(resolve => window.setTimeout(resolve, reduced ? 0 : 1000))
    const trimmed = token.trim()
    const isMemberId = /^SLC-[A-Z0-9-]+$/i.test(trimmed)

    const runLookup = async (): Promise<VerifyState> => {
      const apiBase = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''

      // Primary path: Cloudflare Worker backend API (supports both Manual Member ID & QR Token)
      if (apiBase) {
        try {
          const endpoint = isMemberId
            ? `${apiBase}/api/verify-id/${encodeURIComponent(trimmed.toUpperCase())}`
            : `${apiBase}/api/verify/${encodeURIComponent(trimmed)}`
          const res = await fetch(endpoint)
          const payload = (await res.json().catch(() => ({}))) as {
            status?: string
            verified_at?: string
            error?: string
            profile?: PublicVerificationProfile | null
          }
          if (!res.ok) {
            return {
              phase: 'result',
              status: 'NOT_FOUND',
              profile: null,
              verifiedAt: payload.verified_at ?? new Date().toISOString(),
              error: res.status >= 500 || res.status === 429 ? payload.error : undefined,
            }
          }
          const raw = String(payload.status ?? '').toUpperCase()
          const status: VerifyStatus =
            raw === 'ACTIVE'
              ? 'ACTIVE'
              : raw === 'SUSPENDED'
                ? 'SUSPENDED'
                : raw === 'REVOKED'
                  ? 'REVOKED'
                  : raw === 'PENDING' || raw === 'PENDING_APPROVAL'
                    ? 'PENDING'
                    : 'NOT_FOUND'
          return { phase: 'result', status, profile: payload.profile ?? null, verifiedAt: payload.verified_at ?? new Date().toISOString() }
        } catch {
          return {
            phase: 'result',
            status: 'NOT_FOUND',
            profile: null,
            error: 'Network error while contacting the verification service.',
          }
        }
      }

      // Direct Supabase fallback for QR token verification only
      if (supabase && !isMemberId) {
        const { data } = await supabase.rpc('verify_member', { p_token: trimmed })
        const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null
        if (!row) return { phase: 'result', status: 'NOT_FOUND', profile: null }
        const rawStatus = String(row.status ?? '').toUpperCase()
        const status: VerifyStatus =
          rawStatus === 'ACTIVE'
            ? 'ACTIVE'
            : rawStatus === 'SUSPENDED'
              ? 'SUSPENDED'
              : rawStatus === 'REVOKED'
                ? 'REVOKED'
                : 'PENDING'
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

      return { phase: 'result', status: 'NOT_FOUND', profile: null, error: 'Verification API (VITE_API_URL) is not configured.' }
    }

    Promise.all([runLookup(), minDelay]).then(([res]) => {
      if (active) setState(res)
    })

    return () => {
      active = false
    }
  }, [token, reduced])

  const statusMeta = {
    ACTIVE: { label: 'ACTIVE', tone: 'valid', icon: ShieldCheck, desc: 'Verified genuine SALTICOR member approved by the Founder.' },
    PENDING: { label: 'PENDING APPROVAL', tone: 'warn', icon: LockKeyhole, desc: 'This account exists but membership is awaiting Founder approval.' },
    SUSPENDED: { label: 'SUSPENDED', tone: 'warn', icon: AlertTriangle, desc: 'This membership is temporarily suspended and is not active.' },
    REVOKED: { label: 'REVOKED', tone: 'invalid', icon: ShieldAlert, desc: 'This membership has been revoked by SALTICOR leadership.' },
    NOT_FOUND: { label: 'NOT FOUND', tone: 'invalid', icon: X, desc: 'No valid SALTICOR membership record matched this ID or QR token.' },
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
                  SALTICOR · REAL-TIME ID VERIFICATION
                </div>
                <h1>Verify a member.</h1>
                <p>Enter a permanent Member ID (e.g. SLC-MBR-0006) or scan a member’s official QR code to verify real-time status.</p>
              </div>
              <form
                className="verify-form"
                onSubmit={e => {
                  e.preventDefault()
                  const value = inputValue.trim()
                  if (value) navigate(`/verify/${encodeURIComponent(value)}`)
                }}
              >
                <label className="form-field">
                  <span>Member ID or QR token</span>
                  <input
                    value={inputValue}
                    onChange={e => setInputValue(e.target.value)}
                    required
                    placeholder="SLC-MBR-0006"
                    autoComplete="off"
                  />
                </label>
                <button type="submit" className="button button-red">
                  <Search size={15} /> Verify
                </button>
              </form>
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
              <div className="scanner-status-text">VERIFYING CREDENTIAL</div>
              <div className="scanner-sub-text">CHECKING LIVE SALTICOR REGISTRY…</div>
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
                  <p>{state.error ?? meta.desc}</p>
                </div>

                <div className={`verification-card verification-${meta.tone}`}>
                  <div className="verification-status">
                    <span>{state.status === 'ACTIVE' ? <Check size={18} /> : <Icon size={18} />}</span>
                    <div>
                      <b>{state.status === 'ACTIVE' ? 'VERIFIED · ACTIVE' : `NOT VERIFIED · ${meta.label}`}</b>
                      <small>SALTICOR — The Cyber Spider · Approved public info only</small>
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
                          <span>Organization</span>
                          <b>SALTICOR — The Cyber Spider</b>
                        </p>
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
                        {state.profile.institution && (
                          <p>
                            <span>Institution</span>
                            <b>{state.profile.institution}</b>
                          </p>
                        )}
                        <p>
                          <span>Status</span>
                          <b>{state.status}</b>
                        </p>
                        {state.verifiedAt && (
                          <p>
                            <span>Checked</span>
                            <b>{new Date(state.verifiedAt).toLocaleString()}</b>
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <p style={{ fontSize: 13, color: '#a5b2c4', lineHeight: 1.7, margin: '16px 0 0' }}>
                      No matching active record exists. Private member details are never exposed.
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
                  <Link to="/verify" className="text-link">
                    Check another ID <ArrowRight size={14} />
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

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  LockKeyhole,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { SpiderMark } from '../brand'
import { supabase } from '../supabase'
import { getApiBase } from '../lib/api'
import {
  playVerificationOutcome,
  startAwakeningScore,
  stopAwakeningScore,
} from '../lib/verifyAudio'
import { SpiderAwakening } from '../components/SpiderAwakening'

type PublicVerificationProfile = {
  member_id: string
  full_name: string
  designation: string
  department?: string | null
  avatar_url?: string | null
  issued_at?: string | null
}

type VerifyStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'REVOKED' | 'NOT_FOUND'

type ResultState = {
  phase: 'result'
  status: VerifyStatus
  profile: PublicVerificationProfile | null
  verifiedAt?: string
  error?: string
}

type VerifyState =
  | { phase: 'idle' }
  | { phase: 'awakening' }
  | ResultState

export function VerifyPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [inputValue, setInputValue] = useState('')
  const [needsSoundTap, setNeedsSoundTap] = useState(false)
  const [awaitingApi, setAwaitingApi] = useState(false)
  const [runKey, setRunKey] = useState(0)
  const runIdRef = useRef(0)
  const startedAtRef = useRef(0)
  const pendingResultRef = useRef<ResultState | null>(null)
  const seqDoneRef = useRef(false)
  const audioUnlockedRef = useRef(false)
  const [state, setState] = useState<VerifyState>(token ? { phase: 'awakening' } : { phase: 'idle' })

  const performVerificationLookup = useCallback(async (rawToken: string): Promise<ResultState> => {
    const trimmed = rawToken.trim()
    const isMemberId = /^SLC-[A-Z0-9-]+$/i.test(trimmed)
    const apiBase = getApiBase()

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
        return {
          phase: 'result',
          status,
          profile: payload.profile
            ? {
                member_id: payload.profile.member_id,
                full_name: payload.profile.full_name,
                designation: payload.profile.designation,
                department: payload.profile.department ?? null,
                avatar_url: payload.profile.avatar_url ?? null,
                issued_at: payload.profile.issued_at ?? null,
              }
            : null,
          verifiedAt: payload.verified_at ?? new Date().toISOString(),
        }
      } catch {
        return {
          phase: 'result',
          status: 'NOT_FOUND',
          profile: null,
          error: 'Network error while contacting the verification service. Please retry.',
        }
      }
    }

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

    return {
      phase: 'result',
      status: 'NOT_FOUND',
      profile: null,
      error: 'Verification API (VITE_API_URL) is not configured.',
    }
  }, [])

  const revealIfReady = useCallback((myRun: number) => {
    if (runIdRef.current !== myRun) return
    if (seqDoneRef.current && pendingResultRef.current) {
      const res = pendingResultRef.current
      stopAwakeningScore()
      setNeedsSoundTap(false)
      setAwaitingApi(false)
      setState(res)
      if (audioUnlockedRef.current) {
        playVerificationOutcome(res.status === 'ACTIVE')
      }
    }
  }, [])

  const launchAwakening = useCallback(
    (targetToken: string) => {
      const myRun = ++runIdRef.current
      startedAtRef.current = Date.now()
      stopAwakeningScore()
      pendingResultRef.current = null
      seqDoneRef.current = false
      setAwaitingApi(false)
      setRunKey(k => k + 1)
      setState({ phase: 'awakening' })

      // Attempt direct custom sound playback; if blocked, show subtle tap pill
      void startAwakeningScore(0).then(started => {
        if (runIdRef.current !== myRun) return
        audioUnlockedRef.current = started
        setNeedsSoundTap(!started)
      })

      // Fire real backend verification immediately in parallel
      void performVerificationLookup(targetToken).then(res => {
        if (runIdRef.current !== myRun) return
        pendingResultRef.current = res
        revealIfReady(myRun)
      })
    },
    [performVerificationLookup, revealIfReady],
  )

  useEffect(() => {
    if (!token) {
      runIdRef.current += 1
      stopAwakeningScore()
      setState({ phase: 'idle' })
      return
    }
    launchAwakening(token)
    return () => {
      runIdRef.current += 1
      stopAwakeningScore()
    }
  }, [token, launchAwakening])

  const handleSequenceComplete = useCallback(() => {
    const myRun = runIdRef.current
    seqDoneRef.current = true
    if (!pendingResultRef.current) {
      setAwaitingApi(true)
    } else {
      revealIfReady(myRun)
    }
  }, [revealIfReady])

  const handleActivateSound = useCallback(() => {
    const myRun = runIdRef.current
    const elapsedMs = Math.max(0, Date.now() - startedAtRef.current)
    void startAwakeningScore(elapsedMs).then(started => {
      if (runIdRef.current !== myRun) return
      audioUnlockedRef.current = started
      setNeedsSoundTap(!started)
    })
  }, [])

  // One-shot global gesture listener: the VERY FIRST tap/click/key anywhere
  // during the first scan unlocks AudioContext immediately at the current cue.
  useEffect(() => {
    if (state.phase !== 'awakening' || !needsSoundTap) return
    const unlock = () => handleActivateSound()
    window.addEventListener('pointerdown', unlock, { once: true, passive: true })
    window.addEventListener('touchstart', unlock, { once: true, passive: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('touchstart', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [state.phase, needsSoundTap, handleActivateSound])

  const statusMeta = {
    ACTIVE: {
      headline: 'VERIFICATION SUCCESSFUL',
      subhead: 'AUTHENTIC SALTICOR MEMBER',
      badge: 'STATUS: ACTIVE',
      tone: 'valid',
      icon: ShieldCheck,
      desc: 'Confirmed live against the official SALTICOR registry.',
    },
    PENDING: {
      headline: 'PENDING APPROVAL',
      subhead: 'NOT YET ACTIVE',
      badge: 'STATUS: PENDING',
      tone: 'warn',
      icon: LockKeyhole,
      desc: 'This account exists but membership is awaiting Founder approval.',
    },
    SUSPENDED: {
      headline: 'MEMBERSHIP SUSPENDED',
      subhead: 'NOT CURRENTLY ACTIVE',
      badge: 'STATUS: SUSPENDED',
      tone: 'warn',
      icon: AlertTriangle,
      desc: 'This membership is temporarily suspended and is not active.',
    },
    REVOKED: {
      headline: 'MEMBERSHIP REVOKED',
      subhead: 'CREDENTIAL INVALIDATED',
      badge: 'STATUS: REVOKED',
      tone: 'invalid',
      icon: ShieldAlert,
      desc: 'This membership has been revoked by SALTICOR leadership.',
    },
    NOT_FOUND: {
      headline: 'VERIFICATION FAILED',
      subhead: 'CREDENTIAL NOT FOUND',
      badge: 'STATUS: NOT FOUND',
      tone: 'invalid',
      icon: X,
      desc: 'No valid SALTICOR membership record matched this ID or QR token.',
    },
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
                  SALTICOR — THE CYBER SPIDER · IDENTITY VERIFICATION
                </div>
                <h1>Verify a member.</h1>
                <p>Enter a permanent Member ID (e.g. SLC-MBR-Q8P4) or scan an official ID card QR code.</p>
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
                    placeholder="SLC-MBR-Q8P4"
                    autoComplete="off"
                  />
                </label>
                <button type="submit" className="button button-red">
                  <Search size={15} /> Verify Credential
                </button>
              </form>
            </motion.div>
          )}

          {state.phase === 'awakening' && (
            <SpiderAwakening
              key={`awakening-${runKey}`}
              awaitingApi={awaitingApi}
              needsSoundTap={needsSoundTap}
              onActivateSound={handleActivateSound}
              onSequenceComplete={handleSequenceComplete}
            />
          )}

          {state.phase === 'result' && (() => {
            const meta = statusMeta[state.status]
            const Icon = meta.icon
            const memberSince = state.profile?.issued_at ? String(state.profile.issued_at).slice(0, 4) : null
            return (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="verify-heading">
                  <div className="verify-logo">
                    <SpiderMark small />
                  </div>
                  <div className="eyebrow" style={{ justifyContent: 'center', marginTop: 18 }}>
                    <span className="eyebrow-dot" />
                    {meta.subhead}
                  </div>
                  <h1>{meta.headline}</h1>
                  <p>{state.error ?? meta.desc}</p>
                </div>

                <div className={`verification-card verification-${meta.tone}`}>
                  <div className="verification-status">
                    <span>{state.status === 'ACTIVE' ? <Check size={18} /> : <Icon size={18} />}</span>
                    <div>
                      <b>{meta.badge}</b>
                      <small>SALTICOR — The Cyber Spider · Approved public fields only</small>
                    </div>
                  </div>

                  {state.profile ? (
                    <>
                      <div className="verification-person" style={{ flexDirection: 'column', textAlign: 'center', gap: 12, paddingTop: 10 }}>
                        <div
                          className="profile-avatar"
                          style={{
                            width: 118,
                            height: 118,
                            border: `2px solid ${state.status === 'ACTIVE' ? '#3cd89f' : '#ff4d61'}`,
                            boxShadow:
                              state.status === 'ACTIVE'
                                ? '0 0 28px rgba(60,216,159,0.36)'
                                : '0 0 22px rgba(255,31,56,0.28)',
                          }}
                        >
                          {state.profile.avatar_url ? (
                            <img src={state.profile.avatar_url} alt={state.profile.full_name} />
                          ) : (
                            <Users size={34} />
                          )}
                        </div>
                        <div>
                          <b style={{ display: 'block', fontSize: 22, color: '#fff' }}>{state.profile.full_name}</b>
                          <span style={{ fontSize: 13.5, color: '#ff5266', fontWeight: 600 }}>
                            {state.profile.designation}
                          </span>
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
                        <p>
                          <span>Status</span>
                          <b>{state.status}</b>
                        </p>
                        {memberSince && (
                          <p>
                            <span>Member Since</span>
                            <b>{memberSince}</b>
                          </p>
                        )}
                        {state.profile.department && (
                          <p>
                            <span>Department</span>
                            <b>{state.profile.department}</b>
                          </p>
                        )}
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

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 18, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => token && launchAwakening(token)}
                    className="button button-small button-outline"
                  >
                    <RotateCcw size={13} /> Replay / Retry
                  </button>
                  <div style={{ display: 'flex', gap: 14 }}>
                    <Link to="/verify" className="text-link">
                      Verify another ID <ArrowRight size={14} />
                    </Link>
                    <Link to="/" className="text-link">
                      SALTICOR Home <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </div>
              </motion.div>
            )
          })()}
        </AnimatePresence>
      </div>
    </div>
  )
}

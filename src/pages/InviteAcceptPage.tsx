import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, LockKeyhole, ShieldCheck } from 'lucide-react'
import { supabase } from '../supabase'

export function InviteAcceptPage() {
  const [params] = useSearchParams()
  const provider = params.get('provider') === 'resend' ? 'resend' : 'supabase'
  const [step, setStep] = useState<'otp' | 'password' | 'done'>('otp')
  const [token, setToken] = useState(params.get('token') ?? '')
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [memberId, setMemberId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const apiBase = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''

  // If the invited member clicked the Supabase Auth invite link directly,
  // detect the verified session (initial load or hash/PKCE callback) and advance
  // straight to password setup while keeping token/email query params intact.
  useEffect(() => {
    if (provider !== 'supabase' || !supabase) return
    const paramEmail = params.get('email') ?? ''

    const applySession = (sessUser: { email?: string; email_confirmed_at?: string | null; user_metadata?: Record<string, unknown> } | null | undefined) => {
      if (!sessUser?.email || !sessUser.email_confirmed_at) return
      if (paramEmail && sessUser.email.toLowerCase() !== paramEmail.toLowerCase()) return
      setEmail(sessUser.email)
      const metaId = sessUser.user_metadata?.member_id
      if (typeof metaId === 'string') setMemberId(metaId)
      setStep('password')
    }

    supabase.auth.getSession().then(({ data }) => {
      applySession(data.session?.user)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session?.user)
    })

    return () => listener.subscription.unsubscribe()
  }, [provider, params])

  async function verifyOtp(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (provider === 'supabase') {
        if (!supabase) {
          setError('Supabase Auth is not configured.')
          return
        }
        const { data, error: otpErr } = await supabase.auth.verifyOtp({
          email: email.trim().toLowerCase(),
          token: otp.trim(),
          type: 'invite',
        })
        if (otpErr || !data.session) {
          setError(otpErr?.message ?? 'Invalid or expired verification code.')
          return
        }
        const metaId = (data.user?.user_metadata as Record<string, unknown> | undefined)?.member_id
        if (typeof metaId === 'string') setMemberId(metaId)
        setStep('password')
        return
      }

      if (!apiBase) {
        setError('Backend API (VITE_API_URL) is not configured yet.')
        return
      }
      const res = await fetch(`${apiBase}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim(), email: email.trim().toLowerCase(), otp: otp.trim() }),
      })
      const data = (await res.json()) as { error?: string; member_id?: string }
      if (!res.ok) setError(data.error ?? 'OTP verification failed.')
      else {
        setMemberId(data.member_id ?? '')
        setStep('password')
      }
    } catch {
      setError('Could not reach the verification service.')
    } finally {
      setBusy(false)
    }
  }

  async function setPwd(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 10) {
      setError('Password must be at least 10 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    if (!apiBase) {
      setError('Backend API (VITE_API_URL) is not configured yet.')
      return
    }
    setBusy(true)
    try {
      if (provider === 'supabase') {
        if (!supabase) {
          setError('Supabase Auth is not configured.')
          return
        }
        const { error: pwdErr } = await supabase.auth.updateUser({ password })
        if (pwdErr) {
          setError(pwdErr.message)
          return
        }
        const { data: sess } = await supabase.auth.getSession()
        const jwt = sess.session?.access_token
        if (!jwt) {
          setError('Verified session missing. Re-open your invite link.')
          return
        }
        const res = await fetch(`${apiBase}/api/auth/complete-supabase-invite`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
          body: JSON.stringify({ token: token.trim() }),
        })
        const payload = (await res.json()) as { error?: string; member_id?: string }
        if (!res.ok) {
          setError(payload.error ?? 'Could not finalize invitation.')
          return
        }
        if (payload.member_id) setMemberId(payload.member_id)
        setStep('done')
        return
      }

      const res = await fetch(`${apiBase}/api/auth/set-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim(), email: email.trim().toLowerCase(), password }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) setError(data.error ?? 'Failed to set password.')
      else setStep('done')
    } catch {
      setError('Could not reach the authentication service.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="content-page wrap login-page">
      <div className="login-card" style={{ width: 'min(500px, 100%)' }}>
        <div className="login-icon">
          <ShieldCheck size={20} />
        </div>
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          FOUNDER INVITATION ONLY
        </div>
        <h1>
          Accept your
          <br />
          <span>invitation.</span>
        </h1>

        {step === 'otp' && (
          <form onSubmit={verifyOtp}>
            <p style={{ margin: '0 0 6px', fontSize: 13.5, color: '#8d99ad' }}>
              Public registration is disabled. Open your invite email link or enter the invitation token and verification code sent to your invited email.
            </p>
            <label className="form-field">
              <span>Invitation token</span>
              <input value={token} onChange={e => setToken(e.target.value)} required placeholder="Token from invite URL" />
            </label>
            <label className="form-field">
              <span>Invited email address</span>
              <input value={email} onChange={e => setEmail(e.target.value)} type="email" required placeholder="you@example.com" />
            </label>
            <label className="form-field">
              <span>Email verification code (OTP)</span>
              <input
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                required
                inputMode="numeric"
                placeholder="Enter code from email"
              />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button type="submit" className="button button-red submit-button" disabled={busy}>
              {busy ? 'Verifying…' : 'Verify Email OTP'} <ArrowRight size={15} />
            </button>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={setPwd}>
            <div className="success-inline" style={{ marginBottom: 8 }}>
              <Check size={15} /> Email verified!{memberId ? <> Reserved ID: <b>{memberId}</b></> : null}
            </div>
            <p style={{ margin: '0 0 6px', fontSize: 13.5, color: '#8d99ad' }}>
              Create a strong password (10+ characters). Your account will enter <b>PENDING_APPROVAL</b> until the Founder activates it.
            </p>
            <label className="form-field">
              <span>New password</span>
              <input value={password} onChange={e => setPassword(e.target.value)} type="password" required minLength={10} />
            </label>
            <label className="form-field">
              <span>Confirm password</span>
              <input value={confirm} onChange={e => setConfirm(e.target.value)} type="password" required minLength={10} />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button type="submit" className="button button-red submit-button" disabled={busy}>
              {busy ? 'Creating Account…' : 'Set Password & Finish'} <ArrowRight size={15} />
            </button>
          </form>
        )}

        {step === 'done' && (
          <div>
            <div className="success-panel" style={{ padding: 20 }}>
              <span>
                <Check size={20} />
              </span>
              <div>
                <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>Email verified &amp; password set.</h2>
                <p>
                  Your membership{memberId ? ` (${memberId})` : ''} is now <b>PENDING_APPROVAL</b>. Once the Founder activates it, you will gain full portal access.
                </p>
              </div>
            </div>
            <div style={{ marginTop: 18 }}>
              <Link to="/login" className="button button-blue">
                Go to Member Login <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        )}

        <div className="login-help">
          <LockKeyhole size={12} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Email verification and founder approval remain separate security gates.
        </div>
      </div>
    </div>
  )
}

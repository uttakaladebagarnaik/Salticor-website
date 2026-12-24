import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, LockKeyhole } from 'lucide-react'
import { supabase } from '../supabase'

export function ResetPasswordPage() {
  const [ready, setReady] = useState(false)
  const [hasSession, setHasSession] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setReady(true)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setHasSession(Boolean(data.session))
      setReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) {
        setHasSession(Boolean(session))
        setReady(true)
      }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  async function submit(e: FormEvent) {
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
    if (!supabase) return
    setBusy(true)
    const { error: err } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (err) setError(err.message)
    else setDone(true)
  }

  return (
    <div className="content-page wrap login-page">
      <div className="login-card">
        <div className="login-icon">
          <LockKeyhole size={20} />
        </div>
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          ACCOUNT RECOVERY
        </div>
        <h1>
          Set a new
          <br />
          <span>password.</span>
        </h1>

        {!ready ? (
          <p>Validating your recovery session…</p>
        ) : done ? (
          <div>
            <div className="success-panel" style={{ padding: 20 }}>
              <span>
                <Check size={20} />
              </span>
              <div>
                <h2 style={{ fontSize: 19, margin: '0 0 6px' }}>Password updated.</h2>
                <p>You can now sign in with your permanent Member ID and new password.</p>
              </div>
            </div>
            <div style={{ marginTop: 18 }}>
              <Link to="/login" className="button button-red">
                Go to Login <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        ) : !hasSession ? (
          <div>
            <p>This password recovery link is invalid or has expired. Request a fresh link from the login page.</p>
            <Link to="/login" className="button button-blue">
              Back to Login <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label className="form-field">
              <span>New password (10+ characters)</span>
              <input type="password" required minLength={10} value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <label className="form-field">
              <span>Confirm new password</span>
              <input type="password" required minLength={10} value={confirm} onChange={e => setConfirm(e.target.value)} />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button type="submit" className="button button-red submit-button" disabled={busy}>
              {busy ? 'Updating…' : 'Update Password'} <ArrowRight size={15} />
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

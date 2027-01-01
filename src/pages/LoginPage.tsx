import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { useAuth } from '../auth'
import { siteUrl, supabase } from '../supabase'

import { getApiBase } from '../lib/api'

export function LoginPage({ initialMode = 'login' }: { initialMode?: 'login' | 'forgot' }) {
  const { user, role } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'forgot'>(initialMode)
  const [portalChoice, setPortalChoice] = useState<'learner' | 'member' | 'client' | 'admin'>('member')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const apiBase = getApiBase()
  const portalDestination =
    portalChoice === 'learner'
      ? '/dashboard'
      : portalChoice === 'client'
        ? '/client/dashboard'
        : portalChoice === 'admin'
          ? '/admin'
          : '/portal'

  const missingFrontendVars = [
    !import.meta.env.VITE_SUPABASE_URL ? 'VITE_SUPABASE_URL' : null,
    !import.meta.env.VITE_SUPABASE_ANON_KEY ? 'VITE_SUPABASE_ANON_KEY' : null,
    !apiBase ? 'VITE_API_URL' : null,
  ].filter(Boolean) as string[]

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setError('')
    setNotice('')
    const trimmed = identifier.trim()
    if (!trimmed || !password) {
      setError('Enter your Member ID (or email) and password.')
      return
    }
    if (!supabase) {
      setError(
        `Authentication is missing frontend build config: ${missingFrontendVars.join(', ')}. Set these in Cloudflare Build Variables (or .env.local) and rebuild.`,
      )
      return
    }

    setBusy(true)
    try {
      // Universal server-side Member ID login when Worker API is configured
      if (apiBase) {
        const res = await fetch(`${apiBase}/api/auth/member-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: trimmed, password }),
        })
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string
          access_token?: string
          refresh_token?: string
        }
        if (!res.ok || !payload.access_token || !payload.refresh_token) {
          setError(payload.error ?? 'Invalid Member ID or password.')
          return
        }
        const { error: sessErr } = await supabase.auth.setSession({
          access_token: payload.access_token,
          refresh_token: payload.refresh_token,
        })
        if (sessErr) {
          setError(sessErr.message)
          return
        }
        navigate(portalDestination)
        return
      }

      // Direct email fallback if VITE_API_URL is absent
      if (!trimmed.includes('@')) {
        setError('Member ID login requires the Worker API (VITE_API_URL). Use your email or configure VITE_API_URL.')
        return
      }
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: trimmed.toLowerCase(),
        password,
      })
      if (authError) setError(authError.message)
      else navigate(portalDestination)
    } catch {
      setError('Could not reach the authentication service. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleForgot(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setError('')
    setNotice('')
    const trimmed = identifier.trim()
    if (!trimmed) {
      setError('Enter your Member ID or registered email address.')
      return
    }

    setBusy(true)
    try {
      if (apiBase) {
        const res = await fetch(`${apiBase}/api/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: trimmed }),
        })
        const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string }
        if (!res.ok) setError(payload.error ?? 'Could not process recovery request.')
        else setNotice(payload.message ?? 'If an account matches, a password recovery link has been sent.')
        return
      }

      if (!supabase || !trimmed.includes('@')) {
        setError('Enter your registered email address or configure VITE_API_URL for Member ID recovery.')
        return
      }
      const redirectTo = `${(siteUrl || window.location.origin).replace(/\/+$/, '')}/reset-password`
      await supabase.auth.resetPasswordForEmail(trimmed.toLowerCase(), { redirectTo })
      setNotice('If an account matches that email, a password recovery link has been sent.')
    } catch {
      setError('Could not reach the recovery service. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (user) {
    return (
      <div className="content-page wrap">
        <div className="page-title">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            MEMBER ACCESS
          </div>
          <h1>
            You’re signed
            <br />
            <span>in already.</span>
          </h1>
          <p>Open your SALTICOR workspace to manage your identity or administration tasks.</p>
        </div>
        <Link className="button button-red" to={role === 'admin' ? '/admin' : '/portal'}>
          Open {role === 'admin' ? 'Admin Console' : 'Member Portal'} <ArrowRight size={15} />
        </Link>
      </div>
    )
  }

  return (
    <div className="content-page wrap login-page">
      <div className="login-card">
        <div className="login-icon">
          <LockKeyhole size={20} />
        </div>
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          {mode === 'login' ? 'UNIVERSAL MEMBER LOGIN' : 'PASSWORD RECOVERY'}
        </div>
        <h1>
          {mode === 'login' ? (
            <>
              Welcome
              <br />
              <span>back.</span>
            </>
          ) : (
            <>
              Reset your
              <br />
              <span>password.</span>
            </>
          )}
        </h1>
        <p>
          {mode === 'login'
            ? 'Sign in with your permanent SALTICOR Member ID (e.g. SLC-MBR-0006) or your registered email.'
            : 'Enter your Member ID or registered email. If matched, we’ll send a secure recovery link.'}
        </p>

        {mode === 'login' ? (
          <form onSubmit={handleLogin}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 14 }}>
              {(
                [
                  ['learner', 'Learner'],
                  ['member', 'Member'],
                  ['client', 'Client'],
                  ['admin', 'Admin'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPortalChoice(id)}
                  style={{
                    padding: '7px 6px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    borderRadius: 8,
                    cursor: 'pointer',
                    border: portalChoice === id ? '1px solid #00d5ff' : '1px solid #223047',
                    background: portalChoice === id ? 'rgba(0,213,255,0.14)' : '#070b14',
                    color: portalChoice === id ? '#7dd3fc' : '#94a3b8',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="form-field">
              <span>Member ID (or Email)</span>
              <input
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                type="text"
                required
                autoComplete="username"
                placeholder="SLC-MBR-0006"
              />
            </label>
            <label className="form-field">
              <span>Password</span>
              <div style={{ position: 'relative' }}>
                <input
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Your password"
                  style={{ paddingRight: 42 }}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 0,
                    color: '#8d99ad',
                    cursor: 'pointer',
                    padding: 4,
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button type="submit" className="button button-red submit-button" disabled={busy}>
              {busy ? 'Signing in…' : 'Login'} <ArrowRight size={15} />
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setMode('forgot')
                  setError('')
                  setNotice('')
                }}
              >
                Forgot Password?
              </button>
              <Link to="/invite" className="text-link" style={{ fontSize: 12 }}>
                Have an invite?
              </Link>
            </div>
          </form>
        ) : (
          <form onSubmit={handleForgot}>
            <label className="form-field">
              <span>Member ID (or Registered Email)</span>
              <input
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                type="text"
                required
                placeholder="SLC-MBR-0006"
              />
            </label>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            {notice && (
              <div className="success-inline" role="status">
                <Check size={15} /> {notice}
              </div>
            )}
            <button type="submit" className="button button-red submit-button" disabled={busy}>
              {busy ? 'Sending Link…' : 'Send Recovery Link'} <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="text-button"
              style={{ justifySelf: 'start', marginTop: 6 }}
              onClick={() => {
                setMode('login')
                setError('')
                setNotice('')
              }}
            >
              Back to Login
            </button>
          </form>
        )}

        <div className="login-help">
          No public self-registration. Accounts are created exclusively by the SALTICOR Founder &amp; Team Leader.
        </div>
      </div>
    </div>
  )
}

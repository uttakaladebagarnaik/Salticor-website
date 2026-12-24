import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  Award,
  Bell,
  Calendar,
  Check,
  Code2,
  CreditCard,
  FileCheck,
  LayoutDashboard,
  LogOut,
  Mail,
  QrCode,
  ScrollText,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import { foundingMembers } from '../data/members'
import { departmentsList } from '../data/site'
import { configured, siteUrl, supabase, type Member } from '../supabase'
import { IdCardStudio, type IdCardSubject } from '../components/IdCardStudio'

type AdminSection =
  | 'overview'
  | 'members'
  | 'register'
  | 'invitations'
  | 'id-studio'
  | 'qr'
  | 'profiles'
  | 'emails'
  | 'certificates'
  | 'events'
  | 'projects'
  | 'attendance'
  | 'notifications'
  | 'verification-logs'
  | 'audit-logs'
  | 'settings'

const adminNav: Array<{ id: AdminSection; label: string; icon: typeof Users }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'members', label: 'Member Management', icon: Users },
  { id: 'register', label: 'Register New Member', icon: UserPlus },
  { id: 'invitations', label: 'Member Invitations', icon: Mail },
  { id: 'id-studio', label: 'ID Card Studio', icon: CreditCard },
  { id: 'qr', label: 'QR Verification', icon: QrCode },
  { id: 'profiles', label: 'Profile Requests', icon: UserCheck },
  { id: 'emails', label: 'Email Center', icon: Mail },
  { id: 'certificates', label: 'Certificates', icon: Award },
  { id: 'events', label: 'Events', icon: Calendar },
  { id: 'projects', label: 'Projects', icon: Code2 },
  { id: 'attendance', label: 'Attendance', icon: FileCheck },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'verification-logs', label: 'Verification Logs', icon: Activity },
  { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText },
  { id: 'settings', label: 'System Settings', icon: Settings },
]

export function AdminConsole() {
  const navigate = useNavigate()
  const [section, setSection] = useState<AdminSection>('overview')
  const [members, setMembers] = useState<Member[]>([])
  const [invitations, setInvitations] = useState<Array<Record<string, unknown>>>([])
  const [changeRequests, setChangeRequests] = useState<Array<Record<string, unknown>>>([])
  const [emailLogs, setEmailLogs] = useState<Array<Record<string, unknown>>>([])
  const [verifyLogs, setVerifyLogs] = useState<Array<Record<string, unknown>>>([])
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([])
  const [selectedCardId, setSelectedCardId] = useState<string>(foundingMembers[0].id)
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const apiBase = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''

  const loadAll = async () => {
    if (!supabase) return
    const [m, inv, reqs, el, vl, al] = await Promise.all([
      supabase.from('members').select('*').order('created_at', { ascending: false }),
      supabase.from('member_invitations').select('*').order('created_at', { ascending: false }),
      supabase.from('profile_change_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('email_delivery_logs').select('*').order('created_at', { ascending: false }).limit(20),
      supabase.from('verification_logs').select('*').order('checked_at', { ascending: false }).limit(20),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(25),
    ])
    setMembers((m.data ?? []) as Member[])
    setInvitations((inv.data ?? []) as Array<Record<string, unknown>>)
    setChangeRequests((reqs.data ?? []) as Array<Record<string, unknown>>)
    setEmailLogs((el.data ?? []) as Array<Record<string, unknown>>)
    setVerifyLogs((vl.data ?? []) as Array<Record<string, unknown>>)
    setAuditLogs((al.data ?? []) as Array<Record<string, unknown>>)
  }

  useEffect(() => {
    void loadAll()
  }, [])

  const baseVerifyOrigin = (siteUrl || window.location.origin).replace(/\/+$/, '')

  const founderCardPool: IdCardSubject[] = [
    ...members.map(m => ({
      member_id: m.member_id,
      full_name: m.full_name,
      designation: m.designation,
      department: m.department,
      institution: m.institution,
      avatar_url: m.avatar_url,
      issue_date: m.joined_at,
      status: m.status.toUpperCase(),
      verify_url: `${baseVerifyOrigin}/verify/${encodeURIComponent(m.member_id)}`,
    })),
    ...foundingMembers
      .filter(f => !members.some(m => m.member_id === f.id))
      .map(f => ({
        member_id: f.id,
        full_name: f.name,
        designation: f.designation,
        department: f.interests[0] ?? 'Technology',
        institution: f.institution,
        avatar_url: f.photo,
        issue_date: new Date().toISOString().slice(0, 10),
        status: 'ACTIVE',
        verify_url: `${baseVerifyOrigin}/verify/${encodeURIComponent(f.id)}`,
      })),
  ]

  const currentCard = founderCardPool.find(c => c.member_id === selectedCardId) ?? founderCardPool[0]

  async function submitInvitation(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const f = new FormData(form)
    setMessage('')
    if (!apiBase || !supabase) {
      setMessage('Deploy the Cloudflare Worker API (VITE_API_URL) and configure Supabase to send live founder invitations.')
      return
    }
    setBusy(true)
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setMessage('Session expired. Please sign in again.')
        return
      }
      const res = await fetch(`${apiBase}/api/admin/invite-member`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({
          full_name: String(f.get('full_name')),
          email: String(f.get('email')),
          designation: String(f.get('designation')),
          department: String(f.get('department')),
          institution: String(f.get('institution') || '') || null,
          bio: String(f.get('bio') || ''),
          skills: String(f.get('skills') || '')
            .split(',')
            .map(s => s.trim())
            .filter(Boolean),
          prefix: f.get('prefix') === 'FND' ? 'FND' : 'MBR',
        }),
      })
      const payload = (await res.json()) as {
        ok?: boolean
        error?: string
        member_id?: string
        email_status?: string
        email_error?: string | null
      }
      if (!res.ok || payload.email_status === 'failed') {
        const detail = payload.email_error ?? payload.error ?? 'Invitation email delivery failed.'
        setMessage(
          payload.member_id
            ? `ID ${payload.member_id} reserved, but OTP email FAILED: ${detail}`
            : detail,
        )
      } else {
        setMessage(`Invited! Permanent ID ${payload.member_id} reserved and OTP email sent.`)
        form.reset()
        await loadAll()
      }
    } catch {
      setMessage('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function setMemberStatus(memberUuid: string, status: string) {
    if (!supabase) return
    const { error } = await supabase.rpc('admin_set_member_status', { p_member: memberUuid, p_status: status })
    setMessage(error?.message ?? `Membership status updated to ${status.toUpperCase()}.`)
    if (!error) await loadAll()
  }

  async function reviewChangeRequest(id: string, approve: boolean) {
    if (!supabase) return
    const { error } = await supabase.rpc('founder_review_change_request', { p_request_id: id, p_approve: approve })
    setMessage(error?.message ?? (approve ? 'Change request approved.' : 'Change request rejected.'))
    if (!error) await loadAll()
  }

  async function resendInvitation(invitationId: string, memberId: string) {
    if (!apiBase || !supabase) {
      setMessage('Configure VITE_API_URL and Supabase to resend invitations.')
      return
    }
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setMessage('Session expired. Please sign in again.')
        return
      }
      const res = await fetch(`${apiBase}/api/admin/resend-invitation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ invitation_id: invitationId, member_id: memberId }),
      })
      const payload = (await res.json()) as {
        ok?: boolean
        error?: string
        member_id?: string
        email_provider?: string
        email_http_status?: number
        email_status?: string
        email_error?: string | null
      }
      if (!res.ok || payload.email_status === 'failed') {
        setMessage(
          `Retry failed for ${memberId}${payload.email_http_status ? ` (HTTP ${payload.email_http_status})` : ''}: ${payload.email_error ?? payload.error ?? 'Unknown error'}`,
        )
      } else {
        setMessage(`Token rotated & invitation resent for ${memberId} via ${payload.email_provider ?? 'supabase'}.`)
        await loadAll()
      }
    } catch {
      setMessage('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function reconcileInvitation(memberId: string) {
    if (!apiBase || !supabase) {
      setMessage('Configure VITE_API_URL and Supabase to reconcile invitations.')
      return
    }
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setMessage('Session expired. Please sign in again.')
        return
      }
      const res = await fetch(`${apiBase}/api/admin/reconcile-invitation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ member_id: memberId }),
      })
      const payload = (await res.json()) as { error?: string; detail?: string; member_id?: string; status?: string }
      if (!res.ok) {
        setMessage(`Reconcile failed for ${memberId}: ${payload.detail ?? payload.error ?? 'Unknown error'}`)
      } else {
        setMessage(`Reconciled ${payload.member_id}! Pending member record linked (status: ${payload.status}). Activate when ready.`)
        await loadAll()
      }
    } catch {
      setMessage('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function handleAdminLogout() {
    if (supabase) await supabase.auth.signOut()
    navigate('/login')
  }

  function isProtectedFounder(m: Member): boolean {
    return (
      m.member_id.toUpperCase() === 'SLC-F001' ||
      (m.email ?? '').trim().toLowerCase() === 'uttakaladeba.codes@gmail.com'
    )
  }

  async function confirmDeleteMember() {
    if (!deleteTarget || !apiBase || !supabase || busy) return
    if (deleteConfirmText.trim().toUpperCase() !== deleteTarget.member_id.toUpperCase()) {
      setMessage(`Type exact Member ID (${deleteTarget.member_id}) to confirm permanent deletion.`)
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setMessage('Session expired. Please sign in again.')
        return
      }
      const res = await fetch(`${apiBase}/api/admin/delete-member`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({
          member_uuid: deleteTarget.id,
          member_id: deleteTarget.member_id,
          confirm_member_id: deleteConfirmText.trim().toUpperCase(),
        }),
      })
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        error?: string
        retired_member_id?: string
        auth_deleted?: boolean
        steps?: Record<string, string>
      }
      if (!res.ok) {
        setMessage(`Delete failed: ${payload.error ?? 'Unknown error'}`)
      } else {
        setMessage(
          `Permanently deleted ${payload.retired_member_id}. Auth user: ${payload.steps?.auth_user ?? (payload.auth_deleted ? 'deleted' : 'check manually')}. QR revoked & ID retired.`,
        )
        setDeleteTarget(null)
        setDeleteConfirmText('')
        await loadAll()
      }
    } catch {
      setMessage('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function rotateQr(memberUuid: string) {
    if (!apiBase || !supabase) {
      setMessage('Configure VITE_API_URL to rotate hashed QR tokens via the Cloudflare Worker.')
      return
    }
    const { data: sess } = await supabase.auth.getSession()
    const res = await fetch(`${apiBase}/api/admin/rotate-qr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.session?.access_token}` },
      body: JSON.stringify({ member_uuid: memberUuid }),
    })
    const payload = (await res.json()) as { error?: string; verify_url?: string }
    if (!res.ok) setMessage(payload.error ?? 'Rotation failed.')
    else setMessage(`New QR token issued: ${payload.verify_url}`)
  }

  return (
    <div className="content-page wrap">
      <div className="page-title">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          FOUNDER-ONLY ADMINISTRATION · /ADMIN
        </div>
        <h1>
          Command <span>Console.</span>
        </h1>
        <p>Authorized ecosystem management for invitations, ID cards, QR tokens, member status, emails, projects, events and audit logs.</p>
      </div>

      {message && (
        <div className="admin-message" role="status">
          <Check size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {message}
        </div>
      )}

      <div className="ecosystem-shell">
        <aside className="ecosystem-sidebar ecosystem-sidebar-scroll">
          {adminNav.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`eco-nav-btn${section === item.id ? ' active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            )
          })}
          <button
            type="button"
            className="eco-nav-btn eco-nav-logout"
            onClick={() => void handleAdminLogout()}
          >
            <LogOut size={15} />
            <span>Admin Logout</span>
          </button>
        </aside>

        <section className="ecosystem-main">
          {section === 'overview' && (
            <div className="eco-panel-stack">
              <div className="admin-stats">
                <div>
                  <span>TOTAL MEMBERS</span>
                  <b>{members.length}</b>
                  <small>Actual database records</small>
                </div>
                <div>
                  <span>ACTIVE</span>
                  <b>{members.filter(m => m.status === 'active').length}</b>
                  <small>Verified active</small>
                </div>
                <div>
                  <span>PENDING INVITES</span>
                  <b>{invitations.filter(i => i.state === 'pending').length}</b>
                  <small>Awaiting OTP verification</small>
                </div>
                <div>
                  <span>SUSPENDED / REVOKED</span>
                  <b>{members.filter(m => ['suspended', 'revoked'].includes(m.status)).length}</b>
                  <small>Restricted access</small>
                </div>
              </div>
              <div className="eco-card">
                <span className="panel-label">QUICK FOUNDER ACTIONS</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button type="button" className="button button-small button-red" onClick={() => setSection('register')}>
                    Register New Member
                  </button>
                  <button type="button" className="button button-small button-blue" onClick={() => setSection('id-studio')}>
                    Open ID Card Studio
                  </button>
                  <button type="button" className="button button-small button-outline" onClick={() => setSection('profiles')}>
                    Review Profile Requests ({changeRequests.filter(r => r.status === 'pending').length})
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'register' && (
            <div className="eco-card">
              <span className="panel-label">FOUNDER-ONLY · REGISTER NEW MEMBER</span>
              <p className="dashboard-muted" style={{ marginBottom: 18 }}>
                Public registration is disabled. Submitting creates a permanent Member ID, hashed invitation token, expiring 6-digit OTP and sends the verification email via Resend.
              </p>
              <form onSubmit={submitInvitation}>
                <div className="form-grid">
                  <label className="form-field">
                    <span>Full name *</span>
                    <input name="full_name" required placeholder="Member full name" />
                  </label>
                  <label className="form-field">
                    <span>Email address *</span>
                    <input name="email" type="email" required placeholder="member@gmail.com" />
                  </label>
                  <label className="form-field">
                    <span>ID Prefix</span>
                    <select name="prefix" defaultValue="MBR">
                      <option value="MBR">SLC-MBR-XXXX (Member)</option>
                      <option value="FND">SLC-FND-XXXX (Founding)</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Designation *</span>
                    <input name="designation" required defaultValue="Member" />
                  </label>
                  <label className="form-field">
                    <span>Department *</span>
                    <select name="department" defaultValue={departmentsList[0].name}>
                      {departmentsList.map(d => (
                        <option key={d.slug} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Institution</span>
                    <input name="institution" placeholder="Optional" />
                  </label>
                </div>
                <label className="form-field motivation-field">
                  <span>Skills &amp; interests (comma separated)</span>
                  <input name="skills" placeholder="Cybersecurity, React, Python…" />
                </label>
                <label className="form-field motivation-field">
                  <span>Biography</span>
                  <textarea name="bio" rows={3} placeholder="Short public biography" />
                </label>
                <button type="submit" className="button button-red" disabled={busy}>
                  {busy ? 'Creating Invitation…' : 'Create Invitation & Send OTP'}
                </button>
              </form>
            </div>
          )}

          {section === 'members' && (
            <div className="eco-card">
              <span className="panel-label">MEMBER MANAGEMENT</span>
              {members.length ? (
                members.map(m => (
                  <div className="admin-member-row" key={m.member_id}>
                    <span className="member-card-id">{m.member_id}</span>
                    <b>{m.full_name}</b>
                    <span className="member-status-text">{m.status}</span>
                    <select value={m.status} onChange={e => m.id && void setMemberStatus(m.id, e.target.value)}>
                      <option value="pending">Pending Approval</option>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="revoked">Revoked</option>
                    </select>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => m.id && void setMemberStatus(m.id, m.status === 'active' ? 'pending' : 'active')}
                    >
                      {m.status === 'active' ? 'Unpublish' : 'Approve & Publish'}
                    </button>
                    <button type="button" className="text-button" onClick={() => { setSelectedCardId(m.member_id); setSection('id-studio') }}>
                      ID Card
                    </button>
                    <button type="button" className="text-button" onClick={() => m.id && void rotateQr(m.id)}>
                      Rotate QR
                    </button>
                    {isProtectedFounder(m) ? (
                      <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: '#3cd89f', letterSpacing: '0.08em' }}>
                        PROTECTED
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="text-button"
                        style={{ color: '#ff5a6d', borderBottomColor: 'rgba(255,31,56,0.5)' }}
                        onClick={() => {
                          setDeleteTarget(m)
                          setDeleteConfirmText('')
                          setMessage('')
                        }}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="dashboard-muted">No database member records loaded yet. Connect Supabase to manage live records.</p>
              )}
            </div>
          )}

          {section === 'invitations' && (
            <div className="eco-card">
              <span className="panel-label">MEMBER INVITATIONS</span>
              {invitations.length ? (
                invitations.map(inv => {
                  const invState = String(inv.state ?? '')
                  const canResend = invState === 'pending' || invState === 'expired'
                  return (
                    <div className="managed-row" key={String(inv.id)}>
                      <div>
                        <b>
                          {String(inv.member_id)} · {String(inv.full_name)}
                        </b>
                        <small>
                          State: {invState.toUpperCase()} · Expires {new Date(String(inv.expires_at)).toLocaleDateString()}
                        </small>
                      </div>
                      {canResend && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            disabled={busy}
                            className="button button-small button-outline"
                            onClick={() => void reconcileInvitation(String(inv.member_id))}
                          >
                            {busy ? 'Working…' : 'Reconcile Confirmed User'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            className="button button-small button-blue"
                            onClick={() => void resendInvitation(String(inv.id), String(inv.member_id))}
                          >
                            {busy ? 'Sending…' : 'Resend Invite'}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })
              ) : (
                <p className="dashboard-muted">No invitations created yet.</p>
              )}
            </div>
          )}

          {section === 'id-studio' && (
            <div className="eco-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 18 }}>
                <span className="panel-label" style={{ margin: 0 }}>
                  ID CARD STUDIO · CR80 DIGITAL &amp; PRINT-READY PVC
                </span>
                <select
                  value={selectedCardId}
                  onChange={e => setSelectedCardId(e.target.value)}
                  style={{ background: '#070c16', border: '1px solid rgba(168,187,214,0.28)', padding: '8px 12px', color: '#fff', fontSize: 13 }}
                >
                  {founderCardPool.map(m => (
                    <option key={m.member_id} value={m.member_id}>
                      {m.member_id} — {m.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <IdCardStudio
                member={currentCard}
                onIssued={mode => setMessage(`Exported ${mode === 'digital_pdf' ? 'Digital CR80 PDF' : '300 DPI Print-Ready PVC PDF'} for ${currentCard.member_id}.`)}
              />
            </div>
          )}

          {section === 'qr' && (
            <div className="eco-card">
              <span className="panel-label">QR VERIFICATION MANAGEMENT</span>
              <p className="dashboard-muted" style={{ marginBottom: 16 }}>
                Tokens are cryptographically random and stored as SHA-256 hashes. Rotating a token immediately invalidates the old QR link.
              </p>
              <Link to="/verify" className="button button-small button-blue">
                Open Live Verification Scanner
              </Link>
            </div>
          )}

          {section === 'profiles' && (
            <div className="eco-card">
              <span className="panel-label">PROFILE CORRECTION REQUESTS</span>
              {changeRequests.length ? (
                changeRequests.map(r => (
                  <div className="managed-row" key={String(r.id)}>
                    <div>
                      <b>Request · {String(r.status).toUpperCase()}</b>
                      <small>{String(r.reason || 'No reason provided')}</small>
                    </div>
                    {r.status === 'pending' && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="button button-small button-outline" onClick={() => void reviewChangeRequest(String(r.id), false)}>
                          Reject
                        </button>
                        <button type="button" className="button button-small button-red" onClick={() => void reviewChangeRequest(String(r.id), true)}>
                          Approve
                        </button>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p className="dashboard-muted">No pending profile correction requests.</p>
              )}
            </div>
          )}

          {section === 'emails' && (
            <div className="eco-card">
              <span className="panel-label">EMAIL CENTER &amp; DELIVERY LOGS (RESEND)</span>
              {emailLogs.length ? (
                emailLogs.map(log => (
                  <div className="audit-row" key={String(log.id)}>
                    <span>{new Date(String(log.created_at)).toLocaleString()}</span>
                    <b>{String(log.template)}</b>
                    <span>
                      {String(log.recipient_masked)} · {String(log.status).toUpperCase()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="dashboard-muted">No transactional emails recorded yet.</p>
              )}
            </div>
          )}

          {['certificates', 'events', 'projects', 'attendance', 'notifications'].includes(section) && (
            <div className="eco-card">
              <span className="panel-label">{section.toUpperCase()} MANAGEMENT</span>
              <p className="dashboard-muted">
                Schema tables and Row Level Security policies for <b>{section}</b> are provisioned in the Supabase ecosystem migration (`202612240001_digital_ecosystem.sql`). Connect Supabase to manage live records directly from this console.
              </p>
            </div>
          )}

          {section === 'verification-logs' && (
            <div className="eco-card">
              <span className="panel-label">MINIMAL QR VERIFICATION LOGS</span>
              {verifyLogs.length ? (
                verifyLogs.map(log => (
                  <div className="audit-row" key={String(log.id)}>
                    <span>{new Date(String(log.checked_at)).toLocaleString()}</span>
                    <b>{String(log.result)}</b>
                    <span>{String(log.member_id ?? 'Unmatched token')}</span>
                  </div>
                ))
              ) : (
                <p className="dashboard-muted">No QR verification checks recorded yet.</p>
              )}
            </div>
          )}

          {section === 'audit-logs' && (
            <div className="eco-card">
              <span className="panel-label">FOUNDER AUDIT LOGS</span>
              {auditLogs.length ? (
                auditLogs.map(log => (
                  <div className="audit-row" key={String(log.id)}>
                    <span>{new Date(String(log.created_at)).toLocaleString()}</span>
                    <b>{String(log.action).replaceAll('_', ' ')}</b>
                    <span>{String(log.entity_type)}</span>
                  </div>
                ))
              ) : (
                <p className="dashboard-muted">No administrator audit entries recorded yet.</p>
              )}
            </div>
          )}

          {section === 'settings' && (
            <div className="eco-card">
              <span className="panel-label">SYSTEM SECURITY POSTURE</span>
              <div className="profile-facts">
                <p>
                  <span>Public Registration</span>
                  <b style={{ color: '#3cd89f' }}>DISABLED (Founder-Only)</b>
                </p>
                <p>
                  <span>Supabase Database</span>
                  <b>{configured ? 'CONFIGURED' : 'NOT CONFIGURED'}</b>
                </p>
                <p>
                  <span>Cloudflare Worker API</span>
                  <b>{apiBase ? 'CONFIGURED' : 'NOT CONFIGURED (VITE_API_URL)'}</b>
                </p>
                <p>
                  <span>QR Token Storage</span>
                  <b>SHA-256 HASHED</b>
                </p>
                <p>
                  <span>Row Level Security</span>
                  <b>ENABLED ON ALL TABLES</b>
                </p>
              </div>
              <div style={{ marginTop: 18, fontSize: 12.5, color: '#8d99ad' }}>
                <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Never commit `SUPABASE_SERVICE_ROLE_KEY` or `RESEND_API_KEY` to Git or any `VITE_` variable.
              </div>
            </div>
          )}
        </section>
      </div>

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm permanent member deletion"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 150,
            background: 'rgba(2,4,9,0.82)',
            backdropFilter: 'blur(8px)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div className="eco-card" style={{ width: 'min(480px, 100%)', borderColor: '#ff1f38' }}>
            <span className="panel-label" style={{ color: '#ff5a6d' }}>
              PERMANENT MEMBER DELETION
            </span>
            <h2 style={{ margin: '0 0 10px', fontFamily: 'var(--display)', fontSize: 22 }}>
              Delete {deleteTarget.full_name}?
            </h2>
            <p className="dashboard-muted" style={{ marginBottom: 14 }}>
              This permanently removes <b>{deleteTarget.full_name}</b> (<b>{deleteTarget.member_id}</b>), revokes all QR tokens immediately, deletes related records and the linked Auth user, and permanently retires the Member ID. This cannot be undone.
            </p>
            <label className="form-field" style={{ marginBottom: 16 }}>
              <span>Type <b>{deleteTarget.member_id}</b> to confirm</span>
              <input
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                placeholder={deleteTarget.member_id}
                autoComplete="off"
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="button button-small button-outline"
                disabled={busy}
                onClick={() => {
                  setDeleteTarget(null)
                  setDeleteConfirmText('')
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-small button-red"
                disabled={busy || deleteConfirmText.trim().toUpperCase() !== deleteTarget.member_id.toUpperCase()}
                onClick={() => void confirmDeleteMember()}
              >
                {busy ? 'Deleting…' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

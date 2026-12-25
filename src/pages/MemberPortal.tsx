import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import {
  Activity,
  Award,
  Bell,
  Check,
  CreditCard,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react'
import { useAuth } from '../auth'
import { siteUrl, supabase, type Member } from '../supabase'
import { IdCardStudio } from '../components/IdCardStudio'

type PortalTab = 'overview' | 'profile' | 'identity' | 'activities' | 'notifications' | 'security'

export function MemberPortal() {
  const { user } = useAuth()
  const [tab, setTab] = useState<PortalTab>('overview')
  const [member, setMember] = useState<Member | null>(null)
  const [token, setToken] = useState('')
  const [qr, setQr] = useState('')
  const [projects, setProjects] = useState<Array<{ project_id: string; contribution: string | null; projects: { title: string; description: string; status: string } | null }>>([])
  const [attendance, setAttendance] = useState<Array<{ id: string; status: string; recorded_at: string; events: { title: string } | null }>>([])
  const [certificates, setCertificates] = useState<Array<{ id: string; title: string; certificate_code: string; issued_at: string }>>([])
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string; severity: string; created_at: string }>>([])
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [newPassword, setNewPassword] = useState('')

  useEffect(() => {
    if (!supabase || !user) return
    void (async () => {
      const { data } = await supabase.from('members').select('*').eq('user_id', user.id).maybeSingle()
      if (!data) {
        setErrorMsg('No membership record is linked to this account yet. Contact the Founder & Team Leader.')
        return
      }
      const current = data as Member
      setMember(current)
      const [qrRes, projRes, notifRes, certRes, attRes] = await Promise.all([
        supabase.rpc('member_qr_token'),
        supabase.from('project_members').select('project_id,contribution,projects(title,description,status)').eq('member_id', current.id!),
        supabase.from('notifications').select('id,title,body,severity,created_at').order('created_at', { ascending: false }).limit(12),
        supabase.from('certificates').select('id,title,certificate_code,issued_at').eq('member_uuid', current.id!),
        supabase.from('event_attendance').select('id,status,recorded_at,events(title)').eq('member_uuid', current.id!),
      ])
      const t = String(qrRes.data ?? '')
      setToken(t)
      if (t) {
        const verifyUrl = `${siteUrl || window.location.origin}/verify/${t}`
        setQr(await QRCode.toDataURL(verifyUrl, { width: 280, margin: 1, color: { dark: '#04060b', light: '#ffffff' } }))
      }
      setProjects((projRes.data ?? []) as unknown as typeof projects)
      setNotifications((notifRes.data ?? []) as typeof notifications)
      setCertificates((certRes.data ?? []) as typeof certificates)
      setAttendance((attRes.data ?? []) as unknown as typeof attendance)
    })()
  }, [user])

  async function submitCorrection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase) return
    setStatusMsg('')
    setErrorMsg('')
    const f = new FormData(e.currentTarget)
    const { error } = await supabase.rpc('submit_profile_change_request', {
      p_changes: {
        bio: String(f.get('bio') || '') || null,
        linkedin_url: String(f.get('linkedin') || '') || null,
        github_url: String(f.get('github') || '') || null,
        portfolio_url: String(f.get('portfolio') || '') || null,
      },
      p_reason: String(f.get('reason') || ''),
    })
    if (error) setErrorMsg(error.message)
    else setStatusMsg('Correction request submitted for Founder approval.')
  }

  async function updatePassword(e: FormEvent) {
    e.preventDefault()
    if (!supabase || newPassword.length < 10) {
      setErrorMsg('Password must be at least 10 characters.')
      return
    }
    setErrorMsg('')
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) setErrorMsg(error.message)
    else {
      setStatusMsg('Password updated successfully.')
      setNewPassword('')
    }
  }

  const verifyUrl = token ? `${siteUrl || window.location.origin}/verify/${token}` : `${siteUrl || window.location.origin}/verify`

  const tabs: Array<{ id: PortalTab; label: string; icon: typeof User }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'identity', label: 'My Identity', icon: CreditCard },
    { id: 'activities', label: 'My Activities', icon: Activity },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'security', label: 'Account & Security', icon: LockKeyhole },
  ]

  return (
    <div className="content-page wrap">
      <div className="page-title">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          PRIVATE MEMBER PORTAL
        </div>
        <h1>
          Welcome back{member ? `, ${member.full_name.split(' ')[0]}` : ''}.
        </h1>
        <p>Your private SALTICOR workspace for identity, digital ID cards, activities and account security.</p>
      </div>

      {errorMsg && <div className="form-error">{errorMsg}</div>}
      {statusMsg && (
        <div className="admin-message" role="status">
          <Check size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {statusMsg}
        </div>
      )}

      <div className="ecosystem-shell">
        <aside className="ecosystem-sidebar">
          {tabs.map(t => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                type="button"
                className={`eco-nav-btn${tab === t.id ? ' active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <Icon size={16} />
                <span>{t.label}</span>
              </button>
            )
          })}
          <button
            type="button"
            className="eco-nav-btn eco-nav-logout"
            onClick={() => void supabase?.auth.signOut()}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </aside>

        <section className="ecosystem-main">
          {tab === 'overview' && (
            <div className="eco-panel-stack">
              {member ? (
                <div className="digital-id">
                  <div className="digital-id-top">
                    <span className="member-card-id">{member.member_id}</span>
                    <span className="active-pill">
                      <i />
                      {member.status}
                    </span>
                  </div>
                  <div className="digital-id-body">
                    <div className="profile-avatar">
                      {member.avatar_url ? <img src={member.avatar_url} alt={member.full_name} /> : <Users size={22} />}
                    </div>
                    <div>
                      <span>SALTICOR MEMBER</span>
                      <h2>{member.full_name}</h2>
                      <p>
                        {member.designation}
                        {member.department ? ` · ${member.department}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="digital-id-bottom">
                    <span>FIVE MINDS. ONE WEB. ZERO LIMITS.</span>
                    <button type="button" className="text-button" onClick={() => setTab('identity')}>
                      Open ID Card Studio
                    </button>
                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  <ShieldCheck size={24} />
                  <h3>No linked membership profile yet.</h3>
                  <p>Once your invitation is approved by the Founder, your digital identity and CR80 card appear here.</p>
                </div>
              )}

              <div className="eco-card">
                <span className="panel-label">RECENT NOTIFICATIONS</span>
                {notifications.length ? (
                  notifications.slice(0, 4).map(n => (
                    <div className="dashboard-update" key={n.id}>
                      <b>{n.title}</b>
                      <span>{new Date(n.created_at).toLocaleDateString()}</span>
                      <p>{n.body}</p>
                    </div>
                  ))
                ) : (
                  <p className="dashboard-muted">No notifications right now.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <div className="eco-card">
              <span className="panel-label">VERIFIED IDENTITY (READ-ONLY)</span>
              <div className="profile-facts" style={{ marginBottom: 24 }}>
                <p>
                  <span>Member ID</span>
                  <b>{member?.member_id ?? '—'}</b>
                </p>
                <p>
                  <span>Designation</span>
                  <b>{member?.designation ?? '—'}</b>
                </p>
                <p>
                  <span>Department</span>
                  <b>{member?.department ?? '—'}</b>
                </p>
                <p>
                  <span>Institution</span>
                  <b>{member?.institution ?? '—'}</b>
                </p>
                <p>
                  <span>Status</span>
                  <b>{member?.status?.toUpperCase() ?? '—'}</b>
                </p>
              </div>
              <form onSubmit={submitCorrection}>
                <div className="form-section-title">
                  <span>01</span>
                  <h2>Request Profile Correction</h2>
                </div>
                <p className="dashboard-muted" style={{ marginBottom: 16 }}>
                  Verified fields (Member ID, status, designation) can only be updated by the Founder. Submit a correction request below.
                </p>
                <div className="form-grid">
                  <label className="form-field">
                    <span>LinkedIn URL</span>
                    <input name="linkedin" type="url" defaultValue={member?.linkedin_url ?? ''} placeholder="https://linkedin.com/in/…" />
                  </label>
                  <label className="form-field">
                    <span>GitHub URL</span>
                    <input name="github" type="url" defaultValue={member?.github_url ?? ''} placeholder="https://github.com/…" />
                  </label>
                  <label className="form-field">
                    <span>Portfolio URL</span>
                    <input name="portfolio" type="url" defaultValue={member?.portfolio_url ?? ''} placeholder="https://…" />
                  </label>
                  <label className="form-field">
                    <span>Reason for update</span>
                    <input name="reason" required placeholder="Briefly explain the requested update" />
                  </label>
                </div>
                <label className="form-field motivation-field">
                  <span>Updated biography</span>
                  <textarea name="bio" rows={4} defaultValue={member?.bio ?? ''} />
                </label>
                <button className="button button-red">Submit Correction Request</button>
              </form>
            </div>
          )}

          {tab === 'identity' && (
            <div className="eco-panel-stack">
              {member ? (
                <div className="eco-card">
                  <span className="panel-label">DIGITAL &amp; PRINT-READY CR80 MEMBERSHIP CARD</span>
                  <IdCardStudio
                    readOnly
                    member={{
                      member_id: member.member_id,
                      full_name: member.full_name,
                      designation: member.designation,
                      department: member.department,
                      skills: member.skills,
                      institution: member.institution,
                      avatar_url: member.avatar_url,
                      issue_date: member.joined_at,
                      member_since: member.joined_at ? member.joined_at.slice(0, 4) : undefined,
                      verify_url: verifyUrl,
                      status: member.status,
                    }}
                  />
                </div>
              ) : null}
              <div className="eco-card" style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
                {qr ? <img src={qr} alt="Personal verification QR code" style={{ width: 150, height: 150, border: '1px solid rgba(255,255,255,0.2)', padding: 6 }} /> : null}
                <div style={{ flex: 1, minWidth: 220 }}>
                  <span className="panel-label">PERSONAL QR VERIFICATION</span>
                  <p className="dashboard-muted" style={{ marginBottom: 12 }}>
                    Public scans reveal only your limited verified profile. Private email, phone and account data are never exposed.
                  </p>
                  {token ? (
                    <Link to={`/verify/${token}`} className="button button-small button-blue">
                      Open Public Verification Page
                    </Link>
                  ) : (
                    <span className="dashboard-muted">Verification QR is issued once the Founder activates your membership.</span>
                  )}
                </div>
              </div>
              <div className="eco-card">
                <span className="panel-label">CERTIFICATES</span>
                {certificates.length ? (
                  certificates.map(c => (
                    <div className="managed-row" key={c.id}>
                      <div>
                        <b>
                          <Award size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                          {c.title}
                        </b>
                        <small>
                          {c.certificate_code} · Issued {c.issued_at}
                        </small>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="dashboard-muted">No certificates issued yet.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'activities' && (
            <div className="eco-panel-stack">
              <div className="eco-card">
                <span className="panel-label">PROJECT PARTICIPATION</span>
                {projects.length ? (
                  projects.map(p => (
                    <div className="dashboard-update" key={p.project_id}>
                      <b>{p.projects?.title ?? 'Project'}</b>
                      <span>{p.projects?.status ?? 'active'}</span>
                      <p>{p.contribution || p.projects?.description}</p>
                    </div>
                  ))
                ) : (
                  <p className="dashboard-muted">No assigned projects yet.</p>
                )}
              </div>
              <div className="eco-card">
                <span className="panel-label">EVENT ATTENDANCE</span>
                {attendance.length ? (
                  attendance.map(a => (
                    <div className="dashboard-update" key={a.id}>
                      <b>{a.events?.title ?? 'Event'}</b>
                      <span>{a.status}</span>
                      <p>Recorded {new Date(a.recorded_at).toLocaleDateString()}</p>
                    </div>
                  ))
                ) : (
                  <p className="dashboard-muted">No recorded event attendance yet.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="eco-card">
              <span className="panel-label">NOTIFICATIONS &amp; ANNOUNCEMENTS</span>
              {notifications.length ? (
                notifications.map(n => (
                  <div className="dashboard-update" key={n.id}>
                    <b>{n.title}</b>
                    <span>{new Date(n.created_at).toLocaleDateString()}</span>
                    <p>{n.body}</p>
                  </div>
                ))
              ) : (
                <p className="dashboard-muted">No notifications available.</p>
              )}
            </div>
          )}

          {tab === 'security' && (
            <div className="eco-card">
              <span className="panel-label">ACCOUNT &amp; SECURITY</span>
              <div className="profile-facts" style={{ marginBottom: 24 }}>
                <p>
                  <span>Authenticated Email</span>
                  <b>{user?.email ?? '—'}</b>
                </p>
                <p>
                  <span>Email Verification</span>
                  <b style={{ color: '#3cd89f' }}>VERIFIED</b>
                </p>
              </div>
              <form onSubmit={updatePassword} style={{ maxWidth: 420 }}>
                <label className="form-field">
                  <span>Change password (10+ characters)</span>
                  <input type="password" minLength={10} required value={newPassword} onChange={e => setNewPassword(e.target.value)} />
                </label>
                <button className="button button-red" style={{ marginTop: 14 }}>
                  Update Password
                </button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

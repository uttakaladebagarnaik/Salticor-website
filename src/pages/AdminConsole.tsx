import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  Ban,
  Check,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { departmentsList } from '../data/site'
import { configured, siteUrl, supabase, type Member } from '../supabase'
import { IdCardStudio, type IdCardSubject } from '../components/IdCardStudio'
import { CertificateStudio } from '../components/CertificateStudio'
import { LearnerManager } from '../components/LearnerManager'
import { PlanRequestsPanel } from '../components/PlanRequestsPanel'
import { PortfolioManager } from '../components/PortfolioManager'
import { DEFAULT_LAYOUT_CONFIG, OFFICIAL_HOMEPAGE_URL } from '../components/idCardSchema'
import { getApiBase } from '../lib/api'

type AdminSection =
  | 'dashboard'
  | 'members'
  | 'learners'
  | 'invitations'
  | 'id-studio'
  | 'settings'
  | 'security'

type OrgSettingsForm = {
  organizationName: string
  motto: string
  secondaryPhrase: string
  website: string
  locationText: string
  contactEmail: string
  organizationDetails: string
}

const DEFAULT_ORG_SETTINGS: OrgSettingsForm = {
  organizationName: 'SALTICOR — The Cyber Spider',
  motto: DEFAULT_LAYOUT_CONFIG.motto,
  secondaryPhrase: DEFAULT_LAYOUT_CONFIG.secondaryPhrase,
  website: OFFICIAL_HOMEPAGE_URL,
  locationText: DEFAULT_LAYOUT_CONFIG.locationText,
  contactEmail: '',
  organizationDetails:
    'A student-led technology organization driven by curiosity, cybersecurity, AI and innovation.',
}

const adminNav: Array<{ id: AdminSection; label: string; icon: typeof Users }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'learners', label: 'Learners', icon: GraduationCap },
  { id: 'invitations', label: 'Invitations', icon: Mail },
  { id: 'id-studio', label: 'ID Card Studio', icon: CreditCard },
  { id: 'settings', label: 'Organization Settings', icon: Settings },
  { id: 'security', label: 'Security & Activity', icon: ShieldCheck },
]

export function AdminConsole() {
  const navigate = useNavigate()
  const [section, setSection] = useState<AdminSection>('dashboard')
  const [members, setMembers] = useState<Member[]>([])
  const [invitations, setInvitations] = useState<Array<Record<string, unknown>>>([])
  const [changeRequests, setChangeRequests] = useState<Array<Record<string, unknown>>>([])
  const [emailLogs, setEmailLogs] = useState<Array<Record<string, unknown>>>([])
  const [verifyLogs, setVerifyLogs] = useState<Array<Record<string, unknown>>>([])
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([])
  const [selectedCardId, setSelectedCardId] = useState<string>('')
  const [studioMode, setStudioMode] = useState<'id' | 'certificate'>('id')
  const [memberQuery, setMemberQuery] = useState('')
  const [memberStatusFilter, setMemberStatusFilter] = useState<string>('all')
  const [securityTab, setSecurityTab] = useState<'audit' | 'verify' | 'email'>('audit')

  // Organization Settings persisted in existing id_card_templates.config
  const [orgTemplateId, setOrgTemplateId] = useState<string | null>(null)
  const [orgSettings, setOrgSettings] = useState<OrgSettingsForm>(DEFAULT_ORG_SETTINGS)
  const [orgSavedAt, setOrgSavedAt] = useState<string | null>(null)

  // Confirmation dialogs
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [revokeTarget, setRevokeTarget] = useState<Record<string, unknown> | null>(null)
  const [skillsTarget, setSkillsTarget] = useState<Member | null>(null)
  const [skillsDisplayText, setSkillsDisplayText] = useState('')
  const [designationInput, setDesignationInput] = useState('')

  // Tracks freshly rotated opaque QR URLs in-session so ID Card Studio immediately reflects rotation
  const [rotatedVerifyUrls, setRotatedVerifyUrls] = useState<Record<string, string>>({})

  const [message, setMessage] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(Boolean(supabase))
  const [busy, setBusy] = useState(false)

  const apiBase = getApiBase()

  // Accessibility: allow Escape key to close confirmation modals
  useEffect(() => {
    if (!deleteTarget && !revokeTarget && !skillsTarget) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        setDeleteTarget(null)
        setDeleteConfirmText('')
        setRevokeTarget(null)
        setSkillsTarget(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deleteTarget, revokeTarget, skillsTarget, busy])

  const loadAll = async () => {
    if (!supabase) {
      setLoading(false)
      return
    }
    setLoading(true)
    const [m, inv, reqs, el, vl, al, tpl] = await Promise.all([
      supabase.from('members').select('*').order('created_at', { ascending: false }),
      supabase.from('member_invitations').select('*').order('created_at', { ascending: false }),
      supabase.from('profile_change_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('email_delivery_logs').select('*').order('created_at', { ascending: false }).limit(25),
      supabase.from('verification_logs').select('*').order('checked_at', { ascending: false }).limit(25),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(30),
      supabase
        .from('id_card_templates')
        .select('id,name,config,is_default,updated_at')
        .order('is_default', { ascending: false })
        .order('updated_at', { ascending: false })
        .limit(1),
    ])

    if (m.error) setErrorMsg(`Could not load members: ${m.error.message}`)
    setMembers((m.data ?? []) as Member[])
    setInvitations((inv.data ?? []) as Array<Record<string, unknown>>)
    setChangeRequests((reqs.data ?? []) as Array<Record<string, unknown>>)
    setEmailLogs((el.data ?? []) as Array<Record<string, unknown>>)
    setVerifyLogs((vl.data ?? []) as Array<Record<string, unknown>>)
    setAuditLogs((al.data ?? []) as Array<Record<string, unknown>>)

    const row = tpl.data?.[0] as { id: string; config: Record<string, unknown>; updated_at: string } | undefined
    if (row) {
      setOrgTemplateId(row.id)
      setOrgSavedAt(row.updated_at)
      const cfg = row.config ?? {}
      const details = (cfg.orgDetails as Partial<OrgSettingsForm> | undefined) ?? {}
      setOrgSettings({
        organizationName: String(details.organizationName ?? DEFAULT_ORG_SETTINGS.organizationName),
        motto: String(cfg.motto ?? DEFAULT_ORG_SETTINGS.motto),
        secondaryPhrase: String(cfg.secondaryPhrase ?? DEFAULT_ORG_SETTINGS.secondaryPhrase),
        website: String(cfg.website ?? DEFAULT_ORG_SETTINGS.website),
        locationText: String(cfg.locationText ?? DEFAULT_ORG_SETTINGS.locationText),
        contactEmail: String(details.contactEmail ?? ''),
        organizationDetails: String(details.organizationDetails ?? DEFAULT_ORG_SETTINGS.organizationDetails),
      })
    }
    setLoading(false)
  }

  useEffect(() => {
    void loadAll()
  }, [])

  function isProtectedFounder(m: Member): boolean {
    const id = m.member_id.toUpperCase()
    return (
      id === 'SLC-F001' ||
      /^SLC-FOU-[A-Z0-9]{4}$/.test(id) ||
      (m.email ?? '').trim().toLowerCase() === 'uttakaladeba.codes@gmail.com'
    )
  }

  const baseVerifyOrigin = (siteUrl || window.location.origin).replace(/\/+$/, '')

  // Single Source of Truth: canonical database member records only
  const founderCardPool: IdCardSubject[] = useMemo(
    () =>
      members.map(m => ({
        member_id: m.member_id,
        full_name: m.full_name,
        designation: m.designation,
        department: m.department,
        skills: m.skills,
        institution: m.institution,
        avatar_url: m.avatar_url,
        issue_date: m.joined_at,
        member_since: m.joined_at ? m.joined_at.slice(0, 4) : undefined,
        status: m.status.toUpperCase(),
        verify_url: rotatedVerifyUrls[m.member_id] ?? `${baseVerifyOrigin}/verify/${encodeURIComponent(m.member_id)}`,
      })),
    [members, baseVerifyOrigin, rotatedVerifyUrls],
  )

  const currentCard = founderCardPool.find(c => c.member_id === selectedCardId) ?? founderCardPool[0]

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase()
    return members.filter(m => {
      const statusOk = memberStatusFilter === 'all' || m.status === memberStatusFilter
      if (!statusOk) return false
      if (!q) return true
      return `${m.member_id} ${m.full_name} ${m.designation} ${m.department ?? ''} ${m.institution ?? ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [members, memberQuery, memberStatusFilter])

  const pendingRegistrationsCount =
    members.filter(m => m.status === 'pending').length +
    invitations.filter(i => i.state === 'pending' || i.state === 'email_verified').length

  const pendingProfileRequests = changeRequests.filter(r => r.status === 'pending')

  function clearNotices() {
    setMessage('')
    setErrorMsg('')
  }

  async function submitInvitation(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const f = new FormData(form)
    clearNotices()
    if (!apiBase || !supabase) {
      setErrorMsg('Configure the Cloudflare Worker API (VITE_API_URL) and Supabase to send live founder invitations.')
      return
    }
    setBusy(true)
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setErrorMsg('Session expired. Please sign in again.')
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
          prefix: f.get('prefix') === 'FOU' ? 'FOU' : 'MBR',
        }),
      })
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        error?: string
        member_id?: string
        email_status?: string
        email_error?: string | null
      }
      if (!res.ok || payload.email_status === 'failed') {
        const detail = payload.email_error ?? payload.error ?? 'Invitation email delivery failed.'
        setErrorMsg(payload.member_id ? `ID ${payload.member_id} reserved, but email FAILED: ${detail}` : detail)
      } else {
        setMessage(`Invited! Permanent ID ${payload.member_id} reserved and verification email sent.`)
        form.reset()
        await loadAll()
      }
    } catch {
      setErrorMsg('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function setMemberStatus(member: Member, status: string) {
    if (!supabase || !member.id) return
    clearNotices()
    // Strict client-side Founder protection (mirrored by backend/RLS)
    if (isProtectedFounder(member)) {
      setErrorMsg('Protected Founder account (SLC-F001) cannot be suspended, revoked or modified here.')
      return
    }
    const { error } = await supabase.rpc('admin_set_member_status', { p_member: member.id, p_status: status })
    if (error) setErrorMsg(error.message)
    else {
      setMessage(`Membership status for ${member.member_id} updated to ${status.toUpperCase()}.`)
      await loadAll()
    }
  }

  async function reviewChangeRequest(id: string, approve: boolean) {
    if (!supabase) return
    clearNotices()
    const { error } = await supabase.rpc('founder_review_change_request', { p_request_id: id, p_approve: approve })
    if (error) setErrorMsg(error.message)
    else {
      setMessage(approve ? 'Profile correction request approved.' : 'Profile correction request rejected.')
      await loadAll()
    }
  }

  async function resendInvitation(invitationId: string, memberId: string) {
    if (!apiBase || !supabase) {
      setErrorMsg('Configure VITE_API_URL and Supabase to resend invitations.')
      return
    }
    if (busy) return
    setBusy(true)
    clearNotices()
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setErrorMsg('Session expired. Please sign in again.')
        return
      }
      const res = await fetch(`${apiBase}/api/admin/resend-invitation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ invitation_id: invitationId, member_id: memberId }),
      })
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string
        email_provider?: string
        email_http_status?: number
        email_status?: string
        email_error?: string | null
      }
      if (!res.ok || payload.email_status === 'failed') {
        setErrorMsg(
          `Retry failed for ${memberId}${payload.email_http_status ? ` (HTTP ${payload.email_http_status})` : ''}: ${payload.email_error ?? payload.error ?? 'Unknown error'}`,
        )
      } else {
        setMessage(`Token rotated & invitation resent for ${memberId} via ${payload.email_provider ?? 'supabase'}.`)
        await loadAll()
      }
    } catch {
      setErrorMsg('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function reconcileInvitation(memberId: string) {
    if (!apiBase || !supabase) {
      setErrorMsg('Configure VITE_API_URL and Supabase to reconcile invitations.')
      return
    }
    if (busy) return
    setBusy(true)
    clearNotices()
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setErrorMsg('Session expired. Please sign in again.')
        return
      }
      const res = await fetch(`${apiBase}/api/admin/reconcile-invitation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ member_id: memberId }),
      })
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string
        detail?: string
        member_id?: string
        status?: string
      }
      if (!res.ok) {
        setErrorMsg(`Reconcile failed for ${memberId}: ${payload.detail ?? payload.error ?? 'Unknown error'}`)
      } else {
        setMessage(`Reconciled ${payload.member_id}! Pending member linked (status: ${payload.status}).`)
        await loadAll()
      }
    } catch {
      setErrorMsg('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmRevokeInvitation() {
    if (!revokeTarget || !supabase || busy) return
    const invId = String(revokeTarget.id)
    const memberId = String(revokeTarget.member_id)
    if (memberId.toUpperCase() === 'SLC-F001') {
      setErrorMsg('Protected Founder identity cannot be revoked.')
      setRevokeTarget(null)
      return
    }
    setBusy(true)
    clearNotices()
    try {
      // Marks invitation permanently revoked & wipes OTP hash so it can never be reused.
      // Preserves reserved member_id row so the ID is permanently retired and never reused.
      const { error } = await supabase
        .from('member_invitations')
        .update({
          state: 'revoked',
          otp_hash: null,
          otp_expires_at: null,
          expires_at: new Date().toISOString(),
        })
        .eq('id', invId)
        .in('state', ['pending', 'email_verified', 'expired'])

      if (error) {
        setErrorMsg(`Could not revoke invitation: ${error.message}`)
        return
      }

      const { data: userData } = await supabase.auth.getUser()
      await supabase.from('audit_logs').insert({
        actor_id: userData.user?.id ?? null,
        action: 'invitation_revoked',
        entity_type: 'member_invitation',
        entity_id: memberId,
        details: { retired_member_id: memberId },
      })

      setMessage(`Invitation for ${memberId} revoked. Token & OTP invalidated; Member ID remains retired.`)
      setRevokeTarget(null)
      await loadAll()
    } catch {
      setErrorMsg('Could not revoke invitation. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function saveOrganizationSettings(e: FormEvent) {
    e.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    clearNotices()
    try {
      const { data: existing, error: fetchErr } = await supabase
        .from('id_card_templates')
        .select('id,config')
        .order('is_default', { ascending: false })
        .order('updated_at', { ascending: false })
        .limit(1)
      if (fetchErr) {
        setErrorMsg(`Could not read existing template record: ${fetchErr.message}`)
        return
      }
      const row = existing?.[0] as { id: string; config: Record<string, unknown> } | undefined
      const baseConfig = row?.config ?? structuredClone(DEFAULT_LAYOUT_CONFIG)
      const nextConfig = {
        ...baseConfig,
        motto: orgSettings.motto.trim(),
        secondaryPhrase: orgSettings.secondaryPhrase.trim(),
        website: orgSettings.website.trim(),
        locationText: orgSettings.locationText.trim(),
        orgDetails: {
          organizationName: orgSettings.organizationName.trim(),
          contactEmail: orgSettings.contactEmail.trim(),
          organizationDetails: orgSettings.organizationDetails.trim(),
        },
      }

      if (row?.id || orgTemplateId) {
        const targetId = row?.id ?? orgTemplateId!
        const { data, error } = await supabase
          .from('id_card_templates')
          .update({ config: nextConfig, schema_version: 1, is_default: true })
          .eq('id', targetId)
          .select('id,updated_at')
          .single()
        if (error || !data) {
          setErrorMsg(error?.message ?? 'Failed to save organization settings.')
          return
        }
        setOrgTemplateId(String(data.id))
        setOrgSavedAt(String(data.updated_at))
      } else {
        const { data, error } = await supabase
          .from('id_card_templates')
          .insert({ name: 'SALTICOR Default V3', schema_version: 1, config: nextConfig, is_default: true })
          .select('id,updated_at')
          .single()
        if (error || !data) {
          setErrorMsg(error?.message ?? 'Failed to create organization settings record.')
          return
        }
        setOrgTemplateId(String(data.id))
        setOrgSavedAt(String(data.updated_at))
      }
      setMessage('Organization settings saved permanently to id_card_templates.')
    } finally {
      setBusy(false)
    }
  }

  async function saveMemberSkills() {
    if (!skillsTarget || !supabase || busy) return
    if (!skillsTarget.id) {
      setErrorMsg('Cannot save: database member UUID is missing. Refresh the member list and try again.')
      return
    }
    const trimmedSkills = skillsDisplayText.trim()
    const nextSkills = trimmedSkills ? [trimmedSkills] : []
    const trimmedDesignation = designationInput.trim()
    if (!trimmedDesignation) {
      setErrorMsg('Professional Designation cannot be empty.')
      return
    }
    setBusy(true)
    clearNotices()
    try {
      const { error } = await supabase.rpc('admin_update_member', {
        p_member: skillsTarget.id,
        p_designation: trimmedDesignation,
        p_skills: nextSkills,
      })
      if (error) {
        setErrorMsg(`Could not save member details: ${error.message}`)
        return
      }
      setMembers(prev =>
        prev.map(m =>
          m.id === skillsTarget.id
            ? { ...m, designation: trimmedDesignation, skills: nextSkills }
            : m,
        ),
      )
      setMessage(`Updated designation and Skills Display Text for ${skillsTarget.member_id}.`)
      setSkillsTarget(null)
      await loadAll()
    } finally {
      setBusy(false)
    }
  }

  async function handleAdminLogout() {
    if (supabase) await supabase.auth.signOut()
    navigate('/login')
  }

  async function confirmDeleteMember() {
    if (!deleteTarget || !apiBase || !supabase || busy) return
    if (isProtectedFounder(deleteTarget)) {
      setErrorMsg('Protected Founder account (SLC-F001) cannot be deleted.')
      setDeleteTarget(null)
      return
    }
    if (deleteConfirmText.trim().toUpperCase() !== deleteTarget.member_id.toUpperCase()) {
      setErrorMsg(`Type exact Member ID (${deleteTarget.member_id}) to confirm permanent deletion.`)
      return
    }
    setBusy(true)
    clearNotices()
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setErrorMsg('Session expired. Please sign in again.')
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
        setErrorMsg(`Delete failed: ${payload.error ?? 'Unknown error'}`)
      } else {
        setMessage(
          `Permanently deleted ${payload.retired_member_id}. Auth user: ${payload.steps?.auth_user ?? (payload.auth_deleted ? 'deleted' : 'check manually')}. QR revoked & ID retired.`,
        )
        setDeleteTarget(null)
        setDeleteConfirmText('')
        await loadAll()
      }
    } catch {
      setErrorMsg('Could not reach Worker API.')
    } finally {
      setBusy(false)
    }
  }

  async function rotateQr(memberUuid: string, memberId: string) {
    if (!apiBase || !supabase) {
      setErrorMsg('Configure VITE_API_URL to rotate hashed QR tokens via the Cloudflare Worker.')
      return
    }
    clearNotices()
    const { data: sess } = await supabase.auth.getSession()
    const res = await fetch(`${apiBase}/api/admin/rotate-qr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.session?.access_token}` },
      body: JSON.stringify({ member_uuid: memberUuid }),
    })
    const payload = (await res.json().catch(() => ({}))) as { error?: string; verify_url?: string }
    if (!res.ok) setErrorMsg(payload.error ?? 'Rotation failed.')
    else {
      if (payload.verify_url) {
        setRotatedVerifyUrls(prev => ({ ...prev, [memberId]: payload.verify_url! }))
      }
      setMessage(`New opaque QR token issued for ${memberId}: ${payload.verify_url}`)
    }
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
        <p>Focused Founder workspace for members, invitations, CR80 identity cards, organization settings and security audit trails.</p>
      </div>

      {errorMsg && (
        <div className="form-error" role="alert" style={{ marginBottom: 16 }}>
          {errorMsg}
        </div>
      )}
      {message && (
        <div className="admin-message" role="status">
          <Check size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {message}
        </div>
      )}

      <div className="ecosystem-shell">
        <aside className="ecosystem-sidebar">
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
          {loading ? (
            <div className="eco-card">
              <div className="loading-state">Loading live database records…</div>
            </div>
          ) : null}

          {!loading && section === 'dashboard' && (
            <div className="eco-panel-stack">
              <div className="admin-stats">
                <div>
                  <span>TOTAL MEMBERS</span>
                  <b>{members.length}</b>
                  <small>Actual database records</small>
                </div>
                <div>
                  <span>ACTIVE MEMBERS</span>
                  <b>{members.filter(m => m.status === 'active').length}</b>
                  <small>Approved &amp; verified</small>
                </div>
                <div>
                  <span>PENDING REGISTRATIONS</span>
                  <b>{pendingRegistrationsCount}</b>
                  <small>Pending members &amp; invites</small>
                </div>
                <div>
                  <span>SUSPENDED</span>
                  <b>{members.filter(m => m.status === 'suspended').length}</b>
                  <small>Temporarily restricted</small>
                </div>
              </div>

              <div className="eco-card">
                <span className="panel-label">QUICK ACTIONS</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button type="button" className="button button-small button-red" onClick={() => setSection('invitations')}>
                    Invite Member
                  </button>
                  <button type="button" className="button button-small button-blue" onClick={() => setSection('members')}>
                    Manage Members ({members.length})
                  </button>
                  <button type="button" className="button button-small button-outline" onClick={() => setSection('id-studio')}>
                    Open ID Card Studio
                  </button>
                </div>
              </div>

              <div className="eco-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="panel-label" style={{ margin: 0 }}>RECENT ADMINISTRATIVE ACTIVITY</span>
                  <button type="button" className="text-button" onClick={() => setSection('security')}>
                    View All
                  </button>
                </div>
                {auditLogs.length ? (
                  auditLogs.slice(0, 5).map(log => (
                    <div className="audit-row" key={String(log.id)}>
                      <span>{new Date(String(log.created_at)).toLocaleString()}</span>
                      <b>{String(log.action).replaceAll('_', ' ')}</b>
                      <span>{String(log.entity_id ?? log.entity_type)}</span>
                    </div>
                  ))
                ) : (
                  <p className="dashboard-muted">No administrative activity recorded yet.</p>
                )}
              </div>
            </div>
          )}

          {!loading && section === 'members' && (
            <div className="eco-panel-stack">
              <div className="eco-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <span className="panel-label" style={{ margin: 0 }}>
                    MEMBERS ({filteredMembers.length} OF {members.length})
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <label className="search-field" style={{ padding: '6px 10px', minWidth: 220 }}>
                      <Search size={15} />
                      <input
                        value={memberQuery}
                        onChange={e => setMemberQuery(e.target.value)}
                        placeholder="Search name, ID or department"
                        aria-label="Search members"
                      />
                    </label>
                    <select
                      aria-label="Filter by status"
                      value={memberStatusFilter}
                      onChange={e => setMemberStatusFilter(e.target.value)}
                      style={{ background: '#070c16', border: '1px solid rgba(168,187,214,0.28)', padding: '6px 10px', color: '#fff', fontSize: 13 }}
                    >
                      <option value="all">All statuses</option>
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="suspended">Suspended</option>
                      <option value="revoked">Revoked</option>
                    </select>
                  </div>
                </div>

                {filteredMembers.length ? (
                  filteredMembers.map(m => {
                    const locked = isProtectedFounder(m)
                    return (
                      <div className="admin-member-row" key={m.member_id}>
                        <span className="member-card-id">{m.member_id}</span>
                        <b>{m.full_name}</b>
                        <span className="member-status-text">{m.status}</span>
                        {locked ? (
                          <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: '#3cd89f', letterSpacing: '0.08em' }}>
                            FOUNDER PROTECTED
                          </span>
                        ) : (
                          <select
                            aria-label={`Status for ${m.member_id}`}
                            value={m.status}
                            onChange={e => void setMemberStatus(m, e.target.value)}
                          >
                            <option value="pending">Pending Approval</option>
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                            <option value="revoked">Revoked</option>
                          </select>
                        )}
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => {
                            setSkillsTarget(m)
                            setDesignationInput(m.designation ?? '')
                            setSkillsDisplayText(Array.isArray(m.skills) && m.skills.length > 0 ? m.skills.join(', ') : '')
                            clearNotices()
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => {
                            setSelectedCardId(m.member_id)
                            setSection('id-studio')
                          }}
                        >
                          ID Card
                        </button>
                        <button type="button" className="text-button" onClick={() => m.id && void rotateQr(m.id, m.member_id)}>
                          Rotate QR
                        </button>
                        {locked ? (
                          <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: '#3cd89f', letterSpacing: '0.08em' }}>
                            LOCKED
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="text-button"
                            style={{ color: '#ff5a6d', borderBottomColor: 'rgba(255,31,56,0.5)' }}
                            onClick={() => {
                              setDeleteTarget(m)
                              setDeleteConfirmText('')
                              clearNotices()
                            }}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </div>
                    )
                  })
                ) : (
                  <p className="dashboard-muted">
                    {members.length
                      ? 'No members match your current search or filter.'
                      : 'No database member records loaded yet.'}
                  </p>
                )}
              </div>

              <div className="eco-card">
                <span className="panel-label">
                  PROFILE CORRECTION REQUESTS ({pendingProfileRequests.length} PENDING)
                </span>
                {changeRequests.length ? (
                  changeRequests.map(r => (
                    <div className="managed-row" key={String(r.id)}>
                      <div>
                        <b>Request · {String(r.status).toUpperCase()}</b>
                        <small>{String(r.reason || 'No reason provided')}</small>
                      </div>
                      {r.status === 'pending' && (
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="button button-small button-outline"
                            onClick={() => void reviewChangeRequest(String(r.id), false)}
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            className="button button-small button-red"
                            onClick={() => void reviewChangeRequest(String(r.id), true)}
                          >
                            Approve
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="dashboard-muted">No profile correction requests right now.</p>
                )}
              </div>

              <PortfolioManager />
            </div>
          )}

          {!loading && section === 'invitations' && (
            <div className="eco-panel-stack">
              <div className="eco-card">
                <span className="panel-label">INVITE NEW MEMBER</span>
                <p className="dashboard-muted" style={{ marginBottom: 18 }}>
                  Public self-registration is disabled. Creates one permanent Member ID, checks for duplicate emails before allocating IDs, and sends a verification link.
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
                        <option value="FOU">SLC-FOU-XXXX (Founder)</option>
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
                    {busy ? 'Creating Invitation…' : 'Create Invitation & Send Verification'}
                  </button>
                </form>
              </div>

              <div className="eco-card">
                <span className="panel-label">INVITATION HISTORY ({invitations.length})</span>
                {invitations.length ? (
                  invitations.map(inv => {
                    const invState = String(inv.state ?? '')
                    const canManage = invState === 'pending' || invState === 'email_verified' || invState === 'expired'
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
                        {canManage && (
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              disabled={busy}
                              className="button button-small button-outline"
                              onClick={() => void reconcileInvitation(String(inv.member_id))}
                            >
                              Reconcile
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              className="button button-small button-blue"
                              onClick={() => void resendInvitation(String(inv.id), String(inv.member_id))}
                            >
                              Resend
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              className="button button-small button-outline"
                              style={{ borderColor: 'rgba(255,31,56,0.55)', color: '#ff5a6d' }}
                              onClick={() => {
                                setRevokeTarget(inv)
                                clearNotices()
                              }}
                            >
                              <Ban size={13} /> Revoke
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
            </div>
          )}

          {!loading && section === 'id-studio' && (
            <div className="eco-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 18 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`button button-small ${studioMode === 'id' ? 'button-red' : 'button-outline'}`}
                    onClick={() => setStudioMode('id')}
                  >
                    CR80 ID Card Studio
                  </button>
                  <button
                    type="button"
                    className={`button button-small ${studioMode === 'certificate' ? 'button-red' : 'button-outline'}`}
                    onClick={() => setStudioMode('certificate')}
                  >
                    Certificate Design Studio
                  </button>
                </div>
                {studioMode === 'id' && founderCardPool.length > 0 && (
                  <select
                    value={currentCard?.member_id ?? ''}
                    onChange={e => setSelectedCardId(e.target.value)}
                    style={{ background: '#070c16', border: '1px solid rgba(168,187,214,0.28)', padding: '8px 12px', color: '#fff', fontSize: 13 }}
                  >
                    {founderCardPool.map(m => (
                      <option key={m.member_id} value={m.member_id}>
                        {m.member_id} — {m.full_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {studioMode === 'certificate' ? (
                <CertificateStudio
                  members={members.map(m => ({
                    member_id: m.member_id,
                    full_name: m.full_name,
                    designation: m.designation,
                  }))}
                />
              ) : currentCard ? (
                <IdCardStudio
                  member={currentCard}
                  onIssued={mode =>
                    setMessage(
                      `Exported ${mode === 'digital_pdf' ? 'Digital CR80 PDF' : '300 DPI Print-Ready PVC PDF'} for ${currentCard.member_id}.`,
                    )
                  }
                />
              ) : (
                <p className="dashboard-muted">
                  No canonical database member records loaded yet. Only registered database members receive official ID cards.
                </p>
              )}
            </div>
          )}

          {!loading && section === 'learners' && (
            <>
              <LearnerManager />
              <PlanRequestsPanel />
            </>
          )}

          {!loading && section === 'settings' && (
            <div className="eco-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                <span className="panel-label" style={{ margin: 0 }}>ORGANIZATION SETTINGS</span>
                {orgSavedAt && (
                  <span style={{ fontSize: 11.5, color: '#8d99ad', fontFamily: 'var(--mono)' }}>
                    Last saved {new Date(orgSavedAt).toLocaleString()}
                  </span>
                )}
              </div>
              <p className="dashboard-muted" style={{ marginBottom: 18 }}>
                Persisted through the existing organization template record (<code>id_card_templates</code>). Updates apply cleanly to the locked CR80 card and official records without adding database tables.
              </p>
              <form onSubmit={saveOrganizationSettings}>
                <div className="form-grid">
                  <label className="form-field">
                    <span>Official Organization Name</span>
                    <input
                      required
                      value={orgSettings.organizationName}
                      onChange={e => setOrgSettings(s => ({ ...s, organizationName: e.target.value }))}
                    />
                  </label>
                  <label className="form-field">
                    <span>Official Contact Email</span>
                    <input
                      type="email"
                      placeholder="Optional public contact email"
                      value={orgSettings.contactEmail}
                      onChange={e => setOrgSettings(s => ({ ...s, contactEmail: e.target.value }))}
                    />
                  </label>
                  <label className="form-field">
                    <span>Official Motto</span>
                    <input
                      required
                      value={orgSettings.motto}
                      onChange={e => setOrgSettings(s => ({ ...s, motto: e.target.value }))}
                    />
                  </label>
                  <label className="form-field">
                    <span>Secondary Phrase</span>
                    <input
                      required
                      value={orgSettings.secondaryPhrase}
                      onChange={e => setOrgSettings(s => ({ ...s, secondaryPhrase: e.target.value }))}
                    />
                  </label>
                  <label className="form-field">
                    <span>Official Website URL</span>
                    <input
                      type="url"
                      required
                      value={orgSettings.website}
                      onChange={e => setOrgSettings(s => ({ ...s, website: e.target.value }))}
                    />
                  </label>
                  <label className="form-field">
                    <span>Location Line</span>
                    <input
                      required
                      value={orgSettings.locationText}
                      onChange={e => setOrgSettings(s => ({ ...s, locationText: e.target.value }))}
                    />
                  </label>
                </div>
                <label className="form-field motivation-field">
                  <span>Approved Organization Details</span>
                  <textarea
                    rows={3}
                    value={orgSettings.organizationDetails}
                    onChange={e => setOrgSettings(s => ({ ...s, organizationDetails: e.target.value }))}
                  />
                </label>
                <button type="submit" className="button button-red" disabled={busy}>
                  <Save size={14} /> {busy ? 'Saving…' : 'Save Organization Settings'}
                </button>
              </form>
            </div>
          )}

          {!loading && section === 'security' && (
            <div className="eco-panel-stack">
              <div className="eco-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  <span className="panel-label" style={{ margin: 0 }}>SYSTEM SECURITY STATUS</span>
                  <Link to="/verify" className="button button-small button-blue">
                    Open Live Verifier
                  </Link>
                </div>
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
                    <b>ENABLED</b>
                  </p>
                </div>
                <p className="dashboard-muted" style={{ marginTop: 14, fontSize: 12.5 }}>
                  <Activity size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Per-user login history is not currently stored in a database table; view Auth sign-ins directly in Supabase Dashboard → Authentication → Logs.
                </p>
              </div>

              <div className="eco-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                  <button
                    type="button"
                    className={`button button-small ${securityTab === 'audit' ? 'button-red' : 'button-outline'}`}
                    onClick={() => setSecurityTab('audit')}
                  >
                    Admin Audit Logs ({auditLogs.length})
                  </button>
                  <button
                    type="button"
                    className={`button button-small ${securityTab === 'verify' ? 'button-red' : 'button-outline'}`}
                    onClick={() => setSecurityTab('verify')}
                  >
                    Verification Events ({verifyLogs.length})
                  </button>
                  <button
                    type="button"
                    className={`button button-small ${securityTab === 'email' ? 'button-red' : 'button-outline'}`}
                    onClick={() => setSecurityTab('email')}
                  >
                    Email Delivery Logs ({emailLogs.length})
                  </button>
                </div>

                {securityTab === 'audit' &&
                  (auditLogs.length ? (
                    auditLogs.map(log => (
                      <div className="audit-row" key={String(log.id)}>
                        <span>{new Date(String(log.created_at)).toLocaleString()}</span>
                        <b>{String(log.action).replaceAll('_', ' ')}</b>
                        <span>{String(log.entity_id ?? log.entity_type)}</span>
                      </div>
                    ))
                  ) : (
                    <p className="dashboard-muted">No administrator audit entries recorded yet.</p>
                  ))}

                {securityTab === 'verify' &&
                  (verifyLogs.length ? (
                    verifyLogs.map(log => (
                      <div className="audit-row" key={String(log.id)}>
                        <span>{new Date(String(log.checked_at)).toLocaleString()}</span>
                        <b>{String(log.result)}</b>
                        <span>{String(log.member_id ?? 'Unmatched token')}</span>
                      </div>
                    ))
                  ) : (
                    <p className="dashboard-muted">No verification checks recorded yet.</p>
                  ))}

                {securityTab === 'email' &&
                  (emailLogs.length ? (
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
                  ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {revokeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm invitation revocation"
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
          <div className="eco-card" style={{ width: 'min(460px, 100%)', borderColor: '#ff1f38' }}>
            <span className="panel-label" style={{ color: '#ff5a6d' }}>
              REVOKE INVITATION
            </span>
            <h2 style={{ margin: '0 0 10px', fontFamily: 'var(--display)', fontSize: 22 }}>
              Revoke {String(revokeTarget.member_id)}?
            </h2>
            <p className="dashboard-muted" style={{ marginBottom: 18 }}>
              This permanently revokes the invitation for <b>{String(revokeTarget.full_name)}</b> (<b>{String(revokeTarget.member_id)}</b>) and clears its OTP/expiry so it can never be reused. The reserved Member ID remains permanently retired.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="button button-small button-outline"
                disabled={busy}
                onClick={() => setRevokeTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-small button-red"
                disabled={busy}
                onClick={() => void confirmRevokeInvitation()}
              >
                {busy ? 'Revoking…' : 'Revoke Invitation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {skillsTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit member designation and skills display text"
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
          <div className="eco-card" style={{ width: 'min(480px, 100%)', borderColor: '#1b7eff' }}>
            <span className="panel-label" style={{ color: '#5ec2ff' }}>
              EDIT MEMBER IDENTITY · {skillsTarget.member_id}
            </span>
            <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--display)', fontSize: 20 }}>
              {skillsTarget.full_name}
            </h2>
            <p className="dashboard-muted" style={{ marginBottom: 14 }}>
              Updates reflect across the public team directory, member portfolio, Member Portal, ID Card Studio preview, and exported PDFs.
            </p>
            <label className="form-field" style={{ marginBottom: 14 }}>
              <span>Professional Designation</span>
              <input
                value={designationInput}
                onChange={e => setDesignationInput(e.target.value)}
                placeholder="e.g. Cybersecurity Associate"
                autoFocus
                style={{ width: '100%', background: '#070c16', border: '1px solid rgba(168,187,214,0.28)', padding: '9px 11px', color: '#fff', fontSize: 13.5 }}
              />
            </label>
            <label className="form-field" style={{ marginBottom: 16 }}>
              <span>Skills Display Text</span>
              <input
                value={skillsDisplayText}
                onChange={e => setSkillsDisplayText(e.target.value)}
                placeholder="Enter custom text (optional)"
                style={{ width: '100%', background: '#070c16', border: '1px solid rgba(168,187,214,0.28)', padding: '9px 11px', color: '#fff', fontSize: 13.5 }}
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="text-button"
                disabled={busy || !skillsDisplayText}
                onClick={() => setSkillsDisplayText('')}
              >
                Clear Skills Text
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="button button-small button-outline"
                  disabled={busy}
                  onClick={() => setSkillsTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="button button-small button-red"
                  disabled={busy || !designationInput.trim()}
                  onClick={() => void saveMemberSkills()}
                >
                  {busy ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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

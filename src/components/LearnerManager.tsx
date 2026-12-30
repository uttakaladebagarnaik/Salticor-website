import { useEffect, useMemo, useState } from 'react'
import {
  Award,
  Ban,
  Check,
  CreditCard,
  ExternalLink,
  Eye,
  GraduationCap,
  Loader2,
  Mail,
  Palette,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { supabase } from '../supabase'
import { LearnerStudio } from './LearnerStudio'
import { LearnerExamManager } from './LearnerExamManager'
import {
  DEFAULT_LEARNER_STUDIO_CONFIG,
  downloadLearnerCertificatePdf,
  downloadLearnerIdCardPdf,
  downloadLearnerIdCardPvcPdf,
  type LearnerCredentialData,
  type LearnerStudioConfig,
} from '../lib/learnerCredentials'

type ApplicationRow = {
  id: string
  full_name: string
  email: string
  contact_number: string | null
  college: string
  course: string
  current_year: string
  technical_interests: string[] | null
  skills: string[] | null
  github_url: string | null
  linkedin_url: string | null
  motivation: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  reviewed_at: string | null
}

type LearnerRow = LearnerCredentialData & {
  id: string
  application_id: string
  email: string
  contact_number: string | null
  revoked_at: string | null
  revoked_reason: string | null
  mail_sent_at?: string | null
  score_percentage?: number | null
}

type HistoryRow = {
  id: string
  application_id: string
  action: string
  notes: string | null
  created_at: string
}

export function LearnerManager() {
  const [applications, setApplications] = useState<ApplicationRow[]>([])
  const [learners, setLearners] = useState<LearnerRow[]>([])
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [subTab, setSubTab] = useState<'applications' | 'studio' | 'exams'>('applications')
  const [studioConfig, setStudioConfig] = useState<LearnerStudioConfig>(DEFAULT_LEARNER_STUDIO_CONFIG)
  const [loading, setLoading] = useState(true)
  const [migrationMissing, setMigrationMissing] = useState(false)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'mail_pending'>('approved')
  const [selectedApp, setSelectedApp] = useState<ApplicationRow | null>(null)
  const [reviewNotes, setReviewNotes] = useState('')
  const [revokeTarget, setRevokeTarget] = useState<LearnerRow | null>(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'application' | 'learner'; id: string; label: string } | null>(null)
  const [localPhotos, setLocalPhotos] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  // Stores raw ~244-bit verification tokens (two UUIDv4 values) returned ONCE from approve / rotate RPCs (never persisted in DB)
  const [issuedTokens, setIssuedTokens] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const loadAll = async () => {
    if (!supabase) {
      setErrorMsg('Supabase is not connected.')
      setLoading(false)
      return
    }
    setLoading(true)
    setErrorMsg('')
    const appsRes = await supabase
      .from('membership_applications')
      .select('*')
      .order('created_at', { ascending: false })

    if (appsRes.error) {
      setErrorMsg(`Failed to load applications: ${appsRes.error.message}`)
    } else {
      setApplications((appsRes.data as ApplicationRow[]) ?? [])
    }

    const [lrnRes, histRes] = await Promise.all([
      supabase
        .from('learners')
        .select('id,learner_id,application_id,full_name,email,contact_number,college,course,current_year,technical_interests,skills,github_url,linkedin_url,status,welcome_certificate_id,issued_at,revoked_at,revoked_reason,mail_sent_at,subtrack,level,score_percentage,photo_data_url')
        .order('issued_at', { ascending: false }),
      supabase.from('learner_application_history').select('id,application_id,action,notes,created_at').order('created_at', { ascending: false }),
    ])

    if (lrnRes.error) {
      if (lrnRes.error.message.includes('learners') || lrnRes.error.code === '42P01' || lrnRes.error.code === 'PGRST205') {
        setMigrationMissing(true)
      } else {
        setErrorMsg(`Failed to load learners: ${lrnRes.error.message}`)
      }
    } else {
      setMigrationMissing(false)
      setLearners((lrnRes.data as LearnerRow[]) ?? [])
    }

    if (!histRes.error && histRes.data) {
      setHistory(histRes.data as HistoryRow[])
    }

    // Load separate learner_studio config from id_card_templates (never touches core member templates)
    const { data: tplRows } = await supabase
      .from('id_card_templates')
      .select('config')
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(1)
    const cfg = (tplRows?.[0] as { config?: Record<string, unknown> } | undefined)?.config
    const savedStudio = cfg?.learner_studio as Partial<LearnerStudioConfig> | undefined
    if (savedStudio) {
      const nextStudio: LearnerStudioConfig = { ...DEFAULT_LEARNER_STUDIO_CONFIG, ...savedStudio }
      if (savedStudio.signaturePath) {
        const pub = supabase.storage.from('member-avatars').getPublicUrl(savedStudio.signaturePath).data.publicUrl
        nextStudio.signatureUrl = `${pub}${pub.includes('?') ? '&' : '?'}v=${Date.now()}`
      }
      if (savedStudio.departmentLeads) {
        const leads = { ...savedStudio.departmentLeads }
        for (const [key, lead] of Object.entries(leads)) {
          if (lead?.signaturePath) {
            const lpub = supabase.storage.from('member-avatars').getPublicUrl(lead.signaturePath).data.publicUrl
            leads[key] = { ...lead, signatureUrl: `${lpub}${lpub.includes('?') ? '&' : '?'}v=${Date.now()}` }
          }
        }
        nextStudio.departmentLeads = leads
      }
      setStudioConfig(nextStudio)
    }

    setLoading(false)
  }

  useEffect(() => {
    void loadAll()
  }, [])

  const learnerByAppId = useMemo(() => {
    const map = new Map<string, LearnerRow>()
    for (const l of learners) map.set(l.application_id, l)
    return map
  }, [learners])

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase()
    return applications.filter(app => {
      const lrn = learnerByAppId.get(app.id)
      if (statusFilter === 'mail_pending') {
        if (app.status !== 'approved' || !lrn || lrn.status === 'revoked' || Boolean(lrn.mail_sent_at)) return false
      } else if (statusFilter !== 'all' && app.status !== statusFilter) {
        return false
      }
      if (!q) return true
      return (
        app.full_name.toLowerCase().includes(q) ||
        app.email.toLowerCase().includes(q) ||
        app.college.toLowerCase().includes(q) ||
        app.course.toLowerCase().includes(q) ||
        (lrn?.learner_id.toLowerCase().includes(q) ?? false)
      )
    })
  }, [applications, statusFilter, query, learnerByAppId])

  const reviewApplication = async (app: ApplicationRow, action: 'approve' | 'reject') => {
    if (!supabase) return
    setBusyId(app.id)
    setErrorMsg('')
    setMessage('')
    try {
      const { data, error } = await supabase.rpc('admin_review_learner_application', {
        p_application_id: app.id,
        p_action: action,
        p_notes: reviewNotes.trim() || null,
      })
      if (error) {
        setErrorMsg(error.message)
        return
      }
      if (action === 'approve') {
        const res = data as { learner_id?: string; welcome_certificate_id?: string; verification_token?: string } | null
        if (res?.learner_id && res?.verification_token) {
          setIssuedTokens(prev => ({ ...prev, [res.learner_id!]: res.verification_token! }))
        }
        setMessage(
          `Approved ${app.full_name} as SALTICOR Learner (${res?.learner_id ?? 'SLC-LRN'}). Welcome Certificate ID: ${res?.welcome_certificate_id ?? 'assigned'}. Download their ID card & welcome certificate now while the QR token is active in this session.`,
        )
      } else {
        setMessage(`Rejected application for ${app.full_name}.`)
      }
      setReviewNotes('')
      setSelectedApp(null)
      await loadAll()
    } finally {
      setBusyId(null)
    }
  }

  const revokeCredential = async () => {
    if (!supabase || !revokeTarget) return
    setBusyId(revokeTarget.learner_id)
    setErrorMsg('')
    setMessage('')
    try {
      const { error } = await supabase.rpc('admin_revoke_learner_credential', {
        p_learner_id: revokeTarget.learner_id,
        p_reason: revokeReason.trim() || 'Revoked by administrator',
      })
      if (error) {
        setErrorMsg(error.message)
        return
      }
      setMessage(`Revoked learner credential ${revokeTarget.learner_id}.`)
      setRevokeTarget(null)
      setRevokeReason('')
      await loadAll()
    } finally {
      setBusyId(null)
    }
  }

  const ensureVerificationToken = async (learner: LearnerRow): Promise<string | null> => {
    const existing = issuedTokens[learner.learner_id]
    if (existing) return existing
    if (!supabase) return null
    const { data, error } = await supabase.rpc('admin_rotate_learner_verification_token', {
      p_learner_id: learner.learner_id,
    })
    if (error) {
      setErrorMsg(`Could not issue QR verification token: ${error.message}`)
      return null
    }
    const token = ((data as { verification_token?: string } | null)?.verification_token ?? '').trim().toLowerCase()
    if (!/^[0-9a-f]{64}$/.test(token)) {
      setErrorMsg('Server did not return a valid 64-character hex verification token. Please click Rotate QR and verify migrations are applied.')
      return null
    }
    setIssuedTokens(prev => ({ ...prev, [learner.learner_id]: token }))
    return token
  }

  const handleRotateToken = async (learner: LearnerRow) => {
    setBusyId(`rot-${learner.learner_id}`)
    setErrorMsg('')
    setMessage('')
    try {
      const { data, error } = await supabase!.rpc('admin_rotate_learner_verification_token', {
        p_learner_id: learner.learner_id,
      })
      if (error) {
        setErrorMsg(`Token rotation failed: ${error.message}`)
        return
      }
      const token = (data as { verification_token?: string } | null)?.verification_token
      if (token) {
        setIssuedTokens(prev => ({ ...prev, [learner.learner_id]: token }))
        setMessage(`Rotated opaque QR verification token for ${learner.learner_id}. Previous QR links are now invalid.`)
      }
    } finally {
      setBusyId(null)
    }
  }

  const withPhoto = (learner: LearnerRow, token: string): LearnerCredentialData => ({
    ...learner,
    verification_token: token,
    photo_data_url: localPhotos[learner.learner_id] || learner.photo_data_url || null,
  })

  const handlePickLocalPhoto = (learnerId: string, file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Only PNG, JPEG, or WebP images are permitted.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLocalPhotos(prev => ({ ...prev, [learnerId]: reader.result as string }))
      }
    }
    reader.readAsDataURL(file)
  }

  const handlePermanentDelete = async () => {
    if (!supabase || !deleteTarget) return
    setBusyId(`del-${deleteTarget.id}`)
    setErrorMsg('')
    setMessage('')
    try {
      const { error } = await supabase.rpc('admin_delete_learner_record', {
        p_record_kind: deleteTarget.kind,
        p_record_id: deleteTarget.id,
      })
      if (error) {
        setErrorMsg(`Permanent delete failed: ${error.message}`)
        return
      }
      if (deleteTarget.kind === 'learner') {
        const target = learners.find(l => l.id === deleteTarget.id)
        setLearners(prev => prev.filter(l => l.id !== deleteTarget.id))
        if (target) setApplications(prev => prev.filter(a => a.id !== target.application_id))
      } else {
        setApplications(prev => prev.filter(a => a.id !== deleteTarget.id))
        setLearners(prev => prev.filter(l => l.application_id !== deleteTarget.id))
      }
      setMessage(`Permanently deleted ${deleteTarget.label}.`)
      setDeleteTarget(null)
    } finally {
      setBusyId(null)
    }
  }

  const handleDownloadId = async (learner: LearnerRow) => {
    setBusyId(`id-${learner.learner_id}`)
    setErrorMsg('')
    setMessage('')
    try {
      const token = await ensureVerificationToken(learner)
      if (!token) return
      const filename = await downloadLearnerIdCardPdf(withPhoto(learner, token), studioConfig)
      setMessage(`Downloaded ${filename} with secure opaque QR token.`)
    } catch (err) {
      setErrorMsg(`Learner ID card download failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setBusyId(null)
    }
  }

  const handleDownloadPvc = async (learner: LearnerRow) => {
    setBusyId(`pvc-${learner.learner_id}`)
    setErrorMsg('')
    setMessage('')
    try {
      const token = await ensureVerificationToken(learner)
      if (!token) return
      const filename = await downloadLearnerIdCardPvcPdf(withPhoto(learner, token), studioConfig)
      setMessage(`Downloaded ${filename} (A4 · exact 85.6 × 54.0 mm with crop marks).`)
    } catch (err) {
      setErrorMsg(`Learner PVC PDF download failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setBusyId(null)
    }
  }

  const handleDownloadCert = async (learner: LearnerRow) => {
    setBusyId(`cert-${learner.learner_id}`)
    setErrorMsg('')
    setMessage('')
    try {
      const token = await ensureVerificationToken(learner)
      if (!token) return
      const filename = await downloadLearnerCertificatePdf(withPhoto(learner, token), studioConfig)
      setMessage(`Downloaded ${filename} with secure opaque QR token.`)
    } catch (err) {
      setErrorMsg(`Welcome certificate download failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setBusyId(null)
    }
  }

  const handleSendToMail = async (learner: LearnerRow) => {
    setBusyId(`mail-${learner.learner_id}`)
    setErrorMsg('')
    setMessage('')
    try {
      const token = await ensureVerificationToken(learner)
      if (!token) return
      const subjectData = withPhoto(learner, token)
      await downloadLearnerIdCardPdf(subjectData, studioConfig)
      await downloadLearnerCertificatePdf(subjectData, studioConfig)

      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://salticor-website.uttakaladeba-codes.workers.dev'
      const verifyUrl = `${origin.replace(/\/+$/, '')}/verify-learner/${encodeURIComponent(token)}?view=certificate`
      const mailSubject = `Congratulations from SALTICOR — Your Verified Learner ID & Certificate (${learner.learner_id})`
      const mailBody = [
        `Hi ${learner.full_name},`,
        '',
        'Congratulations! You have been approved as a Verified Learner at SALTICOR — The Cyber Spider.',
        '',
        `• Learner ID: ${learner.learner_id}`,
        `• Certificate ID: ${learner.welcome_certificate_id}`,
        `• Track / Course: ${learner.course} (${learner.current_year})`,
        `• Public Verification Link: ${verifyUrl}`,
        '',
        'Your Learner ID Card PDF and Welcome Certificate PDF are attached to this email.',
        '',
        'Disclaimer: Organizer-issued credential by SALTICOR. Not a government-registered or accredited academic qualification.',
        '',
        'Regards,',
        studioConfig.signerName,
        studioConfig.signerTitle,
        'SALTICOR — The Cyber Spider',
      ].join('\n')

      const mailto = `mailto:${encodeURIComponent(learner.email)}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`
      window.location.href = mailto

      // Immediately mark mail_sent_at in DB & update local state so Mail Pending counter decrements
      if (supabase) {
        const { error: mailErr } = await supabase.rpc('admin_set_learner_mail_status', {
          p_learner_id: learner.learner_id,
          p_sent: true,
        })
        if (!mailErr) {
          const nowIso = new Date().toISOString()
          setLearners(prev => prev.map(l => (l.learner_id === learner.learner_id ? { ...l, mail_sent_at: nowIso } : l)))
        }
      }
      setMessage('PDFs downloaded — attach them in Outlook/Mail and click Send.')
    } catch (err) {
      setErrorMsg(`Send to Mail failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleMailStatus = async (learner: LearnerRow, sent: boolean) => {
    if (!supabase) return
    setBusyId(`ms-${learner.learner_id}`)
    setErrorMsg('')
    try {
      const { error } = await supabase.rpc('admin_set_learner_mail_status', {
        p_learner_id: learner.learner_id,
        p_sent: sent,
      })
      if (error) {
        setErrorMsg(`Could not update mail status: ${error.message}`)
        return
      }
      const nextVal = sent ? new Date().toISOString() : null
      setLearners(prev => prev.map(l => (l.learner_id === learner.learner_id ? { ...l, mail_sent_at: nextVal } : l)))
      setMessage(sent ? `Marked ${learner.learner_id} as Mailed.` : `Reset ${learner.learner_id} to Mail Pending.`)
    } finally {
      setBusyId(null)
    }
  }

  const verifiedLearners = learners.filter(l => l.status !== 'revoked')
  const mailPendingCount = verifiedLearners.filter(l => !l.mail_sent_at).length
  const mailedCount = verifiedLearners.filter(l => Boolean(l.mail_sent_at)).length

  return (
    <div className="eco-panel-stack">
      {/* Sub-tab switcher: Applications & Credentials | ID & Certificate Studio */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <button
          type="button"
          className={`button button-small ${subTab === 'applications' ? 'button-red' : 'button-outline'}`}
          onClick={() => setSubTab('applications')}
        >
          <GraduationCap size={14} /> Applications &amp; Credentials
        </button>
        <button
          type="button"
          className={`button button-small ${subTab === 'studio' ? 'button-red' : 'button-outline'}`}
          onClick={() => setSubTab('studio')}
        >
          <Palette size={14} /> ID &amp; Certificate Studio
        </button>
        <button
          type="button"
          className={`button button-small ${subTab === 'exams' ? 'button-red' : 'button-outline'}`}
          onClick={() => setSubTab('exams')}
        >
          <Award size={14} /> Exam Manager
        </button>
      </div>

      {subTab === 'studio' ? (
        <LearnerStudio
          learners={learners}
          studio={studioConfig}
          onStudioChange={setStudioConfig}
          onEnsureToken={l => ensureVerificationToken(l as LearnerRow)}
        />
      ) : subTab === 'exams' ? (
        <LearnerExamManager />
      ) : (
        <>
          <div className="admin-stats">
            <button
              type="button"
              onClick={() => setStatusFilter('mail_pending')}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                background: statusFilter === 'mail_pending' ? 'rgba(255,46,68,0.16)' : '#060a13',
                border: statusFilter === 'mail_pending' ? '1.5px solid #ff2e44' : '1px solid rgba(255,46,68,0.45)',
              }}
            >
              <span style={{ color: '#ff5d73' }}>MAIL PENDING</span>
              <b>{mailPendingCount}</b>
              <small>Click to filter unmailed learners</small>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('approved')}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                background: statusFilter === 'approved' ? 'rgba(255,255,255,0.06)' : '#060a13',
                border: statusFilter === 'approved' ? '1.5px solid #eef3fa' : '1px solid var(--line)',
              }}
            >
              <span>VERIFIED LEARNERS</span>
              <b>{verifiedLearners.length}</b>
              <small>Passed 70%+ / Approved</small>
            </button>
            <div>
              <span>MAILED</span>
              <b>{mailedCount}</b>
              <small>Credentials sent via Mail</small>
            </div>
          </div>

      {migrationMissing && (
        <div className="form-error" role="alert">
          Learner database table (<code>public.learners</code>) is not yet applied in Supabase. Review and run{' '}
          <code>supabase/migrations/202612280001_learner_management.sql</code> in Supabase SQL Editor to enable
          approvals, unique <code>SLC-LRN-XXXX</code> IDs, credential revocation, and public verification.
          Submitted applications are still visible below.
        </div>
      )}

      {errorMsg && <div className="form-error" role="alert">{errorMsg}</div>}
      {message && (
        <div className="success-inline" role="status">
          <Check size={14} /> {message}
        </div>
      )}

      <div className="eco-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="panel-label" style={{ margin: 0 }}>
            <GraduationCap size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            LEARNER APPLICATIONS &amp; CREDENTIALS
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: '#9bb2cf' }} />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search name, email, college, ID…"
                style={{ padding: '7px 10px 7px 30px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
              />
            </div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as 'all' | 'pending' | 'approved' | 'rejected' | 'mail_pending')}
              style={{ padding: '7px 10px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
            >
              <option value="approved">Verified</option>
              <option value="mail_pending">Mail Pending</option>
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        <p className="dashboard-muted" style={{ marginTop: 0, marginBottom: 14, fontSize: 12.5 }}>
          Core team members (max 5) are managed strictly in <strong>Members</strong>. Public Join SALTICOR applicants
          become registered <strong>Learners</strong> (<code>SLC-LRN-XXXX</code>) only after Founder approval. Learner
          credentials are organizer-issued and do not grant core team or admin privileges.
        </p>

        {loading ? (
          <div className="loading-state">Loading applications…</div>
        ) : filteredApps.length === 0 ? (
          <p className="dashboard-muted">No matching applications found.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {filteredApps.map(app => {
              const learner = learnerByAppId.get(app.id)
              return (
                <div
                  key={app.id}
                  style={{
                    border: '1px solid var(--line)',
                    background: '#060a13',
                    padding: 14,
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <strong style={{ color: '#fff', fontSize: 15 }}>{app.full_name}</strong>
                      {learner && (
                        <span style={{ marginLeft: 8, color: '#5ec2ff', fontFamily: 'monospace', fontSize: 12 }}>
                          {learner.learner_id}
                        </span>
                      )}
                      <div style={{ color: '#9bb2cf', fontSize: 12.5 }}>
                        {app.email} · {app.college} · {app.course} ({app.current_year})
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontFamily: 'monospace',
                        textTransform: 'uppercase',
                        padding: '3px 8px',
                        border: '1px solid',
                        borderColor:
                          learner?.status === 'revoked'
                            ? '#ff475c'
                            : app.status === 'approved'
                            ? '#10e87a'
                            : app.status === 'rejected'
                            ? '#ff475c'
                            : '#f5b700',
                        color:
                          learner?.status === 'revoked'
                            ? '#ff475c'
                            : app.status === 'approved'
                            ? '#10e87a'
                            : app.status === 'rejected'
                            ? '#ff475c'
                            : '#f5b700',
                      }}
                    >
                      {learner?.status === 'revoked' ? 'CREDENTIAL REVOKED' : app.status === 'approved' ? 'VERIFIED' : app.status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="button button-small button-outline"
                      onClick={() => {
                        setSelectedApp(app)
                        setReviewNotes('')
                      }}
                    >
                      <Eye size={13} /> Details &amp; History
                    </button>

                    {app.status === 'pending' && !migrationMissing && (
                      <>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="button button-small button-blue"
                          onClick={() => void reviewApplication(app, 'approve')}
                        >
                          {busyId === app.id ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Approve Learner
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="button button-small button-outline"
                          onClick={() => void reviewApplication(app, 'reject')}
                        >
                          <X size={13} /> Reject
                        </button>
                      </>
                    )}

                    {learner && (
                      <>
                        <label className="text-button" style={{ cursor: 'pointer' }}>
                          <Upload size={13} /> {localPhotos[learner.learner_id] ? 'Photo Ready' : 'Pick Photo'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            hidden
                            onChange={e => {
                              handlePickLocalPhoto(learner.learner_id, e.target.files?.[0])
                              e.target.value = ''
                            }}
                          />
                        </label>
                        {localPhotos[learner.learner_id] && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => setLocalPhotos(prev => { const next = { ...prev }; delete next[learner.learner_id]; return next })}
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="button button-small button-blue"
                          onClick={() => void handleDownloadId(learner)}
                        >
                          {busyId === `id-${learner.learner_id}` ? <Loader2 size={13} className="spin" /> : <CreditCard size={13} />}
                          Learner ID PDF
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="button button-small button-outline"
                          onClick={() => void handleDownloadPvc(learner)}
                        >
                          {busyId === `pvc-${learner.learner_id}` ? <Loader2 size={13} className="spin" /> : <Printer size={13} />}
                          PVC Print PDF
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="button button-small button-red"
                          onClick={() => void handleDownloadCert(learner)}
                        >
                          {busyId === `cert-${learner.learner_id}` ? <Loader2 size={13} className="spin" /> : <Award size={13} />}
                          Welcome Cert PDF
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="button button-small button-outline"
                          onClick={() => void handleSendToMail(learner)}
                        >
                          {busyId === `mail-${learner.learner_id}` ? <Loader2 size={13} className="spin" /> : <Mail size={13} />}
                          Send to Mail
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="text-button"
                          onClick={() => void handleToggleMailStatus(learner, !learner.mail_sent_at)}
                        >
                          {learner.mail_sent_at ? 'Reset to Pending' : 'Mark as Mailed'}
                        </button>
                        {issuedTokens[learner.learner_id] && (
                          <a
                            className="text-button"
                            href={`/verify-learner/${encodeURIComponent(issuedTokens[learner.learner_id])}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink size={13} /> Verify Page
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={busyId !== null}
                          className="text-button"
                          onClick={() => void handleRotateToken(learner)}
                        >
                          <RefreshCw size={13} /> Rotate QR
                        </button>
                        {learner.status === 'active' && (
                          <button
                            type="button"
                            disabled={busyId !== null}
                            className="text-button"
                            style={{ color: '#ff5d73' }}
                            onClick={() => {
                              setRevokeTarget(learner)
                              setRevokeReason('')
                            }}
                          >
                            <Ban size={13} /> Revoke
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busyId !== null}
                      className="button button-small button-outline"
                      style={{ color: '#ff5d73', borderColor: 'rgba(255,46,68,0.45)', marginLeft: 'auto' }}
                      onClick={() =>
                        setDeleteTarget(
                          learner
                            ? { kind: 'learner', id: learner.id, label: `${learner.full_name} (${learner.learner_id})` }
                            : { kind: 'application', id: app.id, label: `${app.full_name} (application)` },
                        )
                      }
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Application Detail Modal */}
      {selectedApp && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(2,4,9,0.82)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div
            className="eco-card"
            style={{ width: '100%', maxWidth: 680, maxHeight: '88vh', overflowY: 'auto', position: 'relative' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="panel-label" style={{ margin: 0 }}>APPLICATION DETAIL</span>
              <button type="button" className="text-button" onClick={() => setSelectedApp(null)}>
                <X size={16} /> Close
              </button>
            </div>
            <h3 style={{ marginTop: 0, marginBottom: 8 }}>{selectedApp.full_name}</h3>
            <div style={{ display: 'grid', gap: 6, fontSize: 13.5, color: '#d7e4f5', marginBottom: 14 }}>
              <div><strong>Email:</strong> {selectedApp.email}</div>
              <div><strong>Contact:</strong> {selectedApp.contact_number || 'Not provided'}</div>
              <div><strong>Institution:</strong> {selectedApp.college}</div>
              <div><strong>Course / Dept:</strong> {selectedApp.course} · {selectedApp.current_year}</div>
              <div><strong>Technical Interests:</strong> {(selectedApp.technical_interests ?? []).join(', ') || 'None listed'}</div>
              <div><strong>Skills Being Learned:</strong> {(selectedApp.skills ?? []).join(', ') || 'None listed'}</div>
              <div><strong>GitHub:</strong> {selectedApp.github_url ? <a href={selectedApp.github_url} target="_blank" rel="noreferrer">{selectedApp.github_url}</a> : 'Not provided'}</div>
              <div><strong>LinkedIn:</strong> {selectedApp.linkedin_url ? <a href={selectedApp.linkedin_url} target="_blank" rel="noreferrer">{selectedApp.linkedin_url}</a> : 'Not provided'}</div>
              <div><strong>Submitted:</strong> {new Date(selectedApp.created_at).toLocaleString()}</div>
              <div><strong>Status:</strong> {selectedApp.status.toUpperCase()}</div>
              <div style={{ marginTop: 6 }}>
                <strong>Motivation:</strong>
                <p style={{ margin: '4px 0 0', color: '#b7c9e2' }}>{selectedApp.motivation}</p>
              </div>
            </div>

            {selectedApp.status === 'pending' && !migrationMissing && (
              <div style={{ marginBottom: 16 }}>
                <label className="form-field">
                  <span>Review notes (optional)</span>
                  <textarea
                    rows={2}
                    value={reviewNotes}
                    onChange={e => setReviewNotes(e.target.value)}
                    placeholder="Internal review note…"
                  />
                </label>
                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    className="button button-small button-blue"
                    onClick={() => void reviewApplication(selectedApp, 'approve')}
                  >
                    <Check size={14} /> Approve as Learner
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    className="button button-small button-outline"
                    onClick={() => void reviewApplication(selectedApp, 'reject')}
                  >
                    <X size={14} /> Reject Application
                  </button>
                </div>
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
              <span className="panel-label">APPLICATION HISTORY</span>
              {history.filter(h => h.application_id === selectedApp.id).length === 0 ? (
                <p className="dashboard-muted" style={{ fontSize: 12.5 }}>
                  Submitted on {new Date(selectedApp.created_at).toLocaleString()}. No further review actions logged yet.
                </p>
              ) : (
                history
                  .filter(h => h.application_id === selectedApp.id)
                  .map(h => (
                    <div className="audit-row" key={h.id}>
                      <span>{new Date(h.created_at).toLocaleString()}</span>
                      <b>{h.action.toUpperCase()}</b>
                      <small>{h.notes || ''}</small>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Revoke Credential Confirmation Modal */}
      {revokeTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 85,
            background: 'rgba(2,4,9,0.82)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div className="eco-card" style={{ width: '100%', maxWidth: 460 }}>
            <span className="panel-label">REVOKE LEARNER CREDENTIAL</span>
            <p className="dashboard-muted">
              Revoking <strong>{revokeTarget.learner_id}</strong> ({revokeTarget.full_name}) immediately marks their
              public verification status as <strong>REVOKED</strong>.
            </p>
            <label className="form-field">
              <span>Reason for revocation</span>
              <input
                value={revokeReason}
                onChange={e => setRevokeReason(e.target.value)}
                placeholder="e.g. Issued in error"
              />
            </label>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button
                type="button"
                disabled={busyId !== null}
                className="button button-small button-red"
                onClick={() => void revokeCredential()}
              >
                <Ban size={13} /> Confirm Revoke
              </button>
              <button type="button" className="button button-small button-outline" onClick={() => setRevokeTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Permanent Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(2,4,9,0.85)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
        >
          <div className="eco-card" style={{ width: '100%', maxWidth: 460, border: '1.5px solid #ff2e44' }}>
            <span className="panel-label" style={{ color: '#ff5d73' }}>PERMANENT DELETE</span>
            <p className="dashboard-muted">
              Permanently delete <strong>{deleteTarget.label}</strong> from the database? This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button type="button" className="button button-small button-outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                className="button button-small button-red"
                onClick={() => void handlePermanentDelete()}
              >
                <Trash2 size={13} /> Confirm Permanent Delete
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  )
}

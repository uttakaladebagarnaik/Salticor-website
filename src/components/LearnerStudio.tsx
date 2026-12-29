import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Award, Check, CreditCard, Download, Loader2, Printer, Save, Trash2, Upload } from 'lucide-react'
import { supabase } from '../supabase'
import {
  DEFAULT_LEARNER_STUDIO_CONFIG,
  LEARNER_DEPARTMENTS,
  downloadLearnerCertificatePdf,
  downloadLearnerIdCardPdf,
  downloadLearnerIdCardPvcPdf,
  renderLearnerCertificate,
  renderLearnerIdBack,
  renderLearnerIdFront,
  type DepartmentLeadSignature,
  type LearnerCredentialData,
  type LearnerStudioConfig,
} from '../lib/learnerCredentials'

const STORAGE_BUCKET = 'member-avatars'
const ALLOWED_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}
const MAX_SIG_BYTES = 5 * 1024 * 1024

const SAMPLE_LEARNER: LearnerCredentialData = {
  learner_id: 'SLC-LRN-0001',
  full_name: 'Aarav Senapati',
  college: 'Sample Institute of Technology, Bhubaneswar',
  course: 'Computer Science & Cybersecurity',
  current_year: '2nd Year',
  welcome_certificate_id: 'SLC-CERT-LRN-0001',
  issued_at: new Date().toISOString().slice(0, 10),
  status: 'active',
}

export function LearnerStudio({
  learners,
  studio,
  onStudioChange,
  onEnsureToken,
}: {
  learners: LearnerCredentialData[]
  studio: LearnerStudioConfig
  onStudioChange: (next: LearnerStudioConfig) => void
  onEnsureToken: (learner: LearnerCredentialData) => Promise<string | null>
}) {
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const certCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const [selectedId, setSelectedId] = useState<string>('__sample__')
  const [leadDept, setLeadDept] = useState<string>('cybersecurity')
  const [testLocalPhoto, setTestLocalPhoto] = useState<string | null>(null)
  const [draft, setDraft] = useState<LearnerStudioConfig>(studio)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState<'id' | 'pvc' | 'cert' | null>(null)
  const [message, setMessage] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    setDraft(studio)
  }, [studio])

  const baseLearner: LearnerCredentialData =
    selectedId === '__sample__'
      ? SAMPLE_LEARNER
      : learners.find(l => l.learner_id === selectedId) ?? SAMPLE_LEARNER
  const selectedLearner: LearnerCredentialData = testLocalPhoto
    ? { ...baseLearner, photo_data_url: testLocalPhoto }
    : baseLearner

  const isSample = selectedId === '__sample__'

  // Live previews
  useEffect(() => {
    if (frontCanvasRef.current) {
      void renderLearnerIdFront(frontCanvasRef.current, selectedLearner, draft, true)
    }
    if (backCanvasRef.current) {
      void renderLearnerIdBack(backCanvasRef.current, selectedLearner, draft)
    }
    if (certCanvasRef.current) {
      void renderLearnerCertificate(certCanvasRef.current, selectedLearner, draft, true)
    }
  }, [selectedLearner, draft])

  // Persist strictly inside id_card_templates.config.learner_studio (core member keys untouched!)
  const persistStudio = async (next: LearnerStudioConfig, successText: string) => {
    if (!supabase) {
      setErrorMsg('Supabase is not connected.')
      return false
    }
    setSaving(true)
    setErrorMsg('')
    setMessage('')
    try {
      const { data: existing, error: fetchErr } = await supabase
        .from('id_card_templates')
        .select('id,config')
        .order('is_default', { ascending: false })
        .order('updated_at', { ascending: false })
        .limit(1)
      if (fetchErr) {
        setErrorMsg(`Could not read template configuration: ${fetchErr.message}`)
        return false
      }
      const row = existing?.[0] as { id: string; config?: Record<string, unknown> } | undefined
      const leadsPatch: Record<string, DepartmentLeadSignature> = {}
      for (const [k, v] of Object.entries(next.departmentLeads ?? {})) {
        leadsPatch[k] = {
          ...v,
          signatureUrl: v.signaturePath
            ? supabase.storage.from(STORAGE_BUCKET).getPublicUrl(v.signaturePath).data.publicUrl
            : v.signatureUrl.startsWith('https://')
            ? v.signatureUrl
            : '',
        }
      }
      const mergedConfig = {
        ...(row?.config ?? {}),
        learner_studio: {
          ...next,
          departmentLeads: leadsPatch,
          signatureUrl: next.signaturePath
            ? supabase.storage.from(STORAGE_BUCKET).getPublicUrl(next.signaturePath).data.publicUrl
            : next.signatureUrl.startsWith('https://')
            ? next.signatureUrl
            : '',
        },
      }

      if (row?.id) {
        const { error: updErr } = await supabase
          .from('id_card_templates')
          .update({ config: mergedConfig })
          .eq('id', row.id)
        if (updErr) {
          setErrorMsg(`Failed to save learner studio settings: ${updErr.message}`)
          return false
        }
      } else {
        const { error: insErr } = await supabase
          .from('id_card_templates')
          .insert({
            name: 'SALTICOR Default V3',
            schema_version: 1,
            config: mergedConfig,
            is_default: true,
          })
        if (insErr) {
          setErrorMsg(`Failed to create template record: ${insErr.message}`)
          return false
        }
      }

      onStudioChange(next)
      setMessage(successText)
      return true
    } finally {
      setSaving(false)
    }
  }

  const handlePickTestPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!ALLOWED_MIME[file.type]) {
      setErrorMsg('Only PNG, JPEG, or WebP images are permitted for preview.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setTestLocalPhoto(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleUploadSignature = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!ALLOWED_MIME[file.type]) {
      setErrorMsg('Only transparent PNG, JPEG, or WebP signature images are allowed.')
      return
    }
    if (file.size > MAX_SIG_BYTES) {
      setErrorMsg('Signature file exceeds the 5 MB limit.')
      return
    }
    if (!supabase) {
      setErrorMsg('Supabase is not connected.')
      return
    }
    setSaving(true)
    setErrorMsg('')
    setMessage('')
    try {
      const ext = ALLOWED_MIME[file.type]
      const path = `organization/learner-studio/signature.${ext}`
      const { error: upErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
      if (upErr) {
        setErrorMsg(`Signature upload failed: ${upErr.message}`)
        return
      }
      const pubUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl
      const next: LearnerStudioConfig = {
        ...draft,
        signaturePath: path,
        signatureUrl: `${pubUrl}${pubUrl.includes('?') ? '&' : '?'}v=${Date.now()}`,
      }
      setDraft(next)
      await persistStudio(next, 'Learner studio signature uploaded & saved permanently.')
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveSignature = async () => {
    const next: LearnerStudioConfig = { ...draft, signatureUrl: '', signaturePath: '' }
    setDraft(next)
    await persistStudio(next, 'Founder signature removed from learner credentials.')
  }

  const currentLead: DepartmentLeadSignature = draft.departmentLeads?.[leadDept] ?? {
    name: '',
    title: '',
    signatureUrl: '',
    signaturePath: '',
  }

  const updateLeadField = (patch: Partial<DepartmentLeadSignature>) => {
    setDraft(prev => ({
      ...prev,
      departmentLeads: {
        ...(prev.departmentLeads ?? {}),
        [leadDept]: { ...currentLead, ...patch },
      },
    }))
  }

  const handleUploadLeadSignature = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!ALLOWED_MIME[file.type]) { setErrorMsg('Only PNG, JPEG, or WebP images are allowed.'); return }
    if (file.size > MAX_SIG_BYTES) { setErrorMsg('Signature file exceeds 5 MB.'); return }
    if (!supabase) { setErrorMsg('Supabase is not connected.'); return }
    setSaving(true); setErrorMsg(''); setMessage('')
    try {
      const ext = ALLOWED_MIME[file.type]
      const path = `organization/learner-studio/lead-${leadDept}.${ext}`
      const { error: upErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
      if (upErr) { setErrorMsg(`Lead signature upload failed: ${upErr.message}`); return }
      const pubUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl
      const next: LearnerStudioConfig = {
        ...draft,
        departmentLeads: {
          ...(draft.departmentLeads ?? {}),
          [leadDept]: {
            ...currentLead,
            signaturePath: path,
            signatureUrl: `${pubUrl}${pubUrl.includes('?') ? '&' : '?'}v=${Date.now()}`,
          },
        },
      }
      setDraft(next)
      await persistStudio(next, `Department lead signature for ${leadDept} uploaded & saved.`)
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveLeadSignature = async () => {
    const next: LearnerStudioConfig = {
      ...draft,
      departmentLeads: {
        ...(draft.departmentLeads ?? {}),
        [leadDept]: { ...currentLead, signatureUrl: '', signaturePath: '' },
      },
    }
    setDraft(next)
    await persistStudio(next, `Removed department lead signature for ${leadDept}.`)
  }

  const handleExport = async (mode: 'id' | 'pvc' | 'cert') => {
    if (isSample) {
      setErrorMsg('Select an approved learner from the dropdown to export a real verifiable PDF.')
      return
    }
    setExporting(mode)
    setErrorMsg('')
    setMessage('')
    try {
      const token = await onEnsureToken(selectedLearner)
      if (!token) return
      const subject = { ...selectedLearner, verification_token: token }
      const file =
        mode === 'id'
          ? await downloadLearnerIdCardPdf(subject, draft)
          : mode === 'pvc'
          ? await downloadLearnerIdCardPvcPdf(subject, draft)
          : await downloadLearnerCertificatePdf(subject, draft)
      setMessage(`Downloaded ${file}`)
    } catch (err) {
      setErrorMsg(`PDF export failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="eco-panel-stack">
      <div className="eco-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="panel-label" style={{ margin: 0 }}>
            LEARNER ID &amp; CERTIFICATE STUDIO (SEPARATE FROM CORE MEMBER TEMPLATES)
          </span>
          <select
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
            style={{ padding: '7px 12px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
          >
            <option value="__sample__">Sample Preview (SLC-LRN-0001)</option>
            {learners.map(l => (
              <option key={l.learner_id} value={l.learner_id}>
                {l.full_name} ({l.learner_id})
              </option>
            ))}
          </select>
        </div>

        <p className="dashboard-muted" style={{ marginTop: 0, marginBottom: 14, fontSize: 12.5 }}>
          Persisted independently under <code>id_card_templates.config.learner_studio</code>. Core team ID Card &amp;
          Certificate templates are never modified.
        </p>

        {errorMsg && <div className="form-error" role="alert" style={{ marginBottom: 12 }}>{errorMsg}</div>}
        {message && (
          <div className="success-inline" role="status" style={{ marginBottom: 12 }}>
            <Check size={14} /> {message}
          </div>
        )}

        {/* Signature Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 16 }}>
          <label className="button button-small button-red" style={{ cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.6 : 1 }}>
            <Upload size={14} /> {draft.signatureUrl ? 'Replace Signature' : 'Upload Signature (PNG/JPG)'}
            <input type="file" disabled={saving} accept="image/png,image/jpeg,image/webp" hidden onChange={e => void handleUploadSignature(e)} />
          </label>
          {draft.signatureUrl && (
            <button type="button" disabled={saving} className="button button-small button-outline" onClick={() => void handleRemoveSignature()}>
              <Trash2 size={14} /> Remove Signature
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            className="button button-small button-blue"
            onClick={() => void persistStudio(draft, 'Learner studio labels saved permanently.')}
          >
            <Save size={14} /> {saving ? 'Saving…' : 'Save Studio Labels'}
          </button>
          <button
            type="button"
            disabled={saving}
            className="text-button"
            onClick={() => setDraft({ ...DEFAULT_LEARNER_STUDIO_CONFIG, signatureUrl: draft.signatureUrl, signaturePath: draft.signaturePath })}
          >
            Reset Labels
          </button>
          <label className="button button-small button-outline" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Test Local Photo
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={handlePickTestPhoto} />
          </label>
          {testLocalPhoto && (
            <button type="button" className="text-button" onClick={() => setTestLocalPhoto(null)}>
              Clear Photo
            </button>
          )}
        </div>

        {/* Editable Labels */}
        <div className="form-grid" style={{ marginBottom: 16 }}>
          <label className="form-field">
            <span>Signer Name</span>
            <input value={draft.signerName} onChange={e => setDraft({ ...draft, signerName: e.target.value })} />
          </label>
          <label className="form-field">
            <span>Signer Title</span>
            <input value={draft.signerTitle} onChange={e => setDraft({ ...draft, signerTitle: e.target.value })} />
          </label>
          <label className="form-field">
            <span>Card Tagline</span>
            <input value={draft.cardTagline} onChange={e => setDraft({ ...draft, cardTagline: e.target.value })} />
          </label>
          <label className="form-field">
            <span>Certificate Heading</span>
            <input value={draft.certHeading} onChange={e => setDraft({ ...draft, certHeading: e.target.value })} />
          </label>
          <label className="form-field">
            <span>Certificate Subtitle</span>
            <input value={draft.certSubtitle} onChange={e => setDraft({ ...draft, certSubtitle: e.target.value })} />
          </label>
        </div>

        {/* Department Lead / Co-Founder Signature (Dual Signature Slot) */}
        <div style={{ marginTop: 16, padding: 14, background: '#060a13', border: '1px solid var(--line)', display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span className="panel-label" style={{ margin: 0 }}>
              SLOT 2 — DEPARTMENT LEAD / CO-FOUNDER SIGNATURE (PER STREAM)
            </span>
            <select
              value={leadDept}
              onChange={e => setLeadDept(e.target.value)}
              style={{ padding: '6px 10px', background: '#0c1220', border: '1px solid var(--line)', color: '#fff', fontSize: 12.5 }}
            >
              {LEARNER_DEPARTMENTS.map(d => (
                <option key={d.key} value={d.key}>{d.label}</option>
              ))}
            </select>
          </div>
          <div className="form-grid">
            <label className="form-field">
              <span>Lead / Co-Founder Name</span>
              <input value={currentLead.name} onChange={e => updateLeadField({ name: e.target.value })} placeholder="Department Lead Name" />
            </label>
            <label className="form-field">
              <span>Lead / Co-Founder Title</span>
              <input value={currentLead.title} onChange={e => updateLeadField({ title: e.target.value })} placeholder="CO-FOUNDER / DEPT LEAD · SALTICOR" />
            </label>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <label className="button button-small button-outline" style={{ cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.6 : 1 }}>
              <Upload size={14} /> {currentLead.signatureUrl ? 'Replace Lead Signature' : 'Upload Lead Signature'}
              <input type="file" disabled={saving} accept="image/png,image/jpeg,image/webp" hidden onChange={e => void handleUploadLeadSignature(e)} />
            </label>
            {currentLead.signatureUrl && (
              <button type="button" disabled={saving} className="button button-small button-outline" onClick={() => void handleRemoveLeadSignature()}>
                <Trash2 size={14} /> Remove Lead Signature
              </button>
            )}
          </div>
        </div>

        {/* Export Actions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
          <button type="button" disabled={exporting !== null} className="button button-small button-blue" onClick={() => void handleExport('id')}>
            {exporting === 'id' ? <Loader2 size={14} className="spin" /> : <CreditCard size={14} />}
            Digital ID PDF (CR80)
          </button>
          <button type="button" disabled={exporting !== null} className="button button-small button-outline" onClick={() => void handleExport('pvc')}>
            {exporting === 'pvc' ? <Loader2 size={14} className="spin" /> : <Printer size={14} />}
            Print-Ready PVC PDF (A4)
          </button>
          <button type="button" disabled={exporting !== null} className="button button-small button-red" onClick={() => void handleExport('cert')}>
            {exporting === 'cert' ? <Loader2 size={14} className="spin" /> : <Award size={14} />}
            Learner Certificate PDF (A4)
          </button>
        </div>
      </div>

      {/* Live Previews: ID Card Front & Back */}
      <div className="eco-card">
        <span className="panel-label" style={{ display: 'block', marginBottom: 12 }}>
          <Download size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          LEARNER ID CARD PREVIEW — FRONT &amp; BACK (CR80 · 85.6 × 54.0 mm)
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div>
            <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#94a8c4', marginBottom: 6 }}>FRONT SIDE</div>
            <canvas ref={frontCanvasRef} style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid var(--line)' }} />
          </div>
          <div>
            <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#94a8c4', marginBottom: 6 }}>BACK SIDE</div>
            <canvas ref={backCanvasRef} style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid var(--line)' }} />
          </div>
        </div>
      </div>

      {/* Live Preview: Learner Certificate */}
      <div className="eco-card">
        <span className="panel-label" style={{ display: 'block', marginBottom: 12 }}>
          <Award size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          LEARNER CERTIFICATE PREVIEW (A4 LANDSCAPE)
        </span>
        <canvas ref={certCanvasRef} style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid var(--line)' }} />
      </div>
    </div>
  )
}

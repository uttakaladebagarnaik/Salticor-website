import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import QRCode from 'qrcode'
import { Award, Calendar, Check, Download, Hourglass, Image as ImageIcon, RotateCcw, Save, Trash2, Upload } from 'lucide-react'
import { supabase, siteUrl } from '../supabase'

export type CertificateCategory = 'ACHIEVEMENT' | 'PARTICIPATION' | 'TRAINING' | 'INTERNSHIP'

export type CertificateMemberOption = {
  member_id: string
  full_name: string
  designation?: string
}

type CertificateTemplateState = {
  category: CertificateCategory
  titleMain: string
  titleSub: string
  presentedLabel: string
  description: string
  descFontSize: number
  descLineHeight: number
  descAlign: 'left' | 'center' | 'right'
  signatoryName: string
  signatoryDesignation: string
  signatoryOrg: string
  sigUrl: string
  sigPath: string
  sigScale: number
  sigOffsetX: number
  sigOffsetY: number
  showQr: boolean
  qrSide: 'right' | 'left'
  showExpiry: boolean
}

const DEFAULT_DESCRIPTIONS: Record<CertificateCategory, string> = {
  ACHIEVEMENT:
    'In recognition of exceptional dedication, outstanding performance, and meaningful contributions to excellence and innovation.',
  PARTICIPATION:
    'In recognition of active participation, enthusiasm, and valuable engagement in the event.',
  TRAINING:
    'In recognition of successful completion of the training program and demonstrated commitment to technical learning and development.',
  INTERNSHIP:
    'In recognition of successful completion of the internship and valuable contributions to assigned projects and responsibilities.',
}

const INITIAL_TEMPLATE: CertificateTemplateState = {
  category: 'ACHIEVEMENT',
  titleMain: 'CERTIFICATE',
  titleSub: 'OF ACHIEVEMENT',
  presentedLabel: 'PROUDLY PRESENTED TO',
  description: DEFAULT_DESCRIPTIONS.ACHIEVEMENT,
  descFontSize: 16,
  descLineHeight: 1.55,
  descAlign: 'center',
  signatoryName: 'UTTAKALADEBA GARNAIK',
  signatoryDesignation: 'FOUNDER & TEAM LEADER',
  signatoryOrg: 'SALTICOR',
  sigUrl: '',
  sigPath: '',
  sigScale: 100,
  sigOffsetX: 0,
  sigOffsetY: 0,
  showQr: true,
  qrSide: 'right',
  showExpiry: false,
}

const CERT_BG_URL = '/assets/visuals/certificate-template-bg.jpg'
const STORAGE_BUCKET = 'member-avatars'
const ALLOWED_SIG_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/svg+xml': 'svg',
}
const MAX_SIG_BYTES = 3 * 1024 * 1024

function formatShortDate(iso: string): string {
  if (!iso) return '—'
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function CertificateStudio({ members }: { members: CertificateMemberOption[] }) {
  const certRef = useRef<HTMLDivElement | null>(null)
  const [tpl, setTpl] = useState<CertificateTemplateState>(INITIAL_TEMPLATE)
  const [selectedMemberId, setSelectedMemberId] = useState<string>('')
  const [recipientOverride, setRecipientOverride] = useState<string>('')
  const [certId, setCertId] = useState(() => `SLC-CERT-${new Date().getFullYear()}-0001`)
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [expiryDate, setExpiryDate] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const activeMember = members.find(m => m.member_id === selectedMemberId) ?? members[0]
  const recipientName = (recipientOverride.trim() || activeMember?.full_name || 'RECIPIENT NAME').toUpperCase()
  const baseOrigin = (siteUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://salticor-website.uttakaladeba-codes.workers.dev')).replace(/\/+$/, '')
  const verifyUrl = `${baseOrigin}/verify/${encodeURIComponent(activeMember?.member_id ?? certId)}`

  useEffect(() => {
    if (!selectedMemberId && members.length > 0) setSelectedMemberId(members[0].member_id)
  }, [members, selectedMemberId])

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase
      .from('id_card_templates')
      .select('id,config')
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (!active || !data?.[0]) return
        const cfg = (data[0] as { config?: Record<string, unknown> }).config ?? {}
        const saved = cfg.certificateTemplate as Partial<CertificateTemplateState> | undefined
        if (!saved) return
        const next: CertificateTemplateState = { ...INITIAL_TEMPLATE, ...saved }
        if (saved.sigPath) {
          next.sigUrl = supabase!.storage.from(STORAGE_BUCKET).getPublicUrl(saved.sigPath).data.publicUrl
        }
        setTpl(next)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    QRCode.toDataURL(verifyUrl, { width: 320, margin: 1, color: { dark: '#04060b', light: '#ffffff' } }).then(url => {
      if (active) setQrDataUrl(url)
    })
    return () => {
      active = false
    }
  }, [verifyUrl])

  const saveTemplateToDb = async (override?: Partial<CertificateTemplateState>) => {
    if (!supabase) {
      setErr('Supabase is not connected.')
      return false
    }
    const nextTpl = { ...tpl, ...(override ?? {}) }
    const { data: existing, error: fetchErr } = await supabase
      .from('id_card_templates')
      .select('id,config')
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(1)
    if (fetchErr) {
      setErr(`Could not load master template: ${fetchErr.message}`)
      return false
    }
    const row = existing?.[0] as { id: string; config: Record<string, unknown> } | undefined
    const nextConfig = {
      ...(row?.config ?? {}),
      certificateTemplate: {
        ...nextTpl,
        sigUrl: nextTpl.sigPath ? undefined : nextTpl.sigUrl.startsWith('https://') ? nextTpl.sigUrl : '',
      },
    }
    if (row?.id) {
      const { error } = await supabase
        .from('id_card_templates')
        .update({ config: nextConfig })
        .eq('id', row.id)
      if (error) {
        setErr(`Could not save template: ${error.message}`)
        return false
      }
      return true
    }
    const { error } = await supabase
      .from('id_card_templates')
      .insert({ name: 'SALTICOR Default V3', schema_version: 1, config: nextConfig, is_default: true })
    if (error) {
      setErr(`Could not create template record: ${error.message}`)
      return false
    }
    return true
  }

  const handleSaveTemplate = async () => {
    if (busy) return
    setBusy(true); setErr(''); setMsg('')
    try {
      const ok = await saveTemplateToDb()
      if (ok) setMsg('Master certificate template saved permanently.')
    } finally {
      setBusy(false)
    }
  }

  const handleSignatureUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const ext = ALLOWED_SIG_MIME[file.type]
    if (!ext) {
      setErr('Only transparent PNG or SVG signature files are permitted.')
      return
    }
    if (file.size > MAX_SIG_BYTES) {
      setErr('Signature file exceeds 3 MB limit.')
      return
    }
    if (!supabase) {
      setErr('Supabase is not connected.')
      return
    }
    setBusy(true); setErr(''); setMsg('')
    try {
      const objectPath = `organization/certificate-signature/founder-signature.${ext}`
      const { error: upErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(objectPath, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
      if (upErr) {
        setErr(`Signature upload failed: ${upErr.message}`)
        return
      }
      const publicUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath).data.publicUrl
      const patch = { sigPath: objectPath, sigUrl: `${publicUrl}?v=${Date.now()}` }
      setTpl(prev => ({ ...prev, ...patch }))
      const saved = await saveTemplateToDb({ sigPath: objectPath, sigUrl: publicUrl })
      if (saved) setMsg('Founder signature uploaded and saved securely.')
    } finally {
      setBusy(false)
    }
  }

  const handleRemoveSignature = async () => {
    setBusy(true); setErr(''); setMsg('')
    try {
      setTpl(prev => ({ ...prev, sigUrl: '', sigPath: '' }))
      const saved = await saveTemplateToDb({ sigUrl: '', sigPath: '' })
      if (saved) setMsg('Signature removed from master certificate template.')
    } finally {
      setBusy(false)
    }
  }

  const handleCategoryChange = (cat: CertificateCategory) => {
    setTpl(prev => ({
      ...prev,
      category: cat,
      titleSub: `OF ${cat}`,
      description: DEFAULT_DESCRIPTIONS[cat],
    }))
  }

  const exportA4Pdf = async () => {
    if (!certRef.current || exporting) return
    setExporting(true); setErr('')
    try {
      const [{ jsPDF }, html2canvasMod] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ])
      const html2canvas = html2canvasMod.default
      const canvas = await html2canvas(certRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: '#020408',
      })
      const imgData = canvas.toDataURL('image/png', 1.0)
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      pdf.addImage(imgData, 'PNG', 0, 0, 297, 210)
      pdf.save(`${certId}.pdf`)
      setMsg(`Exported print-ready A4 landscape PDF (${certId}.pdf).`)
    } catch {
      setErr('Could not generate PDF. Ensure images load cleanly and try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {err && <div className="form-error" role="alert">{err}</div>}
      {msg && (
        <div className="admin-message" role="status">
          <Check size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {msg}
        </div>
      )}

      {/* EXACT REFERENCE COMPOSITION WITH EDITABLE OVERLAYS */}
      <div style={{ width: '100%', overflowX: 'auto', paddingBottom: 4 }}>
        <div
          ref={certRef}
          style={{
            position: 'relative',
            width: '100%',
            minWidth: 820,
            aspectRatio: '3 / 2',
            backgroundColor: '#020408',
            overflow: 'hidden',
            color: '#fff',
            boxSizing: 'border-box',
          }}
        >
          {/* Clean exact-composition template artwork */}
          <img
            src={CERT_BG_URL}
            alt=""
            aria-hidden="true"
            crossOrigin="anonymous"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'fill',
              display: 'block',
              pointerEvents: 'none',
            }}
          />

          {/* Top-left label */}
          <div
            style={{
              position: 'absolute',
              top: '7.6%',
              left: '8.4%',
              fontFamily: 'var(--mono)',
              fontSize: 10.5,
              letterSpacing: '0.14em',
              lineHeight: 1.5,
            }}
          >
            <div style={{ fontWeight: 700, color: '#fff' }}>SALTICOR</div>
            <div style={{ color: '#cfd9e8', fontSize: 9.2 }}>TECHNOLOGY ORGANIZATION</div>
          </div>

          {/* Top-right capability bullets */}
          <div
            style={{
              position: 'absolute',
              top: '6.8%',
              right: '7.5%',
              fontFamily: 'var(--mono)',
              fontSize: 9.5,
              letterSpacing: '0.14em',
              lineHeight: 2.05,
              color: '#e6eef9',
              textAlign: 'left',
            }}
          >
            <div><span style={{ color: '#ff2b44', fontWeight: 800 }}>//</span> CYBERSECURITY</div>
            <div><span style={{ color: '#ff2b44', fontWeight: 800 }}>//</span> SOFTWARE DEVELOPMENT</div>
            <div><span style={{ color: '#ff2b44', fontWeight: 800 }}>//</span> AI &amp; INNOVATION</div>
            <div><span style={{ color: '#ff2b44', fontWeight: 800 }}>//</span> RESEARCH &amp; TECHNOLOGY</div>
          </div>

          {/* SALTICOR Branding directly under top spider emblem */}
          <div
            style={{
              position: 'absolute',
              top: '15.2%',
              left: 0,
              right: 0,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--display)',
                fontSize: 30,
                fontWeight: 900,
                letterSpacing: '0.18em',
                color: '#f2f6fc',
                textShadow: '0 2px 14px rgba(0,0,0,0.85)',
              }}
            >
              SALTICOR
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 14,
                fontFamily: 'var(--mono)',
                fontSize: 10.5,
                letterSpacing: '0.42em',
                color: '#e6eef9',
                marginTop: 1,
              }}
            >
              <span style={{ width: 28, height: 1.5, background: '#ff1f38' }} />
              THE CYBER SPIDER
              <span style={{ width: 28, height: 1.5, background: '#ff1f38' }} />
            </div>
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 8.8,
                letterSpacing: '0.24em',
                color: '#cfd9e8',
                marginTop: 5,
              }}
            >
              FIVE MINDS. ONE WEB. ZERO LIMITS.
            </div>
          </div>

          {/* CERTIFICATE OF ACHIEVEMENT centered precisely between the flanking silver laurels */}
          <div
            style={{
              position: 'absolute',
              top: '27.8%',
              left: '24%',
              right: '24%',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--display)',
                fontSize: 40,
                fontWeight: 900,
                letterSpacing: '0.16em',
                color: '#f4f7fc',
                lineHeight: 1.05,
                textShadow: '0 2px 18px rgba(0,0,0,0.8)',
              }}
            >
              {tpl.titleMain}
            </div>
            <div
              style={{
                display: 'inline-block',
                marginTop: 8,
                padding: '4px 26px',
                borderTop: '1px solid rgba(255,31,56,0.65)',
                borderBottom: '1px solid rgba(255,31,56,0.65)',
                fontFamily: 'var(--mono)',
                fontSize: 11.5,
                letterSpacing: '0.44em',
                color: '#f2f6fc',
              }}
            >
              {tpl.titleSub}
            </div>
          </div>

          {/* PROUDLY PRESENTED TO + Dynamic Recipient Name */}
          <div
            style={{
              position: 'absolute',
              top: '44.5%',
              left: '16%',
              right: '16%',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 10.5,
                letterSpacing: '0.36em',
                color: '#d8e4f5',
              }}
            >
              {tpl.presentedLabel}
            </div>
            <div
              style={{
                fontFamily: 'var(--display)',
                fontSize: 34,
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: '#fff',
                marginTop: 6,
                paddingBottom: 10,
                borderBottom: '1.5px solid rgba(255,31,56,0.7)',
                boxShadow: '0 8px 18px -10px rgba(255,31,56,0.85)',
                display: 'inline-block',
                minWidth: '62%',
              }}
            >
              {recipientName}
            </div>
          </div>

          {/* Editable Achievement Description */}
          <div
            style={{
              position: 'absolute',
              top: '57.6%',
              left: '19%',
              right: '19%',
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: tpl.descFontSize,
                lineHeight: tpl.descLineHeight,
                textAlign: tpl.descAlign,
                color: '#eef3fa',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'break-word',
                textShadow: '0 1px 6px rgba(0,0,0,0.85)',
              }}
            >
              {tpl.description}
            </p>
          </div>

          {/* Bottom-left: Authorized Handwritten Signature Block */}
          <div
            style={{
              position: 'absolute',
              bottom: '8.2%',
              left: '7.5%',
              width: '26%',
              textAlign: 'center',
            }}
          >
            <div style={{ height: 58, display: 'grid', placeItems: 'end center', overflow: 'visible' }}>
              {tpl.sigUrl ? (
                <img
                  src={tpl.sigUrl}
                  alt="Authorized Founder signature"
                  crossOrigin="anonymous"
                  style={{
                    maxHeight: `${54 * (tpl.sigScale / 100)}px`,
                    maxWidth: '100%',
                    objectFit: 'contain',
                    transform: `translate(${tpl.sigOffsetX}px, ${tpl.sigOffsetY}px)`,
                  }}
                />
              ) : (
                <span style={{ fontSize: 9.5, fontFamily: 'var(--mono)', color: 'rgba(180,198,224,0.45)', marginBottom: 6 }}>
                  [ UPLOAD SIGNATURE ]
                </span>
              )}
            </div>
            <div style={{ borderTop: '1px solid rgba(200,214,232,0.5)', paddingTop: 7 }}>
              <div style={{ fontFamily: 'var(--display)', fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: '#fff' }}>
                {tpl.signatoryName}
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 8.8, letterSpacing: '0.18em', color: '#ff475c', marginTop: 3 }}>
                {tpl.signatoryDesignation}
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 8.5, letterSpacing: '0.18em', color: '#cfd9e8', marginTop: 2 }}>
                {tpl.signatoryOrg}
              </div>
            </div>
          </div>

          {/* Dedicated non-overlapping flex region: Metadata (left) + Square QR (right) */}
          <div
            style={{
              position: 'absolute',
              bottom: '8.2%',
              left: '58.5%',
              right: '6.2%',
              display: 'flex',
              flexDirection: tpl.qrSide === 'left' ? 'row-reverse' : 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              borderLeft: '1px solid rgba(200,214,232,0.28)',
              paddingLeft: 14,
              boxSizing: 'border-box',
            }}
          >
            {/* Certificate Metadata Block */}
            <div
              style={{
                display: 'grid',
                gap: 9,
                fontFamily: 'var(--mono)',
                fontSize: 9.2,
                minWidth: 0,
                flex: 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Award size={14} color="#dce6f5" style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 7.8, color: '#9ab0cc' }}>Certificate ID</div>
                  <div style={{ fontWeight: 700, color: '#fff', wordBreak: 'break-word' }}>{certId}</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={14} color="#dce6f5" style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 7.8, color: '#9ab0cc' }}>Issue Date</div>
                  <div style={{ fontWeight: 700, color: '#fff' }}>{formatShortDate(issueDate)}</div>
                </div>
              </div>
              {tpl.showExpiry && expiryDate && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Hourglass size={14} color="#dce6f5" style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: 7.8, color: '#9ab0cc' }}>Expiry Date</div>
                    <div style={{ fontWeight: 700, color: '#fff' }}>{formatShortDate(expiryDate)}</div>
                  </div>
                </div>
              )}
              <div style={{ fontSize: 8, color: '#ff5266', letterSpacing: '0.1em' }}>
                {tpl.category}
              </div>
            </div>

            {/* Dedicated Square Verification QR Area */}
            {tpl.showQr && (
              <div style={{ textAlign: 'center', flexShrink: 0 }}>
                <div
                  style={{
                    display: 'inline-block',
                    padding: 6,
                    border: '1.5px solid rgba(255,31,56,0.75)',
                    borderRadius: 4,
                    background: 'rgba(10,4,8,0.55)',
                    boxShadow: '0 0 16px rgba(255,31,56,0.28)',
                  }}
                >
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="Certificate verification QR"
                      style={{
                        width: 82,
                        height: 82,
                        aspectRatio: '1 / 1',
                        objectFit: 'contain',
                        display: 'block',
                        background: '#fff',
                        padding: 4,
                      }}
                    />
                  )}
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 8, letterSpacing: '0.14em', color: '#fff', marginTop: 5 }}>
                  VERIFY CERTIFICATE
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 7, color: '#9ab0cc', marginTop: 1 }}>
                  {baseOrigin.replace(/^https?:\/\//, '')}/verify
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ACTION BAR */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="button button-small button-red" disabled={busy} onClick={() => void handleSaveTemplate()}>
          <Save size={14} /> {busy ? 'Saving…' : 'Save Master Template'}
        </button>
        <button type="button" className="button button-small button-blue" disabled={exporting} onClick={() => void exportA4Pdf()}>
          <Download size={14} /> {exporting ? 'Exporting PDF…' : 'Export A4 Landscape PDF'}
        </button>
        <button type="button" className="button button-small button-outline" onClick={() => setTpl(INITIAL_TEMPLATE)}>
          <RotateCcw size={14} /> Reset Defaults
        </button>
      </div>

      {/* DYNAMIC FIELDS */}
      <div className="form-grid">
        <label className="form-field">
          <span>Category (auto-fills editable default)</span>
          <select value={tpl.category} onChange={e => handleCategoryChange(e.target.value as CertificateCategory)}>
            <option value="ACHIEVEMENT">ACHIEVEMENT</option>
            <option value="PARTICIPATION">PARTICIPATION</option>
            <option value="TRAINING">TRAINING</option>
            <option value="INTERNSHIP">INTERNSHIP</option>
          </select>
        </label>
        <label className="form-field">
          <span>Member Record</span>
          <select value={selectedMemberId} onChange={e => { setSelectedMemberId(e.target.value); setRecipientOverride('') }}>
            {members.map(m => (
              <option key={m.member_id} value={m.member_id}>
                {m.member_id} — {m.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="form-field">
          <span>Recipient Display Name (optional override)</span>
          <input value={recipientOverride} onChange={e => setRecipientOverride(e.target.value)} placeholder={activeMember?.full_name ?? 'Recipient name'} />
        </label>
        <label className="form-field">
          <span>Certificate ID</span>
          <input value={certId} onChange={e => setCertId(e.target.value)} />
        </label>
        <label className="form-field">
          <span>Certificate Title</span>
          <input value={tpl.titleMain} onChange={e => setTpl(p => ({ ...p, titleMain: e.target.value }))} />
        </label>
        <label className="form-field">
          <span>Subtitle</span>
          <input value={tpl.titleSub} onChange={e => setTpl(p => ({ ...p, titleSub: e.target.value }))} />
        </label>
        <label className="form-field">
          <span>Issue Date</span>
          <input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)} />
        </label>
        <label className="form-field">
          <span>Expiry Date (optional)</span>
          <input type="date" value={expiryDate} onChange={e => { setExpiryDate(e.target.value); setTpl(p => ({ ...p, showExpiry: Boolean(e.target.value) })) }} />
        </label>
      </div>

      {/* ACHIEVEMENT DESCRIPTION EDITOR */}
      <div style={{ padding: 14, border: '1px solid var(--line)', background: '#060a13' }}>
        <span className="panel-label">ACHIEVEMENT DESCRIPTION</span>
        <textarea
          rows={3}
          value={tpl.description}
          onChange={e => setTpl(p => ({ ...p, description: e.target.value }))}
          style={{ width: '100%', background: '#0a101e', border: '1px solid rgba(168,187,214,0.28)', padding: 10, color: '#fff', fontSize: 13.5, marginBottom: 12 }}
        />
        <div className="form-grid">
          <label className="form-field">
            <span>Font Size ({tpl.descFontSize}px)</span>
            <input type="range" min={11} max={22} step={0.5} value={tpl.descFontSize} onChange={e => setTpl(p => ({ ...p, descFontSize: Number(e.target.value) }))} />
          </label>
          <label className="form-field">
            <span>Line Spacing ({tpl.descLineHeight})</span>
            <input type="range" min={1.2} max={2.0} step={0.05} value={tpl.descLineHeight} onChange={e => setTpl(p => ({ ...p, descLineHeight: Number(e.target.value) }))} />
          </label>
          <label className="form-field">
            <span>Alignment</span>
            <select value={tpl.descAlign} onChange={e => setTpl(p => ({ ...p, descAlign: e.target.value as 'left' | 'center' | 'right' }))}>
              <option value="center">Center</option>
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label className="form-field">
            <span>QR Placement</span>
            <select value={tpl.showQr ? tpl.qrSide : 'hidden'} onChange={e => { const v = e.target.value; setTpl(p => v === 'hidden' ? { ...p, showQr: false } : { ...p, showQr: true, qrSide: v as 'left' | 'right' }) }}>
              <option value="right">Right (Default)</option>
              <option value="left">Left</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>
        </div>
      </div>

      {/* AUTHORIZED SIGNATURE STUDIO */}
      <div style={{ padding: 14, border: '1px solid var(--line)', background: '#060a13' }}>
        <span className="panel-label">AUTHORIZED SIGNATURE STUDIO (FOUNDER-ONLY)</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <label className="button button-small button-red" style={{ cursor: busy ? 'not-allowed' : 'pointer' }}>
            <Upload size={14} /> {tpl.sigUrl ? 'Replace Signature (PNG/SVG)' : 'Upload Signature (PNG/SVG)'}
            <input type="file" accept="image/png,image/svg+xml" hidden disabled={busy} onChange={e => void handleSignatureUpload(e)} />
          </label>
          {tpl.sigUrl && (
            <button type="button" className="button button-small button-outline" disabled={busy} onClick={() => void handleRemoveSignature()}>
              <Trash2 size={14} /> Remove Signature
            </button>
          )}
          <span style={{ fontSize: 12, color: '#8ea8cc', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ImageIcon size={13} /> Transparent PNG or SVG only · stored securely in Supabase Storage
          </span>
        </div>
        <div className="form-grid">
          <label className="form-field"><span>Signatory Name</span><input value={tpl.signatoryName} onChange={e => setTpl(p => ({ ...p, signatoryName: e.target.value }))} /></label>
          <label className="form-field"><span>Signatory Designation</span><input value={tpl.signatoryDesignation} onChange={e => setTpl(p => ({ ...p, signatoryDesignation: e.target.value }))} /></label>
          <label className="form-field"><span>Signatory Organization</span><input value={tpl.signatoryOrg} onChange={e => setTpl(p => ({ ...p, signatoryOrg: e.target.value }))} /></label>
          <label className="form-field">
            <span>Signature Size ({tpl.sigScale}%)</span>
            <input type="range" min={50} max={180} value={tpl.sigScale} onChange={e => setTpl(p => ({ ...p, sigScale: Number(e.target.value) }))} />
          </label>
          <label className="form-field">
            <span>Horizontal Offset ({tpl.sigOffsetX}px)</span>
            <input type="range" min={-60} max={60} value={tpl.sigOffsetX} onChange={e => setTpl(p => ({ ...p, sigOffsetX: Number(e.target.value) }))} />
          </label>
          <label className="form-field">
            <span>Vertical Offset ({tpl.sigOffsetY}px)</span>
            <input type="range" min={-30} max={30} value={tpl.sigOffsetY} onChange={e => setTpl(p => ({ ...p, sigOffsetY: Number(e.target.value) }))} />
          </label>
        </div>
      </div>
    </div>
  )
}

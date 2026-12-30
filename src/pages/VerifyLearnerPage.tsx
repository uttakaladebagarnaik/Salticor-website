import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Award, Ban, Clock, CreditCard, ExternalLink, GraduationCap, ShieldAlert, ShieldCheck } from 'lucide-react'
import { supabase } from '../supabase'

type VerifiedLearner = {
  learner_id: string
  full_name: string
  status: 'active' | 'revoked'
  college: string
  course: string
  welcome_certificate_id: string
  issued_at: string
  revoked_at: string | null
  credential_label: string
  exam_name?: string | null
  exam_date?: string | null
  photo_data_url?: string | null
  subtrack?: string | null
  level?: string | null
  score_percentage?: number | null
  focus_verified?: boolean | null
  duration_seconds?: number | null
  xp_points?: number | null
}

function formatDuration(sec?: number | null): string {
  if (!sec || sec <= 0) return ''
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
}

const SKILL_AXES = ['Python', 'Java', 'C/C++', 'Web', 'SQL', 'Linux/Net'] as const

function CyberSkillWeb({ subtrack, course, score }: { subtrack?: string | null; course: string; score?: number | null }) {
  const pct = Math.max(0, Math.min(100, Number(score ?? 70)))
  const hay = `${subtrack ?? ''} ${course}`.toLowerCase()
  const activeAxis = /python|ai|ml/.test(hay)
    ? 0
    : /java(?!script)/.test(hay)
    ? 1
    : /\bc\b|c\+\+/.test(hay)
    ? 2
    : /html|css|js|javascript|typescript|react|node|web/.test(hay)
    ? 3
    : /sql|data|analytic/.test(hay)
    ? 4
    : 5
  const values = SKILL_AXES.map((_, i) => (i === activeAxis ? pct : Math.round(pct * 0.35)))
  const cx = 130, cy = 115, r = 74
  const pt = (i: number, frac: number) => {
    const ang = -Math.PI / 2 + (Math.PI * 2 * i) / SKILL_AXES.length
    return [cx + Math.cos(ang) * r * frac, cy + Math.sin(ang) * r * frac] as const
  }
  const poly = values.map((v, i) => pt(i, v / 100).join(',')).join(' ')
  return (
    <div style={{ display: 'grid', justifyItems: 'center', padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(200,214,232,0.14)' }}>
      <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', letterSpacing: 1, marginBottom: 4 }}>
        SKILL WEB PASSPORT
      </div>
      <svg viewBox="0 0 260 230" width="240" height="212" role="img" aria-label="Learner skill web radar chart">
        {[0.33, 0.66, 1].map(f => (
          <polygon
            key={f}
            points={SKILL_AXES.map((_, i) => pt(i, f).join(',')).join(' ')}
            fill="none"
            stroke="rgba(200,214,232,0.18)"
            strokeWidth="1"
          />
        ))}
        {SKILL_AXES.map((_, i) => {
          const [x, y] = pt(i, 1)
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(200,214,232,0.18)" strokeWidth="1" />
        })}
        <polygon points={poly} fill="rgba(255,46,68,0.22)" stroke="#ff2e44" strokeWidth="2" />
        {SKILL_AXES.map((label, i) => {
          const [dx, dy] = pt(i, values[i] / 100)
          const [lx, ly] = pt(i, 1.24)
          return (
            <g key={label}>
              <circle cx={dx} cy={dy} r="3.2" fill="#eef3fa" />
              <text x={lx} y={ly} fill={i === activeAxis ? '#ffffff' : '#8fa6c4'} fontSize="10" fontFamily="monospace" fontWeight={i === activeAxis ? '700' : '500'} textAnchor="middle" dominantBaseline="middle">
                {label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function VerifyLearnerPage() {
  const { learnerId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const viewMode = searchParams.get('view') === 'certificate' ? 'certificate' : 'id'

  const [loading, setLoading] = useState(true)
  const [introDone, setIntroDone] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  const [record, setRecord] = useState<VerifiedLearner | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  // Fast Dark Cyber Command scanner intro (~1.4s), respecting prefers-reduced-motion
  useEffect(() => {
    if (introDone) return
    const timer = window.setTimeout(() => setIntroDone(true), 1400)
    return () => window.clearTimeout(timer)
  }, [introDone])

  useEffect(() => {
    let alive = true
    const run = async () => {
      setLoading(true)
      setErrorMsg('')
      setRecord(null)
      if (!supabase) {
        setErrorMsg('Verification service is not configured.')
        setLoading(false)
        return
      }
      let decoded = learnerId
      try {
        decoded = decodeURIComponent(learnerId)
      } catch {
        decoded = learnerId
      }
      const cleanToken = decoded.trim().toLowerCase()
      if (!/^[0-9a-f]{64}$/.test(cleanToken)) {
        setErrorMsg(
          'This QR code is either a sample preview or uses an older format. Click "Rotate QR" inside Admin → Learners and re-download the PDF to issue a fresh verifiable QR code.',
        )
        setLoading(false)
        return
      }
      const { data, error } = await supabase.rpc('verify_learner_credential', {
        p_token: cleanToken,
      })
      if (!alive) return
      if (error) {
        setErrorMsg(`Credential verification service error: ${error.message}`)
      } else {
        const row = Array.isArray(data) ? (data[0] as VerifiedLearner | undefined) : (data as VerifiedLearner | null)
        setRecord(row ?? null)
      }
      setLoading(false)
    }
    if (learnerId) void run()
    else setLoading(false)
    return () => {
      alive = false
    }
  }, [learnerId])

  const isRevoked = record?.status === 'revoked'
  const isCertView = viewMode === 'certificate'

  const badgeLabel = !record
    ? 'INVALID'
    : isRevoked
    ? 'REVOKED'
    : isCertView
    ? 'VERIFIED CERTIFICATE'
    : 'IDENTITY VERIFIED'

  const badgeColor = !record || isRevoked ? '#ff2e44' : '#e8f1fc'
  const badgeBg = !record || isRevoked ? 'rgba(255,46,68,0.14)' : 'rgba(255,255,255,0.06)'
  const badgeBorder = !record || isRevoked ? '#ff2e44' : 'rgba(232,241,252,0.55)'

  // Animated Cyber Intro Overlay (fast 1.4s + Skip Intro button)
  if (!introDone) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 999,
          background: 'radial-gradient(circle at 50% 45%, #131622 0%, #08090c 72%)',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div style={{ display: 'grid', gap: 18, justifyItems: 'center' }}>
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: '50%',
              border: '2px solid rgba(255,46,68,0.28)',
              borderTopColor: '#ff2e44',
              borderRightColor: '#eef3fa',
              animation: 'spinSlow 0.9s linear infinite',
              display: 'grid',
              placeItems: 'center',
            }}
          />
          <div style={{ fontFamily: 'monospace', letterSpacing: 3, fontSize: 13, color: '#ff5d73', fontWeight: 800 }}>
            SALTICOR · SCANNING CREDENTIAL
          </div>
          <div style={{ fontSize: 12.5, color: '#94a8c4', fontFamily: 'monospace' }}>
            {isCertView ? 'VERIFYING CERTIFICATE SIGNATURE…' : 'VERIFYING REGISTERED LEARNER IDENTITY…'}
          </div>
          <button type="button" className="text-button" onClick={() => setIntroDone(true)} style={{ marginTop: 8 }}>
            Skip Intro
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="content-page wrap" style={{ maxWidth: 720 }}>
      <div className="page-title">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          {isCertView ? 'SALTICOR · CERTIFICATE VERIFICATION' : 'SALTICOR · LEARNER ID VERIFICATION'}
        </div>
        <h1>
          {isCertView ? (
            <>
              Certificate <span>Verification.</span>
            </>
          ) : (
            <>
              Learner ID <span>Verification.</span>
            </>
          )}
        </h1>
      </div>

      {loading ? (
        <div style={{ background: '#08090c', border: '1px solid rgba(200,214,232,0.2)', padding: 28, color: '#c8d6e8', fontFamily: 'monospace' }}>
          VERIFYING OPAQUE CREDENTIAL TOKEN…
        </div>
      ) : errorMsg ? (
        <div className="form-error" role="alert">{errorMsg}</div>
      ) : (
        <div
          style={{
            background: 'linear-gradient(160deg, #08090c 0%, #0f1117 60%, #08090c 100%)',
            border: `1px solid ${!record || isRevoked ? 'rgba(255,46,68,0.65)' : 'rgba(200,214,232,0.28)'}`,
            boxShadow: !record || isRevoked ? '0 0 32px rgba(255,46,68,0.12)' : '0 0 36px rgba(0,0,0,0.55)',
            padding: 28,
            position: 'relative',
            display: 'grid',
            gap: 20,
          }}
        >
          <span style={{ position: 'absolute', top: -1, left: -1, width: 18, height: 18, borderTop: '3px solid #ff2e44', borderLeft: '3px solid #ff2e44' }} />
          <span style={{ position: 'absolute', top: -1, right: -1, width: 18, height: 18, borderTop: '3px solid #ff2e44', borderRight: '3px solid #ff2e44' }} />
          <span style={{ position: 'absolute', bottom: -1, left: -1, width: 18, height: 18, borderBottom: '3px solid #ff2e44', borderLeft: '3px solid #ff2e44' }} />
          <span style={{ position: 'absolute', bottom: -1, right: -1, width: 18, height: 18, borderBottom: '3px solid #ff2e44', borderRight: '3px solid #ff2e44' }} />

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14, borderBottom: '1px solid rgba(200,214,232,0.16)', paddingBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {record?.photo_data_url ? (
                <img
                  src={record.photo_data_url}
                  alt={record.full_name}
                  style={{ width: 58, height: 58, objectFit: 'cover', border: '1.5px solid #ff2e44', background: '#0c1018' }}
                />
              ) : !record ? (
                <ShieldAlert size={30} color="#ff2e44" />
              ) : isRevoked ? (
                <Ban size={30} color="#ff2e44" />
              ) : isCertView ? (
                <Award size={30} color="#ff2e44" />
              ) : (
                <ShieldCheck size={30} color="#eef3fa" />
              )}
              <div>
                <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4', letterSpacing: 1 }}>
                  {isCertView ? 'CERTIFICATE CHECK' : 'REGISTERED LEARNER ID CHECK'}
                </div>
                <strong style={{ fontSize: 20, color: '#ffffff', letterSpacing: 0.5 }}>
                  {!record ? 'Credential Not Found' : record.full_name}
                </strong>
              </div>
            </div>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                border: `1.5px solid ${badgeBorder}`,
                background: badgeBg,
                color: badgeColor,
                fontFamily: 'monospace',
                fontWeight: 800,
                fontSize: 12.5,
                letterSpacing: 1.2,
              }}
            >
              {isCertView ? <Award size={14} /> : <CreditCard size={14} />}
              {badgeLabel}
            </span>
          </div>

          {!record ? (
            <p style={{ margin: 0, color: '#b8c7dc', fontSize: 14 }}>
              This verification token did not match any issued SALTICOR Learner credential. Please ensure you scanned
              the official QR code directly from a SALTICOR credential.
            </p>
          ) : isCertView ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>CERTIFICATE ID</div>
                  <div style={{ fontFamily: 'monospace', fontSize: 15, color: '#ffffff', fontWeight: 700, marginTop: 4 }}>{record.welcome_certificate_id}</div>
                </div>
                <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>LEARNER ID</div>
                  <div style={{ fontFamily: 'monospace', fontSize: 15, color: '#ffffff', fontWeight: 700, marginTop: 4 }}>{record.learner_id}</div>
                </div>
                <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>TRACK / LEVEL</div>
                  <div style={{ fontSize: 14, color: '#eef3fa', fontWeight: 600, marginTop: 4 }}>
                    {record.subtrack ? `${record.subtrack}${record.level ? ` (${record.level})` : ''}` : record.course}
                  </div>
                </div>
                <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>ISSUE DATE</div>
                  <div style={{ fontFamily: 'monospace', fontSize: 14, color: '#eef3fa', fontWeight: 600, marginTop: 4 }}>{new Date(record.issued_at).toLocaleDateString()}</div>
                </div>
              </div>

              {(record.exam_name || record.exam_date || record.score_percentage !== null) ? (
                <div style={{ padding: 14, background: 'rgba(255,46,68,0.06)', border: '1px solid rgba(255,46,68,0.32)', display: 'grid', gap: 6 }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#ff5d73', fontWeight: 700 }}>ASSESSMENT DETAILS</div>
                  {record.exam_name && <div style={{ fontSize: 14, color: '#eef3fa' }}><strong>Assessment:</strong> {record.exam_name}</div>}
                  {record.score_percentage !== null && record.score_percentage !== undefined && (
                    <div style={{ fontSize: 14, color: '#eef3fa' }}><strong>Score:</strong> {record.score_percentage}%</div>
                  )}
                  {record.exam_date && <div style={{ fontSize: 14, color: '#eef3fa' }}><strong>Date:</strong> {new Date(record.exam_date).toLocaleDateString()}</div>}
                </div>
              ) : (
                <div style={{ padding: 12, background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(200,214,232,0.2)', fontSize: 13, color: '#9db1cc' }}>
                  Verified as a <strong style={{ color: '#e6eef9' }}>Welcome Learner Credential</strong>.
                </div>
              )}

              {isRevoked && record.revoked_at && (
                <div style={{ color: '#ff5d73', fontSize: 13.5, fontFamily: 'monospace' }}>
                  REVOKED ON: {new Date(record.revoked_at).toLocaleDateString()}
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>LEARNER ID</div>
                <div style={{ fontFamily: 'monospace', fontSize: 16, color: '#ffffff', fontWeight: 800, marginTop: 4 }}>{record.learner_id}</div>
              </div>
              <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>CREDENTIAL STATUS</div>
                <div style={{ fontFamily: 'monospace', fontSize: 15, color: isRevoked ? '#ff5d73' : '#ffffff', fontWeight: 800, marginTop: 4 }}>
                  {isRevoked ? 'REVOKED' : 'VERIFIED'}
                </div>
              </div>
              <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>DEPARTMENT / SUBTRACK / LEVEL</div>
                <div style={{ fontSize: 14, color: '#eef3fa', fontWeight: 600, marginTop: 4 }}>
                  {record.subtrack ? `${record.course} / ${record.subtrack}${record.level ? ` (${record.level})` : ''}` : record.course}
                </div>
              </div>
              <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>ISSUE DATE</div>
                <div style={{ fontFamily: 'monospace', fontSize: 14, color: '#eef3fa', fontWeight: 600, marginTop: 4 }}>{new Date(record.issued_at).toLocaleDateString()}</div>
              </div>
              {record.score_percentage !== null && record.score_percentage !== undefined && (
                <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>SCORE</div>
                  <div style={{ fontFamily: 'monospace', fontSize: 15, color: '#ffffff', fontWeight: 800, marginTop: 4 }}>{record.score_percentage}%</div>
                </div>
              )}
              <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.14)' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4' }}>INSTITUTION</div>
                <div style={{ fontSize: 14, color: '#eef3fa', marginTop: 4 }}>{record.college}</div>
              </div>
              {isRevoked && record.revoked_at && (
                <div style={{ color: '#ff5d73', fontSize: 13, fontFamily: 'monospace', gridColumn: '1 / -1' }}>
                  REVOKED ON: {new Date(record.revoked_at).toLocaleDateString()}
                </div>
              )}
            </div>
          )}

          {record && !isRevoked && (
            <div
              style={{
                padding: 16,
                background: 'linear-gradient(135deg, rgba(15,23,42,0.95), rgba(30,41,59,0.72), rgba(8,14,24,0.96))',
                border: '1.5px solid rgba(148,163,184,0.45)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 10px 28px rgba(0,0,0,0.45)',
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 11.5, fontWeight: 900, letterSpacing: 1.8, color: '#f8fafc' }}>
                  <ShieldCheck size={15} color="#38bdf8" /> SLC-VERIFIED DIGITAL STAMP
                </span>
                <span
                  style={{
                    padding: '3px 9px',
                    fontFamily: 'monospace',
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: 1,
                    border: record.focus_verified ? '1px solid #ff2e44' : '1px solid rgba(148,163,184,0.4)',
                    background: record.focus_verified ? 'rgba(255,46,68,0.14)' : 'rgba(148,163,184,0.12)',
                    color: record.focus_verified ? '#fecaca' : '#cbd5e1',
                  }}
                >
                  {record.focus_verified ? 'FOCUS-VERIFIED' : 'STANDARD'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, fontFamily: 'monospace', fontSize: 11.5 }}>
                <div>
                  <div style={{ color: '#8fa6c4', fontSize: 10 }}>LEARNER ID</div>
                  <div style={{ color: '#ffffff', fontWeight: 700, marginTop: 2 }}>{record.learner_id}</div>
                </div>
                <div>
                  <div style={{ color: '#8fa6c4', fontSize: 10 }}>ISSUE DATE</div>
                  <div style={{ color: '#e2e8f0', marginTop: 2 }}>{new Date(record.issued_at).toLocaleDateString()}</div>
                </div>
                <div>
                  <div style={{ color: '#8fa6c4', fontSize: 10 }}>EXAM SCORE</div>
                  <div style={{ color: '#e2e8f0', marginTop: 2 }}>{record.score_percentage !== null && record.score_percentage !== undefined ? `${record.score_percentage}%` : 'Verified'}</div>
                </div>
                <div>
                  <div style={{ color: '#8fa6c4', fontSize: 10 }}>TOTAL XP</div>
                  <div style={{ color: '#7dd3fc', fontWeight: 700, marginTop: 2 }}>{record.xp_points ?? 0} XP</div>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ color: '#8fa6c4', fontSize: 10 }}>DIGEST FINGERPRINT</div>
                  <div style={{ color: '#86efac', marginTop: 2, wordBreak: 'break-all' }}>
                    {record.welcome_certificate_id
                      ? `SLC-${record.learner_id.replace(/[^0-9A-Z]/g, '')}-${record.welcome_certificate_id.slice(-6).toUpperCase()}`
                      : `SLC-${record.learner_id.replace(/[^0-9A-Z]/g, '')}`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {record && !isRevoked && (record.focus_verified || record.duration_seconds || record.xp_points) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              {record.focus_verified && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', border: '1.5px solid #ff2e44', background: 'rgba(255,46,68,0.12)', fontFamily: 'monospace', fontSize: 12, fontWeight: 800, color: '#fff', letterSpacing: 1 }}>
                  <ShieldCheck size={14} color="#ff5d73" /> FOCUS-VERIFIED
                </span>
              )}
              {record.duration_seconds ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', border: '1px solid rgba(200,214,232,0.2)', fontFamily: 'monospace', fontSize: 12, color: '#c8d6e8' }}>
                  <Clock size={13} /> {formatDuration(record.duration_seconds)}
                </span>
              ) : null}
              {record.xp_points ? (
                <span style={{ padding: '5px 10px', border: '1px solid rgba(200,214,232,0.2)', fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: '#eef3fa' }}>
                  {record.xp_points} XP
                </span>
              ) : null}
            </div>
          )}

          {record && !isRevoked && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, alignItems: 'center' }}>
              <CyberSkillWeb subtrack={record.subtrack} course={record.course} score={record.score_percentage} />
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ fontSize: 13, color: '#b8c7dc' }}>
                  Showcase this organizer-issued SALTICOR credential directly on your LinkedIn profile.
                </div>
                {(() => {
                  const issued = new Date(record.issued_at)
                  const certTitle = `SALTICOR ${record.subtrack || record.course}${record.level ? ` (${record.level})` : ''} Credential`
                  const certUrl = typeof window !== 'undefined' ? window.location.href : ''
                  const linkedinUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(certTitle)}&organizationName=${encodeURIComponent('SALTICOR')}&issueYear=${issued.getFullYear()}&issueMonth=${issued.getMonth() + 1}&certUrl=${encodeURIComponent(certUrl)}&certId=${encodeURIComponent(record.welcome_certificate_id || record.learner_id)}`
                  return (
                    <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="button button-small button-blue" style={{ width: 'fit-content' }}>
                      <ExternalLink size={14} /> Add to LinkedIn
                    </a>
                  )
                })()}
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
              padding: 12,
              background: '#06080c',
              border: '1px solid rgba(200,214,232,0.14)',
              fontSize: 12.5,
              color: '#9db1cc',
            }}
          >
            <GraduationCap size={16} style={{ flexShrink: 0, marginTop: 2, color: '#ff5d73' }} />
            <span>
              Not a government-registered or accredited academic qualification. Organizer-issued credential by
              SALTICOR. Private applicant information (email, phone, motivation, internal IDs) is never exposed on
              public verification pages.
            </span>
          </div>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <Link to="/" className="text-button">
          <ArrowLeft size={14} /> Return to SALTICOR Homepage
        </Link>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Award, Ban, CreditCard, GraduationCap, ShieldAlert, ShieldCheck } from 'lucide-react'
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

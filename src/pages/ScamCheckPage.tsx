import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Copy, ShieldAlert, ShieldCheck, Share2 } from 'lucide-react'
import { analyzeScamInput } from '../lib/scamAnalyzer'

export function ScamCheckPage() {
  const [input, setInput] = useState('')
  const [copied, setCopied] = useState(false)

  const report = useMemo(() => analyzeScamInput(input), [input])

  const levelColor =
    report.level === 'High Risk' ? '#fb7185' : report.level === 'Caution' ? '#fbbf24' : '#6ee7b7'
  const levelBg =
    report.level === 'High Risk'
      ? 'rgba(244,63,94,0.14)'
      : report.level === 'Caution'
      ? 'rgba(245,158,11,0.14)'
      : 'rgba(16,185,129,0.14)'

  const alertSummary = `SALTICOR Scam Check Alert — Risk: ${report.level} (${report.score}/100)\n${
    report.flags.length ? report.flags.map(f => `• ${f.label}`).join('\n') : '• No major heuristic flags detected.'
  }\nIf money lost or OTP shared, call 1930 or report at https://cybercrime.gov.in\nCheck free: ${window.location.origin}/scam-check`

  const copyAlert = async () => {
    try {
      await navigator.clipboard.writeText(alertSummary)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#05080d', color: '#f4f7fb', padding: '96px 16px 72px' }}>
      <div style={{ maxWidth: 860, margin: '0 auto', display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontFamily: 'monospace', fontSize: 12 }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#8da2be', textDecoration: 'none' }}>
            <ArrowLeft size={13} /> Home
          </Link>
          <Link to="/ctf" style={{ color: '#7dd3fc', textDecoration: 'none' }}>CTF Arena</Link>
          <Link to="/pro" style={{ color: '#fda4af', textDecoration: 'none' }}>Career Hub</Link>
        </div>

        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 11, color: '#ff6b6b', letterSpacing: 1.3 }}>
            <ShieldAlert size={14} /> 100% ON-DEVICE · ZERO PII STORED OR LOGGED
          </div>
          <h1 style={{ margin: '6px 0 0', fontSize: 'clamp(1.7rem, 4vw, 2.35rem)' }}>
            Scam &amp; Phishing <span style={{ color: '#38bdf8' }}>Link Check</span>
          </h1>
          <p style={{ margin: '6px 0 0', color: '#94a8c4', fontSize: 14, maxWidth: 660 }}>
            Paste any suspicious SMS, WhatsApp forward, fake job/internship offer, or URL. All checks run locally in your browser.
          </p>
        </div>

        <div style={{ padding: 18, background: 'rgba(11,17,27,0.9)', border: '1px solid rgba(200,214,232,0.16)', display: 'grid', gap: 12 }}>
          <textarea
            rows={5}
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Paste suspicious SMS, WhatsApp message, job fee request, or URL here…"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: 13,
              background: '#05080d',
              border: '1px solid rgba(56,189,248,0.28)',
              color: '#f8fafc',
              fontSize: 13.5,
              lineHeight: 1.55,
            }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              onClick={() => setInput('URGENT: Your SBI KYC is expiring today! Update immediately at http://sbi-kyc-verify.xyz and enter OTP to avoid account block.')}
              style={{ padding: '6px 10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(200,214,232,0.2)', color: '#cbd5e1', fontSize: 11.5, cursor: 'pointer' }}
            >
              Try Fake KYC Example
            </button>
            <button
              type="button"
              onClick={() => setInput('Congrats! Selected for Google WFH internship. Pay ₹999 registration fee via UPI immediately for offer letter.')}
              style={{ padding: '6px 10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(200,214,232,0.2)', color: '#cbd5e1', fontSize: 11.5, cursor: 'pointer' }}
            >
              Try Fake Job Example
            </button>
          </div>
        </div>

        {input.trim() && (
          <div style={{ padding: 20, background: 'rgba(11,17,27,0.92)', border: `1.5px solid ${levelColor}`, display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {report.level === 'High Risk' ? (
                  <AlertTriangle size={24} color={levelColor} />
                ) : report.level === 'Caution' ? (
                  <ShieldAlert size={24} color={levelColor} />
                ) : (
                  <ShieldCheck size={24} color={levelColor} />
                )}
                <div>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4' }}>RISK ASSESSMENT (MAX 100)</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: levelColor }}>
                    {report.level} · {report.score}/100
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => void copyAlert()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: levelBg, border: `1px solid ${levelColor}`, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  <Copy size={13} /> {copied ? 'Copied!' : 'Copy Safety Alert'}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(alertSummary)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: 'rgba(16,185,129,0.16)', border: '1px solid #10b981', color: '#86efac', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}
                >
                  <Share2 size={13} /> Share Warning on WhatsApp
                </a>
              </div>
            </div>

            {report.flags.length > 0 && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4' }}>DETECTED RED FLAGS</div>
                {report.flags.map(f => (
                  <div key={f.code} style={{ padding: '10px 12px', background: '#05080d', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <strong style={{ color: '#f8fafc', fontSize: 13.5 }}>{f.label}</strong>
                      <div style={{ fontSize: 12.5, color: '#9fb3ce', marginTop: 2 }}>{f.detail}</div>
                    </div>
                    <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: levelColor, whiteSpace: 'nowrap' }}>+{f.weight}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ padding: 14, background: '#05080d', border: '1px solid rgba(56,189,248,0.22)', display: 'grid', gap: 6 }}>
              <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc' }}>SAFETY ACTIONS · HELPLINE 1930</div>
              {report.advice.map((line, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 13, color: '#dbe7f5' }}>
                  <CheckCircle2 size={14} color="#6ee7b7" style={{ marginTop: 3, flexShrink: 0 }} />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ padding: 18, background: 'rgba(11,17,27,0.85)', border: '1px solid rgba(236,72,153,0.25)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 13.5, color: '#cbd5e1' }}>
            Want to learn how defenders analyze phishing, APIs &amp; logs hands-on?
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/ctf" className="button button-small button-outline">Try CTF Arena <ArrowRight size={13} /></Link>
            <Link to="/pro" className="button button-small button-red">Open Career Hub <ArrowRight size={13} /></Link>
          </div>
        </div>
      </div>
    </div>
  )
}

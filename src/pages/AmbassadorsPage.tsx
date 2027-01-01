import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Award, Building2, CheckCircle2, Send, ShieldCheck } from 'lucide-react'
import '../styles/eventsPlatform.css'
import { loadEventsState } from '../lib/eventsStore'
import {
  loadCommunityState,
  makeCommCode,
  makeCommId,
  saveCommunityState,
  type CommunityState,
} from '../lib/communityStore'

export type AmbassadorsMode = 'home' | 'apply' | 'dashboard' | 'resources'

export function AmbassadorsPage({ mode }: { mode: AmbassadorsMode }) {
  const [state, setState] = useState<CommunityState>(() => loadCommunityState())
  const colleges = loadEventsState().colleges

  const [name, setName] = useState('')
  const [identityCode, setIdentityCode] = useState('')
  const [collegeName, setCollegeName] = useState('')
  const [courseYear, setCourseYear] = useState('')
  const [email, setEmail] = useState('')
  const [interests, setInterests] = useState('')
  const [motivation, setMotivation] = useState('')
  const [prevInv, setPrevInv] = useState('')
  const [consent, setConsent] = useState(false)
  const [submittedRef, setSubmittedRef] = useState('')
  const [err, setErr] = useState('')

  const handleApply = (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!name.trim() || !collegeName.trim() || !email.trim() || !motivation.trim()) {
      setErr('Please fill in all required fields.')
      return
    }
    if (!consent) {
      setErr('Consent is required before submitting your application.')
      return
    }
    const cleanEmail = email.trim().toLowerCase()
    if (state.ambassadors.some(a => a.email === cleanEmail && a.collegeName.toLowerCase() === collegeName.trim().toLowerCase())) {
      setErr('A duplicate application from this email and college already exists.')
      return
    }
    const ref = makeCommCode('AMB')
    const next: CommunityState = {
      ...state,
      ambassadors: [
        {
          id: makeCommId('amb'),
          referenceCode: ref,
          applicantName: name.trim(),
          identityCode: identityCode.trim(),
          collegeName: collegeName.trim(),
          courseYear: courseYear.trim(),
          email: cleanEmail,
          interests: interests.trim(),
          motivation: motivation.trim(),
          previousInvolvement: prevInv.trim(),
          consent: true,
          status: 'submitted',
          referralCode: '',
          createdAt: Date.now(),
        },
        ...state.ambassadors,
      ],
    }
    saveCommunityState(next)
    setState(next)
    setSubmittedRef(ref)
    setName(''); setIdentityCode(''); setCollegeName(''); setCourseYear(''); setEmail(''); setInterests(''); setMotivation(''); setPrevInv(''); setConsent(false)
  }

  return (
    <div className="ev-shell">
      <div className="ev-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <Link to="/ambassadors" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
            <ArrowLeft size={14} /> Campus Ambassadors
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/ambassadors/apply" className="ev-btn ev-btn-primary" style={{ padding: '6px 12px' }}>Apply Now</Link>
            <Link to="/ambassadors/dashboard" className="ev-btn ev-btn-cyan" style={{ padding: '6px 12px' }}>Ambassador Workspace</Link>
            <Link to="/ambassadors/resources" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Resources</Link>
            <Link to="/community" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Community</Link>
          </div>
        </div>

        {mode === 'home' && (
          <>
            <section className="ev-hero">
              <div className="ev-eyebrow"><Award size={14} /> SALTICOR CAMPUS AMBASSADOR PROGRAM</div>
              <h1>Lead Innovation On <span>Your Campus</span>.</h1>
              <p>
                Represent SALTICOR responsibly at your college: coordinate verified workshops, connect student builders, and help surface real-world problem statements. Applications are manually reviewed — ambassador status is never auto-granted.
              </p>
              <div className="ev-actions">
                <Link to="/ambassadors/apply" className="ev-btn ev-btn-primary">Submit Application</Link>
                <Link to="/ambassadors/dashboard" className="ev-btn ev-btn-cyan">Open Workspace</Link>
              </div>
            </section>

            <section style={{ marginTop: 24 }} className="ev-panel">
              <h2 style={{ margin: '0 0 12px' }}><Building2 size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Campus Network Directory (Reuses Events College Registry)</h2>
              {colleges.length === 0 ? (
                <div className="ev-empty">
                  No verified participating colleges registered yet. Colleges are verified through the existing Events platform registry (<code>/events/admin</code>) — no duplicate registry is created.
                </div>
              ) : (
                <div className="ev-table-wrap">
                  <table className="ev-table">
                    <thead><tr><th>College</th><th>City</th><th>Verification Status</th></tr></thead>
                    <tbody>
                      {colleges.map(c => (
                        <tr key={c.id}>
                          <td>{c.name}</td>
                          <td>{c.city}</td>
                          <td><span className={`ev-badge ${c.verificationStatus === 'verified' ? 'ev-badge-cyan' : 'ev-badge-amber'}`}>{c.verificationStatus}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section style={{ marginTop: 20 }} className="ev-panel">
              <div className="ev-eyebrow" style={{ marginBottom: 6 }}><ShieldCheck size={13} /> INTEGRITY &amp; FAIRNESS POLICY</div>
              <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>
                No cash rewards, internships, or certificates are promised unless formally approved and funded. Referral abuse, self-referrals, and duplicate accounts are prohibited — only verified contributions are recognized.
              </p>
            </section>
          </>
        )}

        {mode === 'apply' && (
          <section className="ev-panel" style={{ maxWidth: 780 }}>
            <h1 style={{ margin: '0 0 8px' }}>Campus Ambassador Application</h1>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#94A3B8' }}>
              Submitting an application records status as <strong>Submitted</strong>. Only authorized administrators may approve ambassadors.
            </p>
            {submittedRef ? (
              <div className="ev-panel" style={{ borderColor: '#10b981', background: 'rgba(16,185,129,0.08)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6ee7b7', fontWeight: 700 }}>
                  <CheckCircle2 size={18} /> Application Submitted for Review
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>Reference Code: <strong style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{submittedRef}</strong></p>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94A3B8' }}>Status: Submitted (manual review required). Referral codes are issued only after approval.</p>
              </div>
            ) : (
              <form onSubmit={handleApply} className="ev-grid" style={{ gap: 12 }}>
                <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
                  <label className="ev-field">Full Name *<input className="ev-input" required value={name} onChange={e => setName(e.target.value)} /></label>
                  <label className="ev-field">Verified Learner/Member ID (Optional)<input className="ev-input" placeholder="SLC-LRN-XXXX" value={identityCode} onChange={e => setIdentityCode(e.target.value)} /></label>
                  <label className="ev-field">College / Campus *<input className="ev-input" required value={collegeName} onChange={e => setCollegeName(e.target.value)} /></label>
                  <label className="ev-field">Course &amp; Year *<input className="ev-input" required value={courseYear} onChange={e => setCourseYear(e.target.value)} placeholder="e.g. B.Tech CSE, 2nd Year" /></label>
                  <label className="ev-field">Contact Email *<input className="ev-input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
                  <label className="ev-field">Technical Interests<input className="ev-input" value={interests} onChange={e => setInterests(e.target.value)} /></label>
                </div>
                <label className="ev-field">Motivation *<textarea className="ev-textarea" rows={3} required value={motivation} onChange={e => setMotivation(e.target.value)} /></label>
                <label className="ev-field">Previous Community Involvement<textarea className="ev-textarea" rows={2} value={prevInv} onChange={e => setPrevInv(e.target.value)} /></label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#CBD5E1' }}>
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                  I consent to SALTICOR reviewing this application and agree to the campus code of conduct.
                </label>
                {err && <div style={{ color: '#fca5a5', fontSize: 13 }}>{err}</div>}
                <div><button type="submit" className="ev-btn ev-btn-primary"><Send size={14} /> Submit Application</button></div>
              </form>
            )}
          </section>
        )}

        {mode === 'dashboard' && (
          <section className="ev-panel">
            <h1 style={{ margin: '0 0 8px' }}>Ambassador Applications &amp; Workspace</h1>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: '#94A3B8' }}>
              Status changes and referral code issuance require authorized administrator approval in production Supabase RLS.
            </p>
            {state.ambassadors.length === 0 ? (
              <div className="ev-empty">No ambassador applications recorded yet.</div>
            ) : (
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Ref</th><th>Applicant</th><th>College</th><th>Status</th><th>Referral</th></tr></thead>
                  <tbody>
                    {state.ambassadors.map(a => (
                      <tr key={a.id}>
                        <td style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{a.referenceCode}</td>
                        <td>{a.applicantName}</td>
                        <td>{a.collegeName}</td>
                        <td><span className="ev-badge ev-badge-amber">{a.status.replace('_', ' ')}</span></td>
                        <td style={{ fontSize: 12, color: '#94A3B8' }}>{a.referralCode || 'Issued after approval'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {mode === 'resources' && (
          <section className="ev-panel">
            <h1 style={{ margin: '0 0 10px' }}>Official Ambassador Resources</h1>
            <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>
              Approved posters, slide decks, and workshop guides will appear here once published by SALTICOR leadership.
            </p>
          </section>
        )}
      </div>
    </div>
  )
}

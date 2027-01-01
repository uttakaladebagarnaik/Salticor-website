import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  Layers,
  LockKeyhole,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react'
import '../styles/eventsPlatform.css'
import { foundingMembers } from '../data/members'
import { LABS_INDUSTRIES, LABS_PROCESS_STEPS, LABS_SERVICES } from '../data/labsData'
import {
  loadLabsState,
  makeLabsCode,
  makeLabsId,
  saveLabsState,
  type LabsState,
} from '../lib/labsStore'
import { LabsWorkspacePanel } from '../components/labs/LabsWorkspacePanel'

export type LabsRouteMode =
  | 'home'
  | 'services'
  | 'service-detail'
  | 'projects'
  | 'project-detail'
  | 'contact'
  | 'quote'
  | 'workspace'

export function LabsPage({ mode }: { mode: LabsRouteMode }) {
  const { serviceSlug, projectSlug } = useParams<{ serviceSlug?: string; projectSlug?: string }>()
  const [state, setState] = useState<LabsState>(() => loadLabsState())

  // Quote / Contact form state
  const [clientName, setClientName] = useState('')
  const [organization, setOrganization] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [projectType, setProjectType] = useState(LABS_SERVICES[0].title)
  const [problemDescription, setProblemDescription] = useState('')
  const [expectedDeliverables, setExpectedDeliverables] = useState('')
  const [budgetRange, setBudgetRange] = useState('')
  const [timeline, setTimeline] = useState('')
  const [referenceLinks, setReferenceLinks] = useState('')
  const [consent, setConsent] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [submittedRef, setSubmittedRef] = useState('')

  const portfolioProjects = state.projects.filter(p => p.isPublicPortfolio)

  const handleEnquirySubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (!clientName.trim() || !email.trim() || !problemDescription.trim()) {
      setErrorMsg('Please fill in your name, email address, and project problem description.')
      return
    }
    if (!consent) {
      setErrorMsg('Please confirm consent so SALTICOR Labs can review your inquiry.')
      return
    }
    const emailNorm = email.trim().toLowerCase()
    const dup = state.enquiries.find(
      x => x.email.toLowerCase() === emailNorm && x.problemDescription.trim() === problemDescription.trim(),
    )
    if (dup) {
      setErrorMsg(`Duplicate inquiry detected. Your existing reference code is ${dup.referenceCode}.`)
      return
    }

    const refCode = makeLabsCode('ENQ')
    const next: LabsState = {
      ...state,
      enquiries: [
        {
          id: makeLabsId('enq'),
          referenceCode: refCode,
          clientName: clientName.trim(),
          organization: organization.trim(),
          email: emailNorm,
          phone: phone.trim(),
          projectType,
          problemDescription: problemDescription.trim(),
          expectedDeliverables: expectedDeliverables.trim(),
          budgetRange: budgetRange.trim(),
          timeline: timeline.trim(),
          referenceLinks: referenceLinks.trim(),
          consent: true,
          stage: 'new_inquiry',
          ownerMemberId: '',
          followUpDate: '',
          nextAction: 'Initial discovery review',
          internalNotes: '',
          emailAckStatus: 'pending_config',
          createdAt: Date.now(),
        },
        ...state.enquiries,
      ],
    }
    saveLabsState(next)
    setState(next)
    setSubmittedRef(refCode)
    setClientName(''); setOrganization(''); setEmail(''); setPhone(''); setProblemDescription(''); setExpectedDeliverables(''); setBudgetRange(''); setTimeline(''); setReferenceLinks(''); setConsent(false)
  }

  return (
    <div className="ev-shell">
      <div className="ev-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <Link to="/labs" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
            <ArrowLeft size={14} /> SALTICOR Labs
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/labs/services" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Services</Link>
            <Link to="/labs/projects" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Projects</Link>
            <Link to="/labs/quote-request" className="ev-btn ev-btn-primary" style={{ padding: '6px 12px' }}>Request Quote</Link>
            <Link to="/client/login" className="ev-btn ev-btn-cyan" style={{ padding: '6px 12px' }}>Client Portal</Link>
            <Link to="/labs/workspace" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
              <LockKeyhole size={13} /> Team Workspace
            </Link>
          </div>
        </div>

        {mode === 'home' && (
          <>
            <section className="ev-hero">
              <div className="ev-eyebrow"><Code2 size={14} /> SALTICOR LABS · SOFTWARE DEVELOPMENT &amp; DIGITAL SOLUTIONS</div>
              <h1>We Build Practical <span>Digital Solutions</span>.</h1>
              <p>
                Student-led software engineering division operated by SALTICOR&apos;s verified founding team. We scope honestly, build clean systems, and deliver maintainable websites, applications, automation, and internal tools.
              </p>
              <div className="ev-actions">
                <Link to="/labs/quote-request" className="ev-btn ev-btn-primary">Start a Project <ArrowRight size={15} /></Link>
                <Link to="/labs/services" className="ev-btn ev-btn-cyan">Explore Services</Link>
                <Link to="/labs/contact" className="ev-btn ev-btn-ghost">Contact Labs</Link>
              </div>
            </section>

            <section style={{ marginTop: 28 }}>
              <h2 style={{ margin: '0 0 14px' }}>Service Categories</h2>
              <div className="ev-grid ev-grid-3">
                {LABS_SERVICES.map(svc => (
                  <article key={svc.slug} className="ev-card">
                    <div className="ev-eyebrow" style={{ marginBottom: 6 }}><Layers size={12} /> {svc.category}</div>
                    <h3>{svc.title}</h3>
                    <p>{svc.summary}</p>
                    <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: '#94A3B8' }}>Custom Quote</span>
                      <Link to={`/labs/services/${svc.slug}`} className="ev-btn ev-btn-ghost" style={{ padding: '6px 10px', fontSize: 12 }}>
                        Details <ArrowRight size={12} />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section style={{ marginTop: 28 }} className="ev-panel">
              <h2 style={{ margin: '0 0 14px' }}>Delivery Process</h2>
              <div className="ev-grid ev-grid-2" style={{ gap: 14 }}>
                {LABS_PROCESS_STEPS.map(s => (
                  <div key={s.step} style={{ border: '1px solid #223047', borderRadius: 10, padding: 14, background: '#070B14' }}>
                    <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#00D5FF' }}>STEP {s.step}</span>
                    <h3 style={{ margin: '4px 0 6px', fontSize: 16 }}>{s.title}</h3>
                    <p style={{ margin: 0, fontSize: 13, color: '#94A3B8' }}>{s.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            <section style={{ marginTop: 28 }}>
              <h2 style={{ margin: '0 0 12px' }}>Industries &amp; Use Cases</h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {LABS_INDUSTRIES.map(ind => (
                  <span key={ind} className="ev-badge ev-badge-cyan" style={{ padding: '7px 12px', fontSize: 12 }}>{ind}</span>
                ))}
              </div>
            </section>

            <section style={{ marginTop: 28 }}>
              <h2 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} /> Founding Technical Team
              </h2>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: '#94A3B8' }}>
                Verified student builders operating SALTICOR Labs transparently. Zero fake team profiles or invented corporate claims.
              </p>
              <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
                {foundingMembers.map(m => (
                  <div key={m.id} className="ev-panel" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <img src={m.photo} alt={m.name} style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '1px solid #223047' }} />
                    <div>
                      <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#00D5FF' }}>{m.id}</div>
                      <strong>{m.name}</strong>
                      <div style={{ fontSize: 12, color: '#94A3B8' }}>{m.designation}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section style={{ marginTop: 28 }} className="ev-panel">
              <div className="ev-eyebrow" style={{ marginBottom: 6 }}><ShieldCheck size={13} /> TRANSPARENCY NOTICE</div>
              <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>
                SALTICOR Labs is a growing student-led technology organization. We publish zero fake client logos, zero fabricated testimonials, zero invented pricing guarantees, and zero simulated revenue. Real client case studies are published only with explicit client permission.
              </p>
            </section>
          </>
        )}

        {mode === 'services' && (
          <section>
            <div className="ev-eyebrow"><Briefcase size={13} /> SERVICES CATALOG</div>
            <h1 style={{ margin: '8px 0 16px' }}>Software Engineering Services</h1>
            <div className="ev-grid ev-grid-2" style={{ gap: 16 }}>
              {LABS_SERVICES.map(svc => (
                <article key={svc.slug} className="ev-card">
                  <h3>{svc.title}</h3>
                  <p>{svc.summary}</p>
                  <ul style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 13, color: '#CBD5E1' }}>
                    {svc.deliverables.map(d => <li key={d}>{d}</li>)}
                  </ul>
                  <Link to={`/labs/services/${svc.slug}`} className="ev-btn ev-btn-cyan" style={{ marginTop: 'auto', width: 'fit-content' }}>
                    View Scope &amp; Tech <ArrowRight size={13} />
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}

        {mode === 'service-detail' && (() => {
          const svc = LABS_SERVICES.find(s => s.slug === serviceSlug) || LABS_SERVICES[0]
          return (
            <section className="ev-panel">
              <div className="ev-eyebrow">{svc.category}</div>
              <h1 style={{ margin: '8px 0' }}>{svc.title}</h1>
              <p style={{ color: '#CBD5E1', maxWidth: 720 }}>{svc.scope}</p>
              <div className="ev-grid ev-grid-2" style={{ gap: 16, marginTop: 18 }}>
                <div style={{ border: '1px solid #223047', borderRadius: 10, padding: 14, background: '#070B14' }}>
                  <h3 style={{ margin: '0 0 8px' }}>Deliverables</h3>
                  <ul style={{ margin: 0, paddingLeft: 18, color: '#CBD5E1', fontSize: 13 }}>
                    {svc.deliverables.map(d => <li key={d}>{d}</li>)}
                  </ul>
                </div>
                <div style={{ border: '1px solid #223047', borderRadius: 10, padding: 14, background: '#070B14' }}>
                  <h3 style={{ margin: '0 0 8px' }}>Common Use Cases</h3>
                  <ul style={{ margin: 0, paddingLeft: 18, color: '#CBD5E1', fontSize: 13 }}>
                    {svc.useCases.map(u => <li key={u}>{u}</li>)}
                  </ul>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                {svc.techOptions.map(t => <span key={t} className="ev-badge ev-badge-cyan">{t}</span>)}
              </div>
              <div style={{ marginTop: 20 }}>
                <Link to="/labs/quote-request" className="ev-btn ev-btn-primary">Request a Custom Quote <ArrowRight size={14} /></Link>
              </div>
            </section>
          )
        })()}

        {mode === 'projects' && (
          <section>
            <div className="ev-eyebrow">PORTFOLIO</div>
            <h1 style={{ margin: '8px 0 12px' }}>Client Projects &amp; Case Studies</h1>
            {portfolioProjects.length === 0 ? (
              <div className="ev-empty">
                <h3 style={{ margin: '0 0 6px', color: '#F8FAFC' }}>No completed client case studies published yet.</h3>
                <p style={{ margin: '0 auto 14px', maxWidth: 520, color: '#94A3B8', fontSize: 13 }}>
                  We only publish real client work approved for public display. Submit a project inquiry to discuss your requirements with our founding team.
                </p>
                <Link to="/labs/quote-request" className="ev-btn ev-btn-primary">Start Your Project</Link>
              </div>
            ) : (
              <div className="ev-grid ev-grid-2">
                {portfolioProjects.map(p => (
                  <article key={p.id} className="ev-card">
                    <span className="ev-badge ev-badge-cyan">{p.code}</span>
                    <h3>{p.title}</h3>
                    <p>{p.summary}</p>
                    <Link to={`/labs/projects/${p.slug}`} className="ev-btn ev-btn-ghost">View Case Study</Link>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {mode === 'project-detail' && (() => {
          const proj = portfolioProjects.find(p => p.slug === projectSlug)
          if (!proj) {
            return (
              <div className="ev-empty">
                Case study not found or not approved for public display.
                <div style={{ marginTop: 12 }}><Link to="/labs/projects" className="ev-btn ev-btn-ghost">Back to Projects</Link></div>
              </div>
            )
          }
          return (
            <section className="ev-panel">
              <div className="ev-eyebrow">{proj.code}</div>
              <h1>{proj.title}</h1>
              <p style={{ color: '#CBD5E1' }}>{proj.summary}</p>
            </section>
          )
        })()}

        {(mode === 'contact' || mode === 'quote') && (
          <section className="ev-panel" style={{ maxWidth: 820 }}>
            <div className="ev-eyebrow"><Send size={13} /> {mode === 'quote' ? 'PROJECT QUOTE REQUEST' : 'CONTACT SALTICOR LABS'}</div>
            <h1 style={{ margin: '8px 0 8px' }}>Tell us about your project.</h1>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: '#94A3B8' }}>
              Every valid submission generates a unique reference code (<code>LAB-ENQ-YYYY-XXXX</code>). No automated confirmation email is claimed until email delivery is configured.
            </p>

            {submittedRef ? (
              <div className="ev-panel" style={{ borderColor: '#10b981', background: 'rgba(16,185,129,0.08)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6ee7b7', fontWeight: 700 }}>
                  <CheckCircle2 size={18} /> Inquiry Recorded Successfully
                </div>
                <p style={{ margin: '8px 0', fontSize: 13, color: '#E2E8F0' }}>
                  Reference Code: <strong style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{submittedRef}</strong>
                </p>
                <p style={{ margin: 0, fontSize: 12, color: '#94A3B8' }}>
                  Status: Saved in local Labs workspace pending production database migration. Email acknowledgement is marked &ldquo;Manual / Pending Config&rdquo;.
                </p>
                <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
                  <button type="button" className="ev-btn ev-btn-ghost" onClick={() => setSubmittedRef('')}>Submit Another Inquiry</button>
                  <Link to="/labs/workspace" className="ev-btn ev-btn-cyan">Open Team Workspace</Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnquirySubmit} className="ev-grid" style={{ gap: 12 }}>
                <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
                  <label className="ev-field">Full Name *<input className="ev-input" value={clientName} onChange={e => setClientName(e.target.value)} required /></label>
                  <label className="ev-field">Organization / Company<input className="ev-input" value={organization} onChange={e => setOrganization(e.target.value)} /></label>
                  <label className="ev-field">Email Address *<input className="ev-input" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
                  <label className="ev-field">Phone (Optional)<input className="ev-input" value={phone} onChange={e => setPhone(e.target.value)} /></label>
                  <label className="ev-field">Project Category
                    <select className="ev-select" value={projectType} onChange={e => setProjectType(e.target.value)}>
                      {LABS_SERVICES.map(s => <option key={s.slug} value={s.title}>{s.title}</option>)}
                    </select>
                  </label>
                  <label className="ev-field">Budget Range (Optional)<input className="ev-input" placeholder="e.g. Flexible / Discuss after scope" value={budgetRange} onChange={e => setBudgetRange(e.target.value)} /></label>
                  <label className="ev-field">Expected Timeline (Optional)<input className="ev-input" placeholder="e.g. 4–6 weeks" value={timeline} onChange={e => setTimeline(e.target.value)} /></label>
                  <label className="ev-field">Reference Links (Optional)<input className="ev-input" placeholder="https://..." value={referenceLinks} onChange={e => setReferenceLinks(e.target.value)} /></label>
                </div>
                <label className="ev-field">Problem Description *<textarea className="ev-textarea" rows={3} value={problemDescription} onChange={e => setProblemDescription(e.target.value)} placeholder="Describe the workflow, challenge, or software you want built..." required /></label>
                <label className="ev-field">Expected Deliverables (Optional)<textarea className="ev-textarea" rows={2} value={expectedDeliverables} onChange={e => setExpectedDeliverables(e.target.value)} placeholder="Pages, modules, integrations..." /></label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#CBD5E1', cursor: 'pointer' }}>
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                  I consent to SALTICOR Labs reviewing this inquiry strictly for project scoping and quotation purposes.
                </label>
                {errorMsg && <div style={{ color: '#fca5a5', fontSize: 13 }}>{errorMsg}</div>}
                <div>
                  <button type="submit" className="ev-btn ev-btn-primary"><Send size={14} /> Submit Project Inquiry</button>
                </div>
              </form>
            )}
          </section>
        )}

        {mode === 'workspace' && (
          <section>
            <div className="ev-eyebrow"><LockKeyhole size={13} /> INTERNAL OPERATIONS CONSOLE</div>
            <h1 style={{ margin: '8px 0 6px' }}>SALTICOR Labs Team Workspace</h1>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: '#94A3B8' }}>
              CRM pipeline, quotation generator, project &amp; task execution, founding team view, milestones, support tickets, and finance ledger. Protected by Supabase RLS once the migration is applied remotely.
            </p>
            <LabsWorkspacePanel state={state} onChange={setState} />
          </section>
        )}
      </div>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, FileText, FolderKanban, LifeBuoy, LockKeyhole, LogOut } from 'lucide-react'
import '../styles/eventsPlatform.css'
import {
  computeProjectProgress,
  loadLabsState,
  makeLabsCode,
  makeLabsId,
  saveLabsState,
  type LabsState,
} from '../lib/labsStore'

export type ClientPortalMode =
  | 'login'
  | 'dashboard'
  | 'projects'
  | 'project-detail'
  | 'quotations'
  | 'support'

const SESSION_KEY = 'salticor_client_portal_email_v1'

export function ClientPortalPage({ mode }: { mode: ClientPortalMode }) {
  const { projectId } = useParams<{ projectId?: string }>()
  const [state, setState] = useState<LabsState>(() => loadLabsState())
  const [clientEmail, setClientEmail] = useState<string>(() => {
    try { return localStorage.getItem(SESSION_KEY) || '' } catch { return '' }
  })
  const [loginInput, setLoginInput] = useState(clientEmail)

  // Support ticket form
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('Bug / Technical Issue')
  const [priority, setPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal')
  const [description, setDescription] = useState('')
  const [ticketNotice, setTicketNotice] = useState('')

  const signIn = (e: FormEvent) => {
    e.preventDefault()
    const clean = loginInput.trim().toLowerCase()
    if (!clean) return
    try { localStorage.setItem(SESSION_KEY, clean) } catch { /* ignore */ }
    setClientEmail(clean)
  }

  const signOut = () => {
    try { localStorage.removeItem(SESSION_KEY) } catch { /* ignore */ }
    setClientEmail('')
  }

  const submitTicket = (e: FormEvent) => {
    e.preventDefault()
    if (!subject.trim() || !description.trim()) return
    const code = makeLabsCode('TKT')
    const next: LabsState = {
      ...state,
      tickets: [
        {
          id: makeLabsId('tkt'),
          code,
          projectId: projectId || null,
          clientName: clientEmail || 'Portal Client',
          category,
          priority,
          subject: subject.trim(),
          description: description.trim(),
          status: 'open',
          createdAt: Date.now(),
        },
        ...state.tickets,
      ],
    }
    saveLabsState(next)
    setState(next)
    setSubject(''); setDescription('')
    setTicketNotice(`Support ticket ${code} submitted.`)
  }

  const updateMilestoneStatus = (msId: string, status: 'approved' | 'revision_requested') => {
    const next: LabsState = {
      ...state,
      milestones: state.milestones.map(m => m.id === msId ? { ...m, status, updatedAt: Date.now() } : m),
    }
    saveLabsState(next)
    setState(next)
  }

  return (
    <div className="ev-shell">
      <div className="ev-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <Link to="/labs" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
            <ArrowLeft size={14} /> SALTICOR Labs
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/client/dashboard" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Dashboard</Link>
            <Link to="/client/projects" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Projects</Link>
            <Link to="/client/quotations" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Quotations</Link>
            <Link to="/client/support" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Support</Link>
            {clientEmail && (
              <button type="button" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }} onClick={signOut}>
                <LogOut size={13} /> Sign Out
              </button>
            )}
          </div>
        </div>

        {mode === 'login' && (
          <section className="ev-panel" style={{ maxWidth: 460, margin: '40px auto' }}>
            <div className="ev-eyebrow"><LockKeyhole size={13} /> CLIENT PORTAL</div>
            <h1 style={{ margin: '8px 0 8px' }}>Sign in to SALTICOR Labs</h1>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#94A3B8' }}>
              Production deployments authenticate via Supabase Auth with strict row-level client isolation. No internal team notes or other clients&apos; records are ever exposed.
            </p>
            <form onSubmit={signIn} className="ev-grid" style={{ gap: 12 }}>
              <label className="ev-field">Client Email
                <input className="ev-input" type="email" required value={loginInput} onChange={e => setLoginInput(e.target.value)} placeholder="client@company.com" />
              </label>
              <button type="submit" className="ev-btn ev-btn-primary">Continue to Portal</button>
            </form>
            {clientEmail && (
              <div style={{ marginTop: 14, fontSize: 12, color: '#6ee7b7' }}>
                Active preview session: <strong>{clientEmail}</strong> — <Link to="/client/dashboard" style={{ color: '#00D5FF' }}>Open Dashboard →</Link>
              </div>
            )}
          </section>
        )}

        {mode === 'dashboard' && (
          <section>
            <div className="ev-eyebrow">CLIENT DASHBOARD</div>
            <h1 style={{ margin: '8px 0 14px' }}>Your Projects &amp; Deliverables</h1>
            <div className="ev-stats" style={{ marginBottom: 18 }}>
              <div className="ev-stat"><strong>{state.projects.length}</strong><span>Projects</span></div>
              <div className="ev-stat"><strong>{state.milestones.filter(m => m.status === 'pending_review').length}</strong><span>Pending Approvals</span></div>
              <div className="ev-stat"><strong>{state.quotations.length}</strong><span>Quotations</span></div>
              <div className="ev-stat"><strong>{state.tickets.filter(t => t.status !== 'closed').length}</strong><span>Open Support Tickets</span></div>
            </div>
            <div className="ev-grid ev-grid-3" style={{ gap: 14 }}>
              <Link to="/client/projects" className="ev-card" style={{ textDecoration: 'none' }}>
                <FolderKanban size={20} color="#00D5FF" />
                <h3>Projects</h3>
                <p>Track delivery stages, real task progress, and milestone approvals.</p>
              </Link>
              <Link to="/client/quotations" className="ev-card" style={{ textDecoration: 'none' }}>
                <FileText size={20} color="#00D5FF" />
                <h3>Quotations</h3>
                <p>Review structured project scopes, timelines, and payment terms.</p>
              </Link>
              <Link to="/client/support" className="ev-card" style={{ textDecoration: 'none' }}>
                <LifeBuoy size={20} color="#00D5FF" />
                <h3>Support</h3>
                <p>Submit bug reports, enhancement requests, and maintenance tickets.</p>
              </Link>
            </div>
          </section>
        )}

        {mode === 'projects' && (
          <section>
            <h1 style={{ margin: '0 0 14px' }}>Assigned Projects</h1>
            {state.projects.length === 0 ? (
              <div className="ev-empty">No projects are currently assigned to this client account.</div>
            ) : (
              <div className="ev-grid ev-grid-2" style={{ gap: 14 }}>
                {state.projects.map(p => (
                  <article key={p.id} className="ev-card">
                    <span className="ev-badge ev-badge-cyan">{p.code}</span>
                    <h3>{p.title}</h3>
                    <p>{p.summary || 'No public summary added yet.'}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                      <span style={{ fontSize: 12, color: '#94A3B8' }}>Progress: {computeProjectProgress(p.id, state.tasks)}%</span>
                      <Link to={`/client/projects/${p.id}`} className="ev-btn ev-btn-cyan" style={{ padding: '6px 10px', fontSize: 12 }}>Open Project</Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {mode === 'project-detail' && (() => {
          const proj = state.projects.find(p => p.id === projectId)
          if (!proj) return <div className="ev-empty">Project not found.</div>
          const msList = state.milestones.filter(m => m.projectId === proj.id)
          return (
            <section className="ev-panel">
              <div className="ev-eyebrow">{proj.code}</div>
              <h1 style={{ margin: '6px 0' }}>{proj.title}</h1>
              <p style={{ color: '#94A3B8', fontSize: 13 }}>Stage: {proj.stage.replace('_', ' ')} · Progress: {computeProjectProgress(proj.id, state.tasks)}%</p>
              <h3 style={{ margin: '18px 0 10px' }}>Milestones for Review</h3>
              {msList.length === 0 ? (
                <div className="ev-empty">No milestones published for review yet.</div>
              ) : (
                <div className="ev-grid" style={{ gap: 10 }}>
                  {msList.map(ms => (
                    <div key={ms.id} style={{ border: '1px solid #223047', borderRadius: 10, padding: 12, background: '#070B14', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <strong>{ms.title}</strong>
                        <div style={{ fontSize: 12, color: '#94A3B8' }}>{ms.description}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span className="ev-badge ev-badge-cyan">{ms.status.replace('_', ' ')}</span>
                        <button type="button" className="ev-btn ev-btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => updateMilestoneStatus(ms.id, 'approved')}>
                          <CheckCircle2 size={12} /> Approve
                        </button>
                        <button type="button" className="ev-btn ev-btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => updateMilestoneStatus(ms.id, 'revision_requested')}>
                          Request Revision
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })()}

        {mode === 'quotations' && (
          <section className="ev-panel">
            <h1 style={{ margin: '0 0 12px' }}>Quotations</h1>
            {state.quotations.length === 0 ? (
              <div className="ev-empty">No quotations issued yet.</div>
            ) : (
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Number</th><th>Project</th><th>Amount</th><th>Terms</th><th>Status</th></tr></thead>
                  <tbody>
                    {state.quotations.map(q => (
                      <tr key={q.id}>
                        <td style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{q.number}</td>
                        <td>{q.projectTitle}</td>
                        <td>₹{q.amountInr.toLocaleString('en-IN')}</td>
                        <td style={{ fontSize: 12, color: '#94A3B8' }}>{q.paymentTerms}</td>
                        <td><span className="ev-badge ev-badge-cyan">{q.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {mode === 'support' && (
          <section className="ev-panel" style={{ maxWidth: 720 }}>
            <h1 style={{ margin: '0 0 12px' }}>Support &amp; Maintenance Tickets</h1>
            {ticketNotice && <div style={{ color: '#6ee7b7', fontSize: 13, marginBottom: 12 }}>{ticketNotice}</div>}
            <form onSubmit={submitTicket} className="ev-grid" style={{ gap: 12 }}>
              <label className="ev-field">Subject *<input className="ev-input" required value={subject} onChange={e => setSubject(e.target.value)} /></label>
              <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
                <label className="ev-field">Category
                  <select className="ev-select" value={category} onChange={e => setCategory(e.target.value)}>
                    <option>Bug / Technical Issue</option>
                    <option>Change Request</option>
                    <option>Hosting / Domain</option>
                    <option>Maintenance</option>
                  </select>
                </label>
                <label className="ev-field">Priority
                  <select className="ev-select" value={priority} onChange={e => setPriority(e.target.value as typeof priority)}>
                    <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
                  </select>
                </label>
              </div>
              <label className="ev-field">Description *<textarea className="ev-textarea" rows={3} required value={description} onChange={e => setDescription(e.target.value)} /></label>
              <div>
                <button type="submit" className="ev-btn ev-btn-primary">Submit Support Ticket</button>
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  )
}

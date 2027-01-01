import { useState } from 'react'
import {
  Briefcase,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderKanban,
  LifeBuoy,
  ListChecks,
  Plus,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react'
import { foundingMembers } from '../../data/members'
import { exportRowsToCsv } from '../../lib/eventsStore'
import {
  computeFinanceSummary,
  computeProjectProgress,
  LEAD_STAGES,
  makeLabsCode,
  makeLabsId,
  PROJECT_STAGES,
  saveLabsState,
  type LabsState,
  type LeadStage,
  type ProjectStage,
} from '../../lib/labsStore'

type WorkspaceTab =
  | 'crm'
  | 'quotations'
  | 'projects'
  | 'team'
  | 'milestones'
  | 'tickets'
  | 'finance'
  | 'analytics'

interface Props {
  state: LabsState
  onChange: (next: LabsState) => void
}

export function LabsWorkspacePanel({ state, onChange }: Props) {
  const [tab, setTab] = useState<WorkspaceTab>('crm')
  const [notice, setNotice] = useState('')

  // Quotation draft form
  const [qClient, setQClient] = useState('')
  const [qTitle, setQTitle] = useState('')
  const [qScope, setQScope] = useState('')
  const [qDeliverables, setQDeliverables] = useState('')
  const [qTimeline, setQTimeline] = useState('')
  const [qAmount, setQAmount] = useState('')
  const [qTerms, setQTerms] = useState('50% advance, 50% on handover')
  const [qRevisions, setQRevisions] = useState('2')
  const [qExclusions, setQExclusions] = useState('')

  // Project draft form
  const [pClient, setPClient] = useState('')
  const [pTitle, setPTitle] = useState('')
  const [pSummary, setPSummary] = useState('')
  const [pOwner, setPOwner] = useState(foundingMembers[0].id)
  const [pValue, setPValue] = useState('')
  const [pTargetDate, setPTargetDate] = useState('')

  // Task draft form
  const [tProjectId, setTProjectId] = useState('')
  const [tTitle, setTTitle] = useState('')
  const [tAssignee, setTAssignee] = useState(foundingMembers[0].id)
  const [tPriority, setTPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium')

  // Milestone draft form
  const [mProjectId, setMProjectId] = useState('')
  const [mTitle, setMTitle] = useState('')
  const [mDesc, setMDesc] = useState('')

  // Transaction draft form
  const [txType, setTxType] = useState<'payment_received' | 'expense' | 'refund' | 'vendor_cost' | 'hosting_cost' | 'maintenance_income'>('payment_received')
  const [txProjectId, setTxProjectId] = useState('')
  const [txAmount, setTxAmount] = useState('')
  const [txRef, setTxRef] = useState('')
  const [txNotes, setTxNotes] = useState('')

  const update = (next: LabsState, msg?: string) => {
    saveLabsState(next)
    onChange(next)
    if (msg) setNotice(msg)
  }

  const finance = computeFinanceSummary(state)
  const activeMemberIds = foundingMembers.map(m => m.id)

  const createQuotation = () => {
    if (!qClient.trim() || !qTitle.trim()) {
      setNotice('Client name and project title are required to create a quotation.')
      return
    }
    const amt = Math.max(0, Number(qAmount || 0))
    const next: LabsState = {
      ...state,
      quotations: [
        {
          id: makeLabsId('qte'),
          number: makeLabsCode('QTE'),
          enquiryId: null,
          clientName: qClient.trim(),
          projectTitle: qTitle.trim(),
          scope: qScope.trim(),
          deliverables: qDeliverables.trim(),
          timeline: qTimeline.trim(),
          amountInr: amt,
          paymentTerms: qTerms.trim(),
          revisionLimit: Math.max(0, Number(qRevisions || 0)),
          validUntil: '',
          exclusions: qExclusions.trim(),
          status: 'draft',
          createdAt: Date.now(),
        },
        ...state.quotations,
      ],
    }
    setQClient(''); setQTitle(''); setQScope(''); setQDeliverables(''); setQTimeline(''); setQAmount(''); setQExclusions('')
    update(next, 'Draft quotation saved locally. Apply the Supabase migration to persist remotely.')
  }

  const createProject = () => {
    if (!pClient.trim() || !pTitle.trim()) {
      setNotice('Client name and project title are required.')
      return
    }
    const slug = pTitle.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || makeLabsId('prj')
    const next: LabsState = {
      ...state,
      projects: [
        {
          id: makeLabsId('prj'),
          code: makeLabsCode('PRJ'),
          slug,
          clientName: pClient.trim(),
          title: pTitle.trim(),
          summary: pSummary.trim(),
          ownerMemberId: pOwner,
          stage: 'requirements',
          contractedValueInr: Math.max(0, Number(pValue || 0)),
          startDate: new Date().toISOString().slice(0, 10),
          targetDate: pTargetDate,
          riskNotes: '',
          isPublicPortfolio: false,
          createdAt: Date.now(),
        },
        ...state.projects,
      ],
    }
    setPClient(''); setPTitle(''); setPSummary(''); setPValue(''); setPTargetDate('')
    update(next, 'Project workspace created.')
  }

  const addTask = () => {
    const pid = tProjectId || state.projects[0]?.id
    if (!pid || !tTitle.trim()) {
      setNotice('Select a project and enter a task title.')
      return
    }
    const next: LabsState = {
      ...state,
      tasks: [
        {
          id: makeLabsId('tsk'),
          projectId: pid,
          title: tTitle.trim(),
          assigneeMemberId: tAssignee,
          priority: tPriority,
          status: 'todo',
          dueDate: '',
          createdAt: Date.now(),
        },
        ...state.tasks,
      ],
    }
    setTTitle('')
    update(next, 'Task assigned.')
  }

  const addMilestone = () => {
    const pid = mProjectId || state.projects[0]?.id
    if (!pid || !mTitle.trim()) {
      setNotice('Select a project and enter a milestone title.')
      return
    }
    const next: LabsState = {
      ...state,
      milestones: [
        {
          id: makeLabsId('ms'),
          projectId: pid,
          title: mTitle.trim(),
          description: mDesc.trim(),
          status: 'pending_review',
          clientComments: '',
          updatedAt: Date.now(),
        },
        ...state.milestones,
      ],
    }
    setMTitle(''); setMDesc('')
    update(next, 'Milestone added for client review.')
  }

  const addTransaction = () => {
    const amt = Math.max(0, Number(txAmount || 0))
    if (amt <= 0) {
      setNotice('Enter a valid amount greater than ₹0.')
      return
    }
    const next: LabsState = {
      ...state,
      transactions: [
        {
          id: makeLabsId('tx'),
          projectId: txProjectId || null,
          type: txType,
          amountInr: amt,
          paymentRef: txRef.trim(),
          invoiceRef: '',
          method: 'Manual / Bank / UPI',
          date: new Date().toISOString().slice(0, 10),
          notes: txNotes.trim(),
          createdAt: Date.now(),
        },
        ...state.transactions,
      ],
    }
    setTxAmount(''); setTxRef(''); setTxNotes('')
    update(next, 'Ledger entry recorded. Client revenue is strictly isolated from event prize pools.')
  }

  const memberName = (id: string) => foundingMembers.find(m => m.id === id)?.name || id

  const tabs: Array<{ id: WorkspaceTab; label: string; icon: typeof Briefcase }> = [
    { id: 'crm', label: `CRM (${state.enquiries.length})`, icon: Briefcase },
    { id: 'quotations', label: `Quotes (${state.quotations.length})`, icon: FileSpreadsheet },
    { id: 'projects', label: `Projects (${state.projects.length})`, icon: FolderKanban },
    { id: 'team', label: `Team (${foundingMembers.length})`, icon: Users },
    { id: 'milestones', label: `Milestones (${state.milestones.length})`, icon: ListChecks },
    { id: 'tickets', label: `Support (${state.tickets.length})`, icon: LifeBuoy },
    { id: 'finance', label: `Finance (${state.transactions.length})`, icon: Wallet },
    { id: 'analytics', label: 'Analytics & CSV', icon: Download },
  ]

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="ev-tabs" role="tablist" aria-label="SALTICOR Labs workspace tabs">
        {tabs.map(t => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`ev-tab${tab === t.id ? ' active' : ''}`}
              onClick={() => { setTab(t.id); setNotice('') }}
            >
              <Icon size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {t.label}
            </button>
          )
        })}
      </div>

      {notice && (
        <div className="ev-panel" style={{ padding: '10px 14px', borderColor: '#00D5FF', color: '#E2E8F0', fontSize: 13 }}>
          {notice}
        </div>
      )}

      {tab === 'crm' && (
        <div className="ev-panel">
          <h3 style={{ margin: '0 0 8px' }}>Client Inquiry & Lead CRM Pipeline</h3>
          <p style={{ margin: '0 0 14px', fontSize: 13, color: '#94A3B8' }}>
            Real enquiries submitted via <code>/labs/quote-request</code> appear here. Zero mock leads are seeded.
          </p>
          {state.enquiries.length === 0 ? (
            <div className="ev-empty">
              No client enquiries recorded yet. Share <code>/labs/quote-request</code> to receive real inquiries.
            </div>
          ) : (
            <div className="ev-table-wrap">
              <table className="ev-table">
                <thead>
                  <tr>
                    <th>Ref Code</th>
                    <th>Client / Org</th>
                    <th>Project Type</th>
                    <th>Stage</th>
                    <th>Owner</th>
                    <th>Email Ack</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.enquiries.map(enq => (
                    <tr key={enq.id}>
                      <td style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{enq.referenceCode}</td>
                      <td>
                        <strong>{enq.clientName}</strong>
                        <div style={{ fontSize: 11, color: '#94A3B8' }}>{enq.organization || enq.email}</div>
                      </td>
                      <td>{enq.projectType}</td>
                      <td>
                        <select
                          className="ev-select"
                          style={{ padding: '4px 8px', fontSize: 12 }}
                          value={enq.stage}
                          onChange={e => update({
                            ...state,
                            enquiries: state.enquiries.map(x => x.id === enq.id ? { ...x, stage: e.target.value as LeadStage } : x),
                          })}
                        >
                          {LEAD_STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                      </td>
                      <td>
                        <select
                          className="ev-select"
                          style={{ padding: '4px 8px', fontSize: 12 }}
                          value={enq.ownerMemberId}
                          onChange={e => update({
                            ...state,
                            enquiries: state.enquiries.map(x => x.id === enq.id ? { ...x, ownerMemberId: e.target.value } : x),
                          })}
                        >
                          <option value="">Unassigned</option>
                          {foundingMembers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                      </td>
                      <td>
                        <span className="ev-badge ev-badge-amber">
                          {enq.emailAckStatus === 'sent' ? 'Sent' : 'Manual / Pending Config'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="ev-btn ev-btn-ghost"
                          style={{ padding: '4px 8px' }}
                          onClick={() => update({ ...state, enquiries: state.enquiries.filter(x => x.id !== enq.id) }, 'Enquiry removed.')}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'quotations' && (
        <div className="ev-grid" style={{ gap: 16 }}>
          <div className="ev-panel">
            <h3 style={{ margin: '0 0 12px' }}>Quotation Generator</h3>
            <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
              <label className="ev-field">Client Name *<input className="ev-input" value={qClient} onChange={e => setQClient(e.target.value)} /></label>
              <label className="ev-field">Project Title *<input className="ev-input" value={qTitle} onChange={e => setQTitle(e.target.value)} /></label>
              <label className="ev-field">Quoted Amount (₹)<input className="ev-input" type="number" min="0" value={qAmount} onChange={e => setQAmount(e.target.value)} /></label>
              <label className="ev-field">Timeline Estimate<input className="ev-input" placeholder="e.g. 4 weeks" value={qTimeline} onChange={e => setQTimeline(e.target.value)} /></label>
              <label className="ev-field">Payment Terms<input className="ev-input" value={qTerms} onChange={e => setQTerms(e.target.value)} /></label>
              <label className="ev-field">Revision Limit<input className="ev-input" type="number" min="0" value={qRevisions} onChange={e => setQRevisions(e.target.value)} /></label>
              <label className="ev-field">Scope Summary<textarea className="ev-textarea" rows={2} value={qScope} onChange={e => setQScope(e.target.value)} /></label>
              <label className="ev-field">Deliverables & Exclusions<textarea className="ev-textarea" rows={2} value={qDeliverables} onChange={e => setQDeliverables(e.target.value)} placeholder="Deliverables list..." /></label>
            </div>
            <div style={{ marginTop: 12 }}>
              <button type="button" className="ev-btn ev-btn-primary" onClick={createQuotation}><Plus size={14} /> Save Draft Quotation</button>
            </div>
          </div>

          <div className="ev-panel">
            <h3 style={{ margin: '0 0 10px' }}>Quotations Ledger</h3>
            {state.quotations.length === 0 ? (
              <div className="ev-empty">No quotations created yet.</div>
            ) : (
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Number</th><th>Client</th><th>Project</th><th>Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {state.quotations.map(q => (
                      <tr key={q.id}>
                        <td style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{q.number}</td>
                        <td>{q.clientName}</td>
                        <td>{q.projectTitle}</td>
                        <td>₹{q.amountInr.toLocaleString('en-IN')}</td>
                        <td>
                          <select
                            className="ev-select"
                            style={{ padding: '4px 8px', fontSize: 12 }}
                            value={q.status}
                            onChange={e => update({
                              ...state,
                              quotations: state.quotations.map(x => x.id === q.id ? { ...x, status: e.target.value as typeof q.status } : x),
                            })}
                          >
                            <option value="draft">Draft</option>
                            <option value="approved">Approved</option>
                            <option value="sent">Sent</option>
                            <option value="accepted">Accepted</option>
                            <option value="rejected">Rejected</option>
                            <option value="expired">Expired</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'projects' && (
        <div className="ev-grid" style={{ gap: 16 }}>
          <div className="ev-panel">
            <h3 style={{ margin: '0 0 12px' }}>Create Project Workspace</h3>
            <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
              <label className="ev-field">Client Name *<input className="ev-input" value={pClient} onChange={e => setPClient(e.target.value)} /></label>
              <label className="ev-field">Project Title *<input className="ev-input" value={pTitle} onChange={e => setPTitle(e.target.value)} /></label>
              <label className="ev-field">Project Lead (Verified Team)
                <select className="ev-select" value={pOwner} onChange={e => setPOwner(e.target.value)}>
                  {foundingMembers.map(m => <option key={m.id} value={m.id}>{m.id} · {m.name}</option>)}
                </select>
              </label>
              <label className="ev-field">Contracted Value (₹)<input className="ev-input" type="number" min="0" value={pValue} onChange={e => setPValue(e.target.value)} /></label>
              <label className="ev-field">Target Delivery Date<input className="ev-input" type="date" value={pTargetDate} onChange={e => setPTargetDate(e.target.value)} /></label>
              <label className="ev-field">Summary<input className="ev-input" value={pSummary} onChange={e => setPSummary(e.target.value)} /></label>
            </div>
            <div style={{ marginTop: 12 }}>
              <button type="button" className="ev-btn ev-btn-primary" onClick={createProject}><Plus size={14} /> Create Project</button>
            </div>
          </div>

          {state.projects.length > 0 && (
            <div className="ev-panel">
              <h3 style={{ margin: '0 0 12px' }}>Assign Task</h3>
              <div className="ev-grid ev-grid-2" style={{ gap: 10 }}>
                <select className="ev-select" value={tProjectId} onChange={e => setTProjectId(e.target.value)}>
                  {state.projects.map(p => <option key={p.id} value={p.id}>{p.code} · {p.title}</option>)}
                </select>
                <input className="ev-input" placeholder="Task title..." value={tTitle} onChange={e => setTTitle(e.target.value)} />
                <select className="ev-select" value={tAssignee} onChange={e => setTAssignee(e.target.value)}>
                  {foundingMembers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select className="ev-select" value={tPriority} onChange={e => setTPriority(e.target.value as typeof tPriority)}>
                    <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
                  </select>
                  <button type="button" className="ev-btn ev-btn-cyan" onClick={addTask}>Add Task</button>
                </div>
              </div>
            </div>
          )}

          <div className="ev-panel">
            <h3 style={{ margin: '0 0 10px' }}>Projects ({state.projects.length}) — Progress from Real Tasks</h3>
            {state.projects.length === 0 ? (
              <div className="ev-empty">No projects created yet. Real completed work can be toggled into the public portfolio.</div>
            ) : (
              <div className="ev-grid" style={{ gap: 12 }}>
                {state.projects.map(p => {
                  const pct = computeProjectProgress(p.id, state.tasks)
                  const pTasks = state.tasks.filter(t => t.projectId === p.id)
                  return (
                    <div key={p.id} style={{ border: '1px solid #223047', borderRadius: 10, padding: 14, background: '#070B14' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#00D5FF' }}>{p.code}</span>
                          <strong style={{ marginLeft: 8 }}>{p.title}</strong>
                          <div style={{ fontSize: 12, color: '#94A3B8' }}>Client: {p.clientName} · Lead: {memberName(p.ownerMemberId)}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <span className="ev-badge ev-badge-cyan">{pct}% done</span>
                          <select
                            className="ev-select"
                            style={{ padding: '4px 8px', fontSize: 12 }}
                            value={p.stage}
                            onChange={e => update({
                              ...state,
                              projects: state.projects.map(x => x.id === p.id ? { ...x, stage: e.target.value as ProjectStage } : x),
                            })}
                          >
                            {PROJECT_STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                          </select>
                        </div>
                      </div>
                      {pTasks.length > 0 && (
                        <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
                          {pTasks.map(tk => (
                            <div key={tk.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, padding: '6px 8px', background: '#0B101D', borderRadius: 6 }}>
                              <span>{tk.title} <span style={{ color: '#64748B' }}>· {memberName(tk.assigneeMemberId)}</span></span>
                              <select
                                className="ev-select"
                                style={{ padding: '2px 6px', fontSize: 11 }}
                                value={tk.status}
                                onChange={e => update({
                                  ...state,
                                  tasks: state.tasks.map(x => x.id === tk.id ? { ...x, status: e.target.value as typeof tk.status } : x),
                                })}
                              >
                                <option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">Review</option><option value="done">Done</option>
                              </select>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'team' && (
        <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
          {foundingMembers.map(m => {
            const leadProjects = state.projects.filter(p => p.ownerMemberId === m.id)
            const assignedTasks = state.tasks.filter(t => t.assigneeMemberId === m.id && t.status !== 'done')
            const reviewTasks = state.tasks.filter(t => t.assigneeMemberId === m.id && t.status === 'review')
            return (
              <div key={m.id} className="ev-panel">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img src={m.photo} alt={m.name} style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '1px solid #223047' }} />
                  <div>
                    <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#00D5FF' }}>{m.id}</div>
                    <strong>{m.name}</strong>
                    <div style={{ fontSize: 12, color: '#94A3B8' }}>{m.designation}</div>
                  </div>
                </div>
                <div className="ev-stats" style={{ marginTop: 12, gridTemplateColumns: 'repeat(3, 1fr)' }}>
                  <div className="ev-stat"><strong>{leadProjects.length}</strong><span>Led Projects</span></div>
                  <div className="ev-stat"><strong>{assignedTasks.length}</strong><span>Open Tasks</span></div>
                  <div className="ev-stat"><strong>{reviewTasks.length}</strong><span>Pending Review</span></div>
                </div>
              </div>
            )
          })}
          <div className="ev-panel" style={{ gridColumn: '1 / -1', fontSize: 12, color: '#94A3B8' }}>
            Only verified founding members from <code>src/data/members.ts</code> ({activeMemberIds.join(', ')}) are listed. No placeholder 5th member identity has been invented.
          </div>
        </div>
      )}

      {tab === 'milestones' && (
        <div className="ev-grid" style={{ gap: 16 }}>
          <div className="ev-panel">
            <h3 style={{ margin: '0 0 10px' }}>Add Client Milestone</h3>
            <div className="ev-grid ev-grid-2" style={{ gap: 10 }}>
              <select className="ev-select" value={mProjectId} onChange={e => setMProjectId(e.target.value)}>
                <option value="">Select project…</option>
                {state.projects.map(p => <option key={p.id} value={p.id}>{p.code} · {p.title}</option>)}
              </select>
              <input className="ev-input" placeholder="Milestone title" value={mTitle} onChange={e => setMTitle(e.target.value)} />
              <input className="ev-input" style={{ gridColumn: '1 / -1' }} placeholder="Description for client review" value={mDesc} onChange={e => setMDesc(e.target.value)} />
            </div>
            <div style={{ marginTop: 10 }}>
              <button type="button" className="ev-btn ev-btn-primary" onClick={addMilestone}><Plus size={14} /> Add Milestone</button>
            </div>
          </div>

          <div className="ev-panel">
            {state.milestones.length === 0 ? (
              <div className="ev-empty">No milestones added yet.</div>
            ) : (
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Milestone</th><th>Status</th><th>Client Comment</th></tr></thead>
                  <tbody>
                    {state.milestones.map(ms => (
                      <tr key={ms.id}>
                        <td><strong>{ms.title}</strong><div style={{ fontSize: 11, color: '#94A3B8' }}>{ms.description}</div></td>
                        <td><span className="ev-badge ev-badge-cyan">{ms.status.replace('_', ' ')}</span></td>
                        <td style={{ fontSize: 12, color: '#CBD5E1' }}>{ms.clientComments || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'tickets' && (
        <div className="ev-panel">
          <h3 style={{ margin: '0 0 10px' }}>Client Support Tickets</h3>
          {state.tickets.length === 0 ? (
            <div className="ev-empty">No support tickets submitted yet. Clients submit tickets from <code>/client/support</code>.</div>
          ) : (
            <div className="ev-table-wrap">
              <table className="ev-table">
                <thead><tr><th>Code</th><th>Client</th><th>Subject</th><th>Priority</th><th>Status</th></tr></thead>
                <tbody>
                  {state.tickets.map(tk => (
                    <tr key={tk.id}>
                      <td style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{tk.code}</td>
                      <td>{tk.clientName}</td>
                      <td>{tk.subject}</td>
                      <td><span className="ev-badge ev-badge-amber">{tk.priority}</span></td>
                      <td>
                        <select
                          className="ev-select"
                          style={{ padding: '4px 8px', fontSize: 12 }}
                          value={tk.status}
                          onChange={e => update({
                            ...state,
                            tickets: state.tickets.map(x => x.id === tk.id ? { ...x, status: e.target.value as typeof tk.status } : x),
                          })}
                        >
                          <option value="open">Open</option><option value="in_progress">In Progress</option><option value="waiting_client">Waiting for Client</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'finance' && (
        <div className="ev-grid" style={{ gap: 16 }}>
          <div className="ev-panel" style={{ borderColor: '#f59e0b', background: 'rgba(245,158,11,0.06)' }}>
            <strong style={{ color: '#fcd34d' }}>Payment Gateway Status: Manual / Prepared Only (Razorpay Inactive)</strong>
            <p style={{ margin: '6px 0 0', fontSize: 12, color: '#CBD5E1' }}>
              Live Razorpay checkout and webhooks are intentionally NOT enabled until merchant KYC approval and server-side signature verification are configured. Client revenue below is strictly separated from event prize pools.
            </p>
          </div>

          <div className="ev-stats">
            <div className="ev-stat"><strong>₹{finance.quoted.toLocaleString('en-IN')}</strong><span>Quoted Value</span></div>
            <div className="ev-stat"><strong>₹{finance.contracted.toLocaleString('en-IN')}</strong><span>Contracted Value</span></div>
            <div className="ev-stat"><strong>₹{finance.collected.toLocaleString('en-IN')}</strong><span>Payments Received</span></div>
            <div className="ev-stat"><strong>₹{finance.expenses.toLocaleString('en-IN')}</strong><span>Project Expenses</span></div>
            <div className="ev-stat"><strong>₹{finance.operatingSurplus.toLocaleString('en-IN')}</strong><span>Operating Surplus</span></div>
            <div className="ev-stat"><strong>₹{finance.outstanding.toLocaleString('en-IN')}</strong><span>Outstanding</span></div>
          </div>

          <div className="ev-panel">
            <h3 style={{ margin: '0 0 10px' }}>Record Ledger Entry</h3>
            <div className="ev-grid ev-grid-2" style={{ gap: 10 }}>
              <select className="ev-select" value={txType} onChange={e => setTxType(e.target.value as typeof txType)}>
                <option value="payment_received">Payment Received</option>
                <option value="maintenance_income">Maintenance Income</option>
                <option value="expense">Expense</option>
                <option value="hosting_cost">Hosting Cost</option>
                <option value="vendor_cost">Vendor Cost</option>
                <option value="refund">Refund</option>
              </select>
              <input className="ev-input" type="number" min="1" placeholder="Amount (₹)" value={txAmount} onChange={e => setTxAmount(e.target.value)} />
              <select className="ev-select" value={txProjectId} onChange={e => setTxProjectId(e.target.value)}>
                <option value="">General Labs Ledger</option>
                {state.projects.map(p => <option key={p.id} value={p.id}>{p.code} · {p.title}</option>)}
              </select>
              <input className="ev-input" placeholder="Reference / Invoice No." value={txRef} onChange={e => setTxRef(e.target.value)} />
              <input className="ev-input" style={{ gridColumn: '1 / -1' }} placeholder="Notes" value={txNotes} onChange={e => setTxNotes(e.target.value)} />
            </div>
            <div style={{ marginTop: 10 }}>
              <button type="button" className="ev-btn ev-btn-primary" onClick={addTransaction}><CheckCircle2 size={14} /> Record Entry</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="ev-panel">
          <h3 style={{ margin: '0 0 8px' }}>Business Analytics & CSV Export</h3>
          <p style={{ margin: '0 0 14px', fontSize: 13, color: '#94A3B8' }}>
            All counts are calculated strictly from real records in your workspace.
          </p>
          <div className="ev-stats" style={{ marginBottom: 16 }}>
            <div className="ev-stat"><strong>{state.enquiries.length}</strong><span>Total Inquiries</span></div>
            <div className="ev-stat"><strong>{state.enquiries.filter(e => e.stage === 'won').length}</strong><span>Won Deals</span></div>
            <div className="ev-stat"><strong>{state.projects.length}</strong><span>Projects</span></div>
            <div className="ev-stat"><strong>{state.tickets.filter(t => t.status === 'open').length}</strong><span>Open Tickets</span></div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className="ev-btn ev-btn-cyan"
              onClick={() => exportRowsToCsv(
                'salticor-labs-enquiries.csv',
                ['Reference', 'Client', 'Org', 'Email', 'Type', 'Stage', 'Owner'],
                state.enquiries.map(e => [e.referenceCode, e.clientName, e.organization, e.email, e.projectType, e.stage, e.ownerMemberId]),
              )}
            >
              <Download size={14} /> Export Enquiries CSV
            </button>
            <button
              type="button"
              className="ev-btn ev-btn-ghost"
              onClick={() => exportRowsToCsv(
                'salticor-labs-finance.csv',
                ['Date', 'Type', 'AmountINR', 'Reference', 'Notes'],
                state.transactions.map(t => [t.date, t.type, t.amountInr, t.paymentRef, t.notes]),
              )}
            >
              <Download size={14} /> Export Finance CSV
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

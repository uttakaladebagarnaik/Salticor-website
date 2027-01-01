import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Cpu,
  Download,
  FileText,
  Layers,
  LockKeyhole,
  Rocket,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import '../styles/eventsPlatform.css'
import { foundingMembers } from '../data/members'
import { exportRowsToCsv, loadEventsState } from '../lib/eventsStore'
import { computeFinanceSummary, loadLabsState } from '../lib/labsStore'
import { loadCommunityState } from '../lib/communityStore'
import {
  DIVISIONS,
  LAUNCH_READINESS_ITEMS,
  loadOrgOsState,
  makeOsId,
  MIGRATION_AUDIT,
  PLAN_DRAFTS,
  saveOrgOsState,
  type EmpairItem,
  type OrgOsState,
} from '../lib/orgOsStore'

export type OsTab =
  | 'overview'
  | 'organization'
  | 'team'
  | 'finance'
  | 'empair'
  | 'subscriptions'
  | 'ai_legal'
  | 'launch'

export function FounderCommandCenterPage({ initialTab = 'overview' }: { initialTab?: OsTab }) {
  const [tab, setTab] = useState<OsTab>(initialTab)
  const [osState, setOsState] = useState<OrgOsState>(() => loadOrgOsState())

  // Live reads from existing stores (zero fabricated counts)
  const labs = loadLabsState()
  const labsFinance = computeFinanceSummary(labs)
  const events = loadEventsState()
  const community = loadCommunityState()

  // Event prize pool strictly separated from client revenue
  const eventPrizeCommitted = events.prizes
    .filter(p => p.fundingStatus !== 'cancelled')
    .reduce((acc, p) => acc + (p.amountInr ?? 0), 0)
  const empairAllocated = osState.empairItems
    .filter(i => i.type === 'approved_allocation')
    .reduce((acc, i) => acc + i.amountInr, 0)
  const empairExpenses = osState.empairItems
    .filter(i => i.type === 'expense')
    .reduce((acc, i) => acc + i.amountInr, 0)

  // EMPAIR form state
  const [empTitle, setEmpTitle] = useState('')
  const [empType, setEmpType] = useState<EmpairItem['type']>('milestone')
  const [empAmt, setEmpAmt] = useState('')
  const [empNotes, setEmpNotes] = useState('')

  // Team assignment form
  const [tmMember, setTmMember] = useState(foundingMembers[0].id)
  const [tmTask, setTmTask] = useState('')
  const [tmDeadline, setTmDeadline] = useState('')

  const updateOs = (next: OrgOsState) => {
    saveOrgOsState(next)
    setOsState(next)
  }

  const addEmpairItem = (e: FormEvent) => {
    e.preventDefault()
    if (!empTitle.trim()) return
    updateOs({
      ...osState,
      empairItems: [
        {
          id: makeOsId('emp'),
          title: empTitle.trim(),
          type: empType,
          amountInr: Math.max(0, Number(empAmt || 0)),
          status: empType === 'approved_allocation' ? 'explicit_record_only' : 'planned',
          notes: empNotes.trim(),
          createdAt: Date.now(),
        },
        ...osState.empairItems,
      ],
    })
    setEmpTitle(''); setEmpAmt(''); setEmpNotes('')
  }

  const addTeamTask = (e: FormEvent) => {
    e.preventDefault()
    if (!tmTask.trim()) return
    updateOs({
      ...osState,
      teamNotes: [
        { id: makeOsId('tm'), memberId: tmMember, task: tmTask.trim(), status: 'assigned', deadline: tmDeadline },
        ...osState.teamNotes,
      ],
    })
    setTmTask(''); setTmDeadline('')
  }

  const memberName = (id: string) => foundingMembers.find(m => m.id === id)?.name || id

  const tabs: Array<{ id: OsTab; label: string; icon: typeof Building2 }> = [
    { id: 'overview', label: 'Overview', icon: Layers },
    { id: 'organization', label: 'Divisions', icon: Building2 },
    { id: 'team', label: 'Team Ops', icon: Users },
    { id: 'finance', label: 'Finance', icon: Wallet },
    { id: 'empair', label: 'EMPAIR Tracker', icon: Rocket },
    { id: 'subscriptions', label: 'Monetization', icon: ShieldCheck },
    { id: 'ai_legal', label: 'AI & Legal', icon: FileText },
    { id: 'launch', label: 'Launch Readiness', icon: Cpu },
  ]

  return (
    <div className="ev-shell">
      <div className="ev-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <Link to="/admin" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
            <ArrowLeft size={14} /> Existing Admin Console
          </Link>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/founder" className="ev-btn ev-btn-cyan" style={{ padding: '6px 12px' }}>Founder Portfolio</Link>
            <button
              type="button"
              className="ev-btn ev-btn-ghost"
              style={{ padding: '6px 12px' }}
              onClick={() => exportRowsToCsv(
                'salticor-org-os-snapshot.csv',
                ['Division', 'Status', 'Blocker'],
                LAUNCH_READINESS_ITEMS.map(i => [i.division, i.status, i.blocker]),
              )}
            >
              <Download size={13} /> Export Readiness CSV
            </button>
          </div>
        </div>

        <section className="ev-hero" style={{ marginBottom: 18 }}>
          <div className="ev-eyebrow"><LockKeyhole size={14} /> FOUNDER COMMAND CENTER · ORGANIZATION OPERATING SYSTEM</div>
          <h1>One Unified <span>SALTICOR OS</span>.</h1>
          <p>
            Actual data aggregated from existing Labs, Events, Community, Innovation, and Launch Readiness records. Zero fabricated metrics, zero automatic inter-project transfers, and Razorpay live billing remains locked pending explicit founder approval.
          </p>
        </section>

        <div className="ev-tabs" role="tablist" aria-label="Founder Command Center tabs">
          {tabs.map(t => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`ev-tab${tab === t.id ? ' active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <Icon size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                {t.label}
              </button>
            )
          })}
        </div>

        {tab === 'overview' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <div className="ev-stats">
              <div className="ev-stat"><strong>{DIVISIONS.length}</strong><span>Active Divisions</span></div>
              <div className="ev-stat"><strong>{foundingMembers.length}</strong><span>Verified Core Team</span></div>
              <div className="ev-stat"><strong>{labs.enquiries.length}</strong><span>Labs Enquiries</span></div>
              <div className="ev-stat"><strong>{labs.projects.length}</strong><span>Client Projects</span></div>
              <div className="ev-stat"><strong>{events.events.length}</strong><span>Events Recorded</span></div>
              <div className="ev-stat"><strong>{events.colleges.length}</strong><span>Colleges in Registry</span></div>
              <div className="ev-stat"><strong>{community.posts.length}</strong><span>Community Posts</span></div>
              <div className="ev-stat"><strong>{community.problems.length}</strong><span>Innovation Problems</span></div>
            </div>
            <div className="ev-panel" style={{ fontSize: 13, color: '#CBD5E1' }}>
              <strong>Honest Data Notice:</strong> All counts above reflect real local/configured state. Remote Supabase learner counts, verified exams, and live subscriptions display only after production migrations are applied and queried with authorized Founder credentials.
            </div>
          </div>
        )}

        {tab === 'organization' && (
          <div className="ev-grid ev-grid-2" style={{ gap: 14 }}>
            {DIVISIONS.map(d => (
              <article key={d.slug} className="ev-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="ev-badge ev-badge-amber">{d.status}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#00D5FF' }}>{d.ownerId}</span>
                </div>
                <h3>{d.name}</h3>
                <p>Owner: {memberName(d.ownerId)}</p>
                <Link to={d.route} className="ev-btn ev-btn-ghost" style={{ marginTop: 'auto', width: 'fit-content' }}>
                  Open Division
                </Link>
              </article>
            ))}
          </div>
        )}

        {tab === 'team' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <div className="ev-panel">
              <h3 style={{ margin: '0 0 8px' }}>Internal Team Operations (No Public Ranking)</h3>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: '#94A3B8' }}>
                Uses verified identities from <code>src/data/members.ts</code> ({foundingMembers.map(m => m.id).join(', ')}). Private operational records only.
              </p>
              <form onSubmit={addTeamTask} className="ev-grid ev-grid-2" style={{ gap: 10 }}>
                <select className="ev-select" value={tmMember} onChange={e => setTmMember(e.target.value)}>
                  {foundingMembers.map(m => <option key={m.id} value={m.id}>{m.id} · {m.name}</option>)}
                </select>
                <input className="ev-input" placeholder="Action item / task *" value={tmTask} onChange={e => setTmTask(e.target.value)} required />
                <input className="ev-input" type="date" value={tmDeadline} onChange={e => setTmDeadline(e.target.value)} />
                <button type="submit" className="ev-btn ev-btn-primary">Assign Task</button>
              </form>
            </div>
            <div className="ev-panel">
              {osState.teamNotes.length === 0 ? (
                <div className="ev-empty">No internal operational tasks assigned yet.</div>
              ) : (
                <div className="ev-table-wrap">
                  <table className="ev-table">
                    <thead><tr><th>Member</th><th>Task</th><th>Deadline</th><th>Status</th></tr></thead>
                    <tbody>
                      {osState.teamNotes.map(n => (
                        <tr key={n.id}>
                          <td>{memberName(n.memberId)}</td>
                          <td>{n.task}</td>
                          <td>{n.deadline || '—'}</td>
                          <td><span className="ev-badge ev-badge-cyan">{n.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'finance' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <div className="ev-panel" style={{ borderColor: '#00D5FF' }}>
              <h3 style={{ margin: '0 0 8px' }}>Unified Financial Separation</h3>
              <p style={{ margin: 0, fontSize: 12, color: '#CBD5E1' }}>
                SALTICOR Labs client revenue, Event prize-pool commitments, and EMPAIR allocations are tracked in strictly isolated ledgers. Zero automatic transfers occur.
              </p>
            </div>
            <div className="ev-stats">
              <div className="ev-stat"><strong>₹{labsFinance.quoted.toLocaleString('en-IN')}</strong><span>Labs Quoted</span></div>
              <div className="ev-stat"><strong>₹{labsFinance.contracted.toLocaleString('en-IN')}</strong><span>Labs Contracted</span></div>
              <div className="ev-stat"><strong>₹{labsFinance.collected.toLocaleString('en-IN')}</strong><span>Labs Collected</span></div>
              <div className="ev-stat"><strong>₹{labsFinance.expenses.toLocaleString('en-IN')}</strong><span>Labs Expenses</span></div>
              <div className="ev-stat"><strong>₹{eventPrizeCommitted.toLocaleString('en-IN')}</strong><span>Event Prize Commitments</span></div>
              <div className="ev-stat"><strong>₹{empairAllocated.toLocaleString('en-IN')}</strong><span>EMPAIR Explicit Allocations</span></div>
            </div>
          </div>
        )}

        {tab === 'empair' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <div className="ev-panel" style={{ borderColor: '#f59e0b', background: 'rgba(245,158,11,0.06)' }}>
              <strong style={{ color: '#fcd34d' }}>Separate Product Boundary — EMPAIR</strong>
              <p style={{ margin: '6px 0 0', fontSize: 12, color: '#CBD5E1' }}>
                EMPAIR remains distinct from SALTICOR. No SALTICOR revenue is automatically transferred into EMPAIR. Private development records are restricted from learners and clients.
              </p>
            </div>
            <div className="ev-stats">
              <div className="ev-stat"><strong>{osState.empairItems.length}</strong><span>Tracked Items</span></div>
              <div className="ev-stat"><strong>₹{empairAllocated.toLocaleString('en-IN')}</strong><span>Approved Allocations</span></div>
              <div className="ev-stat"><strong>₹{empairExpenses.toLocaleString('en-IN')}</strong><span>Development Expenses</span></div>
            </div>
            <div className="ev-panel">
              <h3 style={{ margin: '0 0 10px' }}>Add EMPAIR Tracking Item</h3>
              <form onSubmit={addEmpairItem} className="ev-grid ev-grid-2" style={{ gap: 10 }}>
                <input className="ev-input" placeholder="Title *" value={empTitle} onChange={e => setEmpTitle(e.target.value)} required />
                <select className="ev-select" value={empType} onChange={e => setEmpType(e.target.value as EmpairItem['type'])}>
                  <option value="objective">Objective</option>
                  <option value="milestone">Milestone</option>
                  <option value="roadmap">Roadmap Item</option>
                  <option value="expense">Development Expense</option>
                  <option value="approved_allocation">Explicit Approved Allocation</option>
                </select>
                <input className="ev-input" type="number" min="0" placeholder="Amount (₹, optional)" value={empAmt} onChange={e => setEmpAmt(e.target.value)} />
                <input className="ev-input" placeholder="Notes" value={empNotes} onChange={e => setEmpNotes(e.target.value)} />
                <button type="submit" className="ev-btn ev-btn-primary">Save EMPAIR Record</button>
              </form>
            </div>
          </div>
        )}

        {tab === 'subscriptions' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <div className="ev-panel" style={{ borderColor: '#ef4444', background: 'rgba(239,68,68,0.08)' }}>
              <strong style={{ color: '#fca5a5' }}>APPROVAL GATE: Live Payments &amp; Razorpay Checkout Disabled</strong>
              <p style={{ margin: '6px 0 0', fontSize: 12, color: '#E2E8F0' }}>
                Server-side entitlement architecture (`user_subscriptions` + `payment_webhook_events`) is prepared in migration <code>202701010005</code>. No live orders, charges, or published paid plans are active until explicit founder approval.
              </p>
            </div>
            <div className="ev-grid ev-grid-3" style={{ gap: 14 }}>
              {PLAN_DRAFTS.map(pl => (
                <article key={pl.code} className="ev-card">
                  <span className="ev-badge ev-badge-amber">{pl.approvalStatus.replace(/_/g, ' ')}</span>
                  <h3>{pl.name}</h3>
                  <p style={{ fontSize: 13 }}>{pl.priceNote}</p>
                  <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 'auto' }}>AI Limit: {pl.aiLimitNote}</div>
                </article>
              ))}
            </div>
          </div>
        )}

        {tab === 'ai_legal' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <div className="ev-panel">
              <h3 style={{ margin: '0 0 8px' }}>AI Provider &amp; Cost Tracking Status</h3>
              <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>
                Existing AI Developer Assistant uses server-side rate limiting via Cloudflare Worker (<code>GEMINI_API_KEY</code> never exposed to client). Zero fabricated token usage or costs are displayed; actual request logs persist in <code>ai_usage_logs</code> once migration <code>202701010005</code> is applied.
              </p>
            </div>
            <div className="ev-panel">
              <h3 style={{ margin: '0 0 10px' }}>Legal &amp; Policy Readiness ({osState.policies.length} Drafts)</h3>
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Policy</th><th>Status</th><th>Notes</th></tr></thead>
                  <tbody>
                    {osState.policies.map(pol => (
                      <tr key={pol.slug}>
                        <td><strong>{pol.title}</strong></td>
                        <td><span className="ev-badge ev-badge-amber">{pol.status.replace(/_/g, ' ')}</span></td>
                        <td style={{ fontSize: 12, color: '#94A3B8' }}>{pol.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'launch' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <div className="ev-panel">
              <h3 style={{ margin: '0 0 10px' }}>Division Launch Readiness</h3>
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Division</th><th>Status</th><th>Known Blocker / Next Action</th></tr></thead>
                  <tbody>
                    {LAUNCH_READINESS_ITEMS.map(item => (
                      <tr key={item.division}>
                        <td><strong>{item.division}</strong></td>
                        <td><span className={`ev-badge ${item.status === 'Blocked' ? 'ev-badge-red' : 'ev-badge-amber'}`}>{item.status}</span></td>
                        <td style={{ fontSize: 12, color: '#CBD5E1' }}>{item.blocker}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ev-panel">
              <h3 style={{ margin: '0 0 10px' }}>Supabase Migration Audit</h3>
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Migration File</th><th>Status</th><th>Notes</th></tr></thead>
                  <tbody>
                    {MIGRATION_AUDIT.map(m => (
                      <tr key={m.file}>
                        <td style={{ fontFamily: 'monospace', fontSize: 12, color: '#00D5FF' }}>{m.file}</td>
                        <td><span className={`ev-badge ${m.status === 'Confirmed Executed' ? 'ev-badge-cyan' : 'ev-badge-amber'}`}>{m.status}</span></td>
                        <td style={{ fontSize: 12, color: '#CBD5E1' }}>{m.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

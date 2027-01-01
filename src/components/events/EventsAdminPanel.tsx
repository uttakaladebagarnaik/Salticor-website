import { useState } from 'react'
import {
  Award,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Megaphone,
  Plus,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import {
  EVENT_FORMATS,
  READINESS_LABELS,
  type CertificateType,
  type DeliveryMode,
  type EventFormat,
  type EventsPlatformState,
  type LifecycleStage,
  type PrizeFundingStatus,
  type SponsorTier,
} from '../../data/eventsTypes'
import {
  calculateWeightedScore,
  createBlankEvent,
  exportRowsToCsv,
  getReadinessScore,
  makeCertificateCode,
  makeEventId,
} from '../../lib/eventsStore'

type AdminTab = 'events' | 'colleges' | 'teams' | 'judging' | 'prizes' | 'sponsors' | 'certs' | 'announce' | 'analytics'

export function EventsAdminPanel({
  state,
  onChange,
  onBack,
}: {
  state: EventsPlatformState
  onChange: (updater: (prev: EventsPlatformState) => EventsPlatformState) => void
  onBack: () => void
}) {
  const [tab, setTab] = useState<AdminTab>('events')
  const [msg, setMsg] = useState<string | null>(null)

  // New event form
  const [newTitle, setNewTitle] = useState('')
  const [newFormat, setNewFormat] = useState<EventFormat>('Inter-College Hackathon')
  const [newMode, setNewMode] = useState<DeliveryMode>('hybrid')
  const [newLocation, setNewLocation] = useState('')
  const [newDesc, setNewDesc] = useState('')

  // Selected event for ops
  const [selectedEventId, setSelectedEventId] = useState(state.events[0]?.id ?? '')
  const activeEvent = state.events.find(e => e.id === selectedEventId) ?? state.events[0] ?? null

  // Prize form
  const [prizeTitle, setPrizeTitle] = useState('')
  const [prizeAmount, setPrizeAmount] = useState('')
  const [prizeSource, setPrizeSource] = useState('')
  const [prizeStatus, setPrizeStatus] = useState<PrizeFundingStatus>('proposed')

  // Sponsor form
  const [sponsorName, setSponsorName] = useState('')
  const [sponsorTier, setSponsorTier] = useState<SponsorTier>('Gold Partner')
  const [sponsorEmail, setSponsorEmail] = useState('')
  const [sponsorSummary, setSponsorSummary] = useState('')

  // Certificate form
  const [certRecipient, setCertRecipient] = useState('')
  const [certType, setCertType] = useState<CertificateType>('participant')
  const [certAward, setCertAward] = useState('')

  // Announcement form
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')

  // Judge score form
  const [scoreJudge, setScoreJudge] = useState('')
  const [scoreSubId, setScoreSubId] = useState('')
  const [scoreMap, setScoreMap] = useState<Record<string, number>>({})
  const [scoreComments, setScoreComments] = useState('')

  const flash = (text: string) => {
    setMsg(text)
    window.setTimeout(() => setMsg(prev => (prev === text ? null : prev)), 2600)
  }

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    const created = createBlankEvent({
      title: newTitle,
      format: newFormat,
      deliveryMode: newMode,
      location: newLocation,
      description: newDesc,
    })
    onChange(prev => ({ ...prev, events: [created, ...prev.events] }))
    setSelectedEventId(created.id)
    setNewTitle('')
    setNewLocation('')
    setNewDesc('')
    flash(`Created draft event "${created.title}". Complete the 9-item readiness checklist before publishing.`)
  }

  const eventTeams = activeEvent ? state.teams.filter(t => t.eventId === activeEvent.id) : []
  const eventSubs = activeEvent ? state.submissions.filter(s => s.eventId === activeEvent.id) : []
  const eventPrizes = activeEvent ? state.prizes.filter(p => p.eventId === activeEvent.id) : []
  const eventScores = activeEvent ? state.scores.filter(sc => sc.eventId === activeEvent.id) : []

  return (
    <div className="ev-container">
      <div className="ev-hero">
        <div>
          <span className="ev-eyebrow"><ShieldCheck size={12} /> Organizer Console</span>
          <h1 className="ev-h1">Event Administration &amp; Readiness</h1>
          <p className="ev-lead">
            Configure hackathons, verify colleges, manage teams, approve weighted judge scores, track prize funding honestly, approve sponsors, and issue QR-verifiable certificates.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="ev-btn ev-btn-ghost" onClick={onBack}>
            ← Back to Public Events
          </button>
        </div>
      </div>

      {msg && (
        <div className="ev-badge is-emerald" style={{ height: 'auto', padding: '10px 14px', whiteSpace: 'normal' }}>
          {msg}
        </div>
      )}

      {/* Honest Security Notice */}
      <div className="ev-card" style={{ borderColor: 'rgba(245, 158, 11, 0.45)', background: 'rgba(245, 158, 11, 0.06)' }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#fcd34d' }}>
          Authorization &amp; Production Persistence Notice
        </div>
        <div style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.55 }}>
          Production enforcement uses strict Supabase RLS (`public.is_admin()`) from prepared migration <code>202701010002_events_championship_platform.sql</code> (not yet applied remotely). Until applied, changes made here persist locally in this browser for pilot setup &amp; testing. Email delivery shows honest pending state.
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="ev-tabs" role="tablist">
        {([
          ['events', 'Events & Readiness'],
          ['colleges', `Colleges (${state.colleges.length})`],
          ['teams', `Teams (${state.teams.length})`],
          ['judging', 'Judging & Scores'],
          ['prizes', `Prizes (${state.prizes.length})`],
          ['sponsors', `Sponsors (${state.sponsors.length})`],
          ['certs', `Certificates (${state.certificates.length})`],
          ['announce', 'Announcements'],
          ['analytics', 'Analytics & CSV'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`ev-tab${tab === id ? ' is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Active Event Selector */}
      {state.events.length > 0 && (
        <div className="ev-card" style={{ padding: '12px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8' }}>Active Event:</span>
          <select
            className="ev-select"
            style={{ maxWidth: 340 }}
            value={activeEvent?.id ?? ''}
            onChange={e => setSelectedEventId(e.target.value)}
          >
            {state.events.map(ev => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({ev.isPublished ? 'Published' : 'Draft'})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* TAB: EVENTS & READINESS */}
      {tab === 'events' && (
        <div className="ev-grid-2">
          <form className="ev-card" onSubmit={handleCreateEvent}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Plus size={16} color="#00d5ff" /> Create Pilot Event (Draft)
            </div>
            <label className="ev-label">
              Event Title
              <input className="ev-input" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Enter real event name when confirmed" required />
            </label>
            <div className="ev-grid-2">
              <label className="ev-label">
                Format
                <select className="ev-select" value={newFormat} onChange={e => setNewFormat(e.target.value as EventFormat)}>
                  {EVENT_FORMATS.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </label>
              <label className="ev-label">
                Delivery Mode
                <select className="ev-select" value={newMode} onChange={e => setNewMode(e.target.value as DeliveryMode)}>
                  <option value="online">Online</option>
                  <option value="offline">Offline Campus</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </label>
            </div>
            <label className="ev-label">
              Location / Platform
              <input className="ev-input" value={newLocation} onChange={e => setNewLocation(e.target.value)} placeholder="Confirmed venue or online platform" />
            </label>
            <label className="ev-label">
              Description
              <textarea className="ev-textarea" value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Clear overview, goals, and eligibility" />
            </label>
            <button type="submit" className="ev-btn ev-btn-primary">Create Draft Event</button>
          </form>

          <div className="ev-card">
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
              <ClipboardCheck size={16} color="#10b981" /> Pilot Readiness Checklist
            </div>
            {!activeEvent ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>Create a draft event on the left to review its 9-point readiness checklist.</div>
            ) : (
              <>
                {(() => {
                  const score = getReadinessScore(activeEvent.readiness)
                  return (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span className={`ev-badge ${score.ready ? 'is-emerald' : 'is-amber'}`}>
                          {score.done} / {score.total} Ready
                        </span>
                        <select
                          className="ev-select"
                          style={{ width: 170, padding: '5px 8px' }}
                          value={activeEvent.stage}
                          onChange={e => {
                            const st = e.target.value as LifecycleStage
                            onChange(prev => ({
                              ...prev,
                              events: prev.events.map(ev => (ev.id === activeEvent.id ? { ...ev, stage: st } : ev)),
                            }))
                          }}
                        >
                          <option value="draft">Draft</option>
                          <option value="registration_open">Registration Open</option>
                          <option value="live">Live</option>
                          <option value="judging">Judging</option>
                          <option value="results_published">Results Published</option>
                          <option value="completed">Completed</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                      <div style={{ display: 'grid', gap: 7 }}>
                        {READINESS_LABELS.map(item => (
                          <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#cbd5e1', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={activeEvent.readiness[item.key]}
                              onChange={e => {
                                const checked = e.target.checked
                                onChange(prev => ({
                                  ...prev,
                                  events: prev.events.map(ev =>
                                    ev.id === activeEvent.id
                                      ? { ...ev, readiness: { ...ev.readiness, [item.key]: checked } }
                                      : ev,
                                  ),
                                }))
                              }}
                            />
                            {item.label}
                          </label>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                        <button
                          type="button"
                          className={`ev-btn ${activeEvent.isPublished ? 'ev-btn-ghost' : 'ev-btn-cyan'}`}
                          onClick={() => {
                            onChange(prev => ({
                              ...prev,
                              events: prev.events.map(ev =>
                                ev.id === activeEvent.id
                                  ? { ...ev, isPublished: !ev.isPublished, stage: !ev.isPublished && ev.stage === 'draft' ? 'registration_open' : ev.stage }
                                  : ev,
                              ),
                            }))
                            flash(activeEvent.isPublished ? 'Event unpublished (Draft).' : 'Event published to /events.')
                          }}
                        >
                          {activeEvent.isPublished ? 'Unpublish Event' : 'Publish Event'}
                        </button>
                        <button
                          type="button"
                          className="ev-btn ev-btn-ghost"
                          onClick={() => {
                            onChange(prev => ({ ...prev, events: prev.events.filter(ev => ev.id !== activeEvent.id) }))
                            flash('Deleted event.')
                          }}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </>
                  )
                })()}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB: COLLEGES */}
      {tab === 'colleges' && (
        <div className="ev-card">
          <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Building2 size={16} color="#00d5ff" /> College Verification Queue
          </div>
          {state.colleges.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b' }}>No college verification requests yet. Colleges submitted from /events appear here as Pending until approved.</div>
          ) : (
            <div className="ev-table-wrap">
              <table className="ev-table">
                <thead>
                  <tr><th>College</th><th>City/State</th><th>Representative</th><th>Status</th><th>Points</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {state.colleges.map(col => (
                    <tr key={col.id}>
                      <td style={{ fontWeight: 600 }}>{col.name}</td>
                      <td>{col.city}{col.state ? `, ${col.state}` : ''}</td>
                      <td>{col.representativeName}</td>
                      <td>
                        <span className={`ev-badge ${col.verificationStatus === 'verified' ? 'is-emerald' : col.verificationStatus === 'rejected' ? 'is-crimson' : 'is-amber'}`}>
                          {col.verificationStatus.toUpperCase()}
                        </span>
                      </td>
                      <td>{col.campusPoints}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="ev-btn ev-btn-cyan ev-btn-sm" onClick={() => onChange(prev => ({ ...prev, colleges: prev.colleges.map(c => (c.id === col.id ? { ...c, verificationStatus: 'verified' } : c)) }))}>
                          Verify
                        </button>
                        <button type="button" className="ev-btn ev-btn-ghost ev-btn-sm" onClick={() => onChange(prev => ({ ...prev, colleges: prev.colleges.map(c => (c.id === col.id ? { ...c, verificationStatus: 'rejected' } : c)) }))}>
                          Reject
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

      {/* TAB: TEAMS */}
      {tab === 'teams' && (
        <div className="ev-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Registered Teams ({eventTeams.length})</div>
            <button
              type="button"
              className="ev-btn ev-btn-ghost ev-btn-sm"
              disabled={eventTeams.length === 0}
              onClick={() =>
                exportRowsToCsv(
                  'salticor_event_teams.csv',
                  ['Team', 'Invite Code', 'College', 'Members', 'Status', 'Rules Accepted'],
                  eventTeams.map(t => [t.name, t.inviteCode, t.collegeName, t.members.length, t.status, String(t.rulesAccepted)]),
                )
              }
            >
              <Download size={13} /> Export CSV
            </button>
          </div>
          {eventTeams.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b' }}>No teams registered for the selected event yet.</div>
          ) : (
            <div className="ev-table-wrap">
              <table className="ev-table">
                <thead>
                  <tr><th>Team</th><th>Code</th><th>College</th><th>Members</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {eventTeams.map(t => (
                    <tr key={t.id}>
                      <td style={{ fontWeight: 600 }}>{t.name}</td>
                      <td>{t.inviteCode}</td>
                      <td>{t.collegeName || 'Independent'}</td>
                      <td>{t.members.length}</td>
                      <td><span className={`ev-badge ${t.status === 'confirmed' ? 'is-emerald' : 'is-amber'}`}>{t.status.toUpperCase()}</span></td>
                      <td>
                        <button type="button" className="ev-btn ev-btn-cyan ev-btn-sm" onClick={() => onChange(prev => ({ ...prev, teams: prev.teams.map(x => (x.id === t.id ? { ...x, status: 'confirmed' } : x)) }))}>
                          Confirm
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

      {/* TAB: JUDGING & WEIGHTED SCORES */}
      {tab === 'judging' && (
        <div className="ev-card">
          <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Scale size={16} color="#00d5ff" /> Weighted Judging &amp; Score Engine
          </div>
          {!activeEvent || eventSubs.length === 0 ? (
            <div style={{ fontSize: 13, color: '#64748b' }}>Select an event with at least one project submission to record judge scores.</div>
          ) : (
            <form
              style={{ display: 'grid', gap: 10 }}
              onSubmit={e => {
                e.preventDefault()
                const subId = scoreSubId || eventSubs[0].id
                const weighted = calculateWeightedScore(activeEvent.judgingCriteria, scoreMap)
                onChange(prev => ({
                  ...prev,
                  scores: [
                    {
                      id: makeEventId('scr'),
                      eventId: activeEvent.id,
                      submissionId: subId,
                      judgeName: scoreJudge.trim() || 'Authorized Judge',
                      scores: { ...scoreMap },
                      weightedTotal: weighted,
                      comments: scoreComments.trim(),
                      approved: true,
                      updatedAt: Date.now(),
                    },
                    ...prev.scores,
                  ],
                }))
                setScoreComments('')
                flash(`Recorded weighted score: ${weighted}/100.`)
              }}
            >
              <div className="ev-grid-2">
                <label className="ev-label">
                  Judge Name
                  <input className="ev-input" value={scoreJudge} onChange={e => setScoreJudge(e.target.value)} placeholder="Judge identity" required />
                </label>
                <label className="ev-label">
                  Submission
                  <select className="ev-select" value={scoreSubId || eventSubs[0]?.id} onChange={e => setScoreSubId(e.target.value)}>
                    {eventSubs.map(s => <option key={s.id} value={s.id}>{s.title} — {s.teamName}</option>)}
                  </select>
                </label>
              </div>
              <div className="ev-grid-2">
                {activeEvent.judgingCriteria.map(c => (
                  <label key={c.id} className="ev-label">
                    {c.name} (0–{c.maxScore}, {c.weightPct}% weight)
                    <input
                      type="number"
                      min={0}
                      max={c.maxScore}
                      className="ev-input"
                      value={scoreMap[c.id] ?? 0}
                      onChange={e => setScoreMap(prev => ({ ...prev, [c.id]: Number(e.target.value) }))}
                    />
                  </label>
                ))}
              </div>
              <label className="ev-label">
                Reviewer Comments
                <textarea className="ev-textarea" value={scoreComments} onChange={e => setScoreComments(e.target.value)} placeholder="Constructive audit notes" />
              </label>
              <button type="submit" className="ev-btn ev-btn-primary">Submit Approved Weighted Score</button>
            </form>
          )}
          {eventScores.length > 0 && (
            <div className="ev-table-wrap">
              <table className="ev-table">
                <thead><tr><th>Judge</th><th>Submission</th><th>Weighted Score</th><th>Status</th></tr></thead>
                <tbody>
                  {eventScores.map(sc => (
                    <tr key={sc.id}>
                      <td>{sc.judgeName}</td>
                      <td>{state.submissions.find(s => s.id === sc.submissionId)?.title ?? sc.submissionId}</td>
                      <td style={{ fontWeight: 700, color: '#00d5ff' }}>{sc.weightedTotal} / 100</td>
                      <td><span className="ev-badge is-emerald">APPROVED</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: PRIZES */}
      {tab === 'prizes' && (
        <div className="ev-grid-2">
          <form
            className="ev-card"
            onSubmit={e => {
              e.preventDefault()
              if (!activeEvent || !prizeTitle.trim()) return
              onChange(prev => ({
                ...prev,
                prizes: [
                  ...prev.prizes,
                  {
                    id: makeEventId('prz'),
                    eventId: activeEvent.id,
                    title: prizeTitle.trim(),
                    category: 'team',
                    amountInr: prizeAmount ? Number(prizeAmount) : null,
                    description: '',
                    fundingSource: prizeSource.trim() || 'TBD',
                    fundingStatus: prizeStatus,
                    recipientLabel: '',
                    distributedAt: null,
                  },
                ],
              }))
              setPrizeTitle('')
              setPrizeAmount('')
              setPrizeSource('')
              flash('Added prize record with honest funding status.')
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Add Prize / Award</div>
            <label className="ev-label">Title<input className="ev-input" value={prizeTitle} onChange={e => setPrizeTitle(e.target.value)} placeholder="e.g. First Place Team Award" required /></label>
            <label className="ev-label">Amount (INR, optional)<input type="number" min={0} className="ev-input" value={prizeAmount} onChange={e => setPrizeAmount(e.target.value)} placeholder="Leave blank for non-cash" /></label>
            <label className="ev-label">Funding Source<input className="ev-input" value={prizeSource} onChange={e => setPrizeSource(e.target.value)} placeholder="Confirmed sponsor or SALTICOR" /></label>
            <label className="ev-label">
              Funding Status
              <select className="ev-select" value={prizeStatus} onChange={e => setPrizeStatus(e.target.value as PrizeFundingStatus)}>
                <option value="proposed">Proposed</option>
                <option value="sponsor_committed">Sponsor Committed</option>
                <option value="funds_received">Funds Received</option>
                <option value="approved">Approved</option>
                <option value="distributed">Distributed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <button type="submit" className="ev-btn ev-btn-cyan" disabled={!activeEvent}>Add Prize Record</button>
          </form>

          <div className="ev-card">
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Prize Funding Ledger ({eventPrizes.length})</div>
            {eventPrizes.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No prizes configured yet. Unconfirmed prizes are never marked as guaranteed.</div>
            ) : (
              eventPrizes.map(p => (
                <div key={p.id} style={{ padding: 10, borderRadius: 9, background: '#070b14', border: '1px solid #223047', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#f8fafc' }}>{p.title}</div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                      {p.amountInr !== null ? `₹${p.amountInr.toLocaleString()}` : 'Non-cash'} · Source: {p.fundingSource}
                    </div>
                  </div>
                  <span className={`ev-badge ${p.fundingStatus === 'funds_received' || p.fundingStatus === 'approved' || p.fundingStatus === 'distributed' ? 'is-emerald' : 'is-amber'}`}>
                    {p.fundingStatus.replace(/_/g, ' ').toUpperCase()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: SPONSORS */}
      {tab === 'sponsors' && (
        <div className="ev-grid-2">
          <form
            className="ev-card"
            onSubmit={e => {
              e.preventDefault()
              if (!sponsorName.trim()) return
              onChange(prev => ({
                ...prev,
                sponsors: [
                  ...prev.sponsors,
                  {
                    id: makeEventId('spn'),
                    eventId: activeEvent?.id ?? null,
                    companyName: sponsorName.trim(),
                    tier: sponsorTier,
                    contributionType: 'partnership',
                    summary: sponsorSummary.trim(),
                    status: 'pending_review',
                    contactEmail: sponsorEmail.trim(),
                    createdAt: Date.now(),
                  },
                ],
              }))
              setSponsorName('')
              setSponsorEmail('')
              setSponsorSummary('')
              flash('Sponsor added as Pending Review (not displayed publicly until approved).')
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Add Sponsor Inquiry</div>
            <label className="ev-label">Company / Organization<input className="ev-input" value={sponsorName} onChange={e => setSponsorName(e.target.value)} required /></label>
            <label className="ev-label">Package Tier<select className="ev-select" value={sponsorTier} onChange={e => setSponsorTier(e.target.value as SponsorTier)}>
              {(['Title Partner', 'Platinum Partner', 'Gold Partner', 'Silver Partner', 'Knowledge Partner', 'Prize Partner'] as const).map(t => <option key={t} value={t}>{t}</option>)}
            </select></label>
            <label className="ev-label">Contact Email<input type="email" className="ev-input" value={sponsorEmail} onChange={e => setSponsorEmail(e.target.value)} /></label>
            <label className="ev-label">Contribution Summary<input className="ev-input" value={sponsorSummary} onChange={e => setSponsorSummary(e.target.value)} /></label>
            <button type="submit" className="ev-btn ev-btn-cyan">Save Inquiry</button>
          </form>

          <div className="ev-card">
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Sponsor Approvals ({state.sponsors.length})</div>
            {state.sponsors.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No sponsor inquiries yet.</div>
            ) : (
              state.sponsors.map(sp => (
                <div key={sp.id} style={{ padding: 10, borderRadius: 9, background: '#070b14', border: '1px solid #223047', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#f8fafc' }}>{sp.companyName}</div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{sp.tier} · {sp.status.replace(/_/g, ' ')}</div>
                  </div>
                  {sp.status !== 'approved' && (
                    <button type="button" className="ev-btn ev-btn-cyan ev-btn-sm" onClick={() => onChange(prev => ({ ...prev, sponsors: prev.sponsors.map(x => (x.id === sp.id ? { ...x, status: 'approved' } : x)) }))}>
                      Approve
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: CERTIFICATES */}
      {tab === 'certs' && (
        <div className="ev-grid-2">
          <form
            className="ev-card"
            onSubmit={e => {
              e.preventDefault()
              if (!activeEvent || !certRecipient.trim()) return
              const code = makeCertificateCode()
              onChange(prev => ({
                ...prev,
                certificates: [
                  {
                    id: makeEventId('crt'),
                    eventId: activeEvent.id,
                    eventTitle: activeEvent.title,
                    code,
                    type: certType,
                    recipientName: certRecipient.trim(),
                    awardLabel: certAward.trim() || certType.replace(/_/g, ' ').toUpperCase(),
                    issuerName: 'SALTICOR',
                    status: 'valid',
                    issuedAt: Date.now(),
                  },
                  ...prev.certificates,
                ],
              }))
              setCertRecipient('')
              setCertAward('')
              flash(`Issued certificate ${code} (verify at /events/certificates/${code}).`)
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Award size={16} color="#00d5ff" /> Issue Event Certificate
            </div>
            <label className="ev-label">Recipient Name<input className="ev-input" value={certRecipient} onChange={e => setCertRecipient(e.target.value)} required /></label>
            <label className="ev-label">Type<select className="ev-select" value={certType} onChange={e => setCertType(e.target.value as CertificateType)}>
              <option value="participant">Participant</option>
              <option value="winner">Winner</option>
              <option value="runner_up">Runner-up</option>
              <option value="special_award">Special Award</option>
              <option value="volunteer">Volunteer</option>
              <option value="judge">Judge</option>
              <option value="organizing_team">Organizing Team</option>
            </select></label>
            <label className="ev-label">Award Label<input className="ev-input" value={certAward} onChange={e => setCertAward(e.target.value)} placeholder="e.g. Best Innovation" /></label>
            <button type="submit" className="ev-btn ev-btn-primary" disabled={!activeEvent}>Issue Verifiable Certificate</button>
          </form>

          <div className="ev-card">
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Issued Certificates ({state.certificates.length})</div>
            {state.certificates.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No event certificates issued yet.</div>
            ) : (
              state.certificates.map(c => (
                <div key={c.id} style={{ padding: 10, borderRadius: 9, background: '#070b14', border: '1px solid #223047', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#f8fafc' }}>{c.recipientName}</div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{c.code} · {c.awardLabel}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className={`ev-badge ${c.status === 'valid' ? 'is-emerald' : 'is-crimson'}`}>{c.status.toUpperCase()}</span>
                    {c.status === 'valid' && (
                      <button type="button" className="ev-btn ev-btn-ghost ev-btn-sm" onClick={() => onChange(prev => ({ ...prev, certificates: prev.certificates.map(x => (x.id === c.id ? { ...x, status: 'revoked' } : x)) }))}>
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: ANNOUNCEMENTS */}
      {tab === 'announce' && (
        <div className="ev-card">
          <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Megaphone size={16} color="#e63946" /> Organizer Announcements
          </div>
          <form
            style={{ display: 'grid', gap: 10 }}
            onSubmit={e => {
              e.preventDefault()
              if (!activeEvent || !annTitle.trim() || !annBody.trim()) return
              onChange(prev => ({
                ...prev,
                announcements: [
                  { id: makeEventId('ann'), eventId: activeEvent.id, title: annTitle.trim(), body: annBody.trim(), deliveryStatus: 'email_pending_config', createdAt: Date.now() },
                  ...prev.announcements,
                ],
              }))
              setAnnTitle('')
              setAnnBody('')
              flash('Announcement published in-app. Email blast status: Pending email provider configuration.')
            }}
          >
            <input className="ev-input" value={annTitle} onChange={e => setAnnTitle(e.target.value)} placeholder="Announcement title" required />
            <textarea className="ev-textarea" value={annBody} onChange={e => setAnnBody(e.target.value)} placeholder="Schedule update or participant instructions" required />
            <button type="submit" className="ev-btn ev-btn-primary" disabled={!activeEvent} style={{ justifySelf: 'start' }}>
              Publish Announcement
            </button>
          </form>
        </div>
      )}

      {/* TAB: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="ev-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Event Analytics (Actual Data Only)</div>
            <button
              type="button"
              className="ev-btn ev-btn-cyan ev-btn-sm"
              onClick={() =>
                exportRowsToCsv(
                  'salticor_events_analytics.csv',
                  ['Metric', 'Count'],
                  [
                    ['Total Events', state.events.length],
                    ['Published Events', state.events.filter(e => e.isPublished).length],
                    ['Verified Colleges', state.colleges.filter(c => c.verificationStatus === 'verified').length],
                    ['Registered Teams', state.teams.length],
                    ['Project Submissions', state.submissions.length],
                    ['Approved Scores', state.scores.filter(s => s.approved).length],
                    ['Issued Certificates', state.certificates.length],
                    ['Approved Sponsors', state.sponsors.filter(s => s.status === 'approved').length],
                  ],
                )
              }
            >
              <Download size={13} /> Export Analytics CSV
            </button>
          </div>
          <div className="ev-grid-3">
            {[
              ['Total Events', state.events.length],
              ['Verified Colleges', state.colleges.filter(c => c.verificationStatus === 'verified').length],
              ['Registered Teams', state.teams.length],
              ['Submissions', state.submissions.length],
              ['Approved Scores', state.scores.filter(s => s.approved).length],
              ['Certificates Issued', state.certificates.length],
            ].map(([label, val]) => (
              <div key={String(label)} style={{ padding: 14, borderRadius: 10, background: '#070b14', border: '1px solid #223047' }}>
                <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{label}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#f8fafc', marginTop: 4 }}>{val}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={13} color="#10b981" /> Zero invented attendance, sponsorship, or revenue figures.
          </div>
        </div>
      )}
    </div>
  )
}

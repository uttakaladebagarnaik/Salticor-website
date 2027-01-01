import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Handshake,
  ShieldCheck,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react'
import {
  EVENT_FORMATS,
  type EventFormat,
  type EventsPlatformState,
} from '../data/eventsTypes'
import {
  isSafeHttpUrl,
  loadEventsState,
  makeEventId,
  makeInviteCode,
  saveEventsState,
} from '../lib/eventsStore'
import { EventsAdminPanel } from '../components/events/EventsAdminPanel'
import '../styles/eventsPlatform.css'

type HomeTab = 'browse' | 'standings' | 'colleges' | 'sponsors'

export function EventsPage({
  mode = 'home',
}: {
  mode?: 'home' | 'detail' | 'register' | 'leaderboard' | 'projects' | 'certificate' | 'admin'
}) {
  const { eventSlug, certCode } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState<EventsPlatformState>(loadEventsState)
  const [homeTab, setHomeTab] = useState<HomeTab>('browse')
  const [formatFilter, setFormatFilter] = useState<'All' | EventFormat>('All')
  const [notice, setNotice] = useState<string | null>(null)

  // College registration request form
  const [colName, setColName] = useState('')
  const [colCity, setColCity] = useState('')
  const [colState, setColState] = useState('')
  const [colRep, setColRep] = useState('')
  const [colEmail, setColEmail] = useState('')

  // Team registration form
  const [teamName, setTeamName] = useState('')
  const [leaderName, setLeaderName] = useState('')
  const [leaderId, setLeaderId] = useState('')
  const [teamCollege, setTeamCollege] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [rulesOk, setRulesOk] = useState(false)
  const [guardianOk, setGuardianOk] = useState(false)

  // Project submission form
  const [subTeamId, setSubTeamId] = useState('')
  const [subTitle, setSubTitle] = useState('')
  const [subProblem, setSubProblem] = useState('')
  const [subSolution, setSubSolution] = useState('')
  const [subStack, setSubStack] = useState('')
  const [subRepo, setSubRepo] = useState('')
  const [subDemo, setSubDemo] = useState('')

  useEffect(() => {
    saveEventsState(state)
  }, [state])

  const updateState = (updater: (prev: EventsPlatformState) => EventsPlatformState) => {
    setState(prev => updater(prev))
  }

  const publishedEvents = useMemo(
    () =>
      state.events.filter(
        ev => ev.isPublished && (formatFilter === 'All' || ev.format === formatFilter),
      ),
    [state.events, formatFilter],
  )

  const verifiedColleges = useMemo(
    () => state.colleges.filter(c => c.verificationStatus === 'verified'),
    [state.colleges],
  )

  const approvedSponsors = useMemo(
    () => state.sponsors.filter(s => s.status === 'approved'),
    [state.sponsors],
  )

  const activeEvent = useMemo(
    () => state.events.find(e => e.slug === eventSlug) ?? null,
    [state.events, eventSlug],
  )

  const flash = (text: string) => {
    setNotice(text)
    window.setTimeout(() => setNotice(prev => (prev === text ? null : prev)), 3200)
  }

  // ---------- ADMIN MODE ----------
  if (mode === 'admin') {
    return (
      <main className="ev-page">
        <EventsAdminPanel
          state={state}
          onChange={updateState}
          onBack={() => navigate('/events')}
        />
      </main>
    )
  }

  // ---------- CERTIFICATE VERIFICATION ----------
  if (mode === 'certificate') {
    const cert = state.certificates.find(
      c => c.code.toLowerCase() === (certCode ?? '').toLowerCase(),
    )
    return (
      <main className="ev-page">
        <div className="ev-container" style={{ maxWidth: 680 }}>
          <Link to="/events" className="ev-btn ev-btn-ghost ev-btn-sm" style={{ justifySelf: 'start' }}>
            ← Back to Events
          </Link>
          <div className="ev-card" style={{ textAlign: 'center', justifyItems: 'center', padding: 32 }}>
            {!cert ? (
              <>
                <XCircle size={40} color="#ef4444" />
                <span className="ev-badge is-crimson">NOT FOUND</span>
                <h1 className="ev-h1" style={{ fontSize: 24 }}>Certificate Not Found</h1>
                <p className="ev-lead">
                  No event certificate matches code <code>{certCode}</code>.
                </p>
              </>
            ) : cert.status === 'revoked' ? (
              <>
                <XCircle size={40} color="#ef4444" />
                <span className="ev-badge is-crimson">REVOKED</span>
                <h1 className="ev-h1" style={{ fontSize: 24 }}>{cert.recipientName}</h1>
                <p className="ev-lead">This certificate ({cert.code}) has been revoked by the organizer.</p>
              </>
            ) : (
              <>
                <CheckCircle2 size={40} color="#10b981" />
                <span className="ev-badge is-emerald">VALID</span>
                <h1 className="ev-h1" style={{ fontSize: 26 }}>{cert.recipientName}</h1>
                <div style={{ fontSize: 15, color: '#00d5ff', fontWeight: 700 }}>{cert.awardLabel}</div>
                <div style={{ fontSize: 13.5, color: '#cbd5e1' }}>
                  Event: <strong>{cert.eventTitle}</strong> · Code: <code>{cert.code}</code>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  Issued by {cert.issuerName} on {new Date(cert.issuedAt).toLocaleDateString()}
                </div>
                <div style={{ fontSize: 11.5, color: '#64748b', maxWidth: 460, marginTop: 8 }}>
                  Note: SALTICOR event certificates recognize participation or awards in SALTICOR-organized competitions and are not government-accredited or university-accredited degrees.
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    )
  }

  // ---------- EVENT DETAIL / REGISTER / LEADERBOARD / PROJECTS ----------
  if (mode !== 'home') {
    if (!activeEvent) {
      return (
        <main className="ev-page">
          <div className="ev-container" style={{ maxWidth: 760 }}>
            <div className="ev-empty">
              <Calendar size={32} color="#64748b" />
              <h2 style={{ margin: 0, color: '#f8fafc' }}>Event Not Found</h2>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: 13 }}>
                No published event exists for <code>/events/{eventSlug}</code>.
              </p>
              <Link to="/events" className="ev-btn ev-btn-cyan ev-btn-sm">Browse Events</Link>
            </div>
          </div>
        </main>
      )
    }

    const evTeams = state.teams.filter(t => t.eventId === activeEvent.id)
    const evSubs = state.submissions.filter(s => s.eventId === activeEvent.id)
    const evPrizes = state.prizes.filter(p => p.eventId === activeEvent.id)
    const evAnns = state.announcements.filter(a => a.eventId === activeEvent.id)
    const evScores = state.scores.filter(sc => sc.eventId === activeEvent.id && sc.approved)

    return (
      <main className="ev-page">
        <div className="ev-container">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <Link to="/events" className="ev-btn ev-btn-ghost ev-btn-sm">← All Events</Link>
            <Link to={`/events/${activeEvent.slug}`} className={`ev-tab${mode === 'detail' ? ' is-active' : ''}`}>Overview</Link>
            <Link to={`/events/${activeEvent.slug}/register`} className={`ev-tab${mode === 'register' ? ' is-active' : ''}`}>Register &amp; Teams</Link>
            <Link to={`/events/${activeEvent.slug}/projects`} className={`ev-tab${mode === 'projects' ? ' is-active' : ''}`}>Projects ({evSubs.length})</Link>
            <Link to={`/events/${activeEvent.slug}/leaderboard`} className={`ev-tab${mode === 'leaderboard' ? ' is-active' : ''}`}>Standings</Link>
          </div>

          <div className="ev-hero">
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                <span className="ev-badge is-cyan">{activeEvent.format}</span>
                <span className="ev-badge">{activeEvent.deliveryMode.toUpperCase()}</span>
                <span className="ev-badge is-emerald">{activeEvent.stage.replace(/_/g, ' ').toUpperCase()}</span>
              </div>
              <h1 className="ev-h1">{activeEvent.title}</h1>
              {activeEvent.description && <p className="ev-lead">{activeEvent.description}</p>}
            </div>
            <Link to={`/events/${activeEvent.slug}/register`} className="ev-btn ev-btn-primary">
              Register Team →
            </Link>
          </div>

          {notice && <div className="ev-badge is-emerald" style={{ height: 'auto', padding: '10px 14px', whiteSpace: 'normal' }}>{notice}</div>}

          {mode === 'detail' && (
            <div className="ev-grid-2">
              <div className="ev-card">
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Event Details &amp; Judging Criteria</div>
                <div style={{ fontSize: 13, color: '#cbd5e1', display: 'grid', gap: 6 }}>
                  <div><strong>Location / Platform:</strong> {activeEvent.location || 'To be announced by organizer'}</div>
                  <div><strong>Team Size:</strong> {activeEvent.minTeamSize}–{activeEvent.maxTeamSize} members</div>
                  <div><strong>Registration Fee:</strong> {activeEvent.feeMode === 'free' ? 'Free' : `₹${activeEvent.feeAmountInr} (Payment integration inactive)`}</div>
                </div>
                <div className="ev-divider" />
                <div style={{ fontSize: 13, fontWeight: 700, color: '#00d5ff' }}>Judging Criteria Weights</div>
                {activeEvent.judgingCriteria.map(c => (
                  <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#cbd5e1' }}>
                    <span>{c.name}</span>
                    <span>{c.weightPct}% (0–{c.maxScore})</span>
                  </div>
                ))}
              </div>

              <div className="ev-card">
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Prize &amp; Award Transparency</div>
                {evPrizes.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#64748b' }}>Prize details have not been published yet. No unconfirmed prizes are listed as guaranteed.</div>
                ) : (
                  evPrizes.map(p => (
                    <div key={p.id} style={{ padding: 10, borderRadius: 9, background: '#070b14', border: '1px solid #223047', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 700, color: '#f8fafc' }}>{p.title}</div>
                        <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{p.amountInr !== null ? `₹${p.amountInr.toLocaleString()}` : 'Non-cash'} · {p.fundingSource}</div>
                      </div>
                      <span className={`ev-badge ${p.fundingStatus === 'funds_received' || p.fundingStatus === 'approved' || p.fundingStatus === 'distributed' ? 'is-emerald' : 'is-amber'}`}>
                        {p.fundingStatus.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </div>
                  ))
                )}
                {evAnns.length > 0 && (
                  <>
                    <div className="ev-divider" />
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#fda4af' }}>Announcements</div>
                    {evAnns.map(a => (
                      <div key={a.id} style={{ padding: 10, borderRadius: 8, background: '#070b14', border: '1px solid #223047', fontSize: 12.5 }}>
                        <div style={{ fontWeight: 700, color: '#f8fafc' }}>{a.title}</div>
                        <div style={{ color: '#94a3b8', marginTop: 3 }}>{a.body}</div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div className="ev-grid-2">
              <form
                className="ev-card"
                onSubmit={e => {
                  e.preventDefault()
                  if (!rulesOk) return flash('Please accept the event rules and privacy notice.')
                  if (!teamName.trim() || !leaderName.trim()) return
                  const dup = evTeams.some(t => t.name.toLowerCase() === teamName.trim().toLowerCase())
                  if (dup) return flash('A team with that name is already registered for this event.')
                  const code = makeInviteCode()
                  updateState(prev => ({
                    ...prev,
                    teams: [
                      ...prev.teams,
                      {
                        id: makeEventId('tm'),
                        eventId: activeEvent.id,
                        name: teamName.trim(),
                        inviteCode: code,
                        collegeName: teamCollege.trim(),
                        leaderId: leaderId.trim() || 'participant',
                        members: [{ learnerId: leaderId.trim() || 'participant', displayName: leaderName.trim(), role: 'leader' }],
                        status: 'pending',
                        rulesAccepted: true,
                        guardianConsent: guardianOk,
                        createdAt: Date.now(),
                      },
                    ],
                  }))
                  setTeamName('')
                  setLeaderName('')
                  setLeaderId('')
                  setRulesOk(false)
                  flash(`Team registered (Pending review). Invite code: ${code}`)
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Create &amp; Register Team</div>
                <span className="ev-badge is-emerald" style={{ justifySelf: 'start' }}>Free Registration Active (Paid Razorpay inactive)</span>
                <label className="ev-label">Team Name<input className="ev-input" value={teamName} onChange={e => setTeamName(e.target.value)} required /></label>
                <label className="ev-label">Team Leader Name<input className="ev-input" value={leaderName} onChange={e => setLeaderName(e.target.value)} required /></label>
                <label className="ev-label">Learner ID (optional)<input className="ev-input" value={leaderId} onChange={e => setLeaderId(e.target.value)} placeholder="SLC-LRN-XXXX" /></label>
                <label className="ev-label">College / Campus<input className="ev-input" value={teamCollege} onChange={e => setTeamCollege(e.target.value)} placeholder="College name" /></label>
                <label style={{ display: 'flex', gap: 8, fontSize: 12.5, color: '#cbd5e1', cursor: 'pointer' }}>
                  <input type="checkbox" checked={rulesOk} onChange={e => setRulesOk(e.target.checked)} />
                  I accept the event rules, code of conduct, and privacy notice.
                </label>
                <label style={{ display: 'flex', gap: 8, fontSize: 12.5, color: '#94a3b8', cursor: 'pointer' }}>
                  <input type="checkbox" checked={guardianOk} onChange={e => setGuardianOk(e.target.checked)} />
                  Guardian consent confirmed (if any member is under 18).
                </label>
                <button type="submit" className="ev-btn ev-btn-primary">Submit Team Registration</button>
              </form>

              <form
                className="ev-card"
                style={{ alignContent: 'start' }}
                onSubmit={e => {
                  e.preventDefault()
                  const target = evTeams.find(t => t.inviteCode.toUpperCase() === joinCode.trim().toUpperCase())
                  if (!target) return flash('Invite code not found for this event.')
                  if (target.members.length >= activeEvent.maxTeamSize) return flash('This team has already reached max size.')
                  updateState(prev => ({
                    ...prev,
                    teams: prev.teams.map(t =>
                      t.id === target.id
                        ? { ...t, members: [...t.members, { learnerId: makeEventId('mem'), displayName: leaderName.trim() || 'Team Member', role: 'member' }] }
                        : t,
                    ),
                  }))
                  setJoinCode('')
                  flash(`Joined team "${target.name}".`)
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Join Existing Team via Invite Code</div>
                <label className="ev-label">Invite Code<input className="ev-input" value={joinCode} onChange={e => setJoinCode(e.target.value)} placeholder="SLC-XXXX-XX" required /></label>
                <label className="ev-label">Your Display Name<input className="ev-input" value={leaderName} onChange={e => setLeaderName(e.target.value)} placeholder="Full name" required /></label>
                <button type="submit" className="ev-btn ev-btn-cyan">Join Team</button>
              </form>
            </div>
          )}

          {mode === 'projects' && (
            <div className="ev-grid-2">
              <form
                className="ev-card"
                onSubmit={e => {
                  e.preventDefault()
                  const team = evTeams.find(t => t.id === (subTeamId || evTeams[0]?.id))
                  if (!team) return flash('Register a team first before submitting a project.')
                  if (!isSafeHttpUrl(subRepo) || !isSafeHttpUrl(subDemo)) return flash('Repository and demo links must use http:// or https://.')
                  updateState(prev => ({
                    ...prev,
                    submissions: [
                      {
                        id: makeEventId('sub'),
                        eventId: activeEvent.id,
                        teamId: team.id,
                        teamName: team.name,
                        title: subTitle.trim(),
                        description: subSolution.trim(),
                        problemAddressed: subProblem.trim(),
                        solutionOverview: subSolution.trim(),
                        techStack: subStack.trim(),
                        repoUrl: subRepo.trim(),
                        demoUrl: subDemo.trim(),
                        presentationUrl: '',
                        contributions: '',
                        locked: false,
                        submittedAt: Date.now(),
                        updatedAt: Date.now(),
                      },
                      ...prev.submissions.filter(x => !(x.eventId === activeEvent.id && x.teamId === team.id)),
                    ],
                  }))
                  setSubTitle('')
                  setSubProblem('')
                  setSubSolution('')
                  setSubStack('')
                  setSubRepo('')
                  setSubDemo('')
                  flash('Project submitted successfully!')
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Submit Team Project</div>
                <label className="ev-label">
                  Team
                  <select className="ev-select" value={subTeamId || evTeams[0]?.id || ''} onChange={e => setSubTeamId(e.target.value)}>
                    {evTeams.length === 0 && <option value="">No registered teams</option>}
                    {evTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
                <label className="ev-label">Project Title<input className="ev-input" value={subTitle} onChange={e => setSubTitle(e.target.value)} required /></label>
                <label className="ev-label">Problem Addressed<textarea className="ev-textarea" value={subProblem} onChange={e => setSubProblem(e.target.value)} required /></label>
                <label className="ev-label">Solution Overview<textarea className="ev-textarea" value={subSolution} onChange={e => setSubSolution(e.target.value)} required /></label>
                <label className="ev-label">Tech Stack<input className="ev-input" value={subStack} onChange={e => setSubStack(e.target.value)} placeholder="React, TypeScript, Python…" /></label>
                <label className="ev-label">GitHub Repository URL<input className="ev-input" value={subRepo} onChange={e => setSubRepo(e.target.value)} placeholder="https://github.com/..." /></label>
                <label className="ev-label">Live Demo URL (optional)<input className="ev-input" value={subDemo} onChange={e => setSubDemo(e.target.value)} placeholder="https://..." /></label>
                <button type="submit" className="ev-btn ev-btn-primary">Submit Project</button>
              </form>

              <div className="ev-card">
                <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Project Showcase ({evSubs.length})</div>
                {evSubs.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#64748b' }}>No project submissions yet.</div>
                ) : (
                  evSubs.map(s => (
                    <div key={s.id} style={{ padding: 12, borderRadius: 10, background: '#070b14', border: '1px solid #223047', display: 'grid', gap: 5 }}>
                      <div style={{ fontWeight: 700, color: '#f8fafc' }}>{s.title}</div>
                      <div style={{ fontSize: 12, color: '#00d5ff' }}>Team: {s.teamName} · {s.techStack}</div>
                      <div style={{ fontSize: 12.5, color: '#94a3b8' }}>{s.solutionOverview}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {mode === 'leaderboard' && (
            <div className="ev-card">
              <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
                <Trophy size={16} color="#fcd34d" /> Official Verified Standings
              </div>
              {evScores.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748b' }}>No approved judge scores published yet. Practice-only XP is never mixed with competition standings.</div>
              ) : (
                <div className="ev-table-wrap">
                  <table className="ev-table">
                    <thead><tr><th>Rank</th><th>Project</th><th>Judge</th><th>Approved Score</th></tr></thead>
                    <tbody>
                      {[...evScores]
                        .sort((a, b) => b.weightedTotal - a.weightedTotal)
                        .map((sc, i) => (
                          <tr key={sc.id}>
                            <td style={{ fontWeight: 800, color: '#fcd34d' }}>#{i + 1}</td>
                            <td style={{ fontWeight: 600 }}>{evSubs.find(s => s.id === sc.submissionId)?.title ?? 'Submission'}</td>
                            <td>{sc.judgeName}</td>
                            <td style={{ fontWeight: 700, color: '#00d5ff' }}>{sc.weightedTotal} / 100</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    )
  }

  // ---------- EVENTS HOMEPAGE (/events) ----------
  return (
    <main className="ev-page">
      <div className="ev-container">
        <div className="ev-hero">
          <div>
            <span className="ev-eyebrow"><Trophy size={12} /> SALTICOR Competitions</span>
            <h1 className="ev-h1">Campus Championships &amp; Hackathons</h1>
            <p className="ev-lead">
              Official platform for inter-college hackathons, coding competitions, defensive CTF challenges, AI/ML builds, and Campus vs Campus championships organized by SALTICOR.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/events/admin" className="ev-btn ev-btn-cyan">
              <ShieldCheck size={15} /> Organizer Console
            </Link>
          </div>
        </div>

        {notice && <div className="ev-badge is-emerald" style={{ height: 'auto', padding: '10px 14px', whiteSpace: 'normal' }}>{notice}</div>}

        <div className="ev-tabs" role="tablist">
          <button type="button" className={`ev-tab${homeTab === 'browse' ? ' is-active' : ''}`} onClick={() => setHomeTab('browse')}>
            <Calendar size={14} /> Events ({publishedEvents.length})
          </button>
          <button type="button" className={`ev-tab${homeTab === 'standings' ? ' is-active' : ''}`} onClick={() => setHomeTab('standings')}>
            <Trophy size={14} /> Campus Standings
          </button>
          <button type="button" className={`ev-tab${homeTab === 'colleges' ? ' is-active' : ''}`} onClick={() => setHomeTab('colleges')}>
            <Building2 size={14} /> Colleges ({verifiedColleges.length})
          </button>
          <button type="button" className={`ev-tab${homeTab === 'sponsors' ? ' is-active' : ''}`} onClick={() => setHomeTab('sponsors')}>
            <Handshake size={14} /> Sponsorship
          </button>
        </div>

        {homeTab === 'browse' && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <select className="ev-select" style={{ maxWidth: 320 }} value={formatFilter} onChange={e => setFormatFilter(e.target.value as 'All' | EventFormat)}>
                <option value="All">All Competition Formats ({EVENT_FORMATS.length})</option>
                {EVENT_FORMATS.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>

            {publishedEvents.length === 0 ? (
              <div className="ev-empty">
                <Trophy size={34} color="#00d5ff" />
                <h2 style={{ margin: 0, color: '#f8fafc', fontSize: 19 }}>Pilot Event Ready for Organizer Configuration</h2>
                <p style={{ margin: 0, maxWidth: 560, color: '#94a3b8', fontSize: 13.5, lineHeight: 1.6 }}>
                  No public events are published yet — SALTICOR never displays fake events, countdowns, sponsors, or unconfirmed prizes. Founding organizers can create and verify the first pilot hackathon inside the Organizer Console.
                </p>
                <Link to="/events/admin" className="ev-btn ev-btn-primary">
                  Configure First Pilot Event →
                </Link>
              </div>
            ) : (
              <div className="ev-grid-2">
                {publishedEvents.map(ev => (
                  <div key={ev.id} className="ev-card">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <span className="ev-badge is-cyan">{ev.format}</span>
                      <span className="ev-badge">{ev.deliveryMode.toUpperCase()}</span>
                      <span className="ev-badge is-emerald">{ev.stage.replace(/_/g, ' ').toUpperCase()}</span>
                    </div>
                    <h2 style={{ margin: 0, fontSize: 20, color: '#f8fafc' }}>{ev.title}</h2>
                    {ev.description && <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8', lineHeight: 1.55 }}>{ev.description}</p>}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                      <Link to={`/events/${ev.slug}`} className="ev-btn ev-btn-cyan ev-btn-sm">View Details</Link>
                      <Link to={`/events/${ev.slug}/register`} className="ev-btn ev-btn-primary ev-btn-sm">Register</Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="ev-card">
              <div style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
                <Users size={15} color="#00d5ff" /> Supported Competition Formats
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EVENT_FORMATS.map(fmt => (
                  <span key={fmt} className="ev-badge">{fmt}</span>
                ))}
              </div>
            </div>
          </>
        )}

        {homeTab === 'standings' && (
          <div className="ev-card">
            <div style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc' }}>Campus vs Campus Championship Standings</div>
            <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>
              Points are strictly derived from approved official event results — practice-only XP is never mixed here.
            </p>
            {verifiedColleges.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No verified colleges have recorded competition points yet.</div>
            ) : (
              <div className="ev-table-wrap">
                <table className="ev-table">
                  <thead><tr><th>Rank</th><th>College</th><th>Location</th><th>Verified Points</th></tr></thead>
                  <tbody>
                    {[...verifiedColleges]
                      .sort((a, b) => b.campusPoints - a.campusPoints)
                      .map((c, idx) => (
                        <tr key={c.id}>
                          <td style={{ fontWeight: 800, color: '#fcd34d' }}>#{idx + 1}</td>
                          <td style={{ fontWeight: 600 }}>{c.name}</td>
                          <td>{c.city}{c.state ? `, ${c.state}` : ''}</td>
                          <td style={{ fontWeight: 700, color: '#00d5ff' }}>{c.campusPoints}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {homeTab === 'colleges' && (
          <div className="ev-grid-2">
            <form
              className="ev-card"
              onSubmit={e => {
                e.preventDefault()
                if (!colName.trim()) return
                const dup = state.colleges.some(c => c.name.toLowerCase() === colName.trim().toLowerCase())
                if (dup) return flash('This college is already registered or pending verification.')
                updateState(prev => ({
                  ...prev,
                  colleges: [
                    ...prev.colleges,
                    {
                      id: makeEventId('col'),
                      name: colName.trim(),
                      city: colCity.trim(),
                      state: colState.trim(),
                      representativeName: colRep.trim(),
                      officialEmail: colEmail.trim(),
                      verificationStatus: 'pending',
                      campusPoints: 0,
                      createdAt: Date.now(),
                    },
                  ],
                }))
                setColName('')
                setColCity('')
                setColState('')
                setColRep('')
                setColEmail('')
                flash('College registration submitted as PENDING until verified by an authorized administrator.')
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Request College Verification</div>
              <label className="ev-label">College / Campus Name<input className="ev-input" value={colName} onChange={e => setColName(e.target.value)} required /></label>
              <div className="ev-grid-2">
                <label className="ev-label">City<input className="ev-input" value={colCity} onChange={e => setColCity(e.target.value)} /></label>
                <label className="ev-label">State<input className="ev-input" value={colState} onChange={e => setColState(e.target.value)} /></label>
              </div>
              <label className="ev-label">Representative Name<input className="ev-input" value={colRep} onChange={e => setColRep(e.target.value)} required /></label>
              <label className="ev-label">Official Email<input type="email" className="ev-input" value={colEmail} onChange={e => setColEmail(e.target.value)} required /></label>
              <button type="submit" className="ev-btn ev-btn-primary">Submit Verification Request</button>
            </form>

            <div className="ev-card">
              <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>Verified Colleges Directory ({verifiedColleges.length})</div>
              {verifiedColleges.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748b' }}>No colleges verified yet. Unverified submissions remain hidden from the public directory until approved.</div>
              ) : (
                verifiedColleges.map(c => (
                  <div key={c.id} style={{ padding: 10, borderRadius: 9, background: '#070b14', border: '1px solid #223047', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#f8fafc' }}>{c.name}</div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{c.city}{c.state ? `, ${c.state}` : ''}</div>
                    </div>
                    <span className="ev-badge is-emerald">VERIFIED</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {homeTab === 'sponsors' && (
          <div className="ev-card">
            <div style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Award size={16} color="#00d5ff" /> Official Sponsorship &amp; Partnerships
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', lineHeight: 1.6 }}>
              SALTICOR offers Title, Platinum, Gold, Silver, Knowledge, and Prize Partner tiers. Businesses are only displayed publicly after administrator approval — zero invented sponsor commitments.
            </p>
            {approvedSponsors.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748b' }}>No approved sponsors listed yet. Organizers can record and approve inquiries in the Organizer Console.</div>
            ) : (
              <div className="ev-grid-3">
                {approvedSponsors.map(sp => (
                  <div key={sp.id} style={{ padding: 14, borderRadius: 10, background: '#070b14', border: '1px solid #223047' }}>
                    <span className="ev-badge is-cyan">{sp.tier}</span>
                    <div style={{ fontWeight: 700, color: '#f8fafc', marginTop: 8 }}>{sp.companyName}</div>
                    {sp.summary && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{sp.summary}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

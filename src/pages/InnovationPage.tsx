import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, FileCheck2, Lightbulb, Rocket, Send, ShieldCheck } from 'lucide-react'
import '../styles/eventsPlatform.css'
import {
  INNOVATION_STAGES,
  loadCommunityState,
  makeCommCode,
  makeCommId,
  saveCommunityState,
  slugifyText,
  type CommunityState,
  type InnovationStage,
} from '../lib/communityStore'

export type InnovationMode =
  | 'home'
  | 'problems'
  | 'problem-detail'
  | 'ideas'
  | 'submit-idea'
  | 'projects'
  | 'incubator'

const EVAL_CRITERIA = [
  'Problem significance',
  'User need',
  'Technical feasibility',
  'Innovation',
  'Potential impact',
  'Sustainability',
  'Implementation effort',
]

export function InnovationPage({ mode }: { mode: InnovationMode }) {
  const { problemSlug } = useParams<{ problemSlug?: string }>()
  const [state, setState] = useState<CommunityState>(() => loadCommunityState())

  // Problem submission state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [affectedUsers, setAffectedUsers] = useState('')
  const [domain, setDomain] = useState('Education & Campus')
  const [locationRegion, setLocationRegion] = useState('')
  const [expectedImpact, setExpectedImpact] = useState('')
  const [visibility, setVisibility] = useState<'public' | 'private' | 'restricted'>('public')
  const [consent, setConsent] = useState(false)
  const [submittedRef, setSubmittedRef] = useState('')

  // IP / contributor record form
  const [agProject, setAgProject] = useState('')
  const [agName, setAgName] = useState('')
  const [agContribution, setAgContribution] = useState('')
  const [agOwnership, setAgOwnership] = useState('Retained by contributor(s) pending written agreement')
  const [agLicense, setAgLicense] = useState('Undecided / Under Review')

  const update = (next: CommunityState) => {
    saveCommunityState(next)
    setState(next)
  }

  const submitProblem = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !description.trim() || !consent) return
    const ref = makeCommCode('PRB')
    update({
      ...state,
      problems: [
        {
          id: makeCommId('prb'),
          slug: slugifyText(title),
          referenceCode: ref,
          title: title.trim(),
          description: description.trim(),
          affectedUsers: affectedUsers.trim(),
          domain,
          locationRegion: locationRegion.trim(),
          expectedImpact: expectedImpact.trim(),
          visibility,
          consent: true,
          stage: 'problem_submitted',
          createdAt: Date.now(),
        },
        ...state.problems,
      ],
    })
    setSubmittedRef(ref)
    setTitle(''); setDescription(''); setAffectedUsers(''); setLocationRegion(''); setExpectedImpact(''); setConsent(false)
  }

  const addAgreement = (e: FormEvent) => {
    e.preventDefault()
    if (!agProject.trim() || !agName.trim()) return
    update({
      ...state,
      agreements: [
        {
          id: makeCommId('agr'),
          projectTitle: agProject.trim(),
          contributorName: agName.trim(),
          contributionSummary: agContribution.trim(),
          ownershipNote: agOwnership.trim(),
          licenseNote: agLicense.trim(),
          status: 'draft_unsigned',
          updatedAt: Date.now(),
        },
        ...state.agreements,
      ],
    })
    setAgProject(''); setAgName(''); setAgContribution('')
  }

  return (
    <div className="ev-shell">
      <div className="ev-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <Link to="/innovation" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>
            <ArrowLeft size={14} /> Innovation Lab
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link to="/innovation/problems" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>Problems</Link>
            <Link to="/innovation/submit-idea" className="ev-btn ev-btn-primary" style={{ padding: '6px 12px' }}>Submit Problem / Idea</Link>
            <Link to="/innovation/incubator" className="ev-btn ev-btn-cyan" style={{ padding: '6px 12px' }}>Incubator &amp; IP</Link>
            <Link to="/labs" className="ev-btn ev-btn-ghost" style={{ padding: '6px 12px' }}>SALTICOR Labs</Link>
          </div>
        </div>

        {mode === 'home' && (
          <>
            <section className="ev-hero">
              <div className="ev-eyebrow"><Lightbulb size={14} /> SALTICOR INNOVATION LAB</div>
              <h1>Real-World Problems. <span>Practical Solutions</span>.</h1>
              <p>
                Structured discovery and incubation pipeline from initial problem statement to prototype and pilot testing. Submitted ideas are never claimed as validated until reviewed.
              </p>
              <div className="ev-actions">
                <Link to="/innovation/submit-idea" className="ev-btn ev-btn-primary">Submit a Problem</Link>
                <Link to="/innovation/problems" className="ev-btn ev-btn-cyan">Browse Problems</Link>
                <Link to="/innovation/incubator" className="ev-btn ev-btn-ghost">Incubator &amp; IP Records</Link>
              </div>
            </section>

            <section style={{ marginTop: 24 }} className="ev-panel">
              <h2 style={{ margin: '0 0 12px' }}>Transparent Evaluation Criteria</h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EVAL_CRITERIA.map(c => <span key={c} className="ev-badge ev-badge-cyan" style={{ padding: '7px 12px' }}>{c}</span>)}
              </div>
            </section>

            <section style={{ marginTop: 20 }} className="ev-panel">
              <div className="ev-eyebrow" style={{ marginBottom: 6 }}><ShieldCheck size={13} /> STUDENT IP PROTECTION</div>
              <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>
                SALTICOR does <strong>not</strong> automatically claim ownership of ideas or projects submitted by students or teams. Commercial development requires documented contributor records and signed written agreements.
              </p>
            </section>
          </>
        )}

        {(mode === 'problems' || mode === 'ideas' || mode === 'projects') && (
          <section>
            <h1 style={{ margin: '0 0 14px' }}>Submitted Problems &amp; Exploration Pipeline</h1>
            {state.problems.length === 0 ? (
              <div className="ev-empty">No problem statements submitted yet. Be the first to document a real-world challenge.</div>
            ) : (
              <div className="ev-grid ev-grid-2" style={{ gap: 14 }}>
                {state.problems.map(prb => (
                  <article key={prb.id} className="ev-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="ev-badge ev-badge-cyan">{prb.referenceCode}</span>
                      <span style={{ fontSize: 11, color: '#94A3B8' }}>{prb.visibility}</span>
                    </div>
                    <h3>{prb.title}</h3>
                    <p>{prb.description}</p>
                    <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="ev-badge ev-badge-amber">{prb.stage.replace(/_/g, ' ')}</span>
                      <Link to={`/innovation/problems/${prb.slug}`} className="ev-btn ev-btn-ghost" style={{ padding: '5px 10px', fontSize: 12 }}>Details</Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {mode === 'problem-detail' && (() => {
          const prb = state.problems.find(p => p.slug === problemSlug)
          if (!prb) return <div className="ev-empty">Problem statement not found.</div>
          return (
            <section className="ev-panel">
              <div className="ev-eyebrow">{prb.referenceCode} · {prb.domain}</div>
              <h1 style={{ margin: '6px 0' }}>{prb.title}</h1>
              <p style={{ color: '#CBD5E1' }}>{prb.description}</p>
              <div style={{ fontSize: 13, color: '#94A3B8', marginTop: 10 }}>
                Affected users: {prb.affectedUsers || '—'} · Region: {prb.locationRegion || '—'} · Stage: {prb.stage.replace(/_/g, ' ')}
              </div>
            </section>
          )
        })()}

        {mode === 'submit-idea' && (
          <section className="ev-panel" style={{ maxWidth: 780 }}>
            <h1 style={{ margin: '0 0 8px' }}>Submit a Real-World Problem Statement</h1>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#94A3B8' }}>
              Avoid unnecessary sensitive personal information. Submissions enter stage <strong>Problem Submitted</strong> for review.
            </p>
            {submittedRef ? (
              <div className="ev-panel" style={{ borderColor: '#10b981', background: 'rgba(16,185,129,0.08)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6ee7b7', fontWeight: 700 }}>
                  <CheckCircle2 size={18} /> Problem Statement Recorded
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>Reference Code: <strong style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{submittedRef}</strong></p>
              </div>
            ) : (
              <form onSubmit={submitProblem} className="ev-grid" style={{ gap: 12 }}>
                <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
                  <label className="ev-field">Problem Title *<input className="ev-input" required value={title} onChange={e => setTitle(e.target.value)} /></label>
                  <label className="ev-field">Domain / Industry<input className="ev-input" value={domain} onChange={e => setDomain(e.target.value)} /></label>
                  <label className="ev-field">Affected Users<input className="ev-input" value={affectedUsers} onChange={e => setAffectedUsers(e.target.value)} /></label>
                  <label className="ev-field">Region / Location<input className="ev-input" placeholder="e.g. Odisha, India" value={locationRegion} onChange={e => setLocationRegion(e.target.value)} /></label>
                </div>
                <label className="ev-field">Problem Description *<textarea className="ev-textarea" rows={3} required value={description} onChange={e => setDescription(e.target.value)} /></label>
                <div className="ev-grid ev-grid-2" style={{ gap: 12 }}>
                  <label className="ev-field">Expected Impact<input className="ev-input" value={expectedImpact} onChange={e => setExpectedImpact(e.target.value)} /></label>
                  <label className="ev-field">Visibility
                    <select className="ev-select" value={visibility} onChange={e => setVisibility(e.target.value as typeof visibility)}>
                      <option value="public">Public</option>
                      <option value="restricted">Restricted</option>
                      <option value="private">Private</option>
                    </select>
                  </label>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#CBD5E1' }}>
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                  I consent to SALTICOR reviewing this problem statement under the stated visibility setting.
                </label>
                <div><button type="submit" className="ev-btn ev-btn-primary"><Send size={14} /> Submit Problem</button></div>
              </form>
            )}
          </section>
        )}

        {mode === 'incubator' && (
          <div className="ev-grid" style={{ gap: 16 }}>
            <section className="ev-panel">
              <h1 style={{ margin: '0 0 10px' }}><Rocket size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> 11-Stage Incubation Pipeline</h1>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                {INNOVATION_STAGES.map((s, idx) => (
                  <span key={s.id} className="ev-badge ev-badge-cyan">{idx + 1}. {s.label}</span>
                ))}
              </div>
              {state.problems.length > 0 && (
                <div className="ev-table-wrap">
                  <table className="ev-table">
                    <thead><tr><th>Ref</th><th>Problem</th><th>Pipeline Stage</th></tr></thead>
                    <tbody>
                      {state.problems.map(prb => (
                        <tr key={prb.id}>
                          <td style={{ fontFamily: 'monospace', color: '#00D5FF' }}>{prb.referenceCode}</td>
                          <td>{prb.title}</td>
                          <td>
                            <select
                              className="ev-select"
                              style={{ padding: '4px 8px', fontSize: 12 }}
                              value={prb.stage}
                              onChange={e => update({
                                ...state,
                                problems: state.problems.map(x => x.id === prb.id ? { ...x, stage: e.target.value as InnovationStage } : x),
                              })}
                            >
                              {INNOVATION_STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="ev-panel">
              <h2 style={{ margin: '0 0 8px' }}><FileCheck2 size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} /> IP &amp; Contributor Agreement Records</h2>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: '#94A3B8' }}>
                Editable templates only — unsigned records are always marked <strong>draft_unsigned</strong> and never represented as executed legal agreements.
              </p>
              <form onSubmit={addAgreement} className="ev-grid ev-grid-2" style={{ gap: 10, marginBottom: 14 }}>
                <input className="ev-input" placeholder="Project Title *" value={agProject} onChange={e => setAgProject(e.target.value)} required />
                <input className="ev-input" placeholder="Contributor Name *" value={agName} onChange={e => setAgName(e.target.value)} required />
                <input className="ev-input" placeholder="Contribution Summary" value={agContribution} onChange={e => setAgContribution(e.target.value)} />
                <input className="ev-input" placeholder="Ownership Note" value={agOwnership} onChange={e => setAgOwnership(e.target.value)} />
                <input className="ev-input" placeholder="License Note" value={agLicense} onChange={e => setAgLicense(e.target.value)} />
                <button type="submit" className="ev-btn ev-btn-primary">Add Draft Record</button>
              </form>
              {state.agreements.length === 0 ? (
                <div className="ev-empty">No contributor agreement records added yet.</div>
              ) : (
                <div className="ev-table-wrap">
                  <table className="ev-table">
                    <thead><tr><th>Project</th><th>Contributor</th><th>Ownership</th><th>Status</th></tr></thead>
                    <tbody>
                      {state.agreements.map(a => (
                        <tr key={a.id}>
                          <td>{a.projectTitle}</td>
                          <td>{a.contributorName}</td>
                          <td style={{ fontSize: 12, color: '#CBD5E1' }}>{a.ownershipNote}</td>
                          <td><span className="ev-badge ev-badge-amber">{a.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Copy, ExternalLink, X } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { ROADMAP_DOMAINS } from '../data/roadmaps'
import type { RoadmapDomain, RoadmapStage } from '../data/roadmaps/types'
import { loadProofState, toggleRoadmapStage } from '../lib/proofStore'

export function RoadmapsPage() {
  const session = useMemo(readVerifiedLearner, [])
  const learnerId = session?.learnerId ?? null
  const [proof, setProof] = useState(() => loadProofState(learnerId))
  const [domainId, setDomainId] = useState(ROADMAP_DOMAINS[0].id)
  const [selectedStage, setSelectedStage] = useState<RoadmapStage | null>(null)
  const [copiedId, setCopiedId] = useState('')
  const [lang, setLang] = useState<'en' | 'hinglish' | 'odia'>(() => {
    try {
      const s = localStorage.getItem('salticor_lang_pref')
      return s === 'hinglish' || s === 'odia' ? s : 'en'
    } catch {
      return 'en'
    }
  })

  const domain: RoadmapDomain =
    ROADMAP_DOMAINS.find(d => d.id === domainId) ?? ROADMAP_DOMAINS[0]

  const completedInDomain = domain.stages.filter(s => proof.practicedRoadmaps.includes(s.id)).length

  const copySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(''), 1400)
    } catch {
      setCopiedId('')
    }
  }

  return (
    <LearnerWorkspaceShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="sd-badge sd-badge-cyan">6 INDUSTRY DOMAINS</span>
          <h1 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800 }}>
            Roadmaps &amp; Learning Paths
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8' }}>
            Structured Beginner → Intermediate → Advanced milestones so you always know what to learn next.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          {([['en', 'EN'], ['hinglish', 'Hinglish'], ['odia', 'Odia']] as const).map(([code, label]) => (
            <button
              key={code}
              type="button"
              className={`sd-btn sd-btn-sm ${lang === code ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
              onClick={() => {
                setLang(code)
                try {
                  localStorage.setItem('salticor_lang_pref', code)
                } catch {
                  // ignore
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Domain Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {ROADMAP_DOMAINS.map(d => {
          const isCur = d.id === domain.id
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDomainId(d.id)
                setSelectedStage(null)
              }}
              className={`sd-btn sd-btn-sm ${isCur ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
            >
              {d.shortLabel}
            </button>
          )
        })}
      </div>

      {/* Selected Domain Header */}
      <div className="sd-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderLeft: `4px solid ${domain.accent}` }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 19 }}>{domain.title}</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#94a3b8' }}>{domain.tagline}</p>
        </div>
        <span className="sd-badge sd-badge-violet sd-num">
          {completedInDomain} / {domain.stages.length} Practiced
        </span>
      </div>

      {/* Connected Milestone Path View */}
      <div style={{ display: 'grid', gap: 12 }}>
        {domain.stages.map((stage, idx) => {
          const done = proof.practicedRoadmaps.includes(stage.id)
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelectedStage(stage)}
              className="sd-card sd-card-hover"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'grid',
                gap: 8,
                color: '#f4f7fb',
                borderColor: done ? 'rgba(16,185,129,0.42)' : undefined,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center' }}>
                  <span className="sd-badge sd-num">STEP {idx + 1}</span>
                  <span className={`sd-badge ${stage.level === 'Beginner' ? 'sd-badge-green' : stage.level === 'Intermediate' ? 'sd-badge-cyan' : 'sd-badge-violet'}`}>
                    {stage.level}
                  </span>
                  <span className="sd-badge sd-num">{stage.estimatedMin} min</span>
                </div>
                <span className={`sd-badge ${done ? 'sd-badge-green' : 'sd-badge-cyan'}`}>
                  {done ? 'Practiced' : 'Ready'}
                </span>
              </div>
              <div style={{ fontSize: 16.5, fontWeight: 700 }}>{stage.title}</div>
              <div style={{ fontSize: 13.5, color: '#94a3b8', lineHeight: 1.55 }}>
                {lang === 'hinglish' ? stage.hinglish : lang === 'odia' ? stage.odia : stage.summary}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {stage.tools.map(t => (
                  <span key={t} style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: '#0c1322', border: '1px solid #253247', color: '#cbd5e1' }}>
                    {t}
                  </span>
                ))}
              </div>
            </button>
          )
        })}
      </div>

      {/* Node Detail Drawer */}
      {selectedStage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedStage(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(2,6,14,0.78)', display: 'flex', justifyContent: 'flex-end' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: 'min(520px, 100vw)',
              height: '100%',
              overflowY: 'auto',
              background: '#0a101d',
              borderLeft: '1px solid #253247',
              padding: 22,
              display: 'grid',
              gap: 16,
              alignContent: 'start',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span className="sd-badge sd-badge-cyan">{selectedStage.level} · {selectedStage.estimatedMin} min</span>
              <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setSelectedStage(null)}>
                <X size={14} /> Close
              </button>
            </div>

            <h2 style={{ margin: 0, fontSize: 21 }}>{selectedStage.title}</h2>
            <p style={{ margin: 0, fontSize: 14, color: '#cbd5e1', lineHeight: 1.6 }}>
              {lang === 'hinglish' ? selectedStage.hinglish : lang === 'odia' ? selectedStage.odia : selectedStage.summary}
            </p>

            {/* Code Snippet */}
            <div style={{ borderRadius: 10, border: '1px solid #253247', background: '#080d18', overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid #253247', fontSize: 11.5, color: '#94a3b8' }}>
                <span>{selectedStage.snippetTitle}</span>
                <button
                  type="button"
                  onClick={() => void copySnippet(selectedStage.id, selectedStage.snippet)}
                  className="sd-btn sd-btn-secondary sd-btn-sm"
                  style={{ height: 26 }}
                >
                  <Copy size={12} /> {copiedId === selectedStage.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="sd-num" style={{ margin: 0, padding: 14, fontSize: 12.5, lineHeight: 1.55, overflowX: 'auto', color: '#e2e8f0' }}>
                {selectedStage.snippet}
              </pre>
            </div>

            {/* Hands-on Task */}
            <div className="sd-card" style={{ padding: 14, display: 'grid', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>Hands-On Task</strong>
              <span style={{ fontSize: 13, color: '#94a3b8' }}>{selectedStage.taskTitle}</span>
              <Link to={selectedStage.taskLink} className="sd-btn sd-btn-primary sd-btn-sm" style={{ width: 'fit-content' }}>
                Open Lab <ArrowRight size={13} />
              </Link>
            </div>

            {/* Verified Official Resources */}
            <div style={{ display: 'grid', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>Free Verified Resources</strong>
              {selectedStage.resources.map(r => (
                <a
                  key={r.url}
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 12px', borderRadius: 9, background: '#111827', border: '1px solid #253247', color: '#00d5ff', textDecoration: 'none', fontSize: 13 }}
                >
                  <span>{r.label}</span>
                  <ExternalLink size={13} />
                </a>
              ))}
            </div>

            {/* Mark Stage Practiced (NOT Verified until Practical Mission passed) */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 10, background: '#111827', border: '1px solid #253247', cursor: 'pointer', fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={proof.practicedRoadmaps.includes(selectedStage.id)}
                onChange={() => setProof(toggleRoadmapStage(learnerId, selectedStage.id))}
              />
              <CheckCircle2 size={16} color={proof.practicedRoadmaps.includes(selectedStage.id) ? '#10b981' : '#64748b'} />
              <span>Mark Stage Completed (counts as <strong>Practiced</strong>)</span>
            </label>
          </div>
        </div>
      )}
    </LearnerWorkspaceShell>
  )
}

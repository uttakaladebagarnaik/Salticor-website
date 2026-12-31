import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bug, CheckCircle2, Trash2 } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { getTodayKey } from '../lib/proofStore'
import {
  countDueMistakes,
  getTopMistakePattern,
  loadMistakes,
  markMistakeReviewed,
  removeMistakeEntry,
  SPACED_INTERVALS_DAYS,
} from '../lib/mistakeNotebook'

export function MistakeNotebookPage() {
  const session = useMemo(readVerifiedLearner, [])
  const learnerId = session?.learnerId ?? null
  const today = useMemo(getTodayKey, [])
  const [list, setList] = useState(() => loadMistakes(learnerId))
  const [filter, setFilter] = useState<'all' | 'due' | 'upcoming' | 'mastered'>('all')

  const dueCount = countDueMistakes(list, today)
  const topPattern = getTopMistakePattern(list)

  const filtered = useMemo(() => {
    return list.filter(item => {
      const isMastered = item.nextReviewDate === 'MASTERED'
      const isDue = !isMastered && item.nextReviewDate <= today
      if (filter === 'due') return isDue
      if (filter === 'mastered') return isMastered
      if (filter === 'upcoming') return !isMastered && !isDue
      return true
    })
  }, [list, filter, today])

  const intervalLabel = (idx: number) =>
    idx >= SPACED_INTERVALS_DAYS.length ? 'Mastered' : `Next: ${SPACED_INTERVALS_DAYS[idx]}d step`

  return (
    <LearnerWorkspaceShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="sd-badge sd-badge-violet">1 · 3 · 7 · 14 DAY SPACED REVISION</span>
          <h1 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800 }}>
            Mistake Notebook
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8' }}>
            Every mistake you review turns into permanent intuition. Stored privately on your device.
          </p>
        </div>
        <Link to="/error-doctor" className="sd-btn sd-btn-primary sd-btn-sm">
          <Bug size={14} /> Diagnose New Error
        </Link>
      </header>

      {/* Pattern Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <div className="sd-card" style={{ padding: 16 }}>
          <div style={{ fontSize: 10.5, color: '#64748b', fontWeight: 700 }}>DUE TODAY</div>
          <div className="sd-num" style={{ fontSize: 26, fontWeight: 800, color: dueCount > 0 ? '#fde68a' : '#10b981' }}>{dueCount}</div>
        </div>
        <div className="sd-card" style={{ padding: 16 }}>
          <div style={{ fontSize: 10.5, color: '#64748b', fontWeight: 700 }}>TOTAL SAVED</div>
          <div className="sd-num" style={{ fontSize: 26, fontWeight: 800 }}>{list.length}</div>
        </div>
        <div className="sd-card" style={{ padding: 16 }}>
          <div style={{ fontSize: 10.5, color: '#64748b', fontWeight: 700 }}>MOST FREQUENT PATTERN</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#00d5ff', marginTop: 6 }}>
            {topPattern ? `${topPattern.category} (${topPattern.count})` : 'No patterns yet'}
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {([['all', 'All'], ['due', 'Due Today'], ['upcoming', 'Upcoming'], ['mastered', 'Mastered']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`sd-btn sd-btn-sm ${filter === id ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="sd-card" style={{ textAlign: 'center', padding: 32, color: '#94a3b8', display: 'grid', gap: 10, justifyItems: 'center' }}>
          <div>No mistakes in this view yet.</div>
          <Link to="/error-doctor" className="sd-btn sd-btn-secondary sd-btn-sm">
            Analyze an Error in Error Doctor
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filtered.map(item => {
            const isMastered = item.nextReviewDate === 'MASTERED'
            const isDue = !isMastered && item.nextReviewDate <= today
            return (
              <article key={item.id} className="sd-card" style={{ display: 'grid', gap: 10, borderColor: isDue ? 'rgba(245,158,11,0.45)' : isMastered ? 'rgba(16,185,129,0.4)' : undefined }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <span className="sd-badge sd-badge-cyan">{item.domain}</span>
                    <span className="sd-badge">{item.category}</span>
                    <span className={`sd-badge ${isMastered ? 'sd-badge-green' : isDue ? 'sd-badge-amber' : 'sd-badge-violet'}`}>
                      {isMastered ? 'Mastered' : isDue ? 'Due Today' : `Due ${item.nextReviewDate}`}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {!isMastered && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-primary sd-btn-sm"
                        onClick={() => setList(markMistakeReviewed(learnerId, item.id))}
                      >
                        <CheckCircle2 size={13} /> Mark Reviewed
                      </button>
                    )}
                    <button
                      type="button"
                      className="sd-btn sd-btn-secondary sd-btn-sm"
                      onClick={() => setList(removeMistakeEntry(learnerId, item.id))}
                      aria-label="Delete mistake"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="sd-num" style={{ fontSize: 13, color: '#fda4af' }}>{item.errorSummary}</div>
                <div style={{ fontSize: 13, color: '#cbd5e1' }}><strong>Hint:</strong> {item.hint}</div>
                <pre className="sd-num" style={{ margin: 0, padding: 11, borderRadius: 8, background: '#080d18', fontSize: 12, overflowX: 'auto' }}>
                  {item.correctedCode}
                </pre>
                <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  {intervalLabel(item.intervalIdx)} · Saved {item.createdAt}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </LearnerWorkspaceShell>
  )
}

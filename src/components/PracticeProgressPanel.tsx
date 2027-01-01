import { CheckCircle2, Clock, ShieldAlert, Trash2, XCircle } from 'lucide-react'
import { ALL_TOPIC_CHALLENGES, TOPIC_DOMAINS, type TopicDomain } from '../data/topicPractice'
import type { PracticeSubmissionRecord } from '../lib/practiceHistory'
import { StudyPlannerPanel } from './StudyPlannerPanel'

type PracticeProgressPanelProps = {
  solvedIds: string[]
  dsaSolvedCount: number
  streak: number
  history: PracticeSubmissionRecord[]
  onClearHistory: () => void
  onOpenLab: () => void
  onOpenAiChallengeGen: (domain: TopicDomain) => void
}

export function PracticeProgressPanel({
  solvedIds,
  dsaSolvedCount,
  streak,
  history,
  onClearHistory,
  onOpenLab,
  onOpenAiChallengeGen,
}: PracticeProgressPanelProps) {
  const labCompleted = ALL_TOPIC_CHALLENGES.filter(c => solvedIds.includes(c.id))
  const uniqueAttempted = new Set(history.map(h => h.challengeId)).size
  const passedAttempts = history.filter(h => h.status === 'passed').length
  const totalAttempts = history.length

  const diffBreakdown = (['Beginner', 'Intermediate', 'Advanced'] as const).map(level => {
    const pool = ALL_TOPIC_CHALLENGES.filter(c => c.difficulty === level)
    const done = pool.filter(c => solvedIds.includes(c.id)).length
    return { level, done, total: pool.length, pct: Math.round((done / Math.max(1, pool.length)) * 100) }
  })

  return (
    <div className="ps-container" style={{ maxWidth: 1120 }}>
      {/* Security & Honesty Notice */}
      <div className="ps-context-card" style={{ borderColor: 'rgba(245, 158, 11, 0.45)', borderLeftColor: '#f59e0b', background: 'rgba(245, 158, 11, 0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 800, color: '#fcd34d', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          <ShieldAlert size={14} /> Practice-Only Verification Mode
        </div>
        <div style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.55 }}>
          All browser-side runs execute locally in Web Workers / WASM and are tracked as <strong>Practice-Only</strong> learning progress. Verified competitive XP and leaderboard rewards require a trusted server-side runner and remain strictly separate. No achievements or counts are fabricated.
        </div>
      </div>

      {/* Real Tracked Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        {[
          { label: 'Skill Lab Completed', value: `${labCompleted.length} / ${ALL_TOPIC_CHALLENGES.length}` },
          { label: 'AI-Era DSA Completed', value: String(dsaSolvedCount) },
          { label: 'Unique Attempted', value: String(uniqueAttempted) },
          { label: 'Pass Rate (Attempts)', value: totalAttempts > 0 ? `${Math.round((passedAttempts / totalAttempts) * 100)}%` : '—' },
          { label: 'Learning Streak', value: `${streak}d` },
        ].map(stat => (
          <div key={stat.label} className="ps-card" style={{ padding: '14px 16px', display: 'grid', gap: 6 }}>
            <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 600 }}>{stat.label}</span>
            <span className="ps-mono" style={{ fontSize: 22, fontWeight: 800, color: '#f8fafc' }}>{stat.value}</span>
          </div>
        ))}
      </div>

      {/* Domain Progress + Difficulty Progression */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 14 }}>
        <div className="ps-card" style={{ padding: 18, display: 'grid', gap: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>Domain-Wise Skill Progress</div>
          {TOPIC_DOMAINS.map(domain => {
            const pool = ALL_TOPIC_CHALLENGES.filter(c => c.domain === domain)
            const done = pool.filter(c => solvedIds.includes(c.id)).length
            const pct = Math.round((done / Math.max(1, pool.length)) * 100)
            return (
              <div key={domain} style={{ display: 'grid', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{domain}</span>
                  <span className="ps-mono" style={{ color: '#00d5ff' }}>{done} / {pool.length}</span>
                </div>
                <div className="ps-progress-track" style={{ width: '100%' }}>
                  <div className="ps-progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>

        <div className="ps-card" style={{ padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>Difficulty Progression</div>
          {diffBreakdown.map(d => (
            <div key={d.level} style={{ display: 'grid', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{d.level}</span>
                <span className="ps-mono" style={{ color: '#6ee7b7' }}>{d.done} / {d.total} ({d.pct}%)</span>
              </div>
              <div className="ps-progress-track" style={{ width: '100%' }}>
                <div
                  className="ps-progress-fill"
                  style={{
                    width: `${d.pct}%`,
                    background:
                      d.level === 'Beginner'
                        ? '#10b981'
                        : d.level === 'Intermediate'
                        ? '#f59e0b'
                        : '#e63946',
                  }}
                />
              </div>
            </div>
          ))}
          <button type="button" className="ps-btn ps-btn-run" style={{ marginTop: 8, justifySelf: 'start' }} onClick={onOpenLab}>
            Continue Career Skill Lab →
          </button>
        </div>
      </div>

      {/* Learning Intelligence & Adaptive Study Planner */}
      <StudyPlannerPanel
        solvedIds={solvedIds}
        history={history}
        onOpenLab={onOpenLab}
        onOpenAiChallengeGen={onOpenAiChallengeGen}
      />

      {/* Submission History Table */}
      <div className="ps-card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #223047', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
            <Clock size={14} color="#00d5ff" /> Recent Practice Submissions ({history.length})
          </div>
          {history.length > 0 && (
            <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={onClearHistory}>
              <Trash2 size={12} /> Clear Local History
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
            No practice attempts recorded yet. Run or submit a challenge inside Career Skill Lab to start tracking history.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="sp-data-table">
              <thead>
                <tr>
                  <th>Challenge</th>
                  <th>Domain</th>
                  <th>Tool</th>
                  <th>Status</th>
                  <th>Mode</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 40).map(item => (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 600 }}>{item.title}</td>
                    <td>{item.domain}</td>
                    <td>{item.tool}</td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: item.status === 'passed' ? '#6ee7b7' : '#fda4af', fontWeight: 700 }}>
                        {item.status === 'passed' ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                        {item.status === 'passed' ? 'PASSED' : 'FAILED'}
                      </span>
                    </td>
                    <td style={{ color: '#fcd34d' }}>Practice-Only</td>
                    <td style={{ color: '#94a3b8' }}>
                      {new Date(item.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

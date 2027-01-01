import { useEffect, useMemo, useState } from 'react'
import { Brain, Calendar, CheckCircle2, Plus, Sparkles, Target, Trash2 } from 'lucide-react'
import { ALL_TOPIC_CHALLENGES, TOPIC_DOMAINS, type TopicDomain } from '../data/topicPractice'
import type { PracticeSubmissionRecord } from '../lib/practiceHistory'

type StudyTask = {
  id: string
  title: string
  domain: TopicDomain
  done: boolean
  createdAt: number
}

type StudyPlanState = {
  dailyTarget: number
  weeklyGoal: number
  minutesPerDay: number
  focusDomain: TopicDomain
  tasks: StudyTask[]
}

const PLAN_STORAGE_KEY = 'salticor_study_plan_v1'

function loadStudyPlan(): StudyPlanState {
  const defaults: StudyPlanState = {
    dailyTarget: 2,
    weeklyGoal: 10,
    minutesPerDay: 45,
    focusDomain: 'Data Analytics & BI',
    tasks: [],
  }
  try {
    const raw = localStorage.getItem(PLAN_STORAGE_KEY)
    if (!raw) return defaults
    const p = JSON.parse(raw) as Partial<StudyPlanState>
    return {
      dailyTarget: typeof p.dailyTarget === 'number' ? Math.max(1, Math.min(10, p.dailyTarget)) : 2,
      weeklyGoal: typeof p.weeklyGoal === 'number' ? Math.max(1, Math.min(50, p.weeklyGoal)) : 10,
      minutesPerDay: typeof p.minutesPerDay === 'number' ? Math.max(15, Math.min(240, p.minutesPerDay)) : 45,
      focusDomain: TOPIC_DOMAINS.includes(p.focusDomain as TopicDomain) ? (p.focusDomain as TopicDomain) : 'Data Analytics & BI',
      tasks: Array.isArray(p.tasks) ? p.tasks : [],
    }
  } catch {
    return defaults
  }
}

export function StudyPlannerPanel({
  solvedIds,
  history,
  onOpenLab,
  onOpenAiChallengeGen,
}: {
  solvedIds: string[]
  history: PracticeSubmissionRecord[]
  onOpenLab: () => void
  onOpenAiChallengeGen: (domain: TopicDomain) => void
}) {
  const [plan, setPlan] = useState<StudyPlanState>(loadStudyPlan)
  const [newTask, setNewTask] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan))
    } catch {
      // ignore quota
    }
  }, [plan])

  // Real data-driven intelligence (never fabricates strengths/weaknesses)
  const weakDomains = useMemo(() => {
    const failsByDomain = new Map<string, number>()
    for (const h of history) {
      if (h.status === 'failed') {
        failsByDomain.set(h.domain, (failsByDomain.get(h.domain) ?? 0) + 1)
      }
    }
    return Array.from(failsByDomain.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
  }, [history])

  const recommendedNext = useMemo(() => {
    const focusPool = ALL_TOPIC_CHALLENGES.filter(c => c.domain === plan.focusDomain && !solvedIds.includes(c.id))
    const fallbackPool = ALL_TOPIC_CHALLENGES.filter(c => !solvedIds.includes(c.id))
    return (focusPool.length > 0 ? focusPool : fallbackPool).slice(0, 3)
  }, [plan.focusDomain, solvedIds])

  const completedThisWeek = useMemo(() => {
    const weekAgo = Date.now() - 7 * 86400000
    const passed = new Set(
      history.filter(h => h.status === 'passed' && h.timestamp >= weekAgo).map(h => h.challengeId),
    )
    return passed.size
  }, [history])

  const weeklyPct = Math.min(100, Math.round((completedThisWeek / Math.max(1, plan.weeklyGoal)) * 100))

  const addTask = () => {
    const t = newTask.trim()
    if (!t) return
    setPlan(prev => ({
      ...prev,
      tasks: [
        { id: `task-${Date.now().toString(36)}`, title: t, domain: prev.focusDomain, done: false, createdAt: Date.now() },
        ...prev.tasks,
      ],
    }))
    setNewTask('')
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 14 }}>
      {/* Learning Intelligence */}
      <div className="ps-card" style={{ padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
            <Brain size={15} color="#00d5ff" /> Learning Intelligence
          </div>
          <span className="ps-badge" style={{ fontSize: 10 }}>Real Data Only</span>
        </div>

        <div style={{ display: 'grid', gap: 6 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#94a3b8' }}>Repeated Error Focus</div>
          {weakDomains.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#64748b' }}>
              No repeated failure patterns recorded yet. Attempt challenges in Career Skill Lab to populate real insights.
            </div>
          ) : (
            weakDomains.map(([dom, cnt]) => (
              <div key={dom} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '6px 9px', borderRadius: 7, background: 'rgba(230,57,70,0.08)', border: '1px solid rgba(230,57,70,0.32)' }}>
                <span style={{ color: '#fecdd3' }}>{dom}</span>
                <span className="ps-mono" style={{ color: '#fda4af' }}>{cnt} failed attempt(s)</span>
              </div>
            ))
          )}
        </div>

        <div style={{ display: 'grid', gap: 6 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#94a3b8' }}>Recommended Next ({plan.focusDomain})</div>
          {recommendedNext.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#6ee7b7' }}>All challenges in this track completed!</div>
          ) : (
            recommendedNext.map(ch => (
              <div key={ch.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 7, background: '#0b101d', border: '1px solid #223047', fontSize: 12.5 }}>
                <span style={{ color: '#e2e8f0' }}>{ch.title}</span>
                <span className="ps-badge" style={{ fontSize: 10 }}>{ch.tool}</span>
              </div>
            ))
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={onOpenLab}>
            Open Career Skill Lab
          </button>
          <button type="button" className="ps-btn ps-btn-run ps-btn-sm" onClick={() => onOpenAiChallengeGen(plan.focusDomain)}>
            <Sparkles size={12} /> Generate AI Challenge
          </button>
        </div>
      </div>

      {/* Adaptive Study Planner */}
      <div className="ps-card" style={{ padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
            <Calendar size={15} color="#e63946" /> Adaptive Study Planner
          </div>
          <span className="ps-mono" style={{ fontSize: 11, color: '#00d5ff' }}>
            {completedThisWeek}/{plan.weeklyGoal} this week
          </span>
        </div>

        <div className="ps-progress-track" style={{ width: '100%' }}>
          <div className="ps-progress-fill" style={{ width: `${weeklyPct}%` }} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 11, color: '#94a3b8' }}>
            Daily Target
            <input
              type="number"
              min={1}
              max={10}
              className="ps-input"
              style={{ padding: '0 8px' }}
              value={plan.dailyTarget}
              onChange={e => setPlan(prev => ({ ...prev, dailyTarget: Math.max(1, Math.min(10, Number(e.target.value) || 1)) }))}
            />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 11, color: '#94a3b8' }}>
            Weekly Goal
            <input
              type="number"
              min={1}
              max={50}
              className="ps-input"
              style={{ padding: '0 8px' }}
              value={plan.weeklyGoal}
              onChange={e => setPlan(prev => ({ ...prev, weeklyGoal: Math.max(1, Math.min(50, Number(e.target.value) || 1)) }))}
            />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 11, color: '#94a3b8' }}>
            Min / Day
            <input
              type="number"
              min={15}
              max={240}
              step={15}
              className="ps-input"
              style={{ padding: '0 8px' }}
              value={plan.minutesPerDay}
              onChange={e => setPlan(prev => ({ ...prev, minutesPerDay: Math.max(15, Math.min(240, Number(e.target.value) || 30)) }))}
            />
          </label>
        </div>

        <label style={{ display: 'grid', gap: 4, fontSize: 11, color: '#94a3b8' }}>
          Focus Domain
          <select
            className="ps-select"
            value={plan.focusDomain}
            onChange={e => setPlan(prev => ({ ...prev, focusDomain: e.target.value as TopicDomain }))}
          >
            {TOPIC_DOMAINS.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </label>

        <form
          onSubmit={e => {
            e.preventDefault()
            addTask()
          }}
          style={{ display: 'flex', gap: 6 }}
        >
          <input
            type="text"
            className="ps-input"
            style={{ flex: 1, padding: '0 10px' }}
            value={newTask}
            onChange={e => setNewTask(e.target.value)}
            placeholder="Add study goal or revision reminder…"
          />
          <button type="submit" className="ps-btn ps-btn-secondary ps-btn-sm">
            <Plus size={13} /> Add
          </button>
        </form>

        <div style={{ display: 'grid', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
          {plan.tasks.length === 0 ? (
            <div style={{ fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Target size={13} /> Add a personal goal above to track revision items.
            </div>
          ) : (
            plan.tasks.map(task => (
              <div key={task.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 9px', borderRadius: 7, background: '#0b101d', border: '1px solid #223047', fontSize: 12.5 }}>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: task.done ? '#10b981' : '#64748b', display: 'inline-flex' }}
                  aria-label="Toggle task complete"
                  onClick={() =>
                    setPlan(prev => ({
                      ...prev,
                      tasks: prev.tasks.map(t => (t.id === task.id ? { ...t, done: !t.done } : t)),
                    }))
                  }
                >
                  <CheckCircle2 size={14} />
                </button>
                <span style={{ flex: 1, color: task.done ? '#64748b' : '#e2e8f0', textDecoration: task.done ? 'line-through' : 'none' }}>
                  {task.title}
                </span>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#64748b' }}
                  aria-label="Delete task"
                  onClick={() => setPlan(prev => ({ ...prev, tasks: prev.tasks.filter(t => t.id !== task.id) }))}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

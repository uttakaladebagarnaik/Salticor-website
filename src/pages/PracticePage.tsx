import { useEffect, useState } from 'react'
import { Send, Share2, Sparkles, X } from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import { DsaShardBank, type DsaShardItem } from '../components/DsaShardBank'
import { Practice3DShell } from '../components/Practice3DShell'
import { ScratchpadWorkspace } from '../components/scratchpad/ScratchpadWorkspace'
import { openChallengeInScratchpad } from '../components/scratchpad/scratchpadStore'
import '../components/scratchpad/scratchpad.css'
import { TopicPracticeArena } from '../components/TopicPracticeArena'
import { PracticeProgressPanel } from '../components/PracticeProgressPanel'
import { ALL_TOPIC_CHALLENGES, type TopicChallenge } from '../data/topicPractice'
import {
  appendPracticeSubmission,
  clearPracticeHistory,
  loadPracticeHistory,
  type PracticeSubmissionRecord,
} from '../lib/practiceHistory'
import { getApiBase } from '../lib/api'
import { syncLocalXpToLeaderboard, type SyncStatus } from '../lib/xpSync'

type MainTab = 'scratchpad' | 'dsa-bank' | 'topic' | 'progress'

type PracticeProgress = {
  solvedDsa: string[]
  solvedMcq: string[]
  missedFirstTryIds: string[]
  bookmarks: string[]
  xp: number
  streak: number
  lastSolvedDay: string | null
}

type DoubtMessage = {
  id: string
  role: 'user' | 'mentor'
  text: string
  note?: string
}

const STORAGE_KEY = 'salticor_practice_progress'
const QUICK_PROMPTS = [
  'Give me a hint',
  'Explain time complexity',
  'Find bug in my code',
  "Explain like I'm a beginner",
]

function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function yesterdayKey(): string {
  const d = new Date(Date.now() - 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function loadProgress(): PracticeProgress {
  const empty: PracticeProgress = {
    solvedDsa: [],
    solvedMcq: [],
    missedFirstTryIds: [],
    bookmarks: [],
    xp: 0,
    streak: 0,
    lastSolvedDay: null,
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const p = JSON.parse(raw) as Partial<PracticeProgress>
    return {
      solvedDsa: Array.isArray(p.solvedDsa) ? p.solvedDsa.filter(x => typeof x === 'string') : [],
      solvedMcq: Array.isArray(p.solvedMcq) ? p.solvedMcq.filter(x => typeof x === 'string') : [],
      missedFirstTryIds: Array.isArray(p.missedFirstTryIds)
        ? p.missedFirstTryIds.filter(x => typeof x === 'string')
        : [],
      bookmarks: Array.isArray(p.bookmarks) ? p.bookmarks.filter(x => typeof x === 'string') : [],
      xp: typeof p.xp === 'number' && Number.isFinite(p.xp) ? Math.max(0, Math.round(p.xp)) : 0,
      streak:
        typeof p.streak === 'number' && Number.isFinite(p.streak)
          ? Math.max(0, Math.round(p.streak))
          : 0,
      lastSolvedDay: typeof p.lastSolvedDay === 'string' ? p.lastSolvedDay : null,
    }
  } catch {
    return empty
  }
}

export function PracticePage() {
  const [progress, setProgress] = useState<PracticeProgress>(loadProgress)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [tab, setTab] = useState<MainTab>('scratchpad')
  const [dsaCount, setDsaCount] = useState<number | null>(null)
  const [history, setHistory] = useState<PracticeSubmissionRecord[]>(loadPracticeHistory)
  const [scratchpadKey, setScratchpadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetch('/practice-packs/dsa/manifest.json')
      .then(res => (res.ok ? (res.json() as Promise<{ grandTotal?: number }>) : null))
      .then(data => {
        if (!cancelled && data && typeof data.grandTotal === 'number') {
          setDsaCount(data.grandTotal)
        }
      })
      .catch(() => {
        // leave null honestly rather than fabricating a count
      })
    return () => {
      cancelled = true
    }
  }, [])

  // AI Tutor Drawer (used by AI-Era DSA & Topic Practice)
  const [shardDoubtOverride, setShardDoubtOverride] = useState<DsaShardItem | null>(null)
  const [topicTutorOverride, setTopicTutorOverride] = useState<{
    challenge: TopicChallenge
    code: string
    terminalError: string
  } | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [showFlex, setShowFlex] = useState(false)
  const [doubtInput, setDoubtInput] = useState('')
  const [preferredLang, setPreferredLang] = useState<'en' | 'hinglish' | 'odia'>(() => {
    try {
      const saved = localStorage.getItem('salticor_lang_pref')
      return saved === 'hinglish' || saved === 'odia' ? saved : 'en'
    } catch {
      return 'en'
    }
  })
  const [doubtBusy, setDoubtBusy] = useState(false)
  const [doubtMessages, setDoubtMessages] = useState<DoubtMessage[]>([])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    } catch {
      // ignore quota errors
    }
  }, [progress])

  const triggerSync = async () => {
    setSyncStatus('syncing')
    const status = await syncLocalXpToLeaderboard()
    setSyncStatus(status)
  }

  useEffect(() => {
    if (progress.xp <= 0 && progress.solvedDsa.length + progress.solvedMcq.length <= 0) return
    const timer = setTimeout(() => {
      void triggerSync()
    }, 900)
    return () => clearTimeout(timer)
  }, [progress.xp, progress.solvedDsa.length, progress.solvedMcq.length])

  const totalSolved = progress.solvedDsa.length + progress.solvedMcq.length
  const pctDone = Math.min(100, Math.round((totalSolved / Math.max(1, ALL_TOPIC_CHALLENGES.length)) * 100))

  const bumpStreak = (prev: PracticeProgress) => {
    const today = todayKey()
    if (prev.lastSolvedDay === today) return { streak: Math.max(1, prev.streak), lastSolvedDay: today }
    if (prev.lastSolvedDay === yesterdayKey()) return { streak: prev.streak + 1, lastSolvedDay: today }
    return { streak: 1, lastSolvedDay: today }
  }

  const toggleBookmark = (id: string) => {
    setProgress(prev => ({
      ...prev,
      bookmarks: prev.bookmarks.includes(id)
        ? prev.bookmarks.filter(x => x !== id)
        : [...prev.bookmarks, id],
    }))
  }

  const markMissedFirstTry = (id: string) => {
    setProgress(prev => {
      if (prev.solvedMcq.includes(id) || prev.missedFirstTryIds.includes(id)) return prev
      return { ...prev, missedFirstTryIds: [...prev.missedFirstTryIds, id] }
    })
  }

  const switchTab = (next: MainTab) => {
    setTab(next)
    setShardDoubtOverride(null)
    setTopicTutorOverride(null)
  }

  const askDoubt = async (rawQuestion: string) => {
    const q = rawQuestion.trim()
    if (!q || doubtBusy) return
    setDoubtMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }])
    setDoubtInput('')
    setDoubtBusy(true)

    const contextTitle = topicTutorOverride
      ? `${topicTutorOverride.challenge.domain} · ${topicTutorOverride.challenge.title}`
      : shardDoubtOverride
      ? `${shardDoubtOverride.tag} · ${shardDoubtOverride.subtopic}`
      : 'SALTICOR Practice'
    const contextDifficulty = topicTutorOverride
      ? topicTutorOverride.challenge.difficulty
      : shardDoubtOverride
      ? shardDoubtOverride.difficulty
      : 'Beginner'
    const contextQuestion = topicTutorOverride
      ? `${topicTutorOverride.challenge.scenario}\nDeliverable: ${topicTutorOverride.challenge.deliverable}`
      : shardDoubtOverride
      ? shardDoubtOverride.question
      : ''
    const contextCode = topicTutorOverride ? topicTutorOverride.code : ''
    const contextError = topicTutorOverride ? topicTutorOverride.terminalError : ''
    const activeLangLabel = topicTutorOverride ? topicTutorOverride.challenge.tool : undefined

    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/solve-doubt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context_title: contextTitle,
          context_type: topicTutorOverride ? 'dsa' : 'mcq',
          difficulty: contextDifficulty,
          language: activeLangLabel,
          preferred_lang: preferredLang,
          question: contextQuestion,
          user_code: contextCode,
          terminal_error: contextError || undefined,
          user_doubt: contextError
            ? `${q}\n\n(Latest ${activeLangLabel ?? ''} terminal error:\n${contextError.slice(0, 400)})`
            : q,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; answer?: string }
      if (res.ok && data.ok && data.answer) {
        setDoubtMessages(prev => [
          ...prev,
          { id: `m-${Date.now()}`, role: 'mentor', text: data.answer ?? '', note: 'AI Tutor' },
        ])
      } else if (topicTutorOverride) {
        const ch = topicTutorOverride.challenge
        const errHint = contextError ? `\nLatest error:\n${contextError.slice(0, 260)}\n` : ''
        setDoubtMessages(prev => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'mentor',
            text: `${ch.title} (${ch.tool}):${errHint}\nHint 1: ${ch.hints[0]}${ch.hints[1] ? `\nHint 2: ${ch.hints[1]}` : ''}`,
            note: 'Mentor hint',
          },
        ])
      } else {
        setDoubtMessages(prev => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'mentor',
            text: shardDoubtOverride
              ? `Concept guide (${shardDoubtOverride.subtopic}):\n${shardDoubtOverride.explanation}`
              : 'Open a challenge in AI-Era DSA or Topic Practice to get targeted mentor hints.',
            note: 'Mentor hint',
          },
        ])
      }
    } catch {
      if (topicTutorOverride) {
        const ch = topicTutorOverride.challenge
        setDoubtMessages(prev => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'mentor',
            text: `${ch.title} (${ch.tool}):\nHint 1: ${ch.hints[0]}${ch.hints[1] ? `\nHint 2: ${ch.hints[1]}` : ''}`,
            note: 'Mentor hint',
          },
        ])
      } else {
        setDoubtMessages(prev => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'mentor',
            text: 'Could not reach the tutor service right now. Please try again shortly.',
            note: 'Offline fallback',
          },
        ])
      }
    } finally {
      setDoubtBusy(false)
    }
  }

  return (
    <Practice3DShell
      hudStats={[{ label: 'XP', value: progress.xp }]}
      syncStatus={syncStatus}
      onSyncXp={() => void triggerSync()}
    >
      {/* Compact Sub-Tab Control Bar */}
      <div className="ps-controlbar">
        <div className="ps-tabs" role="tablist" aria-label="Practice workspace mode">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'scratchpad'}
            className={`ps-tab${tab === 'scratchpad' ? ' is-selected' : ''}`}
            onClick={() => switchTab('scratchpad')}
          >
            Scratchpad <span className="ps-tab-count">IDE</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'dsa-bank'}
            className={`ps-tab${tab === 'dsa-bank' ? ' is-selected' : ''}`}
            onClick={() => switchTab('dsa-bank')}
          >
            AI-Era DSA <span className="ps-tab-count">{dsaCount !== null ? dsaCount.toLocaleString() : '…'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'topic'}
            className={`ps-tab${tab === 'topic' ? ' is-selected' : ''}`}
            onClick={() => switchTab('topic')}
          >
            Career Skill Lab <span className="ps-tab-count">{ALL_TOPIC_CHALLENGES.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'progress'}
            className={`ps-tab${tab === 'progress' ? ' is-selected' : ''}`}
            onClick={() => switchTab('progress')}
          >
            Progress <span className="ps-tab-count">{totalSolved}</span>
          </button>
        </div>

        {tab !== 'scratchpad' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
            <div className="ps-inline-stats">
              <span className="ps-mono">
                {totalSolved} Solved · {progress.xp} XP · {progress.streak}d Streak
              </span>
              <div className="ps-progress-track" aria-hidden="true">
                <div className="ps-progress-fill" style={{ width: `${pctDone}%` }} />
              </div>
            </div>
            <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setShowFlex(true)}>
              <Share2 size={13} /> Share
            </button>
            <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => setDrawerOpen(true)}>
              <Sparkles size={13} color="#e11d48" /> AI Tutor
            </button>
          </div>
        )}
      </div>

      {/* Tab 1: SALTICOR Scratchpad Studio (Monaco Multi-Language Workspace) */}
      {tab === 'scratchpad' && <ScratchpadWorkspace key={scratchpadKey} />}

      {/* Tab 2: AI-Era DSA Bank (5,100) */}
      {tab === 'dsa-bank' && (
        <DsaShardBank
          solvedIds={progress.solvedMcq}
          missedFirstTryIds={progress.missedFirstTryIds}
          bookmarks={progress.bookmarks}
          onMarkSolved={item => {
            setProgress(prev => {
              if (prev.solvedMcq.includes(item.id) || prev.missedFirstTryIds.includes(item.id)) return prev
              const s = bumpStreak(prev)
              return {
                ...prev,
                solvedMcq: [...prev.solvedMcq, item.id],
                xp: prev.xp + item.xp,
                streak: s.streak,
                lastSolvedDay: s.lastSolvedDay,
              }
            })
          }}
          onMarkMissed={markMissedFirstTry}
          onToggleBookmark={toggleBookmark}
          onAskDoubt={item => {
            setTopicTutorOverride(null)
            setShardDoubtOverride(item)
            setDrawerOpen(true)
          }}
        />
      )}

      {/* Tab 3: Hands-On Career Skill Lab */}
      {tab === 'topic' && (
        <TopicPracticeArena
          solvedIds={progress.solvedDsa}
          bookmarks={progress.bookmarks}
          onAwardSolvedOnce={challenge => {
            if (progress.solvedDsa.includes(challenge.id)) return false
            setProgress(prev => {
              if (prev.solvedDsa.includes(challenge.id)) return prev
              const s = bumpStreak(prev)
              return {
                ...prev,
                solvedDsa: [...prev.solvedDsa, challenge.id],
                xp: prev.xp + challenge.xp,
                streak: s.streak,
                lastSolvedDay: s.lastSolvedDay,
              }
            })
            return true
          }}
          onToggleBookmark={toggleBookmark}
          onRecordAttempt={(challenge, passed, durationMs) => {
            const next = appendPracticeSubmission({
              challengeId: challenge.id,
              title: challenge.title,
              domain: challenge.domain,
              tool: challenge.tool,
              difficulty: challenge.difficulty,
              status: passed ? 'passed' : 'failed',
              durationMs,
            })
            setHistory(next)
          }}
          onOpenInScratchpad={(filename, content) => {
            openChallengeInScratchpad(filename, content)
            setScratchpadKey(k => k + 1)
            switchTab('scratchpad')
          }}
          onAskTutor={ctx => {
            setShardDoubtOverride(null)
            setTopicTutorOverride(ctx)
            setDrawerOpen(true)
          }}
        />
      )}

      {/* Tab 4: Real Tracked Learning Progress & Submission History */}
      {tab === 'progress' && (
        <PracticeProgressPanel
          solvedIds={progress.solvedDsa}
          dsaSolvedCount={progress.solvedMcq.length}
          streak={progress.streak}
          history={history}
          onClearHistory={() => {
            clearPracticeHistory()
            setHistory([])
          }}
          onOpenLab={() => switchTab('topic')}
        />
      )}

      {/* Shared Slide-over AI Tutor Drawer (AI-Era DSA & Topic Practice only) */}
      {drawerOpen && tab !== 'scratchpad' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Tutor"
          onClick={() => setDrawerOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 90, display: 'flex', justifyContent: 'flex-end' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: 'min(100%, 420px)',
              height: '100%',
              background: '#0c0e12',
              borderLeft: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#f4f4f5', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} color="#e11d48" /> AI Tutor
                </div>
                <div style={{ fontSize: 12, color: '#71717a', marginTop: 2 }}>
                  {topicTutorOverride
                    ? topicTutorOverride.challenge.title
                    : shardDoubtOverride
                    ? shardDoubtOverride.subtopic
                    : 'Practice Mentor'}
                </div>
              </div>
              <button type="button" className="ps-ghost-btn" onClick={() => setDrawerOpen(false)} aria-label="Close AI Tutor">
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {QUICK_PROMPTS.map(p => (
                <button key={p} type="button" className="ps-btn ps-btn-secondary ps-btn-sm" disabled={doubtBusy} onClick={() => void askDoubt(p)}>
                  {p}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'grid', gap: 10, alignContent: 'start' }}>
              {doubtMessages.length === 0 ? (
                <div className="ps-nested" style={{ fontSize: 13, color: '#a1a1aa', lineHeight: 1.6 }}>
                  Ask a question about the active challenge or tap a quick prompt above.
                </div>
              ) : (
                doubtMessages.map(msg => (
                  <div
                    key={msg.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: msg.role === 'user' ? 'rgba(225,29,72,0.14)' : '#14171d',
                      border: `1px solid ${msg.role === 'user' ? 'rgba(225,29,72,0.32)' : 'rgba(255,255,255,0.08)'}`,
                      justifySelf: msg.role === 'user' ? 'end' : 'start',
                      maxWidth: '92%',
                      whiteSpace: 'pre-wrap',
                      fontSize: 13,
                      lineHeight: 1.55,
                      color: '#f4f4f5',
                    }}
                  >
                    {msg.note && <div style={{ fontSize: 10.5, color: '#71717a', marginBottom: 4 }}>{msg.note}</div>}
                    {msg.text}
                  </div>
                ))
              )}
              {doubtBusy && <div style={{ fontSize: 12, color: '#a1a1aa' }}>Thinking…</div>}
            </div>

            <form
              onSubmit={e => {
                e.preventDefault()
                void askDoubt(doubtInput)
              }}
              style={{ padding: 12, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'grid', gap: 8 }}
            >
              <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                <span style={{ fontSize: 10.5, color: '#71717a', marginRight: 2 }}>Hint lang:</span>
                {([['en', 'EN'], ['hinglish', 'Hinglish'], ['odia', 'Odia']] as const).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    className={`ps-btn ps-btn-sm ${preferredLang === code ? 'ps-btn-primary' : 'ps-btn-secondary'}`}
                    style={{ height: 22, padding: '0 8px', fontSize: 10.5 }}
                    onClick={() => {
                      setPreferredLang(code)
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
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="ps-input"
                  value={doubtInput}
                  onChange={e => setDoubtInput(e.target.value)}
                  placeholder="Ask a follow-up question…"
                  style={{ flex: 1, padding: '0 11px' }}
                />
                <button type="submit" className="ps-btn ps-btn-primary" disabled={doubtBusy || !doubtInput.trim()} aria-label="Send question">
                  <Send size={14} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFlex && (
        <FlexCardModal
          payload={{
            title: 'Practice Milestone',
            subtitle: `${totalSolved} Solved · ${progress.streak}d Streak`,
            metricLabel: 'Total Practice XP',
            metricValue: `${progress.xp} XP`,
            accent: '#e11d48',
          }}
          onClose={() => setShowFlex(false)}
        />
      )}
    </Practice3DShell>
  )
}

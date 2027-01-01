import { useEffect, useRef, useState } from 'react'
import { Share2, Sparkles } from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import { DsaShardBank } from '../components/DsaShardBank'
import { Practice3DShell } from '../components/Practice3DShell'
import { ScratchpadWorkspace } from '../components/scratchpad/ScratchpadWorkspace'
import { openChallengeInScratchpad } from '../components/scratchpad/scratchpadStore'
import '../components/scratchpad/scratchpad.css'
import { TopicPracticeArena } from '../components/TopicPracticeArena'
import { PracticeProgressPanel } from '../components/PracticeProgressPanel'
import { AiAssistantDrawer, type AiDrawerContext } from '../components/AiAssistantDrawer'
import { ALL_TOPIC_CHALLENGES } from '../data/topicPractice'
import {
  appendPracticeSubmission,
  clearPracticeHistory,
  loadPracticeHistory,
  type PracticeSubmissionRecord,
} from '../lib/practiceHistory'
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

const STORAGE_KEY = 'salticor_practice_progress'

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
  const [showFlex, setShowFlex] = useState(false)

  // ONE unified AI Assistant Drawer shared across Scratchpad, DSA, Career Skill Lab & Progress
  const [aiContext, setAiContext] = useState<AiDrawerContext | null>(null)
  const applyFnRef = useRef<((code: string) => void) | null>(null)
  const [undoSnapshot, setUndoSnapshot] = useState<string | null>(null)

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
        // leave null honestly
      })
    return () => {
      cancelled = true
    }
  }, [])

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

  const openAiDrawer = (ctx: AiDrawerContext, onApply?: (code: string) => void) => {
    applyFnRef.current = onApply ?? null
    setUndoSnapshot(null)
    setAiContext(ctx)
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
            onClick={() => setTab('scratchpad')}
          >
            Scratchpad <span className="ps-tab-count">IDE</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'dsa-bank'}
            className={`ps-tab${tab === 'dsa-bank' ? ' is-selected' : ''}`}
            onClick={() => setTab('dsa-bank')}
          >
            AI-Era DSA <span className="ps-tab-count">{dsaCount !== null ? dsaCount.toLocaleString() : '…'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'topic'}
            className={`ps-tab${tab === 'topic' ? ' is-selected' : ''}`}
            onClick={() => setTab('topic')}
          >
            Career Skill Lab <span className="ps-tab-count">{ALL_TOPIC_CHALLENGES.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'progress'}
            className={`ps-tab${tab === 'progress' ? ' is-selected' : ''}`}
            onClick={() => setTab('progress')}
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
            <button
              type="button"
              className="ps-btn ps-btn-secondary ps-btn-sm"
              onClick={() =>
                openAiDrawer({
                  mode: 'tutor',
                  title: 'SALTICOR Learning Mentor',
                  language: 'General',
                  initialAction: 'hint',
                })
              }
            >
              <Sparkles size={13} color="#e11d48" /> AI Tutor
            </button>
          </div>
        )}
      </div>

      {/* Tab 1: SALTICOR Scratchpad Studio (Monaco Multi-Language Workspace + AI Developer Assistant) */}
      {tab === 'scratchpad' && (
        <ScratchpadWorkspace
          key={scratchpadKey}
          onOpenAi={ctx => {
            openAiDrawer(
              {
                mode: 'scratchpad',
                title: ctx.filename,
                language: ctx.language,
                code: ctx.code,
                output: ctx.output,
                error: ctx.error,
                initialAction: ctx.action ?? 'explain',
              },
              ctx.onApplyCode,
            )
          }}
        />
      )}

      {/* Tab 2: AI-Era DSA Bank */}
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
            openAiDrawer({
              mode: 'tutor',
              title: `${item.tag} · ${item.subtopic}`,
              language: item.subtopic,
              difficulty: item.difficulty,
              challengeText: item.question,
              initialAction: 'hint',
            })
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
            setTab('scratchpad')
          }}
          onAskTutor={ctx => {
            openAiDrawer({
              mode: 'tutor',
              title: ctx.challenge.title,
              language: ctx.challenge.tool,
              difficulty: ctx.challenge.difficulty,
              code: ctx.code,
              error: ctx.terminalError,
              challengeText: `${ctx.challenge.scenario}\nDeliverable: ${ctx.challenge.deliverable}`,
              initialAction: ctx.terminalError ? 'debug' : 'hint',
            })
          }}
        />
      )}

      {/* Tab 4: Learning Progress, Intelligence & Adaptive Study Planner */}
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
          onOpenLab={() => setTab('topic')}
          onOpenAiChallengeGen={domain => {
            openAiDrawer({
              mode: 'challenge_gen',
              title: `${domain} Practice Generator`,
              language: domain,
              initialAction: 'generate_challenge',
            })
          }}
        />
      )}

      {/* Shared Unified AI Assistant Drawer */}
      {aiContext && (
        <AiAssistantDrawer
          context={aiContext}
          onClose={() => setAiContext(null)}
          canUndoApply={Boolean(undoSnapshot !== null && applyFnRef.current)}
          onApplyCode={
            applyFnRef.current
              ? newCode => {
                  if (undoSnapshot === null && aiContext.code !== undefined) {
                    setUndoSnapshot(aiContext.code)
                  }
                  applyFnRef.current?.(newCode)
                  setAiContext(prev => (prev ? { ...prev, code: newCode } : prev))
                }
              : undefined
          }
          onUndoApply={() => {
            if (undoSnapshot !== null && applyFnRef.current) {
              applyFnRef.current(undoSnapshot)
              setAiContext(prev => (prev ? { ...prev, code: undoSnapshot } : prev))
              setUndoSnapshot(null)
            }
          }}
        />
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

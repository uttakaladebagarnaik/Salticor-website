import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Code2,
  Flame,
  Lightbulb,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Terminal,
  Trophy,
  X,
  XCircle,
} from 'lucide-react'
import {
  CONCEPT_QUESTIONS,
  DSA_PROBLEMS,
  type CodeLang,
  type ConceptQuestion,
  type DsaProblem,
  type PracticeDifficulty,
} from '../data/practiceBank'
import { getApiBase } from '../lib/api'
import { DsaShardBank, type DsaShardItem } from '../components/DsaShardBank'
import { Practice3DShell, Tilt3DCard } from '../components/Practice3DShell'
import { AiTutorSolution } from '../components/AiTutorSolution'
import { syncLocalXpToLeaderboard, type SyncStatus } from '../lib/xpSync'

type PracticeMode = 'dsa' | 'mcq'
type StatusFilter = 'All' | 'Solved' | 'Unsolved' | 'Saved'

type PackQuestion = ConceptQuestion & { subtopic?: string }

type ManifestTopic = {
  slug: string
  name: string
  description: string
  total: number
  counts: { Beginner: number; Intermediate: number; Advanced: number }
  subtopics: string[]
  sizeKb: number
}

type PackManifest = {
  generatedAt: string
  grandTotal: number
  topics: ManifestTopic[]
}

const PACK_PAGE_SIZE = 20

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
const DIFF_LIST: PracticeDifficulty[] = ['Beginner', 'Intermediate', 'Advanced']
const LANG_LIST: CodeLang[] = ['Python', 'C', 'JavaScript']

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
  const empty: PracticeProgress = { solvedDsa: [], solvedMcq: [], missedFirstTryIds: [], bookmarks: [], xp: 0, streak: 0, lastSolvedDay: null }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const p = JSON.parse(raw) as Partial<PracticeProgress>
    return {
      solvedDsa: Array.isArray(p.solvedDsa) ? p.solvedDsa.filter(x => typeof x === 'string') : [],
      solvedMcq: Array.isArray(p.solvedMcq) ? p.solvedMcq.filter(x => typeof x === 'string') : [],
      missedFirstTryIds: Array.isArray(p.missedFirstTryIds) ? p.missedFirstTryIds.filter(x => typeof x === 'string') : [],
      bookmarks: Array.isArray(p.bookmarks) ? p.bookmarks.filter(x => typeof x === 'string') : [],
      xp: typeof p.xp === 'number' && Number.isFinite(p.xp) ? Math.max(0, Math.round(p.xp)) : 0,
      streak: typeof p.streak === 'number' && Number.isFinite(p.streak) ? Math.max(0, Math.round(p.streak)) : 0,
      lastSolvedDay: typeof p.lastSolvedDay === 'string' ? p.lastSolvedDay : null,
    }
  } catch {
    return empty
  }
}

function diffColor(diff: PracticeDifficulty): { text: string; bg: string; border: string } {
  if (diff === 'Beginner') {
    return { text: '#4ade80', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.34)' }
  }
  if (diff === 'Intermediate') {
    return { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.34)' }
  }
  return { text: '#f87171', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.36)' }
}

function buildCuratedFallback(
  mode: PracticeMode,
  dsa: DsaProblem | null,
  mcq: ConceptQuestion | null,
  prompt: string,
): string {
  const lower = prompt.toLowerCase()
  if (mode === 'dsa' && dsa) {
    if (lower.includes('complex')) {
      return `Time Complexity: ${dsa.timeComplexity}\nSpace Complexity: ${dsa.spaceComplexity}\n\nApproach: ${dsa.approach}`
    }
    if (lower.includes('beginner') || lower.includes('explain')) {
      return `Start simple:\n1. ${dsa.hints[0]}\n2. ${dsa.hints[1]}\n3. ${dsa.hints[2]}\n\nCore idea: ${dsa.approach}`
    }
    if (lower.includes('bug')) {
      return `Common edge cases to check on "${dsa.title}":\n• Verify empty or single-element input against constraints (${dsa.constraints[0] ?? 'check bounds'}).\n• Trace your loop indices carefully.\n• Expected approach: ${dsa.approach}`
    }
    return `Hint 1: ${dsa.hints[0]}\nHint 2: ${dsa.hints[1]}\nHint 3: ${dsa.hints[2]}\n\nComplexity target: Time ${dsa.timeComplexity} · Space ${dsa.spaceComplexity}`
  }
  if (mode === 'mcq' && mcq) {
    return `Concept guide for ${mcq.topic} (${mcq.difficulty}):\n${mcq.explanation}`
  }
  return 'Select any problem or question to view a curated mentor hint.'
}

export function PracticePage() {
  const [progress, setProgress] = useState<PracticeProgress>(loadProgress)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [mode, setMode] = useState<PracticeMode>('dsa')

  // Filters
  const [diffFilter, setDiffFilter] = useState<'All' | PracticeDifficulty>('All')
  const [topicFilter, setTopicFilter] = useState<string>('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [search, setSearch] = useState('')

  // DSA Arena state
  const [dsaSubMode, setDsaSubMode] = useState<'scratchpad' | 'bank'>('scratchpad')
  const [shardDoubtOverride, setShardDoubtOverride] = useState<DsaShardItem | null>(null)
  const [selectedDsaId, setSelectedDsaId] = useState<string>(DSA_PROBLEMS[0]?.id ?? '')
  const [lang, setLang] = useState<CodeLang>('Python')
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({})
  const [revealedHints, setRevealedHints] = useState<Record<string, number>>({})
  const [showApproach, setShowApproach] = useState<Record<string, boolean>>({})

  // MCQ Drill state (lazy-loaded topic packs)
  const [manifest, setManifest] = useState<PackManifest | null>(null)
  const [manifestErr, setManifestErr] = useState<string | null>(null)
  const [selectedPackSlug, setSelectedPackSlug] = useState<string>('python')
  const [packItems, setPackItems] = useState<PackQuestion[]>([])
  const [packLoading, setPackLoading] = useState(false)
  const [packErr, setPackErr] = useState<string | null>(null)
  const [packPage, setPackPage] = useState(1)
  const packCacheRef = useRef<Record<string, PackQuestion[]>>({})
  const [selectedMcqId, setSelectedMcqId] = useState<string>(CONCEPT_QUESTIONS[0]?.id ?? '')
  const [mcqChoice, setMcqChoice] = useState<Record<string, number>>({})

  // AI Doubt Solver Drawer
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [doubtInput, setDoubtInput] = useState('')
  const [doubtBusy, setDoubtBusy] = useState(false)
  const [doubtMessages, setDoubtMessages] = useState<DoubtMessage[]>([])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    } catch {
      // Ignore storage quota errors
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

  // Fetch topic pack manifest once when Topic Practice is opened
  useEffect(() => {
    if (mode !== 'mcq' || manifest || manifestErr) return
    let cancelled = false
    fetch('/practice-packs/manifest.json')
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<PackManifest>
      })
      .then(data => {
        if (cancelled) return
        setManifest(data)
        if (data.topics?.length && !data.topics.some(t => t.slug === selectedPackSlug)) {
          setSelectedPackSlug(data.topics[0].slug)
        }
      })
      .catch(() => {
        if (!cancelled) setManifestErr('Could not load topic catalog. Showing built-in starter set.')
      })
    return () => {
      cancelled = true
    }
  }, [mode, manifest, manifestErr, selectedPackSlug])

  // Lazy-fetch selected topic JSON pack with in-memory caching
  useEffect(() => {
    if (mode !== 'mcq' || !selectedPackSlug) return
    const cached = packCacheRef.current[selectedPackSlug]
    if (cached) {
      setPackItems(cached)
      setPackErr(null)
      setPackLoading(false)
      setPackPage(1)
      setSelectedMcqId(cached[0]?.id ?? '')
      return
    }
    let cancelled = false
    setPackLoading(true)
    setPackErr(null)
    fetch(`/practice-packs/${encodeURIComponent(selectedPackSlug)}.json`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<PackQuestion[]>
      })
      .then(data => {
        if (cancelled) return
        packCacheRef.current[selectedPackSlug] = data
        setPackItems(data)
        setPackPage(1)
        setSelectedMcqId(data[0]?.id ?? '')
      })
      .catch(() => {
        if (!cancelled) {
          setPackErr('Could not load this topic pack. Showing starter questions.')
          setPackItems(CONCEPT_QUESTIONS)
        }
      })
      .finally(() => {
        if (!cancelled) setPackLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [mode, selectedPackSlug])

  const dsaTopics = useMemo(
    () => ['All', ...Array.from(new Set(DSA_PROBLEMS.map(p => p.topic))).sort()],
    [],
  )
  const activeMcqBank: PackQuestion[] = packItems.length > 0 ? packItems : CONCEPT_QUESTIONS
  const mcqTopics = useMemo(
    () => ['All', ...Array.from(new Set(activeMcqBank.map(q => q.subtopic || q.topic))).sort()],
    [activeMcqBank],
  )

  const filteredDsa = useMemo(() => {
    const q = search.trim().toLowerCase()
    return DSA_PROBLEMS.filter(p => {
      if (diffFilter !== 'All' && p.difficulty !== diffFilter) return false
      if (topicFilter !== 'All' && p.topic !== topicFilter) return false
      const solved = progress.solvedDsa.includes(p.id)
      const saved = progress.bookmarks.includes(p.id)
      if (statusFilter === 'Solved' && !solved) return false
      if (statusFilter === 'Unsolved' && solved) return false
      if (statusFilter === 'Saved' && !saved) return false
      if (q && !`${p.title} ${p.topic} ${p.difficulty}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [diffFilter, topicFilter, statusFilter, search, progress.solvedDsa, progress.bookmarks])

  const filteredMcq = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeMcqBank.filter(item => {
      if (diffFilter !== 'All' && item.difficulty !== diffFilter) return false
      const sub = item.subtopic || item.topic
      if (topicFilter !== 'All' && sub !== topicFilter) return false
      const solved = progress.solvedMcq.includes(item.id)
      const saved = progress.bookmarks.includes(item.id)
      if (statusFilter === 'Solved' && !solved) return false
      if (statusFilter === 'Unsolved' && solved) return false
      if (statusFilter === 'Saved' && !saved) return false
      if (q && !`${item.question} ${sub} ${item.topic} ${item.difficulty}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [activeMcqBank, diffFilter, topicFilter, statusFilter, search, progress.solvedMcq, progress.bookmarks])

  const totalPackPages = Math.max(1, Math.ceil(filteredMcq.length / PACK_PAGE_SIZE))
  const safePackPage = Math.min(packPage, totalPackPages)
  const pagedMcq = useMemo(() => {
    const start = (safePackPage - 1) * PACK_PAGE_SIZE
    return filteredMcq.slice(start, start + PACK_PAGE_SIZE)
  }, [filteredMcq, safePackPage])

  useEffect(() => {
    setPackPage(1)
    if (filteredMcq.length > 0 && !filteredMcq.some(q => q.id === selectedMcqId)) {
      setSelectedMcqId(filteredMcq[0].id)
    }
  }, [diffFilter, topicFilter, statusFilter, search, selectedPackSlug, filteredMcq, selectedMcqId])

  const selectedDsa = useMemo(
    () => DSA_PROBLEMS.find(p => p.id === selectedDsaId) ?? filteredDsa[0] ?? DSA_PROBLEMS[0],
    [selectedDsaId, filteredDsa],
  )
  const selectedMcq = useMemo(
    () => activeMcqBank.find(q => q.id === selectedMcqId) ?? pagedMcq[0] ?? activeMcqBank[0],
    [selectedMcqId, pagedMcq, activeMcqBank],
  )

  const totalItems = DSA_PROBLEMS.length + (manifest?.grandTotal ?? CONCEPT_QUESTIONS.length)
  const totalSolved = progress.solvedDsa.length + progress.solvedMcq.length

  const diffStats = useMemo(
    () =>
      DIFF_LIST.map(diff => {
        const dsaAll = DSA_PROBLEMS.filter(p => p.difficulty === diff)
        const mcqTotal = manifest
          ? manifest.topics.reduce((acc, t) => acc + t.counts[diff], 0)
          : CONCEPT_QUESTIONS.filter(q => q.difficulty === diff).length
        const dsaDone = dsaAll.filter(p => progress.solvedDsa.includes(p.id)).length
        const mcqDone = progress.solvedMcq.filter(id => id.includes(`-${diff[0].toLowerCase()}-`) || CONCEPT_QUESTIONS.some(q => q.id === id && q.difficulty === diff)).length
        return { diff, done: dsaDone + mcqDone, total: dsaAll.length + mcqTotal }
      }),
    [progress.solvedDsa, progress.solvedMcq, manifest],
  )

  const bumpStreak = (prev: PracticeProgress): { streak: number; lastSolvedDay: string } => {
    const today = todayKey()
    if (prev.lastSolvedDay === today) return { streak: Math.max(1, prev.streak), lastSolvedDay: today }
    if (prev.lastSolvedDay === yesterdayKey()) return { streak: prev.streak + 1, lastSolvedDay: today }
    return { streak: 1, lastSolvedDay: today }
  }

  const toggleBookmark = (id: string) => {
    setProgress(prev => ({
      ...prev,
      bookmarks: prev.bookmarks.includes(id) ? prev.bookmarks.filter(x => x !== id) : [...prev.bookmarks, id],
    }))
  }

  const toggleDsaSolved = (problem: DsaProblem) => {
    setProgress(prev => {
      if (prev.solvedDsa.includes(problem.id)) {
        return {
          ...prev,
          solvedDsa: prev.solvedDsa.filter(id => id !== problem.id),
          xp: Math.max(0, prev.xp - problem.xp),
        }
      }
      const s = bumpStreak(prev)
      return {
        ...prev,
        solvedDsa: [...prev.solvedDsa, problem.id],
        xp: prev.xp + problem.xp,
        streak: s.streak,
        lastSolvedDay: s.lastSolvedDay,
      }
    })
  }

  const markMissedFirstTry = (id: string) => {
    setProgress(prev => {
      if (prev.solvedMcq.includes(id) || prev.missedFirstTryIds.includes(id)) return prev
      return { ...prev, missedFirstTryIds: [...prev.missedFirstTryIds, id] }
    })
  }

  const answerMcq = (item: ConceptQuestion, idx: number) => {
    if (mcqChoice[item.id] !== undefined) return
    setMcqChoice(prev => ({ ...prev, [item.id]: idx }))
    if (idx === item.correctIndex) {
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
    } else {
      markMissedFirstTry(item.id)
    }
  }

  const draftKey = `${selectedDsa.id}:${lang}`
  const currentCode = codeDrafts[draftKey] ?? selectedDsa.starterCode[lang]
  const currentHintsShown = revealedHints[selectedDsa.id] ?? 0
  const approachVisible = Boolean(showApproach[selectedDsa.id])
  const dsaSolved = progress.solvedDsa.includes(selectedDsa.id)
  const dsaBookmarked = progress.bookmarks.includes(selectedDsa.id)

  const mcqPicked = mcqChoice[selectedMcq.id]
  const mcqSolved = progress.solvedMcq.includes(selectedMcq.id)
  const mcqBookmarked = progress.bookmarks.includes(selectedMcq.id)

  const switchMode = (next: PracticeMode) => {
    setMode(next)
    setTopicFilter('All')
    setSearch('')
  }

  const resetFilters = () => {
    setDiffFilter('All')
    setTopicFilter('All')
    setStatusFilter('All')
    setSearch('')
  }

  const askDoubt = async (rawQuestion: string) => {
    const q = rawQuestion.trim()
    if (!q || doubtBusy) return
    const userMsg: DoubtMessage = { id: `u-${Date.now()}`, role: 'user', text: q }
    setDoubtMessages(prev => [...prev, userMsg])
    setDoubtInput('')
    setDoubtBusy(true)

    const contextTitle = shardDoubtOverride
      ? `${shardDoubtOverride.tag} · ${shardDoubtOverride.subtopic}`
      : mode === 'dsa'
      ? selectedDsa.title
      : `${selectedMcq.topic} Question`
    const contextDifficulty = shardDoubtOverride
      ? shardDoubtOverride.difficulty
      : mode === 'dsa'
      ? selectedDsa.difficulty
      : selectedMcq.difficulty
    const contextQuestion = shardDoubtOverride
      ? shardDoubtOverride.question
      : mode === 'dsa'
      ? selectedDsa.statement
      : selectedMcq.question
    const contextCode = shardDoubtOverride ? '' : mode === 'dsa' ? currentCode : ''

    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/solve-doubt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context_title: contextTitle,
          context_type: mode,
          difficulty: contextDifficulty,
          question: contextQuestion,
          user_code: contextCode,
          user_doubt: q,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        answer?: string
        fallback?: boolean
        message?: string
      }
      if (res.ok && data.ok && data.answer) {
        setDoubtMessages(prev => [
          ...prev,
          { id: `m-${Date.now()}`, role: 'mentor', text: data.answer ?? '', note: 'SALTICOR AI Mentor' },
        ])
      } else {
        setDoubtMessages(prev => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'mentor',
            text: buildCuratedFallback(mode, selectedDsa, selectedMcq, q),
            note: 'Showing curated mentor hint',
          },
        ])
      }
    } catch {
      setDoubtMessages(prev => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'mentor',
          text: buildCuratedFallback(mode, selectedDsa, selectedMcq, q),
          note: 'Showing curated mentor hint',
        },
      ])
    } finally {
      setDoubtBusy(false)
    }
  }

  const cardStyle = {
    background: 'rgba(9,15,25,0.78)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    border: '1px solid rgba(200,214,232,0.16)',
    boxShadow: '0 12px 34px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.06)',
  }

  return (
    <Practice3DShell
      hudStats={[
        { label: 'XP', value: progress.xp, accent: '#38bdf8' },
        { label: 'SOLVED', value: totalSolved, accent: '#4ade80' },
        { label: 'STREAK', value: `${progress.streak}d`, accent: '#fb923c' },
      ]}
      syncStatus={syncStatus}
      onSyncXp={() => void triggerSync()}
    >
      {/* 3D Arena Hero Strip */}
      <Tilt3DCard
        intensity={4}
        style={{
          ...cardStyle,
          padding: '22px 22px',
          background:
            'linear-gradient(125deg, rgba(229,57,53,0.16), rgba(9,15,25,0.88) 46%, rgba(56,189,248,0.14))',
          border: '1px solid rgba(56,189,248,0.32)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc', letterSpacing: 1.4 }}>
              <Terminal size={13} color="#ff6b6b" /> 8,688+ Questions · 12 CTF Missions · AI Doubt Solver
            </div>
            <h1 style={{ margin: 0, fontSize: 'clamp(1.65rem, 4vw, 2.45rem)', letterSpacing: -0.6, lineHeight: 1.08 }}>
              Cyber Command <span style={{ color: '#38bdf8' }}>Practice OS</span>
            </h1>
            <p style={{ margin: 0, color: '#a8bbd4', fontSize: 13.5, maxWidth: 660 }}>
              Dedicated full-screen 3D workspace for DSA mastery, Topic Drills, and AI-assisted debugging. Zero clutter, instant local progress.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                switchMode('dsa')
                setDsaSubMode('scratchpad')
              }}
              style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: 11.5, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(200,214,232,0.22)', color: '#e2e8f0', cursor: 'pointer' }}
            >
              Coding Scratchpad (18)
            </button>
            <button
              type="button"
              onClick={() => {
                switchMode('dsa')
                setDsaSubMode('bank')
              }}
              style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: 11.5, background: 'rgba(229,57,53,0.2)', border: '1px solid rgba(255,107,107,0.45)', color: '#fecaca', cursor: 'pointer' }}
            >
              AI-Era DSA (5,100)
            </button>
            <button
              type="button"
              onClick={() => switchMode('mcq')}
              style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: 11.5, background: 'rgba(56,189,248,0.16)', border: '1px solid rgba(56,189,248,0.42)', color: '#e0f2fe', cursor: 'pointer' }}
            >
              Topic Practice (3,570)
            </button>
            <Link
              to="/ctf"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 12px', fontFamily: 'monospace', fontSize: 11.5, background: 'rgba(251,191,36,0.14)', border: '1px solid rgba(251,191,36,0.42)', color: '#fde68a', textDecoration: 'none' }}
            >
              CTF Arena (12)
            </Link>
          </div>
        </div>
      </Tilt3DCard>

      <div style={{ display: 'grid', gap: 18 }}>
        {/* Quick Actions Bar */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '10px 16px',
                background: 'linear-gradient(135deg, rgba(56,189,248,0.2), rgba(59,130,246,0.14))',
                border: '1px solid rgba(56,189,248,0.45)',
                color: '#e0f2fe',
                fontFamily: 'monospace',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={14} /> AI DOUBT SOLVER
            </button>
            <Link
              to="/leaderboard"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '10px 16px',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(200,214,232,0.22)',
                color: '#dce8f6',
                fontFamily: 'monospace',
                fontSize: 12,
                textDecoration: 'none',
              }}
            >
              <Trophy size={14} /> LEADERBOARD <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {/* Top Stats Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>SOLVED</div>
            <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontSize: 28, fontWeight: 800, color: '#f8fafc' }}>{totalSolved}</span>
              <span style={{ fontSize: 13, color: '#7f93af', fontFamily: 'monospace' }}>/ {totalItems}</span>
            </div>
            <div style={{ marginTop: 6, fontSize: 11.5, color: '#8da2be' }}>
              {progress.solvedDsa.length} DSA · {progress.solvedMcq.length} Concept
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>PRACTICE XP</div>
            <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontSize: 28, fontWeight: 800, color: '#38bdf8' }}>{progress.xp}</span>
              <span style={{ fontSize: 12, color: '#7dd3fc', fontFamily: 'monospace' }}>XP</span>
            </div>
            <div style={{ marginTop: 6, fontSize: 11.5, color: '#8da2be' }}>
              {progress.bookmarks.length} bookmarked item{progress.bookmarks.length === 1 ? '' : 's'}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>STREAK</div>
            <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Flame size={22} color={progress.streak > 0 ? '#fb923c' : '#64748b'} />
              <span style={{ fontSize: 28, fontWeight: 800, color: progress.streak > 0 ? '#fed7aa' : '#cbd5e1' }}>
                {progress.streak}
              </span>
              <span style={{ fontSize: 12, color: '#94a8c4', fontFamily: 'monospace' }}>
                {progress.streak === 1 ? 'DAY' : 'DAYS'}
              </span>
            </div>
            <div style={{ marginTop: 6, fontSize: 11.5, color: '#8da2be' }}>
              Solve 1 item daily to keep your streak
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px', display: 'grid', gap: 7 }}>
            <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#94a8c4', letterSpacing: 1 }}>
              DIFFICULTY BREAKDOWN
            </div>
            {diffStats.map(row => {
              const c = diffColor(row.diff)
              const pct = row.total > 0 ? Math.round((row.done / row.total) * 100) : 0
              return (
                <div key={row.diff} style={{ display: 'grid', gap: 3 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontFamily: 'monospace' }}>
                    <span style={{ color: c.text }}>{row.diff}</span>
                    <span style={{ color: '#cbd5e1' }}>
                      {row.done}/{row.total}
                    </span>
                  </div>
                  <div style={{ height: 5, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: c.text, transition: 'width 200ms ease' }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Mode Switcher + Filters */}
        <div style={{ ...cardStyle, padding: 14, display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => switchMode('dsa')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '9px 16px',
                  background: mode === 'dsa' ? '#e53935' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${mode === 'dsa' ? '#ff6b6b' : 'rgba(200,214,232,0.18)'}`,
                  color: mode === 'dsa' ? '#fff' : '#cbd5e1',
                  fontFamily: 'monospace',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Code2 size={14} /> DSA Arena ({DSA_PROBLEMS.length})
              </button>
              <button
                type="button"
                onClick={() => switchMode('mcq')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '9px 16px',
                  background: mode === 'mcq' ? '#e53935' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${mode === 'mcq' ? '#ff6b6b' : 'rgba(200,214,232,0.18)'}`,
                  color: mode === 'mcq' ? '#fff' : '#cbd5e1',
                  fontFamily: 'monospace',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Lightbulb size={14} /> Topic Practice ({manifest ? `${manifest.grandTotal.toLocaleString()} Qs` : '3,570 Qs'})
              </button>
            </div>

            <div style={{ position: 'relative', minWidth: 220, flex: '1 1 220px', maxWidth: 320 }}>
              <Search size={14} color="#7f93af" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={mode === 'dsa' ? 'Search problems or topics…' : 'Search questions or topics…'}
                aria-label="Search practice items"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '8px 10px 8px 32px',
                  background: '#070b12',
                  border: '1px solid rgba(200,214,232,0.2)',
                  color: '#f4f7fb',
                  fontSize: 13,
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {(['All', ...DIFF_LIST] as const).map(d => {
              const selected = diffFilter === d
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiffFilter(d)}
                  style={{
                    padding: '6px 12px',
                    fontFamily: 'monospace',
                    fontSize: 11.5,
                    cursor: 'pointer',
                    background: selected ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${selected ? '#38bdf8' : 'rgba(200,214,232,0.16)'}`,
                    color: selected ? '#e0f2fe' : '#9fb3ce',
                  }}
                >
                  {d}
                </button>
              )
            })}

            <select
              value={topicFilter}
              onChange={e => setTopicFilter(e.target.value)}
              aria-label="Filter by topic"
              style={{
                padding: '6px 10px',
                background: '#070b12',
                border: '1px solid rgba(200,214,232,0.2)',
                color: '#dce8f6',
                fontFamily: 'monospace',
                fontSize: 11.5,
              }}
            >
              {(mode === 'dsa' ? dsaTopics : mcqTopics).map(t => (
                <option key={t} value={t}>
                  {t === 'All' ? 'All Topics' : t}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter by status"
              style={{
                padding: '6px 10px',
                background: '#070b12',
                border: '1px solid rgba(200,214,232,0.2)',
                color: '#dce8f6',
                fontFamily: 'monospace',
                fontSize: 11.5,
              }}
            >
              <option value="All">Status: All</option>
              <option value="Solved">Status: Solved</option>
              <option value="Unsolved">Status: Unsolved</option>
              <option value="Saved">Status: Bookmarked</option>
            </select>

            {(diffFilter !== 'All' || topicFilter !== 'All' || statusFilter !== 'All' || search) && (
              <button
                type="button"
                onClick={resetFilters}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 10px',
                  background: 'transparent',
                  border: '1px solid rgba(200,214,232,0.2)',
                  color: '#94a8c4',
                  fontFamily: 'monospace',
                  fontSize: 11.5,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={12} /> Reset
              </button>
            )}
          </div>
        </div>

        {/* Main Workspace */}
        {mode === 'dsa' ? (
          <div style={{ display: 'grid', gap: 14 }}>
            {/* Sub-toggle inside DSA Arena */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                onClick={() => {
                  setDsaSubMode('scratchpad')
                  setShardDoubtOverride(null)
                }}
                style={{
                  padding: '8px 14px',
                  fontFamily: 'monospace',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: dsaSubMode === 'scratchpad' ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${dsaSubMode === 'scratchpad' ? '#38bdf8' : 'rgba(200,214,232,0.18)'}`,
                  color: dsaSubMode === 'scratchpad' ? '#e0f2fe' : '#9fb3ce',
                }}
              >
                Coding Scratchpad ({DSA_PROBLEMS.length})
              </button>
              <button
                type="button"
                onClick={() => setDsaSubMode('bank')}
                style={{
                  padding: '8px 14px',
                  fontFamily: 'monospace',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: dsaSubMode === 'bank' ? 'rgba(229,57,53,0.22)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${dsaSubMode === 'bank' ? '#ff6b6b' : 'rgba(200,214,232,0.18)'}`,
                  color: dsaSubMode === 'bank' ? '#fff' : '#9fb3ce',
                }}
              >
                AI-Era DSA Bank (5,100 Qs)
              </button>
            </div>

            {dsaSubMode === 'bank' ? (
              <DsaShardBank
                solvedIds={progress.solvedMcq}
                missedFirstTryIds={progress.missedFirstTryIds}
                bookmarks={progress.bookmarks}
                onMarkSolved={item => {
                  setProgress(prev => {
                    if (prev.solvedMcq.includes(item.id) || prev.missedFirstTryIds.includes(item.id)) return prev
                    const s = bumpStreak(prev)
                    return { ...prev, solvedMcq: [...prev.solvedMcq, item.id], xp: prev.xp + item.xp, streak: s.streak, lastSolvedDay: s.lastSolvedDay }
                  })
                }}
                onMarkMissed={markMissedFirstTry}
                onToggleBookmark={toggleBookmark}
                onAskDoubt={item => {
                  setShardDoubtOverride(item)
                  setDrawerOpen(true)
                }}
                cardStyle={cardStyle}
              />
            ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, alignItems: 'start' }}>
            {/* Left Problem List */}
            <div style={{ ...cardStyle, padding: 12, display: 'grid', gap: 8, maxHeight: 720, overflowY: 'auto' }}>
              <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', padding: '2px 4px', display: 'flex', justifyContent: 'space-between' }}>
                <span>PROBLEMS</span>
                <span>{filteredDsa.length} shown</span>
              </div>
              {filteredDsa.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#8da2be', fontSize: 13 }}>
                  No problems match your current filters.
                </div>
              ) : (
                filteredDsa.map(prob => {
                  const isSelected = prob.id === selectedDsa.id
                  const isSolved = progress.solvedDsa.includes(prob.id)
                  const isSaved = progress.bookmarks.includes(prob.id)
                  const c = diffColor(prob.difficulty)
                  return (
                    <button
                      key={prob.id}
                      type="button"
                      onClick={() => setSelectedDsaId(prob.id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '11px 12px',
                        cursor: 'pointer',
                        background: isSelected ? 'rgba(56,189,248,0.12)' : 'rgba(255,255,255,0.02)',
                        border: `1px solid ${isSelected ? 'rgba(56,189,248,0.5)' : 'rgba(200,214,232,0.1)'}`,
                        color: '#f4f7fb',
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: isSolved ? '#86efac' : '#f4f7fb' }}>
                          {isSolved ? '✓ ' : ''}
                          {prob.title}
                        </span>
                        {isSaved && <Bookmark size={13} fill="#fbbf24" color="#fbbf24" />}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontFamily: 'monospace', fontSize: 10.5 }}>
                        <span style={{ padding: '2px 6px', color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>
                          {prob.difficulty}
                        </span>
                        <span style={{ color: '#94a8c4' }}>{prob.topic}</span>
                        <span style={{ color: '#7dd3fc', marginLeft: 'auto' }}>+{prob.xp} XP</span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>

            {/* Right Problem Solver */}
            <div style={{ ...cardStyle, padding: 18, display: 'grid', gap: 14, gridColumn: 'span 1' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                <div style={{ display: 'grid', gap: 6 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    {(() => {
                      const c = diffColor(selectedDsa.difficulty)
                      return (
                        <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>
                          {selectedDsa.difficulty}
                        </span>
                      )
                    })()}
                    <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: '#cbd5e1', background: 'rgba(255,255,255,0.06)' }}>
                      {selectedDsa.topic}
                    </span>
                    <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc' }}>+{selectedDsa.xp} XP</span>
                  </div>
                  <h2 style={{ margin: 0, fontSize: 22, letterSpacing: -0.3 }}>{selectedDsa.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => toggleBookmark(selectedDsa.id)}
                  aria-label="Toggle bookmark"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '7px 12px',
                    background: dsaBookmarked ? 'rgba(251,191,36,0.14)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${dsaBookmarked ? 'rgba(251,191,36,0.5)' : 'rgba(200,214,232,0.2)'}`,
                    color: dsaBookmarked ? '#fde68a' : '#cbd5e1',
                    fontFamily: 'monospace',
                    fontSize: 11.5,
                    cursor: 'pointer',
                  }}
                >
                  <Bookmark size={13} fill={dsaBookmarked ? '#fbbf24' : 'none'} /> {dsaBookmarked ? 'Saved' : 'Save'}
                </button>
              </div>

              <p style={{ margin: 0, color: '#dce8f6', fontSize: 14, lineHeight: 1.65 }}>{selectedDsa.statement}</p>

              {/* Examples */}
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', letterSpacing: 1 }}>EXAMPLES</div>
                {selectedDsa.examples.map((ex, i) => (
                  <div key={i} style={{ padding: 12, background: '#070b12', border: '1px solid rgba(200,214,232,0.12)', fontFamily: 'monospace', fontSize: 12, display: 'grid', gap: 4 }}>
                    <div><span style={{ color: '#7f93af' }}>Input:</span> <span style={{ color: '#e2e8f0' }}>{ex.input}</span></div>
                    <div><span style={{ color: '#7f93af' }}>Output:</span> <span style={{ color: '#86efac' }}>{ex.output}</span></div>
                    <div style={{ color: '#94a8c4', fontFamily: 'inherit', fontSize: 12 }}>{ex.explanation}</div>
                  </div>
                ))}
              </div>

              {/* Constraints */}
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', letterSpacing: 1 }}>CONSTRAINTS</div>
                <ul style={{ margin: 0, paddingLeft: 18, color: '#b7c7db', fontSize: 13, display: 'grid', gap: 3 }}>
                  {selectedDsa.constraints.map((con, i) => (
                    <li key={i}>{con}</li>
                  ))}
                </ul>
              </div>

              {/* Scratchpad Editor */}
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', letterSpacing: 1 }}>CODE SCRATCHPAD</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {LANG_LIST.map(l => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLang(l)}
                        style={{
                          padding: '4px 10px',
                          fontFamily: 'monospace',
                          fontSize: 11,
                          cursor: 'pointer',
                          background: lang === l ? 'rgba(229,57,53,0.22)' : 'rgba(255,255,255,0.04)',
                          border: `1px solid ${lang === l ? '#ff6b6b' : 'rgba(200,214,232,0.18)'}`,
                          color: lang === l ? '#fff' : '#9fb3ce',
                        }}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  value={currentCode}
                  onChange={e => setCodeDrafts(prev => ({ ...prev, [draftKey]: e.target.value }))}
                  rows={8}
                  spellCheck={false}
                  aria-label="Solution code scratchpad"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: 12,
                    background: '#05080d',
                    border: '1px solid rgba(200,214,232,0.2)',
                    color: '#e2e8f0',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 13,
                    lineHeight: 1.55,
                    resize: 'vertical',
                  }}
                />
              </div>

              {/* Action Row */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => toggleDsaSolved(selectedDsa)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '10px 16px',
                    background: dsaSolved ? 'rgba(34,197,94,0.2)' : '#e53935',
                    border: `1px solid ${dsaSolved ? 'rgba(74,222,128,0.55)' : '#ff6b6b'}`,
                    color: '#fff',
                    fontFamily: 'monospace',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <CheckCircle2 size={15} /> {dsaSolved ? 'Solved ✓ (Click to Undo)' : `Mark as Solved (+${selectedDsa.xp} XP)`}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRevealedHints(prev => ({
                      ...prev,
                      [selectedDsa.id]: Math.min(selectedDsa.hints.length, (prev[selectedDsa.id] ?? 0) + 1),
                    }))
                  }
                  disabled={currentHintsShown >= selectedDsa.hints.length}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(200,214,232,0.22)',
                    color: currentHintsShown >= selectedDsa.hints.length ? '#64748b' : '#e2e8f0',
                    fontFamily: 'monospace',
                    fontSize: 12,
                    cursor: currentHintsShown >= selectedDsa.hints.length ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Lightbulb size={14} /> Hint ({currentHintsShown}/3)
                </button>
                <button
                  type="button"
                  onClick={() => setShowApproach(prev => ({ ...prev, [selectedDsa.id]: !prev[selectedDsa.id] }))}
                  style={{
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(200,214,232,0.22)',
                    color: '#e2e8f0',
                    fontFamily: 'monospace',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {approachVisible ? 'Hide Approach' : 'View Solution Approach'}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '10px 14px',
                    background: 'rgba(56,189,248,0.14)',
                    border: '1px solid rgba(56,189,248,0.42)',
                    color: '#e0f2fe',
                    fontFamily: 'monospace',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={14} /> Ask AI Doubt
                </button>
              </div>

              {/* Progressive Hints */}
              {currentHintsShown > 0 && (
                <div style={{ padding: 12, background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.28)', display: 'grid', gap: 8 }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#fde68a', letterSpacing: 1 }}>
                    UNLOCKED HINTS
                  </div>
                  {selectedDsa.hints.slice(0, currentHintsShown).map((hint, idx) => (
                    <div key={idx} style={{ fontSize: 13, color: '#fef3c7', lineHeight: 1.5 }}>
                      <strong>Hint {idx + 1}:</strong> {hint}
                    </div>
                  ))}
                </div>
              )}

              {/* Solution Approach */}
              {approachVisible && (
                <div style={{ padding: 14, background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.32)', display: 'grid', gap: 8 }}>
                  <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc', letterSpacing: 1 }}>
                    SOLUTION APPROACH
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.6 }}>{selectedDsa.approach}</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontFamily: 'monospace', fontSize: 11.5, color: '#bae6fd' }}>
                    <span>Time: {selectedDsa.timeComplexity}</span>
                    <span>Space: {selectedDsa.spaceComplexity}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
            )}
          </div>
        ) : (
          /* Topic Practice (Lazy-loaded 500+ Qs/topic packs with pagination) */
          <div style={{ display: 'grid', gap: 14 }}>
            {/* Topic Selector Cards */}
            {manifest && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
                {manifest.topics.map(t => {
                  const isPicked = t.slug === selectedPackSlug
                  return (
                    <button
                      key={t.slug}
                      type="button"
                      onClick={() => {
                        setSelectedPackSlug(t.slug)
                        setTopicFilter('All')
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '12px 13px',
                        cursor: 'pointer',
                        background: isPicked ? 'rgba(56,189,248,0.14)' : 'rgba(11,17,27,0.88)',
                        border: `1px solid ${isPicked ? '#38bdf8' : 'rgba(200,214,232,0.14)'}`,
                        color: '#f4f7fb',
                        display: 'grid',
                        gap: 5,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700 }}>{t.name}</span>
                        <span style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#7dd3fc' }}>{t.total} Qs</span>
                      </div>
                      <div style={{ fontSize: 11, color: '#8da2be', lineHeight: 1.35 }}>{t.description}</div>
                      <div style={{ fontFamily: 'monospace', fontSize: 10, color: '#94a8c4' }}>
                        B:{t.counts.Beginner} · I:{t.counts.Intermediate} · A:{t.counts.Advanced}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {(manifestErr || packErr) && (
              <div style={{ padding: '9px 12px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', fontSize: 12.5, color: '#fde68a' }}>
                {packErr || manifestErr}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, alignItems: 'start' }}>
              <div style={{ ...cardStyle, padding: 12, display: 'grid', gap: 8, maxHeight: 720, overflowY: 'auto' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', padding: '2px 4px', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span>{selectedPackSlug.toUpperCase()} BANK</span>
                  <span>{packLoading ? 'Loading…' : `${filteredMcq.length} matched`}</span>
                </div>
                {packLoading ? (
                  <div style={{ padding: 28, textAlign: 'center', color: '#7dd3fc', fontFamily: 'monospace', fontSize: 12 }}>
                    Loading {selectedPackSlug} question pack…
                  </div>
                ) : pagedMcq.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: '#8da2be', fontSize: 13 }}>
                    No questions match your current filters.
                  </div>
                ) : (
                  pagedMcq.map(item => {
                    const isSelected = item.id === selectedMcq.id
                    const isSolved = progress.solvedMcq.includes(item.id)
                    const isMissed = progress.missedFirstTryIds.includes(item.id)
                    const isSaved = progress.bookmarks.includes(item.id)
                    const c = diffColor(item.difficulty)
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedMcqId(item.id)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '11px 12px',
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(56,189,248,0.12)' : 'rgba(255,255,255,0.02)',
                          border: `1px solid ${isSelected ? 'rgba(56,189,248,0.5)' : 'rgba(200,214,232,0.1)'}`,
                          color: '#f4f7fb',
                          display: 'grid',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: isSolved ? '#86efac' : isMissed ? '#fca5a5' : '#f4f7fb', lineHeight: 1.35 }}>
                            {isSolved ? '✓ ' : ''}
                            {item.question}
                          </span>
                          {isSaved && <Bookmark size={13} fill="#fbbf24" color="#fbbf24" style={{ flexShrink: 0 }} />}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontFamily: 'monospace', fontSize: 10.5 }}>
                          <span style={{ padding: '2px 6px', color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>
                            {item.difficulty}
                          </span>
                          <span style={{ color: '#94a8c4' }}>{item.subtopic || item.topic}</span>
                          {isMissed && !isSolved && (
                            <span style={{ padding: '2px 6px', color: '#fde68a', background: 'rgba(245,158,11,0.14)', border: '1px solid rgba(245,158,11,0.34)' }}>
                              Retried · 0 XP
                            </span>
                          )}
                          <span style={{ color: '#7dd3fc', marginLeft: 'auto' }}>{isMissed && !isSolved ? '0 XP' : `+${item.xp} XP`}</span>
                        </div>
                      </button>
                    )
                  })
                )}

                {/* Pagination Bar */}
                {!packLoading && totalPackPages > 1 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid rgba(200,214,232,0.1)' }}>
                    <button
                      type="button"
                      disabled={safePackPage <= 1}
                      onClick={() => setPackPage(p => Math.max(1, p - 1))}
                      style={{
                        padding: '5px 10px',
                        fontFamily: 'monospace',
                        fontSize: 11,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(200,214,232,0.2)',
                        color: safePackPage <= 1 ? '#64748b' : '#e2e8f0',
                        cursor: safePackPage <= 1 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Prev
                    </button>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 11, color: '#94a8c4' }}>
                      Page
                      <input
                        type="number"
                        min={1}
                        max={totalPackPages}
                        value={safePackPage}
                        onChange={e => {
                          const v = Number(e.target.value)
                          if (Number.isFinite(v)) setPackPage(Math.max(1, Math.min(totalPackPages, Math.round(v))))
                        }}
                        style={{
                          width: 48,
                          padding: '3px 5px',
                          background: '#05080d',
                          border: '1px solid rgba(200,214,232,0.22)',
                          color: '#f4f7fb',
                          fontFamily: 'monospace',
                          fontSize: 11,
                          textAlign: 'center',
                        }}
                      />
                      / {totalPackPages}
                    </label>
                    <button
                      type="button"
                      disabled={safePackPage >= totalPackPages}
                      onClick={() => setPackPage(p => Math.min(totalPackPages, p + 1))}
                      style={{
                        padding: '5px 10px',
                        fontFamily: 'monospace',
                        fontSize: 11,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(200,214,232,0.2)',
                        color: safePackPage >= totalPackPages ? '#64748b' : '#e2e8f0',
                        cursor: safePackPage >= totalPackPages ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>

              <div style={{ ...cardStyle, padding: 20, display: 'grid', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {(() => {
                      const c = diffColor(selectedMcq.difficulty)
                      return (
                        <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>
                          {selectedMcq.difficulty}
                        </span>
                      )
                    })()}
                  <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: '#cbd5e1', background: 'rgba(255,255,255,0.06)' }}>
                    {selectedMcq.topic}
                  </span>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc' }}>+{selectedMcq.xp} XP</span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleBookmark(selectedMcq.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 11px',
                    background: mcqBookmarked ? 'rgba(251,191,36,0.14)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${mcqBookmarked ? 'rgba(251,191,36,0.5)' : 'rgba(200,214,232,0.2)'}`,
                    color: mcqBookmarked ? '#fde68a' : '#cbd5e1',
                    fontFamily: 'monospace',
                    fontSize: 11.5,
                    cursor: 'pointer',
                  }}
                >
                  <Bookmark size={13} fill={mcqBookmarked ? '#fbbf24' : 'none'} /> {mcqBookmarked ? 'Saved' : 'Save'}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: 20, lineHeight: 1.4 }}>{selectedMcq.question}</h2>

              <div style={{ display: 'grid', gap: 10 }}>
                {selectedMcq.options.map((opt, idx) => {
                  const answered = mcqPicked !== undefined
                  const isCorrect = idx === selectedMcq.correctIndex
                  const isPicked = idx === mcqPicked
                  let bg = 'rgba(255,255,255,0.03)'
                  let border = 'rgba(200,214,232,0.18)'
                  let color = '#e2e8f0'
                  if (answered && isCorrect) {
                    bg = 'rgba(34,197,94,0.16)'
                    border = 'rgba(74,222,128,0.55)'
                    color = '#dcfce7'
                  } else if (answered && isPicked && !isCorrect) {
                    bg = 'rgba(239,68,68,0.16)'
                    border = 'rgba(248,113,113,0.55)'
                    color = '#fee2e2'
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => answerMcq(selectedMcq, idx)}
                      disabled={answered}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '12px 14px',
                        background: bg,
                        border: `1px solid ${border}`,
                        color,
                        fontSize: 14,
                        cursor: answered ? 'default' : 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <span>{opt}</span>
                      {answered && isCorrect && <CheckCircle2 size={16} color="#4ade80" />}
                      {answered && isPicked && !isCorrect && <XCircle size={16} color="#f87171" />}
                    </button>
                  )
                })}
              </div>

              {mcqPicked !== undefined && (
                <>
                  <div
                    style={{
                      padding: 14,
                      background: mcqPicked === selectedMcq.correctIndex ? 'rgba(34,197,94,0.09)' : 'rgba(239,68,68,0.09)',
                      border: `1px solid ${mcqPicked === selectedMcq.correctIndex ? 'rgba(74,222,128,0.35)' : 'rgba(248,113,113,0.35)'}`,
                      display: 'grid',
                      gap: 6,
                    }}
                  >
                    <div style={{ fontFamily: 'monospace', fontSize: 11.5, fontWeight: 700, color: mcqPicked === selectedMcq.correctIndex ? '#86efac' : '#fca5a5' }}>
                      {mcqPicked === selectedMcq.correctIndex
                        ? progress.missedFirstTryIds.includes(selectedMcq.id)
                          ? 'CORRECT ON RETRY · 0 XP (learning only)'
                          : mcqSolved
                          ? `CORRECT · +${selectedMcq.xp} XP RECORDED`
                          : 'CORRECT!'
                        : 'NOT QUITE — REVIEW EXPLANATION'}
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.55 }}>{selectedMcq.explanation}</p>
                    {progress.missedFirstTryIds.includes(selectedMcq.id) && (
                      <div style={{ fontSize: 11.5, color: '#fde68a', fontFamily: 'monospace' }}>
                        First attempt missed — retry for learning only (0 XP).
                      </div>
                    )}
                  </div>

                  {mcqPicked !== selectedMcq.correctIndex && (
                    <AiTutorSolution
                      questionId={selectedMcq.id}
                      selectedIndex={mcqPicked}
                      question={selectedMcq.question}
                      topic={selectedMcq.subtopic || selectedMcq.topic}
                      difficulty={selectedMcq.difficulty}
                      wrongOption={selectedMcq.options[mcqPicked] ?? ''}
                      correctOption={selectedMcq.options[selectedMcq.correctIndex] ?? ''}
                      explanation={selectedMcq.explanation}
                    />
                  )}
                </>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {mcqPicked !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setMcqChoice(prev => {
                        const copy = { ...prev }
                        delete copy[selectedMcq.id]
                        return copy
                      })
                    }
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '9px 14px',
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(200,214,232,0.22)',
                      color: '#cbd5e1',
                      fontFamily: 'monospace',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={13} /> {progress.missedFirstTryIds.includes(selectedMcq.id) ? 'Practice Retry (0 XP)' : 'Retry Question'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '9px 14px',
                    background: 'rgba(56,189,248,0.14)',
                    border: '1px solid rgba(56,189,248,0.42)',
                    color: '#e0f2fe',
                    fontFamily: 'monospace',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={14} /> Ask AI Doubt
                </button>
              </div>
            </div>
            </div>
          </div>
        )}
      </div>

      {/* Slide-over AI Doubt Solver Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Doubt Solver"
          onClick={() => setDrawerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.68)',
            zIndex: 90,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: 'min(100%, 440px)',
              height: '100%',
              background: '#080d16',
              borderLeft: '1px solid rgba(56,189,248,0.3)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '-12px 0 40px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{ padding: '16px 18px', borderBottom: '1px solid rgba(200,214,232,0.14)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc', letterSpacing: 1 }}>
                  <Sparkles size={13} /> AI DOUBT SOLVER
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, marginTop: 2, color: '#f4f7fb' }}>
                  {mode === 'dsa' ? selectedDsa.title : `${selectedMcq.topic} (${selectedMcq.difficulty})`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close AI Doubt Solver"
                style={{ background: 'transparent', border: '1px solid rgba(200,214,232,0.2)', color: '#cbd5e1', padding: 6, cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(200,214,232,0.1)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {QUICK_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  disabled={doubtBusy}
                  onClick={() => void askDoubt(prompt)}
                  style={{
                    padding: '5px 10px',
                    background: 'rgba(56,189,248,0.1)',
                    border: '1px solid rgba(56,189,248,0.32)',
                    color: '#bae6fd',
                    fontSize: 11.5,
                    cursor: doubtBusy ? 'not-allowed' : 'pointer',
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'grid', gap: 12, alignContent: 'start' }}>
              {doubtMessages.length === 0 ? (
                <div style={{ padding: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(200,214,232,0.12)', fontSize: 13, color: '#9fb3ce', lineHeight: 1.55 }}>
                  Ask a doubt about the current item or tap a quick prompt above. Your code scratchpad is sent automatically for debugging help in DSA Arena.
                </div>
              ) : (
                doubtMessages.map(msg => (
                  <div
                    key={msg.id}
                    style={{
                      padding: 12,
                      background: msg.role === 'user' ? 'rgba(229,57,53,0.14)' : 'rgba(56,189,248,0.08)',
                      border: `1px solid ${msg.role === 'user' ? 'rgba(229,57,53,0.35)' : 'rgba(56,189,248,0.28)'}`,
                      justifySelf: msg.role === 'user' ? 'end' : 'start',
                      maxWidth: '92%',
                      whiteSpace: 'pre-wrap',
                      fontSize: 13,
                      lineHeight: 1.55,
                      color: '#e2e8f0',
                    }}
                  >
                    {msg.note && (
                      <div style={{ fontFamily: 'monospace', fontSize: 10, color: '#7dd3fc', marginBottom: 4, letterSpacing: 0.6 }}>
                        {msg.note}
                      </div>
                    )}
                    {msg.text}
                  </div>
                ))
              )}
              {doubtBusy && (
                <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#7dd3fc' }}>Thinking…</div>
              )}
            </div>

            <form
              onSubmit={e => {
                e.preventDefault()
                void askDoubt(doubtInput)
              }}
              style={{ padding: 12, borderTop: '1px solid rgba(200,214,232,0.14)', display: 'flex', gap: 8 }}
            >
              <input
                type="text"
                value={doubtInput}
                onChange={e => setDoubtInput(e.target.value)}
                placeholder="Ask your coding doubt…"
                style={{
                  flex: 1,
                  padding: '9px 11px',
                  background: '#05080d',
                  border: '1px solid rgba(200,214,232,0.22)',
                  color: '#f4f7fb',
                  fontSize: 13,
                }}
              />
              <button
                type="submit"
                disabled={doubtBusy || !doubtInput.trim()}
                aria-label="Send doubt"
                style={{
                  padding: '0 14px',
                  background: '#e53935',
                  border: '1px solid #ff6b6b',
                  color: '#fff',
                  cursor: doubtBusy || !doubtInput.trim() ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      )}
    </Practice3DShell>
  )
}

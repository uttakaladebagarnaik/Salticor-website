import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Lightbulb,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RotateCcw,
  Search,
  Send,
  Share2,
  Sparkles,
  Terminal,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import {
  CONCEPT_QUESTIONS,
  type CodeLang,
  type ConceptQuestion,
  type DsaProblem,
  type PracticeDifficulty,
} from '../data/practiceBank'
import { ALL_DSA_PROBLEMS, ALL_TEST_SUITES } from '../data/problems'
import { executeProblemCode, type ArenaExecutionResult } from '../lib/practiceRunner'
import { getApiBase } from '../lib/api'
import { DsaShardBank, type DsaShardItem } from '../components/DsaShardBank'
import { Practice3DShell } from '../components/Practice3DShell'
import { AiTutorSolution } from '../components/AiTutorSolution'
import { syncLocalXpToLeaderboard, type SyncStatus } from '../lib/xpSync'

type MainTab = 'scratchpad' | 'dsa-bank' | 'topic'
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
const DRAFTS_STORAGE_KEY = 'salticor_practice_drafts'
const PACK_PAGE_SIZE = 20
const LANG_LIST: CodeLang[] = ['Python', 'C', 'JavaScript']
const QUICK_PROMPTS = [
  'Give me a hint',
  'Explain time complexity',
  'Find bug in my code',
  "Explain like I'm a beginner",
]

function loadDrafts(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') out[k] = v
    }
    return out
  } catch {
    return {}
  }
}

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

function diffClass(diff: PracticeDifficulty) {
  if (diff === 'Beginner') return 'easy'
  if (diff === 'Intermediate') return 'medium'
  return 'hard'
}

function buildCuratedFallback(
  tab: MainTab,
  dsa: DsaProblem | null,
  mcq: ConceptQuestion | null,
  prompt: string,
  lang?: CodeLang,
  terminalError?: string,
): string {
  const lower = prompt.toLowerCase()
  if (tab === 'scratchpad' && dsa) {
    if (terminalError && (lower.includes('bug') || lower.includes('error') || lower.includes('fix'))) {
      return `Latest ${lang ?? ''} error:\n${terminalError.slice(0, 320)}\n\nHint: ${dsa.hints[0]}\nCheck your function signature, return value, and edge cases.`
    }
    if (lower.includes('complex')) {
      return `Time Complexity: ${dsa.timeComplexity}\nSpace Complexity: ${dsa.spaceComplexity}\n\nApproach: ${dsa.approach}`
    }
    if (lower.includes('beginner') || lower.includes('explain')) {
      return `Start simple:\n1. ${dsa.hints[0]}\n2. ${dsa.hints[1]}\n3. ${dsa.hints[2]}\n\nCore idea: ${dsa.approach}`
    }
    if (lower.includes('bug')) {
      return `Common edge cases for "${dsa.title}" (${lang ?? 'code'}):\n• Check empty or single-element input against constraints.\n• Trace loop bounds carefully.\n• Hint: ${dsa.hints[1]}`
    }
    return `Hint 1: ${dsa.hints[0]}\nHint 2: ${dsa.hints[1]}\nHint 3: ${dsa.hints[2]}\n\nTarget: Time ${dsa.timeComplexity} · Space ${dsa.spaceComplexity}`
  }
  if (mcq) {
    return `Concept guide (${mcq.topic} · ${mcq.difficulty}):\n${mcq.explanation}`
  }
  return 'Select any problem or question to view a mentor hint.'
}

export function PracticePage() {
  const [progress, setProgress] = useState<PracticeProgress>(loadProgress)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [tab, setTab] = useState<MainTab>('scratchpad')
  const [mobilePane, setMobilePane] = useState<'list' | 'workspace'>('workspace')

  // Shared Filters for Scratchpad & Topic Practice
  const [diffFilter, setDiffFilter] = useState<'All' | PracticeDifficulty>('All')
  const [topicFilter, setTopicFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [langFilter, setLangFilter] = useState<'All' | CodeLang>('All')
  const [search, setSearch] = useState('')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Scratchpad State
  const [selectedDsaId, setSelectedDsaId] = useState(ALL_DSA_PROBLEMS[0]?.id ?? '')
  const [lang, setLang] = useState<CodeLang>('Python')
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>(loadDrafts)
  const [copiedCode, setCopiedCode] = useState(false)
  const [revealedHints, setRevealedHints] = useState<Record<string, number>>({})
  const [showApproach, setShowApproach] = useState<Record<string, boolean>>({})

  // Terminal & Runner State
  const [execBusy, setExecBusy] = useState(false)
  const [execStatus, setExecStatus] = useState('')
  const [execMode, setExecMode] = useState<'run' | 'submit' | null>(null)
  const [execResult, setExecResult] = useState<ArenaExecutionResult | null>(null)
  const [terminalNote, setTerminalNote] = useState<string>('')
  const [terminalTab, setTerminalTab] = useState<'output' | 'cases'>('output')
  const [lastErrorByProblem, setLastErrorByProblem] = useState<Record<string, string>>({})

  // Topic Practice Pack State
  const [manifest, setManifest] = useState<PackManifest | null>(null)
  const [manifestErr, setManifestErr] = useState<string | null>(null)
  const [selectedPackSlug, setSelectedPackSlug] = useState('python')
  const [packItems, setPackItems] = useState<PackQuestion[]>([])
  const [packLoading, setPackLoading] = useState(false)
  const [packErr, setPackErr] = useState<string | null>(null)
  const [packPage, setPackPage] = useState(1)
  const packCacheRef = useRef<Record<string, PackQuestion[]>>({})
  const [selectedMcqId, setSelectedMcqId] = useState(CONCEPT_QUESTIONS[0]?.id ?? '')
  const [mcqChoice, setMcqChoice] = useState<Record<string, number>>({})

  // AI Tutor Drawer
  const [shardDoubtOverride, setShardDoubtOverride] = useState<DsaShardItem | null>(null)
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
      // Ignore storage quota errors
    }
  }, [progress])

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(codeDrafts))
    } catch {
      // Ignore storage quota errors
    }
  }, [codeDrafts])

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

  // Lazy-load Topic Practice manifest
  useEffect(() => {
    if (tab !== 'topic' || manifest || manifestErr) return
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
        if (!cancelled) setManifestErr('Could not load topic catalog. Showing starter questions.')
      })
    return () => {
      cancelled = true
    }
  }, [tab, manifest, manifestErr, selectedPackSlug])

  // Lazy-load selected topic pack
  useEffect(() => {
    if (tab !== 'topic' || !selectedPackSlug) return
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
  }, [tab, selectedPackSlug])

  const dsaTopics = useMemo(() => ['All', ...Array.from(new Set(ALL_DSA_PROBLEMS.map(p => p.topic))).sort()], [])
  const currentMcqBank: PackQuestion[] = packItems.length > 0 ? packItems : CONCEPT_QUESTIONS
  const mcqTopics = useMemo(() => ['All', ...Array.from(new Set(currentMcqBank.map(q => q.subtopic || q.topic))).sort()], [currentMcqBank])

  const filteredDsa = useMemo(() => {
    const q = search.trim().toLowerCase()
    return ALL_DSA_PROBLEMS.filter(p => {
      if (diffFilter !== 'All' && p.difficulty !== diffFilter) return false
      if (topicFilter !== 'All' && p.topic !== topicFilter) return false
      if (langFilter !== 'All') {
        const suite = ALL_TEST_SUITES[p.id]
        if (!suite?.supportedLanguages.includes(langFilter)) return false
      }
      const solved = progress.solvedDsa.includes(p.id)
      const saved = progress.bookmarks.includes(p.id)
      if (statusFilter === 'Solved' && !solved) return false
      if (statusFilter === 'Unsolved' && solved) return false
      if (statusFilter === 'Saved' && !saved) return false
      if (q && !`${p.title} ${p.topic} ${p.difficulty}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [diffFilter, topicFilter, langFilter, statusFilter, search, progress.solvedDsa, progress.bookmarks])

  const filteredMcq = useMemo(() => {
    const q = search.trim().toLowerCase()
    return currentMcqBank.filter(item => {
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
  }, [currentMcqBank, diffFilter, topicFilter, statusFilter, search, progress.solvedMcq, progress.bookmarks])

  useEffect(() => {
    if (filteredDsa.length > 0 && !filteredDsa.some(p => p.id === selectedDsaId)) {
      setSelectedDsaId(filteredDsa[0].id)
    }
  }, [filteredDsa, selectedDsaId])

  useEffect(() => {
    setPackPage(1)
    if (filteredMcq.length > 0 && !filteredMcq.some(q => q.id === selectedMcqId)) {
      setSelectedMcqId(filteredMcq[0].id)
    }
  }, [diffFilter, topicFilter, statusFilter, search, selectedPackSlug, filteredMcq, selectedMcqId])

  const totalPackPages = Math.max(1, Math.ceil(filteredMcq.length / PACK_PAGE_SIZE))
  const safePackPage = Math.min(packPage, totalPackPages)
  const pagedMcq = useMemo(() => {
    const start = (safePackPage - 1) * PACK_PAGE_SIZE
    return filteredMcq.slice(start, start + PACK_PAGE_SIZE)
  }, [filteredMcq, safePackPage])

  const selectedDsa = useMemo(() => filteredDsa.find(p => p.id === selectedDsaId) ?? filteredDsa[0] ?? ALL_DSA_PROBLEMS[0], [filteredDsa, selectedDsaId])
  const selectedMcq = useMemo(() => currentMcqBank.find(q => q.id === selectedMcqId) ?? pagedMcq[0] ?? currentMcqBank[0], [currentMcqBank, selectedMcqId, pagedMcq])

  const totalSolved = progress.solvedDsa.length + progress.solvedMcq.length
  const totalCurated = ALL_DSA_PROBLEMS.length + CONCEPT_QUESTIONS.length
  const pctDone = Math.min(100, Math.round((totalSolved / Math.max(1, totalCurated)) * 100))

  const bumpStreak = (prev: PracticeProgress) => {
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

  const awardDsaSolveOnce = (problem: DsaProblem): boolean => {
    if (progress.solvedDsa.includes(problem.id)) return false
    setProgress(prev => {
      if (prev.solvedDsa.includes(problem.id)) return prev
      const s = bumpStreak(prev)
      return { ...prev, solvedDsa: [...prev.solvedDsa, problem.id], xp: prev.xp + problem.xp, streak: s.streak, lastSolvedDay: s.lastSolvedDay }
    })
    return true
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
        return { ...prev, solvedMcq: [...prev.solvedMcq, item.id], xp: prev.xp + item.xp, streak: s.streak, lastSolvedDay: s.lastSolvedDay }
      })
    } else {
      markMissedFirstTry(item.id)
    }
  }

  const switchTab = (next: MainTab) => {
    setTab(next)
    setShardDoubtOverride(null)
    setTopicFilter('All')
    setSearch('')
  }

  const draftKey = `${selectedDsa.id}:${lang}`
  const currentCode = codeDrafts[draftKey] ?? selectedDsa.starterCode[lang]
  const currentSuite = ALL_TEST_SUITES[selectedDsa.id]
  const currentHintsShown = revealedHints[selectedDsa.id] ?? 0
  const approachVisible = Boolean(showApproach[selectedDsa.id])
  const dsaSolved = progress.solvedDsa.includes(selectedDsa.id)
  const dsaSaved = progress.bookmarks.includes(selectedDsa.id)
  const mcqPicked = mcqChoice[selectedMcq.id]
  const mcqSolved = progress.solvedMcq.includes(selectedMcq.id)
  const latestTerminalError = lastErrorByProblem[selectedDsa.id] ?? ''

  const runArena = async (mode: 'run' | 'submit') => {
    if (execBusy || !currentSuite) return
    setExecBusy(true)
    setExecMode(mode)
    setExecStatus(mode === 'submit' ? 'Running all visible & hidden test cases…' : 'Running visible sample test cases…')
    setTerminalNote('')
    setTerminalTab('output')

    const result = await executeProblemCode({
      lang,
      code: currentCode,
      suite: currentSuite,
      mode,
      onStatus: msg => setExecStatus(msg),
    })

    setExecResult(result)
    setExecBusy(false)
    setExecStatus('')

    if (!result.ok || result.exitCode !== 0) {
      const errSummary = result.stderr || 'Test cases failed. Submit is locked until all errors are fixed.'
      setLastErrorByProblem(prev => ({ ...prev, [selectedDsa.id]: errSummary }))
      if (mode === 'submit') {
        setTerminalNote('[SUBMIT BLOCKED] Zero-error requirement not met — fix errors or failing tests to earn XP.')
      }
      if (result.caseResults.length > 0) {
        setTerminalTab('cases')
      }
      return
    }

    // All tests passed with exitCode === 0
    setLastErrorByProblem(prev => {
      const next = { ...prev }
      delete next[selectedDsa.id]
      return next
    })

    if (mode === 'submit') {
      const awarded = awardDsaSolveOnce(selectedDsa)
      if (awarded) {
        setTerminalNote(`[ACCEPTED] All ${result.caseResults.length}/${result.caseResults.length} tests passed! +${selectedDsa.xp} XP awarded.`)
      } else {
        setTerminalNote('[ALREADY SOLVED] All tests passed — no duplicate XP awarded.')
      }
    } else {
      setTerminalNote(`[SAMPLE PASSED] ${result.caseResults.length}/${result.caseResults.length} visible tests passed. Click Submit Solution to run hidden tests & earn XP.`)
    }
    setTerminalTab('cases')
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 1400)
    } catch {
      setCopiedCode(false)
    }
  }

  const askDoubt = async (rawQuestion: string) => {
    const q = rawQuestion.trim()
    if (!q || doubtBusy) return
    setDoubtMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }])
    setDoubtInput('')
    setDoubtBusy(true)

    const contextTitle = shardDoubtOverride
      ? `${shardDoubtOverride.tag} · ${shardDoubtOverride.subtopic}`
      : tab === 'scratchpad'
      ? selectedDsa.title
      : `${selectedMcq.topic} Question`
    const contextDifficulty = shardDoubtOverride
      ? shardDoubtOverride.difficulty
      : tab === 'scratchpad'
      ? selectedDsa.difficulty
      : selectedMcq.difficulty
    const contextQuestion = shardDoubtOverride
      ? shardDoubtOverride.question
      : tab === 'scratchpad'
      ? selectedDsa.statement
      : selectedMcq.question
    const contextCode = shardDoubtOverride ? '' : tab === 'scratchpad' ? currentCode : ''
    const contextError = shardDoubtOverride ? '' : tab === 'scratchpad' ? latestTerminalError : ''

    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/solve-doubt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context_title: contextTitle,
          context_type: tab === 'scratchpad' ? 'dsa' : 'mcq',
          difficulty: contextDifficulty,
          language: tab === 'scratchpad' ? lang : undefined,
          preferred_lang: preferredLang,
          question: contextQuestion,
          user_code: contextCode,
          terminal_error: contextError || undefined,
          user_doubt: contextError ? `${q}\n\n(Latest ${lang} terminal error:\n${contextError.slice(0, 400)})` : q,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; answer?: string }
      if (res.ok && data.ok && data.answer) {
        setDoubtMessages(prev => [...prev, { id: `m-${Date.now()}`, role: 'mentor', text: data.answer ?? '', note: 'AI Tutor' }])
      } else {
        setDoubtMessages(prev => [...prev, { id: `m-${Date.now()}`, role: 'mentor', text: buildCuratedFallback(tab, selectedDsa, selectedMcq, q, lang, contextError), note: 'Mentor hint' }])
      }
    } catch {
      setDoubtMessages(prev => [...prev, { id: `m-${Date.now()}`, role: 'mentor', text: buildCuratedFallback(tab, selectedDsa, selectedMcq, q, lang, contextError), note: 'Mentor hint' }])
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
      {/* A. Single Compact Control Bar (h-12) */}
      <div className="ps-controlbar">
        <div className="ps-tabs" role="tablist" aria-label="Practice workspace mode">
          <button type="button" role="tab" aria-selected={tab === 'scratchpad'} className={`ps-tab${tab === 'scratchpad' ? ' is-selected' : ''}`} onClick={() => switchTab('scratchpad')}>
            Scratchpad <span className="ps-tab-count">{ALL_DSA_PROBLEMS.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'dsa-bank'} className={`ps-tab${tab === 'dsa-bank' ? ' is-selected' : ''}`} onClick={() => switchTab('dsa-bank')}>
            AI-Era DSA <span className="ps-tab-count">5,100</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'topic'} className={`ps-tab${tab === 'topic' ? ' is-selected' : ''}`} onClick={() => switchTab('topic')}>
            Topic Practice <span className="ps-tab-count">{manifest ? manifest.grandTotal.toLocaleString() : '3,570'}</span>
          </button>
        </div>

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
      </div>

      {/* B. Tab 1: Full-Height Split-Pane IDE */}
      {tab === 'scratchpad' && (
        <>
          <div className="ps-mobile-pane-switch">
            <button type="button" className={`ps-mobile-pane-btn${mobilePane === 'list' ? ' is-current' : ''}`} onClick={() => setMobilePane('list')}>
              Problems ({filteredDsa.length})
            </button>
            <button type="button" className={`ps-mobile-pane-btn${mobilePane === 'workspace' ? ' is-current' : ''}`} onClick={() => setMobilePane('workspace')}>
              Workspace
            </button>
          </div>

          <div className={`ps-split${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}>
            {/* Left Sidebar Problem List */}
            {!sidebarCollapsed && (
            <aside className={`ps-sidebar${mobilePane === 'workspace' ? ' is-hidden-mobile' : ''}`}>
              <div className="ps-sidebar-filters">
                <div style={{ position: 'relative' }}>
                  <Search size={14} color="#71717a" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    className="ps-input"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search problems…"
                    style={{ width: '100%', boxSizing: 'border-box', paddingLeft: 32, paddingRight: 10 }}
                  />
                </div>
                <div className="ps-filter-row ps-filter-row-2x2">
                  <select className="ps-select" aria-label="Filter by difficulty" value={diffFilter} onChange={e => setDiffFilter(e.target.value as 'All' | PracticeDifficulty)}>
                    <option value="All">All Difficulty</option>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                  <select className="ps-select" aria-label="Filter by topic" value={topicFilter} onChange={e => setTopicFilter(e.target.value)}>
                    {dsaTopics.map(t => (
                      <option key={t} value={t}>{t === 'All' ? 'All Topics' : t}</option>
                    ))}
                  </select>
                  <select className="ps-select" aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)}>
                    <option value="All">All Status</option>
                    <option value="Solved">Solved</option>
                    <option value="Unsolved">Unsolved</option>
                    <option value="Saved">Saved</option>
                  </select>
                  <select className="ps-select" aria-label="Filter by language" value={langFilter} onChange={e => setLangFilter(e.target.value as 'All' | CodeLang)}>
                    <option value="All">All Languages</option>
                    <option value="Python">Python</option>
                    <option value="C">C</option>
                    <option value="JavaScript">JavaScript</option>
                  </select>
                </div>
              </div>

              <div className="ps-list-scroll">
                {filteredDsa.length === 0 ? (
                  <div style={{ padding: 28, textAlign: 'center', fontSize: 13, color: '#71717a' }}>No problems match your filters.</div>
                ) : (
                  filteredDsa.map(prob => {
                    const isSel = prob.id === selectedDsa.id
                    const isSol = progress.solvedDsa.includes(prob.id)
                    return (
                      <button
                        key={prob.id}
                        type="button"
                        onClick={() => {
                          setSelectedDsaId(prob.id)
                          setMobilePane('workspace')
                          setExecResult(null)
                          setTerminalNote('')
                          setTerminalTab('output')
                        }}
                        className={`ps-list-row${isSel ? ' is-selected' : ''}${isSol ? ' is-solved' : ''}`}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {isSol ? <CheckCircle2 size={14} color="#10b981" style={{ flexShrink: 0 }} /> : <Circle size={14} color="#52525b" style={{ flexShrink: 0 }} />}
                          <span style={{ fontSize: 13.5, fontWeight: 500, color: '#f4f4f5', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prob.title}</span>
                          {isSol ? (
                            <span className="ps-solved-chip">SOLVED</span>
                          ) : (
                            <span className="ps-mono" style={{ fontSize: 11.5, color: '#71717a' }}>+{prob.xp} XP</span>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, paddingLeft: 22, fontSize: 11.5, color: '#71717a' }}>
                          <span className={`ps-diff-dot ${diffClass(prob.difficulty)}`} />
                          <span>{prob.difficulty}</span>
                          <span>· {prob.topic}</span>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </aside>
            )}

            {/* Right Problem & Editor Pane */}
            <section className={`ps-workspace${mobilePane === 'list' ? ' is-hidden-mobile' : ''}`}>
              <div className="ps-workspace-scroll">
                <div className="ps-problem-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <button
                        type="button"
                        className="ps-btn ps-btn-secondary ps-btn-sm ps-sidebar-toggle-desktop"
                        onClick={() => setSidebarCollapsed(v => !v)}
                        title={sidebarCollapsed ? 'Expand problem list' : 'Collapse problem list'}
                        aria-label={sidebarCollapsed ? 'Expand problem list' : 'Collapse problem list'}
                      >
                        {sidebarCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
                      </button>
                      <h1 style={{ margin: 0, fontSize: 'clamp(1.2rem, 2.4vw, 1.5rem)', fontWeight: 600, letterSpacing: -0.3 }}>
                        {selectedDsa.title}
                      </h1>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      <span className={`ps-badge ${diffClass(selectedDsa.difficulty)}`}>{selectedDsa.difficulty}</span>
                      <span className="ps-badge">{selectedDsa.topic}</span>
                      {dsaSolved ? (
                        <span className="ps-solved-chip">SOLVED ✓</span>
                      ) : (
                        <span className="ps-mono" style={{ fontSize: 12, color: '#a1a1aa' }}>+{selectedDsa.xp} XP</span>
                      )}
                    </div>
                  </div>
                  <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => toggleBookmark(selectedDsa.id)} aria-label="Toggle bookmark">
                    <Bookmark size={14} fill={dsaSaved ? '#f59e0b' : 'none'} color={dsaSaved ? '#f59e0b' : 'currentColor'} />
                    {dsaSaved ? 'Saved' : 'Save'}
                  </button>
                </div>

                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: '#d4d4d8' }}>{selectedDsa.statement}</p>

                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#00d5ff', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Examples</div>
                  {selectedDsa.examples.map((ex, i) => (
                    <div key={i} className="ps-nested ps-example-card ps-mono" style={{ fontSize: 13, display: 'grid', gap: 4 }}>
                      <div><span style={{ color: '#71717a' }}>Input: </span><span style={{ color: '#f4f4f5' }}>{ex.input}</span></div>
                      <div><span style={{ color: '#71717a' }}>Output: </span><span style={{ color: '#6ee7b7' }}>{ex.output}</span></div>
                      <div style={{ color: '#a1a1aa', fontFamily: 'inherit', fontSize: 12.5, marginTop: 2 }}>{ex.explanation}</div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'grid', gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#fda4af', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Constraints</div>
                  <div className="ps-constraints-card">
                    <ul style={{ margin: 0, paddingLeft: 18, color: '#cbd5e1', fontSize: 13, lineHeight: 1.65 }}>
                      {selectedDsa.constraints.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Code Editor Card */}
                <div className="ps-editor-card">
                  <div className="ps-editor-bar">
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {LANG_LIST.map(l => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => {
                            setLang(l)
                            setExecResult(null)
                            setTerminalNote('')
                          }}
                          className={lang === l ? 'is-lang-active' : undefined}
                          style={{
                            height: 28,
                            padding: '0 11px',
                            borderRadius: 7,
                            background: lang === l ? 'rgba(0, 213, 255, 0.14)' : '#101726',
                            color: lang === l ? '#00d5ff' : '#94a3b8',
                            fontSize: 12,
                            fontWeight: lang === l ? 700 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      <button type="button" className="ps-ghost-btn" style={{ height: 28 }} onClick={() => void copyCode()}>
                        {copiedCode ? <Check size={12} /> : <Copy size={12} />} {copiedCode ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        className="ps-ghost-btn"
                        style={{ height: 28 }}
                        onClick={() => {
                          setCodeDrafts(prev => {
                            const next = { ...prev }
                            delete next[draftKey]
                            return next
                          })
                          setExecResult(null)
                          setTerminalNote('')
                        }}
                      >
                        <RotateCcw size={12} /> Reset
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={currentCode}
                    onChange={e => setCodeDrafts(prev => ({ ...prev, [draftKey]: e.target.value }))}
                    onKeyDown={e => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault()
                        if (e.shiftKey) {
                          void runArena('submit')
                        } else {
                          void runArena('run')
                        }
                      }
                    }}
                    spellCheck={false}
                    aria-label="Solution code editor"
                    className="ps-editor-textarea"
                  />
                  <div className="ps-editor-footer">
                    <div className="ps-mono" style={{ fontSize: 11, color: '#64748b' }}>
                      Auto-saved · Ctrl+Enter Run · Ctrl+Shift+Enter Submit
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ps-btn ps-btn-run ps-btn-sm"
                        disabled={execBusy}
                        onClick={() => void runArena('run')}
                      >
                        <Play size={13} /> {execBusy && execMode === 'run' ? 'Running…' : 'Run Code'}
                      </button>
                      <button
                        type="button"
                        className="ps-btn ps-btn-submit ps-btn-sm"
                        disabled={execBusy}
                        onClick={() => void runArena('submit')}
                      >
                        <CheckCircle2 size={13} /> {execBusy && execMode === 'submit' ? 'Verifying…' : 'Submit Solution'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Integrated Terminal & Output Console + Test Cases */}
                <div className="ps-terminal-card" aria-label="Terminal and test cases console">
                  <div className="ps-terminal-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="ps-terminal-badge">
                        <Terminal size={12} /> TERMINAL
                      </span>
                      {execBusy ? (
                        <span className="ps-exit-pill is-running">RUNNING</span>
                      ) : execResult ? (
                        <span className={`ps-exit-pill ${execResult.timedOut ? 'is-timeout' : execResult.ok && execResult.exitCode === 0 ? 'is-pass' : 'is-fail'}`}>
                          {execResult.timedOut ? 'TIMEOUT' : `EXIT ${execResult.exitCode}`}
                        </span>
                      ) : (
                        <span className="ps-exit-pill is-idle">READY</span>
                      )}
                      {execResult && !execBusy && (
                        <>
                          <span className="ps-mono" style={{ fontSize: 11, color: '#94a3b8' }}>{execResult.durationMs} ms</span>
                          <span className="ps-mono" style={{ fontSize: 11, color: '#64748b' }}>· {execResult.engine}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className="ps-ghost-btn"
                      style={{ height: 26 }}
                      onClick={() => {
                        setExecResult(null)
                        setTerminalNote('')
                        setExecStatus('')
                      }}
                    >
                      <Trash2 size={12} /> Clear
                    </button>
                  </div>

                  <div className="ps-terminal-tabs">
                    <button
                      type="button"
                      className={`ps-terminal-tab${terminalTab === 'output' ? ' is-selected' : ''}`}
                      onClick={() => setTerminalTab('output')}
                    >
                      Output
                    </button>
                    <button
                      type="button"
                      className={`ps-terminal-tab${terminalTab === 'cases' ? ' is-selected' : ''}`}
                      onClick={() => setTerminalTab('cases')}
                    >
                      Test Cases
                      {execResult?.caseResults.length ? (
                        <span className="ps-mono" style={{ fontSize: 10.5, marginLeft: 5 }}>
                          {execResult.caseResults.filter(c => c.passed).length}/{execResult.caseResults.length}
                        </span>
                      ) : null}
                    </button>
                  </div>

                  <div className="ps-terminal-body">
                    {execBusy && (
                      <div style={{ color: '#00d5ff', fontSize: 12.5 }}>
                        &gt; {execStatus || 'Executing code…'}
                      </div>
                    )}

                    {!execBusy && terminalNote && (
                      <div className={`ps-terminal-note${execResult?.ok ? ' is-pass' : ' is-fail'}`}>
                        {terminalNote}
                      </div>
                    )}

                    {!execBusy && terminalTab === 'output' && (
                      <>
                        {!execResult ? (
                          <div style={{ color: '#64748b', fontSize: 12.5 }}>
                            Click <strong style={{ color: '#cbd5e1' }}>Run Code</strong> (<span className="ps-mono">Ctrl+Enter</span>) to test sample cases, or <strong style={{ color: '#cbd5e1' }}>Submit Solution</strong> (<span className="ps-mono">Ctrl+Shift+Enter</span>) to verify all visible &amp; hidden cases.
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gap: 8 }}>
                            {execResult.stdout && (
                              <div>
                                <div className="ps-terminal-label">stdout</div>
                                <pre className="ps-terminal-pre">{execResult.stdout}</pre>
                              </div>
                            )}
                            {execResult.stderr && (
                              <div>
                                <div className="ps-terminal-label is-err">stderr / diagnostics</div>
                                <pre className="ps-terminal-pre is-err">{execResult.stderr}</pre>
                              </div>
                            )}
                            {!execResult.stdout && !execResult.stderr && (
                              <div style={{ color: '#6ee7b7', fontSize: 12.5 }}>
                                Process exited with code {execResult.exitCode}. No extra console output.
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {!execBusy && terminalTab === 'cases' && (
                      <div style={{ display: 'grid', gap: 8 }}>
                        {currentSuite.cases.filter(c => !c.hidden).map(tc => {
                          const res = execResult?.caseResults.find(r => r.id === tc.id)
                          return (
                            <div key={tc.id} className={`ps-testcase-card${res ? (res.passed ? ' is-pass' : ' is-fail') : ''}`}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: '#e2e8f0' }}>{tc.label}</span>
                                {res ? (
                                  <span className={`ps-case-pill ${res.passed ? 'is-pass' : 'is-fail'}`}>
                                    {res.passed ? 'PASS' : 'FAIL'}
                                  </span>
                                ) : (
                                  <span className="ps-case-pill is-pending">NOT RUN</span>
                                )}
                              </div>
                              <div className="ps-mono" style={{ fontSize: 12, display: 'grid', gap: 3, marginTop: 6 }}>
                                <div><span style={{ color: '#64748b' }}>Input:    </span><span style={{ color: '#f1f5f9' }}>{tc.inputDisplay}</span></div>
                                <div><span style={{ color: '#64748b' }}>Expected: </span><span style={{ color: '#6ee7b7' }}>{tc.expectedDisplay}</span></div>
                                {res && (
                                  <div><span style={{ color: '#64748b' }}>Got:      </span><span style={{ color: res.passed ? '#6ee7b7' : '#fda4af' }}>{res.gotDisplay}</span></div>
                                )}
                              </div>
                            </div>
                          )
                        })}

                        {/* Hidden Cases Summary */}
                        {(() => {
                          const hiddenTotal = currentSuite.cases.filter(c => c.hidden).length
                          const hiddenResults = execResult?.caseResults.filter(c => c.hidden) ?? []
                          const hiddenPassed = hiddenResults.filter(c => c.passed).length
                          const hasRunHidden = hiddenResults.length > 0
                          return (
                            <div className={`ps-testcase-card${hasRunHidden ? (hiddenPassed === hiddenTotal ? ' is-pass' : ' is-fail') : ''}`}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>
                                  Hidden Cases ({hiddenTotal})
                                </span>
                                {hasRunHidden ? (
                                  <span className={`ps-case-pill ${hiddenPassed === hiddenTotal ? 'is-pass' : 'is-fail'}`}>
                                    {hiddenPassed}/{hiddenTotal} {hiddenPassed === hiddenTotal ? 'PASS' : 'FAIL'}
                                  </span>
                                ) : (
                                  <span className="ps-case-pill is-pending">ON SUBMIT</span>
                                )}
                              </div>
                              <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                                {hasRunHidden
                                  ? hiddenPassed === hiddenTotal
                                    ? 'All hidden edge-case tests passed.'
                                    : `${hiddenTotal - hiddenPassed} hidden edge-case test(s) failed — verify constraints & boundary conditions.`
                                  : 'Hidden edge-case inputs run automatically when you click Submit Solution.'}
                              </div>
                            </div>
                          )
                        })()}
                      </div>
                    )}
                  </div>
                </div>

                {currentHintsShown > 0 && (
                  <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#fcd34d' }}>Hints ({currentHintsShown}/3)</div>
                    {selectedDsa.hints.slice(0, currentHintsShown).map((h, i) => (
                      <div key={i} style={{ fontSize: 13, color: '#d4d4d8', lineHeight: 1.55 }}>
                        <strong style={{ color: '#f4f4f5' }}>{i + 1}.</strong> {h}
                      </div>
                    ))}
                  </div>
                )}

                {approachVisible && (
                  <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#f4f4f5' }}>Solution Approach</div>
                    <p style={{ margin: 0, fontSize: 13.5, color: '#d4d4d8', lineHeight: 1.6 }}>{selectedDsa.approach}</p>
                    <div className="ps-mono" style={{ fontSize: 12, color: '#a1a1aa', display: 'flex', gap: 16 }}>
                      <span>Time: {selectedDsa.timeComplexity}</span>
                      <span>Space: {selectedDsa.spaceComplexity}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Action Bar */}
              <div className="ps-actionbar">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="ps-btn ps-btn-run"
                    disabled={execBusy}
                    onClick={() => void runArena('run')}
                  >
                    <Play size={14} /> Run Code
                  </button>
                  <button
                    type="button"
                    className={`ps-btn ${dsaSolved ? 'ps-btn-solved' : 'ps-btn-submit'}`}
                    disabled={execBusy}
                    onClick={() => void runArena('submit')}
                  >
                    <CheckCircle2 size={15} />
                    {dsaSolved ? 'Solved ✓ (Re-submit)' : `Submit (+${selectedDsa.xp} XP)`}
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="ps-btn ps-btn-secondary"
                    disabled={currentHintsShown >= selectedDsa.hints.length}
                    onClick={() => setRevealedHints(prev => ({ ...prev, [selectedDsa.id]: Math.min(selectedDsa.hints.length, (prev[selectedDsa.id] ?? 0) + 1) }))}
                  >
                    <Lightbulb size={14} /> Hint ({currentHintsShown}/3)
                  </button>
                  <button
                    type="button"
                    className="ps-btn ps-btn-secondary"
                    onClick={() => setShowApproach(prev => ({ ...prev, [selectedDsa.id]: !prev[selectedDsa.id] }))}
                  >
                    {approachVisible ? 'Hide Solution' : 'Solution'}
                  </button>
                  <button type="button" className="ps-btn ps-btn-secondary" onClick={() => setDrawerOpen(true)}>
                    <Sparkles size={14} color="#e11d48" /> Ask AI Tutor
                  </button>
                </div>
              </div>
            </section>
          </div>
        </>
      )}

      {/* C. Tab 2: AI-Era DSA Bank (5,100) */}
      {tab === 'dsa-bank' && (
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
        />
      )}

      {/* D. Tab 3: Topic Practice (3,570) */}
      {tab === 'topic' && (
        <div className="ps-container">
          {manifest && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {manifest.topics.map(t => {
                const picked = t.slug === selectedPackSlug
                return (
                  <button
                    key={t.slug}
                    type="button"
                    onClick={() => {
                      setSelectedPackSlug(t.slug)
                      setTopicFilter('All')
                    }}
                    style={{
                      height: 32,
                      padding: '0 11px',
                      borderRadius: 7,
                      border: `1px solid ${picked ? 'rgba(225,29,72,0.55)' : 'rgba(255,255,255,0.08)'}`,
                      background: picked ? 'rgba(225,29,72,0.12)' : '#0e1014',
                      color: picked ? '#f4f4f5' : '#a1a1aa',
                      fontSize: 12.5,
                      fontWeight: picked ? 600 : 500,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span>{t.name}</span>
                    <span className="ps-mono" style={{ fontSize: 11, color: '#71717a' }}>{t.total}</span>
                  </button>
                )
              })}
            </div>
          )}

          {(manifestErr || packErr) && (
            <div className="ps-nested" style={{ color: '#fcd34d', fontSize: 13 }}>{packErr || manifestErr}</div>
          )}

          <div className="ps-card" style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 180 }}>
              <Search size={14} color="#71717a" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                className="ps-input"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search topic questions…"
                style={{ width: '100%', boxSizing: 'border-box', paddingLeft: 32, paddingRight: 10 }}
              />
            </div>
            <select className="ps-select" value={diffFilter} onChange={e => setDiffFilter(e.target.value as 'All' | PracticeDifficulty)}>
              <option value="All">All Difficulty</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <select className="ps-select" value={topicFilter} onChange={e => setTopicFilter(e.target.value)}>
              {mcqTopics.map(t => (
                <option key={t} value={t}>{t === 'All' ? 'All Subtopics' : t}</option>
              ))}
            </select>
            <select className="ps-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)}>
              <option value="All">All Status</option>
              <option value="Solved">Solved</option>
              <option value="Unsolved">Unsolved</option>
              <option value="Saved">Bookmarked</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, alignItems: 'start' }}>
            <div className="ps-card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: 680 }}>
              <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#71717a' }}>
                <span>{selectedPackSlug}</span>
                <span className="ps-mono">{packLoading ? 'Loading…' : `${filteredMcq.length} matched`}</span>
              </div>
              <div style={{ overflowY: 'auto', flex: 1 }}>
                {packLoading ? (
                  <div style={{ padding: 28, textAlign: 'center', color: '#a1a1aa', fontSize: 13 }}>Loading topic pack…</div>
                ) : pagedMcq.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: '#71717a', fontSize: 13 }}>No matching questions.</div>
                ) : (
                  pagedMcq.map(item => {
                    const isSel = item.id === selectedMcq.id
                    const isSol = progress.solvedMcq.includes(item.id)
                    const isMissed = progress.missedFirstTryIds.includes(item.id)
                    const isSaved = progress.bookmarks.includes(item.id)
                    return (
                      <button key={item.id} type="button" onClick={() => setSelectedMcqId(item.id)} className={`ps-list-row${isSel ? ' is-selected' : ''}`}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: 500, color: isSol ? '#6ee7b7' : '#f4f4f5', lineHeight: 1.4 }}>{item.question}</span>
                          {isSaved && <Bookmark size={12} fill="#f59e0b" color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: '#71717a' }}>
                          <span className={`ps-diff-dot ${diffClass(item.difficulty)}`} />
                          <span>{item.difficulty}</span>
                          <span>· {item.subtopic || item.topic}</span>
                          {isMissed && !isSol && <span style={{ color: '#fcd34d' }}>· 0 XP</span>}
                          <span className="ps-mono" style={{ marginLeft: 'auto' }}>{isSol ? '✓' : isMissed ? '0 XP' : `+${item.xp}`}</span>
                        </div>
                      </button>
                    )
                  })
                )}
              </div>

              {!packLoading && totalPackPages > 1 && (
                <div style={{ padding: '10px 14px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" disabled={safePackPage <= 1} onClick={() => setPackPage(p => Math.max(1, p - 1))}>
                    Prev
                  </button>
                  <span className="ps-mono" style={{ fontSize: 12, color: '#a1a1aa' }}>{safePackPage} / {totalPackPages}</span>
                  <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" disabled={safePackPage >= totalPackPages} onClick={() => setPackPage(p => Math.min(totalPackPages, p + 1))}>
                    Next
                  </button>
                </div>
              )}
            </div>

            <div className="ps-card" style={{ padding: 22, display: 'grid', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`ps-badge ${diffClass(selectedMcq.difficulty)}`}>{selectedMcq.difficulty}</span>
                  <span className="ps-badge">{selectedMcq.subtopic || selectedMcq.topic}</span>
                  <span className="ps-mono" style={{ fontSize: 12, color: '#71717a' }}>+{selectedMcq.xp} XP</span>
                </div>
                <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" onClick={() => toggleBookmark(selectedMcq.id)}>
                  <Bookmark size={13} fill={progress.bookmarks.includes(selectedMcq.id) ? '#f59e0b' : 'none'} color={progress.bookmarks.includes(selectedMcq.id) ? '#f59e0b' : 'currentColor'} />
                  {progress.bookmarks.includes(selectedMcq.id) ? 'Saved' : 'Save'}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, lineHeight: 1.45, color: '#f4f4f5' }}>{selectedMcq.question}</h2>

              <div style={{ display: 'grid', gap: 8 }}>
                {selectedMcq.options.map((opt, idx) => {
                  const answered = mcqPicked !== undefined
                  const isCorrect = idx === selectedMcq.correctIndex
                  const isPicked = idx === mcqPicked
                  const cls = answered ? (isCorrect ? 'ps-mcq-opt is-correct' : isPicked ? 'ps-mcq-opt is-wrong' : 'ps-mcq-opt') : 'ps-mcq-opt'
                  return (
                    <button key={idx} type="button" disabled={answered} className={cls} onClick={() => answerMcq(selectedMcq, idx)}>
                      <span>{opt}</span>
                      {answered && isCorrect && <CheckCircle2 size={16} color="#10b981" />}
                      {answered && isPicked && !isCorrect && <XCircle size={16} color="#e11d48" />}
                    </button>
                  )
                })}
              </div>

              {mcqPicked !== undefined && (
                <>
                  <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: mcqPicked === selectedMcq.correctIndex ? '#6ee7b7' : '#fda4af' }}>
                      {mcqPicked === selectedMcq.correctIndex
                        ? progress.missedFirstTryIds.includes(selectedMcq.id)
                          ? 'Correct on retry · 0 XP (learning only)'
                          : mcqSolved
                          ? `Correct · +${selectedMcq.xp} XP recorded`
                          : 'Correct!'
                        : 'Incorrect — review explanation'}
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, color: '#d4d4d8', lineHeight: 1.6 }}>{selectedMcq.explanation}</p>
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

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {mcqPicked !== undefined && (
                  <button
                    type="button"
                    className="ps-btn ps-btn-secondary"
                    onClick={() =>
                      setMcqChoice(prev => {
                        const copy = { ...prev }
                        delete copy[selectedMcq.id]
                        return copy
                      })
                    }
                  >
                    <RotateCcw size={13} />
                    {progress.missedFirstTryIds.includes(selectedMcq.id) ? 'Practice Retry (0 XP)' : 'Retry'}
                  </button>
                )}
                <button type="button" className="ps-btn ps-btn-secondary" onClick={() => setDrawerOpen(true)}>
                  <Sparkles size={14} color="#e11d48" /> Ask AI Tutor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calm Slide-over AI Tutor Drawer */}
      {drawerOpen && (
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
                  {shardDoubtOverride ? shardDoubtOverride.subtopic : tab === 'scratchpad' ? selectedDsa.title : selectedMcq.topic}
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
                  Ask a question about the selected item or tap a quick prompt above. Your code scratchpad is attached automatically for debugging help.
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

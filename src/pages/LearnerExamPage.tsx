import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  Clock,
  Download,
  Flag,
  Loader2,
  Maximize2,
  Play,
  ShieldCheck,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react'
import { supabase } from '../supabase'
import { getApiBase } from '../lib/api'
import {
  DEFAULT_LEARNER_STUDIO_CONFIG,
  downloadLearnerCertificatePdf,
  type LearnerStudioConfig,
} from '../lib/learnerCredentials'

type PublishedExam = {
  id: string
  department: string
  title: string
  question_count: number
  duration_minutes: number
  pass_percentage: number
  max_violations: number
}

type ExamQuestionClient = {
  id: string
  question_type?: 'mcq' | 'theory' | 'terminal'
  question_text: string
  shuffled_options?: string[]
  terminal_prompt?: string
  sandbox_kind?: 'linux' | 'sql' | 'python' | 'js'
}

type ActiveAttempt = {
  attempt_id: string
  learner_id: string
  learner_name: string
  title: string
  department: string
  duration_minutes: number
  pass_percentage: number
  expires_at: string
  max_violations: number
  questions: ExamQuestionClient[]
}

type ReviewItem = {
  question_id: string
  question_text: string
  question_type: 'mcq' | 'theory' | 'terminal'
  your_answer: string
  is_correct: boolean
  status_label: 'CORRECT' | 'INCORRECT'
}

type ExamResult = {
  attempt_id: string
  learner_id: string
  learner_name: string
  college: string
  course: string
  current_year: string
  exam_name: string
  department: string
  score_percentage: number
  correct_count: number
  total_questions: number
  pass_percentage: number
  passed: boolean
  status: string
  submitted_at: string
  assessment_certificate_id: string | null
  verification_token: string | null
  review?: ReviewItem[]
}

type TermLine = { cmd: string; out: string; err?: boolean }

function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// 100% browser-side safe sandbox simulator — NO eval(), NO Function(), NO real OS shell!
function runSandboxCommand(kind: 'linux' | 'sql' | 'python' | 'js', raw: string): { out: string; err?: boolean } {
  const cmd = raw.trim()
  if (!cmd) return { out: '' }
  const lower = cmd.toLowerCase()

  if (kind === 'linux') {
    if (lower === 'help') return { out: 'Available simulated commands: ls, ls -la, pwd, whoami, id, uname -a, cat readme.txt, clear' }
    if (lower === 'whoami') return { out: 'salticor-learner' }
    if (lower === 'pwd') return { out: '/home/salticor-learner/exam-lab' }
    if (lower === 'id') return { out: 'uid=1001(salticor-learner) gid=1001(learners) groups=1001(learners)' }
    if (lower === 'ls') return { out: 'readme.txt  notes.md  lab_data.csv' }
    if (lower === 'ls -la' || lower === 'ls -l') {
      return {
        out: 'total 12\n-rw-r--r-- 1 salticor-learner learners  142 readme.txt\n-rw-r--r-- 1 salticor-learner learners   88 notes.md\n-rw-r--r-- 1 salticor-learner learners  256 lab_data.csv',
      }
    }
    if (lower === 'uname -a' || lower === 'uname') return { out: 'Linux salticor-sandbox 6.1.0-cyber x86_64 GNU/Linux (Simulated)' }
    if (lower === 'cat readme.txt') return { out: 'SALTICOR Exam Sandbox — Safe simulated terminal environment.' }
    return { out: `sandbox: ${cmd.split(/\s+/)[0]}: simulated output recorded for grading. Type "help" for built-in commands.` }
  }

  if (kind === 'sql') {
    if (lower === 'help') return { out: 'Try: SHOW TABLES;  or  SELECT * FROM learners;' }
    if (lower.startsWith('show tables')) return { out: '+-----------------+\n| Tables          |\n+-----------------+\n| learners        |\n| learner_exams   |\n+-----------------+' }
    if (lower.startsWith('select') && lower.includes('from') && lower.includes('learners')) {
      return {
        out: '+--------------+----------------+\n| learner_id   | track          |\n+--------------+----------------+\n| SLC-LRN-0001 | cybersecurity  |\n| SLC-LRN-0002 | ai_ml          |\n+--------------+----------------+\n2 rows in simulated set',
      }
    }
    return { out: 'SQL syntax parsed in sandbox. Answer saved for server-side grading.' }
  }

  if (kind === 'python') {
    const m = cmd.match(/^print\s*\(\s*(["'])(.*)\1\s*\)$/i)
    if (m) return { out: m[2] }
    return { out: 'Python snippet captured in safe sandbox (no arbitrary execution). Answer saved.' }
  }

  const jm = cmd.match(/^console\.log\s*\(\s*(["'])(.*)\1\s*\)\s*;?$/i)
  if (jm) return { out: jm[2] }
  return { out: 'JS snippet captured in safe sandbox (no eval execution). Answer saved.' }
}

export function LearnerExamPage() {
  const { examId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const onboardingDomain = searchParams.get('domain') ?? ''
  const onboardingSubtrack = searchParams.get('subtrack') ?? ''
  const onboardingLevel = searchParams.get('level') ?? 'beginner'
  const onboardingName = searchParams.get('name') ?? ''
  const onboardingApp = searchParams.get('app') ?? ''
  const autoStart = searchParams.get('autostart') === '1'

  const [exams, setExams] = useState<PublishedExam[]>([])
  const [selectedExamId, setSelectedExamId] = useState(examId)
  const [learnerIdInput, setLearnerIdInput] = useState('')
  const [loadingExams, setLoadingExams] = useState(true)
  const [preparingAi, setPreparingAi] = useState(false)
  const autoStartedRef = useRef(false)

  const [attempt, setAttempt] = useState<ActiveAttempt | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [answerTexts, setAnswerTexts] = useState<Record<string, string>>({})
  const [flagged, setFlagged] = useState<Record<string, boolean>>({})
  const [termLogs, setTermLogs] = useState<Record<string, TermLine[]>>({})
  const [termDrafts, setTermDrafts] = useState<Record<string, string>>({})

  const [remainingMs, setRemainingMs] = useState(0)
  const [violations, setViolations] = useState(0)
  const [warningMsg, setWarningMsg] = useState('')

  const [starting, setStarting] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false)
  const [downloadingCert, setDownloadingCert] = useState(false)
  const [result, setResult] = useState<ExamResult | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const submittedRef = useRef(false)
  const attemptRef = useRef<ActiveAttempt | null>(null)
  const answersRef = useRef<Record<string, string>>({})
  const answerTextsRef = useRef<Record<string, string>>({})
  const violationLockRef = useRef(0)
  const violationsRef = useRef(0)
  const examStartedAtRef = useRef(0)

  attemptRef.current = attempt
  answersRef.current = answers
  answerTextsRef.current = answerTexts
  violationsRef.current = violations

  useEffect(() => {
    let alive = true
    const run = async () => {
      setLoadingExams(true)
      if (!supabase) {
        setErrorMsg('Assessment service is not configured.')
        setLoadingExams(false)
        return
      }
      const { data, error } = await supabase
        .from('learner_exams')
        .select('id,department,title,question_count,duration_minutes,pass_percentage,max_violations')
        .eq('is_published', true)
        .order('department')
      if (!alive) return
      if (error) setErrorMsg('Could not load published exams.')
      else {
        const rows = (data as PublishedExam[]) ?? []
        setExams(rows)
        if (!examId && rows.length > 0) setSelectedExamId(rows[0].id)
      }
      setLoadingExams(false)
    }
    void run()
    return () => { alive = false }
  }, [examId])

  const submitExam = useCallback(async (reason: 'submitted' | 'auto_submitted_violation' | 'auto_submitted_timeout') => {
    const current = attemptRef.current
    if (!current || !supabase || submittedRef.current) return
    submittedRef.current = true
    setSubmitting(true)
    setErrorMsg('')
    try {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined)
      if (current.attempt_id.startsWith('onboarding-')) {
        const apiBase = getApiBase()
        const gradePayloadAnswers: Record<string, string> = {}
        for (const item of current.questions) {
          gradePayloadAnswers[item.id] =
            item.question_type === 'mcq'
              ? answerTextsRef.current[item.id] ?? ''
              : answersRef.current[item.id] ?? ''
        }
        let scorePct = 0
        let correctCnt = 0
        let totalCnt = current.questions.length
        let didPass = false
        let subAt = new Date().toISOString()
        let reviewItems: ReviewItem[] = []

        let pendingApplicant: Record<string, unknown> | undefined
        try {
          const rawPending = window.sessionStorage.getItem('salticor_pending_applicant')
          if (rawPending) pendingApplicant = JSON.parse(rawPending) as Record<string, unknown>
        } catch {
          pendingApplicant = undefined
        }

        if (apiBase) {
          const gRes = await fetch(`${apiBase}/api/public/grade-domain-exam`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              attempt_id: current.attempt_id,
              department: current.department,
              subtrack: onboardingSubtrack || undefined,
              level: onboardingLevel,
              answers: gradePayloadAnswers,
              question_ids: current.questions.map(item => item.id),
              violation_count: violationsRef.current,
              duration_seconds: examStartedAtRef.current > 0 ? Math.max(1, Math.round((Date.now() - examStartedAtRef.current) / 1000)) : undefined,
              applicant: pendingApplicant,
            }),
          })
          const gJson = (await gRes.json().catch(() => ({}))) as {
            ok?: boolean
            error?: string
            score_percent?: number
            correct_count?: number
            total_questions?: number
            passed?: boolean
            auto_approved?: boolean
            learner_id?: string | null
            welcome_certificate_id?: string | null
            verification_token?: string | null
            submitted_at?: string
            review?: ReviewItem[]
          }
          if (!gRes.ok || !gJson.ok) {
            submittedRef.current = false
            setErrorMsg(gJson.error ?? 'Could not grade exam submission. Please retry.')
            return
          }
          scorePct = Number(gJson.score_percent ?? 0)
          correctCnt = Number(gJson.correct_count ?? 0)
          totalCnt = Number(gJson.total_questions ?? current.questions.length)
          didPass = Boolean(gJson.passed)
          subAt = gJson.submitted_at ?? subAt
          reviewItems = Array.isArray(gJson.review) ? gJson.review : []
          try { window.sessionStorage.removeItem('salticor_pending_applicant') } catch { /* ignore */ }

          setResult({
            attempt_id: current.attempt_id,
            learner_id: gJson.learner_id || current.learner_id,
            learner_name: current.learner_name,
            college: String(pendingApplicant?.college ?? ''),
            course: current.department,
            current_year: String(pendingApplicant?.current_year ?? ''),
            exam_name: current.title,
            department: current.department,
            score_percentage: scorePct,
            correct_count: correctCnt,
            total_questions: totalCnt,
            pass_percentage: current.pass_percentage,
            passed: didPass,
            status: reason,
            submitted_at: subAt,
            assessment_certificate_id: gJson.welcome_certificate_id ?? null,
            verification_token: gJson.verification_token ?? null,
            review: reviewItems,
          })
          setAttempt(null)
          return
        }

        try { window.sessionStorage.removeItem('salticor_pending_applicant') } catch { /* ignore */ }
        setResult({
          attempt_id: current.attempt_id,
          learner_id: current.learner_id,
          learner_name: current.learner_name,
          college: '',
          course: current.department,
          current_year: '',
          exam_name: current.title,
          department: current.department,
          score_percentage: scorePct,
          correct_count: correctCnt,
          total_questions: totalCnt,
          pass_percentage: current.pass_percentage,
          passed: didPass,
          status: reason,
          submitted_at: subAt,
          assessment_certificate_id: null,
          verification_token: null,
          review: reviewItems,
        })
        setAttempt(null)
        return
      }
      const { data, error } = await supabase.rpc('submit_learner_exam', {
        p_attempt_id: current.attempt_id,
        p_answers: answersRef.current,
        p_reason: reason,
      })
      if (error) {
        submittedRef.current = false
        setErrorMsg(error.message)
        return
      }
      setResult(data as ExamResult)
      setAttempt(null)
    } finally {
      setSubmitting(false)
    }
  }, [])

  const reportViolation = useCallback(
    async (
      type: 'fullscreen_exit' | 'tab_switch' | 'window_blur' | 'copy_attempt' | 'context_menu' | 'shortcut_blocked',
      details?: string,
    ) => {
      const current = attemptRef.current
      if (!current || !supabase || submittedRef.current) return
      const now = Date.now()
      // 4s startup grace period so fullscreen transition / initial mount blur NEVER counts as a fake violation
      if (examStartedAtRef.current > 0 && now - examStartedAtRef.current < 4000) return
      if (now - violationLockRef.current < 900) return
      violationLockRef.current = now

      if (current.attempt_id.startsWith('onboarding-')) {
        const nextCount = violationsRef.current + 1
        violationsRef.current = nextCount
        setViolations(nextCount)
        setWarningMsg(`Focus-mode violation (${type.replace('_', ' ')}). Warning ${nextCount} / ${current.max_violations}.`)
        if (nextCount >= current.max_violations) {
          setWarningMsg('Maximum violations reached. Auto-submitting your exam now.')
          await submitExam('auto_submitted_violation')
        }
        return
      }

      const { data, error } = await supabase.rpc('record_exam_violation', {
        p_attempt_id: current.attempt_id,
        p_violation_type: type,
        p_details: details ?? null,
      })
      if (error || !data) return
      const res = data as { violation_count: number; max_violations?: number; max_reached: boolean }
      const maxV = res.max_violations ?? current.max_violations
      setViolations(res.violation_count)
      setWarningMsg(`Focus-mode violation (${type.replace('_', ' ')}). Warning ${res.violation_count} / ${maxV}.`)
      if (res.max_reached) {
        setWarningMsg('Maximum violations reached. Auto-submitting your exam now.')
        await submitExam('auto_submitted_violation')
      }
    },
    [submitExam],
  )

  useEffect(() => {
    if (!attempt) return
    const targetMs = new Date(attempt.expires_at).getTime()
    if (!Number.isFinite(targetMs) || targetMs <= 0) return
    const tick = () => {
      const now = Date.now()
      const diff = targetMs - now
      setRemainingMs(Math.max(0, diff))
      // Only auto-submit on genuine timeout after startup grace period
      if (diff <= 0 && examStartedAtRef.current > 0 && now - examStartedAtRef.current > 4000) {
        void submitExam('auto_submitted_timeout')
      }
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [attempt, submitExam])

  useEffect(() => {
    if (!attempt) return
    const onVisibility = () => { if (document.hidden) void reportViolation('tab_switch', 'Document hidden') }
    const onBlur = () => { void reportViolation('window_blur', 'Browser window lost focus') }
    const onFullscreen = () => { if (!document.fullscreenElement) void reportViolation('fullscreen_exit', 'Exited fullscreen') }
    const onCopy = (e: ClipboardEvent) => { e.preventDefault(); void reportViolation('copy_attempt', e.type) }
    const onContext = (e: MouseEvent) => { e.preventDefault(); void reportViolation('context_menu', 'Right-click blocked') }
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      if (key === 'f12' || (mod && ['c', 'v', 'x', 'u', 's', 'p'].includes(key))) {
        e.preventDefault()
        void reportViolation('shortcut_blocked', `${mod ? 'Ctrl/Cmd+' : ''}${e.key}`)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    document.addEventListener('fullscreenchange', onFullscreen)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCopy)
    document.addEventListener('paste', onCopy)
    document.addEventListener('contextmenu', onContext)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('fullscreenchange', onFullscreen)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('cut', onCopy)
      document.removeEventListener('paste', onCopy)
      document.removeEventListener('contextmenu', onContext)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [attempt, reportViolation])

  const startOnboardingExam = useCallback(async (domain: string, applicantName: string, appId: string) => {
    const apiBase = getApiBase()
    if (!apiBase) {
      setErrorMsg('API endpoint (VITE_API_URL) is not configured for AI exam preparation.')
      return
    }
    setPreparingAi(true)
    setErrorMsg('')
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), 15000)
    try {
      try { await document.documentElement.requestFullscreen() } catch { /* warning handled naturally */ }
      const res = await fetch(`${apiBase}/api/public/prepare-domain-exam`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          application_id: appId || undefined,
          domain,
          subtrack: onboardingSubtrack || undefined,
          level: onboardingLevel,
          applicant_name: applicantName || undefined,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as ActiveAttempt & {
        ok?: boolean
        error?: string
      }
      if (!res.ok || !data.ok) {
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined)
        setErrorMsg(data.error ?? 'Could not prepare your assessment. Please retry.')
        return
      }
      submittedRef.current = false
      examStartedAtRef.current = Date.now()
      violationsRef.current = 0
      setShowConfirmSubmit(false)
      setAnswers({})
      setAnswerTexts({})
      setFlagged({})
      setTermLogs({})
      setTermDrafts({})
      setCurrentIndex(0)
      setViolations(0)
      setAttempt(data)
    } catch (err) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined)
      const isAbort = err instanceof DOMException && err.name === 'AbortError'
      setErrorMsg(isAbort ? 'Request timed out after 15 seconds. Please check your connection and retry.' : err instanceof Error ? err.message : 'Network error preparing exam.')
    } finally {
      window.clearTimeout(timer)
      setPreparingAi(false)
    }
  }, [])

  useEffect(() => {
    if (autoStart && onboardingDomain && !autoStartedRef.current) {
      autoStartedRef.current = true
      void startOnboardingExam(onboardingDomain, onboardingName, onboardingApp)
    }
  }, [autoStart, onboardingDomain, onboardingSubtrack, onboardingLevel, onboardingName, onboardingApp, startOnboardingExam])

  const startExam = async () => {
    setErrorMsg('')
    setWarningMsg('')
    setResult(null)
    if (!supabase) { setErrorMsg('Assessment service is not configured.'); return }
    const cleanId = learnerIdInput.trim().toUpperCase()
    if (!cleanId) { setErrorMsg('Enter your registered Learner ID (e.g. SLC-LRN-0001).'); return }
    if (!selectedExamId) { setErrorMsg('Select a published exam.'); return }

    setStarting(true)
    try {
      try { await document.documentElement.requestFullscreen() } catch { /* warning handled naturally */ }
      const { data, error } = await supabase.rpc('start_learner_exam', {
        p_learner_id: cleanId,
        p_exam_id: selectedExamId,
      })
      if (error) {
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined)
        setErrorMsg(error.message)
        return
      }
      submittedRef.current = false
      examStartedAtRef.current = Date.now()
      violationsRef.current = 0
      setShowConfirmSubmit(false)
      setAnswers({})
      setAnswerTexts({})
      setFlagged({})
      setTermLogs({})
      setTermDrafts({})
      setCurrentIndex(0)
      setViolations(0)
      setAttempt(data as ActiveAttempt)
    } finally {
      setStarting(false)
    }
  }

  const handleRunTerminal = (q: ExamQuestionClient) => {
    const raw = termDrafts[q.id] ?? ''
    if (!raw.trim()) return
    if (raw.trim().toLowerCase() === 'clear') {
      setTermLogs(prev => ({ ...prev, [q.id]: [] }))
      setTermDrafts(prev => ({ ...prev, [q.id]: '' }))
      return
    }
    const res = runSandboxCommand(q.sandbox_kind ?? 'linux', raw)
    setTermLogs(prev => ({ ...prev, [q.id]: [...(prev[q.id] ?? []), { cmd: raw, out: res.out, err: res.err }] }))
    setAnswers(prev => ({ ...prev, [q.id]: raw.trim() }))
    setTermDrafts(prev => ({ ...prev, [q.id]: '' }))
  }

  const handleDownloadCertificate = async () => {
    if (!result || !result.passed || !result.assessment_certificate_id || !result.verification_token) return
    setDownloadingCert(true)
    setErrorMsg('')
    try {
      let studio: LearnerStudioConfig = {
        ...DEFAULT_LEARNER_STUDIO_CONFIG,
        certHeading: 'CERTIFICATE OF ASSESSMENT',
        certSubtitle: result.exam_name.toUpperCase(),
      }
      if (supabase) {
        const { data: tplRows } = await supabase
          .from('id_card_templates')
          .select('config')
          .order('is_default', { ascending: false })
          .order('updated_at', { ascending: false })
          .limit(1)
        const cfg = (tplRows?.[0] as { config?: Record<string, unknown> } | undefined)?.config
        const savedStudio = cfg?.learner_studio as Partial<LearnerStudioConfig> | undefined
        if (savedStudio) {
          studio = { ...studio, ...savedStudio, certHeading: 'CERTIFICATE OF ASSESSMENT', certSubtitle: result.exam_name.toUpperCase() }
          if (savedStudio.signaturePath) {
            const pub = supabase.storage.from('member-avatars').getPublicUrl(savedStudio.signaturePath).data.publicUrl
            studio.signatureUrl = `${pub}${pub.includes('?') ? '&' : '?'}v=${Date.now()}`
          }
        }
      }
      await downloadLearnerCertificatePdf(
        {
          learner_id: result.learner_id,
          full_name: result.learner_name,
          college: result.college,
          course: result.course,
          current_year: result.current_year,
          welcome_certificate_id: result.assessment_certificate_id,
          issued_at: result.submitted_at,
          status: 'active',
          verification_token: result.verification_token,
        },
        studio,
      )
    } catch (err) {
      setErrorMsg(`Certificate download failed: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setDownloadingCert(false)
    }
  }

  // Full-viewport proctored exam console (100vw × 100dvh)
  if (attempt) {
    const q = attempt.questions[currentIndex]
    const qt = q.question_type ?? 'mcq'
    const answeredCount = attempt.questions.filter(item => (answers[item.id] ?? '').trim() !== '').length
    const theoryVal = answers[q.id] ?? ''
    const wordCount = theoryVal.trim() ? theoryVal.trim().split(/\s+/).length : 0

    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 999,
          width: '100vw',
          height: '100dvh',
          background: '#08090c',
          color: '#eef3fa',
          display: 'grid',
          gridTemplateRows: 'auto 1fr auto',
          userSelect: 'none',
          overflow: 'hidden',
        }}
      >
        {/* Locked Top Bar */}
        <header
          style={{
            background: '#0f1117',
            borderBottom: '1px solid rgba(255,46,68,0.45)',
            padding: '12px 20px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <strong style={{ color: '#fff', fontSize: 15 }}>{attempt.title}</strong>
            <div style={{ fontSize: 11.5, color: '#94a8c4', fontFamily: 'monospace' }}>
              {attempt.department.toUpperCase()}
              {onboardingSubtrack ? ` / ${onboardingSubtrack}` : ''}
              {onboardingLevel ? ` / ${onboardingLevel.toUpperCase()}` : ''}
              {` · ${attempt.learner_id} · IN PROGRESS`}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', fontFamily: 'monospace', fontSize: 13 }}>
            <span>PROGRESS: <strong>{answeredCount}/{attempt.questions.length}</strong></span>
            <span style={{ color: violations > 0 ? '#ff5d73' : '#c8d6e8' }}>
              <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {violations} / {attempt.max_violations}
            </span>
            <span style={{ color: remainingMs < 120000 ? '#ff2e44' : '#ffffff', fontWeight: 800 }}>
              <Clock size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {formatRemaining(remainingMs)}
            </span>
            <button
              type="button"
              className="text-button"
              style={{ color: '#ff5d73', fontSize: 12 }}
              onClick={() => setShowConfirmSubmit(true)}
            >
              Review / Submit
            </button>
          </div>
        </header>

        {/* Main Workspace: Question Palette + Question Panel */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 240px) 1fr', overflow: 'hidden' }}>
          <aside style={{ background: '#0b0d13', borderRight: '1px solid rgba(200,214,232,0.14)', padding: 16, overflowY: 'auto' }}>
            <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#8fa6c4', marginBottom: 10 }}>
              QUESTION PALETTE
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {attempt.questions.map((item, idx) => {
                const isCur = idx === currentIndex
                const isAns = (answers[item.id] ?? '').trim() !== ''
                const isFlag = !!flagged[item.id]
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    style={{
                      padding: '8px 0',
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      fontSize: 12.5,
                      cursor: 'pointer',
                      border: `1.5px solid ${isCur ? '#ff2e44' : isFlag ? '#f5b700' : isAns ? '#eef3fa' : 'rgba(200,214,232,0.22)'}`,
                      background: isCur ? 'rgba(255,46,68,0.22)' : isAns ? 'rgba(255,255,255,0.08)' : '#08090c',
                      color: isCur ? '#fff' : isAns ? '#eef3fa' : '#8fa6c4',
                    }}
                  >
                    {idx + 1}
                  </button>
                )
              })}
            </div>
            <div style={{ marginTop: 18, display: 'grid', gap: 6, fontSize: 11.5, color: '#94a8c4', fontFamily: 'monospace' }}>
              <div>■ Red border = Current</div>
              <div>■ White = Answered</div>
              <div>■ Amber = Flagged</div>
              <div>■ Dim = Unanswered</div>
            </div>
          </aside>

          <main style={{ padding: 24, overflowY: 'auto', display: 'grid', alignContent: 'start', gap: 16 }}>
            {warningMsg && (
              <div className="form-error" role="alert">
                <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {warningMsg}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#ff5d73', fontWeight: 700 }}>
                QUESTION {currentIndex + 1} OF {attempt.questions.length} · {qt.toUpperCase()}
              </span>
              <button
                type="button"
                className="text-button"
                style={{ color: flagged[q.id] ? '#f5b700' : '#94a8c4' }}
                onClick={() => setFlagged(prev => ({ ...prev, [q.id]: !prev[q.id] }))}
              >
                <Flag size={13} /> {flagged[q.id] ? 'Flagged for Review' : 'Flag for Review'}
              </button>
            </div>

            <h2 style={{ margin: 0, fontSize: 20, color: '#fff', lineHeight: 1.4 }}>{q.question_text}</h2>

            {/* MCQ */}
            {qt === 'mcq' && (
              <div style={{ display: 'grid', gap: 10 }}>
                {(q.shuffled_options ?? []).map((opt, optIdx) => {
                  const chosen = answers[q.id] === String(optIdx)
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => {
                        setAnswers(prev => ({ ...prev, [q.id]: String(optIdx) }))
                        setAnswerTexts(prev => ({ ...prev, [q.id]: opt }))
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '12px 16px',
                        background: chosen ? 'rgba(255,46,68,0.18)' : '#0f1117',
                        border: `1.5px solid ${chosen ? '#ff2e44' : 'rgba(200,214,232,0.2)'}`,
                        color: chosen ? '#ffffff' : '#d5e0ef',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        fontSize: 14.5,
                      }}
                    >
                      <span style={{ fontFamily: 'monospace', fontWeight: 800, color: chosen ? '#ff5d73' : '#8fa6c4' }}>
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      <span>{opt}</span>
                      {chosen && <Check size={15} style={{ marginLeft: 'auto', color: '#ff5d73' }} />}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Theory Answer Box */}
            {qt === 'theory' && (
              <div style={{ display: 'grid', gap: 8 }}>
                <textarea
                  rows={7}
                  value={theoryVal}
                  onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Write your clear conceptual explanation here…"
                  style={{
                    width: '100%',
                    padding: 14,
                    background: '#0f1117',
                    border: '1px solid rgba(200,214,232,0.25)',
                    color: '#fff',
                    fontSize: 14.5,
                    userSelect: 'text',
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
                  <span>Words: {wordCount} · Characters: {theoryVal.length}</span>
                  <span>{theoryVal.trim() ? 'SAVED TO ATTEMPT' : 'NOT YET ANSWERED'}</span>
                </div>
              </div>
            )}

            {/* Sandboxed Terminal Workspace */}
            {qt === 'terminal' && (
              <div style={{ background: '#050608', border: '1px solid rgba(255,46,68,0.45)', padding: 14, display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
                  <span>
                    <Terminal size={13} style={{ verticalAlign: 'middle', marginRight: 6, color: '#ff2e44' }} />
                    SANDBOXED {(q.sandbox_kind ?? 'linux').toUpperCase()} TERMINAL (SIMULATED)
                  </span>
                  <button type="button" className="text-button" onClick={() => setTermLogs(prev => ({ ...prev, [q.id]: [] }))}>
                    <Trash2 size={12} /> Clear
                  </button>
                </div>

                <div style={{ minHeight: 170, maxHeight: 260, overflowY: 'auto', fontFamily: 'monospace', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  <div style={{ color: '#6f84a0' }}>Type &quot;help&quot; for available simulated commands. Running a command saves it as your answer.</div>
                  {(termLogs[q.id] ?? []).map((entry, i) => (
                    <div key={i} style={{ marginTop: 8 }}>
                      <div style={{ color: '#ff5d73' }}>{q.terminal_prompt ?? 'salticor@exam:~$'} <span style={{ color: '#fff' }}>{entry.cmd}</span></div>
                      <div style={{ color: entry.err ? '#ff5d73' : '#cfe0f5', marginTop: 2 }}>{entry.out}</div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontFamily: 'monospace', color: '#ff5d73', fontSize: 13 }}>{q.terminal_prompt ?? 'salticor@exam:~$'}</span>
                  <input
                    value={termDrafts[q.id] ?? ''}
                    onChange={e => setTermDrafts(prev => ({ ...prev, [q.id]: e.target.value }))}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleRunTerminal(q) } }}
                    placeholder="Enter command or snippet…"
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      background: '#0f1117',
                      border: '1px solid rgba(200,214,232,0.25)',
                      color: '#fff',
                      fontFamily: 'monospace',
                      fontSize: 13,
                      userSelect: 'text',
                    }}
                  />
                  <button type="button" className="button button-small button-red" onClick={() => handleRunTerminal(q)}>
                    <Play size={13} /> Run
                  </button>
                </div>

                {answers[q.id] && (
                  <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#e6eef9' }}>
                    Saved Solution: <code>{answers[q.id]}</code>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>

        {/* Locked Bottom Bar: Previous | Flag for Review | Save & Next (Q1..N-1) | Submit Exam (last question only) */}
        <footer
          style={{
            background: '#0f1117',
            borderTop: '1px solid rgba(200,214,232,0.16)',
            padding: '12px 20px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              disabled={currentIndex === 0}
              className="button button-small button-outline"
              onClick={() => setCurrentIndex(i => Math.max(0, i - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className="button button-small button-outline"
              style={{ color: flagged[q.id] ? '#f5b700' : undefined, borderColor: flagged[q.id] ? '#f5b700' : undefined }}
              onClick={() => setFlagged(prev => ({ ...prev, [q.id]: !prev[q.id] }))}
            >
              <Flag size={13} /> {flagged[q.id] ? 'Flagged' : 'Flag for Review'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {currentIndex < attempt.questions.length - 1 ? (
              <button
                type="button"
                className="button button-small button-blue"
                onClick={() => setCurrentIndex(i => Math.min(attempt.questions.length - 1, i + 1))}
              >
                Save &amp; Next
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                className="button button-small button-red"
                onClick={() => setShowConfirmSubmit(true)}
              >
                {submitting ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                {submitting ? 'Submitting…' : 'Submit Exam'}
              </button>
            )}
          </div>
        </footer>

        {/* Dark Cyber Command Submit Confirmation Modal */}
        {showConfirmSubmit && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1100,
              background: 'rgba(4,6,10,0.86)',
              display: 'grid',
              placeItems: 'center',
              padding: 16,
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 440,
                background: '#0f1117',
                border: '1.5px solid #ff2e44',
                padding: 24,
                display: 'grid',
                gap: 14,
              }}
            >
              <strong style={{ fontSize: 18, color: '#fff', fontFamily: 'monospace' }}>
                CONFIRM EXAM SUBMISSION
              </strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontFamily: 'monospace', fontSize: 13 }}>
                <div style={{ padding: 10, background: '#08090c', border: '1px solid rgba(200,214,232,0.16)' }}>
                  Total Questions: <strong>{attempt.questions.length}</strong>
                </div>
                <div style={{ padding: 10, background: '#08090c', border: '1px solid rgba(200,214,232,0.16)' }}>
                  Answered: <strong>{answeredCount}</strong>
                </div>
                <div style={{ padding: 10, background: '#08090c', border: '1px solid rgba(200,214,232,0.16)' }}>
                  Unanswered: <strong style={{ color: attempt.questions.length - answeredCount > 0 ? '#ff5d73' : '#fff' }}>{attempt.questions.length - answeredCount}</strong>
                </div>
                <div style={{ padding: 10, background: '#08090c', border: '1px solid rgba(200,214,232,0.16)' }}>
                  Flagged: <strong style={{ color: '#f5b700' }}>{Object.values(flagged).filter(Boolean).length}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="button button-small button-outline" onClick={() => setShowConfirmSubmit(false)}>
                  Go Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  className="button button-small button-red"
                  onClick={() => {
                    setShowConfirmSubmit(false)
                    void submitExam('submitted')
                  }}
                >
                  Confirm Submit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="content-page wrap" style={{ maxWidth: 820 }}>
      <div className="page-title">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          SALTICOR · FOCUS-MODE ASSESSMENT
        </div>
        <h1>
          Learner <span>Assessment.</span>
        </h1>
      </div>

      {errorMsg && <div className="form-error" role="alert" style={{ marginBottom: 16 }}>{errorMsg}</div>}

      {result ? (
        <div
          style={{
            background: 'linear-gradient(160deg, #08090c 0%, #0f1117 65%, #08090c 100%)',
            border: `1.5px solid ${result.passed ? 'rgba(232,241,252,0.5)' : 'rgba(255,46,68,0.6)'}`,
            padding: 28,
            display: 'grid',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {result.passed ? <ShieldCheck size={34} color="#eef3fa" /> : <XCircle size={34} color="#ff2e44" />}
              <div>
                <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>{result.exam_name}</div>
                <strong style={{ fontSize: 22, color: result.passed ? '#ffffff' : '#ff5d73' }}>
                  {result.passed ? 'PASSED — VERIFIED BADGE EARNED' : 'NOT PASSED'}
                </strong>
              </div>
            </div>
            <span
              style={{
                padding: '6px 14px',
                fontFamily: 'monospace',
                fontWeight: 800,
                fontSize: 14,
                border: `1.5px solid ${result.passed ? '#eef3fa' : '#ff2e44'}`,
                color: result.passed ? '#ffffff' : '#ff5d73',
              }}
            >
              {result.score_percentage}% ({result.correct_count}/{result.total_questions})
            </span>
          </div>

          <div style={{ fontSize: 13.5, color: '#c8d6e8', display: 'grid', gap: 6 }}>
            <div><strong>Learner:</strong> {result.learner_name} ({result.learner_id})</div>
            <div><strong>Submission State:</strong> {result.status.replace(/_/g, ' ').toUpperCase()}</div>
            <div><strong>Pass Threshold:</strong> {result.pass_percentage}%</div>
            {result.assessment_certificate_id && (
              <div><strong>Assessment Certificate ID:</strong> <code>{result.assessment_certificate_id}</code></div>
            )}
          </div>

          {result.passed && result.assessment_certificate_id && result.verification_token && (
            <div style={{ display: 'grid', gap: 12, paddingTop: 12, borderTop: '1px solid rgba(200,214,232,0.16)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" disabled={downloadingCert} className="button button-small button-red" onClick={() => void handleDownloadCertificate()}>
                  {downloadingCert ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
                  Download Verified Certificate PDF
                </button>
                <a
                  className="button button-small button-outline"
                  href={`/verify-learner/${encodeURIComponent(result.verification_token)}?view=certificate`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Award size={14} /> Open Verification Window
                </a>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: '#9db1cc' }}>
                Download your certificate now while this verification token is displayed. Automated email delivery will
                activate once the custom-domain email provider is configured.
              </p>
            </div>
          )}

          <div style={{ fontSize: 12, color: '#8fa6c4' }}>
            Organizer-issued credential by SALTICOR. Not a government-registered or accredited academic qualification.
          </div>

          {/* Post-Submit Question Review Breakdown */}
          {Array.isArray(result.review) && result.review.length > 0 && (
            <div style={{ display: 'grid', gap: 10, paddingTop: 14, borderTop: '1px solid rgba(200,214,232,0.16)' }}>
              <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#94a8c4', fontWeight: 700 }}>
                QUESTION REVIEW ({result.correct_count}/{result.total_questions} CORRECT)
              </div>
              {result.review.map((item, idx) => (
                <div
                  key={item.question_id}
                  style={{
                    padding: 12,
                    background: '#060a13',
                    border: `1px solid ${item.is_correct ? 'rgba(16,232,122,0.45)' : 'rgba(255,46,68,0.45)'}`,
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{ fontSize: 13.5, color: '#eef3fa', fontWeight: 600 }}>
                      Q{idx + 1}. {item.question_text}
                    </span>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '2px 8px',
                        flexShrink: 0,
                        border: `1px solid ${item.is_correct ? '#10e87a' : '#ff2e44'}`,
                        color: item.is_correct ? '#10e87a' : '#ff5d73',
                      }}
                    >
                      {item.status_label}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#9db1cc' }}>
                    Your answer: <strong style={{ color: '#e6eef9' }}>{item.your_answer}</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="eco-card" style={{ display: 'grid', gap: 16 }}>
          <span className="panel-label" style={{ margin: 0 }}>
            <Maximize2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            SENSITIVE FOCUS-MODE RULES
          </span>
          <ul style={{ margin: 0, paddingLeft: 18, color: '#c8d6e8', fontSize: 13.5, display: 'grid', gap: 6 }}>
            <li>Includes a beginner-friendly mix of MCQ, Theory, and Sandboxed Terminal tasks.</li>
            <li>Fullscreen mode is required when the assessment begins.</li>
            <li>Copy, cut, paste, text selection, right-click, and DevTools/print shortcuts are blocked.</li>
            <li>Tab switching, leaving fullscreen, or losing window focus logs a violation.</li>
            <li>Scoring and 70%+ Verified Badge / Certificate issuance run strictly server-side.</li>
          </ul>

          {preparingAi ? (
            <div style={{ padding: 24, textAlign: 'center', display: 'grid', gap: 10, justifyItems: 'center' }}>
              <Loader2 size={28} className="spin" color="#ff2e44" />
              <strong style={{ color: '#fff' }}>Preparing your personalized domain assessment…</strong>
              <span style={{ fontSize: 12.5, color: '#94a8c4' }}>
                Generating basic mixed questions for {onboardingDomain.toUpperCase()}
              </span>
            </div>
          ) : loadingExams ? (
            <div className="loading-state">Loading published assessments…</div>
          ) : (
            <div className="form-grid">
              <label className="form-field">
                <span>Registered Learner ID</span>
                <input value={learnerIdInput} onChange={e => setLearnerIdInput(e.target.value)} placeholder="SLC-LRN-0001" />
              </label>
              <label className="form-field">
                <span>Select Published Exam</span>
                <select value={selectedExamId} onChange={e => setSelectedExamId(e.target.value)}>
                  {exams.length === 0 ? (
                    <option value="">No published exams available yet</option>
                  ) : (
                    exams.map(ex => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title} ({ex.question_count} Q · {ex.duration_minutes} min · Pass {ex.pass_percentage}%)
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>
          )}

          <div>
            <button type="button" disabled={starting || exams.length === 0} className="button button-red" onClick={() => void startExam()}>
              {starting ? <Loader2 size={15} className="spin" /> : <Maximize2 size={15} />}
              {starting ? 'Starting Secure Session…' : 'Enter Fullscreen & Start Exam'}
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <Link to="/" className="text-button">
          <ArrowLeft size={14} /> Return to SALTICOR Homepage
        </Link>
      </div>
    </div>
  )
}

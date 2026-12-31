import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Camera,
  CameraOff,
  FileText,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { HrAvatar3D, type AvatarMode } from './HrAvatar3D'
import { getApiBase } from '../../lib/api'

type ChatTurn = { role: 'user' | 'assistant'; content: string }

interface SpeechRecResultEvent {
  resultIndex: number
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
}

interface SpeechRecInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((e: SpeechRecResultEvent) => void) | null
  onerror: ((e: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function getSpeechRecognitionCtor(): (new () => SpeechRecInstance) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecInstance
    webkitSpeechRecognition?: new () => SpeechRecInstance
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const REPEAT_PHRASE_RE = /^(?:please\s+)?(?:repeat(?:\s+(?:that|the\s+question|it|again))?|say\s+that\s+again|pardon(?:\s+me)?|come\s+again|didn'?t\s+hear(?:\s+(?:that|you))?|did\s+not\s+hear(?:\s+(?:that|you))?|could\s+not\s+hear|samajh\s+nahi\s+aaya|dobara\s+bolo|once\s+more|again\s+please)[?.!\s]*$/i

function isRepeatIntent(raw: string): boolean {
  const clean = raw.trim().replace(/\s+/g, ' ')
  if (!clean) return false
  const words = clean.split(' ').filter(Boolean)
  if (words.length >= 12) return false
  return REPEAT_PHRASE_RE.test(clean)
}

function isLikelyEcho(candidate: string, assistantText: string): boolean {
  const cWords = candidate.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean)
  if (cWords.length < 2) return true
  if (!assistantText.trim()) return false
  const aSet = new Set(assistantText.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean))
  if (!aSet.size) return false
  let overlap = 0
  for (const w of cWords) {
    if (aSet.has(w)) overlap++
  }
  return overlap / cWords.length > 0.6
}

function isLegacyRoboticVoice(v: SpeechSynthesisVoice): boolean {
  return /\b(microsoft zira|microsoft david|microsoft mark|desktop)\b/i.test(v.name)
}

function scoreVoice(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase()
  const lang = v.lang.toLowerCase()
  let score = 0
  if (isLegacyRoboticVoice(v)) score -= 80
  if (name.includes('online (natural)') || name.includes('neural') || name.includes('natural')) score += 90
  if (lang.startsWith('en-in')) score += 45
  else if (lang.startsWith('en')) score += 20
  if (name.includes('neerja') || name.includes('swara')) score += 55
  if (name.includes('aria') || name.includes('jenny')) score += 42
  if (name.includes('google') && (name.includes('हिन्दी') || name.includes('hindi') || name.includes('uk english female') || name.includes('us english'))) score += 58
  else if (name.includes('google')) score += 38
  if (name.includes('samantha') || name.includes('heera') || name.includes('priya') || name.includes('aditi') || name.includes('female')) score += 24
  return score
}

function cleanSpeechText(raw: string): string {
  return raw.replace(/[*_`#>•]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function initialsOf(name: string): string {
  return (name || 'SL')
    .split(/\s+/)
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60).toString().padStart(2, '0')
  const s = (secs % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

async function extractPdfTextOnDevice(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default

  const data = await file.arrayBuffer()
  const doc = await pdfjs.getDocument({ data }).promise
  const pages: string[] = []
  for (let p = 1; p <= Math.min(doc.numPages, 12); p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    const line = content.items
      .map(item => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (line) pages.push(line)
  }
  return pages.join('\n\n').trim()
}

export function InterviewRoom({
  learnerId,
  learnerName,
}: {
  learnerId: string
  learnerName: string
}) {
  const cvKey = `salticor_cv_v1_${learnerId}`
  const photoKey = `salticor_resume_v1_${learnerId}`

  const [step, setStep] = useState<'setup' | 'call' | 'scorecard'>('setup')
  const [cvText, setCvText] = useState('')
  const [cvFileName, setCvFileName] = useState('')
  const [cvNote, setCvNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [extractingPdf, setExtractingPdf] = useState(false)
  const [role, setRole] = useState('Full-Stack Developer')
  const [difficulty, setDifficulty] = useState('Fresher')
  const [interviewLang, setInterviewLang] = useState<'en' | 'hinglish'>('en')
  const [learnerPhoto, setLearnerPhoto] = useState('')

  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [answerInput, setAnswerInput] = useState('')
  const [interimText, setInterimText] = useState('')
  const [busy, setBusy] = useState(false)
  const [speakerMuted, setSpeakerMuted] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [micBlocked, setMicBlocked] = useState(false)
  const [micErrReason, setMicErrReason] = useState('')
  const [showMicHelp, setShowMicHelp] = useState(false)
  const [isReviewingCv, setIsReviewingCv] = useState(false)
  const [lastAiText, setLastAiText] = useState('')
  const [scorecard, setScorecard] = useState('')
  const [fallbackStatus, setFallbackStatus] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [autoSend, setAutoSend] = useState(true)
  const [autoSendCountdown, setAutoSendCountdown] = useState<number | null>(null)
  const [callSeconds, setCallSeconds] = useState(0)
  const [micLevels, setMicLevels] = useState<number[]>([3, 3, 3, 3, 3])

  // Voices
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('')
  const userPickedVoiceRef = useRef(false)

  // Camera
  const [camOn, setCamOn] = useState(false)
  const [camError, setCamError] = useState('')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const camStreamRef = useRef<MediaStream | null>(null)

  // Mic & Analyser
  const recRef = useRef<SpeechRecInstance | null>(null)
  const audioStreamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)
  const wantMicRef = useRef(false)
  const userMicIntentRef = useRef(false)
  const autoSendTimerRef = useRef<number | null>(null)
  const countdownTimerRef = useRef<number | null>(null)
  const echoResumeTimerRef = useRef<number | null>(null)
  const lastSpokenMessageIdRef = useRef<string>('')
  const lastAiTextRef = useRef('')
  const answerDraftRef = useRef('')
  const interimDraftRef = useRef('')
  const speechSeqRef = useRef(0)
  const reviewTimerRef = useRef<number | null>(null)
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const micSupported = typeof window !== 'undefined' && Boolean(getSpeechRecognitionCtor())

  useEffect(() => {
    try {
      const savedCv = localStorage.getItem(cvKey)
      if (savedCv) {
        const parsed = JSON.parse(savedCv) as { text?: string; name?: string }
        if (parsed.text) setCvText(parsed.text)
        if (parsed.name) setCvFileName(parsed.name)
      }
      const savedResume = localStorage.getItem(photoKey)
      if (savedResume) {
        const parsed = JSON.parse(savedResume) as { photo?: string }
        if (parsed.photo) setLearnerPhoto(parsed.photo)
      }
    } catch {
      // Ignore corrupt storage
    }
  }, [cvKey, photoKey])

  useEffect(() => {
    if (!learnerId) return
    try {
      localStorage.setItem(cvKey, JSON.stringify({ text: cvText.slice(0, 6000), name: cvFileName }))
    } catch {
      // Ignore quota
    }
  }, [cvKey, learnerId, cvText, cvFileName])

  // Call timer
  useEffect(() => {
    if (step !== 'call') return
    setCallSeconds(0)
    const id = window.setInterval(() => setCallSeconds(s => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [step])

  // Load & sort natural voices (wait for onvoiceschanged and avoid locking Zira prematurely)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const load = () => {
      const all = window.speechSynthesis.getVoices()
      if (!all.length) return
      const en = all
        .filter(v => /^en/i.test(v.lang) || /india|hindi/i.test(v.name))
        .sort((a, b) => scoreVoice(b) - scoreVoice(a))
      const list = en.length ? en : all
      setVoices(list)
      if (!userPickedVoiceRef.current && list[0]) {
        setSelectedVoiceUri(prev => {
          if (!prev) return list[0].voiceURI
          const prevObj = list.find(v => v.voiceURI === prev)
          if (!prevObj || (isLegacyRoboticVoice(prevObj) && !isLegacyRoboticVoice(list[0]))) {
            return list[0].voiceURI
          }
          return prev
        })
      }
    }
    load()
    window.speechSynthesis.onvoiceschanged = load
    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns, busy, drawerOpen])

  const stopCamera = () => {
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach(t => t.stop())
      camStreamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
    setCamOn(false)
  }

  const startCamera = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera unavailable')
      setCamOn(false)
      return
    }
    setCamError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      camStreamRef.current = stream
      setCamOn(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play().catch(() => {})
        }
      })
    } catch {
      setCamError('Camera off')
      setCamOn(false)
    }
  }

  const stopMicAnalyser = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach(t => t.stop())
      audioStreamRef.current = null
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    setMicLevels([3, 3, 3, 3, 3])
  }

  const startMicAnalyser = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      audioCtxRef.current = ctx
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 64
      source.connect(analyser)
      const buf = new Uint8Array(analyser.frequencyBinCount)

      const tick = () => {
        analyser.getByteFrequencyData(buf)
        const bars = [0, 2, 4, 6, 8].map(i => {
          const val = buf[i] ?? 0
          return Math.max(3, Math.min(14, Math.round((val / 255) * 14) + 2))
        })
        setMicLevels(bars)
        rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    } catch {
      // Ignore analyser failures on older browsers
    }
  }

  const clearAutoSendTimer = () => {
    if (autoSendTimerRef.current) {
      window.clearTimeout(autoSendTimerRef.current)
      autoSendTimerRef.current = null
    }
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    setAutoSendCountdown(null)
  }

  const pauseRecOnly = () => {
    if (echoResumeTimerRef.current) {
      window.clearTimeout(echoResumeTimerRef.current)
      echoResumeTimerRef.current = null
    }
    wantMicRef.current = false
    setIsListening(false)
    setInterimText('')
    interimDraftRef.current = ''
    try {
      recRef.current?.stop()
    } catch {
      // ignore
    }
  }

  const stopMic = (clearIntent = true) => {
    clearAutoSendTimer()
    if (clearIntent) userMicIntentRef.current = false
    pauseRecOnly()
    if (clearIntent) stopMicAnalyser()
  }

  useEffect(() => {
    answerDraftRef.current = answerInput
  }, [answerInput])

  useEffect(() => {
    lastAiTextRef.current = lastAiText
  }, [lastAiText])

  useEffect(() => {
    return () => {
      wantMicRef.current = false
      userMicIntentRef.current = false
      clearAutoSendTimer()
      if (echoResumeTimerRef.current) window.clearTimeout(echoResumeTimerRef.current)
      stopCamera()
      stopMicAnalyser()
      try {
        speechSeqRef.current += 1
        window.speechSynthesis?.cancel()
        recRef.current?.stop()
      } catch {
        // ignore
      }
      if (reviewTimerRef.current) window.clearTimeout(reviewTimerRef.current)
    }
  }, [])

  const triggerBriefCvLook = () => {
    if (reviewTimerRef.current) window.clearTimeout(reviewTimerRef.current)
    setIsReviewingCv(true)
    reviewTimerRef.current = window.setTimeout(() => setIsReviewingCv(false), 2400)
  }

  const speakText = (raw: string, messageId?: string, forceRepeat = false) => {
    if (speakerMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const clean = cleanSpeechText(raw)
    if (!clean) return
    if (!forceRepeat && messageId && lastSpokenMessageIdRef.current === messageId) return
    if (messageId) lastSpokenMessageIdRef.current = messageId

    // Pause recognition while Ananya speaks to prevent echo/feedback
    pauseRecOnly()
    const seq = ++speechSeqRef.current
    try {
      window.speechSynthesis.cancel()
      const chosen = voices.find(v => v.voiceURI === selectedVoiceUri) ?? voices[0]
      // One smooth natural utterance (rate: 1.0, pitch: 1.0)
      const utter = new SpeechSynthesisUtterance(clean)
      if (chosen) utter.voice = chosen
      utter.rate = 1.0
      utter.pitch = 1.0
      utter.onstart = () => setIsSpeaking(true)
      utter.onend = () => {
        if (seq !== speechSeqRef.current) return
        setIsSpeaking(false)
        // 650ms echo guard before resuming SpeechRecognition; clear stale buffers
        if (userMicIntentRef.current && audioStreamRef.current && getSpeechRecognitionCtor()) {
          echoResumeTimerRef.current = window.setTimeout(() => {
            if (seq !== speechSeqRef.current || !userMicIntentRef.current) return
            setAnswerInput('')
            answerDraftRef.current = ''
            setInterimText('')
            interimDraftRef.current = ''
            wantMicRef.current = true
            startRecInstance()
          }, 650)
        }
      }
      utter.onerror = () => setIsSpeaking(false)
      window.speechSynthesis.speak(utter)
    } catch {
      setIsSpeaking(false)
    }
  }

  const scheduleAutoSend = () => {
    if (!autoSend) return
    clearAutoSendTimer()
    setAutoSendCountdown(2)
    countdownTimerRef.current = window.setInterval(() => {
      setAutoSendCountdown(prev => (prev && prev > 1 ? prev - 1 : 0))
    }, 1000)
    autoSendTimerRef.current = window.setTimeout(() => {
      const combined = `${answerDraftRef.current} ${interimDraftRef.current}`.trim()
      clearAutoSendTimer()
      if (!combined || !wantMicRef.current) return
      if (isLikelyEcho(combined, lastAiTextRef.current)) {
        setAnswerInput('')
        answerDraftRef.current = ''
        setInterimText('')
        interimDraftRef.current = ''
        return
      }
      void sendTurn(combined)
    }, 2500)
  }

  const startRecInstance = () => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor || !wantMicRef.current) return
    try {
      const rec = new Ctor()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = 'en-IN'
      rec.onresult = e => {
        let finals = ''
        let interims = ''
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const txt = e.results[i][0].transcript
          if (e.results[i].isFinal) finals += txt + ' '
          else interims += txt + ' '
        }
        if (finals.trim()) {
          setAnswerInput(prev => {
            const next = `${prev} ${finals.trim()}`.trim()
            answerDraftRef.current = next
            return next
          })
        }
        const cleanInterim = interims.trim()
        interimDraftRef.current = cleanInterim
        setInterimText(cleanInterim)
        if (finals.trim() || cleanInterim) scheduleAutoSend()
      }
      rec.onerror = err => {
        if (err?.error === 'not-allowed' || err?.error === 'service-not-allowed') {
          setMicBlocked(true)
          setShowMicHelp(true)
          stopMic(true)
        }
      }
      rec.onend = () => {
        setInterimText('')
        interimDraftRef.current = ''
        if (wantMicRef.current) {
          window.setTimeout(() => {
            if (wantMicRef.current) startRecInstance()
          }, 180)
        } else {
          setIsListening(false)
        }
      }
      recRef.current = rec
      setIsListening(true)
      rec.start()
    } catch {
      setIsListening(false)
    }
  }

  const enableMicWithPermission = async () => {
    if (isListening || wantMicRef.current || userMicIntentRef.current) {
      stopMic(true)
      return
    }
    setMicBlocked(false)
    setShowMicHelp(false)
    try {
      speechSeqRef.current += 1
      window.speechSynthesis?.cancel()
      setIsSpeaking(false)
    } catch {
      // ignore
    }

    // Step 1: Explicitly probe getUserMedia FIRST inside the click gesture
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicBlocked(true)
      setShowMicHelp(true)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioStreamRef.current = stream
      setMicErrReason('')
      startMicAnalyser(stream)
    } catch (err) {
      const name = err instanceof Error ? err.name : 'UnknownError'
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`[InterviewRoom] Mic getUserMedia failed: ${name} — ${msg}`)
      const friendly =
        name === 'NotFoundError' || name === 'DevicesNotFoundError'
          ? 'No microphone found on this device'
          : name === 'NotReadableError'
          ? 'Microphone is busy in another app'
          : /permissions policy|feature policy/i.test(msg)
          ? 'Blocked by site policy (Permissions-Policy header)'
          : `Permission denied (${name})`
      setMicErrReason(friendly)
      setMicBlocked(true)
      setShowMicHelp(true)
      return
    }

    // Step 2: Start SpeechRecognition only after permission is granted
    userMicIntentRef.current = true
    if (!getSpeechRecognitionCtor()) {
      setShowMicHelp(false)
      return
    }
    wantMicRef.current = true
    startRecInstance()
  }

  const handleCvUpload = async (file: File | null) => {
    if (!file) return
    setCvNote(null)
    const lower = file.name.toLowerCase()
    if (lower.endsWith('.txt') || lower.endsWith('.md')) {
      const text = (await file.text()).trim()
      setCvText(text.slice(0, 6000))
      setCvFileName(file.name)
      setCvNote({ ok: true, text: `File read on your device · ${Math.min(text.length, 6000)} characters extracted` })
    } else if (lower.endsWith('.pdf')) {
      setCvFileName(file.name)
      setExtractingPdf(true)
      try {
        const text = await extractPdfTextOnDevice(file)
        if (text.length >= 20) {
          setCvText(text.slice(0, 6000))
          setCvNote({ ok: true, text: `PDF read on your device · ${Math.min(text.length, 6000)} characters extracted` })
        } else {
          setCvNote({
            ok: false,
            text: 'This PDF looks like a scanned image with no selectable text. Please paste your key CV details below.',
          })
        }
      } catch {
        setCvNote({
          ok: false,
          text: 'Could not extract text from this PDF automatically. Please paste your CV text below.',
        })
      } finally {
        setExtractingPdf(false)
      }
    } else {
      setCvNote({ ok: false, text: 'Please upload a .pdf, .txt, or .md file, or paste your CV text below.' })
    }
  }

  const sendTurn = async (msg: string, action?: 'end_call') => {
    if (busy || !learnerId) return
    clearAutoSendTimer()
    const isStart = msg === 'Start the interview with Question 1.'
    // Keep user's mic intent alive across turns unless ending call
    stopMic(action === 'end_call')

    // Fast-path Repeat intent without advancing the interview turn counter
    if (!isStart && action !== 'end_call' && lastAiText && isRepeatIntent(msg)) {
      const repeatReply = `Sure, no problem! Let me repeat that for you. ${lastAiText}`
      setAnswerInput('')
      answerDraftRef.current = ''
      interimDraftRef.current = ''
      setTurns(prev => [
        ...prev,
        { role: 'user', content: msg },
        { role: 'assistant', content: repeatReply },
      ])
      speakText(repeatReply, `repeat-${Date.now()}`, true)
      return
    }

    setBusy(true)
    const nextTurns = isStart || action === 'end_call' ? turns : [...turns, { role: 'user' as const, content: msg }]
    if (!isStart && action !== 'end_call') {
      setTurns(nextTurns)
      setAnswerInput('')
      answerDraftRef.current = ''
      interimDraftRef.current = ''
    }
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/pro/mock-interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          learner_id: learnerId,
          role,
          difficulty,
          interview_lang: interviewLang,
          cv_text: cvText.slice(0, 4500),
          action,
          message: msg,
          history: nextTurns.slice(-8),
        }),
      })
      const d = (await res.json().catch(() => ({}))) as {
        reply?: string
        fallback?: boolean
        ai_status?: string
        references_cv?: boolean
        error?: string
      }
      const reply = d.reply || d.error || 'Could not reach the interviewer. Please retry.'
      if (d.fallback) setFallbackStatus(d.ai_status || 'Upstream unavailable')
      else setFallbackStatus('')

      if (action === 'end_call') {
        stopCamera()
        setDrawerOpen(false)
        setScorecard(reply)
        setStep('scorecard')
        speakText(reply, `scorecard-${Date.now()}`)
      } else {
        const msgId = `ai-${nextTurns.length}-${reply.slice(0, 24)}`
        setTurns(prev => (isStart ? [{ role: 'assistant', content: reply }] : [...prev, { role: 'assistant', content: reply }]))
        setLastAiText(reply)
        if (d.references_cv || isStart) {
          triggerBriefCvLook()
          window.setTimeout(() => speakText(reply, msgId), 650)
        } else {
          speakText(reply, msgId)
        }
      }
    } catch {
      const msgErr = 'Network error contacting the interview room. Please retry.'
      if (action === 'end_call') {
        stopCamera()
        setScorecard(msgErr)
        setStep('scorecard')
      } else {
        setTurns(prev => [...prev, { role: 'assistant', content: msgErr }])
      }
    } finally {
      setBusy(false)
    }
  }

  const startCall = () => {
    setFallbackStatus('')
    setScorecard('')
    setTurns([])
    setDrawerOpen(false)
    setShowMicHelp(false)
    setStep('call')
    void startCamera()
    void sendTurn('Start the interview with Question 1.')
  }

  const clearCv = () => {
    setCvText('')
    setCvFileName('')
    setCvNote({ ok: true, text: 'Your saved CV was cleared from this device.' })
    try {
      localStorage.removeItem(cvKey)
    } catch {
      // ignore
    }
  }

  const avatarMode: AvatarMode = isSpeaking
    ? 'speaking'
    : isListening
    ? 'listening'
    : isReviewingCv
    ? 'reviewingCv'
    : 'idle'

  const statePillText = isReviewingCv
    ? 'Checking your CV…'
    : isSpeaking
    ? 'Ananya is speaking…'
    : isListening
    ? 'Listening to you…'
    : micBlocked
    ? 'Mic blocked — Fix'
    : 'Ready on call'

  const liveCaption =
    isListening && (interimText || answerInput)
      ? `You: ${interimText || answerInput}`
      : lastAiText || (busy ? 'Ananya is reviewing your CV and preparing Question 1…' : 'Interview connected.')

  if (step === 'setup') {
    return (
      <div className="ch-card" style={{ display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <span className="ch-badge ch-badge-grad">Step 1 · Mandatory CV Check</span>
            <h2 style={{ margin: '8px 0 4px', fontSize: 21, fontWeight: 800 }}>Video-Call Voice HR Interview Room</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ch-muted)' }}>
              Upload a PDF, TXT, or MD resume so Ananya Rao (AI HR Lead) reads it locally and grills you on your real projects.
            </p>
          </div>
          <span className="ch-badge ch-badge-lock">
            <Lock size={12} /> Stored only on your device · Never saved to SALTICOR or Supabase
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--ch-muted)' }}>
            Target Role
            <select className="ch-select" value={role} onChange={e => setRole(e.target.value)}>
              <option>Full-Stack Developer</option>
              <option>Python Developer</option>
              <option>Cybersecurity Analyst</option>
              <option>C / DSA Fresher</option>
              <option>Data Analyst</option>
              <option>AI / ML Intern</option>
            </select>
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--ch-muted)' }}>
            Experience Level
            <select className="ch-select" value={difficulty} onChange={e => setDifficulty(e.target.value)}>
              <option>Fresher</option>
              <option>Internship</option>
              <option>Entry SDE</option>
            </select>
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--ch-muted)' }}>
            Language Mode
            <select className="ch-select" value={interviewLang} onChange={e => setInterviewLang(e.target.value === 'hinglish' ? 'hinglish' : 'en')}>
              <option value="en">English</option>
              <option value="hinglish">Hinglish → English</option>
            </select>
          </label>
        </div>

        <div
          className="ch-dropzone"
          onClick={() => fileRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click()
          }}
        >
          <input ref={fileRef} type="file" accept=".pdf,.txt,.md" style={{ display: 'none' }} onChange={e => void handleCvUpload(e.target.files?.[0] ?? null)} />
          <div style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--ch-grad)', color: '#fff' }}>
            <Upload size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {extractingPdf ? 'Reading PDF on your device…' : cvFileName ? `Uploaded: ${cvFileName}` : 'Click to upload CV (.pdf, .txt, or .md)'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ch-soft)' }}>100% browser-side extraction via lazy-loaded PDF.js · Zero server upload</div>
        </div>

        {cvNote && (
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              padding: '9px 12px',
              borderRadius: 10,
              background: cvNote.ok ? '#ecfdf5' : '#fff1f2',
              color: cvNote.ok ? '#047857' : '#be123c',
              border: `1px solid ${cvNote.ok ? '#a7f3d0' : '#fecdd3'}`,
            }}
          >
            {cvNote.text}
          </div>
        )}

        <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--ch-muted)' }}>
          Extracted CV / Resume Text (Editable before joining the call)
          <textarea
            className="ch-textarea"
            rows={6}
            value={cvText}
            onChange={e => setCvText(e.target.value)}
            placeholder="Upload a PDF above or paste your Education, Skills, Projects, and Experience…"
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={clearCv}>
            <Trash2 size={13} /> Clear Saved CV
          </button>
          <button type="button" className="ch-btn ch-btn-primary" disabled={extractingPdf || cvText.trim().length < 25} onClick={startCall}>
            <Video size={15} /> Enter Video-Call Interview
          </button>
        </div>
      </div>
    )
  }

  if (step === 'scorecard') {
    return (
      <div className="ch-card" style={{ display: 'grid', gap: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <span className="ch-badge ch-badge-grad">Interview Complete</span>
            <h2 style={{ margin: '8px 0 2px', fontSize: 22, fontWeight: 800 }}>Your HR Scorecard</h2>
          </div>
          <button type="button" className="ch-btn ch-btn-primary" onClick={() => setStep('setup')}>
            <RotateCcw size={14} /> Start Another Call
          </button>
        </div>
        <div
          style={{
            padding: 18,
            borderRadius: 14,
            background: '#fff7f4',
            border: '1px solid var(--ch-border-strong)',
            whiteSpace: 'pre-wrap',
            fontSize: 14.5,
            lineHeight: 1.7,
            color: 'var(--ch-ink)',
          }}
        >
          {scorecard}
        </div>
      </div>
    )
  }

  /* ============================================================
     TRUE FULL-SCREEN GOOGLE MEET / ZOOM VIDEO-CALL STAGE
     ============================================================ */
  return (
    <div className="ch-call-overlay" role="dialog" aria-modal="true" aria-label="SALTICOR Video Interview Room">
      {/* Top Thin Call Bar */}
      <div className="ch-call-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 800, fontSize: 14, letterSpacing: -0.2 }}>SALTICOR Interview Room</span>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.68)' }}>
            {role} · {difficulty}
          </span>
          <span className="ch-mono" style={{ fontSize: 11.5, padding: '2px 8px', borderRadius: 999, background: 'rgba(255,255,255,0.1)', color: '#fda4af' }}>
            {formatTimer(callSeconds)}
          </span>
          {fallbackStatus && (
            <button
              type="button"
              title={`Smart HR Fallback reason: ${fallbackStatus}`}
              onClick={() => setShowMicHelp(false)}
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 9px',
                borderRadius: 999,
                background: 'rgba(245,158,11,0.18)',
                border: '1px solid rgba(251,191,36,0.45)',
                color: '#fde68a',
                cursor: 'help',
              }}
            >
              Smart HR Fallback · {fallbackStatus}
            </button>
          )}
        </div>

        {/* Center Status Pill (clickable if Mic blocked) */}
        <button
          type="button"
          onClick={() => {
            if (micBlocked) setShowMicHelp(v => !v)
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 13px',
            borderRadius: 999,
            border: `1px solid ${micBlocked ? '#fb7185' : isListening ? '#10b981' : 'rgba(255,255,255,0.18)'}`,
            background: micBlocked ? 'rgba(225,29,72,0.28)' : isListening ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.08)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 700,
            cursor: micBlocked ? 'pointer' : 'default',
          }}
        >
          {micBlocked && <AlertCircle size={13} />}
          {statePillText}
        </button>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {voices.length > 0 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <select
                aria-label="Select HR Voice"
                title="Best Indian voice: Edge -> Neerja Online (Natural)"
                value={selectedVoiceUri}
                onChange={e => {
                  userPickedVoiceRef.current = true
                  setSelectedVoiceUri(e.target.value)
                }}
                style={{
                  maxWidth: 165,
                  padding: '5px 9px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.2)',
                  fontSize: 11.5,
                }}
              >
                {voices.map(v => (
                  <option key={v.voiceURI} value={v.voiceURI} style={{ color: '#18181b' }}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => speakText('Hi, I am Ananya Rao. Nice to meet you today!', undefined, true)}
                title="Best Indian voice: Edge -> Neerja Online (Natural)"
                style={{
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.22)',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Voice Test
              </button>
            </div>
          )}
          <span className="ch-badge ch-badge-lock" style={{ fontSize: 10.5 }}>
            <Lock size={10} /> Device-only CV
          </span>
        </div>
      </div>

      {/* Mic Blocked Troubleshooting Popover */}
      {showMicHelp && (
        <div className="ch-mic-pop" role="alertdialog" aria-label="Microphone Permission Help">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14, color: '#be123c', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <AlertCircle size={16} /> Microphone Permission Needed
            </strong>
            <button type="button" onClick={() => setShowMicHelp(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
              <X size={16} />
            </button>
          </div>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: '#3f3f46' }}>
            {micErrReason && (
              <span style={{ display: 'block', marginBottom: 6, fontWeight: 700, color: '#be123c' }}>
                Reason: {micErrReason}
              </span>
            )}
            Chrome/Browser blocked your mic. Click the <strong>Tune / Lock icon</strong> in the address bar →{' '}
            <strong>Site settings</strong> → <strong>Microphone: Allow</strong> → <strong>Retry Mic</strong>.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ch-btn ch-btn-primary ch-btn-sm" onClick={() => void enableMicWithPermission()}>
              <Mic size={13} /> Retry Mic
            </button>
            <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={() => setShowMicHelp(false)}>
              Type Instead
            </button>
          </div>
        </div>
      )}

      {/* Main Full-Width Video Stage */}
      <div className="ch-call-stage">
        <div className="ch-call-hr-frame">
          <HrAvatar3D mode={avatarMode} />
          {/* Live Caption Bar directly along bottom edge of HR video frame */}
          <div className="ch-call-caption">{liveCaption}</div>
        </div>

        {/* Floating Self-View Camera PiP (220×145px) */}
        <div className={`ch-call-pip${isListening ? ' is-speaking' : ''}`}>
          {camOn ? (
            <video ref={videoRef} muted playsInline autoPlay className="ch-call-pip-video" />
          ) : learnerPhoto ? (
            <img src={learnerPhoto} alt={learnerName} style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--ch-grad)', fontWeight: 800, fontSize: 22 }}>
              {initialsOf(learnerName)}
            </div>
          )}
          <div className="ch-call-pip-meta">
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {camError ? `${learnerName.split(' ')[0]} (cam off)` : learnerName.split(' ')[0] || 'You'}
            </span>
            <span className="ch-mic-meter" aria-label="Live microphone amplitude">
              {micLevels.map((h, idx) => (
                <span key={idx} className="ch-mic-bar" style={{ height: isListening ? h : 3, background: isListening ? '#10b981' : '#71717a' }} />
              ))}
            </span>
          </div>
        </div>

        {/* Collapsible Right-Side Transcript Drawer */}
        {drawerOpen && (
          <aside className="ch-call-drawer" aria-label="Live Interview Transcript">
            <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(236,72,153,0.18)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 800 }}>
                <FileText size={14} color="#e11d48" /> Transcript ({turns.length})
              </span>
              <button type="button" onClick={() => setDrawerOpen(false)} style={{ border: 'none', background: '#f4f4f5', borderRadius: 8, width: 28, height: 28, display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
                <X size={14} />
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'grid', gap: 10, alignContent: 'start' }}>
              {turns.map((t, i) => (
                <div
                  key={i}
                  style={{
                    justifySelf: t.role === 'user' ? 'end' : 'start',
                    maxWidth: '92%',
                    padding: '9px 12px',
                    borderRadius: 12,
                    background: t.role === 'user' ? 'linear-gradient(135deg, #ff6b2b, #ec4899)' : '#fff1f2',
                    color: t.role === 'user' ? '#ffffff' : '#18181b',
                    fontSize: 13,
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.78, marginBottom: 2 }}>
                    {t.role === 'user' ? 'You' : 'Ananya Rao · HR'}
                  </div>
                  {t.content}
                </div>
              ))}
              {busy && <div style={{ fontSize: 12, color: '#ec4899', fontWeight: 600 }}>Ananya is thinking…</div>}
              <div ref={chatEndRef} />
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Floating Call Dock + Single-Line Composer */}
      <div className="ch-call-bottom">
        {autoSendCountdown !== null && autoSendCountdown > 0 && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '4px 12px', borderRadius: 999, background: 'rgba(236,72,153,0.24)', border: '1px solid rgba(236,72,153,0.45)', fontSize: 12, fontWeight: 700, color: '#fff' }}>
            <span>Sending in {autoSendCountdown}s…</span>
            <button
              type="button"
              onClick={clearAutoSendTimer}
              style={{ border: 'none', background: 'rgba(255,255,255,0.2)', color: '#fff', borderRadius: 999, padding: '2px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
            >
              Cancel
            </button>
          </div>
        )}
        <form
          className="ch-call-composer"
          onSubmit={e => {
            e.preventDefault()
            const combined = `${answerInput} ${interimText}`.trim()
            if (combined) void sendTurn(combined)
          }}
        >
          <input
            value={answerInput}
            onChange={e => setAnswerInput(e.target.value)}
            placeholder={micSupported ? 'Speak with Mic On or type your answer…' : 'Type your interview answer…'}
          />
          <button
            type="submit"
            className="ch-btn ch-btn-primary"
            style={{ height: 40, borderRadius: 999, whiteSpace: 'nowrap', flexShrink: 0 }}
            disabled={busy || !`${answerInput}${interimText}`.trim()}
          >
            <Send size={14} /> Send
          </button>
        </form>

        <div className="ch-call-dock">
          <button type="button" className={`ch-dock-btn${isListening ? ' is-on' : ''}`} onClick={() => void enableMicWithPermission()} title="Toggle Microphone">
            {isListening ? <Mic size={15} /> : <MicOff size={15} />}
            {isListening ? 'Mic On' : 'Mic'}
          </button>
          <button
            type="button"
            className={`ch-dock-btn${autoSend ? ' is-on' : ''}`}
            onClick={() => setAutoSend(v => !v)}
            title="Automatically send your answer after 2.2s pause while Mic is On"
          >
            Auto-Send {autoSend ? 'ON' : 'OFF'}
          </button>
          <button type="button" className={`ch-dock-btn${camOn ? ' is-on' : ''}`} onClick={() => (camOn ? stopCamera() : void startCamera())} title="Toggle Camera">
            {camOn ? <Camera size={15} /> : <CameraOff size={15} />}
            {camOn ? 'Camera On' : 'Camera'}
          </button>
          <button
            type="button"
            className="ch-dock-btn"
            onClick={() => {
              setSpeakerMuted(v => {
                const next = !v
                if (next) window.speechSynthesis?.cancel()
                return next
              })
            }}
            title="Toggle Speaker"
          >
            {speakerMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            {speakerMuted ? 'Muted' : 'Speaker'}
          </button>
          <button type="button" className="ch-dock-btn" disabled={!lastAiText} onClick={() => speakText(lastAiText, undefined, true)} title="Repeat last question">
            <RotateCcw size={15} /> Repeat
          </button>
          <button type="button" className={`ch-dock-btn${drawerOpen ? ' is-on' : ''}`} onClick={() => setDrawerOpen(v => !v)} title="Toggle Transcript Drawer">
            <MessageSquare size={15} /> Transcript
          </button>
          <button
            type="button"
            className="ch-dock-btn is-end"
            disabled={busy}
            onClick={() => void sendTurn('Please end the interview and provide my scorecard.', 'end_call')}
            title="End Call and view Scorecard"
          >
            <PhoneOff size={15} /> End Call
          </button>
        </div>
      </div>
    </div>
  )
}

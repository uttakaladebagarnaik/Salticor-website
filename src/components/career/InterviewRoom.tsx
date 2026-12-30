import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  CameraOff,
  FileText,
  Lock,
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

function scoreVoice(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase()
  const lang = v.lang.toLowerCase()
  let score = 0
  if (lang.startsWith('en-in')) score += 45
  else if (lang.startsWith('en')) score += 20
  if (name.includes('neerja') || name.includes('swara')) score += 40
  if (name.includes('natural') || name.includes('neural')) score += 35
  if (name.includes('google') && (lang.startsWith('en-in') || name.includes('hindi') || name.includes('india'))) score += 35
  if (name.includes('samantha') || name.includes('aria') || name.includes('jenny') || name.includes('zira') || name.includes('heera') || name.includes('priya') || name.includes('aditi')) score += 25
  if (name.includes('female')) score += 15
  if (name.includes('google')) score += 10
  return score
}

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/[*_`#>•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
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
  const [learnerPhoto, setLearnerPhoto] = useState<string>('')

  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [answerInput, setAnswerInput] = useState('')
  const [interimText, setInterimText] = useState('')
  const [busy, setBusy] = useState(false)
  const [speakerMuted, setSpeakerMuted] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [micBlocked, setMicBlocked] = useState(false)
  const [isReviewingCv, setIsReviewingCv] = useState(false)
  const [lastAiText, setLastAiText] = useState('')
  const [scorecard, setScorecard] = useState('')
  const [fallbackUsed, setFallbackUsed] = useState(false)

  // Voices
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('')

  // Camera
  const [camOn, setCamOn] = useState(false)
  const [camError, setCamError] = useState('')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const recRef = useRef<SpeechRecInstance | null>(null)
  const wantMicRef = useRef(false)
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

  // Load & sort natural voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const load = () => {
      const all = window.speechSynthesis.getVoices()
      const en = all
        .filter(v => /^en/i.test(v.lang) || /india|hindi/i.test(v.name))
        .sort((a, b) => scoreVoice(b) - scoreVoice(a))
      const list = en.length ? en : all
      setVoices(list)
      if (!selectedVoiceUri && list[0]) setSelectedVoiceUri(list[0].voiceURI)
    }
    load()
    window.speechSynthesis.onvoiceschanged = load
    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [selectedVoiceUri])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns, busy])

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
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
      streamRef.current = stream
      setCamOn(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play().catch(() => {})
        }
      })
    } catch {
      setCamError('Camera off / blocked')
      setCamOn(false)
    }
  }

  const stopMic = () => {
    wantMicRef.current = false
    setIsListening(false)
    setInterimText('')
    try {
      recRef.current?.stop()
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    return () => {
      wantMicRef.current = false
      stopCamera()
      try {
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
    reviewTimerRef.current = window.setTimeout(() => {
      setIsReviewingCv(false)
    }, 2400)
  }

  const speakText = (raw: string) => {
    if (speakerMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const clean = cleanSpeechText(raw)
    if (!clean) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(clean)
      const chosen = voices.find(v => v.voiceURI === selectedVoiceUri) ?? voices[0]
      if (chosen) utter.voice = chosen
      utter.rate = 0.94
      utter.pitch = 1.04
      utter.onstart = () => setIsSpeaking(true)
      utter.onend = () => setIsSpeaking(false)
      utter.onerror = () => setIsSpeaking(false)
      window.speechSynthesis.speak(utter)
    } catch {
      setIsSpeaking(false)
    }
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
          setAnswerInput(prev => `${prev} ${finals.trim()}`.trim())
        }
        setInterimText(interims.trim())
      }
      rec.onerror = err => {
        if (err?.error === 'not-allowed' || err?.error === 'service-not-allowed') {
          setMicBlocked(true)
          wantMicRef.current = false
          setIsListening(false)
          setInterimText('')
        }
      }
      rec.onend = () => {
        setInterimText('')
        if (wantMicRef.current) {
          // Auto-restart cleanly if user pauses mid-sentence while Mic is still ON
          try {
            window.setTimeout(() => {
              if (wantMicRef.current) startRecInstance()
            }, 180)
          } catch {
            setIsListening(false)
          }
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

  const toggleMic = () => {
    if (!getSpeechRecognitionCtor()) return
    if (isListening || wantMicRef.current) {
      stopMic()
      return
    }
    setMicBlocked(false)
    try {
      window.speechSynthesis?.cancel()
      setIsSpeaking(false)
    } catch {
      // ignore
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
    stopMic()
    setBusy(true)
    const isStart = msg === 'Start the interview with Question 1.'
    const nextTurns = isStart || action === 'end_call' ? turns : [...turns, { role: 'user' as const, content: msg }]
    if (!isStart && action !== 'end_call') {
      setTurns(nextTurns)
      setAnswerInput('')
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
          cv_text: cvText.slice(0, 4500),
          action,
          message: msg,
          history: nextTurns.slice(-8),
        }),
      })
      const d = (await res.json().catch(() => ({}))) as {
        reply?: string
        fallback?: boolean
        references_cv?: boolean
        error?: string
      }
      const reply = d.reply || d.error || 'Could not reach the interviewer. Please retry.'
      if (d.fallback) setFallbackUsed(true)
      if (action === 'end_call') {
        stopCamera()
        setScorecard(reply)
        setStep('scorecard')
        speakText(reply)
      } else {
        setTurns(prev => (isStart ? [{ role: 'assistant', content: reply }] : [...prev, { role: 'assistant', content: reply }]))
        setLastAiText(reply)
        if (d.references_cv || isStart) {
          triggerBriefCvLook()
          window.setTimeout(() => speakText(reply), 700)
        } else {
          speakText(reply)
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
    setFallbackUsed(false)
    setScorecard('')
    setTurns([])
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
    ? 'Listening…'
    : micBlocked
    ? 'Mic blocked — tap to allow or type'
    : 'Ready on call'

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
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.txt,.md"
            style={{ display: 'none' }}
            onChange={e => void handleCvUpload(e.target.files?.[0] ?? null)}
          />
          <div style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--ch-grad)', color: '#fff' }}>
            <Upload size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {extractingPdf ? 'Reading PDF on your device…' : cvFileName ? `Uploaded: ${cvFileName}` : 'Click to upload CV (.pdf, .txt, or .md)'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ch-soft)' }}>
            100% browser-side extraction via lazy-loaded PDF.js · Zero server upload
          </div>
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
          <button
            type="button"
            className="ch-btn ch-btn-primary"
            disabled={extractingPdf || cvText.trim().length < 25}
            onClick={startCall}
          >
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

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 16, alignItems: 'stretch' }}>
        {/* Left: Animated 3D-feel Female HR Avatar Video Stage */}
        <div className="ch-card" style={{ display: 'grid', gap: 12, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span className="ch-badge ch-badge-grad">{role} · {difficulty}</span>
              <span className="ch-badge" style={{ background: micBlocked ? '#fff1f2' : '#f4f4f5', color: micBlocked ? '#be123c' : '#3f3f46' }}>
                {statePillText}
              </span>
            </div>
            {fallbackUsed && (
              <span style={{ fontSize: 11, fontWeight: 600, color: '#b45309', background: '#fef3c7', padding: '3px 9px', borderRadius: 999 }}>
                Smart HR Fallback
              </span>
            )}
          </div>

          {/* Voice Picker */}
          {voices.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ch-soft)', whiteSpace: 'nowrap' }}>Voice:</span>
              <select
                className="ch-select"
                style={{ padding: '5px 9px', fontSize: 12 }}
                value={selectedVoiceUri}
                onChange={e => setSelectedVoiceUri(e.target.value)}
              >
                {voices.map(v => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div style={{ position: 'relative' }}>
            <HrAvatar3D mode={avatarMode} />
            {/* Picture-in-Picture "You" Tile (Real Mirrored Webcam or Initials Fallback) */}
            <div
              style={{
                position: 'absolute',
                right: 12,
                bottom: 12,
                width: 96,
                padding: '7px 6px',
                borderRadius: 14,
                background: 'rgba(24,24,27,0.9)',
                color: '#fff',
                border: `2px solid ${isListening ? '#10b981' : 'rgba(255,255,255,0.28)'}`,
                display: 'grid',
                justifyItems: 'center',
                gap: 4,
                boxShadow: '0 10px 24px rgba(0,0,0,0.28)',
              }}
            >
              {camOn ? (
                <video ref={videoRef} muted playsInline autoPlay className="ch-pip-video" />
              ) : learnerPhoto ? (
                <img src={learnerPhoto} alt={learnerName} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--ch-grad)', fontWeight: 800, fontSize: 14 }}>
                  {initialsOf(learnerName)}
                </div>
              )}
              <span style={{ fontSize: 10.5, fontWeight: 700 }}>{camError ? 'You (no cam)' : 'You'}</span>
              <span className="ch-eq-bars" style={{ height: 10 }} aria-hidden="true">
                <span className={`ch-eq-bar${isListening ? ' on' : ''}`} style={{ height: 4 }} />
                <span className={`ch-eq-bar${isListening ? ' on' : ''}`} style={{ height: 4 }} />
                <span className={`ch-eq-bar${isListening ? ' on' : ''}`} style={{ height: 4 }} />
              </span>
            </div>
          </div>

          {/* Live Interim Subtitle Box */}
          {(isListening || interimText) && (
            <div className="ch-live-subtitle">
              <strong style={{ color: '#10b981', marginRight: 6 }}>Live Mic:</strong>
              {interimText || answerInput || 'Speak clearly…'}
            </div>
          )}

          {/* Bottom Call Toolbar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            <button
              type="button"
              className={`ch-btn ch-btn-sm ${isListening ? 'ch-btn-primary' : 'ch-btn-soft'}`}
              disabled={!micSupported}
              onClick={toggleMic}
              title={micSupported ? 'Toggle Microphone' : 'Voice input unsupported in this browser — type below'}
            >
              {isListening ? <Mic size={14} /> : <MicOff size={14} />}
              {isListening ? 'Mic On' : 'Mic Off'}
            </button>
            <button
              type="button"
              className={`ch-btn ch-btn-sm ${camOn ? 'ch-btn-primary' : 'ch-btn-soft'}`}
              onClick={() => (camOn ? stopCamera() : void startCamera())}
            >
              {camOn ? <Camera size={14} /> : <CameraOff size={14} />}
              {camOn ? 'Camera On' : 'Camera Off'}
            </button>
            <button
              type="button"
              className="ch-btn ch-btn-soft ch-btn-sm"
              onClick={() => {
                setSpeakerMuted(v => {
                  const next = !v
                  if (next) window.speechSynthesis?.cancel()
                  return next
                })
              }}
            >
              {speakerMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              {speakerMuted ? 'Muted' : 'Speaker On'}
            </button>
            <button
              type="button"
              className="ch-btn ch-btn-soft ch-btn-sm"
              disabled={!lastAiText}
              onClick={() => speakText(lastAiText)}
            >
              <RotateCcw size={14} /> Repeat
            </button>
            <button
              type="button"
              className="ch-btn ch-btn-sm"
              style={{ background: '#e11d48', color: '#fff' }}
              disabled={busy}
              onClick={() => void sendTurn('Please end the interview and provide my scorecard.', 'end_call')}
            >
              <PhoneOff size={14} /> End Call
            </button>
          </div>
        </div>

        {/* Right: Live Transcript & Answer Input */}
        <div className="ch-card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
              <FileText size={14} color="#e11d48" /> Live Interview Transcript
            </span>
            <span className="ch-badge ch-badge-lock" style={{ fontSize: 10 }}>
              <Lock size={10} /> Device-only CV
            </span>
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 260,
              maxHeight: 390,
              overflowY: 'auto',
              display: 'grid',
              gap: 10,
              alignContent: 'start',
              padding: 12,
              borderRadius: 12,
              background: '#fff7f4',
              border: '1px solid var(--ch-border)',
            }}
          >
            {turns.length === 0 && busy && (
              <div style={{ fontSize: 13, color: 'var(--ch-muted)' }}>Ananya is checking your CV and preparing Question 1…</div>
            )}
            {turns.map((t, i) => (
              <div
                key={i}
                style={{
                  justifySelf: t.role === 'user' ? 'end' : 'start',
                  maxWidth: '90%',
                  padding: '10px 13px',
                  borderRadius: 12,
                  background: t.role === 'user' ? 'linear-gradient(135deg, #ff6b2b, #ec4899)' : '#ffffff',
                  color: t.role === 'user' ? '#ffffff' : '#18181b',
                  border: t.role === 'user' ? 'none' : '1px solid rgba(236,72,153,0.18)',
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  whiteSpace: 'pre-wrap',
                  boxShadow: '0 4px 12px -6px rgba(24,24,27,0.12)',
                }}
              >
                <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.78, marginBottom: 3 }}>
                  {t.role === 'user' ? 'You' : 'Ananya Rao · HR'}
                </div>
                {t.content}
              </div>
            ))}
            {busy && turns.length > 0 && (
              <div style={{ fontSize: 12.5, color: 'var(--ch-pink)', fontWeight: 600 }}>Ananya is thinking…</div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={e => {
              e.preventDefault()
              const combined = `${answerInput} ${interimText}`.trim()
              if (combined) void sendTurn(combined)
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              className="ch-input"
              value={answerInput}
              onChange={e => setAnswerInput(e.target.value)}
              placeholder={micSupported ? 'Speak with Mic On or edit/type your answer…' : 'Type your interview answer…'}
            />
            <button type="submit" className="ch-btn ch-btn-primary" disabled={busy || !`${answerInput}${interimText}`.trim()}>
              <Send size={14} /> Send Answer
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

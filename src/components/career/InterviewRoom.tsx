import { useEffect, useRef, useState } from 'react'
import {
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

interface SpeechRecInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null
  onerror: (() => void) | null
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

function pickBestFemaleVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
  const preferred = [
    (v: SpeechSynthesisVoice) => /en-IN/i.test(v.lang) && /neerja|heera|priya|aditi|female|zira|aria|samantha/i.test(v.name),
    (v: SpeechSynthesisVoice) => /en-IN/i.test(v.lang),
    (v: SpeechSynthesisVoice) => /^en/i.test(v.lang) && /aria|jenny|samantha|zira|karen|moira|tessa|victoria|female/i.test(v.name),
    (v: SpeechSynthesisVoice) => /^en/i.test(v.lang),
  ]
  for (const test of preferred) {
    const found = voices.find(test)
    if (found) return found
  }
  return voices[0] ?? null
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
  const [cvNote, setCvNote] = useState('')
  const [role, setRole] = useState('Full-Stack Developer')
  const [difficulty, setDifficulty] = useState('Fresher')
  const [learnerPhoto, setLearnerPhoto] = useState<string>('')

  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [answerInput, setAnswerInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [speakerMuted, setSpeakerMuted] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [lastAiText, setLastAiText] = useState('')
  const [scorecard, setScorecard] = useState('')
  const [fallbackUsed, setFallbackUsed] = useState(false)

  const recRef = useRef<SpeechRecInstance | null>(null)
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
      // Ignore storage quota
    }
  }, [cvKey, learnerId, cvText, cvFileName])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns, busy])

  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel()
        recRef.current?.stop()
      } catch {
        // Ignore cleanup errors
      }
    }
  }, [])

  const speakText = (raw: string) => {
    if (speakerMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const clean = raw.replace(/[*_`#]+/g, '').replace(/\s+/g, ' ').trim()
    if (!clean) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(clean)
      const voice = pickBestFemaleVoice()
      if (voice) utter.voice = voice
      utter.rate = 0.98
      utter.pitch = 1.06
      utter.onstart = () => setIsSpeaking(true)
      utter.onend = () => setIsSpeaking(false)
      utter.onerror = () => setIsSpeaking(false)
      window.speechSynthesis.speak(utter)
    } catch {
      setIsSpeaking(false)
    }
  }

  const toggleMic = () => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) return
    if (isListening) {
      try {
        recRef.current?.stop()
      } catch {
        // ignore
      }
      setIsListening(false)
      return
    }
    try {
      window.speechSynthesis?.cancel()
      setIsSpeaking(false)
      const rec = new Ctor()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = 'en-IN'
      rec.onresult = e => {
        let transcript = ''
        for (let i = 0; i < e.results.length; i++) {
          transcript += e.results[i][0].transcript + ' '
        }
        setAnswerInput(transcript.trim())
      }
      rec.onerror = () => setIsListening(false)
      rec.onend = () => setIsListening(false)
      recRef.current = rec
      setIsListening(true)
      rec.start()
    } catch {
      setIsListening(false)
    }
  }

  const handleCvUpload = async (file: File | null) => {
    if (!file) return
    setCvNote('')
    const lower = file.name.toLowerCase()
    if (lower.endsWith('.txt') || lower.endsWith('.md')) {
      const text = await file.text()
      setCvText(text.slice(0, 6000))
      setCvFileName(file.name)
      setCvNote(`Loaded ${text.slice(0, 6000).length} characters from ${file.name}.`)
    } else if (lower.endsWith('.pdf')) {
      setCvFileName(file.name)
      setCvNote('PDF attached! Because we keep bundles ultra-light (₹0 cost), please paste your key CV text below so the interviewer can grill you on exact projects.')
    } else {
      setCvNote('Please upload a .txt, .md, or .pdf file, or paste your CV text directly below.')
    }
  }

  const sendTurn = async (msg: string, action?: 'end_call') => {
    if (busy || !learnerId) return
    if (isListening) {
      try {
        recRef.current?.stop()
      } catch {
        // ignore
      }
      setIsListening(false)
    }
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
      const d = (await res.json().catch(() => ({}))) as { reply?: string; fallback?: boolean; error?: string }
      const reply = d.reply || d.error || 'Could not reach the interviewer. Please retry.'
      if (d.fallback) setFallbackUsed(true)
      if (action === 'end_call') {
        setScorecard(reply)
        setStep('scorecard')
        speakText(reply)
      } else {
        setTurns(prev => (isStart ? [{ role: 'assistant', content: reply }] : [...prev, { role: 'assistant', content: reply }]))
        setLastAiText(reply)
        speakText(reply)
      }
    } catch {
      const msgErr = 'Network error contacting the interview room. Please retry.'
      if (action === 'end_call') {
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
    void sendTurn('Start the interview with Question 1.')
  }

  const clearCv = () => {
    setCvText('')
    setCvFileName('')
    setCvNote('Your saved CV was cleared from this browser.')
    try {
      localStorage.removeItem(cvKey)
    } catch {
      // ignore
    }
  }

  const avatarMode: AvatarMode = isSpeaking ? 'speaking' : isListening ? 'listening' : 'idle'

  if (step === 'setup') {
    return (
      <div className="ch-card" style={{ display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <span className="ch-badge ch-badge-grad">Step 1 · Mandatory CV Check</span>
            <h2 style={{ margin: '8px 0 4px', fontSize: 21, fontWeight: 800 }}>Video-Call Voice HR Interview Room</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ch-muted)' }}>
              Upload or paste your CV first so Ananya Rao (AI HR Lead) grills you directly on your real projects, skills, and education.
            </p>
          </div>
          <span className="ch-badge ch-badge-lock">
            <Lock size={12} /> Private · Locked to {learnerId}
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
            accept=".txt,.md,.pdf"
            style={{ display: 'none' }}
            onChange={e => void handleCvUpload(e.target.files?.[0] ?? null)}
          />
          <div style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--ch-grad)', color: '#fff' }}>
            <Upload size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {cvFileName ? `Uploaded: ${cvFileName}` : 'Click to upload CV (.txt, .md, or .pdf)'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ch-soft)' }}>
            `.txt`/`.md` extracts automatically · PDF users can paste key highlights below
          </div>
        </div>

        {cvNote && (
          <div style={{ fontSize: 12.5, padding: '8px 12px', borderRadius: 10, background: '#fff1f2', color: '#be123c', border: '1px solid #fecdd3' }}>
            {cvNote}
          </div>
        )}

        <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--ch-muted)' }}>
          CV / Resume Text (Required before joining the call)
          <textarea
            className="ch-textarea"
            rows={6}
            value={cvText}
            onChange={e => setCvText(e.target.value)}
            placeholder="Paste your Education, Skills, Projects, and Achievements here…"
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={clearCv}>
            <Trash2 size={13} /> Clear Saved CV
          </button>
          <button
            type="button"
            className="ch-btn ch-btn-primary"
            disabled={cvText.trim().length < 25}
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
            fontSize: 14,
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, alignItems: 'stretch' }}>
        {/* Left: Animated 3D-feel Female HR Avatar Video Stage */}
        <div className="ch-card" style={{ display: 'grid', gap: 14, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="ch-badge ch-badge-grad">
              {role} · {difficulty}
            </span>
            {fallbackUsed && (
              <span style={{ fontSize: 11, fontWeight: 600, color: '#b45309', background: '#fef3c7', padding: '3px 9px', borderRadius: 999 }}>
                Smart HR Fallback Mode
              </span>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <HrAvatar3D mode={avatarMode} />
            {/* Picture-in-Picture "You" Tile */}
            <div
              style={{
                position: 'absolute',
                right: 12,
                bottom: 12,
                width: 92,
                padding: '8px 6px',
                borderRadius: 14,
                background: 'rgba(24,24,27,0.88)',
                color: '#fff',
                border: `2px solid ${isListening ? '#10b981' : 'rgba(255,255,255,0.28)'}`,
                display: 'grid',
                justifyItems: 'center',
                gap: 4,
                boxShadow: '0 10px 24px rgba(0,0,0,0.28)',
              }}
            >
              {learnerPhoto ? (
                <img
                  src={learnerPhoto}
                  alt={learnerName}
                  style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'var(--ch-grad)',
                    fontWeight: 800,
                    fontSize: 14,
                  }}
                >
                  {initialsOf(learnerName)}
                </div>
              )}
              <span style={{ fontSize: 10.5, fontWeight: 700 }}>You</span>
              <span className="ch-eq-bars" style={{ height: 10 }} aria-hidden="true">
                <span className={`ch-eq-bar${isListening ? ' on' : ''}`} style={{ height: 4 }} />
                <span className={`ch-eq-bar${isListening ? ' on' : ''}`} style={{ height: 4 }} />
                <span className={`ch-eq-bar${isListening ? ' on' : ''}`} style={{ height: 4 }} />
              </span>
            </div>
          </div>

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
              <RotateCcw size={14} /> Repeat Question
            </button>
            <button
              type="button"
              className="ch-btn ch-btn-sm"
              style={{ background: '#e11d48', color: '#fff' }}
              disabled={busy}
              onClick={() => void sendTurn('Please end the interview and provide my scorecard.', 'end_call')}
            >
              <PhoneOff size={14} /> End Call &amp; Scorecard
            </button>
          </div>
        </div>

        {/* Right: Live Transcript & Answer Input */}
        <div className="ch-card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
              <FileText size={14} color="#e11d48" /> Live Interview Transcript
            </span>
            <span className="ch-mono" style={{ fontSize: 11, color: 'var(--ch-soft)' }}>
              {turns.length} msgs
            </span>
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 260,
              maxHeight: 380,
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
              <div style={{ fontSize: 13, color: 'var(--ch-muted)' }}>Ananya is reading your CV and preparing Question 1…</div>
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
              <div style={{ fontSize: 12.5, color: 'var(--ch-pink)', fontWeight: 600 }}>Ananya is evaluating your answer…</div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={e => {
              e.preventDefault()
              if (answerInput.trim()) void sendTurn(answerInput.trim())
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              className="ch-input"
              value={answerInput}
              onChange={e => setAnswerInput(e.target.value)}
              placeholder={micSupported ? 'Click Mic to speak or type your answer…' : 'Type your interview answer…'}
            />
            <button type="submit" className="ch-btn ch-btn-primary" disabled={busy || !answerInput.trim()}>
              <Send size={14} /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

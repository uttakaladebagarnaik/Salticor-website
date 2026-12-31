import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Copy, Plus, RotateCcw, Share2, Trash2, XCircle } from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import { CampusEventKit } from '../components/CampusEventKit'
import { getWeeklySprintMeta } from '../lib/proofStore'
import { readVerifiedLearner } from '../components/LearnerAccessGate'

type QuizQuestion = {
  q: string
  options: [string, string, string, string]
  correct: number
}

type SquadQuizPayload = {
  title: string
  squad: string
  questions: QuizQuestion[]
}

const MAX_ENCODED_LEN = 8000
const MIN_Q = 3
const MAX_Q = 10

function encodeQuiz(payload: SquadQuizPayload): string {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeQuiz(encoded: string): SquadQuizPayload | null {
  if (!encoded || encoded.length > MAX_ENCODED_LEN) return null
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4)
    const bin = atob(padded)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<SquadQuizPayload>
    if (!parsed || typeof parsed.title !== 'string' || !Array.isArray(parsed.questions)) return null
    if (parsed.questions.length < 1 || parsed.questions.length > MAX_Q) return null
    const cleanQuestions: QuizQuestion[] = []
    for (const item of parsed.questions) {
      if (
        !item ||
        typeof item.q !== 'string' ||
        !Array.isArray(item.options) ||
        item.options.length !== 4 ||
        typeof item.correct !== 'number' ||
        item.correct < 0 ||
        item.correct > 3
      ) {
        return null
      }
      cleanQuestions.push({
        q: item.q.slice(0, 220),
        options: [
          String(item.options[0]).slice(0, 120),
          String(item.options[1]).slice(0, 120),
          String(item.options[2]).slice(0, 120),
          String(item.options[3]).slice(0, 120),
        ],
        correct: Math.floor(item.correct),
      })
    }
    return {
      title: parsed.title.trim().slice(0, 80) || 'Squad Tech Quiz',
      squad: typeof parsed.squad === 'string' ? parsed.squad.trim().slice(0, 48) : '',
      questions: cleanQuestions,
    }
  } catch {
    return null
  }
}

function blankQuestion(): QuizQuestion {
  return { q: '', options: ['', '', '', ''], correct: 0 }
}

export function SquadQuizPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawQuizParam = searchParams.get('quiz') ?? ''
  const playQuiz = useMemo(() => (rawQuizParam ? decodeQuiz(rawQuizParam) : null), [rawQuizParam])
  const session = useMemo(readVerifiedLearner, [])

  // Builder state
  const [title, setTitle] = useState('Campus Cyber Warmup')
  const [squad, setSquad] = useState('')
  const [questions, setQuestions] = useState<QuizQuestion[]>([
    {
      q: 'Which HTTP status code indicates an unauthenticated request?',
      options: ['200 OK', '401 Unauthorized', '404 Not Found', '500 Server Error'],
      correct: 1,
    },
    {
      q: 'Which command lists files in a Linux directory?',
      options: ['ls', 'cd', 'pwd', 'mv'],
      correct: 0,
    },
    {
      q: 'Which SQL practice prevents SQL injection?',
      options: ['String concatenation', 'Parameterized queries', 'Disabling TLS', 'Public ACLs'],
      correct: 1,
    },
  ])
  const [shareUrl, setShareUrl] = useState('')
  const [builderErr, setBuilderErr] = useState('')
  const [copied, setCopied] = useState(false)

  // Play state
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const [showFlex, setShowFlex] = useState(false)

  useEffect(() => {
    setAnswers({})
    setSubmitted(false)
  }, [rawQuizParam])

  const updateQuestionText = (idx: number, text: string) => {
    setQuestions(prev => prev.map((item, i) => (i === idx ? { ...item, q: text } : item)))
  }

  const updateOption = (qIdx: number, oIdx: number, text: string) => {
    setQuestions(prev =>
      prev.map((item, i) => {
        if (i !== qIdx) return item
        const nextOpts: [string, string, string, string] = [...item.options] as [string, string, string, string]
        nextOpts[oIdx] = text
        return { ...item, options: nextOpts }
      }),
    )
  }

  const updateCorrect = (qIdx: number, oIdx: number) => {
    setQuestions(prev => prev.map((item, i) => (i === qIdx ? { ...item, correct: oIdx } : item)))
  }

  const addQuestion = () => {
    if (questions.length >= MAX_Q) return
    setQuestions(prev => [...prev, blankQuestion()])
  }

  const removeQuestion = (idx: number) => {
    if (questions.length <= MIN_Q) return
    setQuestions(prev => prev.filter((_, i) => i !== idx))
  }

  const buildShareLink = () => {
    setBuilderErr('')
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setBuilderErr('Enter a quiz title.')
      return
    }
    const cleanQuestions = questions.map(item => ({
      q: item.q.trim(),
      options: item.options.map(o => o.trim()) as [string, string, string, string],
      correct: item.correct,
    }))
    if (cleanQuestions.length < MIN_Q || cleanQuestions.length > MAX_Q) {
      setBuilderErr(`Keep between ${MIN_Q} and ${MAX_Q} questions.`)
      return
    }
    for (let i = 0; i < cleanQuestions.length; i++) {
      if (!cleanQuestions[i].q || cleanQuestions[i].options.some(o => !o)) {
        setBuilderErr(`Complete the prompt and all 4 options for Question ${i + 1}.`)
        return
      }
    }
    const encoded = encodeQuiz({ title: cleanTitle, squad: squad.trim(), questions: cleanQuestions })
    if (encoded.length > MAX_ENCODED_LEN) {
      setBuilderErr('Quiz is too long for a URL link. Shorten question text and try again.')
      return
    }
    const url = `${window.location.origin}/squad-quiz?quiz=${encoded}`
    setShareUrl(url)
    setCopied(false)
  }

  const copyLink = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  // Play Mode
  if (rawQuizParam && !playQuiz) {
    return (
      <div className="content-page wrap" style={{ maxWidth: 760 }}>
        <div className="eco-card" style={{ display: 'grid', gap: 12 }}>
          <h1 style={{ margin: 0, fontSize: 22 }}>Invalid Quiz Link</h1>
          <p className="dashboard-muted" style={{ margin: 0 }}>
            This quiz link is incomplete or exceeds the safe URL size limit.
          </p>
          <button type="button" className="button button-small button-red" onClick={() => setSearchParams({})}>
            Open Quiz Builder
          </button>
        </div>
      </div>
    )
  }

  if (playQuiz) {
    const answeredCount = Object.keys(answers).length
    const score = playQuiz.questions.reduce((acc, item, i) => acc + (answers[i] === item.correct ? 1 : 0), 0)
    const pct = Math.round((score / playQuiz.questions.length) * 100)

    return (
      <div className="content-page wrap" style={{ maxWidth: 820 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Link to="/leaderboard" className="text-button">
            <ArrowLeft size={14} /> Leaderboard
          </Link>
          <button type="button" className="button button-small button-outline" onClick={() => setSearchParams({})}>
            <Plus size={13} /> Build Your Own Quiz
          </button>
        </div>

        <div className="page-title" style={{ marginBottom: 18 }}>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            {playQuiz.squad ? `SQUAD QUIZ · ${playQuiz.squad.toUpperCase()}` : 'SALTICOR · SQUAD QUIZ'}
          </div>
          <h1>{playQuiz.title}</h1>
          <p>{playQuiz.questions.length} questions · Zero-database shareable club challenge.</p>
        </div>

        {submitted && (
          <div
            className="eco-card"
            style={{
              marginBottom: 18,
              border: '1.5px solid #10b981',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#6ee7b7' }}>RESULT SUMMARY</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#fff' }}>
                {score}/{playQuiz.questions.length} <span style={{ fontSize: 16, color: '#94a8c4' }}>({pct}%)</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="button button-small button-red" onClick={() => setShowFlex(true)}>
                <Share2 size={14} /> Share Score Card
              </button>
              <button
                type="button"
                className="button button-small button-outline"
                onClick={() => {
                  setAnswers({})
                  setSubmitted(false)
                }}
              >
                <RotateCcw size={13} /> Retake
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gap: 14 }}>
          {playQuiz.questions.map((item, qIdx) => {
            const picked = answers[qIdx]
            return (
              <div key={qIdx} className="eco-card" style={{ display: 'grid', gap: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: '#f4f7fb' }}>
                  <span style={{ fontFamily: 'monospace', color: '#ff5d73', marginRight: 8 }}>Q{qIdx + 1}.</span>
                  {item.q}
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {item.options.map((opt, oIdx) => {
                    const isPicked = picked === oIdx
                    const isRight = oIdx === item.correct
                    let border = 'rgba(200,214,232,0.18)'
                    let bg = '#060a13'
                    if (submitted) {
                      if (isRight) {
                        border = '#10b981'
                        bg = 'rgba(16,185,129,0.14)'
                      } else if (isPicked && !isRight) {
                        border = '#f43f5e'
                        bg = 'rgba(244,63,94,0.14)'
                      }
                    } else if (isPicked) {
                      border = '#38bdf8'
                      bg = 'rgba(56,189,248,0.14)'
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          border: `1px solid ${border}`,
                          background: bg,
                          color: '#eef3fa',
                          cursor: submitted ? 'default' : 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 13.5,
                        }}
                      >
                        <span>{opt}</span>
                        {submitted && isRight && <CheckCircle2 size={15} color="#6ee7b7" />}
                        {submitted && isPicked && !isRight && <XCircle size={15} color="#fda4af" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {!submitted && (
          <div style={{ marginTop: 18, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#94a8c4' }}>
              Answered {answeredCount}/{playQuiz.questions.length}
            </span>
            <button
              type="button"
              className="button button-red"
              disabled={answeredCount < playQuiz.questions.length}
              onClick={() => setSubmitted(true)}
            >
              Submit Quiz
            </button>
          </div>
        )}

        {showFlex && (
          <FlexCardModal
            payload={{
              title: playQuiz.title,
              subtitle: playQuiz.squad ? `Squad: ${playQuiz.squad}` : 'SALTICOR Squad Quiz',
              metricLabel: 'Quiz Score',
              metricValue: `${score}/${playQuiz.questions.length} (${pct}%)`,
              learnerId: session?.learnerId,
              learnerName: session?.name,
              accent: '#10b981',
            }}
            onClose={() => setShowFlex(false)}
          />
        )}
      </div>
    )
  }

  // Builder Mode
  return (
    <div className="content-page wrap" style={{ maxWidth: 880 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
        <Link to="/leaderboard" className="text-button">
          <ArrowLeft size={14} /> Leaderboard
        </Link>
        <Link to="/placement" className="text-button">
          Placement Hub
        </Link>
      </div>

      <div className="page-title" style={{ marginBottom: 18 }}>
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          ZERO-DB-COST · CLUB &amp; DEPT TOOL
        </div>
        <h1>
          Squad Quiz <span>Builder.</span>
        </h1>
        <p>Create a 3–10 question tech quiz encoded directly into a shareable URL link. No account or database storage required.</p>
      </div>

      <div className="eco-card" style={{ marginBottom: 16, border: '1px solid rgba(0,213,255,0.35)', background: 'linear-gradient(135deg, #0b1628 0%, #111827 100%)', display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 700, color: '#00d5ff', letterSpacing: 1 }}>
            LIVE THIS WEEK · {getWeeklySprintMeta().endsInLabel.toUpperCase()}
          </span>
          <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#6ee7b7' }}>
            Top-10 Recognition Badge
          </span>
        </div>
        <div style={{ fontSize: 19, fontWeight: 800, color: '#f4f7fb' }}>{getWeeklySprintMeta().title}</div>
        <div style={{ fontSize: 13, color: '#94a3b8' }}>
          {getWeeklySprintMeta().subtitle} Fairness rules: 5 focused challenges · ranked by difficulty weight, completion quality &amp; tie-break time.
        </div>
      </div>

      <div className="eco-card" style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <label style={{ display: 'grid', gap: 5, fontSize: 12, color: '#94a8c4', fontFamily: 'monospace' }}>
            QUIZ TITLE
            <input
              type="text"
              maxLength={80}
              value={title}
              onChange={e => setTitle(e.target.value)}
              style={{ padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13.5 }}
            />
          </label>
          <label style={{ display: 'grid', gap: 5, fontSize: 12, color: '#94a8c4', fontFamily: 'monospace' }}>
            COLLEGE / SQUAD TAG (OPTIONAL)
            <input
              type="text"
              maxLength={48}
              value={squad}
              onChange={e => setSquad(e.target.value)}
              placeholder="e.g. CET Bhubaneswar"
              style={{ padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13.5 }}
            />
          </label>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 14 }}>
        {questions.map((item, qIdx) => (
          <div key={qIdx} className="eco-card" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#ff5d73', fontWeight: 700 }}>QUESTION {qIdx + 1}</span>
              {questions.length > MIN_Q && (
                <button type="button" className="text-button" onClick={() => removeQuestion(qIdx)} style={{ color: '#fda4af' }}>
                  <Trash2 size={13} /> Remove
                </button>
              )}
            </div>
            <input
              type="text"
              maxLength={220}
              value={item.q}
              onChange={e => updateQuestionText(qIdx, e.target.value)}
              placeholder="Write your question prompt…"
              style={{ padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13.5 }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
              {item.options.map((opt, oIdx) => (
                <div key={oIdx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name={`correct-${qIdx}`}
                    checked={item.correct === oIdx}
                    onChange={() => updateCorrect(qIdx, oIdx)}
                    aria-label={`Mark option ${oIdx + 1} correct`}
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={opt}
                    onChange={e => updateOption(qIdx, oIdx, e.target.value)}
                    placeholder={`Option ${oIdx + 1}`}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      background: '#060a13',
                      border: `1px solid ${item.correct === oIdx ? '#10b981' : 'var(--line)'}`,
                      color: '#fff',
                      fontSize: 13,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {builderErr && <div className="form-error" role="alert" style={{ marginTop: 14 }}>{builderErr}</div>}

      <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <button type="button" className="button button-small button-outline" disabled={questions.length >= MAX_Q} onClick={addQuestion}>
          <Plus size={14} /> Add Question ({questions.length}/{MAX_Q})
        </button>
        <button type="button" className="button button-red" onClick={buildShareLink}>
          <Share2 size={14} /> Generate Shareable Link
        </button>
      </div>

      {shareUrl && (
        <div className="eco-card" style={{ marginTop: 18, border: '1px solid rgba(56,189,248,0.4)', display: 'grid', gap: 10 }}>
          <div style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#7dd3fc' }}>
            SHAREABLE QUIZ LINK ({shareUrl.length} chars)
          </div>
          <input
            type="text"
            readOnly
            value={shareUrl}
            style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#e2e8f0', fontFamily: 'monospace', fontSize: 12 }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="button button-small button-blue" onClick={() => void copyLink()}>
              <Copy size={13} /> {copied ? 'Copied!' : 'Copy Quiz Link'}
            </button>
            <button type="button" className="button button-small button-outline" onClick={() => setSearchParams({ quiz: new URL(shareUrl).searchParams.get('quiz') ?? '' })}>
              Preview &amp; Take Quiz
            </button>
          </div>
        </div>
      )}
      <CampusEventKit defaultSquad={squad} quizUrl={shareUrl} />
    </div>
  )
}

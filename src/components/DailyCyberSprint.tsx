import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Copy, Share2, XCircle, Zap } from 'lucide-react'
import { FlexCardModal } from './FlexCardModal'

type SprintQ = {
  topic: string
  q: string
  options: [string, string, string, string]
  correct: number
  why: string
}

const SPRINT_BANK: SprintQ[] = [
  { topic: 'Cybersecurity', q: 'Which HTTP header enforces HTTPS-only browser connections?', options: ['Strict-Transport-Security', 'X-Powered-By', 'ETag', 'Accept-Encoding'], correct: 0, why: 'HSTS tells browsers to connect strictly over HTTPS.' },
  { topic: 'Cybersecurity', q: 'Which cookie flag blocks JavaScript access via document.cookie?', options: ['Path', 'Domain', 'HttpOnly', 'Max-Age'], correct: 2, why: 'HttpOnly mitigates session theft via XSS.' },
  { topic: 'Cybersecurity', q: 'SHA-256 checksums primarily protect which CIA pillar?', options: ['Availability', 'Integrity', 'Confidentiality', 'Latency'], correct: 1, why: 'Hashes detect unauthorized tampering with data.' },
  { topic: 'Cybersecurity', q: 'Which control best stops SQL injection at the query layer?', options: ['Base64 encoding', 'Client-side length limit', 'Parameterized queries', 'Hiding table names'], correct: 2, why: 'Prepared statements separate SQL syntax from user data.' },
  { topic: 'Cybersecurity', q: 'What does MFA stand for?', options: ['Multi-Factor Authentication', 'Managed Firewall Access', 'Manual File Audit', 'Memory Frame Allocation'], correct: 0, why: 'MFA combines two or more independent proof factors.' },
  { topic: 'Python', q: 'What does `print(7 // 2)` output in Python?', options: ['3.5', '3', '4', '1'], correct: 1, why: '`//` performs integer floor division.' },
  { topic: 'Python', q: 'Which built-in Python type is immutable?', options: ['list', 'dict', 'set', 'tuple'], correct: 3, why: 'Tuples cannot be modified after creation.' },
  { topic: 'Python', q: 'What does `type({})` return in Python?', options: ['<class \'set\'>', '<class \'dict\'>', '<class \'list\'>', '<class \'tuple\'>'], correct: 1, why: 'Empty braces create a dictionary; use `set()` for an empty set.' },
  { topic: 'Python', q: 'What is `len("salticor")`?', options: ['7', '8', '9', '6'], correct: 1, why: '`"salticor"` has 8 characters.' },
  { topic: 'Python', q: 'Which keyword exits a Python loop immediately?', options: ['pass', 'continue', 'break', 'skip'], correct: 2, why: '`break` terminates the enclosing loop.' },
  { topic: 'C', q: 'What does `printf("%d", 9 % 4);` print in C?', options: ['2', '1', '2.25', '4'], correct: 1, why: 'Modulo `%` returns the remainder 1.' },
  { topic: 'C', q: 'Which character terminates every C string?', options: ["'\\n'", "'\\0'", "'\\t'", "'.'"], correct: 1, why: 'C strings end with the null byte `\\0`.' },
  { topic: 'C', q: 'If `int` is 4 bytes, what is `sizeof(int[5])`?', options: ['5', '9', '20', '4'], correct: 2, why: '5 integers × 4 bytes each = 20 bytes.' },
  { topic: 'C', q: 'Which operator returns the memory address of a variable?', options: ['*', '&', '->', '#'], correct: 1, why: '`&x` yields the address of `x`.' },
  { topic: 'C', q: 'Which function releases memory allocated by `malloc`?', options: ['delete()', 'clear()', 'free()', 'release()'], correct: 2, why: 'Always pair `malloc()` with `free()`.' },
  { topic: 'DSA', q: 'Worst-case time complexity of binary search on a sorted array?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], correct: 1, why: 'Each step halves the remaining search space.' },
  { topic: 'DSA', q: 'Average lookup time in a hash table?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'], correct: 0, why: 'Hashing maps keys directly to buckets in O(1) average.' },
  { topic: 'DSA', q: 'Which data structure follows LIFO order?', options: ['Queue', 'Heap', 'Stack', 'Graph'], correct: 2, why: 'Stacks push and pop from the same end (Last-In, First-Out).' },
  { topic: 'DSA', q: 'How many edges exist in any tree with 10 nodes?', options: ['10', '9', '11', '45'], correct: 1, why: 'A tree with V nodes always has V − 1 edges.' },
  { topic: 'DSA', q: 'How many contiguous subarrays exist in an array of length 4?', options: ['4', '8', '10', '16'], correct: 2, why: 'Formula: n(n+1)/2 = 4×5/2 = 10.' },
  { topic: 'Linux', q: 'What symbolic permission matches `chmod 600`?', options: ['rw-r--r--', 'rwxr-xr-x', 'rw-------', 'r--------'], correct: 2, why: '6 = rw-, 0 = ---, 0 = --- (owner read/write only).' },
  { topic: 'Linux', q: 'Which default port is used by SSH?', options: ['21', '22', '53', '443'], correct: 1, why: 'SSH listens on TCP port 22 by default.' },
  { topic: 'Linux', q: 'Which command displays the current working directory?', options: ['ls', 'cd', 'pwd', 'whoami'], correct: 2, why: '`pwd` prints the working directory path.' },
  { topic: 'Linux', q: 'Which flag makes `grep` case-insensitive?', options: ['-r', '-i', '-n', '-c'], correct: 1, why: '`grep -i` ignores letter casing.' },
  { topic: 'Linux', q: 'Which default port is used by DNS?', options: ['25', '53', '80', '110'], correct: 1, why: 'DNS uses port 53 (UDP/TCP).' },
  { topic: 'SQL', q: 'Which clause filters aggregated groups after `GROUP BY`?', options: ['WHERE', 'HAVING', 'LIMIT', 'ORDER BY'], correct: 1, why: '`WHERE` filters rows; `HAVING` filters grouped aggregates.' },
  { topic: 'SQL', q: 'What does `COUNT(col)` do with NULL values?', options: ['Counts them as 0', 'Ignores them', 'Throws an error', 'Doubles them'], correct: 1, why: '`COUNT(col)` counts only non-NULL values.' },
  { topic: 'SQL', q: 'Which JOIN returns all rows from the left table?', options: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'SELF JOIN'], correct: 1, why: '`LEFT JOIN` keeps every row from the left table.' },
  { topic: 'SQL', q: 'Table A has 3 rows, B has 4 rows. How many rows in `A CROSS JOIN B`?', options: ['7', '12', '4', '3'], correct: 1, why: 'Cartesian product yields 3 × 4 = 12 rows.' },
  { topic: 'SQL', q: 'Which window function ranks ties without leaving gaps?', options: ['RANK()', 'ROW_NUMBER()', 'DENSE_RANK()', 'NTILE()'], correct: 2, why: '`DENSE_RANK()` assigns consecutive ranks after ties.' },
]

const STORAGE_KEY = 'salticor_daily_sprint_v1'
const STREAK_KEY = 'salticor_daily_streak_v1'

type StreakState = { lastDate: string; count: number }

function getYesterdayIstKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() - 86400000))
  } catch {
    return new Date(Date.now() - 86400000).toISOString().slice(0, 10)
  }
}

function loadStreak(): StreakState {
  try {
    const raw = localStorage.getItem(STREAK_KEY)
    if (!raw) return { lastDate: '', count: 0 }
    const p = JSON.parse(raw) as Partial<StreakState>
    return {
      lastDate: typeof p.lastDate === 'string' ? p.lastDate : '',
      count: typeof p.count === 'number' && Number.isFinite(p.count) ? Math.max(0, Math.floor(p.count)) : 0,
    }
  } catch {
    return { lastDate: '', count: 0 }
  }
}

function getIstDateKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

function pickDailyQuestions(dateKey: string): SprintQ[] {
  let seed = 2166136261 >>> 0
  for (let i = 0; i < dateKey.length; i++) {
    seed ^= dateKey.charCodeAt(i)
    seed = Math.imul(seed, 16777619) >>> 0
  }
  const indices: number[] = []
  let step = seed
  while (indices.length < 3) {
    step = (Math.imul(step, 1664525) + 1013904223) >>> 0
    const idx = step % SPRINT_BANK.length
    if (!indices.includes(idx)) indices.push(idx)
  }
  return indices.map(i => SPRINT_BANK[i])
}

type SavedSprint = {
  date: string
  answers: number[]
  score: number
}

function loadToday(dateKey: string): SavedSprint | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<SavedSprint>
    if (p.date === dateKey && Array.isArray(p.answers) && p.answers.length === 3 && typeof p.score === 'number') {
      return { date: dateKey, answers: p.answers, score: p.score }
    }
    return null
  } catch {
    return null
  }
}

export function DailyCyberSprint() {
  const dateKey = useMemo(getIstDateKey, [])
  const questions = useMemo(() => pickDailyQuestions(dateKey), [dateKey])
  const [saved, setSaved] = useState<SavedSprint | null>(() => loadToday(dateKey))
  const [streak, setStreak] = useState<StreakState>(() => loadStreak())
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<number[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [showFlex, setShowFlex] = useState(false)

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://salticor-website.uttakaladeba-codes.workers.dev'
  const currentQ = questions[step]
  const done = saved !== null
  const finalScore = saved?.score ?? 0
  const shareText = `I just scored ${finalScore}/3 on Today's SALTICOR Cyber Sprint! Beat me: ${origin}/`

  const chooseOption = (idx: number) => {
    if (picked !== null || done) return
    setPicked(idx)
  }

  const nextQuestion = () => {
    if (picked === null) return
    const nextAns = [...answers, picked]
    if (nextAns.length === 3) {
      const score = nextAns.reduce((acc, a, i) => acc + (a === questions[i].correct ? 1 : 0), 0)
      const record: SavedSprint = { date: dateKey, answers: nextAns, score }
      setSaved(record)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(record))
        const prev = loadStreak()
        const yesterday = getYesterdayIstKey()
        const nextCount = prev.lastDate === dateKey ? prev.count : prev.lastDate === yesterday ? prev.count + 1 : 1
        const nextStreak: StreakState = { lastDate: dateKey, count: nextCount }
        setStreak(nextStreak)
        localStorage.setItem(STREAK_KEY, JSON.stringify(nextStreak))
      } catch {
        // Ignore storage quota errors
      }
      return
    }
    setAnswers(nextAns)
    setStep(s => s + 1)
    setPicked(null)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="cyber-section" style={{ paddingTop: 26, paddingBottom: 26 }}>
      <div className="wrap">
        <div
          style={{
            maxWidth: 780,
            margin: '0 auto',
            padding: 'clamp(18px, 4vw, 28px)',
            background: '#0e1014',
            border: '1px solid rgba(255,255,255,0.09)',
            borderRadius: 14,
            display: 'grid',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Zap size={16} color="#e11d48" />
              <span style={{ fontSize: 15, fontWeight: 700, color: '#f4f4f5' }}>Today&apos;s 3-Question Cyber Sprint</span>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: 11.5 }}>
              {streak.count > 0 && (
                <span style={{ padding: '3px 8px', borderRadius: 6, background: 'rgba(245,158,11,0.16)', border: '1px solid rgba(251,191,36,0.4)', color: '#fde68a', fontWeight: 700 }}>
                  🔥 {streak.count}-Day Streak
                </span>
              )}
              <span style={{ padding: '3px 8px', borderRadius: 6, background: '#14171d', border: '1px solid rgba(255,255,255,0.09)', color: '#a1a1aa' }}>
                {dateKey} IST
              </span>
              {!done && (
                <span style={{ padding: '3px 8px', borderRadius: 6, background: 'rgba(225,29,72,0.14)', border: '1px solid rgba(225,29,72,0.35)', color: '#fda4af' }}>
                  Q{step + 1} / 3
                </span>
              )}
            </div>
          </div>

          {done ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 16, background: '#14171d', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#a1a1aa' }}>Today&apos;s Sprint Complete</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: finalScore === 3 ? '#10b981' : '#f4f4f5', marginTop: 2 }}>
                    {finalScore} / 3
                  </div>
                </div>
                <Link
                  to="/join"
                  className="button button-small button-red"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Join to Save XP <ArrowRight size={14} />
                </Link>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowFlex(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 8, background: 'rgba(225,29,72,0.16)', border: '1px solid rgba(225,29,72,0.45)', color: '#fda4af', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                >
                  <Share2 size={13} /> Flex Card / Share
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 8, background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.38)', color: '#6ee7b7', fontSize: 12.5, textDecoration: 'none' }}
                >
                  <Share2 size={13} /> Share on WhatsApp
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${origin}/`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 8, background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.38)', color: '#7dd3fc', fontSize: 12.5, textDecoration: 'none' }}
                >
                  <Share2 size={13} /> Share on LinkedIn
                </a>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 8, background: '#14171d', border: '1px solid rgba(255,255,255,0.12)', color: '#e4e4e7', fontSize: 12.5, cursor: 'pointer' }}
                >
                  <Copy size={13} /> {copied ? 'Copied!' : 'Copy Challenge Link'}
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ fontSize: 11.5, fontFamily: 'JetBrains Mono, monospace', color: '#71717a' }}>{currentQ.topic}</div>
              <div style={{ fontSize: 16.5, fontWeight: 600, color: '#f4f4f5', lineHeight: 1.45 }}>{currentQ.q}</div>

              <div style={{ display: 'grid', gap: 8 }}>
                {currentQ.options.map((opt, idx) => {
                  const answered = picked !== null
                  const isRight = idx === currentQ.correct
                  const isPicked = idx === picked
                  const bg = answered && isRight ? 'rgba(16,185,129,0.14)' : answered && isPicked ? 'rgba(225,29,72,0.14)' : '#14171d'
                  const border = answered && isRight ? 'rgba(16,185,129,0.5)' : answered && isPicked ? 'rgba(225,29,72,0.5)' : 'rgba(255,255,255,0.09)'
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => chooseOption(idx)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '11px 14px',
                        borderRadius: 8,
                        background: bg,
                        border: `1px solid ${border}`,
                        color: '#f4f4f5',
                        fontSize: 13.5,
                        cursor: answered ? 'default' : 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <span>{opt}</span>
                      {answered && isRight && <CheckCircle2 size={16} color="#10b981" />}
                      {answered && isPicked && !isRight && <XCircle size={16} color="#e11d48" />}
                    </button>
                  )
                })}
              </div>

              {picked !== null && (
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 8, background: '#14171d', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <span style={{ fontSize: 13, color: picked === currentQ.correct ? '#6ee7b7' : '#fda4af' }}>
                    {picked === currentQ.correct ? 'Correct — ' : 'Not quite — '}
                    <span style={{ color: '#d4d4d8' }}>{currentQ.why}</span>
                  </span>
                  <button
                    type="button"
                    onClick={nextQuestion}
                    className="button button-small button-red"
                  >
                    {step === 2 ? 'See Score' : 'Next Question'} <ArrowRight size={13} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showFlex && (
        <FlexCardModal
          payload={{
            title: `Daily Cyber Sprint · ${finalScore}/3`,
            subtitle: `${dateKey} IST Challenge`,
            metricLabel: 'Sprint Score',
            metricValue: `${finalScore} / 3`,
            accent: finalScore === 3 ? '#10b981' : '#e11d48',
          }}
          onClose={() => setShowFlex(false)}
        />
      )}
    </section>
  )
}

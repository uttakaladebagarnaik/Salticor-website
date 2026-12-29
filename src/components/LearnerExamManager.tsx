import { useEffect, useState } from 'react'
import { Check, Edit2, Loader2, Plus, Save, Sparkles, Trash2, X } from 'lucide-react'
import { supabase } from '../supabase'
import { getApiBase } from '../lib/api'

type QuestionType = 'mcq' | 'theory' | 'terminal'
type SandboxKind = 'linux' | 'sql' | 'python' | 'js'

type ExamConfigRow = {
  id: string
  department: string
  title: string
  question_count: number
  duration_minutes: number
  pass_percentage: number
  max_violations: number
  is_published: boolean
}

type QuestionRow = {
  id: string
  department: string
  question_type?: QuestionType
  question_text: string
  options: string[] | null
  correct_option_index: number | null
  expected_keywords?: string[] | null
  min_keywords_match?: number | null
  terminal_prompt?: string | null
  sandbox_kind?: SandboxKind | null
  expected_command_pattern?: string | null
  difficulty: string
  is_enabled: boolean
}

type AttemptRow = {
  id: string
  learner_id: string
  department: string
  score_percentage: number | null
  correct_count: number | null
  total_questions: number
  passed: boolean
  status: string
  violation_count: number
  started_at: string
  submitted_at: string | null
  assessment_certificate_id: string | null
}

const EMPTY_OPTIONS = ['', '', '', '']

export function LearnerExamManager() {
  const [exams, setExams] = useState<ExamConfigRow[]>([])
  const [selectedDept, setSelectedDept] = useState<string>('cybersecurity')
  const [questions, setQuestions] = useState<QuestionRow[]>([])
  const [attempts, setAttempts] = useState<AttemptRow[]>([])
  const [loading, setLoading] = useState(true)
  const [migrationMissing, setMigrationMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Question editor state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [qType, setQType] = useState<QuestionType>('mcq')
  const [qText, setQText] = useState('')
  const [qOptions, setQOptions] = useState<string[]>([...EMPTY_OPTIONS])
  const [qCorrect, setQCorrect] = useState<number>(0)
  const [qKeywords, setQKeywords] = useState('')
  const [qMinMatch, setQMinMatch] = useState(1)
  const [qPrompt, setQPrompt] = useState('salticor@exam:~$')
  const [qSandbox, setQSandbox] = useState<SandboxKind>('linux')
  const [qPattern, setQPattern] = useState('')
  const [qDifficulty, setQDifficulty] = useState('basic')

  // AI Question Generator state
  const [aiType, setAiType] = useState<QuestionType | 'mixed'>('mixed')
  const [aiDifficulty, setAiDifficulty] = useState('basic')
  const [aiCount, setAiCount] = useState(5)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNotice, setAiNotice] = useState('')

  const loadAll = async () => {
    if (!supabase) {
      setErrorMsg('Supabase is not connected.')
      setLoading(false)
      return
    }
    setLoading(true)
    setErrorMsg('')
    const [examRes, qRes, attRes] = await Promise.all([
      supabase.from('learner_exams').select('*').order('department'),
      supabase.from('exam_questions').select('*').order('created_at', { ascending: false }),
      supabase
        .from('learner_exam_attempts')
        .select('id,learner_id,department,score_percentage,correct_count,total_questions,passed,status,violation_count,started_at,submitted_at,assessment_certificate_id')
        .order('started_at', { ascending: false })
        .limit(50),
    ])

    if (examRes.error) {
      if (examRes.error.code === '42P01' || examRes.error.code === 'PGRST205') {
        setMigrationMissing(true)
      } else {
        setErrorMsg(`Failed to load exams: ${examRes.error.message}`)
      }
    } else {
      setMigrationMissing(false)
      const rows = (examRes.data as ExamConfigRow[]) ?? []
      setExams(rows)
      if (rows.length > 0 && !rows.some(r => r.department === selectedDept)) {
        setSelectedDept(rows[0].department)
      }
    }

    if (!qRes.error && qRes.data) setQuestions(qRes.data as QuestionRow[])
    if (!attRes.error && attRes.data) setAttempts(attRes.data as AttemptRow[])
    setLoading(false)
  }

  useEffect(() => {
    void loadAll()
  }, [])

  const currentExam = exams.find(e => e.department === selectedDept) ?? null
  const deptQuestions = questions.filter(q => q.department === selectedDept)

  const updateExamConfig = async (patch: Partial<ExamConfigRow>) => {
    if (!supabase || !currentExam) return
    setSaving(true)
    setErrorMsg('')
    setMessage('')
    try {
      const { error } = await supabase.from('learner_exams').update(patch).eq('id', currentExam.id)
      if (error) {
        setErrorMsg(error.message)
        return
      }
      setMessage(`Updated settings for ${currentExam.title}.`)
      await loadAll()
    } finally {
      setSaving(false)
    }
  }

  const resetQuestionForm = () => {
    setEditingId(null)
    setQType('mcq')
    setQText('')
    setQOptions([...EMPTY_OPTIONS])
    setQCorrect(0)
    setQKeywords('')
    setQMinMatch(1)
    setQPrompt('salticor@exam:~$')
    setQSandbox('linux')
    setQPattern('')
    setQDifficulty('basic')
  }

  const saveQuestion = async () => {
    if (!supabase) return
    const cleanText = qText.trim()
    if (cleanText.length < 5) {
      setErrorMsg('Question text must be at least 5 characters.')
      return
    }
    const payload: Record<string, unknown> = {
      department: selectedDept,
      question_type: qType,
      question_text: cleanText,
      difficulty: qDifficulty,
    }
    if (qType === 'mcq') {
      const cleanOpts = qOptions.map(o => o.trim())
      if (cleanOpts.some(o => !o)) {
        setErrorMsg('All 4 options are required for MCQ questions.')
        return
      }
      payload.options = cleanOpts
      payload.correct_option_index = qCorrect
    } else if (qType === 'theory') {
      const kws = qKeywords.split(',').map(k => k.trim().toLowerCase()).filter(Boolean)
      if (kws.length === 0) {
        setErrorMsg('Provide at least one concept keyword for server-side theory grading.')
        return
      }
      payload.options = null
      payload.correct_option_index = null
      payload.expected_keywords = kws
      payload.min_keywords_match = Math.min(kws.length, Math.max(1, qMinMatch))
    } else {
      const pat = qPattern.trim().toLowerCase()
      const kws = qKeywords.split(',').map(k => k.trim().toLowerCase()).filter(Boolean)
      if (!pat && kws.length === 0) {
        setErrorMsg('Provide an expected command pattern or keywords for terminal grading.')
        return
      }
      payload.options = null
      payload.correct_option_index = null
      payload.terminal_prompt = qPrompt.trim() || 'salticor@exam:~$'
      payload.sandbox_kind = qSandbox
      payload.expected_command_pattern = pat || kws[0]
      payload.expected_keywords = kws
      payload.min_keywords_match = Math.max(1, qMinMatch)
    }

    setSaving(true)
    setErrorMsg('')
    setMessage('')
    try {
      const { error } = editingId
        ? await supabase.from('exam_questions').update(payload).eq('id', editingId)
        : await supabase.from('exam_questions').insert(payload)
      if (error) {
        setErrorMsg(error.message)
        return
      }
      setMessage(editingId ? 'Question updated.' : `${qType.toUpperCase()} question added to bank.`)
      resetQuestionForm()
      await loadAll()
    } finally {
      setSaving(false)
    }
  }

  const handleGenerateAi = async () => {
    if (!supabase) return
    const apiBase = getApiBase()
    if (!apiBase) {
      setAiNotice('VITE_API_URL is not configured. Configure the Cloudflare Worker API to use AI generation.')
      return
    }
    setAiBusy(true)
    setAiNotice('')
    setErrorMsg('')
    setMessage('')
    try {
      const { data: sess } = await supabase.auth.getSession()
      const jwt = sess.session?.access_token
      if (!jwt) {
        setErrorMsg('Founder session expired. Please sign in again.')
        return
      }
      const res = await fetch(`${apiBase}/api/admin/generate-exam-questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({
          department: selectedDept,
          difficulty: aiDifficulty,
          question_type: aiType,
          count: aiCount,
        }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        ai_status?: string
        message?: string
        error?: string
        questions?: Array<Record<string, unknown>>
      }
      if (json.ai_status === 'not_configured') {
        setAiNotice(json.message ?? 'GEMINI_API_KEY is not configured in Cloudflare Worker secrets yet.')
        return
      }
      if (!res.ok || !json.ok || !Array.isArray(json.questions)) {
        setErrorMsg(json.error ?? json.message ?? 'AI generation failed.')
        return
      }
      if (json.questions.length === 0) {
        setAiNotice('AI returned 0 valid questions. Try again or adjust parameters.')
        return
      }
      const { error: insErr } = await supabase.from('exam_questions').insert(json.questions)
      if (insErr) {
        setErrorMsg(`Generated questions could not be saved: ${insErr.message}`)
        return
      }
      setMessage(`Generated & added ${json.questions.length} ${aiDifficulty} question(s) to ${selectedDept}.`)
      await loadAll()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error during AI generation.')
    } finally {
      setAiBusy(false)
    }
  }

  const toggleQuestion = async (q: QuestionRow) => {
    if (!supabase) return
    const { error } = await supabase.from('exam_questions').update({ is_enabled: !q.is_enabled }).eq('id', q.id)
    if (error) setErrorMsg(error.message)
    else await loadAll()
  }

  const deleteQuestion = async (id: string) => {
    if (!supabase) return
    const { error } = await supabase.from('exam_questions').delete().eq('id', id)
    if (error) setErrorMsg(error.message)
    else {
      setMessage('Question deleted.')
      await loadAll()
    }
  }

  return (
    <div className="eco-panel-stack">
      {migrationMissing && (
        <div className="form-error" role="alert">
          Exam tables are not yet applied in Supabase. Review and execute{' '}
          <code>202612290001_learner_exams.sql</code> and <code>202612290002_learner_exam_types_and_terminal.sql</code>{' '}
          in the Supabase SQL Editor.
        </div>
      )}

      {errorMsg && <div className="form-error" role="alert">{errorMsg}</div>}
      {message && (
        <div className="success-inline" role="status">
          <Check size={14} /> {message}
        </div>
      )}

      {/* Department Exam Settings */}
      <div className="eco-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="panel-label" style={{ margin: 0 }}>DEPARTMENT EXAM SETTINGS</span>
          <select
            value={selectedDept}
            onChange={e => setSelectedDept(e.target.value)}
            style={{ padding: '7px 12px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
          >
            {exams.map(ex => (
              <option key={ex.id} value={ex.department}>
                {ex.department} — {ex.is_published ? 'PUBLISHED' : 'DRAFT'}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="loading-state">Loading exam configurations…</div>
        ) : currentExam ? (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="form-grid">
              <label className="form-field">
                <span>Exam Title</span>
                <input value={currentExam.title} onChange={e => setExams(prev => prev.map(x => (x.id === currentExam.id ? { ...x, title: e.target.value } : x)))} />
              </label>
              <label className="form-field">
                <span>Question Count</span>
                <input type="number" min={1} max={100} value={currentExam.question_count} onChange={e => setExams(prev => prev.map(x => (x.id === currentExam.id ? { ...x, question_count: Number(e.target.value) || 1 } : x)))} />
              </label>
              <label className="form-field">
                <span>Duration (minutes)</span>
                <input type="number" min={1} max={180} value={currentExam.duration_minutes} onChange={e => setExams(prev => prev.map(x => (x.id === currentExam.id ? { ...x, duration_minutes: Number(e.target.value) || 1 } : x)))} />
              </label>
              <label className="form-field">
                <span>Pass Percentage (%)</span>
                <input type="number" min={1} max={100} value={currentExam.pass_percentage} onChange={e => setExams(prev => prev.map(x => (x.id === currentExam.id ? { ...x, pass_percentage: Number(e.target.value) || 70 } : x)))} />
              </label>
              <label className="form-field">
                <span>Max Violations</span>
                <input type="number" min={1} max={10} value={currentExam.max_violations} onChange={e => setExams(prev => prev.map(x => (x.id === currentExam.id ? { ...x, max_violations: Number(e.target.value) || 3 } : x)))} />
              </label>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                disabled={saving}
                className="button button-small button-blue"
                onClick={() =>
                  void updateExamConfig({
                    title: currentExam.title,
                    question_count: currentExam.question_count,
                    duration_minutes: currentExam.duration_minutes,
                    pass_percentage: currentExam.pass_percentage,
                    max_violations: currentExam.max_violations,
                  })
                }
              >
                <Save size={14} /> Save Settings
              </button>
              <button
                type="button"
                disabled={saving}
                className={`button button-small ${currentExam.is_published ? 'button-outline' : 'button-red'}`}
                onClick={() => void updateExamConfig({ is_published: !currentExam.is_published })}
              >
                {currentExam.is_published ? 'Unpublish Exam' : 'Publish Exam'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* AI Auto-Question Generator (₹0 Budget, Worker Secret) */}
      <div className="eco-card">
        <span className="panel-label" style={{ display: 'block', marginBottom: 10 }}>
          <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          AI QUESTION GENERATOR (FOUNDER-ONLY · ₹0 BUDGET)
        </span>
        <div className="form-grid" style={{ marginBottom: 12 }}>
          <label className="form-field">
            <span>Question Type</span>
            <select value={aiType} onChange={e => setAiType(e.target.value as QuestionType | 'mixed')}>
              <option value="mixed">Mixed (MCQ + Theory + Terminal)</option>
              <option value="mcq">MCQ Only</option>
              <option value="theory">Theory Only</option>
              <option value="terminal">Terminal Only</option>
            </select>
          </label>
          <label className="form-field">
            <span>Difficulty</span>
            <select value={aiDifficulty} onChange={e => setAiDifficulty(e.target.value)}>
              <option value="basic">Basic (Beginner-Friendly)</option>
              <option value="standard">Standard</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label className="form-field">
            <span>Count</span>
            <select value={aiCount} onChange={e => setAiCount(Number(e.target.value))}>
              <option value={5}>5 Questions</option>
              <option value={10}>10 Questions</option>
            </select>
          </label>
        </div>
        <button type="button" disabled={aiBusy || migrationMissing} className="button button-small button-red" onClick={() => void handleGenerateAi()}>
          {aiBusy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
          {aiBusy ? 'Generating…' : 'Generate & Add to Question Bank'}
        </button>
        {aiNotice && (
          <div style={{ marginTop: 10, padding: 10, background: '#060a13', border: '1px solid rgba(255,46,68,0.4)', fontSize: 12.5, color: '#d5e0ef' }}>
            {aiNotice}
          </div>
        )}
      </div>

      {/* Question Bank CRUD */}
      <div className="eco-card">
        <span className="panel-label" style={{ display: 'block', marginBottom: 12 }}>
          QUESTION BANK — {selectedDept.toUpperCase()} ({deptQuestions.length} questions)
        </span>

        <div style={{ display: 'grid', gap: 10, padding: 14, background: '#060a13', border: '1px solid var(--line)', marginBottom: 16 }}>
          <div className="form-grid">
            <label className="form-field">
              <span>Question Type</span>
              <select value={qType} onChange={e => setQType(e.target.value as QuestionType)}>
                <option value="mcq">MCQ (4 Options)</option>
                <option value="theory">Theory (Keyword Rubric)</option>
                <option value="terminal">Terminal (Sandboxed Command/Code)</option>
              </select>
            </label>
            <label className="form-field">
              <span>Difficulty</span>
              <select value={qDifficulty} onChange={e => setQDifficulty(e.target.value)}>
                <option value="basic">Basic</option>
                <option value="standard">Standard</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
          </div>

          <label className="form-field">
            <span>{editingId ? 'Edit Question Prompt' : 'Question Prompt'}</span>
            <textarea rows={2} value={qText} onChange={e => setQText(e.target.value)} placeholder="Enter question prompt…" />
          </label>

          {qType === 'mcq' && (
            <>
              <div className="form-grid">
                {qOptions.map((opt, idx) => (
                  <label key={idx} className="form-field">
                    <span>Option {idx + 1} {qCorrect === idx ? '(CORRECT)' : ''}</span>
                    <input
                      value={opt}
                      onChange={e => {
                        const next = [...qOptions]
                        next[idx] = e.target.value
                        setQOptions(next)
                      }}
                      placeholder={`Option ${idx + 1}`}
                    />
                  </label>
                ))}
              </div>
              <label style={{ fontSize: 12.5, color: '#c8d6e8' }}>
                Correct Option:{' '}
                <select value={qCorrect} onChange={e => setQCorrect(Number(e.target.value))} style={{ padding: '5px 8px', background: '#0c1220', border: '1px solid var(--line)', color: '#fff' }}>
                  <option value={0}>Option 1</option>
                  <option value={1}>Option 2</option>
                  <option value={2}>Option 3</option>
                  <option value={3}>Option 4</option>
                </select>
              </label>
            </>
          )}

          {qType === 'theory' && (
            <div className="form-grid">
              <label className="form-field">
                <span>Expected Rubric Keywords (comma-separated, server-only)</span>
                <input value={qKeywords} onChange={e => setQKeywords(e.target.value)} placeholder="phishing, link, verify, password" />
              </label>
              <label className="form-field">
                <span>Minimum Keyword Matches</span>
                <input type="number" min={1} max={10} value={qMinMatch} onChange={e => setQMinMatch(Number(e.target.value) || 1)} />
              </label>
            </div>
          )}

          {qType === 'terminal' && (
            <div className="form-grid">
              <label className="form-field">
                <span>Sandbox Environment</span>
                <select value={qSandbox} onChange={e => setQSandbox(e.target.value as SandboxKind)}>
                  <option value="linux">Linux Shell (Simulated)</option>
                  <option value="sql">SQL Console (Simulated)</option>
                  <option value="python">Python REPL (Simulated)</option>
                  <option value="js">JavaScript Console (Simulated)</option>
                </select>
              </label>
              <label className="form-field">
                <span>Terminal Prompt</span>
                <input value={qPrompt} onChange={e => setQPrompt(e.target.value)} placeholder="salticor@exam:~$" />
              </label>
              <label className="form-field">
                <span>Expected Command Pattern (server-only)</span>
                <input value={qPattern} onChange={e => setQPattern(e.target.value)} placeholder="whoami" />
              </label>
              <label className="form-field">
                <span>Extra Keywords (optional, comma-separated)</span>
                <input value={qKeywords} onChange={e => setQKeywords(e.target.value)} placeholder="select, from, learners" />
              </label>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" disabled={saving || migrationMissing} className="button button-small button-blue" onClick={() => void saveQuestion()}>
              {editingId ? <Save size={13} /> : <Plus size={13} />} {editingId ? 'Update Question' : 'Add Question'}
            </button>
            {editingId && (
              <button type="button" className="text-button" onClick={resetQuestionForm}>
                <X size={13} /> Cancel
              </button>
            )}
          </div>
        </div>

        {deptQuestions.length === 0 ? (
          <p className="dashboard-muted">No questions added for {selectedDept} yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {deptQuestions.map(q => {
              const qt = q.question_type ?? 'mcq'
              return (
                <div key={q.id} style={{ padding: 12, background: '#060a13', border: '1px solid var(--line)', display: 'grid', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                    <strong style={{ color: q.is_enabled ? '#fff' : '#6f84a0', fontSize: 13.5 }}>{q.question_text}</strong>
                    <span style={{ fontFamily: 'monospace', fontSize: 11, color: q.is_enabled ? '#eef3fa' : '#ff5d73' }}>
                      {qt.toUpperCase()} · {q.is_enabled ? 'ENABLED' : 'DISABLED'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#9bb2cf' }}>
                    {qt === 'mcq' && q.options && q.correct_option_index !== null
                      ? `Correct: ${q.options[q.correct_option_index]}`
                      : qt === 'theory'
                      ? `Rubric keywords: ${(q.expected_keywords ?? []).join(', ')} (min ${q.min_keywords_match ?? 1})`
                      : `Sandbox: ${q.sandbox_kind ?? 'linux'} · Expected: ${q.expected_command_pattern ?? ''}`}
                    {` · Difficulty: ${q.difficulty}`}
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => {
                        setEditingId(q.id)
                        setQType(qt)
                        setQText(q.question_text)
                        setQOptions(q.options ? [...q.options] : [...EMPTY_OPTIONS])
                        setQCorrect(q.correct_option_index ?? 0)
                        setQKeywords((q.expected_keywords ?? []).join(', '))
                        setQMinMatch(q.min_keywords_match ?? 1)
                        setQPrompt(q.terminal_prompt ?? 'salticor@exam:~$')
                        setQSandbox((q.sandbox_kind as SandboxKind) ?? 'linux')
                        setQPattern(q.expected_command_pattern ?? '')
                        setQDifficulty(q.difficulty)
                      }}
                    >
                      <Edit2 size={13} /> Edit
                    </button>
                    <button type="button" className="text-button" onClick={() => void toggleQuestion(q)}>
                      {q.is_enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button type="button" className="text-button" style={{ color: '#ff5d73' }} onClick={() => void deleteQuestion(q.id)}>
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Attempts & Violations Log */}
      <div className="eco-card">
        <span className="panel-label" style={{ display: 'block', marginBottom: 12 }}>
          ATTEMPTS &amp; VIOLATIONS LOG ({attempts.length})
        </span>
        {attempts.length === 0 ? (
          <p className="dashboard-muted">No exam attempts recorded yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {attempts.map(a => (
              <div className="audit-row" key={a.id}>
                <span>{new Date(a.started_at).toLocaleString()}</span>
                <b>{a.learner_id} · {a.department}</b>
                <small>
                  {a.score_percentage !== null ? `${a.score_percentage}%` : 'IN PROGRESS'} ·{' '}
                  {a.status === 'in_progress' ? 'IN PROGRESS' : a.passed ? 'PASSED' : 'NOT PASSED'} ·{' '}
                  Violations: {a.violation_count}
                  {a.assessment_certificate_id ? ` · ${a.assessment_certificate_id}` : ''}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

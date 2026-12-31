import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookMarked, Bug, Eye, EyeOff, Lightbulb } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { diagnoseError, type DoctorDiagnosis, type DoctorDomain } from '../lib/errorDoctor'
import { addMistakeEntry } from '../lib/mistakeNotebook'

const DOMAINS: DoctorDomain[] = [
  'Auto-Detect',
  'Web Dev',
  'Cybersecurity',
  'C / Python / DSA',
  'SQL / Data',
  'Linux / Git / Cloud',
]

export function ErrorDoctorPage() {
  const session = useMemo(readVerifiedLearner, [])
  const learnerId = session?.learnerId ?? null

  const [domain, setDomain] = useState<DoctorDomain>('Auto-Detect')
  const [errorMsg, setErrorMsg] = useState('')
  const [codeSnippet, setCodeSnippet] = useState('')
  const [hintFirst, setHintFirst] = useState(true)
  const [showSolution, setShowSolution] = useState(false)
  const [diagnosis, setDiagnosis] = useState<DoctorDiagnosis | null>(null)
  const [savedNotice, setSavedNotice] = useState('')

  const runDiagnosis = () => {
    if (!errorMsg.trim() && !codeSnippet.trim()) return
    const res = diagnoseError(errorMsg, codeSnippet, domain)
    setDiagnosis(res)
    setShowSolution(!hintFirst)
    setSavedNotice('')
  }

  const saveToNotebook = () => {
    if (!diagnosis) return
    addMistakeEntry(learnerId, {
      domain: diagnosis.detectedDomain,
      category: diagnosis.category,
      errorSummary: (errorMsg.trim() || codeSnippet.trim()).slice(0, 140),
      hint: diagnosis.hint,
      correctedCode: diagnosis.correctedCode,
      explanation: diagnosis.explanation,
    })
    setSavedNotice('Saved to your Mistake Notebook with 1 → 3 → 7 → 14 day spaced revision!')
  }

  return (
    <LearnerWorkspaceShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="sd-badge sd-badge-cyan">₹0 OFFLINE MULTI-DOMAIN DEBUGGER</span>
          <h1 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800 }}>
            Error Doctor
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8' }}>
            Paste any error message + broken snippet. Get a root-cause hint first, understand why, and save it to your spaced-revision Mistake Notebook.
          </p>
        </div>
        <Link to="/mistake-notebook" className="sd-btn sd-btn-secondary sd-btn-sm">
          <BookMarked size={14} /> Open Mistake Notebook
        </Link>
      </header>

      <div className="sd-card" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {DOMAINS.map(d => (
              <button
                key={d}
                type="button"
                className={`sd-btn sd-btn-sm ${domain === d ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
                onClick={() => setDomain(d)}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`sd-btn sd-btn-sm ${hintFirst ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
            onClick={() => setHintFirst(v => !v)}
          >
            <Lightbulb size={13} /> Hint-First: {hintFirst ? 'ON' : 'OFF'}
          </button>
        </div>

        <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 700, color: '#94a3b8' }}>
          ERROR MESSAGE
          <input
            className="sd-input sd-num"
            value={errorMsg}
            onChange={e => setErrorMsg(e.target.value)}
            placeholder="e.g. Cannot read properties of undefined (reading 'map') or aggregate functions are not allowed in WHERE"
          />
        </label>

        <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 700, color: '#94a3b8' }}>
          BROKEN CODE / QUERY / COMMAND (OPTIONAL)
          <textarea
            rows={5}
            className="sd-textarea sd-num"
            value={codeSnippet}
            onChange={e => setCodeSnippet(e.target.value)}
            placeholder="Paste your snippet here…"
            spellCheck={false}
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="sd-btn sd-btn-primary"
            disabled={!errorMsg.trim() && !codeSnippet.trim()}
            onClick={runDiagnosis}
          >
            <Bug size={14} /> Diagnose Error
          </button>
          <button
            type="button"
            className="sd-btn sd-btn-secondary sd-btn-sm"
            onClick={() => {
              setDomain('Auto-Detect')
              setErrorMsg('aggregate functions are not allowed in WHERE')
              setCodeSnippet('SELECT department, COUNT(*) FROM learners WHERE COUNT(*) >= 5 GROUP BY department;')
            }}
          >
            Try SQL Example
          </button>
          <button
            type="button"
            className="sd-btn sd-btn-secondary sd-btn-sm"
            onClick={() => {
              setDomain('Auto-Detect')
              setErrorMsg("TypeError: Cannot read properties of undefined (reading 'map')")
              setCodeSnippet('return items.map(item => <li>{item.name}</li>);')
            }}
          >
            Try React Example
          </button>
        </div>
      </div>

      {diagnosis && (
        <div className="sd-card" style={{ display: 'grid', gap: 14, borderColor: 'var(--sd-cyan-border)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center' }}>
              <span className="sd-badge sd-badge-cyan">{diagnosis.detectedDomain}</span>
              <span className="sd-badge sd-badge-amber">{diagnosis.category}</span>
            </div>
            <button type="button" className="sd-btn sd-btn-primary sd-btn-sm" onClick={saveToNotebook}>
              <BookMarked size={13} /> Save to Mistake Notebook
            </button>
          </div>

          {savedNotice && (
            <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.4)', color: '#6ee7b7', fontSize: 13 }}>
              {savedNotice}
            </div>
          )}

          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', fontSize: 13.5, lineHeight: 1.55 }}>
            <strong style={{ color: '#fde68a', display: 'block', marginBottom: 4 }}>Root-Cause Hint</strong>
            {diagnosis.hint}
          </div>

          <div>
            <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setShowSolution(v => !v)}>
              {showSolution ? <EyeOff size={13} /> : <Eye size={13} />}
              {showSolution ? 'Hide Corrected Code' : 'Show Corrected Code & Explanation'}
            </button>
          </div>

          {showSolution && (
            <div style={{ display: 'grid', gap: 10 }}>
              <pre className="sd-num" style={{ margin: 0, padding: 14, borderRadius: 10, background: '#080d18', border: '1px solid #253247', fontSize: 12.5, lineHeight: 1.55, overflowX: 'auto' }}>
                {diagnosis.correctedCode}
              </pre>
              <div style={{ fontSize: 13.5, color: '#cbd5e1', lineHeight: 1.55 }}>
                <strong>Why this works:</strong> {diagnosis.explanation}
              </div>
            </div>
          )}
        </div>
      )}
    </LearnerWorkspaceShell>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Globe, LogOut, ShieldCheck, WifiOff } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'
import { clearVerifiedLearner, readVerifiedLearner } from '../components/LearnerAccessGate'
import { applyLowDataMode, readLowDataMode } from '../lib/proofStore'

export function SettingsPage() {
  const navigate = useNavigate()
  const session = readVerifiedLearner()
  const [lowData, setLowData] = useState(() => readLowDataMode())
  const [lang, setLang] = useState<'en' | 'hinglish' | 'odia'>(() => {
    try {
      const s = localStorage.getItem('salticor_lang_pref')
      return s === 'hinglish' || s === 'odia' ? s : 'en'
    } catch {
      return 'en'
    }
  })
  const [msg, setMsg] = useState('')

  const toggleLowData = () => {
    const next = !lowData
    setLowData(next)
    applyLowDataMode(next)
    setMsg(`Low-Data Mode turned ${next ? 'ON' : 'OFF'}.`)
  }

  const pickLang = (code: 'en' | 'hinglish' | 'odia') => {
    setLang(code)
    try {
      localStorage.setItem('salticor_lang_pref', code)
    } catch {
      // ignore
    }
    setMsg(`Preferred hint language saved: ${code.toUpperCase()} (code & SQL syntax stay in English).`)
  }

  const clearSharedSession = () => {
    clearVerifiedLearner()
    try {
      if (session?.learnerId) {
        localStorage.removeItem(`salticor_cv_v1_${session.learnerId}`)
      }
    } catch {
      // ignore
    }
    setMsg('Local session cleared safely. Synced cloud records are untouched.')
    window.setTimeout(() => navigate('/'), 700)
  }

  return (
    <LearnerWorkspaceShell>
      <header>
        <span className="sd-badge sd-badge-cyan">LAB &amp; LOW-DATA FRIENDLY</span>
        <h1 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800 }}>
          Workspace Settings
        </h1>
        <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8' }}>
          Tune performance for slow mobile networks, choose your explanation language, and stay safe on shared college lab PCs.
        </p>
      </header>

      {msg && (
        <div className="sd-card" style={{ padding: '10px 14px', borderColor: 'rgba(16,185,129,0.45)', color: '#6ee7b7', fontSize: 13 }}>
          {msg}
        </div>
      )}

      <div className="sd-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'grid', gap: 4, maxWidth: 580 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 15 }}>
            <WifiOff size={16} color="#00d5ff" /> Low-Data Mode
          </div>
          <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>
            Disables non-essential animations, backdrop blurs, and heavy shadows for fast performance on low-end phones and weak connections.
          </p>
        </div>
        <button type="button" onClick={toggleLowData} className={`sd-btn ${lowData ? 'sd-btn-primary' : 'sd-btn-secondary'}`}>
          Low-Data: {lowData ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="sd-card" style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 15 }}>
          <Globe size={16} color="#8b5cf6" /> Preferred Hint Language
        </div>
        <p style={{ margin: 0, fontSize: 13, color: '#94a3b8' }}>
          Technical code, SQL, and API syntax always stay in original English format.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {([['en', 'English'], ['hinglish', 'Hinglish'], ['odia', 'Odia']] as const).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => pickLang(code)}
              className={`sd-btn sd-btn-sm ${lang === code ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="sd-card" style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 15 }}>
          <ShieldCheck size={16} color="#10b981" /> Shared Computer / College Lab PC Mode
        </div>
        <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', lineHeight: 1.55 }}>
          On shared lab PCs, use <strong>Quick Logout</strong> before leaving. Guest Practice never grants access to a real learner account, and you do not need repeated OTPs or mandatory app installs to access existing learner verification flows.
        </p>
        <button type="button" onClick={clearSharedSession} className="sd-btn sd-btn-secondary" style={{ width: 'fit-content', borderColor: 'rgba(244,63,94,0.45)', color: '#fda4af' }}>
          <LogOut size={14} /> Quick Logout &amp; Clear Local Session
        </button>
      </div>
    </LearnerWorkspaceShell>
  )
}

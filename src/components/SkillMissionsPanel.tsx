import { useMemo, useState } from 'react'
import { CheckCircle2, Lightbulb, Play, RotateCcw } from 'lucide-react'
import {
  evaluateSkillMission,
  SKILL_MISSIONS,
  type EvaluationResult,
  type MissionCategory,
  type SkillMission,
} from '../data/skillMissions'
import { recordVerifiedMission } from '../lib/proofStore'

const CATEGORIES: Array<'All' | MissionCategory> = [
  'All',
  'SQL Lab',
  'Debugging Lab',
  'Security Lab',
  'Web Lab',
  'Logic / DSA Lab',
  'Project Mission',
]

export function SkillMissionsPanel({
  learnerId,
  verifiedIds,
  onVerified,
  initialMissionId,
}: {
  learnerId?: string | null
  verifiedIds: string[]
  onVerified: (nextVerified: string[]) => void
  initialMissionId?: string
}) {
  const [cat, setCat] = useState<'All' | MissionCategory>('All')
  const [selectedId, setSelectedId] = useState(initialMissionId || SKILL_MISSIONS[0].id)
  const [code, setCode] = useState(() => {
    const m = SKILL_MISSIONS.find(x => x.id === (initialMissionId || SKILL_MISSIONS[0].id)) ?? SKILL_MISSIONS[0]
    return m.starterCode
  })
  const [explanation, setExplanation] = useState('')
  const [result, setResult] = useState<EvaluationResult | null>(null)
  const [hintStep, setHintStep] = useState(0)

  const langPref = useMemo(() => {
    try {
      const v = localStorage.getItem('salticor_lang_pref')
      return v === 'hinglish' || v === 'odia' ? v : 'en'
    } catch {
      return 'en'
    }
  }, [])

  const filtered = useMemo(
    () => (cat === 'All' ? SKILL_MISSIONS : SKILL_MISSIONS.filter(m => m.category === cat)),
    [cat],
  )

  const selected: SkillMission =
    filtered.find(m => m.id === selectedId) ?? filtered[0] ?? SKILL_MISSIONS[0]

  const pickMission = (m: SkillMission) => {
    setSelectedId(m.id)
    setCode(m.starterCode)
    setExplanation('')
    setResult(null)
    setHintStep(0)
  }

  const runCheck = () => {
    const evalRes = evaluateSkillMission(selected, code, explanation)
    setResult(evalRes)
    if (evalRes.status === 'Correct (Verified)') {
      const nextState = recordVerifiedMission(learnerId, selected.id)
      onVerified(nextState.verifiedMissions)
    }
  }

  const isVerified = verifiedIds.includes(selected.id)

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {CATEGORIES.map(c => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`sd-btn sd-btn-sm ${cat === c ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
          >
            {c}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, alignItems: 'start' }}>
        {/* Mission Picker List */}
        <div className="sd-card" style={{ padding: 10, display: 'grid', gap: 6, maxHeight: 540, overflowY: 'auto' }}>
          {filtered.map(m => {
            const done = verifiedIds.includes(m.id)
            const activeSel = m.id === selected.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => pickMission(m)}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: `1px solid ${activeSel ? 'var(--sd-cyan-border)' : 'transparent'}`,
                  background: activeSel ? 'var(--sd-cyan-soft)' : 'transparent',
                  color: '#f4f7fb',
                  cursor: 'pointer',
                  display: 'grid',
                  gap: 3,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                  <span>{done ? '✓ ' : ''}{m.title}</span>
                  {done && <CheckCircle2 size={14} color="#10b981" />}
                </div>
                <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  {m.category} · {m.difficulty} · {m.estimatedMin} min
                </div>
              </button>
            )
          })}
        </div>

        {/* Active Mission Editor */}
        <div className="sd-card" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                <span className="sd-badge sd-badge-cyan">{selected.category}</span>
                <span className="sd-badge">{selected.difficulty}</span>
                <span className="sd-badge">{selected.estimatedMin} min</span>
                {isVerified && <span className="sd-badge sd-badge-green">Verified</span>}
              </div>
              <h3 style={{ margin: 0, fontSize: 18 }}>{selected.title}</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#94a3b8' }}>{selected.goal}</p>
            </div>
          </div>

          <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 700, color: '#94a3b8' }}>
            1. PRACTICAL FIX ({selected.language.toUpperCase()})
            <textarea
              rows={6}
              className="sd-textarea sd-num"
              value={code}
              onChange={e => setCode(e.target.value)}
              spellCheck={false}
              style={{ lineHeight: 1.55 }}
            />
          </label>

          <label style={{ display: 'grid', gap: 6, fontSize: 12, fontWeight: 700, color: '#94a3b8' }}>
            2. WHY THIS FIX WORKS (Compulsory — min 20 chars)
            <textarea
              rows={2}
              className="sd-textarea"
              value={explanation}
              onChange={e => setExplanation(e.target.value)}
              placeholder="Explain clearly in your own words what caused the bug/risk and why your fix solves it…"
            />
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="sd-btn sd-btn-primary" onClick={runCheck}>
              <Play size={14} /> Evaluate Mission
            </button>
            <button
              type="button"
              className="sd-btn sd-btn-secondary"
              onClick={() => setHintStep(s => Math.min(2, s + 1))}
            >
              <Lightbulb size={14} /> Hint ({hintStep}/2)
            </button>
            <button
              type="button"
              className="sd-btn sd-btn-secondary"
              onClick={() => pickMission(selected)}
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>

          {hintStep > 0 && (
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', display: 'grid', gap: 6, fontSize: 13 }}>
              <div><strong>Hint 1:</strong> {selected.hints[0]}</div>
              {hintStep >= 2 && (
                <div>
                  <strong>Hint 2 ({langPref.toUpperCase()}):</strong>{' '}
                  {langPref === 'hinglish' ? selected.hintHinglish : langPref === 'odia' ? selected.hintOdia : selected.hints[1]}
                </div>
              )}
            </div>
          )}

          {result && (
            <div
              style={{
                padding: 13,
                borderRadius: 10,
                background:
                  result.status === 'Correct (Verified)'
                    ? 'rgba(16,185,129,0.14)'
                    : result.status === 'Partially Correct'
                    ? 'rgba(245,158,11,0.14)'
                    : 'rgba(244,63,94,0.14)',
                border: `1px solid ${
                  result.status === 'Correct (Verified)'
                    ? 'rgba(16,185,129,0.45)'
                    : result.status === 'Partially Correct'
                    ? 'rgba(245,158,11,0.45)'
                    : 'rgba(244,63,94,0.45)'
                }`,
                fontSize: 13.5,
                display: 'grid',
                gap: 4,
              }}
            >
              <strong>{result.status}</strong>
              <span style={{ color: '#e2e8f0' }}>{result.feedback}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

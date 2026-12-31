import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'
import { SkillMissionsPanel } from '../components/SkillMissionsPanel'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { SKILL_MISSIONS } from '../data/skillMissions'
import { loadProofState } from '../lib/proofStore'

export function MissionsPage() {
  const session = useMemo(readVerifiedLearner, [])
  const learnerId = session?.learnerId ?? null
  const [proof, setProof] = useState(() => loadProofState(learnerId))

  return (
    <LearnerWorkspaceShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="sd-badge sd-badge-cyan">ALL 6 TECHNICAL DOMAINS</span>
          <h1 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800 }}>
            Practical Skill Missions
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8' }}>
            18 hands-on debugging, SQL, security, web, DSA, and cloud labs — solve the fix and explain why it works to earn Verified status.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="sd-badge sd-badge-green sd-num">
            {proof.verifiedMissions.length} / {SKILL_MISSIONS.length} Verified
          </span>
          <Link to="/practice" className="sd-btn sd-btn-secondary sd-btn-sm">
            MCQ Practice Arena <ArrowRight size={13} />
          </Link>
        </div>
      </header>

      <SkillMissionsPanel
        learnerId={learnerId}
        verifiedIds={proof.verifiedMissions}
        onVerified={next => setProof(prev => ({ ...prev, verifiedMissions: next }))}
      />
    </LearnerWorkspaceShell>
  )
}

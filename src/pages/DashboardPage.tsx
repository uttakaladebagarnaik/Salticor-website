import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Award, ExternalLink, Flame, Target, Trophy, WifiOff } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'
import { ActivityHeatmap } from '../components/ActivityHeatmap'
import { SkillMissionsPanel } from '../components/SkillMissionsPanel'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { SKILL_MISSIONS } from '../data/skillMissions'
import { SKILL_PRACTICED_PREFIX, SKILL_VERIFIED_MISSIONS } from '../data/roadmaps'
import {
  applyLowDataMode,
  classifySkillTier,
  getWeeklySprintMeta,
  loadProofState,
  readLowDataMode,
} from '../lib/proofStore'

export function DashboardPage() {
  const session = useMemo(readVerifiedLearner, [])
  const learnerId = session?.learnerId ?? null
  const [proof, setProof] = useState(() => loadProofState(learnerId))
  const [lowData, setLowData] = useState(() => readLowDataMode())
  const [showMissions, setShowMissions] = useState(false)

  useEffect(() => {
    document.body.classList.toggle('low-data-mode', lowData)
  }, [lowData])

  const todayMission = useMemo(() => {
    return SKILL_MISSIONS.find(m => !proof.verifiedMissions.includes(m.id)) ?? SKILL_MISSIONS[0]
  }, [proof.verifiedMissions])

  const sprint = useMemo(() => getWeeklySprintMeta(), [])

  const skillRows = useMemo(() => {
    return Object.keys(SKILL_VERIFIED_MISSIONS).map(skill => {
      const tier = classifySkillTier(skill, proof, SKILL_VERIFIED_MISSIONS, SKILL_PRACTICED_PREFIX)
      const pct = tier === 'verified' ? 100 : tier === 'practiced' ? 58 : 18
      return { skill, tier, pct }
    })
  }, [proof])

  const verifiedSkillCount = skillRows.filter(s => s.tier === 'verified').length
  const profileHref = learnerId ? `/u/${learnerId}` : '/leaderboard'

  return (
    <LearnerWorkspaceShell>
      {/* Greeting Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Welcome back, {session?.name || 'Learner'}!
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#94a3b8' }}>
            BUILD SKILLS. PROVE YOURSELF. — Focus on one practical mission today.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="sd-badge sd-badge-amber sd-num">
            <Flame size={12} /> {proof.currentStreakDays}-Day Streak
          </span>
          <button
            type="button"
            className={`sd-btn sd-btn-sm ${lowData ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
            onClick={() => {
              const next = !lowData
              setLowData(next)
              applyLowDataMode(next)
            }}
          >
            <WifiOff size={13} /> Low-Data {lowData ? 'ON' : 'OFF'}
          </button>
        </div>
      </header>

      {/* Hero Action Card: Today's Single Recommended Mission */}
      <section className="sd-hero-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
          <div style={{ display: 'grid', gap: 8, maxWidth: 680 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center' }}>
              <span className="sd-badge sd-badge-cyan">TODAY&apos;S MISSION</span>
              <span className="sd-badge">{todayMission.category}</span>
              <span className="sd-badge">{todayMission.difficulty}</span>
              <span className="sd-badge sd-num">{todayMission.estimatedMin} min</span>
            </div>
            <h2 style={{ margin: 0, fontSize: 'clamp(1.25rem, 2.6vw, 1.65rem)', fontWeight: 800 }}>
              {todayMission.title}
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#cbd5e1', lineHeight: 1.55 }}>
              {todayMission.goal}
            </p>
          </div>
          <button
            type="button"
            className="sd-btn sd-btn-primary"
            onClick={() => setShowMissions(true)}
          >
            START MISSION <ArrowRight size={15} />
          </button>
        </div>
      </section>

      {/* Compact 4-Stat Strip */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        {[
          ['DAY STREAK', `${proof.currentStreakDays}`, 'Best: ' + proof.bestStreakDays],
          ['MISSIONS COMPLETED', `${proof.verifiedMissions.length} / ${SKILL_MISSIONS.length}`, 'Practical labs'],
          ['VERIFIED SKILLS', `${verifiedSkillCount} / ${skillRows.length}`, 'Proof-backed'],
          ['ACHIEVEMENTS', `${Math.max(1, proof.verifiedMissions.length + (proof.currentStreakDays >= 3 ? 1 : 0))}`, 'Badges unlocked'],
        ].map(([label, val, sub]) => (
          <div key={label} className="sd-card" style={{ padding: 16, display: 'grid', gap: 4 }}>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', letterSpacing: '0.07em' }}>{label}</span>
            <strong className="sd-num" style={{ fontSize: 26, color: '#f4f7fb' }}>{val}</strong>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>{sub}</span>
          </div>
        ))}
      </section>

      {/* Interactive Practical Missions Runner (opens on Start Mission) */}
      {showMissions && (
        <section style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Practical Skill Missions (18 Labs)</h2>
            <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setShowMissions(false)}>
              Collapse
            </button>
          </div>
          <SkillMissionsPanel
            learnerId={learnerId}
            verifiedIds={proof.verifiedMissions}
            initialMissionId={todayMission.id}
            onVerified={next => setProof(prev => ({ ...prev, verifiedMissions: next }))}
          />
        </section>
      )}

      {/* 12-Week Activity Heatmap + 3-Tier Skill Progress */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <div className="sd-card" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 15.5 }}>12-Week Contribution Activity</h3>
            <span className="sd-badge sd-badge-cyan sd-num">
              {Object.values(proof.dailyActivityMap).reduce((a, b) => a + b, 0)} actions
            </span>
          </div>
          <ActivityHeatmap activityMap={proof.dailyActivityMap} />
        </div>

        <div className="sd-card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <h3 style={{ margin: 0, fontSize: 15.5 }}>Skill Progress</h3>
            <div style={{ display: 'flex', gap: 5, fontSize: 10 }}>
              <span className="sd-badge">Registered</span>
              <span className="sd-badge sd-badge-violet">Practiced</span>
              <span className="sd-badge sd-badge-green">Verified</span>
            </div>
          </div>
          {skillRows.map(r => (
            <div key={r.skill} style={{ display: 'grid', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <span>{r.skill}</span>
                <span className={`sd-badge ${r.tier === 'verified' ? 'sd-badge-green' : r.tier === 'practiced' ? 'sd-badge-violet' : ''}`}>
                  {r.tier === 'verified' ? 'Verified' : r.tier === 'practiced' ? 'Practiced' : 'Registered'}
                </span>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#162033', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${r.pct}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: r.tier === 'verified' ? '#10b981' : r.tier === 'practiced' ? '#8b5cf6' : '#334561',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Lower Compact Row */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
        <Link to="/roadmaps" className="sd-card sd-card-hover" style={{ textDecoration: 'none', color: '#f4f7fb', display: 'grid', gap: 6 }}>
          <span className="sd-badge sd-badge-cyan" style={{ width: 'fit-content' }}>
            <Target size={11} /> Continue Learning
          </span>
          <strong style={{ fontSize: 15 }}>6 Industry Roadmaps</strong>
          <span style={{ fontSize: 12.5, color: '#94a3b8' }}>
            {proof.practicedRoadmaps.length} stages practiced · Beginner → Advanced.
          </span>
        </Link>

        <Link to="/squad-quiz" className="sd-card sd-card-hover" style={{ textDecoration: 'none', color: '#f4f7fb', display: 'grid', gap: 6 }}>
          <span className="sd-badge sd-badge-violet" style={{ width: 'fit-content' }}>
            <Trophy size={11} /> LIVE THIS WEEK · {sprint.endsInLabel}
          </span>
          <strong style={{ fontSize: 15 }}>{sprint.title}</strong>
          <span style={{ fontSize: 12.5, color: '#94a3b8' }}>{sprint.subtitle}</span>
        </Link>

        <Link to={profileHref} className="sd-card sd-card-hover" style={{ textDecoration: 'none', color: '#f4f7fb', display: 'grid', gap: 6 }}>
          <span className="sd-badge sd-badge-green" style={{ width: 'fit-content' }}>
            <Award size={11} /> Recent Achievements
          </span>
          <strong style={{ fontSize: 15 }}>Open Public Profile <ExternalLink size={13} style={{ verticalAlign: 'middle' }} /></strong>
          <span style={{ fontSize: 12.5, color: '#94a3b8' }}>
            Share your verified skill card, heatmap &amp; proof-of-work bio.
          </span>
        </Link>
      </section>
    </LearnerWorkspaceShell>
  )
}

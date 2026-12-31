import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, ExternalLink, Share2, ShieldCheck, Trophy } from 'lucide-react'
import { FlexCardModal } from '../components/FlexCardModal'
import { ActivityHeatmap } from '../components/ActivityHeatmap'
import { supabase } from '../supabase'
import { classifySkillTier, loadProofState } from '../lib/proofStore'
import { SKILL_PRACTICED_PREFIX, SKILL_VERIFIED_MISSIONS } from '../data/roadmaps'
import '../styles/salticorDesignSystem.css'

type PublicProfile = {
  learner_id: string
  full_name: string
  department: string
  subtrack: string | null
  level: string | null
  score_percentage: number | null
  focus_verified: boolean
  xp_points: number
  practice_xp?: number
  practice_solved_count?: number
  ctf_xp?: number
  college_squad?: string | null
  portfolio_url?: string | null
}

export function PublicProfilePage() {
  const { learnerId = '' } = useParams()
  const cleanId = learnerId.trim().toUpperCase()
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const [showFlex, setShowFlex] = useState(false)
  const proof = loadProofState(cleanId)
  const skillEntries = Object.keys(SKILL_VERIFIED_MISSIONS).map(skill => ({
    skill,
    tier: classifySkillTier(skill, proof, SKILL_VERIFIED_MISSIONS, SKILL_PRACTICED_PREFIX),
  }))

  useEffect(() => {
    let alive = true
    const load = async () => {
      setLoading(true)
      setErr('')
      if (!/^SLC-LRN-\d{4,}$/.test(cleanId)) {
        setErr('Invalid Learner ID format.')
        setLoading(false)
        return
      }
      if (!supabase) {
        setErr('Public profile service unavailable.')
        setLoading(false)
        return
      }
      const { data, error } = await supabase.rpc('get_learner_leaderboard', {
        p_limit: 200,
        p_department: null,
      })
      if (!alive) return
      if (error) {
        setErr('Could not load public profile right now.')
        setLoading(false)
        return
      }
      const list = (data as PublicProfile[]) ?? []
      const hit = list.find(r => String(r.learner_id).toUpperCase() === cleanId) ?? null
      if (!hit) setErr('Verified learner profile not found.')
      setProfile(hit)
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [cleanId])

  const copyBioLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/u/${cleanId}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#09090b', color: '#f4f4f5', padding: '96px 16px 72px' }}>
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontFamily: 'monospace', fontSize: 12 }}>
          <Link to="/leaderboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#a1a1aa', textDecoration: 'none' }}>
            <ArrowLeft size={13} /> Leaderboard
          </Link>
          <Link to="/verify-batch" style={{ color: '#7dd3fc', textDecoration: 'none' }}>Verify Batch</Link>
        </div>

        {loading ? (
          <div style={{ padding: 32, background: '#111318', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, textAlign: 'center', color: '#a1a1aa' }}>
            Loading proof-of-work profile…
          </div>
        ) : err || !profile ? (
          <div style={{ padding: 28, background: '#111318', border: '1px solid rgba(244,63,94,0.35)', borderRadius: 14, color: '#fda4af' }}>
            {err || 'Profile not found.'}
          </div>
        ) : (
          <div style={{ padding: 28, background: '#0e1014', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 18, display: 'grid', gap: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
              <div style={{ display: 'grid', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: 'fit-content', padding: '4px 10px', borderRadius: 999, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.4)', color: '#6ee7b7', fontFamily: 'monospace', fontSize: 11, fontWeight: 700 }}>
                  <ShieldCheck size={13} /> SLC-VERIFIED
                </span>
                <h1 style={{ margin: 0, fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)', fontWeight: 800 }}>{profile.full_name}</h1>
                <div style={{ fontFamily: 'monospace', fontSize: 12.5, color: '#a1a1aa' }}>
                  {profile.learner_id} · {profile.subtrack || profile.department}
                  {profile.level ? ` (${profile.level})` : ''}
                  {profile.college_squad ? ` · ${profile.college_squad}` : ''}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" onClick={() => void copyBioLink()} className="button button-small button-outline">
                  <Copy size={13} /> {copied ? 'Copied!' : 'Copy Bio Link'}
                </button>
                <button type="button" onClick={() => setShowFlex(true)} className="button button-small button-red">
                  <Share2 size={13} /> Share Profile Card
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, fontFamily: 'monospace' }}>
              {[
                ['TOTAL XP', `${profile.xp_points} XP`, '#ff5d73'],
                ['PRACTICE SOLVED', `${profile.practice_solved_count ?? 0} Qs`, '#7dd3fc'],
                ['CTF XP', `${profile.ctf_xp ?? 0} XP`, '#6ee7b7'],
                ['SEAL', profile.focus_verified ? 'FOCUS-VERIFIED' : 'STANDARD', '#f4f4f5'],
              ].map(([label, val, color]) => (
                <div key={label} style={{ padding: 14, background: '#14171d', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ fontSize: 10, color: '#71717a' }}>{label}</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color, marginTop: 4 }}>{val}</div>
                </div>
              ))}
            </div>

            {/* Progress Bars */}
            <div style={{ display: 'grid', gap: 10 }}>
              {[
                ['Practice XP Progress', Number(profile.practice_xp ?? 0), 1000, '#38bdf8'],
                ['CTF XP Progress', Number(profile.ctf_xp ?? 0), 1000, '#10b981'],
              ].map(([label, val, max, color]) => {
                const pct = Math.min(100, Math.round((Number(val) / Number(max)) * 100))
                return (
                  <div key={String(label)} style={{ display: 'grid', gap: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a1a1aa' }}>
                      <span>{label}</span>
                      <span style={{ fontFamily: 'monospace' }}>{val} / {max} XP</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 99, background: '#1c2028', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: String(color), borderRadius: 99 }} />
                    </div>
                  </div>
                )
              })}
            </div>

            {/* 3 Distinct Skill Tiers */}
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#e2e8f0' }}>Proof-of-Work Skill Tiers</span>
                <div style={{ display: 'flex', gap: 5 }}>
                  <span className="sd-badge">Registered</span>
                  <span className="sd-badge sd-badge-violet">Practiced</span>
                  <span className="sd-badge sd-badge-green">Verified</span>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {skillEntries.map(s => (
                  <span
                    key={s.skill}
                    className={`sd-badge ${s.tier === 'verified' ? 'sd-badge-green' : s.tier === 'practiced' ? 'sd-badge-violet' : ''}`}
                  >
                    {s.skill} · {s.tier === 'verified' ? 'Verified' : s.tier === 'practiced' ? 'Practiced' : 'Registered'}
                  </span>
                ))}
              </div>
            </div>

            {/* 12-Week Activity Heatmap */}
            <div style={{ padding: 14, background: '#14171d', borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)', display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a1a1aa' }}>
                <span>Contribution Activity</span>
                <span className="sd-num">{proof.verifiedMissions.length} Verified Missions · {proof.currentStreakDays}d streak</span>
              </div>
              <ActivityHeatmap activityMap={proof.dailyActivityMap} />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              {profile.portfolio_url && /^https:\/\//i.test(profile.portfolio_url) && (
                <a href={profile.portfolio_url} target="_blank" rel="noopener noreferrer" className="button button-small button-blue">
                  Portfolio <ExternalLink size={13} />
                </a>
              )}
              <Link to="/verify-batch" className="button button-small button-outline">
                <Trophy size={13} /> Hire / Verify Batch
              </Link>
            </div>
          </div>
        )}
      </div>

      {showFlex && profile && (
        <FlexCardModal
          payload={{
            title: 'SLC-VERIFIED Profile',
            subtitle: `${profile.subtrack || profile.department} · ${profile.practice_solved_count ?? 0} Qs Solved`,
            metricLabel: 'Verified XP',
            metricValue: `${profile.xp_points} XP`,
            learnerId: profile.learner_id,
            learnerName: profile.full_name,
            squad: profile.college_squad || undefined,
            accent: '#10b981',
          }}
          onClose={() => setShowFlex(false)}
        />
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Award, Search, ShieldCheck, Trophy } from 'lucide-react'
import { supabase } from '../supabase'

type LeaderboardEntry = {
  rank: number
  learner_id: string
  full_name: string
  department: string
  subtrack: string | null
  level: string | null
  score_percentage: number | null
  focus_verified: boolean
  xp_points: number
  photo_data_url: string | null
}

const DEPT_TABS = [
  { id: '', label: 'All' },
  { id: 'software_dev', label: 'Software Dev' },
  { id: 'cybersecurity', label: 'Cybersecurity' },
  { id: 'ai_ml', label: 'AI & ML' },
  { id: 'data_analytics', label: 'Data Analytics' },
  { id: 'general_tech', label: 'General Tech' },
]

export function LeaderboardPage() {
  const [rows, setRows] = useState<LeaderboardEntry[]>([])
  const [dept, setDept] = useState('')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let alive = true
    const run = async () => {
      setLoading(true)
      setErrorMsg('')
      if (!supabase) {
        setErrorMsg('Leaderboard service is not configured.')
        setLoading(false)
        return
      }
      const { data, error } = await supabase.rpc('get_learner_leaderboard', {
        p_limit: 50,
        p_department: dept || null,
      })
      if (!alive) return
      if (error) {
        setErrorMsg(`Leaderboard unavailable: ${error.message}`)
        setRows([])
      } else {
        setRows((data as LeaderboardEntry[]) ?? [])
      }
      setLoading(false)
    }
    void run()
    return () => { alive = false }
  }, [dept])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      r => r.full_name.toLowerCase().includes(q) || r.learner_id.toLowerCase().includes(q),
    )
  }, [rows, query])

  const topThree = filtered.slice(0, 3)

  return (
    <div className="content-page wrap" style={{ maxWidth: 1020 }}>
      <div className="page-title">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          SALTICOR · VERIFIED LEARNER RANKINGS
        </div>
        <h1>
          Learner <span>Leaderboard.</span>
        </h1>
        <p>Top verified learners ranked by XP points, assessment score, and FOCUS-VERIFIED integrity bonuses.</p>
      </div>

      {/* Filters & Search */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {DEPT_TABS.map(tab => {
            const isSel = dept === tab.id
            return (
              <button
                key={tab.id || 'all'}
                type="button"
                onClick={() => setDept(tab.id)}
                className={`button button-small ${isSel ? 'button-red' : 'button-outline'}`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: '#9bb2cf' }} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search name or SLC-LRN-XXXX…"
            style={{ padding: '7px 12px 7px 30px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13, minWidth: 220 }}
          />
        </div>
      </div>

      {errorMsg && <div className="form-error" role="alert" style={{ marginBottom: 16 }}>{errorMsg}</div>}

      {loading ? (
        <div className="eco-card">
          <div className="loading-state">Loading rankings…</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="eco-card">
          <p className="dashboard-muted" style={{ margin: 0 }}>
            No verified learners found for this filter yet.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          {topThree.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 22 }}>
              {topThree.map((entry, idx) => {
                const medalColor = idx === 0 ? '#ffd166' : idx === 1 ? '#dce6f5' : '#ff8c66'
                return (
                  <div
                    key={entry.learner_id}
                    style={{
                      background: 'linear-gradient(160deg, #08090c 0%, #0f1117 65%, #08090c 100%)',
                      border: `1.5px solid ${idx === 0 ? '#ff2e44' : 'rgba(200,214,232,0.28)'}`,
                      padding: 20,
                      display: 'grid',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 900, fontSize: 18, color: medalColor }}>
                        <Trophy size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                        #{entry.rank}
                      </span>
                      <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 800, color: '#fff' }}>
                        {entry.xp_points} XP
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {entry.photo_data_url ? (
                        <img
                          src={entry.photo_data_url}
                          alt={entry.full_name}
                          style={{ width: 48, height: 48, objectFit: 'cover', border: '1.5px solid #ff2e44', background: '#0c1018' }}
                        />
                      ) : (
                        <div style={{ width: 48, height: 48, display: 'grid', placeItems: 'center', background: '#0c1018', border: '1px solid rgba(200,214,232,0.25)', fontFamily: 'monospace', fontWeight: 800, color: '#9db1cc' }}>
                          {entry.full_name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <strong style={{ color: '#fff', fontSize: 15, display: 'block' }}>{entry.full_name}</strong>
                        <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>{entry.learner_id}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 12, color: '#c8d6e8' }}>
                      <span>{entry.subtrack || entry.department}</span>
                      {entry.score_percentage !== null && <span>· {entry.score_percentage}%</span>}
                      {entry.focus_verified && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 7px', border: '1px solid rgba(232,241,252,0.5)', fontFamily: 'monospace', fontSize: 10.5, color: '#eef3fa' }}>
                          <ShieldCheck size={11} /> FOCUS-VERIFIED
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Ranked Table */}
          <div className="eco-card" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--line)', fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
                  <th style={{ padding: '10px 8px' }}>RANK</th>
                  <th style={{ padding: '10px 8px' }}>LEARNER</th>
                  <th style={{ padding: '10px 8px' }}>ID</th>
                  <th style={{ padding: '10px 8px' }}>TRACK</th>
                  <th style={{ padding: '10px 8px' }}>SCORE</th>
                  <th style={{ padding: '10px 8px' }}>SEAL</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>XP</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => (
                  <tr key={r.learner_id} style={{ borderBottom: '1px solid rgba(200,214,232,0.1)' }}>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', fontWeight: 800, color: '#fff' }}>#{r.rank}</td>
                    <td style={{ padding: '10px 8px', color: '#eef3fa', fontWeight: 600 }}>{r.full_name}</td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', fontSize: 12, color: '#94a8c4' }}>{r.learner_id}</td>
                    <td style={{ padding: '10px 8px', color: '#c8d6e8' }}>
                      {r.subtrack || r.department}
                      {r.level ? <span style={{ color: '#8fa6c4', fontSize: 12 }}> ({r.level})</span> : null}
                    </td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', color: '#fff' }}>
                      {r.score_percentage !== null ? `${r.score_percentage}%` : '—'}
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      {r.focus_verified ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'monospace', fontSize: 10.5, color: '#eef3fa' }}>
                          <Award size={12} color="#ff2e44" /> FOCUS-VERIFIED
                        </span>
                      ) : (
                        <span style={{ fontSize: 11.5, color: '#6f84a0' }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 800, color: '#ff5d73' }}>
                      {r.xp_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div style={{ marginTop: 20 }}>
        <Link to="/" className="text-button">
          <ArrowLeft size={14} /> Return to SALTICOR Homepage
        </Link>
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Copy, Download, Search, ShieldCheck, XCircle } from 'lucide-react'
import { getApiBase } from '../lib/api'

type BatchResult = {
  learner_id: string
  full_name: string | null
  department: string | null
  college_squad?: string | null
  score: number | null
  focus_verified: boolean
  xp_points: number
  practice_solved_count: number
  ctf_xp?: number
  portfolio_url?: string | null
  status: 'VERIFIED' | 'NOT_FOUND'
}

const ID_RE = /SLC-LRN-\d{4,}/gi

function parseLearnerIds(raw: string): string[] {
  const matches = raw.toUpperCase().match(ID_RE) ?? []
  return Array.from(new Set(matches)).slice(0, 25)
}

export function VerifyBatchPage() {
  const [rawInput, setRawInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [results, setResults] = useState<BatchResult[]>([])
  const [copied, setCopied] = useState(false)
  const [minXp, setMinXp] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [squadFilter, setSquadFilter] = useState('')
  const [hasPortfolioOnly, setHasPortfolioOnly] = useState(false)

  const parsedIds = useMemo(() => parseLearnerIds(rawInput), [rawInput])

  const deptOptions = useMemo(() => {
    const s = new Set<string>()
    for (const r of results) if (r.department?.trim()) s.add(r.department.trim())
    return Array.from(s).sort()
  }, [results])

  const squadOptions = useMemo(() => {
    const s = new Set<string>()
    for (const r of results) if (r.college_squad?.trim()) s.add(r.college_squad.trim())
    return Array.from(s).sort()
  }, [results])

  const filteredResults = useMemo(() => {
    const min = minXp.trim() === '' ? 0 : Math.max(0, Number(minXp) || 0)
    return results.filter(r => {
      if (min > 0 && Number(r.xp_points ?? 0) < min) return false
      if (deptFilter && (r.department ?? '').trim() !== deptFilter) return false
      if (squadFilter && (r.college_squad ?? '').trim() !== squadFilter) return false
      if (hasPortfolioOnly && !(r.portfolio_url && /^https:\/\//i.test(r.portfolio_url.trim()))) return false
      return true
    })
  }, [results, minXp, deptFilter, squadFilter, hasPortfolioOnly])

  const stats = useMemo(() => {
    const verified = filteredResults.filter(r => r.status === 'VERIFIED').length
    const notFound = filteredResults.length - verified
    const focus = filteredResults.filter(r => r.status === 'VERIFIED' && r.focus_verified).length
    return { verified, notFound, focus }
  }, [filteredResults])

  const handleVerify = async () => {
    setErrorMsg('')
    if (parsedIds.length === 0) {
      setErrorMsg('Enter at least one valid SLC-LRN-XXXX ID (up to 25).')
      return
    }
    setLoading(true)
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/verify-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learner_ids: parsedIds }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        results?: BatchResult[]
        error?: string
      }
      if (!res.ok || !data.ok || !Array.isArray(data.results)) {
        setErrorMsg(data.error || 'Batch verification service unavailable. Please try again.')
        return
      }
      setResults(data.results)
    } catch {
      setErrorMsg('Network error while contacting verification service.')
    } finally {
      setLoading(false)
    }
  }

  const exportCsv = () => {
    const header = [
      'LEARNER_ID',
      'FULL_NAME',
      'DEPARTMENT',
      'COLLEGE_SQUAD',
      'XP_POINTS',
      'PRACTICE_SOLVED',
      'CTF_XP',
      'SCORE_PERCENT',
      'PORTFOLIO_URL',
      'VERIFY_STATUS',
    ]
    const escape = (v: string | number | null | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [
      header.join(','),
      ...filteredResults.map(r =>
        [
          r.learner_id,
          r.full_name ?? '',
          r.department ?? '',
          r.college_squad ?? '',
          r.xp_points ?? 0,
          r.practice_solved_count ?? 0,
          r.ctf_xp ?? 0,
          r.score !== null ? r.score : '',
          r.portfolio_url ?? '',
          r.status,
        ]
          .map(escape)
          .join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `SALTICOR_Bulk_Verify_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const copySummary = async () => {
    const lines = [
      `SALTICOR Bulk Verification (${stats.verified} Verified / ${stats.notFound} Not Found / ${stats.focus} Focus-Verified)`,
      ...filteredResults.map(
        r =>
          `${r.learner_id} | ${r.status} | ${r.full_name ?? '—'} | ${r.department ?? '—'} | ${
            r.score !== null ? `${r.score}%` : `${r.practice_solved_count} Qs`
          } | ${r.focus_verified ? 'FOCUS-VERIFIED' : 'STANDARD'} | ${r.xp_points} XP`,
      ),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#05080d', color: '#f4f7fb', padding: '96px 16px 72px' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 8, fontFamily: 'monospace', fontSize: 12 }}>
              <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#8da2be', textDecoration: 'none' }}>
                <ArrowLeft size={13} /> Home
              </Link>
              <Link to="/leaderboard" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#7dd3fc', textDecoration: 'none' }}>
                Leaderboard
              </Link>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontFamily: 'monospace', fontSize: 11, color: '#ff6b6b', letterSpacing: 1.4 }}>
              <ShieldCheck size={13} /> RECRUITER &amp; CAMPUS VERIFICATION
            </div>
            <h1 style={{ margin: '4px 0 0', fontSize: 'clamp(1.65rem, 4vw, 2.35rem)' }}>
              Bulk Learner <span style={{ color: '#38bdf8' }}>Verification</span>
            </h1>
            <p style={{ margin: '6px 0 0', color: '#94a8c4', fontSize: 14, maxWidth: 640 }}>
              Verify up to 25 SALTICOR Learner IDs simultaneously. Zero personal contact details (email/phone) are ever returned.
            </p>
          </div>
        </div>

        {/* Input Panel */}
        <div style={{ padding: 18, background: 'rgba(11,17,27,0.9)', border: '1px solid rgba(200,214,232,0.16)', display: 'grid', gap: 12 }}>
          <label htmlFor="batch-ids" style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', letterSpacing: 1 }}>
            PASTE SLC-LRN-XXXX IDS (COMMA, SPACE, OR NEWLINE SEPARATED · MAX 25)
          </label>
          <textarea
            id="batch-ids"
            rows={4}
            value={rawInput}
            onChange={e => setRawInput(e.target.value)}
            placeholder={'SLC-LRN-0001\nSLC-LRN-0002, SLC-LRN-0003'}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: 12,
              background: '#05080d',
              border: '1px solid rgba(56,189,248,0.28)',
              color: '#f8fafc',
              fontFamily: 'monospace',
              fontSize: 13,
              lineHeight: 1.5,
            }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: '#7dd3fc' }}>
              {parsedIds.length} unique valid ID{parsedIds.length === 1 ? '' : 's'} detected
            </span>
            <button
              type="button"
              onClick={() => void handleVerify()}
              disabled={loading || parsedIds.length === 0}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '10px 18px',
                background: '#e53935',
                border: '1px solid #ff6b6b',
                color: '#fff',
                fontFamily: 'monospace',
                fontSize: 12,
                fontWeight: 700,
                cursor: loading || parsedIds.length === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              <Search size={14} /> {loading ? 'Verifying…' : `Verify ${parsedIds.length || ''} IDs`}
            </button>
          </div>
          {errorMsg && (
            <div style={{ padding: '10px 12px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(248,113,113,0.42)', color: '#fca5a5', fontSize: 13 }}>
              {errorMsg}
            </div>
          )}
        </div>

        {/* Results */}
        {results.length > 0 && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontFamily: 'monospace', fontSize: 11.5 }}>
                <span style={{ padding: '5px 11px', background: 'rgba(34,197,94,0.14)', border: '1px solid rgba(74,222,128,0.4)', color: '#86efac' }}>
                  Verified: {stats.verified}
                </span>
                <span style={{ padding: '5px 11px', background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(248,113,113,0.4)', color: '#fca5a5' }}>
                  Not Found: {stats.notFound}
                </span>
                <span style={{ padding: '5px 11px', background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.4)', color: '#bae6fd' }}>
                  Focus-Verified: {stats.focus}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => void copySummary()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(200,214,232,0.22)', color: '#e2e8f0', fontFamily: 'monospace', fontSize: 11.5, cursor: 'pointer' }}
                >
                  <Copy size={13} /> {copied ? 'Copied!' : 'Copy Summary'}
                </button>
                <button
                  type="button"
                  onClick={exportCsv}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.42)', color: '#e0f2fe', fontFamily: 'monospace', fontSize: 11.5, cursor: 'pointer' }}
                >
                  <Download size={13} /> Export CSV
                </button>
              </div>
            </div>

            {/* Recruiter Shortlist Filters */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: 12, background: 'rgba(11,17,27,0.7)', border: '1px solid rgba(200,214,232,0.12)' }}>
              <input
                type="number"
                min={0}
                value={minXp}
                onChange={e => setMinXp(e.target.value)}
                placeholder="Min XP"
                style={{ width: 105, padding: '7px 10px', background: '#05080d', border: '1px solid rgba(200,214,232,0.2)', color: '#f8fafc', fontFamily: 'monospace', fontSize: 12 }}
              />
              <select
                value={deptFilter}
                onChange={e => setDeptFilter(e.target.value)}
                style={{ padding: '7px 10px', background: '#05080d', border: '1px solid rgba(200,214,232,0.2)', color: '#f8fafc', fontSize: 12.5 }}
              >
                <option value="">All Tracks / Dept</option>
                {deptOptions.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              {squadOptions.length > 0 && (
                <select
                  value={squadFilter}
                  onChange={e => setSquadFilter(e.target.value)}
                  style={{ padding: '7px 10px', background: '#05080d', border: '1px solid rgba(200,214,232,0.2)', color: '#f8fafc', fontSize: 12.5 }}
                >
                  <option value="">All Squads</option>
                  {squadOptions.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              )}
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 12, color: '#cbd5e1', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hasPortfolioOnly}
                  onChange={e => setHasPortfolioOnly(e.target.checked)}
                />
                Has Portfolio Link
              </label>
              <span style={{ marginLeft: 'auto', fontFamily: 'monospace', fontSize: 11.5, color: '#94a8c4' }}>
                Shortlist: {filteredResults.length}/{results.length}
              </span>
            </div>

            <div style={{ overflowX: 'auto', background: 'rgba(11,17,27,0.9)', border: '1px solid rgba(200,214,232,0.16)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', borderBottom: '1px solid rgba(200,214,232,0.16)' }}>
                    <th style={{ padding: '11px 12px' }}>ID</th>
                    <th style={{ padding: '11px 12px' }}>LEARNER</th>
                    <th style={{ padding: '11px 12px' }}>TRACK</th>
                    <th style={{ padding: '11px 12px' }}>SCORE</th>
                    <th style={{ padding: '11px 12px' }}>SEAL</th>
                    <th style={{ padding: '11px 12px' }}>XP</th>
                    <th style={{ padding: '11px 12px' }}>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResults.map(r => (
                    <tr key={r.learner_id} style={{ borderBottom: '1px solid rgba(200,214,232,0.08)' }}>
                      <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontWeight: 700, color: '#f8fafc', whiteSpace: 'nowrap' }}>{r.learner_id}</td>
                      <td style={{ padding: '10px 12px', color: r.full_name ? '#e2e8f0' : '#64748b' }}>
                        <span>{r.full_name ?? '—'}</span>
                        {r.portfolio_url && /^https:\/\//i.test(r.portfolio_url) && (
                          <a href={r.portfolio_url} target="_blank" rel="noopener noreferrer" style={{ marginLeft: 8, fontSize: 11, fontFamily: 'monospace', color: '#6ee7b7', textDecoration: 'none' }}>
                            Portfolio ↗
                          </a>
                        )}
                      </td>
                      <td style={{ padding: '10px 12px', color: '#9fb3ce' }}>{r.department ?? '—'}</td>
                      <td style={{ padding: '10px 12px', fontFamily: 'monospace', color: '#f8fafc' }}>
                        {r.status !== 'VERIFIED'
                          ? '—'
                          : r.score !== null
                          ? `${r.score}%`
                          : r.practice_solved_count > 0
                          ? `${r.practice_solved_count} Qs`
                          : 'Exam N/A'}
                      </td>
                      <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: 11 }}>
                        {r.status !== 'VERIFIED' ? (
                          '—'
                        ) : r.focus_verified ? (
                          <span style={{ color: '#ff8a96', fontWeight: 700 }}>FOCUS-VERIFIED</span>
                        ) : (
                          <span style={{ color: '#94a8c4' }}>STANDARD</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 12px', fontFamily: 'monospace', color: '#7dd3fc', fontWeight: 700 }}>
                        {r.status === 'VERIFIED' ? r.xp_points : '—'}
                      </td>
                      <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {r.status === 'VERIFIED' ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#86efac' }}>
                            <CheckCircle2 size={13} /> VERIFIED
                          </span>
                        ) : (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#fca5a5' }}>
                            <XCircle size={13} /> NOT FOUND
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

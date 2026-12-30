import { useEffect, useMemo, useRef, useState } from 'react'
import { Bookmark, CheckCircle2, RotateCcw, Search, Sparkles, XCircle } from 'lucide-react'
import type { ConceptQuestion, PracticeDifficulty } from '../data/practiceBank'
import { AiTutorSolution } from './AiTutorSolution'

export type DsaShardItem = ConceptQuestion & {
  shard: string
  subtopic: string
  tag: string
}

type ShardManifestEntry = {
  slug: string
  name: string
  description: string
  total: number
  counts: { Beginner: number; Intermediate: number; Advanced: number }
  tags: string[]
  sizeKb: number
}

type DsaShardManifest = {
  generatedAt: string
  grandTotal: number
  shards: ShardManifestEntry[]
}

type StatusFilter = 'All' | 'Solved' | 'Unsolved' | 'Saved'

const PAGE_SIZE = 20
const TAG_OPTIONS = ['All', 'Core DSA', 'Debug AI Code', 'Complexity', 'AI Systems']

function diffBadge(diff: PracticeDifficulty) {
  if (diff === 'Beginner') return { text: '#4ade80', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.34)' }
  if (diff === 'Intermediate') return { text: '#fbbf24', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.34)' }
  return { text: '#f87171', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.36)' }
}

export function DsaShardBank({
  solvedIds,
  missedFirstTryIds,
  bookmarks,
  onMarkSolved,
  onMarkMissed,
  onToggleBookmark,
  onAskDoubt,
  cardStyle,
}: {
  solvedIds: string[]
  missedFirstTryIds: string[]
  bookmarks: string[]
  onMarkSolved: (item: DsaShardItem) => void
  onMarkMissed: (id: string) => void
  onToggleBookmark: (id: string) => void
  onAskDoubt: (item: DsaShardItem) => void
  cardStyle: Record<string, string | number>
}) {
  const [manifest, setManifest] = useState<DsaShardManifest | null>(null)
  const [manifestErr, setManifestErr] = useState<string | null>(null)
  const [shardSlug, setShardSlug] = useState('arrays-strings')
  const [items, setItems] = useState<DsaShardItem[]>([])
  const [loading, setLoading] = useState(false)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const cacheRef = useRef<Record<string, DsaShardItem[]>>({})

  const [diffFilter, setDiffFilter] = useState<'All' | PracticeDifficulty>('All')
  const [tagFilter, setTagFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [choices, setChoices] = useState<Record<string, number>>({})

  useEffect(() => {
    let cancelled = false
    fetch('/practice-packs/dsa/manifest.json')
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<DsaShardManifest>
      })
      .then(data => {
        if (cancelled) return
        setManifest(data)
        if (data.shards?.length && !data.shards.some(s => s.slug === shardSlug)) {
          setShardSlug(data.shards[0].slug)
        }
      })
      .catch(() => {
        if (!cancelled) setManifestErr('Could not load DSA shard catalog.')
      })
    return () => {
      cancelled = true
    }
  }, [shardSlug])

  useEffect(() => {
    if (!shardSlug) return
    const cached = cacheRef.current[shardSlug]
    if (cached) {
      setItems(cached)
      setLoadErr(null)
      setLoading(false)
      setPage(1)
      setSelectedId(cached[0]?.id ?? '')
      return
    }
    let cancelled = false
    setLoading(true)
    setLoadErr(null)
    fetch(`/practice-packs/dsa/${encodeURIComponent(shardSlug)}.json`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<DsaShardItem[]>
      })
      .then(data => {
        if (cancelled) return
        cacheRef.current[shardSlug] = data
        setItems(data)
        setPage(1)
        setSelectedId(data[0]?.id ?? '')
      })
      .catch(() => {
        if (!cancelled) {
          setLoadErr('Could not load this DSA shard. Please retry.')
          setItems([])
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [shardSlug])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter(item => {
      if (diffFilter !== 'All' && item.difficulty !== diffFilter) return false
      if (tagFilter !== 'All' && item.tag !== tagFilter) return false
      const isSolved = solvedIds.includes(item.id)
      const isSaved = bookmarks.includes(item.id)
      if (statusFilter === 'Solved' && !isSolved) return false
      if (statusFilter === 'Unsolved' && isSolved) return false
      if (statusFilter === 'Saved' && !isSaved) return false
      if (q && !`${item.question} ${item.subtopic} ${item.tag} ${item.difficulty}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [items, diffFilter, tagFilter, statusFilter, search, solvedIds, bookmarks])

  // UX Fix: auto-select first matching item whenever filters or shard change
  useEffect(() => {
    setPage(1)
    if (filtered.length > 0 && !filtered.some(x => x.id === selectedId)) {
      setSelectedId(filtered[0].id)
    }
  }, [shardSlug, diffFilter, tagFilter, statusFilter, search, filtered, selectedId])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, safePage])

  const selected = useMemo(
    () => filtered.find(x => x.id === selectedId) ?? paged[0] ?? filtered[0] ?? null,
    [filtered, paged, selectedId],
  )

  const handlePick = (item: DsaShardItem, idx: number) => {
    if (choices[item.id] !== undefined) return
    setChoices(prev => ({ ...prev, [item.id]: idx }))
    if (idx === item.correctIndex) {
      onMarkSolved(item)
    } else if (!solvedIds.includes(item.id)) {
      onMarkMissed(item.id)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {/* 10 Shard Cards */}
      {manifest && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
          {manifest.shards.map(sh => {
            const isPicked = sh.slug === shardSlug
            return (
              <button
                key={sh.slug}
                type="button"
                onClick={() => setShardSlug(sh.slug)}
                style={{
                  textAlign: 'left',
                  padding: '11px 12px',
                  cursor: 'pointer',
                  background: isPicked ? 'rgba(56,189,248,0.14)' : 'rgba(11,17,27,0.88)',
                  border: `1px solid ${isPicked ? '#38bdf8' : 'rgba(200,214,232,0.14)'}`,
                  color: '#f4f7fb',
                  display: 'grid',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{sh.name}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#7dd3fc' }}>{sh.total} Qs</span>
                </div>
                <div style={{ fontSize: 11, color: '#8da2be', lineHeight: 1.35 }}>{sh.description}</div>
                <div style={{ fontFamily: 'monospace', fontSize: 10, color: '#94a8c4' }}>
                  B:{sh.counts.Beginner} · I:{sh.counts.Intermediate} · A:{sh.counts.Advanced}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {(manifestErr || loadErr) && (
        <div style={{ padding: '9px 12px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', fontSize: 12.5, color: '#fde68a' }}>
          {loadErr || manifestErr}
        </div>
      )}

      {/* Filter Bar */}
      <div style={{ ...cardStyle, padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map(d => (
          <button
            key={d}
            type="button"
            onClick={() => setDiffFilter(d)}
            style={{
              padding: '6px 11px',
              fontFamily: 'monospace',
              fontSize: 11.5,
              cursor: 'pointer',
              background: diffFilter === d ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${diffFilter === d ? '#38bdf8' : 'rgba(200,214,232,0.16)'}`,
              color: diffFilter === d ? '#e0f2fe' : '#9fb3ce',
            }}
          >
            {d}
          </button>
        ))}

        <select
          value={tagFilter}
          onChange={e => setTagFilter(e.target.value)}
          aria-label="Filter by tag"
          style={{ padding: '6px 10px', background: '#070b12', border: '1px solid rgba(200,214,232,0.2)', color: '#dce8f6', fontFamily: 'monospace', fontSize: 11.5 }}
        >
          {TAG_OPTIONS.map(t => (
            <option key={t} value={t}>{t === 'All' ? 'All Tags' : t}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as StatusFilter)}
          aria-label="Filter by status"
          style={{ padding: '6px 10px', background: '#070b12', border: '1px solid rgba(200,214,232,0.2)', color: '#dce8f6', fontFamily: 'monospace', fontSize: 11.5 }}
        >
          <option value="All">Status: All</option>
          <option value="Solved">Status: Solved</option>
          <option value="Unsolved">Status: Unsolved</option>
          <option value="Saved">Status: Bookmarked</option>
        </select>

        <div style={{ position: 'relative', flex: '1 1 200px', minWidth: 180 }}>
          <Search size={13} color="#7f93af" style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search DSA bank…"
            aria-label="Search AI-Era DSA Bank"
            style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px 7px 30px', background: '#070b12', border: '1px solid rgba(200,214,232,0.2)', color: '#f4f7fb', fontSize: 12.5 }}
          />
        </div>
      </div>

      {/* Split View */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, alignItems: 'start' }}>
        <div style={{ ...cardStyle, padding: 12, display: 'grid', gap: 8, maxHeight: 720, overflowY: 'auto' }}>
          <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4', display: 'flex', justifyContent: 'space-between' }}>
            <span>{shardSlug.toUpperCase()}</span>
            <span>{loading ? 'Loading…' : `${filtered.length} matched`}</span>
          </div>
          {loading ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#7dd3fc', fontFamily: 'monospace', fontSize: 12 }}>
              Loading {shardSlug} shard…
            </div>
          ) : paged.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#8da2be', fontSize: 13 }}>
              No DSA items match your current filters.
            </div>
          ) : (
            paged.map(item => {
              const isSelected = selected?.id === item.id
              const isSolved = solvedIds.includes(item.id)
              const isMissed = missedFirstTryIds.includes(item.id)
              const isSaved = bookmarks.includes(item.id)
              const c = diffBadge(item.difficulty)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 12px',
                    cursor: 'pointer',
                    background: isSelected ? 'rgba(56,189,248,0.12)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${isSelected ? 'rgba(56,189,248,0.5)' : 'rgba(200,214,232,0.1)'}`,
                    color: '#f4f7fb',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: isSolved ? '#86efac' : isMissed ? '#fca5a5' : '#f4f7fb', lineHeight: 1.35 }}>
                      {isSolved ? '✓ ' : ''}
                      {item.question}
                    </span>
                    {isSaved && <Bookmark size={13} fill="#fbbf24" color="#fbbf24" style={{ flexShrink: 0 }} />}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontFamily: 'monospace', fontSize: 10 }}>
                    <span style={{ padding: '2px 6px', color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>{item.difficulty}</span>
                    <span style={{ padding: '2px 6px', color: '#bae6fd', background: 'rgba(56,189,248,0.1)' }}>{item.tag}</span>
                    {isMissed && !isSolved && (
                      <span style={{ padding: '2px 6px', color: '#fde68a', background: 'rgba(245,158,11,0.14)', border: '1px solid rgba(245,158,11,0.34)' }}>
                        Retried · 0 XP
                      </span>
                    )}
                    <span style={{ color: '#7dd3fc', marginLeft: 'auto' }}>{isMissed && !isSolved ? '0 XP' : `+${item.xp} XP`}</span>
                  </div>
                </button>
              )
            })
          )}

          {!loading && totalPages > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid rgba(200,214,232,0.1)' }}>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                style={{ padding: '5px 10px', fontFamily: 'monospace', fontSize: 11, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(200,214,232,0.2)', color: safePage <= 1 ? '#64748b' : '#e2e8f0', cursor: safePage <= 1 ? 'not-allowed' : 'pointer' }}
              >
                Prev
              </button>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', fontSize: 11, color: '#94a8c4' }}>
                Page
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={safePage}
                  onChange={e => {
                    const v = Number(e.target.value)
                    if (Number.isFinite(v)) setPage(Math.max(1, Math.min(totalPages, Math.round(v))))
                  }}
                  style={{ width: 48, padding: '3px 5px', background: '#05080d', border: '1px solid rgba(200,214,232,0.22)', color: '#f4f7fb', fontFamily: 'monospace', fontSize: 11, textAlign: 'center' }}
                />
                / {totalPages}
              </label>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                style={{ padding: '5px 10px', fontFamily: 'monospace', fontSize: 11, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(200,214,232,0.2)', color: safePage >= totalPages ? '#64748b' : '#e2e8f0', cursor: safePage >= totalPages ? 'not-allowed' : 'pointer' }}
              >
                Next
              </button>
            </div>
          )}
        </div>

        {/* Detail Panel */}
        <div style={{ ...cardStyle, padding: 20, display: 'grid', gap: 16 }}>
          {!selected ? (
            <div style={{ color: '#8da2be', fontSize: 13 }}>Select a question from the list to start solving.</div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {(() => {
                    const c = diffBadge(selected.difficulty)
                    return <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: c.text, background: c.bg, border: `1px solid ${c.border}` }}>{selected.difficulty}</span>
                  })()}
                  <span style={{ padding: '3px 8px', fontFamily: 'monospace', fontSize: 11, color: '#bae6fd', background: 'rgba(56,189,248,0.12)' }}>{selected.tag}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a8c4' }}>{selected.subtopic}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleBookmark(selected.id)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 11px', background: bookmarks.includes(selected.id) ? 'rgba(251,191,36,0.14)' : 'rgba(255,255,255,0.04)', border: `1px solid ${bookmarks.includes(selected.id) ? 'rgba(251,191,36,0.5)' : 'rgba(200,214,232,0.2)'}`, color: bookmarks.includes(selected.id) ? '#fde68a' : '#cbd5e1', fontFamily: 'monospace', fontSize: 11.5, cursor: 'pointer' }}
                >
                  <Bookmark size={13} fill={bookmarks.includes(selected.id) ? '#fbbf24' : 'none'} /> {bookmarks.includes(selected.id) ? 'Saved' : 'Save'}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: 19, lineHeight: 1.45 }}>{selected.question}</h2>

              <div style={{ display: 'grid', gap: 10 }}>
                {selected.options.map((opt, idx) => {
                  const picked = choices[selected.id]
                  const answered = picked !== undefined
                  const isCorrect = idx === selected.correctIndex
                  const isPicked = idx === picked
                  let bg = 'rgba(255,255,255,0.03)'
                  let border = 'rgba(200,214,232,0.18)'
                  let color = '#e2e8f0'
                  if (answered && isCorrect) {
                    bg = 'rgba(34,197,94,0.16)'
                    border = 'rgba(74,222,128,0.55)'
                    color = '#dcfce7'
                  } else if (answered && isPicked && !isCorrect) {
                    bg = 'rgba(239,68,68,0.16)'
                    border = 'rgba(248,113,113,0.55)'
                    color = '#fee2e2'
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => handlePick(selected, idx)}
                      style={{ width: '100%', textAlign: 'left', padding: '12px 14px', background: bg, border: `1px solid ${border}`, color, fontSize: 13.5, cursor: answered ? 'default' : 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}
                    >
                      <span>{opt}</span>
                      {answered && isCorrect && <CheckCircle2 size={16} color="#4ade80" />}
                      {answered && isPicked && !isCorrect && <XCircle size={16} color="#f87171" />}
                    </button>
                  )
                })}
              </div>

              {choices[selected.id] !== undefined && (
                <>
                  <div style={{ padding: 14, background: choices[selected.id] === selected.correctIndex ? 'rgba(34,197,94,0.09)' : 'rgba(239,68,68,0.09)', border: `1px solid ${choices[selected.id] === selected.correctIndex ? 'rgba(74,222,128,0.35)' : 'rgba(248,113,113,0.35)'}`, display: 'grid', gap: 6 }}>
                    <div style={{ fontFamily: 'monospace', fontSize: 11.5, fontWeight: 700, color: choices[selected.id] === selected.correctIndex ? '#86efac' : '#fca5a5' }}>
                      {choices[selected.id] === selected.correctIndex
                        ? missedFirstTryIds.includes(selected.id)
                          ? 'CORRECT ON RETRY · 0 XP (learning only)'
                          : `CORRECT · +${selected.xp} XP RECORDED`
                        : 'NOT QUITE — REVIEW EXPLANATION'}
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.55 }}>{selected.explanation}</p>
                    {missedFirstTryIds.includes(selected.id) && (
                      <div style={{ fontSize: 11.5, color: '#fde68a', fontFamily: 'monospace' }}>
                        First attempt missed — retry for learning only (0 XP).
                      </div>
                    )}
                  </div>

                  {choices[selected.id] !== selected.correctIndex && (
                    <AiTutorSolution
                      questionId={selected.id}
                      selectedIndex={choices[selected.id]}
                      question={selected.question}
                      topic={selected.subtopic}
                      difficulty={selected.difficulty}
                      wrongOption={selected.options[choices[selected.id]] ?? ''}
                      correctOption={selected.options[selected.correctIndex] ?? ''}
                      explanation={selected.explanation}
                    />
                  )}
                </>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {choices[selected.id] !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setChoices(prev => {
                        const copy = { ...prev }
                        delete copy[selected.id]
                        return copy
                      })
                    }
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(200,214,232,0.22)', color: '#cbd5e1', fontFamily: 'monospace', fontSize: 12, cursor: 'pointer' }}
                  >
                    <RotateCcw size={13} /> {missedFirstTryIds.includes(selected.id) ? 'Practice Retry (0 XP)' : 'Retry'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAskDoubt(selected)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 14px', background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.42)', color: '#e0f2fe', fontFamily: 'monospace', fontSize: 12, cursor: 'pointer' }}
                >
                  <Sparkles size={14} /> Ask AI Doubt
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

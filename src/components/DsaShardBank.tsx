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

function diffClass(diff: PracticeDifficulty) {
  if (diff === 'Beginner') return 'easy'
  if (diff === 'Intermediate') return 'medium'
  return 'hard'
}

export function DsaShardBank({
  solvedIds,
  missedFirstTryIds,
  bookmarks,
  onMarkSolved,
  onMarkMissed,
  onToggleBookmark,
  onAskDoubt,
}: {
  solvedIds: string[]
  missedFirstTryIds: string[]
  bookmarks: string[]
  onMarkSolved: (item: DsaShardItem) => void
  onMarkMissed: (id: string) => void
  onToggleBookmark: (id: string) => void
  onAskDoubt: (item: DsaShardItem) => void
  cardStyle?: Record<string, string | number>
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
    if (idx === item.correctIndex) onMarkSolved(item)
    else if (!solvedIds.includes(item.id)) onMarkMissed(item.id)
  }

  return (
    <div className="ps-container">
      {/* Compact Shard Selector Strip */}
      {manifest && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {manifest.shards.map(sh => {
            const picked = sh.slug === shardSlug
            return (
              <button
                key={sh.slug}
                type="button"
                onClick={() => setShardSlug(sh.slug)}
                style={{
                  height: 32,
                  padding: '0 11px',
                  borderRadius: 7,
                  border: `1px solid ${picked ? 'rgba(225,29,72,0.55)' : 'rgba(255,255,255,0.08)'}`,
                  background: picked ? 'rgba(225,29,72,0.12)' : '#0e1014',
                  color: picked ? '#f4f4f5' : '#a1a1aa',
                  fontSize: 12.5,
                  fontWeight: picked ? 600 : 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>{sh.name}</span>
                <span className="ps-mono" style={{ fontSize: 11, color: '#71717a' }}>{sh.total}</span>
              </button>
            )
          })}
        </div>
      )}

      {(manifestErr || loadErr) && (
        <div className="ps-nested" style={{ color: '#fcd34d', fontSize: 13 }}>{loadErr || manifestErr}</div>
      )}

      {/* Clean Filter Row */}
      <div className="ps-card" style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 180 }}>
          <Search size={14} color="#71717a" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            className="ps-input"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search AI-Era DSA questions…"
            style={{ width: '100%', boxSizing: 'border-box', paddingLeft: 32, paddingRight: 10 }}
          />
        </div>
        <select className="ps-select" value={diffFilter} onChange={e => setDiffFilter(e.target.value as 'All' | PracticeDifficulty)}>
          <option value="All">All Difficulty</option>
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>
        <select className="ps-select" value={tagFilter} onChange={e => setTagFilter(e.target.value)}>
          {TAG_OPTIONS.map(t => (
            <option key={t} value={t}>{t === 'All' ? 'All Tags' : t}</option>
          ))}
        </select>
        <select className="ps-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)}>
          <option value="All">All Status</option>
          <option value="Solved">Solved</option>
          <option value="Unsolved">Unsolved</option>
          <option value="Saved">Bookmarked</option>
        </select>
      </div>

      {/* Split Content */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, alignItems: 'start' }}>
        <div className="ps-card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: 680 }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#71717a' }}>
            <span>{shardSlug}</span>
            <span className="ps-mono">{loading ? 'Loading…' : `${filtered.length} matched`}</span>
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loading ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#a1a1aa', fontSize: 13 }}>Loading shard…</div>
            ) : paged.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: '#71717a', fontSize: 13 }}>No matching items.</div>
            ) : (
              paged.map(item => {
                const isSel = selected?.id === item.id
                const isSolved = solvedIds.includes(item.id)
                const isMissed = missedFirstTryIds.includes(item.id)
                const isSaved = bookmarks.includes(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`ps-list-row${isSel ? ' is-selected' : ''}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: isSolved ? '#6ee7b7' : '#f4f4f5', lineHeight: 1.4 }}>
                        {item.question}
                      </span>
                      {isSaved && <Bookmark size={12} fill="#f59e0b" color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: '#71717a' }}>
                      <span className={`ps-diff-dot ${diffClass(item.difficulty)}`} />
                      <span>{item.difficulty}</span>
                      <span>· {item.tag}</span>
                      {isMissed && !isSolved && <span style={{ color: '#fcd34d' }}>· 0 XP</span>}
                      <span className="ps-mono" style={{ marginLeft: 'auto' }}>
                        {isSolved ? '✓' : isMissed ? '0 XP' : `+${item.xp}`}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>

          {!loading && totalPages > 1 && (
            <div style={{ padding: '10px 14px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" disabled={safePage <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                Prev
              </button>
              <span className="ps-mono" style={{ fontSize: 12, color: '#a1a1aa' }}>
                {safePage} / {totalPages}
              </span>
              <button type="button" className="ps-btn ps-btn-secondary ps-btn-sm" disabled={safePage >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                Next
              </button>
            </div>
          )}
        </div>

        {/* Question Detail Card */}
        <div className="ps-card" style={{ padding: 22, display: 'grid', gap: 16 }}>
          {!selected ? (
            <div style={{ color: '#71717a', fontSize: 13 }}>Select a question to start solving.</div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`ps-badge ${diffClass(selected.difficulty)}`}>{selected.difficulty}</span>
                  <span className="ps-badge">{selected.tag}</span>
                  <span className="ps-mono" style={{ fontSize: 12, color: '#71717a' }}>{selected.subtopic}</span>
                </div>
                <button
                  type="button"
                  className="ps-btn ps-btn-secondary ps-btn-sm"
                  onClick={() => onToggleBookmark(selected.id)}
                >
                  <Bookmark size={13} fill={bookmarks.includes(selected.id) ? '#f59e0b' : 'none'} color={bookmarks.includes(selected.id) ? '#f59e0b' : 'currentColor'} />
                  {bookmarks.includes(selected.id) ? 'Saved' : 'Save'}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, lineHeight: 1.45, color: '#f4f4f5' }}>
                {selected.question}
              </h2>

              <div style={{ display: 'grid', gap: 8 }}>
                {selected.options.map((opt, idx) => {
                  const picked = choices[selected.id]
                  const answered = picked !== undefined
                  const isCorrect = idx === selected.correctIndex
                  const isPicked = idx === picked
                  const cls = answered
                    ? isCorrect
                      ? 'ps-mcq-opt is-correct'
                      : isPicked
                      ? 'ps-mcq-opt is-wrong'
                      : 'ps-mcq-opt'
                    : 'ps-mcq-opt'
                  return (
                    <button key={idx} type="button" disabled={answered} className={cls} onClick={() => handlePick(selected, idx)}>
                      <span>{opt}</span>
                      {answered && isCorrect && <CheckCircle2 size={16} color="#10b981" />}
                      {answered && isPicked && !isCorrect && <XCircle size={16} color="#e11d48" />}
                    </button>
                  )
                })}
              </div>

              {choices[selected.id] !== undefined && (
                <>
                  <div className="ps-nested" style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: choices[selected.id] === selected.correctIndex ? '#6ee7b7' : '#fda4af' }}>
                      {choices[selected.id] === selected.correctIndex
                        ? missedFirstTryIds.includes(selected.id)
                          ? 'Correct on retry · 0 XP (learning only)'
                          : `Correct · +${selected.xp} XP recorded`
                        : 'Incorrect — review explanation'}
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, color: '#d4d4d8', lineHeight: 1.6 }}>{selected.explanation}</p>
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

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {choices[selected.id] !== undefined && (
                  <button
                    type="button"
                    className="ps-btn ps-btn-secondary"
                    onClick={() =>
                      setChoices(prev => {
                        const copy = { ...prev }
                        delete copy[selected.id]
                        return copy
                      })
                    }
                  >
                    <RotateCcw size={13} />
                    {missedFirstTryIds.includes(selected.id) ? 'Practice Retry (0 XP)' : 'Retry'}
                  </button>
                )}
                <button type="button" className="ps-btn ps-btn-secondary" onClick={() => onAskDoubt(selected)}>
                  <Sparkles size={14} color="#e11d48" /> Ask AI Tutor
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

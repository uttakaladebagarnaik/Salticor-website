import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Compass, Search } from 'lucide-react'
import '../styles/eventsPlatform.css'
import {
  FEATURE_CATEGORIES,
  FEATURE_REGISTRY,
  type FeatureCategoryId,
} from '../data/featureRegistry'

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawCat = searchParams.get('category') as FeatureCategoryId | null
  const validCat = rawCat && FEATURE_CATEGORIES.some(c => c.id === rawCat) ? rawCat : 'all'
  const [category, setCategory] = useState<'all' | FeatureCategoryId>(validCat)
  const [query, setQuery] = useState('')

  useEffect(() => {
    setCategory(validCat)
  }, [validCat])

  const selectCategory = (next: 'all' | FeatureCategoryId) => {
    setCategory(next)
    if (next === 'all') setSearchParams({})
    else setSearchParams({ category: next })
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return FEATURE_REGISTRY.filter(f => {
      if (category !== 'all' && f.category !== category) return false
      if (!q) return true
      return f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
    }).sort((a, b) => a.priority - b.priority)
  }, [category, query])

  return (
    <div className="ev-shell">
      <div className="ev-container">
        <section className="ev-hero">
          <div className="ev-eyebrow"><Compass size={14} /> SALTICOR FEATURE DIRECTORY</div>
          <h1>Explore All <span>{FEATURE_REGISTRY.length} Features</span>.</h1>
          <p>
            Single verified directory driven directly by <code>src/data/featureRegistry.ts</code>. Every functional public and learner-facing feature appears once with its canonical route and honest availability status.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18, alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#070B14', border: '1px solid #223047', borderRadius: 10, padding: '8px 12px', minWidth: 260, flex: '1 1 280px', maxWidth: 420 }}>
              <Search size={15} color="#94a3b8" />
              <input
                aria-label="Search SALTICOR features"
                style={{ background: 'transparent', border: 'none', outline: 'none', color: '#f8fafc', fontSize: 13.5, width: '100%' }}
                placeholder="Search tools, arenas, services..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>
          </div>
        </section>

        <div className="ev-tabs" role="tablist" aria-label="Filter features by category" style={{ marginTop: 20 }}>
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            className={`ev-tab${category === 'all' ? ' active' : ''}`}
            onClick={() => selectCategory('all')}
          >
            All ({FEATURE_REGISTRY.length})
          </button>
          {FEATURE_CATEGORIES.map(c => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={category === c.id}
              className={`ev-tab${category === c.id ? ' active' : ''}`}
              onClick={() => selectCategory(c.id)}
            >
              {c.title}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="ev-empty">No matching features found for &ldquo;{query}&rdquo;.</div>
        ) : (
          <div className="ev-grid ev-grid-3" style={{ gap: 14, marginTop: 14 }}>
            {filtered.map(feat => (
              <article key={feat.id} className="ev-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`ev-badge ${feat.status === 'live' ? 'ev-badge-cyan' : 'ev-badge-amber'}`}>
                    {feat.status === 'live' ? 'Live' : feat.status === 'config_required' ? 'Config Pending' : 'Draft'}
                  </span>
                  <span style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {feat.access === 'learner' ? 'Learner ID' : 'Public'}
                  </span>
                </div>
                <h3 style={{ marginTop: 4 }}>{feat.name}</h3>
                <p>{feat.description}</p>
                <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#64748b' }}>{feat.route}</span>
                  <Link to={feat.route} className="ev-btn ev-btn-ghost" style={{ padding: '6px 10px', fontSize: 12 }}>
                    Open <ArrowRight size={12} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

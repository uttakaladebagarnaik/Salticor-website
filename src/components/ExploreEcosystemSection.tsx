import { Link } from 'react-router-dom'
import { ArrowRight, Compass } from 'lucide-react'
import { FEATURE_CATEGORIES, getFeaturesByCategory } from '../data/featureRegistry'

const ACCENT_MAP: Record<string, { border: string; badge: string; glow: string }> = {
  cyan: { border: 'rgba(0,213,255,0.28)', badge: '#7dd3fc', glow: 'rgba(0,213,255,0.08)' },
  crimson: { border: 'rgba(229,57,53,0.34)', badge: '#fda4af', glow: 'rgba(229,57,53,0.08)' },
  amber: { border: 'rgba(245,158,11,0.32)', badge: '#fde68a', glow: 'rgba(245,158,11,0.07)' },
  emerald: { border: 'rgba(16,185,129,0.32)', badge: '#6ee7b7', glow: 'rgba(16,185,129,0.07)' },
  indigo: { border: 'rgba(129,140,248,0.32)', badge: '#c7d2fe', glow: 'rgba(129,140,248,0.08)' },
}

export function ExploreEcosystemSection() {
  return (
    <section
      className="home-section"
      aria-labelledby="ecosystem-heading"
      style={{ paddingTop: 48, paddingBottom: 40 }}
    >
      <div className="wrap">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: 14,
            marginBottom: 24,
          }}
        >
          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              <Compass size={13} /> EXPLORE THE SALTICOR ECOSYSTEM
            </div>
            <h2
              id="ecosystem-heading"
              style={{ margin: 0, fontSize: 'clamp(1.6rem, 3vw, 2.3rem)', letterSpacing: '-0.02em' }}
            >
              One connected platform.
            </h2>
            <p style={{ margin: '8px 0 0', color: '#94a3b8', maxWidth: 620, fontSize: 14.5, lineHeight: 1.55 }}>
              Everything you need to learn, build, compete and innovate — organized cleanly without duplicate buttons.
            </p>
          </div>
          <Link to="/explore" className="button button-small button-blue" style={{ whiteSpace: 'nowrap' }}>
            Full Feature Directory <ArrowRight size={14} />
          </Link>
        </div>

        <div
          className="ecosystem-grid"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 16,
          }}
        >
          {FEATURE_CATEGORIES.map(cat => {
            const accent = ACCENT_MAP[cat.accent] || ACCENT_MAP.cyan
            const items = getFeaturesByCategory(cat.id).filter(f => f.showInEcosystem).slice(0, 5)
            return (
              <article
                key={cat.id}
                style={{
                  flex: '1 1 320px',
                  maxWidth: 420,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  padding: 20,
                  borderRadius: 14,
                  background: `radial-gradient(420px 180px at 0% 0%, ${accent.glow}, transparent 68%), #0B101D`,
                  border: `1px solid ${accent.border}`,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
                }}
              >
                <div>
                  <span
                    style={{
                      fontFamily: 'monospace',
                      fontSize: 11,
                      letterSpacing: '0.08em',
                      color: accent.badge,
                      fontWeight: 700,
                    }}
                  >
                    CATEGORY {cat.code}
                  </span>
                  <h3 style={{ margin: '6px 0 4px', fontSize: 18, color: '#f8fafc' }}>{cat.title}</h3>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#94a3b8', lineHeight: 1.45 }}>{cat.subtitle}</p>
                </div>

                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                  {items.map(item => (
                    <li key={item.id}>
                      <Link
                        to={item.route}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          padding: '8px 10px',
                          borderRadius: 8,
                          textDecoration: 'none',
                          color: '#e2e8f0',
                          fontSize: 13,
                          fontWeight: 500,
                          background: 'rgba(15,23,42,0.7)',
                          border: '1px solid rgba(148,163,184,0.12)',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.name}
                        </span>
                        <ArrowRight size={12} color={accent.badge} style={{ flexShrink: 0 }} />
                      </Link>
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/explore?category=${cat.id}`}
                  style={{
                    marginTop: 'auto',
                    paddingTop: 6,
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: accent.badge,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  View all in {cat.title} <ArrowRight size={12} />
                </Link>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

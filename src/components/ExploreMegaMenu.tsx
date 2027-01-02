import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  Briefcase,
  ChevronDown,
  Code2,
  Compass,
  Rocket,
  Trophy,
  Users,
} from 'lucide-react'
import {
  FEATURE_CATEGORIES,
  FEATURE_REGISTRY,
  getFeaturesByCategory,
  type FeatureCategoryId,
} from '../data/featureRegistry'

const CATEGORY_ICONS: Record<FeatureCategoryId, typeof Code2> = {
  learn_practice: Code2,
  career_placement: Briefcase,
  compete_events: Trophy,
  build_innovate: Rocket,
  community_identity: Users,
}

const ACCENT_COLORS: Record<string, string> = {
  cyan: '#7dd3fc',
  crimson: '#fda4af',
  amber: '#fde68a',
  emerald: '#6ee7b7',
  indigo: '#c7d2fe',
}

export function ExploreMegaMenu() {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative' }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="nav-link nav-more-button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(v => !v)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      >
        Explore <ChevronDown size={13} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.16s ease' }} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Explore SALTICOR Ecosystem"
          style={{
            position: 'fixed',
            top: 56,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(920px, calc(100vw - 32px))',
            maxHeight: 'calc(100vh - 80px)',
            paddingTop: 12,
            zIndex: 80,
          }}
        >
        <div
          style={{
            overflowY: 'auto',
            maxHeight: 'calc(100vh - 96px)',
            background: '#080d18',
            border: '1px solid #223047',
            borderRadius: 16,
            boxShadow: '0 24px 64px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.06)',
            padding: 20,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 14,
            }}
          >
            {FEATURE_CATEGORIES.map(cat => {
              const Icon = CATEGORY_ICONS[cat.id]
              const color = ACCENT_COLORS[cat.accent] || '#7dd3fc'
              const items = getFeaturesByCategory(cat.id).filter(f => f.showInEcosystem).slice(0, 4)
              return (
                <div
                  key={cat.id}
                  style={{
                    flex: '1 1 255px',
                    maxWidth: 290,
                    background: '#0b101d',
                    border: '1px solid #1e2b3e',
                    borderRadius: 12,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Icon size={15} color={color} />
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: '#f8fafc', letterSpacing: '0.01em' }}>
                        {cat.title}
                      </span>
                    </div>
                    <Link
                      to={`/explore?category=${cat.id}`}
                      onClick={() => setOpen(false)}
                      style={{ fontSize: 11, color, textDecoration: 'none', fontWeight: 600 }}
                    >
                      All →
                    </Link>
                  </div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    {items.map(f => (
                      <Link
                        key={f.id}
                        to={f.route}
                        onClick={() => setOpen(false)}
                        style={{
                          display: 'block',
                          padding: '6px 8px',
                          borderRadius: 8,
                          textDecoration: 'none',
                          color: '#e2e8f0',
                          fontSize: 12.5,
                          lineHeight: 1.35,
                          border: '1px solid transparent',
                        }}
                      >
                        <div style={{ fontWeight: 600, color: '#f1f5f9' }}>{f.name}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                          {f.description.length > 58 ? `${f.description.slice(0, 58)}…` : f.description}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid #1e2b3e',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <span style={{ fontSize: 12, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Compass size={14} color="#00d5ff" /> {FEATURE_REGISTRY.length} verified public &amp; learner features in one registry.
            </span>
            <Link
              to="/explore"
              onClick={() => setOpen(false)}
              className="button button-small button-blue"
              style={{ whiteSpace: 'nowrap', minHeight: 36 }}
            >
              View All Features <ArrowRight size={13} />
            </Link>
          </div>
        </div>
        </div>
      )}
    </div>
  )
}

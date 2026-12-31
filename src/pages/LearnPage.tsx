import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Printer, Search } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'
import { ROADMAP_DOMAINS } from '../data/roadmaps'

export function LearnPage() {
  const [query, setQuery] = useState('')
  const [domainId, setDomainId] = useState('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ROADMAP_DOMAINS.filter(d => domainId === 'all' || d.id === domainId).map(d => ({
      ...d,
      stages: q
        ? d.stages.filter(
            s =>
              s.title.toLowerCase().includes(q) ||
              s.summary.toLowerCase().includes(q) ||
              s.tools.some(t => t.toLowerCase().includes(q)),
          )
        : d.stages,
    })).filter(d => d.stages.length > 0)
  }, [query, domainId])

  return (
    <LearnerWorkspaceShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }} className="no-print">
        <div>
          <span className="sd-badge sd-badge-cyan">ALL 6 DOMAINS · SEARCHABLE</span>
          <h1 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800 }}>
            Learning Hub &amp; Quick Handbooks
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8' }}>
            Search topics, tools, or code snippets across every track — printable A4 anytime.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/handbooks" className="sd-btn sd-btn-secondary sd-btn-sm">
            Tools Hub <ArrowRight size={13} />
          </Link>
          <button type="button" className="sd-btn sd-btn-primary sd-btn-sm" onClick={() => window.print()}>
            <Printer size={13} /> Print A4
          </button>
        </div>
      </header>

      <div className="sd-card no-print" style={{ display: 'grid', gap: 12, padding: 14 }}>
        <div style={{ position: 'relative', maxWidth: 420 }}>
          <Search size={15} color="#00d5ff" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            className="sd-input"
            style={{ paddingLeft: 34 }}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search React, SQL JOIN, pointers, OWASP, Docker…"
          />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button type="button" className={`sd-btn sd-btn-sm ${domainId === 'all' ? 'sd-btn-primary' : 'sd-btn-secondary'}`} onClick={() => setDomainId('all')}>
            All Domains
          </button>
          {ROADMAP_DOMAINS.map(d => (
            <button
              key={d.id}
              type="button"
              className={`sd-btn sd-btn-sm ${domainId === d.id ? 'sd-btn-primary' : 'sd-btn-secondary'}`}
              onClick={() => setDomainId(d.id)}
            >
              {d.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gap: 18 }}>
        {filtered.map(domain => (
          <section key={domain.id} style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 18, color: domain.accent }}>{domain.title}</h2>
              <Link to="/roadmaps" className="sd-btn sd-btn-secondary sd-btn-sm no-print">
                Open Roadmap <ArrowRight size={13} />
              </Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
              {domain.stages.map(s => (
                <article key={s.id} className="sd-card" style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className="sd-badge">{s.level}</span>
                    <span className="sd-badge sd-num">{s.estimatedMin} min</span>
                  </div>
                  <strong style={{ fontSize: 15 }}>{s.title}</strong>
                  <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', lineHeight: 1.55 }}>{s.summary}</p>
                  <pre className="sd-num" style={{ margin: 0, padding: 10, borderRadius: 8, background: '#080d18', fontSize: 11.5, overflowX: 'auto' }}>
                    {s.snippet}
                  </pre>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </LearnerWorkspaceShell>
  )
}

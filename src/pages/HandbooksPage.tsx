import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Printer, Wrench } from 'lucide-react'
import { LearnerWorkspaceShell } from '../components/LearnerWorkspaceShell'

const HANDBOOKS = [
  {
    title: 'HTML / CSS / JS / React / Vite Quick Handbook',
    accent: '#00d5ff',
    lines: [
      'Semantic HTML: header, nav, main, section, article, footer for accessibility & SEO.',
      'Layout: display: grid with repeat(auto-fit, minmax(240px, 1fr)) for responsive cards.',
      'React State: update arrays immutably via setItems(prev => [...prev, item]).',
      'Performance: lazy-load heavy routes/PDF libraries so index.js stays fast on mobile.',
    ],
  },
  {
    title: 'SQL Complete Query & Debugging Handbook',
    accent: '#f59e0b',
    lines: [
      'Filter order: FROM → JOIN → WHERE (rows) → GROUP BY → HAVING (groups) → ORDER BY → LIMIT.',
      'Use LEFT JOIN to keep unmatched parent rows; INNER JOIN drops them.',
      'Always use parameterized placeholders ($1 / ?) to eliminate SQL injection.',
      'Use DENSE_RANK() OVER (PARTITION BY dept ORDER BY xp DESC) for tie-safe cohorts.',
    ],
  },
  {
    title: 'Python & C Syntax + Pointer / OOP Handbook',
    accent: '#8b5cf6',
    lines: [
      'Python: never use mutable default args (`def f(x=[])`); default to None.',
      'Python: Counter, dict.get(), list comprehensions, and `with open(...)` save bugs.',
      'C: `&x` gets address, `*p` dereferences; pair every `malloc()` with `free()`.',
      'C strings end with `\\0`; always check array bounds (`i < n`).',
    ],
  },
  {
    title: 'DSA Patterns & Big-O Complexity Handbook',
    accent: '#10b981',
    lines: [
      'Hash Map / Set: O(1) average lookup — turns nested O(n²) loops into O(n).',
      'Binary Search: use `low + (high - low) / 2` to prevent integer overflow.',
      'Two Pointers / Sliding Window: ideal for sorted arrays & substring problems.',
      'DP Checklist: define state, base case, transition, and iteration order.',
    ],
  },
  {
    title: 'Cybersecurity & Linux Commands Handbook',
    accent: '#f43f5e',
    lines: [
      'SSH key least privilege: `chmod 600 ~/.ssh/id_ed25519`.',
      'Log triage pipeline: `grep -i "error" app.log | tail -n 20`.',
      'XSS prevention: use `textContent` over `innerHTML` and strict CSP without unsafe-inline.',
      'Key ports: SSH 22, DNS 53, HTTP 80, HTTPS 443. Helpline in India: 1930.',
    ],
  },
  {
    title: 'Git, API & Deployment Cheat Handbook',
    accent: '#38bdf8',
    lines: [
      'Always ignore `.env` and `node_modules/` inside `.gitignore`.',
      'Validate URLs strictly (https:// only) and rate-limit public API routes.',
      'Run dry-run + `npm run build` before deploying Workers or static assets.',
      'Handle loading, empty, error-with-retry, and success states in every UI.',
    ],
  },
]

const BIG_O_REF = [
  ['O(1)', 'Hash lookup, array index read', 'Instant'],
  ['O(log n)', 'Binary search, balanced BST', 'Very Fast'],
  ['O(n)', 'Single pass, two pointers, Set check', 'Linear'],
  ['O(n log n)', 'Merge sort, Timsort, heap sort', 'Fast Sort'],
  ['O(n²)', 'Nested loops (optimize when n > 10⁴)', 'Slow'],
]

export function HandbooksPage() {
  const [jsonInput, setJsonInput] = useState('{"name":"SALTICOR","free":true}')
  const [jsonOut, setJsonOut] = useState('')
  const [regexPat, setRegexPat] = useState('SLC-LRN-\\d{4,}')
  const [regexTxt, setRegexTxt] = useState('Verified ID: SLC-LRN-0001 and SLC-LRN-0042')
  const [b64In, setB64In] = useState('')
  const [b64Out, setB64Out] = useState('')

  const formatJson = () => {
    try {
      setJsonOut(JSON.stringify(JSON.parse(jsonInput), null, 2))
    } catch (err) {
      setJsonOut(`Invalid JSON: ${err instanceof Error ? err.message : 'parse error'}`)
    }
  }

  let regexMatches: string[] = []
  let regexErr = ''
  try {
    if (regexPat) {
      regexMatches = regexTxt.match(new RegExp(regexPat, 'g')) ?? []
    }
  } catch (err) {
    regexErr = err instanceof Error ? err.message : 'Invalid regex'
  }

  const decodeJwtOrBase64 = (mode: 'b64e' | 'b64d' | 'jwt') => {
    try {
      if (mode === 'b64e') setB64Out(btoa(unescape(encodeURIComponent(b64In))))
      else if (mode === 'b64d') setB64Out(decodeURIComponent(escape(atob(b64In.trim()))))
      else {
        const parts = b64In.trim().split('.')
        if (parts.length < 2) {
          setB64Out('Paste a JWT string (header.payload.signature).')
          return
        }
        const decodePart = (p: string) => atob(p.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((p.length + 3) % 4))
        setB64Out(`HEADER:\n${decodePart(parts[0])}\n\nPAYLOAD:\n${decodePart(parts[1])}`)
      }
    } catch {
      setB64Out('Could not decode input safely.')
    }
  }

  return (
    <LearnerWorkspaceShell>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }} className="no-print">
        <div>
          <span className="sd-badge sd-badge-cyan">PRINTABLE A4 + ZERO-LOGIN TOOLS</span>
          <h1 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.45rem, 3vw, 1.95rem)', fontWeight: 800 }}>
            Handbooks &amp; Tools Hub
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#94a3b8' }}>
            Concise revision handbooks + instant client-side developer utilities — zero cost, zero keys stored.
          </p>
        </div>
        <button type="button" className="sd-btn sd-btn-primary" onClick={() => window.print()}>
          <Printer size={14} /> Print All A4 Handbooks
        </button>
      </header>

      {/* 6 Printable Handbooks */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
        {HANDBOOKS.map(h => (
          <article key={h.title} className="sd-card" style={{ borderTop: `3px solid ${h.accent}`, display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 15.5 }}>{h.title}</h2>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.65, color: '#cbd5e1', display: 'grid', gap: 4 }}>
              {h.lines.map((ln, i) => (
                <li key={i}>{ln}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      {/* Quick Tools Directory */}
      <section className="no-print" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Wrench size={17} color="#00d5ff" /> Live SALTICOR Utilities
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {[
            ['Practice & Scratchpad', '/practice'],
            ['In-Browser Linux Terminal', '/terminal'],
            ['Scam & Phishing Check', '/scam-check'],
            ['Resume Studio & Repo Audit', '/pro'],
            ['1v1 Speed Duels', '/duel'],
            ['Campus Event Kit', '/squad-quiz'],
          ].map(([label, to]) => (
            <Link key={to} to={to} className="sd-card sd-card-hover" style={{ padding: '14px 16px', textDecoration: 'none', color: '#f4f7fb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13.5, fontWeight: 600 }}>
              <span>{label}</span>
              <ArrowRight size={14} color="#00d5ff" />
            </Link>
          ))}
        </div>
      </section>

      {/* Lightweight Built-In Client Helpers */}
      <section className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
        <div className="sd-card" style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>JSON Formatter / Validator</h3>
          <textarea rows={3} className="sd-textarea sd-num" value={jsonInput} onChange={e => setJsonInput(e.target.value)} />
          <button type="button" className="sd-btn sd-btn-primary sd-btn-sm" onClick={formatJson} style={{ width: 'fit-content' }}>
            Format &amp; Validate
          </button>
          {jsonOut && <pre className="sd-num" style={{ margin: 0, padding: 10, borderRadius: 8, background: '#080d18', fontSize: 12, overflowX: 'auto' }}>{jsonOut}</pre>}
        </div>

        <div className="sd-card" style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Safe Base64 / JWT Decoder</h3>
          <textarea rows={3} className="sd-textarea sd-num" value={b64In} onChange={e => setB64In(e.target.value)} placeholder="Paste Base64 text or JWT token…" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => decodeJwtOrBase64('b64e')}>Base64 Encode</button>
            <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => decodeJwtOrBase64('b64d')}>Base64 Decode</button>
            <button type="button" className="sd-btn sd-btn-primary sd-btn-sm" onClick={() => decodeJwtOrBase64('jwt')}>Decode JWT</button>
          </div>
          {b64Out && <pre className="sd-num" style={{ margin: 0, padding: 10, borderRadius: 8, background: '#080d18', fontSize: 11.5, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>{b64Out}</pre>}
        </div>

        <div className="sd-card" style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Regex Quick Tester</h3>
          <input className="sd-input sd-num" value={regexPat} onChange={e => setRegexPat(e.target.value)} placeholder="Pattern" />
          <input className="sd-input" value={regexTxt} onChange={e => setRegexTxt(e.target.value)} placeholder="Test string" />
          <div className="sd-num" style={{ fontSize: 12, color: regexErr ? '#fda4af' : '#6ee7b7' }}>
            {regexErr ? regexErr : `Matches (${regexMatches.length}): ${regexMatches.join(', ') || 'none'}`}
          </div>
        </div>

        <div className="sd-card" style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Big-O Complexity Reference</h3>
          <div style={{ display: 'grid', gap: 6, fontSize: 12.5 }}>
            {BIG_O_REF.map(([cx, ex, note]) => (
              <div key={cx} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 9px', borderRadius: 7, background: '#0c1322' }}>
                <strong className="sd-num" style={{ color: '#00d5ff' }}>{cx}</strong>
                <span style={{ color: '#cbd5e1', flex: 1 }}>{ex}</span>
                <span style={{ color: '#94a3b8' }}>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </LearnerWorkspaceShell>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, ExternalLink, FileText, Link2, MessageSquareCode, Share2, ShieldCheck, Sparkles, Trophy } from 'lucide-react'
import { Practice3DShell } from '../components/Practice3DShell'
import { readVerifiedLearner } from '../components/LearnerAccessGate'
import { FlexCardModal } from '../components/FlexCardModal'
import { getApiBase } from '../lib/api'

export function PlacementPage() {
  const session = readVerifiedLearner()
  const [urlInput, setUrlInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [showCard, setShowCard] = useState(false)

  useEffect(() => {
    document.title = 'Placement Hub | SALTICOR'
  }, [])

  const savePortfolio = async (e: FormEvent) => {
    e.preventDefault()
    if (!session?.learnerId) {
      setMsg({ ok: false, text: 'Unlock your SLC-LRN-XXXX ID first inside Practice or Career Hub.' })
      return
    }
    const clean = urlInput.trim()
    if (clean && !/^https:\/\/[^\s]+$/i.test(clean)) {
      setMsg({ ok: false, text: 'Portfolio URL must start with https://' })
      return
    }
    setSaving(true)
    setMsg(null)
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/set-portfolio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learner_id: session.learnerId, portfolio_url: clean }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; portfolio_url?: string | null }
      if (!res.ok || !data.ok) {
        setMsg({ ok: false, text: data.error || 'Could not save portfolio link.' })
        return
      }
      setMsg({ ok: true, text: data.portfolio_url ? 'Portfolio link published on Leaderboard & Bulk Verify!' : 'Portfolio link cleared.' })
    } catch {
      setMsg({ ok: false, text: 'Network error saving portfolio link.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Practice3DShell>
      <div className="ps-container" style={{ maxWidth: 1080 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            <span className="ps-badge easy" style={{ width: 'fit-content' }}>Free Launch Mode · All Career Tools Unlocked</span>
            <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 700, color: '#f4f4f5' }}>
              Placement &amp; Career Hub
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, color: '#a1a1aa', maxWidth: 620 }}>
              Every free career, portfolio, interview, and recruiter verification tool in one workspace for SALTICOR learners.
            </p>
          </div>
          <button type="button" className="ps-btn ps-btn-secondary" onClick={() => setShowCard(true)}>
            <Share2 size={14} /> Share SLC-VERIFIED Card
          </button>
        </div>

        {/* Career Tools Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
          {[
            { title: 'AI Mock Interviewer', desc: 'Multi-turn technical interviews with X/10 scoring & feedback.', icon: MessageSquareCode, to: '/pro' },
            { title: 'Resume & GitHub Review', desc: 'ATS estimate, red flags, and crisp project bullet rewrites.', icon: Sparkles, to: '/pro' },
            { title: 'A4 Cheat-Sheet Packs', desc: 'Printable Python, C, DSA, Linux, SQL & Cybersecurity sheets.', icon: BookOpen, to: '/pro' },
            { title: 'SLC-VERIFIED Transcript', desc: 'Printable proof-of-work transcript from live Supabase stats.', icon: FileText, to: '/pro' },
          ].map(card => {
            const Icon = card.icon
            return (
              <Link
                key={card.title}
                to={card.to}
                className="ps-card"
                style={{ padding: 18, textDecoration: 'none', color: '#f4f4f5', display: 'grid', gap: 10 }}
              >
                <Icon size={18} color="#e11d48" />
                <div style={{ fontSize: 14.5, fontWeight: 600 }}>{card.title}</div>
                <div style={{ fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.5 }}>{card.desc}</div>
                <span style={{ fontSize: 12, color: '#6ee7b7', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  Open Free Tool <ArrowRight size={12} />
                </span>
              </Link>
            )
          })}
        </div>

        {/* Featured Portfolio Link Editor */}
        <div className="ps-card" style={{ padding: 20, display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link2 size={16} color="#38bdf8" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Featured Portfolio Link (Free)</h2>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: '#a1a1aa' }}>
            Publish your GitHub, LinkedIn, or personal portfolio URL (`https://`) directly next to your name on `/leaderboard` and `/verify-batch`.
          </p>
          <form onSubmit={e => void savePortfolio(e)} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <input
              type="url"
              className="ps-input ps-mono"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="https://github.com/yourusername"
              style={{ flex: '1 1 260px', padding: '0 12px', height: 36 }}
            />
            <button type="submit" className="ps-btn ps-btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Portfolio URL'}
            </button>
          </form>
          {msg && <div style={{ fontSize: 12.5, color: msg.ok ? '#6ee7b7' : '#fb7185' }}>{msg.text}</div>}
        </div>

        {/* Recruiter Verification & Campus Wars */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
          <Link to="/verify-batch" className="ps-card" style={{ padding: 18, textDecoration: 'none', color: '#f4f4f5', display: 'grid', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 600 }}>
              <ShieldCheck size={16} color="#10b981" /> Recruiter Bulk Verify &amp; CSV
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.55 }}>
              Share `/verify-batch` with placement cells or recruiters to verify up to 25 Learner IDs and export CSV sheets with portfolio links.
            </p>
            <span style={{ fontSize: 12, color: '#7dd3fc', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Open Bulk Verify <ExternalLink size={12} />
            </span>
          </Link>

          <Link to="/leaderboard" className="ps-card" style={{ padding: 18, textDecoration: 'none', color: '#f4f4f5', display: 'grid', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 600 }}>
              <Trophy size={16} color="#f59e0b" /> Campus Wars &amp; Leaderboard
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.55 }}>
              Join your college squad, climb verified XP rankings, and showcase your public proof-of-work rank card.
            </p>
            <span style={{ fontSize: 12, color: '#fcd34d', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              View Leaderboard <ArrowRight size={12} />
            </span>
          </Link>

          <Link to="/duel" className="ps-card" style={{ padding: 18, textDecoration: 'none', color: '#f4f4f5', display: 'grid', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 600 }}>
              <Sparkles size={16} color="#fbbf24" /> 1v1 Live Speed Duels
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.55 }}>
              Challenge a friend on 3 timed questions (Cyber, DSA, Python/C/SQL) via a shareable zero-DB link.
            </p>
            <span style={{ fontSize: 12, color: '#fde68a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Start Speed Duel <ArrowRight size={12} />
            </span>
          </Link>

          <Link to="/scam-check" className="ps-card" style={{ padding: 18, textDecoration: 'none', color: '#f4f4f5', display: 'grid', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 600 }}>
              <ShieldCheck size={16} color="#38bdf8" /> Scam &amp; Phishing Check
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.55 }}>
              Free on-device scanner for suspicious SMS, WhatsApp forwards, fake internship fee links &amp; phishing URLs.
            </p>
            <span style={{ fontSize: 12, color: '#7dd3fc', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Check a Link <ArrowRight size={12} />
            </span>
          </Link>

          {session?.learnerId && (
            <Link to={`/u/${session.learnerId}`} className="ps-card" style={{ padding: 18, textDecoration: 'none', color: '#f4f4f5', display: 'grid', gap: 8 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 600 }}>
                <ExternalLink size={16} color="#6ee7b7" /> My Public Profile
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.55 }}>
                Share your public proof-of-work bio link (`{session.learnerId}`) with recruiters &amp; classmates.
              </p>
              <span style={{ fontSize: 12, color: '#6ee7b7', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                My Public Profile →
              </span>
            </Link>
          )}

          <Link to="/squad-quiz" className="ps-card" style={{ padding: 18, textDecoration: 'none', color: '#f4f4f5', display: 'grid', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 600 }}>
              <Sparkles size={16} color="#a78bfa" /> Club / Dept Quiz Builder
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.55 }}>
              Create a 3–10 question tech quiz encoded directly into a shareable URL link with zero database cost.
            </p>
            <span style={{ fontSize: 12, color: '#c4b5fd', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Create Club Quiz <ArrowRight size={12} />
            </span>
          </Link>
        </div>
      </div>

      {showCard && (
        <FlexCardModal
          payload={{
            title: 'SLC-VERIFIED Profile',
            subtitle: 'SALTICOR Placement & Career Hub',
            metricLabel: 'Verified Credential',
            metricValue: session?.learnerId || 'SLC-VERIFIED',
            learnerId: session?.learnerId,
            learnerName: session?.name,
            accent: '#10b981',
          }}
          onClose={() => setShowCard(false)}
        />
      )}
    </Practice3DShell>
  )
}

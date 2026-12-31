import { useEffect, useRef, useState } from 'react'
import { Check, Lock, Printer, Sparkles, Trash2, Upload } from 'lucide-react'
import { getApiBase } from '../../lib/api'

type TemplateId = 'coral' | 'classic' | 'split' | 'minimal'

type ResumeData = {
  fullName: string
  headline: string
  email: string
  phone: string
  location: string
  github: string
  linkedin: string
  summary: string
  education: string
  skills: string
  projects: string
  experience: string
  certifications: string
  photo: string
  template: TemplateId
}

const TEMPLATES: Array<{ id: TemplateId; name: string; tag: string }> = [
  { id: 'coral', name: 'Modern Coral', tag: 'Two-Column' },
  { id: 'classic', name: 'ATS Classic', tag: 'Recruiter Safe' },
  { id: 'split', name: 'Executive Split', tag: 'Sidebar Photo' },
  { id: 'minimal', name: 'Tech Minimal', tag: 'Engineering' },
]

function emptyResume(name: string): ResumeData {
  return {
    fullName: name || 'Your Full Name',
    headline: 'Aspiring Software & Cybersecurity Engineer',
    email: '',
    phone: '',
    location: 'India',
    github: '',
    linkedin: '',
    summary: 'Student developer passionate about building clean, secure web applications and solving real-world engineering problems.',
    education: 'B.Tech in Computer Science — University Name (2023–2027)',
    skills: 'Python, JavaScript, React, SQL, Linux, Git, Cybersecurity Basics',
    projects: '• Built a full-stack task tracker with JWT authentication and responsive UI.\n• Automated log analysis script in Python to flag repeated failed logins.',
    experience: '• Open-Source Contributor / Student Tech Lead — Built club portal & led peer workshops.',
    certifications: '• SALTICOR Verified Learner Credential',
    photo: '',
    template: 'coral',
  }
}

export function ResumeStudio({
  learnerId,
  learnerName,
  onPracticeRepo,
}: {
  learnerId: string
  learnerName: string
  onPracticeRepo?: (repoSummary: string) => void
}) {
  const storageKey = `salticor_resume_v1_${learnerId}`
  const [mode, setMode] = useState<'builder' | 'reviewer' | 'repo'>('builder')
  const [repoUrl, setRepoUrl] = useState('')
  const [repoBusy, setRepoBusy] = useState(false)
  const [repoErr, setRepoErr] = useState('')
  const [repoAudit, setRepoAudit] = useState<{
    repo: { full_name: string; description: string; language: string; stars: number }
    score: number
    findings: string[]
    questions: string[]
    interview_cv_summary: string
  } | null>(null)
  const [data, setData] = useState<ResumeData>(() => emptyResume(learnerName))
  const [aiResult, setAiResult] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [reviewText, setReviewText] = useState('')
  const [reviewOut, setReviewOut] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const photoRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ResumeData>
        setData(prev => ({ ...prev, ...parsed }))
      }
    } catch {
      // Ignore invalid JSON
    }
  }, [storageKey])

  useEffect(() => {
    if (!learnerId) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
    } catch {
      // Ignore quota
    }
  }, [storageKey, learnerId, data])

  const update = <K extends keyof ResumeData>(key: K, val: ResumeData[K]) => {
    setData(prev => ({ ...prev, [key]: val }))
  }

  const handlePhotoUpload = (file: File | null) => {
    if (!file) return
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      setNotice('Please upload a JPG, PNG, or WebP image.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const max = 260
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        update('photo', canvas.toDataURL('image/jpeg', 0.84))
        setNotice('Photo resized and saved privately to your learner profile.')
      }
      img.src = String(reader.result ?? '')
    }
    reader.readAsDataURL(file)
  }

  const compileResumeText = () =>
    [
      data.fullName,
      data.headline,
      `Summary: ${data.summary}`,
      `Skills: ${data.skills}`,
      `Education: ${data.education}`,
      `Projects:\n${data.projects}`,
      `Experience:\n${data.experience}`,
      `Certifications:\n${data.certifications}`,
    ].join('\n\n')

  const callAi = async (aiMode: 'enhance_bullet' | 'ats_score' | 'review', content: string) => {
    const apiBase = getApiBase().replace(/\/+$/, '')
    const res = await fetch(`${apiBase}/api/public/pro/review-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ learner_id: learnerId, mode: aiMode, content }),
    })
    return (await res.json().catch(() => ({}))) as { ok?: boolean; review?: string; error?: string }
  }

  const runBuilderAi = async (aiMode: 'enhance_bullet' | 'ats_score') => {
    if (!learnerId || aiBusy) return
    setAiBusy(true)
    setAiResult('')
    try {
      const target = aiMode === 'enhance_bullet' ? data.projects || data.experience : compileResumeText()
      const d = await callAi(aiMode, target)
      setAiResult(d.review || d.error || 'AI could not analyze right now.')
    } catch {
      setAiResult('Network error contacting AI service.')
    } finally {
      setAiBusy(false)
    }
  }

  const runReviewer = async () => {
    if (!learnerId || !reviewText.trim() || reviewBusy) return
    setReviewBusy(true)
    setReviewOut('')
    try {
      const d = await callAi('review', reviewText.trim())
      setReviewOut(d.review || d.error || 'AI could not generate review right now.')
    } catch {
      setReviewOut('Network error contacting AI reviewer.')
    } finally {
      setReviewBusy(false)
    }
  }

  const runRepoAudit = async () => {
    if (!repoUrl.trim() || repoBusy) return
    setRepoBusy(true)
    setRepoErr('')
    setRepoAudit(null)
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/pro/audit-repo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learner_id: learnerId, repo_url: repoUrl.trim() }),
      })
      const d = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        error?: string
        repo?: { full_name: string; description: string; language: string; stars: number }
        score?: number
        findings?: string[]
        questions?: string[]
        interview_cv_summary?: string
      }
      if (!res.ok || !d.ok || !d.repo) {
        setRepoErr(d.error || 'Could not audit that repository.')
        return
      }
      setRepoAudit({
        repo: d.repo,
        score: Number(d.score ?? 0),
        findings: d.findings ?? [],
        questions: d.questions ?? [],
        interview_cv_summary: d.interview_cv_summary ?? '',
      })
    } catch {
      setRepoErr('Network error auditing GitHub repository.')
    } finally {
      setRepoBusy(false)
    }
  }

  const clearMyData = () => {
    const fresh = emptyResume(learnerName)
    setData(fresh)
    setAiResult('')
    setNotice(`Cleared saved resume & photo for ${learnerId}.`)
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // ignore
    }
  }

  const skillList = data.skills
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Top Mode & Isolation Header */}
      <div className="ch-card no-print" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 14 }}>
        <div className="ch-tabs" style={{ padding: 4 }}>
          <button type="button" className={`ch-tab${mode === 'builder' ? ' is-current' : ''}`} onClick={() => setMode('builder')}>
            ATS Resume Builder
          </button>
          <button type="button" className={`ch-tab${mode === 'reviewer' ? ' is-current' : ''}`} onClick={() => setMode('reviewer')}>
            AI Resume &amp; GitHub Reviewer
          </button>
          <button type="button" className={`ch-tab${mode === 'repo' ? ' is-current' : ''}`} onClick={() => setMode('repo')}>
            GitHub Repo Audit
          </button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="ch-badge ch-badge-lock">
            <Lock size={12} /> Private · Locked to {learnerId}
          </span>
          <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={clearMyData}>
            <Trash2 size={13} /> Clear My Data
          </button>
        </div>
      </div>

      {notice && (
        <div className="no-print" style={{ padding: '9px 14px', borderRadius: 10, background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', fontSize: 12.5 }}>
          {notice}
        </div>
      )}

      {mode === 'repo' ? (
        <div className="ch-card" style={{ display: 'grid', gap: 14 }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: 19, fontWeight: 800 }}>GitHub Repo Code Roaster &amp; Security Audit</h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ch-muted)' }}>
              Enter any public GitHub URL to scan root hygiene, exposed `.env`/secret patterns, and get 3 custom interview questions.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <input
              type="url"
              className="ch-input ch-mono"
              style={{ flex: '1 1 280px' }}
              value={repoUrl}
              onChange={e => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
            />
            <button type="button" className="ch-btn ch-btn-primary" disabled={repoBusy || !repoUrl.trim()} onClick={() => void runRepoAudit()}>
              <Sparkles size={14} /> {repoBusy ? 'Scanning…' : 'Audit Repo'}
            </button>
          </div>
          {repoErr && (
            <div style={{ padding: '10px 12px', borderRadius: 10, background: '#fff1f2', color: '#be123c', border: '1px solid #fecdd3', fontSize: 13 }}>
              {repoErr}
            </div>
          )}
          {repoAudit && (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: 14, borderRadius: 12, background: '#fff7f4', border: '1px solid var(--ch-border-strong)' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{repoAudit.repo.full_name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ch-muted)' }}>{repoAudit.repo.language} · ★ {repoAudit.repo.stars}</div>
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, color: repoAudit.score >= 80 ? '#047857' : repoAudit.score >= 55 ? '#b45309' : '#be123c' }}>
                  {repoAudit.score}/100
                </div>
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                <strong style={{ fontSize: 13 }}>Security &amp; Hygiene Findings</strong>
                {repoAudit.findings.map((f, i) => (
                  <div key={i} style={{ fontSize: 13, padding: '8px 11px', borderRadius: 9, background: '#ffffff', border: '1px solid rgba(24,24,27,0.1)' }}>
                    • {f}
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                <strong style={{ fontSize: 13 }}>3 Repo-Specific Interview Questions</strong>
                {repoAudit.questions.map((q, i) => (
                  <div key={i} style={{ fontSize: 13, padding: '8px 11px', borderRadius: 9, background: '#fff1f2', border: '1px solid #fecdd3' }}>
                    {i + 1}. {q}
                  </div>
                ))}
              </div>
              {onPracticeRepo && (
                <button
                  type="button"
                  className="ch-btn ch-btn-primary"
                  style={{ width: 'fit-content' }}
                  onClick={() => onPracticeRepo(repoAudit.interview_cv_summary)}
                >
                  Practice with Ananya Rao →
                </button>
              )}
            </div>
          )}
        </div>
      ) : mode === 'reviewer' ? (
        <div className="ch-card" style={{ display: 'grid', gap: 14 }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: 19, fontWeight: 800 }}>AI Resume &amp; GitHub Reviewer</h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ch-muted)' }}>
              Paste resume bullets, GitHub README notes, or project descriptions for an ATS score, red flags, and crisp rewrites.
            </p>
          </div>
          <textarea
            rows={8}
            className="ch-textarea"
            value={reviewText}
            onChange={e => setReviewText(e.target.value)}
            placeholder="Paste your resume bullets, GitHub bio, or project summary…"
          />
          <div>
            <button type="button" className="ch-btn ch-btn-primary" disabled={reviewBusy || !reviewText.trim()} onClick={() => void runReviewer()}>
              <Sparkles size={14} /> {reviewBusy ? 'Analyzing…' : 'Review My Profile'}
            </button>
          </div>
          {reviewOut && (
            <div style={{ padding: 16, borderRadius: 12, background: '#fff7f4', border: '1px solid var(--ch-border-strong)', whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.65 }}>
              {reviewOut}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16, alignItems: 'start' }}>
          {/* Left Editor */}
          <div className="ch-card no-print" style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--ch-muted)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                1. Choose Template
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {TEMPLATES.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => update('template', t.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 11,
                      cursor: 'pointer',
                      border: data.template === t.id ? '2px solid #ec4899' : '1px solid rgba(24,24,27,0.14)',
                      background: data.template === t.id ? '#fff1f2' : '#ffffff',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#18181b' }}>{t.name}</div>
                      <div style={{ fontSize: 11, color: '#71717a' }}>{t.tag}</div>
                    </div>
                    {data.template === t.id && <Check size={15} color="#e11d48" />}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={e => handlePhotoUpload(e.target.files?.[0] ?? null)} />
              {data.photo ? (
                <img src={data.photo} alt="Profile" style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', border: '2px solid #ec4899' }} />
              ) : (
                <div style={{ width: 52, height: 52, borderRadius: 12, background: '#ffe4ec', color: '#e11d48', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
                  {(data.fullName || 'SL').slice(0, 2).toUpperCase()}
                </div>
              )}
              <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" onClick={() => photoRef.current?.click()}>
                <Upload size={13} /> Upload Photo (Optional)
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <input className="ch-input" placeholder="Full Name" value={data.fullName} onChange={e => update('fullName', e.target.value)} />
              <input className="ch-input" placeholder="Headline / Role" value={data.headline} onChange={e => update('headline', e.target.value)} />
              <input className="ch-input" placeholder="Email" value={data.email} onChange={e => update('email', e.target.value)} />
              <input className="ch-input" placeholder="Phone" value={data.phone} onChange={e => update('phone', e.target.value)} />
              <input className="ch-input" placeholder="Location" value={data.location} onChange={e => update('location', e.target.value)} />
              <input className="ch-input" placeholder="GitHub URL" value={data.github} onChange={e => update('github', e.target.value)} />
            </div>
            <input className="ch-input" placeholder="LinkedIn URL" value={data.linkedin} onChange={e => update('linkedin', e.target.value)} />
            <textarea className="ch-textarea" rows={2} placeholder="Professional Summary" value={data.summary} onChange={e => update('summary', e.target.value)} />
            <input className="ch-input" placeholder="Skills (comma-separated)" value={data.skills} onChange={e => update('skills', e.target.value)} />
            <textarea className="ch-textarea" rows={2} placeholder="Education" value={data.education} onChange={e => update('education', e.target.value)} />
            <textarea className="ch-textarea" rows={3} placeholder="Projects (one bullet per line)" value={data.projects} onChange={e => update('projects', e.target.value)} />
            <textarea className="ch-textarea" rows={2} placeholder="Experience" value={data.experience} onChange={e => update('experience', e.target.value)} />
            <textarea className="ch-textarea" rows={2} placeholder="Certifications" value={data.certifications} onChange={e => update('certifications', e.target.value)} />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" disabled={aiBusy} onClick={() => void runBuilderAi('enhance_bullet')}>
                <Sparkles size={13} /> {aiBusy ? 'Working…' : 'AI Enhance Bullet'}
              </button>
              <button type="button" className="ch-btn ch-btn-soft ch-btn-sm" disabled={aiBusy} onClick={() => void runBuilderAi('ats_score')}>
                <Sparkles size={13} /> ATS Score Check
              </button>
              <button type="button" className="ch-btn ch-btn-primary ch-btn-sm" onClick={() => window.print()}>
                <Printer size={13} /> Download A4 PDF
              </button>
            </div>

            {aiResult && (
              <div style={{ padding: 13, borderRadius: 12, background: '#fff7f4', border: '1px solid var(--ch-border-strong)', whiteSpace: 'pre-wrap', fontSize: 12.5, lineHeight: 1.6 }}>
                {aiResult}
              </div>
            )}
          </div>

          {/* Right Live A4 Preview */}
          <div className="ch-a4-preview ch-print-only-area">
            {data.template === 'coral' && (
              <div style={{ display: 'grid', gap: 14 }}>
                <div style={{ padding: '16px 18px', borderRadius: 10, background: 'linear-gradient(135deg, #ff6b2b, #ec4899, #e11d48)', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.4 }}>{data.fullName}</div>
                    <div style={{ fontSize: 12.5, opacity: 0.92 }}>{data.headline}</div>
                    <div style={{ fontSize: 11, opacity: 0.88, marginTop: 4 }}>
                      {[data.email, data.phone, data.location].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  {data.photo && <img src={data.photo} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', border: '2px solid rgba(255,255,255,0.85)' }} />}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
                  <div style={{ display: 'grid', gap: 12 }}>
                    <section><h4 style={{ margin: '0 0 4px', color: '#e11d48', fontSize: 11.5, letterSpacing: 0.8 }}>SUMMARY</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.summary}</div></section>
                    <section><h4 style={{ margin: '0 0 4px', color: '#e11d48', fontSize: 11.5, letterSpacing: 0.8 }}>PROJECTS</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.projects}</div></section>
                    <section><h4 style={{ margin: '0 0 4px', color: '#e11d48', fontSize: 11.5, letterSpacing: 0.8 }}>EXPERIENCE</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.experience}</div></section>
                  </div>
                  <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
                    <section><h4 style={{ margin: '0 0 4px', color: '#ff6b2b', fontSize: 11.5, letterSpacing: 0.8 }}>SKILLS</h4><div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{skillList.map(s => <span key={s} style={{ fontSize: 10.5, padding: '2px 7px', borderRadius: 99, background: '#fff1f2', color: '#9f1239' }}>{s}</span>)}</div></section>
                    <section><h4 style={{ margin: '0 0 4px', color: '#ff6b2b', fontSize: 11.5, letterSpacing: 0.8 }}>EDUCATION</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.education}</div></section>
                    <section><h4 style={{ margin: '0 0 4px', color: '#ff6b2b', fontSize: 11.5, letterSpacing: 0.8 }}>CERTIFICATIONS</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.certifications}</div></section>
                  </div>
                </div>
              </div>
            )}

            {data.template === 'classic' && (
              <div style={{ display: 'grid', gap: 12, fontFamily: 'Georgia, serif' }}>
                <div style={{ textAlign: 'center', borderBottom: '2px solid #18181b', paddingBottom: 8 }}>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{data.fullName}</div>
                  <div style={{ fontSize: 12, color: '#3f3f46' }}>{[data.email, data.phone, data.location, data.github, data.linkedin].filter(Boolean).join(' | ')}</div>
                </div>
                <section><h4 style={{ margin: '0 0 3px', borderBottom: '1px solid #d4d4d8', fontSize: 12 }}>SUMMARY</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.summary}</div></section>
                <section><h4 style={{ margin: '0 0 3px', borderBottom: '1px solid #d4d4d8', fontSize: 12 }}>EDUCATION</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.education}</div></section>
                <section><h4 style={{ margin: '0 0 3px', borderBottom: '1px solid #d4d4d8', fontSize: 12 }}>TECHNICAL SKILLS</h4><div>{data.skills}</div></section>
                <section><h4 style={{ margin: '0 0 3px', borderBottom: '1px solid #d4d4d8', fontSize: 12 }}>PROJECTS</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.projects}</div></section>
                <section><h4 style={{ margin: '0 0 3px', borderBottom: '1px solid #d4d4d8', fontSize: 12 }}>EXPERIENCE</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.experience}</div></section>
                <section><h4 style={{ margin: '0 0 3px', borderBottom: '1px solid #d4d4d8', fontSize: 12 }}>CERTIFICATIONS</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.certifications}</div></section>
              </div>
            )}

            {data.template === 'split' && (
              <div style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: 18, minHeight: 540 }}>
                <aside style={{ background: '#fff1f2', padding: 14, borderRadius: 10, display: 'grid', gap: 12, alignContent: 'start' }}>
                  {data.photo && <img src={data.photo} alt="" style={{ width: '100%', aspectRatio: '1/1', borderRadius: 10, objectFit: 'cover' }} />}
                  <div><h4 style={{ margin: '0 0 4px', color: '#be123c', fontSize: 11 }}>CONTACT</h4><div style={{ fontSize: 11, wordBreak: 'break-word' }}>{[data.email, data.phone, data.location, data.github].filter(Boolean).join('\n')}</div></div>
                  <div><h4 style={{ margin: '0 0 4px', color: '#be123c', fontSize: 11 }}>SKILLS</h4><div style={{ fontSize: 11.5 }}>{data.skills}</div></div>
                  <div><h4 style={{ margin: '0 0 4px', color: '#be123c', fontSize: 11 }}>CERTS</h4><div style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>{data.certifications}</div></div>
                </aside>
                <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
                  <div><div style={{ fontSize: 22, fontWeight: 800, color: '#18181b' }}>{data.fullName}</div><div style={{ color: '#e11d48', fontWeight: 600 }}>{data.headline}</div></div>
                  <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#52525b' }}>PROFILE</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.summary}</div></section>
                  <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#52525b' }}>PROJECTS</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.projects}</div></section>
                  <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#52525b' }}>EXPERIENCE</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.experience}</div></section>
                  <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#52525b' }}>EDUCATION</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.education}</div></section>
                </div>
              </div>
            )}

            {data.template === 'minimal' && (
              <div style={{ display: 'grid', gap: 13 }}>
                <div style={{ borderLeft: '4px solid #ff6b2b', paddingLeft: 12 }}>
                  <div style={{ fontSize: 21, fontWeight: 800 }}>{data.fullName}</div>
                  <div style={{ fontSize: 12.5, color: '#52525b' }}>{data.headline}</div>
                  <div className="ch-mono" style={{ fontSize: 10.5, color: '#71717a', marginTop: 3 }}>
                    {[data.email, data.github, data.linkedin].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{data.summary}</div>
                <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#ff6b2b' }}>// STACK</h4><div className="ch-mono" style={{ fontSize: 11.5 }}>{data.skills}</div></section>
                <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#ff6b2b' }}>// PROJECTS</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.projects}</div></section>
                <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#ff6b2b' }}>// EXPERIENCE</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.experience}</div></section>
                <section><h4 style={{ margin: '0 0 4px', fontSize: 11.5, color: '#ff6b2b' }}>// EDUCATION &amp; CERTS</h4><div style={{ whiteSpace: 'pre-wrap' }}>{data.education}{'\n'}{data.certifications}</div></section>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

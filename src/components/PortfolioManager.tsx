import { useEffect, useState, type FormEvent } from 'react'
import { Check, ExternalLink, Save } from 'lucide-react'
import { supabase } from '../supabase'
import {
  getBaselinePortfolios,
  mergePortfolioRecord,
  sanitizeSocialLinks,
  type MemberPortfolioRecord,
  type PortfolioEntry,
  type PortfolioProject,
} from '../data/portfolios'

function linesToEntries(text: string): PortfolioEntry[] {
  return text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const [title = '', org = '', period = '', description = ''] = line.split('|').map(p => p.trim())
      return { title, org: org || undefined, period: period || undefined, description: description || undefined }
    })
    .filter(e => e.title)
}

function entriesToLines(entries: PortfolioEntry[]): string {
  return entries
    .map(e => [e.title, e.org ?? '', e.period ?? '', e.description ?? ''].filter((v, idx, arr) => v || arr.slice(idx + 1).some(Boolean)).join(' | '))
    .join('\n')
}

function linesToProjects(text: string): PortfolioProject[] {
  return text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const [title = '', url = '', stack = '', description = ''] = line.split('|').map(p => p.trim())
      return {
        title,
        url: url || undefined,
        stack: stack ? stack.split(',').map(s => s.trim()).filter(Boolean) : [],
        description: description || undefined,
      }
    })
    .filter(p => p.title)
}

function projectsToLines(projects: PortfolioProject[]): string {
  return projects
    .map(p => [p.title, p.url ?? '', (p.stack ?? []).join(', '), p.description ?? ''].join(' | '))
    .join('\n')
}

function csvToArr(text: string): string[] {
  return text.split(',').map(s => s.trim()).filter(Boolean)
}

export function PortfolioManager() {
  const baselines = getBaselinePortfolios()
  const [options, setOptions] = useState<Array<{ member_id: string; full_name: string; designation: string }>>(
    baselines.map(b => ({ member_id: b.member_id, full_name: b.full_name, designation: b.designation })),
  )
  const [selectedId, setSelectedId] = useState(baselines[0].member_id)
  const [form, setForm] = useState<MemberPortfolioRecord>(baselines[0])
  const [educationText, setEducationText] = useState('')
  const [projectsText, setProjectsText] = useState('')
  const [achievementsText, setAchievementsText] = useState('')
  const [certificationsText, setCertificationsText] = useState('')
  const [experienceText, setExperienceText] = useState('')
  const [skillsText, setSkillsText] = useState('')
  const [languagesText, setLanguagesText] = useState('')
  const [toolsText, setToolsText] = useState('')
  const [interestsText, setInterestsText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const applyRecord = (rec: MemberPortfolioRecord) => {
    setForm(rec)
    setEducationText(entriesToLines(rec.education))
    setProjectsText(projectsToLines(rec.projects))
    setAchievementsText(entriesToLines(rec.achievements))
    setCertificationsText(entriesToLines(rec.certifications))
    setExperienceText(entriesToLines(rec.experience))
    setSkillsText(rec.skills.join(', '))
    setLanguagesText(rec.languages.join(', '))
    setToolsText(rec.tools.join(', '))
    setInterestsText(rec.career_interests.join(', '))
  }

  // Include live canonical database members in the selector (no duplicate IDs)
  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase
      .from('members')
      .select('member_id,full_name,designation')
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (!active || !data || !data.length) return
        const seen = new Set<string>()
        const merged: Array<{ member_id: string; full_name: string; designation: string }> = []
        for (const row of data as Array<{ member_id: string; full_name: string; designation: string }>) {
          if (!seen.has(row.member_id)) {
            seen.add(row.member_id)
            merged.push(row)
          }
        }
        for (const b of baselines) {
          if (!seen.has(b.member_id)) {
            seen.add(b.member_id)
            merged.push({ member_id: b.member_id, full_name: b.full_name, designation: b.designation })
          }
        }
        setOptions(merged)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setMsg('')
    setErr('')
    const opt = options.find(o => o.member_id === selectedId)
    const base: MemberPortfolioRecord =
      baselines.find(b => b.member_id === selectedId) ?? {
        member_id: selectedId,
        full_name: opt?.full_name ?? 'SALTICOR Member',
        designation: opt?.designation ?? 'Member',
        photo_url: '',
        tagline: '',
        bio: '',
        vision: '',
        philosophy: '',
        education: [],
        skills: [],
        languages: [],
        tools: [],
        projects: [],
        achievements: [],
        certifications: [],
        experience: [],
        career_interests: [],
        social_links: {},
        approved_contact: '',
        is_public: false,
      }
    if (!supabase) {
      applyRecord(base)
      return
    }
    let active = true
    supabase
      .from('team_portfolios')
      .select('*')
      .eq('member_id', base.member_id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          applyRecord(base)
          return
        }
        applyRecord(mergePortfolioRecord(base, (data as Record<string, unknown> | null) ?? undefined))
      })
    return () => {
      active = false
    }
  }, [selectedId])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setMsg('')
    setErr('')
    try {
      const payload = {
        member_id: form.member_id,
        full_name: form.full_name.trim(),
        designation: form.designation.trim(),
        photo_url: form.photo_url.trim() || null,
        tagline: form.tagline.trim(),
        bio: form.bio.trim(),
        vision: form.vision.trim(),
        philosophy: form.philosophy.trim(),
        education: linesToEntries(educationText),
        skills: csvToArr(skillsText),
        languages: csvToArr(languagesText),
        tools: csvToArr(toolsText),
        projects: linesToProjects(projectsText),
        achievements: linesToEntries(achievementsText),
        certifications: linesToEntries(certificationsText),
        experience: linesToEntries(experienceText),
        career_interests: csvToArr(interestsText),
        social_links: sanitizeSocialLinks(form.social_links),
        approved_contact: form.approved_contact.trim() || null,
        is_public: form.is_public,
      }
      const { error } = await supabase
        .from('team_portfolios')
        .upsert(payload, { onConflict: 'member_id' })
      if (error) {
        setErr(`Could not save portfolio: ${error.message}`)
      } else {
        setMsg(`Saved public portfolio for ${form.full_name} (${form.is_public ? 'PUBLISHED' : 'HIDDEN'}).`)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="eco-card">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <span className="panel-label" style={{ margin: 0 }}>
          THE FOUR MINDS · CORE MEMBER PORTFOLIOS
        </span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            aria-label="Select core member portfolio"
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
            style={{ background: '#070c16', border: '1px solid rgba(168,187,214,0.28)', padding: '6px 10px', color: '#fff', fontSize: 13 }}
          >
            {options.map(b => (
              <option key={b.member_id} value={b.member_id}>
                {b.member_id} — {b.full_name}
              </option>
            ))}
          </select>
          <a
            href={`/portfolio/${encodeURIComponent(form.member_id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="button button-small button-blue"
          >
            Preview <ExternalLink size={13} />
          </a>
        </div>
      </div>

      <p className="dashboard-muted" style={{ marginBottom: 16 }}>
        Only enter verified, approved information. Leave optional fields blank — empty sections are automatically hidden on the public portfolio. Saved to <code>public.team_portfolios</code>.
      </p>

      {err && <div className="form-error" role="alert" style={{ marginBottom: 12 }}>{err}</div>}
      {msg && <div className="admin-message" role="status" style={{ marginBottom: 12 }}><Check size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />{msg}</div>}

      <form onSubmit={save}>
        <div className="form-grid">
          <label className="form-field">
            <span>Full Name</span>
            <input required value={form.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} />
          </label>
          <label className="form-field">
            <span>Official Designation</span>
            <input required value={form.designation} onChange={e => setForm(f => ({ ...f, designation: e.target.value }))} />
          </label>
          <label className="form-field">
            <span>Tagline</span>
            <input value={form.tagline} onChange={e => setForm(f => ({ ...f, tagline: e.target.value }))} />
          </label>
          <label className="form-field">
            <span>Profile Photograph URL</span>
            <input
              placeholder="/assets/members/... or https://..."
              value={form.photo_url}
              onChange={e => setForm(f => ({ ...f, photo_url: e.target.value }))}
            />
          </label>
          <label className="form-field">
            <span>Approved Contact (optional)</span>
            <input
              placeholder="Leave blank to keep private"
              value={form.approved_contact}
              onChange={e => setForm(f => ({ ...f, approved_contact: e.target.value }))}
            />
          </label>
        </div>

        <label className="form-field motivation-field">
          <span>Public Biography</span>
          <textarea rows={3} value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} />
        </label>

        <div className="form-grid">
          <label className="form-field"><span>Technical Skills (comma separated)</span><input value={skillsText} onChange={e => setSkillsText(e.target.value)} /></label>
          <label className="form-field"><span>Programming Languages (comma separated)</span><input value={languagesText} onChange={e => setLanguagesText(e.target.value)} /></label>
          <label className="form-field"><span>Tools &amp; Technologies (comma separated)</span><input value={toolsText} onChange={e => setToolsText(e.target.value)} /></label>
          <label className="form-field"><span>Career Interests (comma separated)</span><input value={interestsText} onChange={e => setInterestsText(e.target.value)} /></label>
        </div>

        <div className="form-grid">
          <label className="form-field"><span>GitHub URL</span><input type="url" placeholder="https://github.com/..." value={form.social_links.github ?? ''} onChange={e => setForm(f => ({ ...f, social_links: { ...f.social_links, github: e.target.value } }))} /></label>
          <label className="form-field"><span>LinkedIn URL</span><input type="url" placeholder="https://linkedin.com/in/..." value={form.social_links.linkedin ?? ''} onChange={e => setForm(f => ({ ...f, social_links: { ...f.social_links, linkedin: e.target.value } }))} /></label>
          <label className="form-field"><span>Instagram URL</span><input type="url" placeholder="https://instagram.com/..." value={form.social_links.instagram ?? ''} onChange={e => setForm(f => ({ ...f, social_links: { ...f.social_links, instagram: e.target.value } }))} /></label>
          <label className="form-field"><span>YouTube URL</span><input type="url" placeholder="https://youtube.com/..." value={form.social_links.youtube ?? ''} onChange={e => setForm(f => ({ ...f, social_links: { ...f.social_links, youtube: e.target.value } }))} /></label>
          <label className="form-field"><span>Personal Portfolio URL</span><input type="url" placeholder="https://..." value={form.social_links.portfolio ?? ''} onChange={e => setForm(f => ({ ...f, social_links: { ...f.social_links, portfolio: e.target.value } }))} /></label>
          <label className="form-field"><span>X / Twitter URL</span><input type="url" placeholder="https://x.com/..." value={form.social_links.x ?? ''} onChange={e => setForm(f => ({ ...f, social_links: { ...f.social_links, x: e.target.value } }))} /></label>
        </div>

        <label className="form-field motivation-field">
          <span>Education (one per line: <code>Degree | Institution | Period | Notes</code>)</span>
          <textarea rows={2} value={educationText} onChange={e => setEducationText(e.target.value)} />
        </label>
        <label className="form-field motivation-field">
          <span>Projects (one per line: <code>Title | URL | Stack comma-sep | Description</code>)</span>
          <textarea rows={2} value={projectsText} onChange={e => setProjectsText(e.target.value)} />
        </label>
        <label className="form-field motivation-field">
          <span>Achievements &amp; Hackathons (one per line: <code>Title | Event | Year | Notes</code>)</span>
          <textarea rows={2} value={achievementsText} onChange={e => setAchievementsText(e.target.value)} />
        </label>
        <label className="form-field motivation-field">
          <span>Certifications (one per line: <code>Title | Issuer | Year</code>)</span>
          <textarea rows={2} value={certificationsText} onChange={e => setCertificationsText(e.target.value)} />
        </label>
        <label className="form-field motivation-field">
          <span>Internships &amp; Experience (one per line: <code>Role | Org | Period | Notes</code>)</span>
          <textarea rows={2} value={experienceText} onChange={e => setExperienceText(e.target.value)} />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.is_public}
              onChange={e => setForm(f => ({ ...f, is_public: e.target.checked }))}
            />
            <span>Publish this portfolio publicly on the website</span>
          </label>
          <button type="submit" className="button button-small button-red" disabled={busy}>
            <Save size={14} /> {busy ? 'Saving…' : 'Save Portfolio'}
          </button>
        </div>
      </form>
    </div>
  )
}

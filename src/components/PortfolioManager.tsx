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

type MemberOption = {
  id: string
  member_id: string
  full_name: string
  designation: string
  avatar_url?: string | null
  bio?: string | null
  skills?: string[] | null
}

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
    .map(e =>
      [e.title, e.org ?? '', e.period ?? '', e.description ?? '']
        .filter((v, idx, arr) => v || arr.slice(idx + 1).some(Boolean))
        .join(' | '),
    )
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
  const [options, setOptions] = useState<MemberOption[]>([])
  const [loadingMembers, setLoadingMembers] = useState(Boolean(supabase))
  const [selectedId, setSelectedId] = useState('')
  const [form, setForm] = useState<MemberPortfolioRecord | null>(null)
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

  // Load ONLY current live canonical rows from public.members (NO obsolete SLC-F00* IDs)
  useEffect(() => {
    if (!supabase) {
      setLoadingMembers(false)
      return
    }
    let active = true
    setLoadingMembers(true)
    supabase
      .from('members')
      .select('id,member_id,full_name,designation,avatar_url,bio,skills')
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return
        setLoadingMembers(false)
        if (error) {
          setErr(`Could not load members: ${error.message}`)
          return
        }
        const rows = (data ?? []) as MemberOption[]
        setOptions(rows)
        if (rows.length > 0) {
          setSelectedId(prev => (prev && rows.some(r => r.member_id === prev) ? prev : rows[0].member_id))
        }
      })
    return () => {
      active = false
    }
  }, [])

  // Load selected member's saved portfolio row from public.team_portfolios
  useEffect(() => {
    if (!selectedId || !options.length) return
    const opt = options.find(o => o.member_id === selectedId)
    if (!opt) return

    setMsg('')
    setErr('')

    // Match verified baseline content strictly by unambiguous full name ONLY as
    // initial prefill when no DB portfolio row exists yet — ALWAYS preserving
    // the live canonical member_id from public.members.
    const matchedBase = baselines.find(
      b => b.full_name.trim().toLowerCase() === opt.full_name.trim().toLowerCase(),
    )

    const initial: MemberPortfolioRecord = matchedBase
      ? {
          ...matchedBase,
          member_id: opt.member_id,
          full_name: opt.full_name,
          designation: opt.designation,
          photo_url: opt.avatar_url?.trim() || matchedBase.photo_url,
        }
      : {
          member_id: opt.member_id,
          full_name: opt.full_name,
          designation: opt.designation,
          photo_url: opt.avatar_url?.trim() || '',
          tagline: '',
          bio: opt.bio ?? '',
          vision: '',
          philosophy: '',
          education: [],
          skills: Array.isArray(opt.skills) ? opt.skills : [],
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
      applyRecord(initial)
      return
    }
    let active = true
    supabase
      .from('team_portfolios')
      .select('*')
      .or(`member_uuid.eq.${opt.id},member_id.eq.${opt.member_id}`)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setErr(`Could not load portfolio table: ${error.message}`)
          applyRecord(initial)
          return
        }
        const merged = mergePortfolioRecord(initial, (data as Record<string, unknown> | null) ?? undefined)
        merged.member_id = opt.member_id
        applyRecord(merged)
      })
    return () => {
      active = false
    }
  }, [selectedId, options])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !form || busy) return
    const opt = options.find(o => o.member_id === selectedId)
    if (!opt) {
      setErr('Select a valid member from public.members first.')
      return
    }
    setBusy(true)
    setMsg('')
    setErr('')
    try {
      const { data: authData } = await supabase.auth.getUser()
      const payload = {
        member_uuid: opt.id,
        member_id: opt.member_id,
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
        updated_by: authData.user?.id ?? null,
      }
      const { error } = await supabase
        .from('team_portfolios')
        .upsert(payload, { onConflict: 'member_id' })
      if (error) {
        setErr(`Could not save portfolio: ${error.message}`)
      } else {
        setMsg(`Saved public portfolio for ${form.full_name} (${opt.member_id}) — ${form.is_public ? 'PUBLISHED' : 'HIDDEN'}.`)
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
        {options.length > 0 && form && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              aria-label="Select core member portfolio"
              value={selectedId}
              onChange={e => setSelectedId(e.target.value)}
              style={{ background: '#070c16', border: '1px solid rgba(168,187,214,0.28)', padding: '6px 10px', color: '#fff', fontSize: 13 }}
            >
              {options.map(b => (
                <option key={b.id} value={b.member_id}>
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
        )}
      </div>

      <p className="dashboard-muted" style={{ marginBottom: 16 }}>
        Loaded dynamically from current <code>public.members</code> records. Leave optional fields blank — empty sections are automatically hidden on the public portfolio. Saved to <code>public.team_portfolios</code>.
      </p>

      {loadingMembers && <p className="dashboard-muted">Loading current members…</p>}
      {err && <div className="form-error" role="alert" style={{ marginBottom: 12 }}>{err}</div>}
      {msg && <div className="admin-message" role="status" style={{ marginBottom: 12 }}><Check size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />{msg}</div>}

      {!loadingMembers && options.length === 0 && (
        <p className="dashboard-muted">No current member records loaded from <code>public.members</code>.</p>
      )}

      {form && (
        <form onSubmit={save}>
          <div className="form-grid">
            <label className="form-field">
              <span>Full Name</span>
              <input required value={form.full_name} onChange={e => setForm(f => f ? { ...f, full_name: e.target.value } : f)} />
            </label>
            <label className="form-field">
              <span>Official Designation</span>
              <input required value={form.designation} onChange={e => setForm(f => f ? { ...f, designation: e.target.value } : f)} />
            </label>
            <label className="form-field">
              <span>Tagline</span>
              <input value={form.tagline} onChange={e => setForm(f => f ? { ...f, tagline: e.target.value } : f)} />
            </label>
            <label className="form-field">
              <span>Profile Photograph URL</span>
              <input
                placeholder="/assets/members/... or https://..."
                value={form.photo_url}
                onChange={e => setForm(f => f ? { ...f, photo_url: e.target.value } : f)}
              />
            </label>
            <label className="form-field">
              <span>Approved Contact (optional)</span>
              <input
                placeholder="Leave blank to keep private"
                value={form.approved_contact}
                onChange={e => setForm(f => f ? { ...f, approved_contact: e.target.value } : f)}
              />
            </label>
          </div>

          <label className="form-field motivation-field">
            <span>Public Biography</span>
            <textarea rows={3} value={form.bio} onChange={e => setForm(f => f ? { ...f, bio: e.target.value } : f)} />
          </label>

          <div className="form-grid">
            <label className="form-field"><span>Technical Skills (comma separated)</span><input value={skillsText} onChange={e => setSkillsText(e.target.value)} /></label>
            <label className="form-field"><span>Programming Languages (comma separated)</span><input value={languagesText} onChange={e => setLanguagesText(e.target.value)} /></label>
            <label className="form-field"><span>Tools &amp; Technologies (comma separated)</span><input value={toolsText} onChange={e => setToolsText(e.target.value)} /></label>
            <label className="form-field"><span>Career Interests (comma separated)</span><input value={interestsText} onChange={e => setInterestsText(e.target.value)} /></label>
          </div>

          <div className="form-grid">
            <label className="form-field"><span>GitHub URL</span><input type="url" placeholder="https://github.com/..." value={form.social_links.github ?? ''} onChange={e => setForm(f => f ? { ...f, social_links: { ...f.social_links, github: e.target.value } } : f)} /></label>
            <label className="form-field"><span>LinkedIn URL</span><input type="url" placeholder="https://linkedin.com/in/..." value={form.social_links.linkedin ?? ''} onChange={e => setForm(f => f ? { ...f, social_links: { ...f.social_links, linkedin: e.target.value } } : f)} /></label>
            <label className="form-field"><span>Instagram URL</span><input type="url" placeholder="https://instagram.com/..." value={form.social_links.instagram ?? ''} onChange={e => setForm(f => f ? { ...f, social_links: { ...f.social_links, instagram: e.target.value } } : f)} /></label>
            <label className="form-field"><span>YouTube URL</span><input type="url" placeholder="https://youtube.com/..." value={form.social_links.youtube ?? ''} onChange={e => setForm(f => f ? { ...f, social_links: { ...f.social_links, youtube: e.target.value } } : f)} /></label>
            <label className="form-field"><span>Personal Portfolio URL</span><input type="url" placeholder="https://..." value={form.social_links.portfolio ?? ''} onChange={e => setForm(f => f ? { ...f, social_links: { ...f.social_links, portfolio: e.target.value } } : f)} /></label>
            <label className="form-field"><span>X / Twitter URL</span><input type="url" placeholder="https://x.com/..." value={form.social_links.x ?? ''} onChange={e => setForm(f => f ? { ...f, social_links: { ...f.social_links, x: e.target.value } } : f)} /></label>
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
                onChange={e => setForm(f => f ? { ...f, is_public: e.target.checked } : f)}
              />
              <span>Publish this portfolio publicly on the website</span>
            </label>
            <button type="submit" className="button button-small button-red" disabled={busy}>
              <Save size={14} /> {busy ? 'Saving…' : 'Save Portfolio'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

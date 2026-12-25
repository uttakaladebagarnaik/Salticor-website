import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Code2,
  ExternalLink,
  Github,
  Globe,
  GraduationCap,
  Instagram,
  Linkedin,
  Mail,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wrench,
  Youtube,
} from 'lucide-react'
import { supabase } from '../supabase'
import {
  getBaselinePortfolios,
  mergePortfolioRecord,
  safeExternalUrl,
  type MemberPortfolioRecord,
  type SocialLinks,
} from '../data/portfolios'
import { PortfolioActions } from '../components/PortfolioActions'

const SOCIAL_META: Array<{
  key: keyof SocialLinks
  label: string
  icon: typeof Globe
}> = [
  { key: 'github', label: 'GitHub', icon: Github },
  { key: 'linkedin', label: 'LinkedIn', icon: Linkedin },
  { key: 'instagram', label: 'Instagram', icon: Instagram },
  { key: 'youtube', label: 'YouTube', icon: Youtube },
  { key: 'portfolio', label: 'Portfolio', icon: Globe },
  { key: 'x', label: 'X', icon: ExternalLink },
  { key: 'other', label: 'Link', icon: ExternalLink },
]

export function SocialLinksRow({
  links,
  compact = false,
}: {
  links?: SocialLinks
  compact?: boolean
}) {
  if (!links) return null
  const active = SOCIAL_META.map(m => ({ ...m, url: safeExternalUrl(links[m.key]) })).filter(
    (x): x is typeof x & { url: string } => Boolean(x.url),
  )
  if (!active.length) return null
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: compact ? 8 : 10,
        alignItems: 'center',
      }}
      aria-label="Official social media links"
    >
      {active.map(({ key, label, icon: Icon, url }) => (
        <a
          key={key}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          title={label}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: compact ? '6px 8px' : '8px 12px',
            border: '1px solid rgba(168,187,214,0.28)',
            background: 'rgba(10,16,28,0.82)',
            color: '#e6eef9',
            fontSize: 12,
            textDecoration: 'none',
            borderRadius: 6,
          }}
        >
          <Icon size={compact ? 14 : 15} />
          {!compact && <span>{label}</span>}
        </a>
      ))}
    </div>
  )
}

export function MemberPortfolioPage({ memberId }: { memberId?: string }) {
  const { id: routeId = '' } = useParams()
  const id = memberId ?? routeId
  const [record, setRecord] = useState<MemberPortfolioRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setNotFound(false)
    const baselines = getBaselinePortfolios()
    const base = baselines.find(b => b.member_id.toUpperCase() === id.trim().toUpperCase())

    void (async () => {
      let dbRow: Record<string, unknown> | undefined
      let dirRow: Record<string, unknown> | undefined
      if (supabase) {
        const [portfolioRes, dirRes] = await Promise.all([
          supabase.from('team_portfolios').select('*').eq('member_id', id.trim()).maybeSingle(),
          supabase
            .from('public_member_directory')
            .select('member_id,full_name,designation,department,bio,skills,institution,avatar_url')
            .eq('member_id', id.trim())
            .maybeSingle(),
        ])
        if (portfolioRes.data) dbRow = portfolioRes.data as Record<string, unknown>
        if (dirRes.data) dirRow = dirRes.data as Record<string, unknown>
      }
      if (!active) return

      const liveDesignation =
        dirRow && typeof dirRow.designation === 'string' && dirRow.designation.trim()
          ? dirRow.designation.trim()
          : null

      // Read-only resolution: NEVER creates a member record or generates a Member ID.
      if (base) {
        const merged = mergePortfolioRecord(base, dbRow)
        if (liveDesignation) merged.designation = liveDesignation
        if (!merged.is_public) {
          setNotFound(true)
          setRecord(null)
        } else {
          setRecord(merged)
        }
      } else if (dbRow) {
        const syntheticBase: MemberPortfolioRecord = {
          member_id: String(dbRow.member_id),
          full_name: String(dbRow.full_name ?? dirRow?.full_name ?? 'SALTICOR Member'),
          designation: String(liveDesignation ?? dbRow.designation ?? 'Member'),
          photo_url: String(
            dbRow.photo_url ?? dirRow?.avatar_url ?? '/assets/visuals/emblem-hex.jpg',
          ),
          tagline: typeof dirRow?.department === 'string' ? dirRow.department : '',
          bio: typeof dirRow?.bio === 'string' ? dirRow.bio : '',
          vision: '',
          philosophy: '',
          education:
            typeof dirRow?.institution === 'string' && dirRow.institution.trim()
              ? [{ title: 'Student', org: dirRow.institution.trim() }]
              : [],
          skills: Array.isArray(dirRow?.skills)
            ? (dirRow!.skills as string[]).map(s => String(s).trim()).filter(Boolean)
            : [],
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
        const merged = mergePortfolioRecord(syntheticBase, dbRow)
        if (liveDesignation) merged.designation = liveDesignation
        if (!merged.is_public) {
          setNotFound(true)
          setRecord(null)
        } else {
          setRecord(merged)
        }
      } else if (dirRow) {
        // Live approved public member exists in public_member_directory (even before a
        // separate team_portfolios row is saved). Match verified baseline data only when
        // exact member_id or unambiguous existing founding identity is confirmed.
        const dirName = String(dirRow.full_name ?? '').trim().toLowerCase()
        const matchedBaseline = baselines.find(
          b => b.full_name.trim().toLowerCase() === dirName,
        )
        const baseFromDir: MemberPortfolioRecord = matchedBaseline
          ? {
              ...matchedBaseline,
              member_id: String(dirRow.member_id),
              full_name: String(dirRow.full_name ?? matchedBaseline.full_name),
              designation: String(liveDesignation ?? matchedBaseline.designation),
              photo_url:
                typeof dirRow.avatar_url === 'string' && dirRow.avatar_url.trim()
                  ? dirRow.avatar_url.trim()
                  : matchedBaseline.photo_url,
            }
          : {
              member_id: String(dirRow.member_id),
              full_name: String(dirRow.full_name ?? 'SALTICOR Member'),
              designation: String(liveDesignation ?? 'Member'),
              photo_url:
                typeof dirRow.avatar_url === 'string' && dirRow.avatar_url.trim()
                  ? dirRow.avatar_url.trim()
                  : '/assets/visuals/emblem-hex.jpg',
              tagline: typeof dirRow.department === 'string' ? dirRow.department : '',
              bio: typeof dirRow.bio === 'string' ? dirRow.bio : '',
              vision: '',
              philosophy: '',
              education:
                typeof dirRow.institution === 'string' && dirRow.institution.trim()
                  ? [{ title: 'Student', org: dirRow.institution.trim() }]
                  : [],
              skills: Array.isArray(dirRow.skills)
                ? (dirRow.skills as string[]).map(s => String(s).trim()).filter(Boolean)
                : [],
              languages: [],
              tools: [],
              projects: [],
              achievements: [],
              certifications: [],
              experience: [],
              career_interests: [],
              social_links: {},
              approved_contact: '',
              is_public: true,
            }
        setRecord(baseFromDir)
      } else {
        setNotFound(true)
        setRecord(null)
      }
      setLoading(false)
    })()

    return () => {
      active = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="content-page wrap">
        <div className="loading-state">Loading portfolio…</div>
      </div>
    )
  }

  if (notFound || !record) {
    return (
      <div className="content-page wrap">
        <div className="page-title">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            CORE MEMBER PORTFOLIO
          </div>
          <h1>
            Portfolio not
            <br />
            <span>published yet.</span>
          </h1>
          <p>This member portfolio is either unavailable or awaiting Founder approval for public display.</p>
        </div>
        <Link to="/members" className="button button-red">
          <ArrowLeft size={15} /> Back to The Four Minds
        </Link>
      </div>
    )
  }

  return (
    <div className="content-page wrap">
      <div style={{ marginBottom: 18 }}>
        <Link to="/members" className="text-link" style={{ fontSize: 13 }}>
          <ArrowLeft size={14} /> Back to The Four Minds
        </Link>
      </div>

      {/* Hero Introduction */}
      <div className="member-profile-hero">
        <img src={record.photo_url} alt={record.full_name} />
        <div>
          <div className="eyebrow">
            <span className="eyebrow-slash">//</span>
            THE FOUR MINDS · {record.designation.toUpperCase()}
          </div>
          <h1>{record.full_name}</h1>
          <h2>{record.designation}</h2>
          {record.tagline && <p>{record.tagline}</p>}
          {(record.projects.length === 0 || Object.keys(record.social_links).length === 0) && (
            <p style={{ fontSize: 11.5, fontFamily: 'var(--mono)', color: '#9ab0cc', marginBottom: 14 }}>
              PROFILE STATUS :: INITIAL APPROVED DETAILS PUBLISHED · MORE COMING SOON
            </p>
          )}
          <div style={{ marginBottom: 18 }}>
            <SocialLinksRow links={record.social_links} />
          </div>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <Link to="/verify" className="button button-blue">
              Verify Credential <ShieldCheck size={15} />
            </Link>
            <Link to="/join" className="button button-outline">
              Connect With SALTICOR <ArrowRight size={15} />
            </Link>
          </div>
          <PortfolioActions record={record} />
        </div>
      </div>

      <div className="profile-detail-grid" style={{ marginTop: 28 }}>
        {/* Primary Column */}
        <div className="eco-panel-stack">
          {record.bio && (
            <div className="profile-panel">
              <span className="panel-label">ABOUT ME</span>
              <p>{record.bio}</p>
              {record.philosophy && (
                <blockquote className="member-philosophy">“{record.philosophy}”</blockquote>
              )}
            </div>
          )}

          {record.education.length > 0 && (
            <div className="profile-panel">
              <span className="panel-label">
                <GraduationCap size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                EDUCATION
              </span>
              {record.education.map((edu, i) => (
                <div className="dashboard-update" key={`${edu.title}-${i}`}>
                  <b>{edu.title}</b>
                  {edu.period && <span>{edu.period}</span>}
                  {edu.org && <p>{edu.org}</p>}
                  {edu.description && <p>{edu.description}</p>}
                </div>
              ))}
            </div>
          )}

          {record.projects.length > 0 && (
            <div className="profile-panel">
              <span className="panel-label">
                <Code2 size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                PROJECTS &amp; REPOSITORIES
              </span>
              {record.projects.map((p, i) => {
                const link = safeExternalUrl(p.url)
                return (
                  <div className="dashboard-update" key={`${p.title}-${i}`}>
                    <b>{p.title}</b>
                    {link && (
                      <a href={link} target="_blank" rel="noopener noreferrer" className="text-link" style={{ fontSize: 12 }}>
                        View <ExternalLink size={12} />
                      </a>
                    )}
                    {p.description && <p>{p.description}</p>}
                    {p.stack && p.stack.length > 0 && (
                      <div className="skill-tags" style={{ marginTop: 8 }}>
                        {p.stack.map(s => <span key={s}>{s}</span>)}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {record.achievements.length > 0 && (
            <div className="profile-panel">
              <span className="panel-label">
                <Trophy size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                ACHIEVEMENTS &amp; HACKATHONS
              </span>
              {record.achievements.map((a, i) => (
                <div className="dashboard-update" key={`${a.title}-${i}`}>
                  <b>{a.title}</b>
                  {a.period && <span>{a.period}</span>}
                  {(a.org || a.description) && <p>{[a.org, a.description].filter(Boolean).join(' · ')}</p>}
                </div>
              ))}
            </div>
          )}

          {record.certifications.length > 0 && (() => {
            const verified = record.certifications.filter(c => safeExternalUrl(c.url))
            const inProgress = record.certifications.filter(
              c => !safeExternalUrl(c.url) && /in\s*progress/i.test(`${c.period ?? ''} ${c.org ?? ''}`),
            )
            const reported = record.certifications.filter(
              c => !safeExternalUrl(c.url) && !/in\s*progress/i.test(`${c.period ?? ''} ${c.org ?? ''}`),
            )
            const renderGroup = (title: string, color: string, items: typeof record.certifications) =>
              items.length > 0 ? (
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 10.5, fontFamily: 'var(--mono)', color, letterSpacing: '0.08em', marginBottom: 6 }}>
                    {title} ({items.length})
                  </div>
                  {items.map((c, i) => {
                    const verifyLink = safeExternalUrl(c.url)
                    return (
                      <div className="dashboard-update" key={`${c.title}-${i}`}>
                        <b>{c.title}</b>
                        {c.period && <span>{c.period}</span>}
                        {c.org && <p>{c.org}</p>}
                        {verifyLink && (
                          <a href={verifyLink} target="_blank" rel="noopener noreferrer" className="text-link" style={{ fontSize: 12 }}>
                            Verify Credential <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : null
            return (
              <div className="profile-panel">
                <span className="panel-label">
                  <Award size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  CREDENTIALS &amp; LEARNING
                </span>
                {renderGroup('VERIFIED CREDENTIALS', '#3cd89f', verified)}
                {renderGroup('REPORTED CERTIFICATES', '#5ec2ff', reported)}
                {renderGroup('LEARNING IN PROGRESS', '#e5ad52', inProgress)}
              </div>
            )
          })()}

          {record.experience.length > 0 && (
            <div className="profile-panel">
              <span className="panel-label">
                <Briefcase size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                INTERNSHIPS &amp; EXPERIENCE
              </span>
              {record.experience.map((ex, i) => (
                <div className="dashboard-update" key={`${ex.title}-${i}`}>
                  <b>{ex.title}</b>
                  {ex.period && <span>{ex.period}</span>}
                  {(ex.org || ex.description) && <p>{[ex.org, ex.description].filter(Boolean).join(' · ')}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Secondary Column */}
        <div className="eco-panel-stack">
          {record.skills.length > 0 && (
            <div className="profile-panel">
              <span className="panel-label">TECHNICAL SKILLS</span>
              <div className="skill-tags">
                {record.skills.map(s => <span key={s}>{s}</span>)}
              </div>
            </div>
          )}

          {record.languages.length > 0 && (
            <div className="profile-panel">
              <span className="panel-label">
                <Code2 size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                PROGRAMMING LANGUAGES
              </span>
              <div className="skill-tags">
                {record.languages.map(l => <span key={l}>{l}</span>)}
              </div>
            </div>
          )}

          {record.tools.length > 0 && (
            <div className="profile-panel">
              <span className="panel-label">
                <Wrench size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                TOOLS &amp; TECHNOLOGIES
              </span>
              <div className="skill-tags">
                {record.tools.map(t => <span key={t}>{t}</span>)}
              </div>
            </div>
          )}

          {(record.career_interests.length > 0 || record.vision) && (
            <div className="profile-panel">
              <span className="panel-label">
                <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                CAREER INTERESTS &amp; VISION
              </span>
              {record.vision && <p>{record.vision}</p>}
              {record.career_interests.length > 0 && (
                <div className="skill-tags" style={{ marginTop: 10 }}>
                  {record.career_interests.map(ci => <span key={ci}>{ci}</span>)}
                </div>
              )}
            </div>
          )}

          {record.approved_contact && (
            <div className="profile-panel">
              <span className="panel-label">
                <Mail size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                APPROVED CONTACT
              </span>
              <p>{record.approved_contact}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

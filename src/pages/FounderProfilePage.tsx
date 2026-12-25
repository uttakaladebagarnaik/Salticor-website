import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Code2,
  Database,
  ExternalLink,
  Github,
  Globe,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  Wrench,
} from 'lucide-react'
import { supabase } from '../supabase'
import {
  getBaselinePortfolios,
  mergePortfolioRecord,
  type MemberPortfolioRecord,
} from '../data/portfolios'
import { SocialLinksRow } from './MemberPortfolioPage'
import { PortfolioActions } from '../components/PortfolioActions'
import { CyberReveal, TiltCard } from '../components/CyberFX'

type FlagshipProject = {
  no: string
  title: string
  badge: string
  description: string
  highlights?: string[]
  codeSnippet?: string
  installCmd?: string
  stack: string[]
  liveUrl?: string
  liveLabel?: string
  repoUrl?: string
  pypiUrl?: string
}

const FLAGSHIP_PROJECTS: FlagshipProject[] = [
  {
    no: '01',
    title: 'SALTICOR Command Center',
    badge: 'LIVE DEPLOYED PLATFORM',
    description:
      'A cybersecurity and cyber-fraud response platform designed to bridge the Golden-Hour response gap.',
    highlights: [
      'Golden-Hour cyber-fraud triage & evidence/freeze-report dossiers',
      'UTR/RRN, UPI handle & IST timestamp extraction',
      'Suspicious APK, phishing URL, call recording & scam-text inspection',
      'WHOIS & TLS domain checks with AI-assisted & deterministic fallback scoring',
      'Worldwide & Odisha geospatial threat mapping (Leaflet & vis-network)',
      'Multilingual PDF reports (English + 14 language packs) & SHA-256/QR verification',
    ],
    stack: ['Python', 'FastAPI', 'Uvicorn', 'Pydantic', 'slowapi', 'Gemini 2.5 Flash', 'fpdf2', 'qrcode', 'Tailwind CSS', 'Leaflet'],
    liveUrl: 'https://salticor-command-center.onrender.com/',
    liveLabel: 'Live Platform',
    repoUrl: 'https://github.com/uttakaladebagarnaik/salticor-command-center',
  },
  {
    no: '02',
    title: 'PipeTrace',
    badge: 'PUBLISHED ON PYPI · v0.1.0',
    description:
      'Open-source Python developer toolkit for execution pipeline tracing and debugging of chained DataFrame operations.',
    highlights: [
      'Trace chained DataFrame operations with structural diffs & timing',
      'Empty-output detection, join row-explosion warnings & NaN insights',
      'Rich terminal audit tables, Jupyter HTML previews & summary exports',
    ],
    installCmd: 'pip install pipetrace',
    codeSnippet: `from pipetrace import trace\nclean_df = trace(raw_df).drop_duplicates(subset=["id"]).query("age >= 18").report()`,
    stack: ['Python', 'PyPI', 'Rich', 'Pandas'],
    pypiUrl: 'https://pypi.org/project/pipetrace/',
    repoUrl: 'https://github.com/uttakaladebagarnaik/pipetrace',
  },
  {
    no: '03',
    title: 'Landsafe-NER',
    badge: 'SIH 2026 PROTOTYPE · SIH26001',
    description:
      'AI-based early warning and landslide risk monitoring prototype for the North Eastern Region of India.',
    highlights: [
      'Risk monitoring dashboard & Open-Meteo weather telemetry',
      'Citizen hazard reporting, geospatial risk visualization & alerts',
    ],
    stack: ['React', 'Vite', 'Leaflet', 'Node.js', 'Express.js', 'CSS3'],
    repoUrl: 'https://github.com/uttakaladebagarnaik/Landsafe-NER',
  },
  {
    no: '04',
    title: 'EMPAIR / LIFE OS',
    badge: 'IN DEVELOPMENT',
    description:
      'Personal productivity and life-management ecosystem unifying attendance tracking, daily routine, tasks/goals, journal/notes, and finance tracking.',
    highlights: [
      'Roadmap: Document vault, AI summarization, offline-first support & cloud sync',
    ],
    stack: ['React', 'Vite', 'Node.js', 'Express', 'PostgreSQL'],
    repoUrl: 'https://github.com/uttakaladebagarnaik/empair-life-os',
  },
  {
    no: '05',
    title: 'HACKROSTER / HACKMATE',
    badge: 'CONCEPT / PROTOTYPE',
    description:
      'Hackathon collaboration and team-building platform concept for candidate intake, skill/role filtering, shortlist status pipelines, and roster management.',
    stack: ['HTML5', 'CSS3', 'JavaScript', 'Node.js', 'Express', 'MongoDB'],
  },
  {
    no: '06',
    title: 'INDUSTRIGUARD-AI',
    badge: 'WORKING PROTOTYPE · BPUT 2026',
    description:
      'Industrial safety intelligence prototype combining computer vision hazard detection, web monitoring, and Arduino-based physical warning alerts.',
    stack: ['Python', 'Computer Vision', 'Web', 'Arduino'],
    repoUrl: 'https://github.com/uttakaladebagarnaik/INDUSTRIGUARD-AI',
  },
  {
    no: '07',
    title: 'UTTAKALA-EVO',
    badge: 'IN DEVELOPMENT',
    description:
      'JARVIS-inspired personal virtual assistant workspace built with React, Vite, and Node.js.',
    stack: ['React', 'Vite', 'Node.js'],
    repoUrl: 'https://github.com/uttakaladebagarnaik/Uttakala-EVO',
  },
  {
    no: '08',
    title: 'Personal Developer Portfolio',
    badge: 'LIVE DEPLOYED',
    description:
      'Personal developer portfolio presenting technical skills, projects, learning progress, and professional identity.',
    stack: ['HTML5', 'CSS3', 'JavaScript', 'GitHub Pages'],
    liveUrl: 'https://uttakaladebagarnaik.github.io/uttakaladeba-portfolio/',
    liveLabel: 'Visit Portfolio',
    repoUrl: 'https://github.com/uttakaladebagarnaik/uttakaladeba-portfolio/',
  },
]

const TECHNICAL_ARSENAL = [
  { title: 'Programming', level: 'Practicing', icon: Code2, items: ['Python', 'C', 'JavaScript', 'SQL'] },
  { title: 'Frontend', level: 'Working Knowledge', icon: Layers, items: ['HTML5', 'CSS3', 'JavaScript', 'React', 'Vite'] },
  { title: 'Backend', level: 'Project-Applied', icon: Terminal, items: ['Python', 'FastAPI', 'Node.js', 'Express.js', 'REST APIs'] },
  { title: 'Databases', level: 'Foundational / Practicing', icon: Database, items: ['MySQL', 'PostgreSQL', 'MongoDB', 'Supabase'] },
  { title: 'Cybersecurity & Systems', level: 'Learning / Project-Applied', icon: ShieldCheck, items: ['Kali Linux', 'Linux', 'Security Fundamentals', 'Threat Analysis', 'Cyber-Fraud Response', 'Networking'] },
  { title: 'Data Analytics', level: 'Foundational / Learning', icon: Sparkles, items: ['SQL/MySQL', 'Microsoft Excel', 'Data Cleaning', 'Data Interpretation', 'Visualization', 'Relational Queries'] },
  { title: 'Developer Tools', level: 'Working Knowledge', icon: Wrench, items: ['Git', 'GitHub', 'VS Code', 'Postman', 'Figma'] },
  { title: 'AI & Automation', level: 'Project-Applied', icon: Package, items: ['AI App Development', 'Google GenAI SDK', 'Gemini Integration', 'Automation Concepts'] },
] as const

const DEV_MILESTONES = [
  { label: 'SHIPPED', title: 'PipeTrace v0.1.0 published on PyPI' },
  { label: 'DEPLOYED', title: 'SALTICOR Command Center live platform' },
  { label: 'PARTICIPATION', title: 'Smart India Hackathon 2026 — Landsafe-NER (SIH26001)' },
  { label: 'COMPLETED', title: 'MySQL coursework & relational query foundations' },
  { label: 'ONGOING', title: 'Full-stack application development' },
  { label: 'ONGOING', title: 'Linux & Kali Linux exploration' },
  { label: 'ONGOING', title: 'B.Tech CSE at NIT Bhubaneswar' },
] as const

const LEARNING_ROADMAP = [
  { no: '01', title: 'Data Analytics', copy: 'Excel, SQL queries and data storytelling.' },
  { no: '02', title: 'Cybersecurity', copy: 'Network telemetry, Kali Linux workflows and API safety.' },
  { no: '03', title: 'Backend & Tooling', copy: 'Scalable FastAPI/Node.js APIs and Python CLI tools.' },
  { no: '04', title: 'Core Computer Science', copy: 'Data Structures & Algorithms, DBMS, Operating Systems and Computer Networks.' },
] as const

type GitHubStats = {
  public_repos: number
  followers: number
  following: number
  topLanguages: Array<{ name: string; count: number }>
}

export function FounderProfilePage() {
  const reduced = useReducedMotion()
  const baseline = getBaselinePortfolios().find(p => p.member_id === 'SLC-F001')!
  const [record, setRecord] = useState<MemberPortfolioRecord>(baseline)
  const [gh, setGh] = useState<GitHubStats | null>(null)
  const [ghError, setGhError] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase
      .from('team_portfolios')
      .select('*')
      .eq('member_id', 'SLC-F001')
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return
        setRecord(mergePortfolioRecord(baseline, data as Record<string, unknown>))
      })
    return () => {
      active = false
    }
  }, [])

  // Honest live public GitHub API fetch (graceful fallback if rate-limited or offline)
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const [userRes, reposRes] = await Promise.all([
          fetch('https://api.github.com/users/uttakaladebagarnaik'),
          fetch('https://api.github.com/users/uttakaladebagarnaik/repos?per_page=30'),
        ])
        if (!userRes.ok || !reposRes.ok) {
          if (active) setGhError(true)
          return
        }
        const userJson = (await userRes.json()) as { public_repos?: number; followers?: number; following?: number }
        const reposJson = (await reposRes.json()) as Array<{ language?: string | null }>
        const langMap = new Map<string, number>()
        for (const r of reposJson) {
          if (r.language) langMap.set(r.language, (langMap.get(r.language) ?? 0) + 1)
        }
        const topLanguages = [...langMap.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([name, count]) => ({ name, count }))
        if (active) {
          setGh({
            public_repos: userJson.public_repos ?? 0,
            followers: userJson.followers ?? 0,
            following: userJson.following ?? 0,
            topLanguages,
          })
        }
      } catch {
        if (active) setGhError(true)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="content-page wrap">
      <div style={{ marginBottom: 18 }}>
        <Link to="/leadership" className="text-link" style={{ fontSize: 13 }}>
          <ArrowLeft size={14} /> Back to Leadership
        </Link>
      </div>

      {/* HERO */}
      <motion.div
        className="member-profile-hero"
        initial={reduced ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <img src={record.photo_url} alt={record.full_name} />
        <div>
          <div className="eyebrow">
            <span className="eyebrow-slash">//</span>
            SALTICOR — THE CYBER SPIDER · {record.member_id}
          </div>
          <h1>{record.full_name}</h1>
          <h2>{record.designation}</h2>
          <p style={{ marginBottom: 8 }}>
            Independent Developer · Software Engineer in Progress · Cybersecurity Enthusiast · Data Analytics Learner
          </p>
          <p style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#9ab0cc', marginBottom: 18 }}>
            <MapPin size={14} /> Odisha, India · B.Tech CSE — NIT Bhubaneswar
          </p>
          <div style={{ marginBottom: 18 }}>
            <SocialLinksRow links={record.social_links} />
          </div>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <a href="mailto:uttakaladeba.codes@gmail.com" className="button button-red">
              <Mail size={15} /> Email Founder
            </a>
            <a
              href="https://github.com/uttakaladebagarnaik"
              target="_blank"
              rel="noopener noreferrer"
              className="button button-blue"
            >
              <Github size={15} /> GitHub Profile
            </a>
            <a
              href="https://uttakaladebagarnaik.github.io/uttakaladeba-portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="button button-outline"
            >
              <Globe size={15} /> Portfolio
            </a>
          </div>
          <PortfolioActions record={record} canonicalPath="/leadership/uttakaladeba-garnaik" />
        </div>
      </motion.div>

      {/* INTRODUCTION & EDUCATION */}
      <CyberReveal>
        <div className="profile-detail-grid" style={{ marginTop: 28 }}>
          <div className="profile-panel">
            <span className="panel-label">PROFILE INTRODUCTION</span>
            {record.bio.split('\n\n').map((para, i) => (
              <p key={i} style={{ marginBottom: i < 3 ? 12 : 0 }}>
                {para}
              </p>
            ))}
            {record.philosophy && (
              <blockquote className="member-philosophy">“{record.philosophy}”</blockquote>
            )}
          </div>

          <div className="eco-panel-stack">
            <div className="profile-panel">
              <span className="panel-label">
                <GraduationCap size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                EDUCATION
              </span>
              <p style={{ marginBottom: 4 }}>
                <b>B.Tech Computer Science &amp; Engineering</b>
              </p>
              <p style={{ fontSize: 13.5, color: '#9ab0cc', margin: 0 }}>
                NIT Bhubaneswar · Ongoing
              </p>
            </div>
            <div className="profile-panel">
              <span className="panel-label">MISSION</span>
              <p>{record.vision}</p>
            </div>
          </div>
        </div>
      </CyberReveal>

      {/* FLAGSHIP PROJECTS */}
      <CyberReveal>
        <div style={{ marginTop: 44 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-slash">//</span>
                FLAGSHIP BUILD LOG
              </div>
              <h2>
                Featured <span>Projects</span>
              </h2>
              <p>Verified live platforms, PyPI releases, hackathon prototypes, and active engineering builds.</p>
            </div>
          </div>
          <div className="collection-grid">
            {FLAGSHIP_PROJECTS.map(p => (
              <TiltCard key={p.no} className="collection-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span className="collection-index" style={{ margin: 0 }}>{p.no} / SALTICOR</span>
                  <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: '#5ec2ff', letterSpacing: '0.06em' }}>
                    {p.badge}
                  </span>
                </div>
                <h3>{p.title}</h3>
                <p>{p.description}</p>
                {p.highlights && (
                  <ul style={{ margin: '8px 0 12px', paddingLeft: 18, color: '#c8d6e8', fontSize: 12.5, lineHeight: 1.55 }}>
                    {p.highlights.map(h => <li key={h}>{h}</li>)}
                  </ul>
                )}
                {p.installCmd && (
                  <pre style={{ background: '#050810', border: '1px solid rgba(94,194,255,0.28)', padding: '8px 10px', fontSize: 12, color: '#6ec6ff', overflowX: 'auto', margin: '6px 0' }}>
                    {p.installCmd}
                  </pre>
                )}
                {p.codeSnippet && (
                  <pre style={{ background: '#050810', border: '1px solid rgba(168,187,214,0.2)', padding: '8px 10px', fontSize: 11.5, color: '#dce6f5', overflowX: 'auto', margin: '6px 0 12px' }}>
                    {p.codeSnippet}
                  </pre>
                )}
                <div className="skill-tags" style={{ marginBottom: 14 }}>
                  {p.stack.map(s => <span key={s}>{s}</span>)}
                </div>
                <div className="collection-footer">
                  <span className="collection-links" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                    {p.liveUrl && (
                      <a href={p.liveUrl} target="_blank" rel="noopener noreferrer">
                        {p.liveLabel ?? 'Live Demo'} <ExternalLink size={12} />
                      </a>
                    )}
                    {p.pypiUrl && (
                      <a href={p.pypiUrl} target="_blank" rel="noopener noreferrer">
                        PyPI <Package size={12} />
                      </a>
                    )}
                    {p.repoUrl && (
                      <a href={p.repoUrl} target="_blank" rel="noopener noreferrer">
                        Source Code <Github size={12} />
                      </a>
                    )}
                  </span>
                </div>
              </TiltCard>
            ))}
          </div>
        </div>
      </CyberReveal>

      {/* TECHNICAL ARSENAL */}
      <CyberReveal>
        <div style={{ marginTop: 44 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-slash">//</span>
                TECHNICAL ARSENAL
              </div>
              <h2>
                Skills &amp; <span>Stack</span>
              </h2>
              <p>Honest proficiency tags reflecting current coursework, practice, and project-applied work.</p>
            </div>
          </div>
          <div className="department-grid">
            {TECHNICAL_ARSENAL.map(group => {
              const Icon = group.icon
              return (
                <TiltCard key={group.title} className="department-card">
                  <div className="department-card-top">
                    <span>{group.level.toUpperCase()}</span>
                    <Icon size={19} />
                  </div>
                  <h3>{group.title}</h3>
                  <div className="skill-tags" style={{ marginTop: 12 }}>
                    {group.items.map(item => <span key={item}>{item}</span>)}
                  </div>
                </TiltCard>
              )
            })}
          </div>
        </div>
      </CyberReveal>

      {/* DATA INTELLIGENCE & GITHUB ANALYTICS */}
      <CyberReveal>
        <div className="profile-detail-grid" style={{ marginTop: 44 }}>
          <div className="profile-panel">
            <span className="panel-label">
              <Database size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              DATA INTELLIGENCE JOURNEY
            </span>
            <p>
              Hands-on foundation through completed MySQL coursework, relational queries, filtering, aggregations, schema structures, Excel organization, data cleaning, duplicate-key &amp; missing-value analysis, interpretation, and visual summaries.
            </p>
            <p style={{ color: '#9ab0cc', fontSize: 13.5, marginTop: 10 }}>
              This analytical workflow directly inspired <b>PipeTrace</b> — inspecting chained DataFrame transformations for silent row losses, duplicate keys, and unexpected NaN spikes.
            </p>
          </div>

          <div className="profile-panel">
            <span className="panel-label">
              <Github size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              LIVE GITHUB OVERVIEW
            </span>
            {gh ? (
              <div>
                <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 14 }}>
                  <div><b style={{ fontSize: 24, display: 'block', color: '#fff' }}>{gh.public_repos}</b><small style={{ color: '#9ab0cc' }}>Public Repos</small></div>
                  <div><b style={{ fontSize: 24, display: 'block', color: '#fff' }}>{gh.followers}</b><small style={{ color: '#9ab0cc' }}>Followers</small></div>
                  <div><b style={{ fontSize: 24, display: 'block', color: '#fff' }}>{gh.following}</b><small style={{ color: '#9ab0cc' }}>Following</small></div>
                </div>
                {gh.topLanguages.length > 0 && (
                  <div className="skill-tags">
                    {gh.topLanguages.map(l => (
                      <span key={l.name}>{l.name} ({l.count})</span>
                    ))}
                  </div>
                )}
              </div>
            ) : ghError ? (
              <p className="dashboard-muted">
                Live GitHub stats unavailable right now (API limit or offline). View live activity directly on{' '}
                <a href="https://github.com/uttakaladebagarnaik" target="_blank" rel="noopener noreferrer" className="text-link">
                  github.com/uttakaladebagarnaik
                </a>.
              </p>
            ) : (
              <p className="dashboard-muted">Loading live public GitHub stats…</p>
            )}
          </div>
        </div>
      </CyberReveal>

      {/* DEVELOPMENT LOG & LEARNING ROADMAP */}
      <CyberReveal>
        <div className="profile-detail-grid" style={{ marginTop: 32 }}>
          <div className="profile-panel">
            <span className="panel-label">
              <Trophy size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              DEVELOPMENT LOG
            </span>
            <div style={{ display: 'grid', gap: 10 }}>
              {DEV_MILESTONES.map(m => (
                <div key={m.title} style={{ display: 'flex', gap: 12, alignItems: 'baseline', fontSize: 13.5 }}>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 10.5, color: '#ff4d61', minWidth: 92 }}>
                    {m.label}
                  </span>
                  <span style={{ color: '#dce6f5' }}>{m.title}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="profile-panel">
            <span className="panel-label">LEARNING ROADMAP (GOALS)</span>
            <div style={{ display: 'grid', gap: 12 }}>
              {LEARNING_ROADMAP.map(item => (
                <div key={item.no} className="dashboard-update" style={{ paddingBottom: 8 }}>
                  <b>{item.no} — {item.title}</b>
                  <p>{item.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CyberReveal>

      {/* NETWORK CONNECTIONS */}
      <CyberReveal>
        <div className="profile-panel" style={{ marginTop: 32, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 18 }}>
          <div>
            <span className="panel-label">NETWORK CONNECTIONS</span>
            <p style={{ margin: '0 0 12px', color: '#9ab0cc', fontSize: 13.5 }}>
              Approved public email: <b>uttakaladeba.codes@gmail.com</b>
            </p>
            <SocialLinksRow links={record.social_links} />
          </div>
          <Link to="/contact" className="button button-red">
            Official Contact <ArrowRight size={15} />
          </Link>
        </div>
      </CyberReveal>
    </div>
  )
}

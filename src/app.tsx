import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  ChevronDown,
  Code2,
  Cpu,
  ExternalLink,
  Eye,
  Filter,
  Instagram,
  LockKeyhole,
  Menu,
  Network,
  Search,
  ShieldCheck,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { Brand, SpiderMark } from './brand'
import { RouteSeo } from './components/RouteSeo'
const VerifyLearnerPage = lazy(() => import('./pages/VerifyLearnerPage').then(m => ({ default: m.VerifyLearnerPage })))
const LearnerExamPage = lazy(() => import('./pages/LearnerExamPage').then(m => ({ default: m.LearnerExamPage })))
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage').then(m => ({ default: m.LeaderboardPage })))
const VerifyBatchPage = lazy(() => import('./pages/VerifyBatchPage').then(m => ({ default: m.VerifyBatchPage })))
const TerminalPage = lazy(() => import('./pages/TerminalPage').then(m => ({ default: m.TerminalPage })))
const ProHubPage = lazy(() => import('./pages/ProHubPage').then(m => ({ default: m.ProHubPage })))
const PlacementPage = lazy(() => import('./pages/PlacementPage').then(m => ({ default: m.PlacementPage })))
const SquadQuizPage = lazy(() => import('./pages/SquadQuizPage').then(m => ({ default: m.SquadQuizPage })))
const DuelPage = lazy(() => import('./pages/DuelPage').then(m => ({ default: m.DuelPage })))
const ScamCheckPage = lazy(() => import('./pages/ScamCheckPage').then(m => ({ default: m.ScamCheckPage })))
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage').then(m => ({ default: m.PublicProfilePage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })))
const RoadmapsPage = lazy(() => import('./pages/RoadmapsPage').then(m => ({ default: m.RoadmapsPage })))
const HandbooksPage = lazy(() => import('./pages/HandbooksPage').then(m => ({ default: m.HandbooksPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })))
const LearnPage = lazy(() => import('./pages/LearnPage').then(m => ({ default: m.LearnPage })))
const MissionsPage = lazy(() => import('./pages/MissionsPage').then(m => ({ default: m.MissionsPage })))
const ErrorDoctorPage = lazy(() => import('./pages/ErrorDoctorPage').then(m => ({ default: m.ErrorDoctorPage })))
const MistakeNotebookPage = lazy(() => import('./pages/MistakeNotebookPage').then(m => ({ default: m.MistakeNotebookPage })))
const PracticePage = lazy(() => import('./pages/PracticePage').then(m => ({ default: m.PracticePage })))
const CtfPage = lazy(() => import('./pages/CtfPage').then(m => ({ default: m.CtfPage })))
const EventsPage = lazy(() => import('./pages/EventsPage').then(m => ({ default: m.EventsPage })))
const LabsPage = lazy(() => import('./pages/LabsPage').then(m => ({ default: m.LabsPage })))
const ClientPortalPage = lazy(() => import('./pages/ClientPortalPage').then(m => ({ default: m.ClientPortalPage })))
const CommunityPage = lazy(() => import('./pages/CommunityPage').then(m => ({ default: m.CommunityPage })))
const AmbassadorsPage = lazy(() => import('./pages/AmbassadorsPage').then(m => ({ default: m.AmbassadorsPage })))
const InnovationPage = lazy(() => import('./pages/InnovationPage').then(m => ({ default: m.InnovationPage })))
const FounderCommandCenterPage = lazy(() => import('./pages/FounderCommandCenterPage').then(m => ({ default: m.FounderCommandCenterPage })))
import { useAuth } from './auth'
import { configured, supabase } from './supabase'
import { foundingMembers, type PublicMember } from './data/members'
import { corePrinciples, departmentsList, heroDomainHighlights, milestoneTracks } from './data/site'
import { BootLoader, CyberReveal, ScrollProgressBar, TiltCard, WebParticlesCanvas } from './components/CyberFX'
import { HangingSpider } from './components/HangingSpider'
import { DailyCyberSprint } from './components/DailyCyberSprint'
import { VerifyPage } from './pages/VerifyPage'
import { InviteAcceptPage } from './pages/InviteAcceptPage'
const MemberPortal = lazy(() => import('./pages/MemberPortal').then(m => ({ default: m.MemberPortal })))
const AdminConsole = lazy(() => import('./pages/AdminConsole').then(m => ({ default: m.AdminConsole })))
const MemberPortfolioPage = lazy(() => import('./pages/MemberPortfolioPage').then(m => ({ default: m.MemberPortfolioPage })))
const FounderProfilePage = lazy(() => import('./pages/FounderProfilePage').then(m => ({ default: m.FounderProfilePage })))
import { LoginPage } from './pages/LoginPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'

const navItems = [
  ['Home', '/'],
  ['About', '/about'],
  ['Team', '/members'],
  ['Departments', '/departments'],
  ['Projects', '/projects'],
  ['Achievements', '/achievements'],
  ['Leaderboard', '/leaderboard'],
  ['Events', '/events'],
  ['Contact', '/contact'],
] as const

function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { user, role } = useAuth()
  const loc = useLocation()

  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`site-header${scrolled ? ' scrolled' : ''}`}
      style={{
        background: scrolled ? 'rgba(4,7,13,0.88)' : 'rgba(5,9,16,0.72)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        borderBottom: '1px solid rgba(200,214,232,0.14)',
        boxShadow: scrolled ? '0 10px 32px rgba(0,0,0,0.55)' : '0 4px 18px rgba(0,0,0,0.28)',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: -1,
          height: 1.5,
          pointerEvents: 'none',
          background: 'linear-gradient(90deg, transparent 0%, rgba(229,57,53,0.85) 28%, rgba(56,189,248,0.85) 72%, transparent 100%)',
        }}
      />
      <div className="header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.slice(0, 7).map(([label, to]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {label}
            </NavLink>
          ))}
          <NavLink to="/placement" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Placement
          </NavLink>
          <div className="nav-more">
            <button type="button" className="nav-link nav-more-button">
              More <ChevronDown size={13} />
            </button>
            <div className="nav-popover">
              <Link to="/dashboard">Learner Dashboard</Link>
              <Link to="/roadmaps">Roadmaps &amp; Paths</Link>
              <Link to="/handbooks">Handbooks &amp; Tools</Link>
              <Link to="/leadership">Leadership</Link>
              <Link to="/events">Events &amp; Workshops</Link>
              <Link to="/duel">1v1 Speed Duels</Link>
              <Link to="/scam-check">Scam &amp; Phishing Check</Link>
              <Link to="/squad-quiz">Squad Quiz &amp; Event Kit</Link>
              <Link to="/ctf">CTF Arena</Link>
              <Link to="/terminal">Studio IDE</Link>
              <Link to="/verify">Verify Member ID</Link>
              <Link to="/verify-batch">Bulk Verify</Link>
              <Link to="/contact">Contact</Link>
            </div>
          </div>
        </nav>
        <div className="header-actions">
          <Link
            className="header-login"
            to="/pro"
            title="Career Hub — Resume Studio, Voice HR Interview & Transcript"
            style={{
              color: '#ffffff',
              background: 'linear-gradient(135deg, #ff6b2b 0%, #ec4899 52%, #e11d48 100%)',
              border: '1px solid rgba(255,255,255,0.35)',
              boxShadow: '0 4px 16px rgba(236,72,153,0.35)',
              padding: '6px 12px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            Career Hub <ArrowUpRight size={13} />
          </Link>
          <Link
            className="header-login"
            to="/practice"
            target="_blank"
            rel="noopener noreferrer"
            title="Learners Only"
            style={{
              color: '#7dd3fc',
              background: 'rgba(56,189,248,0.1)',
              border: '1px solid rgba(56,189,248,0.48)',
              boxShadow: '0 0 14px rgba(56,189,248,0.16)',
              padding: '6px 12px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            Practice Arena <ArrowUpRight size={13} />
          </Link>
          <Link
            className="button button-small button-red"
            to="/join"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              background: 'linear-gradient(135deg, #e53935 0%, #c62828 100%)',
              border: '1px solid rgba(255,107,107,0.6)',
              boxShadow: '0 4px 16px rgba(229,57,53,0.34)',
              whiteSpace: 'nowrap',
            }}
          >
            Join Now <ArrowRight size={14} />
          </Link>
          <button
            type="button"
            className="menu-toggle"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            className="mobile-nav"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {navItems.map(([label, to]) => (
              <Link key={to} to={to}>
                {label}
                <ArrowUpRight size={14} />
              </Link>
            ))}
            <Link to="/leadership">
              Leadership
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/verify">
              Verify Member ID
              <ShieldCheck size={14} />
            </Link>
            <Link to="/verify-batch">
              Bulk Verify
              <ShieldCheck size={14} />
            </Link>
            <Link to="/placement">
              Placement
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/duel">
              Speed Duels
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/scam-check">
              Scam Check
              <ShieldCheck size={14} />
            </Link>
            <Link to="/squad-quiz">
              Squad Quiz &amp; Event Kit
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/ctf">
              CTF Arena
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/terminal">
              Studio IDE
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/dashboard">
              Dashboard
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/roadmaps">
              Roadmaps
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/handbooks">
              Handbooks
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/pro" style={{ color: '#fda4af', fontWeight: 700 }}>
              Career Hub
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/practice" target="_blank" rel="noopener noreferrer">
              Practice Arena
              <ArrowUpRight size={14} />
            </Link>
            <Link to={user ? (role === 'admin' ? '/admin' : '/portal') : '/login'}>
              {user ? (role === 'admin' ? 'Admin Console' : 'Member Portal') : 'Member Login'}
              <LockKeyhole size={14} />
            </Link>
            <Link to="/join" target="_blank" rel="noopener noreferrer">
              Join Now
              <ArrowRight size={14} />
            </Link>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <Brand />
          <p>
            A next-generation student-led technology organization driven by curiosity, creativity, intelligence and innovation.
          </p>
        </div>
        <div className="footer-links">
          <div>
            <b>Explore</b>
            <Link to="/about">About</Link>
            <Link to="/leadership">Leadership</Link>
            <Link to="/members">Our Team</Link>
            <Link to="/departments">Departments</Link>
            <Link to="/projects">Projects</Link>
          </div>
          <div>
            <b>Organization</b>
            <Link to="/leaderboard">Leaderboard</Link>
            <Link to="/pricing">Plans</Link>
            <Link to="/verify-batch">Bulk Verify</Link>
            <Link to="/join" target="_blank" rel="noopener noreferrer">Join</Link>
            <Link to="/pro" style={{ color: '#fda4af', fontWeight: 700 }}>
              Career Hub
              <ArrowUpRight size={14} />
            </Link>
            <Link to="/practice" target="_blank" rel="noopener noreferrer">Practice Arena</Link>
            <Link to="/verify">Verify Member ID</Link>
            <Link to="/contact">Contact</Link>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} SALTICOR · Bhubaneswar, Odisha</span>
        <span>FIVE MINDS. ONE WEB. ZERO LIMITS.</span>
      </div>
    </footer>
  )
}

function PageFrame({ children }: { children: ReactNode }) {
  const location = useLocation()
  const isStandaloneArena =
    location.pathname === '/practice' ||
    location.pathname === '/ctf' ||
    location.pathname === '/terminal' ||
    location.pathname === '/pro' ||
    location.pathname === '/placement' ||
    location.pathname === '/dashboard' ||
    location.pathname === '/roadmaps' ||
    location.pathname === '/handbooks' ||
    location.pathname === '/settings' ||
    location.pathname === '/learn' ||
    location.pathname === '/missions' ||
    location.pathname === '/error-doctor' ||
    location.pathname === '/mistake-notebook'
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }, [location.pathname])
  if (isStandaloneArena) return <>{children}</>
  return (
    <>
      <BootLoader />
      <ScrollProgressBar />
      <Header />
      <main>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0.92, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </>
  )
}

function Eyebrow({ children, slash = true }: { children: ReactNode; slash?: boolean }) {
  return (
    <div className="eyebrow">
      {slash ? <span className="eyebrow-slash">//</span> : <span className="eyebrow-dot" />}
      {children}
    </div>
  )
}

function PageTitle({
  eyebrow,
  title,
  copy,
  align = 'left',
}: {
  eyebrow: string
  title: ReactNode
  copy?: string
  align?: 'left' | 'center'
}) {
  return (
    <div className={`page-title${align === 'center' ? ' text-center' : ''}`}>
      <Eyebrow slash={false}>{eyebrow}</Eyebrow>
      <h1>{title}</h1>
      {copy && <p>{copy}</p>}
    </div>
  )
}

function SectionHead({
  label,
  title,
  copy,
  action,
}: {
  label: string
  title: ReactNode
  copy?: string
  action?: ReactNode
}) {
  return (
    <div className="section-head">
      <div>
        <Eyebrow>{label}</Eyebrow>
        <h2>{title}</h2>
        {copy && <p>{copy}</p>}
      </div>
      {action}
    </div>
  )
}

function ButtonLink({
  to,
  children,
  kind = 'outline',
  target,
  rel,
}: {
  to: string
  children: ReactNode
  kind?: 'outline' | 'red' | 'blue'
  target?: string
  rel?: string
}) {
  return (
    <Link className={`button button-${kind}`} to={to} target={target} rel={rel}>
      {children}
    </Link>
  )
}

function EmptyState({ title, copy, icon: Icon = Cpu }: { title: string; copy: string; icon?: typeof Cpu }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={20} />
      </span>
      <h3>{title}</h3>
      <p>{copy}</p>
    </div>
  )
}

function ServiceNotice() {
  if (configured) return null
  return (
    <div className="service-notice">
      <span className="notice-light" />
      <span>Platform preview</span>
      <span className="notice-divider" />
      <span>Configure Supabase environment variables to enable live database records.</span>
    </div>
  )
}

function MemberCard({ member, isLead = false }: { member: PublicMember; isLead?: boolean }) {
  return (
    <TiltCard className={`cyber-member-card${isLead ? ' member-lead' : ''}`}>
      <Link to={({ 'SLC-F001': '/leadership/uttakaladeba-garnaik', 'SLC-F002': '/team/tejasmita', 'SLC-F003': '/team/ashirbada-barik', 'SLC-F004': '/team/pratyush-swain' } as Record<string, string>)[member.id] ?? `/portfolio/${member.id}`} className="member-card-link" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div className="member-portrait-wrap">
          <img src={member.photo} alt={member.name} loading="lazy" />
          {member.designation && <span className="member-portrait-lead">{isLead || /founder/i.test(member.designation) ? 'FOUNDER' : member.designation.toUpperCase()}</span>}
        </div>
        <div className="member-card-body">
          <h3>{member.name}</h3>
          <p className="member-card-role">{member.designation}</p>
          <p className="member-card-tagline">{member.tagline}</p>
          {member.interests.length > 0 && (
            <div className="skill-tags" style={{ marginTop: 10 }}>
              {member.interests.slice(0, 3).map(s => (
                <span key={s}>{s}</span>
              ))}
            </div>
          )}
          <div className="member-card-foot">
            <span>View Full Portfolio</span>
            <ArrowUpRight size={14} />
          </div>
        </div>
      </Link>
    </TiltCard>
  )
}

function usePublicDirectory() {
  const [dbMembers, setDbMembers] = useState<PublicMember[]>([])
  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase
      .from('public_member_directory')
      .select('member_id,full_name,designation,department,bio,skills,institution,avatar_url')
      .order('joined_at', { ascending: true })
      .then(({ data }) => {
        if (!active || !data) return
        const mapped: PublicMember[] = (data as Array<Record<string, unknown>>)
          .filter(row => typeof row.member_id === 'string')
          .map(row => {
            const id = String(row.member_id)
            const rowName = String(row.full_name ?? '').trim().toLowerCase()
            const fallback = foundingMembers.find(f => f.id === id || f.name.trim().toLowerCase() === rowName)
            return {
              id,
              name: String(row.full_name ?? fallback?.name ?? 'SALTICOR Member'),
              designation: (typeof row.designation === 'string' && row.designation.trim() && row.designation.trim().toLowerCase() !== 'member' ? row.designation.trim() : (fallback?.designation ?? 'Member')),
              photo: typeof row.avatar_url === 'string' && row.avatar_url ? row.avatar_url : fallback?.photo ?? '/assets/visuals/emblem-hex.jpg',
              department: typeof row.department === 'string' && row.department.trim() ? row.department.trim() : fallback?.department,
              tagline: fallback?.tagline ?? '',
              bio: String(row.bio ?? fallback?.bio ?? 'Verified active member of SALTICOR.'),
              interests: Array.isArray(row.skills) && row.skills.length ? (row.skills as string[]) : fallback?.interests ?? [],
              vision: fallback?.vision ?? 'Contributing to learning, collaboration and real-world engineering with SALTICOR.',
              institution: typeof row.institution === 'string' ? row.institution : fallback?.institution,
              year: fallback?.year,
              philosophy: fallback?.philosophy,
            }
          })
        setDbMembers(mapped)
      })
    return () => { active = false }
  }, [])
  return useMemo(() => {
    if (!dbMembers.length) return foundingMembers
    const usedDbIds = new Set<string>()
    const merged: PublicMember[] = []
    for (const f of foundingMembers) {
      const match = dbMembers.find(m => m.id === f.id || m.name.trim().toLowerCase() === f.name.trim().toLowerCase())
      if (match) {
        if (!usedDbIds.has(match.id)) { merged.push(match); usedDbIds.add(match.id) }
      } else {
        merged.push(f)
      }
    }
    for (const extra of dbMembers) {
      if (!usedDbIds.has(extra.id)) { merged.push(extra); usedDbIds.add(extra.id) }
    }
    return merged
  }, [dbMembers])
}

function Home() {
  const heroRef = useRef<HTMLElement | null>(null)
  const reduced = useReducedMotion()
  const members = usePublicDirectory()

  const handleParallax = (e: ReactMouseEvent<HTMLElement>) => {
    if (reduced || !heroRef.current) return
    const rect = heroRef.current.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    heroRef.current.style.setProperty('--px', `${(-nx * 18).toFixed(1)}px`)
    heroRef.current.style.setProperty('--py', `${(-ny * 14).toFixed(1)}px`)
  }

  return (
    <>
      <section ref={heroRef} className="cyber-hero" onMouseMove={handleParallax}>
        <div className="hero-backdrop" aria-hidden="true">
          <img className="hero-spider-img" src="/assets/visuals/hero-spider.jpg" alt="" />
          <div className="hero-vignette" />
          <div className="hero-grid-overlay" />
        </div>
        <WebParticlesCanvas />
        <HangingSpider />
        <div className="hero-scanline" aria-hidden="true" />

        <div className="hero-inner">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="hero-hud-tag">
              <span>SALTICOR_V1.0</span>
              <span>ORG :: TECHNOLOGY · BHUBANESWAR, IN</span>
            </div>

            <h1 className="hero-wordmark">
              <span className="wordmark-silver">SALTI</span>
              <span className="wordmark-red">COR</span>
            </h1>
            <div className="hero-subtitle-bar">THE CYBER SPIDER</div>
            <div className="hero-motto">FIVE MINDS. ONE WEB. ZERO LIMITS.</div>

            <motion.h2
              className="hero-statement"
              initial={reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14 }}
            >
              <span>WE BUILD.</span>
              <span>WE INNOVATE.</span>
              <span>
                WE <em>CONNECT.</em>
              </span>
            </motion.h2>

            <p className="hero-desc">
              A next-generation technology organization driven by curiosity, creativity, intelligence and innovation.
            </p>

            <div className="hero-actions">
              <ButtonLink to="/departments" kind="red">
                Explore Our World <ArrowRight size={16} />
              </ButtonLink>
              <ButtonLink to="/members" kind="blue">
                Meet The Team <Users size={15} />
              </ButtonLink>
            </div>
          </motion.div>

          <motion.aside
            className="hero-side-panel"
            aria-label="Core focus areas"
            initial={reduced ? false : { opacity: 0, x: 22 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.24 }}
          >
            <div className="hero-side-panel-title">
              <span>ACTIVE DOMAINS</span>
              <span>09</span>
            </div>
            <div className="hero-side-list">
              {heroDomainHighlights.map(item => (
                <Link key={item} to="/departments">
                  <span>&gt;</span>
                  {item}
                </Link>
              ))}
            </div>
          </motion.aside>
        </div>

        <div className="hero-bottom-hud">
          <div className="hud-metrics">
            <span>
              SCAN :: <b>ONLINE</b>
            </span>
            <span>
              MEMBERS :: <b>{String(members.length).padStart(2, '0')}</b>
            </span>
            <span className="status-online">
              STATUS :: <b>ACTIVE</b>
            </span>
          </div>
          <div className="scroll-cue" aria-hidden="true">
            <span>SCROLL</span>
            <div className="scroll-mouse">
              <span />
            </div>
          </div>
          <div className="hud-coords">
            <div>20°17'46" N</div>
            <div>85°49'28" E</div>
          </div>
        </div>
      </section>

      <DailyCyberSprint />

      <section className="cyber-section" style={{ paddingTop: 10, paddingBottom: 28 }}>
        <div className="wrap">
          <div style={{ maxWidth: 960, margin: '0 auto', display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11.5, color: '#fda4af', letterSpacing: 1.2 }}>
                FREE STUDENT TOOLS · ₹0 FOREVER FOR LAUNCH
              </span>
              <Link to="/placement" className="text-button" style={{ fontSize: 12.5 }}>
                View All Tools <ArrowRight size={13} />
              </Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <Link
                to="/pro"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: '#fff',
                  background: 'linear-gradient(135deg, rgba(255,107,43,0.18), rgba(236,72,153,0.18), rgba(225,29,72,0.16))',
                  border: '1px solid rgba(236,72,153,0.42)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <strong style={{ fontSize: 15.5 }}>Career Hub Studio</strong>
                <span style={{ fontSize: 12.5, color: '#e4e4e7', lineHeight: 1.5 }}>
                  Voice HR Video Interview, PDF CV Reader, 4-Template ATS Resume &amp; GitHub Repo Audit.
                </span>
                <span style={{ fontSize: 12, color: '#fda4af', fontWeight: 700 }}>Open Career Hub →</span>
              </Link>
              <Link
                to="/duel"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: '#fff',
                  background: '#0e1014',
                  border: '1px solid rgba(251,191,36,0.34)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <strong style={{ fontSize: 15.5 }}>1v1 Live Speed Duels</strong>
                <span style={{ fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.5 }}>
                  Challenge a friend on 3 timed Cyber, DSA, or Python/C/SQL questions via shareable link.
                </span>
                <span style={{ fontSize: 12, color: '#fde68a', fontWeight: 700 }}>Start a Duel →</span>
              </Link>
              <Link
                to="/scam-check"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: '#fff',
                  background: '#0e1014',
                  border: '1px solid rgba(56,189,248,0.34)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <strong style={{ fontSize: 15.5 }}>Scam &amp; Phishing Check</strong>
                <span style={{ fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.5 }}>
                  On-device scanner for fake KYC SMS, job-fee scams &amp; suspicious links + 1930 guidance.
                </span>
                <span style={{ fontSize: 12, color: '#7dd3fc', fontWeight: 700 }}>Check a Link Free →</span>
              </Link>
              <Link
                to="/squad-quiz"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: '#fff',
                  background: '#0e1014',
                  border: '1px solid rgba(167,139,250,0.34)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <strong style={{ fontSize: 15.5 }}>Squad Quiz &amp; Event Kit</strong>
                <span style={{ fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.5 }}>
                  Zero-DB club quiz builder + 1080×1350 event poster &amp; Top-3 winner card PNG generator.
                </span>
                <span style={{ fontSize: 12, color: '#c4b5fd', fontWeight: 700 }}>Build Event Kit →</span>
              </Link>
              <Link
                to="/ctf"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: '#fff',
                  background: '#0e1014',
                  border: '1px solid rgba(16,185,129,0.34)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <strong style={{ fontSize: 15.5 }}>CTF Arena (18 Labs)</strong>
                <span style={{ fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.5 }}>
                  12 Core cyber missions + 6 Free Launch Pro Labs covering API, JWT, SQLi &amp; SOC triage.
                </span>
                <span style={{ fontSize: 12, color: '#6ee7b7', fontWeight: 700 }}>Enter CTF Arena →</span>
              </Link>
              <Link
                to="/terminal"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: '#fff',
                  background: '#0e1014',
                  border: '1px solid rgba(244,63,94,0.34)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <strong style={{ fontSize: 15.5 }}>SALTICOR Studio IDE</strong>
                <span style={{ fontSize: 12.5, color: '#a1a1aa', lineHeight: 1.5 }}>
                  Lightweight browser IDE &amp; Linux terminal with Python/JS/C/Java runner &amp; local folder save.
                </span>
                <span style={{ fontSize: 12, color: '#fda4af', fontWeight: 700 }}>Open Studio →</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="cyber-section">
        <div className="wrap">
          <CyberReveal>
            <div className="about-home-grid">
              <div className="about-home-copy">
                <Eyebrow>ABOUT</Eyebrow>
                <h2>
                  About <span>SALTICOR</span>
                </h2>
                <p>
                  SALTICOR — The Cyber Spider — is a student-led technology organization starting in Bhubaneswar, Odisha.
                  We bring ambitious minds across software engineering, artificial intelligence, cybersecurity and design
                  together to learn, build, research and solve real-world problems.
                </p>
                <div className="about-secondary-motto">
                  <span>WE LEARN TOGETHER.</span>
                  <span>WE BUILD TOGETHER.</span>
                  <span>WE WIN TOGETHER.</span>
                </div>
                <div>
                  <ButtonLink to="/about" kind="red">
                    Know More <ArrowRight size={15} />
                  </ButtonLink>
                  <ButtonLink to="/leadership/uttakaladeba-garnaik" kind="outline">
                    Explore Founder Profile <ArrowUpRight size={15} />
                  </ButtonLink>
                </div>
              </div>
              <div className="about-hex-stage">
                <TiltCard className="hex-portal">
                  <img src="/assets/visuals/emblem-hex.jpg" alt="SALTICOR cyber spider hexagonal emblem" loading="lazy" />
                </TiltCard>
              </div>
            </div>
          </CyberReveal>
        </div>
      </section>

      <section className="vision-band">
        <img className="vision-bg-img" src="/assets/visuals/horizon-mountains.jpg" alt="" aria-hidden="true" loading="lazy" />
        <div className="vision-bg-overlay" aria-hidden="true" />
        <div className="wrap vision-inner">
          <CyberReveal>
            <SectionHead label="PURPOSE" title={<>Vision & <span>Mission</span></>} />
            <div className="vision-grid">
              <TiltCard className="vision-card">
                <div className="vision-icon">
                  <Eye size={24} />
                </div>
                <h3>Our Vision</h3>
                <p>
                  To grow from a focused college-level founding team into a recognized university, national and global
                  community of innovators, developers and problem solvers.
                </p>
              </TiltCard>
              <TiltCard className="vision-card">
                <div className="vision-icon">
                  <Target size={24} />
                </div>
                <h3>Our Mission</h3>
                <p>
                  To make hands-on technology learning open, collaborative and grounded in real projects — turning
                  curiosity into durable skill and meaningful impact.
                </p>
              </TiltCard>
            </div>
          </CyberReveal>
        </div>
      </section>

      <section className="cyber-section cyber-section-alt">
        <div className="wrap">
          <CyberReveal>
            <SectionHead
              label="THE FOUR MINDS"
              title={<>THE FOUR <span>MINDS</span></>}
              copy="One Web. Zero Limits. Explore each core member’s verified biography, technical focus and full portfolio."
              action={
                <ButtonLink to="/members" kind="outline">
                  Full Directory <ArrowRight size={15} />
                </ButtonLink>
              }
            />
            <div className="team-showcase-grid">
              {members.slice(0, 4).map((member, idx) => (
                <MemberCard key={member.id} member={member} isLead={idx === 0} />
              ))}
            </div>
          </CyberReveal>
        </div>
      </section>

      <section className="cyber-section">
        <div className="wrap">
          <CyberReveal>
            <SectionHead
              label="DOMAINS"
              title={<>Our <span>Departments</span></>}
              copy="Specialized hubs where curiosity turns into engineering depth. Members collaborate freely across multiple tracks."
              action={
                <ButtonLink to="/departments" kind="blue">
                  All 9 Departments <ArrowRight size={15} />
                </ButtonLink>
              }
            />
            <div className="hex-dept-grid">
              {departmentsList.slice(0, 6).map(dept => {
                const Icon = dept.icon
                return (
                  <Link
                    key={dept.slug}
                    to="/departments"
                    className={`hex-dept-node${dept.accent === 'red' ? ' accent-red' : ''}`}
                  >
                    <div className="hex-shape">
                      <Icon size={28} strokeWidth={1.6} />
                    </div>
                    <span>{dept.shortName}</span>
                  </Link>
                )
              })}
            </div>
          </CyberReveal>
        </div>
      </section>

      <section className="cyber-section cyber-section-alt">
        <div className="wrap">
          <CyberReveal>
            <SectionHead
              label="PROJECTS"
              title={<>Built in the <span>Web</span></>}
              copy="We never invent placeholder projects or metrics. Published releases from SALTICOR members appear directly from our live database."
              action={
                <ButtonLink to="/projects" kind="outline">
                  View Projects <ArrowRight size={15} />
                </ButtonLink>
              }
            />
            <div className="projects-home-shell">
              <div>
                <Eyebrow>LIVE PUBLISHING DESK</Eyebrow>
                <h3>Real systems. Verified releases.</h3>
                <p>
                  Our project showcase is wired directly to the organization’s Supabase publishing desk with full tech
                  stacks, GitHub links, live demos, status tags and contributing member teams.
                </p>
                <div className="hero-actions" style={{ marginTop: 0 }}>
                  <ButtonLink to="/projects" kind="blue">
                    Open Project Board <ArrowRight size={15} />
                  </ButtonLink>
                  <ButtonLink to="/join" kind="outline" target="_blank" rel="noopener noreferrer">
                    Build With Us <ArrowUpRight size={15} />
                  </ButtonLink>
                </div>
              </div>
              <div className="web-diagram" aria-hidden="true">
                <svg viewBox="0 0 260 200">
                  <g fill="none" stroke="rgba(27,126,255,0.42)" strokeWidth="1" strokeDasharray="4 4">
                    <path d="M24 38 130 92 228 42" />
                    <path d="M130 92 214 162" />
                    <path d="M130 92 52 164" />
                    <path d="M24 38 52 164 214 162 228 42Z" />
                  </g>
                  <circle cx="24" cy="38" r="6" fill="#080d17" stroke="#1b7eff" strokeWidth="2" />
                  <circle cx="228" cy="42" r="6" fill="#080d17" stroke="#1b7eff" strokeWidth="2" />
                  <circle cx="52" cy="164" r="6" fill="#080d17" stroke="#1b7eff" strokeWidth="2" />
                  <circle cx="214" cy="162" r="6" fill="#080d17" stroke="#1b7eff" strokeWidth="2" />
                  <circle cx="130" cy="92" r="10" fill="#18080e" stroke="#ff1f38" strokeWidth="2.5" />
                </svg>
              </div>
            </div>
          </CyberReveal>
        </div>
      </section>

      <section className="cyber-section">
        <div className="wrap">
          <CyberReveal>
            <SectionHead
              label="ACHIEVEMENTS"
              title={<>Our <span>Milestones</span></>}
              copy="Every verified win, hackathon result, shipped project and community session will be recorded along this timeline."
              action={
                <ButtonLink to="/achievements" kind="outline">
                  View Achievements <ArrowRight size={15} />
                </ButtonLink>
              }
            />
            <div className="milestone-timeline">
              {milestoneTracks.map((track, idx) => {
                const Icons = [Trophy, Code2, Award, Calendar]
                const Icon = Icons[idx] ?? Target
                return (
                  <div className="milestone-node" key={track.step}>
                    <div className="milestone-badge">
                      <Icon size={28} strokeWidth={1.6} />
                    </div>
                    <span className="milestone-step">TRACK {track.step}</span>
                    <h3>{track.title}</h3>
                    <p>{track.detail}</p>
                  </div>
                )
              })}
            </div>
          </CyberReveal>
        </div>
      </section>

      <section className="cyber-section">
        <div className="wrap">
          <CyberReveal>
            <div className="cta-cyber">
              <div className="cta-cyber-emblem">
                <SpiderMark />
              </div>
              <div style={{ flex: 1 }}>
                <Eyebrow slash={false}>JOIN THE WEB</Eyebrow>
                <h2>Find your place in SALTICOR.</h2>
                <p>
                  Bring curiosity, technical ambition or a problem you want to solve. Every application is reviewed
                  directly by the founding leadership team.
                </p>
              </div>
              <ButtonLink to="/join" kind="red" target="_blank" rel="noopener noreferrer">
                Start Application <ArrowRight size={16} />
              </ButtonLink>
            </div>
          </CyberReveal>
        </div>
      </section>
    </>
  )
}

function About() {
  return (
    <div className="content-page wrap">
      <PageTitle
        eyebrow="About SALTICOR"
        title={
          <>
            A focused beginning.
            <br />
            <span>A limitless web.</span>
          </>
        }
        copy="SALTICOR — The Cyber Spider — is a student-led technology organization growing from Bhubaneswar, Odisha, built on a clear belief: ambitious engineering happens faster when disciplined minds build together."
      />
      <div className="about-layout">
        <div className="about-quote">
          <span className="quote-mark">“</span>
          <h2>
            Five minds.
            <br />
            One web.
            <br />
            <span>Zero limits.</span>
          </h2>
          <div className="quote-rule" />
          <p>
            Our motto is a commitment to stay curious, share what we discover, engineer with integrity and elevate every
            member in the network.
          </p>
        </div>
        <div>
          <div className="copy-block">
            <span className="copy-count">01</span>
            <div>
              <h3>Who we are</h3>
              <p>
                An emerging technology organization uniting students across software engineering, cybersecurity,
                artificial intelligence, electrical systems, web development and design.
              </p>
            </div>
          </div>
          <div className="copy-block">
            <span className="copy-count">02</span>
            <div>
              <h3>How we work</h3>
              <p>
                We learn together, build together and win together — favoring practical experimentation, clear
                documentation, ethical technology and real-world utility over empty hype.
              </p>
            </div>
          </div>
          <div className="copy-block">
            <span className="copy-count">03</span>
            <div>
              <h3>Where we’re headed</h3>
              <p>
                From a college-level founding team into a recognized university, national and eventually international
                technology organization.
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="values-grid">
        {corePrinciples.map(v => (
          <div key={v.no}>
            <span>
              {v.no} / {v.tag}
            </span>
            <h3>{v.title}</h3>
            <p>{v.copy}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function Leadership() {
  const founder = foundingMembers[0]
  return (
    <div className="content-page wrap">
      <PageTitle
        eyebrow="Founder & Leadership"
        title={
          <>
            The minds setting
            <br />
            <span>the first signal.</span>
          </>
        }
        copy="Meet the leadership and founding members steering SALTICOR’s culture, technical standards and vision."
      />
      <div className="leader-feature">
        <div className="leader-portrait">
          <img src={founder.photo} alt={founder.name} />
        </div>
        <div className="leader-info">
          <Eyebrow>FOUNDER &amp; TEAM LEADER</Eyebrow>
          <h2>{founder.name}</h2>
          <p className="leader-location">{founder.id}</p>
          <div className="leader-rule" />
          <p>{founder.tagline}</p>
          {founder.philosophy && <blockquote className="member-philosophy">“{founder.philosophy}”</blockquote>}
          <div style={{ marginTop: 26 }}>
            <ButtonLink to="/leadership/uttakaladeba-garnaik" kind="red">
              Explore Founder Profile <ArrowUpRight size={15} />
            </ButtonLink>
          </div>
        </div>
        <div className="leader-id">LEADERSHIP // 01</div>
      </div>
      <SectionHead
        label="FOUNDING ROSTER"
        title={<>Four founding <span>members</span></>}
        copy="Explore each founding member’s verified biography and areas of technical focus."
      />
      <div className="leadership-list">
        {foundingMembers.map((m, i) => (
          <Link to={`/members/${m.id}`} className="leadership-row" key={m.id}>
            <span className="leadership-no">0{i + 1}</span>
            <span className="leadership-id">{m.id}</span>
            <span className="leadership-name">{m.name}</span>
            <span className="leadership-role">{m.designation}</span>
            <span className="leadership-status">
              <i /> View Profile
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}

function Members() {
  const members = usePublicDirectory()
  const [query, setQuery] = useState('')
  const [skill, setSkill] = useState('')
  const [designation, setDesignation] = useState('')
  const [interestTopic, setInterestTopic] = useState('')

  const designations = useMemo(() => [...new Set(members.map(m => m.designation))], [members])
  const allTopics = useMemo(
    () => [...new Set(members.flatMap(m => m.interests))].sort((a, b) => a.localeCompare(b)),
    [members],
  )

  const filtered = useMemo(
    () =>
      members.filter(m => {
        const hay = `${m.name} ${m.id} ${m.designation} ${m.bio} ${m.interests.join(' ')}`.toLowerCase()
        return (
          hay.includes(query.toLowerCase()) &&
          (!skill || m.interests.some(s => s.toLowerCase().includes(skill.toLowerCase()))) &&
          (!designation || m.designation === designation) &&
          (!interestTopic || m.interests.includes(interestTopic))
        )
      }),
    [members, query, skill, designation, interestTopic],
  )

  return (
    <div className="content-page wrap">
      <PageTitle
        eyebrow={`Dynamic team directory · ${members.length} active profiles`}
        title={
          <>
            People make
            <br />
            <span>the web.</span>
          </>
        }
        copy="Meet the real members building SALTICOR. Only supplied portraits and public details are displayed — private emails and credentials are never exposed."
      />
      <div className="directory-tools">
        <label className="search-field">
          <Search size={17} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search names, IDs or bios"
            aria-label="Search members"
          />
        </label>
        <label className="filter-field">
          <Filter size={15} />
          <input
            value={skill}
            onChange={e => setSkill(e.target.value)}
            placeholder="Filter by skill keyword"
            aria-label="Filter by skill keyword"
          />
        </label>
        <label className="directory-select">
          <select aria-label="Filter by designation" value={designation} onChange={e => setDesignation(e.target.value)}>
            <option value="">All designations</option>
            {designations.map(x => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label className="directory-select">
          <select aria-label="Filter by focus area" value={interestTopic} onChange={e => setInterestTopic(e.target.value)}>
            <option value="">All focus areas</option>
            {allTopics.map(x => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <Link to="/leadership/uttakaladeba-garnaik" className="verify-shortcut">
          <Users size={15} /> Explore Founder Profile
        </Link>
        <Link to="/verify" className="verify-shortcut">
          <ShieldCheck size={15} /> Verify ID
        </Link>
      </div>
      {filtered.length ? (
        <div className="member-directory">
          {filtered.map(member => (
            <MemberCard key={member.id} member={member} isLead={member.id === 'SLC-F001'} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No matching members found."
          copy="Try clearing one of your search filters to view the full SALTICOR directory."
          icon={Users}
        />
      )}
    </div>
  )
}

function MemberProfile() {
  return <Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading portfolio…</div></div>}><MemberPortfolioPage /></Suspense>
}

function Departments() {
  const [published, setPublished] = useState<
    Array<{
      name: string
      lead_name: string | null
      active_members: Array<{ member_id: string; name: string; responsibility: string | null }>
    }>
  >([])
  useEffect(() => {
    if (!supabase) return
    supabase
      .from('public_departments')
      .select('*')
      .then(({ data }) => setPublished((data ?? []) as typeof published))
  }, [])
  return (
    <div className="content-page wrap">
      <PageTitle
        eyebrow="Departments · 09 core tracks"
        title={
          <>
            Find your thread.
            <br />
            <span>Build your depth.</span>
          </>
        }
        copy="SALTICOR’s departments give every member a place to specialize while collaborating freely across disciplines."
      />
      <div className="department-grid">
        {departmentsList.map(dept => {
          const Icon = dept.icon
          const listing = published.find(d => d.name === dept.name)
          return (
            <TiltCard key={dept.no} className={`department-card${dept.accent === 'red' ? ' accent-red' : ''}`}>
              <div className="department-card-top">
                <span>{dept.no} / 09</span>
                <Icon size={21} strokeWidth={1.6} />
              </div>
              <h3>{dept.name}</h3>
              <p>{dept.copy}</p>
              <span className="department-state">
                <i />
                {listing?.lead_name ? `Lead · ${listing.lead_name}` : 'Open for member leads'}
              </span>
              {listing?.active_members.length ? (
                <div className="department-members">
                  {listing.active_members.map(m => (
                    <span key={m.member_id}>
                      {m.name}
                      {m.responsibility ? ` · ${m.responsibility}` : ''}
                    </span>
                  ))}
                </div>
              ) : null}
            </TiltCard>
          )
        })}
      </div>
    </div>
  )
}

function ContentCollection({ kind }: { kind: 'projects' | 'achievements' | 'events' }) {
  const configMap = {
    projects: {
      eyebrow: 'Projects',
      title: (
        <>
          Built from
          <br />
          <span>real ambition.</span>
        </>
      ),
      copy: 'Explore verified projects, experiments and systems published by SALTICOR members.',
      icon: Code2,
      blank: 'No public projects published yet.',
      detail: 'We never display fabricated projects. Published releases will appear here automatically from the admin desk.',
    },
    achievements: {
      eyebrow: 'Achievements',
      title: (
        <>
          Verified wins.
          <br />
          <span>Shared progress.</span>
        </>
      ),
      copy: 'A transparent record of hackathons, awards, certifications and technical milestones.',
      icon: Trophy,
      blank: 'The milestone timeline is ready.',
      detail: 'Verified achievements will appear here as soon as they are earned and published by administrators.',
    },
    events: {
      eyebrow: 'Events & workshops',
      title: (
        <>
          Learn together.
          <br />
          <span>Build together.</span>
        </>
      ),
      copy: 'Workshops, coding sprints, cybersecurity sessions, competitions and community gatherings.',
      icon: Calendar,
      blank: 'No upcoming events scheduled yet.',
      detail: 'Events and workshops will appear here when published through the organization calendar.',
    },
  }
  const c = configMap[kind]
  const [items, setItems] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(Boolean(supabase))
  const [projectTeams, setProjectTeams] = useState<
    Record<string, Array<{ member_id: string; full_name: string; contribution: string | null }>>
  >({})

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    setLoading(true)
    void (async () => {
      const { data } = await supabase.from(kind).select('*').eq('published', true).order('created_at', { ascending: false })
      setItems(data ?? [])
      if (kind === 'projects') {
        const { data: team } = await supabase.from('public_project_members').select('*')
        const grouped: typeof projectTeams = {}
        for (const member of (team ?? []) as Array<{
          project_id: string
          member_id: string
          full_name: string
          contribution: string | null
        }>) {
          grouped[member.project_id] = [...(grouped[member.project_id] ?? []), member]
        }
        setProjectTeams(grouped)
      } else {
        setProjectTeams({})
      }
      setLoading(false)
    })()
  }, [kind])

  return (
    <div className="content-page wrap">
      <PageTitle eyebrow={c.eyebrow} title={c.title} copy={c.copy} />
      {loading ? (
        <div className="loading-state">Loading {kind}…</div>
      ) : items.length ? (
        <div className="collection-grid">
          {items.map((item, i) => {
            const title = String(item.title ?? item.name ?? 'Untitled')
            const id = String(item.id ?? '')
            const technologies = Array.isArray(item.technologies) ? (item.technologies as string[]) : []
            const team = projectTeams[id] ?? []
            return (
              <TiltCard className="collection-card" key={id || i}>
                {(kind === 'projects' || kind === 'achievements') && item.image_url ? (
                  <img
                    className="collection-image"
                    src={String(item.image_url)}
                    alt={`${title} ${kind === 'projects' ? 'project' : 'achievement'}`}
                    loading="lazy"
                  />
                ) : null}
                <span className="collection-index">{String(i + 1).padStart(2, '0')} / SALTICOR</span>
                <h3>{title}</h3>
                <p>{String(item.description ?? '')}</p>
                {kind === 'projects' && technologies.length > 0 && (
                  <div className="skill-tags" style={{ marginBottom: 12 }}>
                    {technologies.map(t => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                )}
                {kind === 'projects' && team.length > 0 && (
                  <p className="collection-meta">Team · {team.map(t => t.full_name).join(', ')}</p>
                )}
                {kind === 'events' && (
                  <p className="collection-meta">
                    {item.starts_at ? new Date(String(item.starts_at)).toLocaleString() : 'Date to be announced'}
                    {item.location ? ` · ${String(item.location)}` : ''}
                  </p>
                )}
                {kind === 'achievements' && (
                  <p className="collection-meta">
                    {item.category ? String(item.category) : 'Achievement'}
                    {item.achievement_date ? ` · ${new Date(String(item.achievement_date)).toLocaleDateString()}` : ''}
                  </p>
                )}
                <div className="collection-footer">
                  <span>{String(item.status ?? (item.category ? String(item.category) : 'Published'))}</span>
                  {kind === 'projects' && (
                    <span className="collection-links">
                      {typeof item.github_url === 'string' && (
                        <a href={item.github_url} target="_blank" rel="noreferrer">
                          GitHub <ExternalLink size={12} />
                        </a>
                      )}
                      {typeof item.demo_url === 'string' && (
                        <a href={item.demo_url} target="_blank" rel="noreferrer">
                          Live <ExternalLink size={12} />
                        </a>
                      )}
                    </span>
                  )}
                  {kind === 'events' && typeof item.event_url === 'string' && (
                    <a href={item.event_url} target="_blank" rel="noreferrer">
                      Details <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </TiltCard>
            )
          })}
        </div>
      ) : (
        <EmptyState title={c.blank} copy={c.detail} icon={c.icon} />
      )}
      <ServiceNotice />
    </div>
  )
}

const EXAM_DOMAINS = [
  { id: 'cybersecurity', label: 'Cybersecurity', desc: 'Security basics, phishing, auth & Linux', subtracks: ['Networking Basics', 'Linux CLI', 'Web Security (OWASP)', 'Ethical Hacking Basics', 'Cryptography & OSINT'] },
  { id: 'ai_ml', label: 'AI & Machine Learning', desc: 'Supervised learning, prompts & Python basics', subtracks: ['Python for AI', 'Machine Learning Basics', 'Data Science & Pandas', 'Prompt Engineering', 'Deep Learning Intro'] },
  { id: 'software_dev', label: 'Software Development', desc: 'Git, HTTP, logic & terminal basics', subtracks: ['C', 'C++', 'Java', 'Python', 'Rust', 'Kotlin', 'HTML & CSS', 'JavaScript / TypeScript', 'React', 'Node.js', 'DSA Basics'] },
  { id: 'data_analytics', label: 'Data Analytics', desc: 'SQL SELECT, data cleaning & charts', subtracks: ['SQL', 'Excel & Spreadsheets', 'Power BI', 'Python (Pandas & NumPy)', 'Statistics Basics'] },
  { id: 'general_tech', label: 'General Technology', desc: 'OS, APIs, hardware & web fundamentals', subtracks: ['Computer Fundamentals', 'Linux Basics', 'Cloud & DevOps Intro', 'Web & Internet Basics', 'UI/UX Basics'] },
]

function detectBestDomain(interests: string[], course: string): string {
  const hay = (interests.join(' ') + ' ' + course).toLowerCase()
  if (/cyber|sec|hack|pentest|linux|network/.test(hay)) return 'cybersecurity'
  if (/ai|ml|machine|deep|llm|nlp|neural/.test(hay)) return 'ai_ml'
  if (/data|sql|analytic|excel|bi|stat/.test(hay)) return 'data_analytics'
  if (/dev|web|app|react|code|software|java|python|full.?stack/.test(hay)) return 'software_dev'
  return 'general_tech'
}

function Join() {
  const [submitted, setSubmitted] = useState(false)
  const [applicantFirstName, setApplicantFirstName] = useState('Learner')
  const [selectedDomain, setSelectedDomain] = useState('cybersecurity')
  const [selectedSubtrack, setSelectedSubtrack] = useState('Networking Basics')
  const [selectedLevel, setSelectedLevel] = useState<'beginner' | 'intermediate' | 'professional'>('beginner')
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function handleJoinPhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    setPhotoError('')
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPhotoError('Only PNG, JPEG, or WebP images are allowed.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 240
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const side = Math.min(img.naturalWidth, img.naturalHeight)
        const sx = (img.naturalWidth - side) / 2
        const sy = (img.naturalHeight - side) / 2
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
        let out = canvas.toDataURL('image/webp', 0.75)
        if (!out.startsWith('data:image/webp') || out.length > 48000) {
          out = canvas.toDataURL('image/jpeg', 0.75)
        }
        if (out.length > 52000) {
          setPhotoError('Compressed photo exceeded 35 KB limit. Please choose a simpler portrait.')
          return
        }
        setPhotoDataUrl(out)
      }
      img.onerror = () => setPhotoError('Could not read the selected image file.')
      if (typeof reader.result === 'string') img.src = reader.result
    }
    reader.readAsDataURL(file)
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    if (!supabase) {
      setError('Applications are not connected yet. Configure Supabase to accept applications securely.')
      return
    }
    if (busy) return
    const form = new FormData(e.currentTarget)
    if (!form.get('consent')) {
      setError('Please agree to the privacy notice before submitting.')
      return
    }
    const normalizeUrl = (raw: string, label: string): { value: string | null; err?: string } => {
      const v = raw.trim()
      if (!v) return { value: null }
      const candidate = /^https?:\/\//i.test(v) ? v : ('https://' + v)
      if (!/^https:\/\//i.test(candidate)) {
        return { value: null, err: label + ' must start with https://' }
      }
      try {
        new URL(candidate)
        return { value: candidate }
      } catch {
        return { value: null, err: 'Please enter a valid ' + label + '.' }
      }
    }

    const fullName = String(form.get('name') || '').trim()
    const email = String(form.get('email') || '').trim().toLowerCase()
    const phone = String(form.get('phone') || '').trim() || null
    const college = String(form.get('college') || '').trim()
    const course = String(form.get('course') || '').trim()
    const year = String(form.get('year') || '').trim()
    const motivation = String(form.get('motivation') || '').trim()
    if (motivation.length < 20) {
      setError('Please write at least 20 characters explaining why you would like to join SALTICOR.')
      return
    }
    const gh = normalizeUrl(String(form.get('github') || ''), 'GitHub URL')
    if (gh.err) { setError(gh.err); return }
    const li = normalizeUrl(String(form.get('linkedin') || ''), 'LinkedIn URL')
    if (li.err) { setError(li.err); return }

    setBusy(true)
    const interests = String(form.get('interests') || '')
      .split(',')
      .map(x => x.trim())
      .filter(Boolean)
    const skills = String(form.get('skills') || '')
      .split(',')
      .map(x => x.trim())
      .filter(Boolean)

    try {
      // ZERO Supabase writes before exam pass: hold validated applicant details strictly in sessionStorage.
      // Server auto-approves and persists ONLY if score_percent >= 70% inside POST /api/public/grade-domain-exam.
      const pendingApplicant = {
        full_name: fullName,
        email,
        contact_number: phone,
        college,
        course,
        current_year: year,
        technical_interests: interests,
        skills,
        github_url: gh.value,
        linkedin_url: li.value,
        motivation,
        photo_data_url: photoDataUrl,
      }
      try {
        window.sessionStorage.setItem('salticor_pending_applicant', JSON.stringify(pendingApplicant))
      } catch {
        // Fallback silently if storage disabled
      }
      const bestDomain = detectBestDomain(interests, course)
      setApplicantFirstName(fullName.split(/\s+/)[0] || 'Learner')
      setSelectedDomain(bestDomain)
      const matched = EXAM_DOMAINS.find(d => d.id === bestDomain)
      if (matched?.subtracks[0]) setSelectedSubtrack(matched.subtracks[0])
      setSubmitted(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare onboarding session.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="content-page wrap join-page">
      <PageTitle
        eyebrow="Join SALTICOR"
        title={
          <>
            Bring your curiosity.
            <br />
            <span>Join the web.</span>
          </>
        }
        copy="Want to join SALTICOR? Pass the exam with 70%+, earn your Certificate ID, and become a Verified Learner. Fullscreen focus mode, no copy-paste, no tab switching, unique questions for every learner."
      />
      {submitted ? (
        <div
          style={{
            background: 'linear-gradient(160deg, #08090c 0%, #0f1117 65%, #08090c 100%)',
            border: '1px solid rgba(255,46,68,0.45)',
            padding: 28,
            display: 'grid',
            gap: 20,
          }}
        >
          <div>
            <Eyebrow>Welcome · Learner Onboarding</Eyebrow>
            <h2 style={{ margin: '6px 0 8px' }}>
              Welcome to SALTICOR — The Cyber Spider, <span style={{ color: '#ff2e44' }}>{applicantFirstName}.</span>
            </h2>
            <p style={{ margin: 0, color: '#b9c9de' }}>
              Your application is saved and pending Founder review. You are starting as a <strong>Learner applicant</strong> (not a core team member). Complete your basic domain assessment below to prepare your profile.
            </p>
          </div>

          <div style={{ padding: 16, background: '#06080c', border: '1px solid rgba(200,214,232,0.16)', display: 'grid', gap: 6, fontSize: 13.5, color: '#d5e0ef' }}>
            <strong style={{ color: '#ff5d73', fontFamily: 'monospace', fontSize: 12 }}>FOCUS-MODE EXAM RULES</strong>
            <div>• Fullscreen focus mode is required when the exam starts.</div>
            <div>• Copy, cut, paste, right-click, and DevTools shortcuts are blocked.</div>
            <div>• Tab switching or exiting fullscreen records a violation; max violations auto-submit.</div>
            <div>• Server-side countdown timer · Score <strong>70%+</strong> to earn a Verified Learner Badge &amp; Certificate.</div>
          </div>

          <div>
            <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#94a8c4', marginBottom: 10 }}>
              SELECT YOUR PREFERRED DOMAIN
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
              {EXAM_DOMAINS.map(d => {
                const activeSel = selectedDomain === d.id
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => { setSelectedDomain(d.id); setSelectedSubtrack(d.subtracks[0] || '') }}
                    style={{
                      textAlign: 'left',
                      padding: 14,
                      cursor: 'pointer',
                      background: activeSel ? 'rgba(255,46,68,0.16)' : '#060a13',
                      border: '1.5px solid ' + (activeSel ? '#ff2e44' : 'rgba(200,214,232,0.18)'),
                      color: '#eef3fa',
                    }}
                  >
                    <strong style={{ display: 'block', fontSize: 14, marginBottom: 4 }}>{d.label}</strong>
                    <span style={{ fontSize: 12, color: '#9db1cc' }}>{d.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#94a8c4', marginBottom: 10 }}>
              SELECT SUB-TRACK / LANGUAGE / COURSE
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(EXAM_DOMAINS.find(x => x.id === selectedDomain)?.subtracks ?? []).map(st => {
                const isSt = selectedSubtrack === st
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedSubtrack(st)}
                    style={{
                      padding: '8px 14px',
                      cursor: 'pointer',
                      fontSize: 13,
                      fontWeight: isSt ? 700 : 500,
                      background: isSt ? 'rgba(255,46,68,0.18)' : '#060a13',
                      border: '1px solid ' + (isSt ? '#ff2e44' : 'rgba(200,214,232,0.22)'),
                      color: isSt ? '#ffffff' : '#c8d6e8',
                    }}
                  >
                    {st}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#94a8c4', marginBottom: 10 }}>
              SELECT YOUR LEVEL
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {(['beginner', 'intermediate', 'professional'] as const).map(lvl => {
                const isLvl = selectedLevel === lvl
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelectedLevel(lvl)}
                    style={{
                      padding: 12,
                      cursor: 'pointer',
                      textTransform: 'capitalize',
                      fontWeight: 700,
                      background: isLvl ? 'rgba(255,46,68,0.18)' : '#060a13',
                      border: '1.5px solid ' + (isLvl ? '#ff2e44' : 'rgba(200,214,232,0.18)'),
                      color: isLvl ? '#ffffff' : '#c8d6e8',
                    }}
                  >
                    {lvl}
                  </button>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <Link
              to={`/learner-exam?domain=${encodeURIComponent(selectedDomain)}&subtrack=${encodeURIComponent(selectedSubtrack)}&level=${encodeURIComponent(selectedLevel)}&name=${encodeURIComponent(applicantFirstName)}&autostart=1`}
              className="button button-red"
            >
              START TEST <ArrowRight size={15} />
            </Link>
            <Link to="/" className="text-button">Return Home</Link>
          </div>
        </div>
      ) : (
        <form className="join-form" onSubmit={submit}>
          <div className="form-section-title">
            <span>01</span>
            <h2>About you</h2>
          </div>
          <div className="form-grid">
            <Field label="Full name" name="name" required placeholder="Your name" />
            <Field label="Professional email" name="email" type="email" required placeholder="you@example.com" />
            <Field label="Contact number" name="phone" type="tel" placeholder="Optional until review" />
            <Field label="College / institution" name="college" required placeholder="Your institution" />
            <Field label="Course or department" name="course" required placeholder="e.g. Computer Science" />
            <label className="form-field">
              <span>Current year</span>
              <select name="year" required defaultValue="">
                <option value="" disabled>
                  Select your year
                </option>
                <option>1st year</option>
                <option>2nd year</option>
                <option>3rd year</option>
                <option>4th year</option>
                <option>Graduate / other</option>
              </select>
            </label>
          </div>
          <div className="form-section-title">
            <span>02</span>
            <h2>Your interests</h2>
          </div>
          <div className="form-grid">
            <Field label="Technical interests" name="interests" placeholder="Web, AI, Cybersecurity…" hint="Separate with commas" />
            <Field label="Skills you’re learning" name="skills" placeholder="Python, React, Figma…" hint="Separate with commas" />
            <Field label="GitHub URL" name="github" type="url" placeholder="https://github.com/…" />
            <Field label="LinkedIn URL" name="linkedin" type="url" placeholder="https://linkedin.com/in/…" />
          </div>
          <label className="form-field motivation-field">
            <span>Why would you like to join SALTICOR?</span>
            <textarea name="motivation" rows={5} required minLength={20} placeholder="What would you like to learn, build or share?" />
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginBottom: 16, padding: 14, border: '1px solid var(--line)', background: '#060a13' }}>
            {photoDataUrl ? (
              <img src={photoDataUrl} alt="Learner portrait preview" style={{ width: 64, height: 64, objectFit: 'cover', border: '1.5px solid #ff2e44' }} />
            ) : (
              <div style={{ width: 64, height: 64, border: '1px dashed rgba(200,214,232,0.3)', display: 'grid', placeItems: 'center', fontSize: 10, color: '#8fa6c4', fontFamily: 'monospace' }}>PHOTO</div>
            )}
            <div style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <label className="button button-small button-outline" style={{ cursor: 'pointer' }}>
                  Upload Photo
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={handleJoinPhotoChange} />
                </label>
                {photoDataUrl && (
                  <button type="button" className="text-button" onClick={() => setPhotoDataUrl(null)}>Remove</button>
                )}
              </div>
              <small style={{ color: '#94a8c4' }}>Optional · Auto-compressed to 240×240 (≤35 KB). Saved only if you pass with 70%+.</small>
              {photoError && <small style={{ color: '#ff5d73' }}>{photoError}</small>}
            </div>
          </div>
          <label className="consent-check">
            <input type="checkbox" name="consent" required />
            <span>
              I agree that SALTICOR may use the information above to review my application and contact me about
              membership. My application remains pending until an authorized administrator approves it.
            </span>
          </label>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button disabled={busy} className="button button-red submit-button">
            {busy ? 'Submitting…' : 'Submit Application'} <ArrowRight size={15} />
          </button>
          <p className="form-footnote">
            <LockKeyhole size={14} /> Your contact details are visible only to authorized administrators.
          </p>
        </form>
      )}
    </div>
  )
}

function Field({
  label,
  name,
  type = 'text',
  required = false,
  placeholder,
  hint,
  defaultValue,
}: {
  label: string
  name: string
  type?: string
  required?: boolean
  placeholder?: string
  hint?: string
  defaultValue?: string
}) {
  return (
    <label className="form-field">
      <span>
        {label}
        {required && <i> *</i>}
      </span>
      <input name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue} />
      {hint && <small>{hint}</small>}
    </label>
  )
}

function Contact() {
  return (
    <div className="content-page wrap">
      <PageTitle
        eyebrow="Contact"
        title={
          <>
            Start a<br />
            <span>signal.</span>
          </>
        }
        copy="Interested in collaborating, learning more or joining SALTICOR? Reach our founding team through the official application channel."
      />
      <div className="contact-layout">
        <div className="contact-message">
          <span className="contact-mark">
            <Network size={22} />
          </span>
          <h2>
            Good work
            <br />
            starts with a<br />
            <span>connection.</span>
          </h2>
          <p>
            While official public contact addresses are being finalized, the membership application form is the fastest
            way to reach SALTICOR leadership.
          </p>
          <ButtonLink to="/join" kind="red" target="_blank" rel="noopener noreferrer">
            Apply to Join <ArrowRight size={15} />
          </ButtonLink>
        </div>
        <div className="contact-details">
          <div className="contact-line">
            <span>01 / EMAIL</span>
            <b>
              Official Email <small><a href="mailto:salticor.official@gmail.com" style={{ color: 'inherit', textDecoration: 'none' }}>salticor.official@gmail.com</a></small>
            </b>
            <span className="contact-pending">OFFICIAL</span>
          </div>
          <div className="contact-line">
            <span>02 / LOCATION</span>
            <b>
              Bhubaneswar <small>Odisha, India</small>
            </b>
            <span className="contact-pending">HEADQUARTERS</span>
          </div>
          <div className="contact-line">
            <span>03 / SOCIAL</span>
            <b>
              Organization channels <small><a href="https://www.instagram.com/salticor.official/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Instagram size={13} /> @salticor.official</a> · LinkedIn (Coming Soon) · GitHub (Coming Soon)</small>
            </b>
            <span className="contact-pending">OFFICIAL</span>
          </div>
          <div className="contact-privacy">
            <LockKeyhole size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <p style={{ margin: 0 }}>
              Private member emails and phone numbers are never published. Official organization channels will be listed
              here once verified.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}


function DashboardGate({ admin = false }: { admin?: boolean }) {
  const { user, role, loading } = useAuth()
  if (loading || (user && role === null)) {
    return (
      <div className="content-page wrap">
        <div className="loading-state">Checking your access…</div>
      </div>
    )
  }
  if (!user) {
    return (
      <div className="content-page wrap">
        <PageTitle
          eyebrow="Secure area"
          title={
            <>
              Sign in to
              <br />
              <span>continue.</span>
            </>
          }
          copy="This SALTICOR portal is reserved for approved members and administrators."
        />
        <ButtonLink to="/login" kind="red">
          Member Sign In <ArrowRight size={15} />
        </ButtonLink>
      </div>
    )
  }
  if (admin && role !== 'admin') {
    return (
      <div className="content-page wrap">
        <PageTitle
          eyebrow="Administrator access"
          title={
            <>
              Access
              <br />
              <span>restricted.</span>
            </>
          }
          copy="Your account does not hold the administrator role required for this console."
        />
        <ButtonLink to="/dashboard" kind="blue">
          Go to Member Dashboard <ArrowRight size={15} />
        </ButtonLink>
      </div>
    )
  }
  return <Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading workspace…</div></div>}>{admin ? <AdminConsole /> : <MemberPortal />}</Suspense>
}

function NotFound() {
  return (
    <div className="content-page wrap">
      <PageTitle
        eyebrow="404 · Wrong thread"
        title={
          <>
            Signal not found
            <br />
            <span>in the web.</span>
          </>
        }
        copy="That route may have moved or does not exist."
      />
      <ButtonLink to="/" kind="red">
        Return Home <ArrowRight size={15} />
      </ButtonLink>
    </div>
  )
}

export default function App() {
  return (
    <PageFrame>
      <RouteSeo />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/leadership" element={<Leadership />} />
        <Route path="/leadership/uttakaladeba-garnaik" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Founder profile…</div></div>}><FounderProfilePage /></Suspense>} />
        <Route path="/team/ashirbada-barik" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading portfolio…</div></div>}><MemberPortfolioPage memberId="SLC-F003" /></Suspense>} />
        <Route path="/team/pratyush-swain" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading portfolio…</div></div>}><MemberPortfolioPage memberId="SLC-F004" /></Suspense>} />
        <Route path="/team/tejasmita" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading portfolio…</div></div>}><MemberPortfolioPage memberId="SLC-F002" /></Suspense>} />
        <Route path="/members" element={<Members />} />
        <Route path="/members/:id" element={<MemberProfile />} />
        <Route path="/portfolio/:id" element={<MemberProfile />} />
        <Route path="/departments" element={<Departments />} />
        <Route path="/projects" element={<ContentCollection kind="projects" />} />
        <Route path="/achievements" element={<ContentCollection kind="achievements" />} />
        <Route path="/events" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><EventsPage mode="home" /></Suspense>} />
        <Route path="/events/admin" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><EventsPage mode="admin" /></Suspense>} />
        <Route path="/events/certificates/:certCode" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><EventsPage mode="certificate" /></Suspense>} />
        <Route path="/events/:eventSlug" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><EventsPage mode="detail" /></Suspense>} />
        <Route path="/events/:eventSlug/register" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><EventsPage mode="register" /></Suspense>} />
        <Route path="/events/:eventSlug/leaderboard" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><EventsPage mode="leaderboard" /></Suspense>} />
        <Route path="/events/:eventSlug/projects" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><EventsPage mode="projects" /></Suspense>} />
        <Route path="/labs" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading Labs…</div></div>}><LabsPage mode="home" /></Suspense>} />
        <Route path="/labs/services" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><LabsPage mode="services" /></Suspense>} />
        <Route path="/labs/services/:serviceSlug" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><LabsPage mode="service-detail" /></Suspense>} />
        <Route path="/labs/projects" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><LabsPage mode="projects" /></Suspense>} />
        <Route path="/labs/projects/:projectSlug" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><LabsPage mode="project-detail" /></Suspense>} />
        <Route path="/labs/contact" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><LabsPage mode="contact" /></Suspense>} />
        <Route path="/labs/quote-request" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><LabsPage mode="quote" /></Suspense>} />
        <Route path="/labs/workspace" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><LabsPage mode="workspace" /></Suspense>} />
        <Route path="/client/login" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><ClientPortalPage mode="login" /></Suspense>} />
        <Route path="/client/dashboard" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><ClientPortalPage mode="dashboard" /></Suspense>} />
        <Route path="/client/projects" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><ClientPortalPage mode="projects" /></Suspense>} />
        <Route path="/client/projects/:projectId" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><ClientPortalPage mode="project-detail" /></Suspense>} />
        <Route path="/client/quotations" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><ClientPortalPage mode="quotations" /></Suspense>} />
        <Route path="/client/support" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><ClientPortalPage mode="support" /></Suspense>} />
        <Route path="/community" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading Community…</div></div>}><CommunityPage mode="home" /></Suspense>} />
        <Route path="/community/feed" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="feed" /></Suspense>} />
        <Route path="/community/explore" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="explore" /></Suspense>} />
        <Route path="/community/groups" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="groups" /></Suspense>} />
        <Route path="/community/groups/:groupSlug" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="group-detail" /></Suspense>} />
        <Route path="/community/projects" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="projects" /></Suspense>} />
        <Route path="/community/members" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="members" /></Suspense>} />
        <Route path="/community/members/:memberId" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="member-detail" /></Suspense>} />
        <Route path="/community/notifications" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="notifications" /></Suspense>} />
        <Route path="/community/settings" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><CommunityPage mode="settings" /></Suspense>} />
        <Route path="/ambassadors" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><AmbassadorsPage mode="home" /></Suspense>} />
        <Route path="/ambassadors/apply" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><AmbassadorsPage mode="apply" /></Suspense>} />
        <Route path="/ambassadors/dashboard" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><AmbassadorsPage mode="dashboard" /></Suspense>} />
        <Route path="/ambassadors/resources" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><AmbassadorsPage mode="resources" /></Suspense>} />
        <Route path="/innovation" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><InnovationPage mode="home" /></Suspense>} />
        <Route path="/innovation/problems" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><InnovationPage mode="problems" /></Suspense>} />
        <Route path="/innovation/problems/:problemSlug" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><InnovationPage mode="problem-detail" /></Suspense>} />
        <Route path="/innovation/ideas" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><InnovationPage mode="ideas" /></Suspense>} />
        <Route path="/innovation/submit-idea" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><InnovationPage mode="submit-idea" /></Suspense>} />
        <Route path="/innovation/projects" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><InnovationPage mode="projects" /></Suspense>} />
        <Route path="/innovation/incubator" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><InnovationPage mode="incubator" /></Suspense>} />
        <Route path="/join" element={<Join />} />
        <Route path="/invite" element={<InviteAcceptPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/verify/:token" element={<VerifyPage />} />
        <Route path="/verify-learner/:learnerId" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading verification…</div></div>}><VerifyLearnerPage /></Suspense>} />
        <Route path="/learner-exam" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading assessment…</div></div>}><LearnerExamPage /></Suspense>} />
        <Route path="/leaderboard" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading leaderboard…</div></div>}><LeaderboardPage /></Suspense>} />
        <Route path="/verify-batch" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading bulk verification…</div></div>}><VerifyBatchPage /></Suspense>} />
        <Route path="/terminal" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading virtual terminal…</div></div>}><TerminalPage /></Suspense>} />
        <Route path="/pricing" element={<div className="content-page wrap" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', textAlign: 'center', gap: 16 }}><div><div className="eyebrow" style={{ justifyContent: 'center' }}>LAUNCH MONTH</div><h1 style={{ margin: '8px 0' }}>All SALTICOR tools are <span style={{ color: '#10b981' }}>100% free</span> during Launch Month</h1><p style={{ color: '#a1a1aa', maxWidth: 520, margin: '0 auto 20px' }}>Unlock Cheat-Sheet Packs, AI Mock Interviewer, Resume &amp; GitHub Reviewer, and your verified transcript free with your SLC-LRN-XXXX Learner ID.</p><Link to="/pro" className="button button-red">Open Career Hub <ArrowRight size={15} /></Link></div></div>} />
        <Route path="/pro" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Career Hub…</div></div>}><ProHubPage /></Suspense>} />
        <Route path="/placement" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Placement Hub…</div></div>}><PlacementPage /></Suspense>} />
        <Route path="/squad-quiz" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Squad Quiz…</div></div>}><SquadQuizPage /></Suspense>} />
        <Route path="/duel" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Speed Duel…</div></div>}><DuelPage /></Suspense>} />
        <Route path="/scam-check" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Scam Check…</div></div>}><ScamCheckPage /></Suspense>} />
        <Route path="/u/:learnerId" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Profile…</div></div>}><PublicProfilePage /></Suspense>} />
        <Route path="/dashboard" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Dashboard…</div></div>}><DashboardPage /></Suspense>} />
        <Route path="/roadmaps" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Roadmaps…</div></div>}><RoadmapsPage /></Suspense>} />
        <Route path="/handbooks" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Handbooks…</div></div>}><HandbooksPage /></Suspense>} />
        <Route path="/settings" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Settings…</div></div>}><SettingsPage /></Suspense>} />
        <Route path="/learn" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Learning Hub…</div></div>}><LearnPage /></Suspense>} />
        <Route path="/missions" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Skill Missions…</div></div>}><MissionsPage /></Suspense>} />
        <Route path="/error-doctor" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Error Doctor…</div></div>}><ErrorDoctorPage /></Suspense>} />
        <Route path="/mistake-notebook" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Mistake Notebook…</div></div>}><MistakeNotebookPage /></Suspense>} />
        <Route path="/practice" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading practice arena…</div></div>}><PracticePage /></Suspense>} />
        <Route path="/ctf" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading CTF arena…</div></div>}><CtfPage /></Suspense>} />
        <Route path="/exam/:examId" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading assessment…</div></div>}><LearnerExamPage /></Suspense>} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/forgot-password" element={<LoginPage initialMode="forgot" />} />
        <Route path="/admin" element={<DashboardGate admin />} />
        <Route path="/admin/dashboard" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="overview" /></Suspense>} />
        <Route path="/admin/organization" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="organization" /></Suspense>} />
        <Route path="/admin/operations" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="organization" /></Suspense>} />
        <Route path="/admin/finance" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="finance" /></Suspense>} />
        <Route path="/admin/revenue" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="finance" /></Suspense>} />
        <Route path="/admin/subscriptions" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="subscriptions" /></Suspense>} />
        <Route path="/admin/team" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="team" /></Suspense>} />
        <Route path="/admin/reports" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="ai_legal" /></Suspense>} />
        <Route path="/admin/settings" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="ai_legal" /></Suspense>} />
        <Route path="/admin/launch-readiness" element={<Suspense fallback={<div className="content-page wrap"><div className="eyebrow">Loading…</div></div>}><FounderCommandCenterPage initialTab="launch" /></Suspense>} />
        <Route path="/founder" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Founder profile…</div></div>}><FounderProfilePage /></Suspense>} />
        <Route path="/founder/projects" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Founder profile…</div></div>}><FounderProfilePage /></Suspense>} />
        <Route path="/founder/experience" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Founder profile…</div></div>}><FounderProfilePage /></Suspense>} />
        <Route path="/founder/contact" element={<Suspense fallback={<div className="content-page wrap"><div className="loading-state">Loading Founder profile…</div></div>}><FounderProfilePage /></Suspense>} />
        <Route path="/portal" element={<DashboardGate />} />
        <Route path="/dashboard" element={<DashboardGate />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </PageFrame>
  )
}

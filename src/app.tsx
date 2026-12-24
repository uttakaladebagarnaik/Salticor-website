import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  Check,
  ChevronDown,
  Code2,
  Cpu,
  ExternalLink,
  Eye,
  Filter,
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
import { useAuth } from './auth'
import { configured, supabase } from './supabase'
import { foundingMembers, type PublicMember } from './data/members'
import { corePrinciples, departmentsList, heroDomainHighlights, milestoneTracks } from './data/site'
import { BootLoader, CyberReveal, ScrollProgressBar, TiltCard, WebParticlesCanvas } from './components/CyberFX'
import { VerifyPage } from './pages/VerifyPage'
import { InviteAcceptPage } from './pages/InviteAcceptPage'
import { MemberPortal } from './pages/MemberPortal'
import { AdminConsole } from './pages/AdminConsole'

const navItems = [
  ['Home', '/'],
  ['About', '/about'],
  ['Team', '/members'],
  ['Departments', '/departments'],
  ['Projects', '/projects'],
  ['Achievements', '/achievements'],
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
    <header className={`site-header${scrolled ? ' scrolled' : ''}`}>
      <div className="header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.slice(0, 6).map(([label, to]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {label}
            </NavLink>
          ))}
          <div className="nav-more">
            <button type="button" className="nav-link nav-more-button">
              More <ChevronDown size={13} />
            </button>
            <div className="nav-popover">
              <Link to="/leadership">Leadership</Link>
              <Link to="/events">Events & Workshops</Link>
              <Link to="/verify">Verify Member ID</Link>
              <Link to="/contact">Contact</Link>
            </div>
          </div>
        </nav>
        <div className="header-actions">
          <Link className="header-login" to={user ? (role === 'admin' ? '/admin' : '/portal') : '/login'}>
            {user ? (role === 'admin' ? 'Admin' : 'Portal') : 'Login'} <ArrowUpRight size={13} />
          </Link>
          <Link className="button button-small button-red" to="/join">
            Join Salticor <ArrowRight size={14} />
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
            <Link to={user ? (role === 'admin' ? '/admin' : '/dashboard') : '/login'}>
              {user ? 'Open Dashboard' : 'Member Login'}
              <LockKeyhole size={14} />
            </Link>
            <Link to="/join">
              Join SALTICOR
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
            <Link to="/achievements">Achievements</Link>
            <Link to="/events">Events & Workshops</Link>
            <Link to="/join">Join SALTICOR</Link>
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
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname])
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
}: {
  to: string
  children: ReactNode
  kind?: 'outline' | 'red' | 'blue'
}) {
  return (
    <Link className={`button button-${kind}`} to={to}>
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
      <Link to={`/members/${member.id}`} className="member-card-link" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div className="member-portrait-wrap">
          <img src={member.photo} alt={member.name} loading="lazy" />
          <span className="member-portrait-badge">{member.id}</span>
          {isLead && <span className="member-portrait-lead">FOUNDER</span>}
        </div>
        <div className="member-card-body">
          <h3>{member.name}</h3>
          <p className="member-card-role">{member.designation}</p>
          <p className="member-card-tagline">{member.tagline}</p>
          <div className="member-card-foot">
            <span>VIEW PROFILE</span>
            <ArrowUpRight size={14} />
          </div>
        </div>
      </Link>
    </TiltCard>
  )
}

function usePublicDirectory() {
  const [extraMembers, setExtraMembers] = useState<PublicMember[]>([])
  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase
      .from('public_member_directory')
      .select('member_id,full_name,designation,bio,skills,institution,avatar_url')
      .then(({ data }) => {
        if (!active || !data) return
        const known = new Set(foundingMembers.map(m => m.id))
        const mapped: PublicMember[] = (data as Array<Record<string, unknown>>)
          .filter(row => typeof row.member_id === 'string' && !known.has(row.member_id))
          .map(row => ({
            id: String(row.member_id),
            name: String(row.full_name ?? 'SALTICOR Member'),
            designation: String(row.designation ?? 'Member'),
            photo: typeof row.avatar_url === 'string' && row.avatar_url ? row.avatar_url : '/assets/visuals/emblem-hex.jpg',
            tagline: 'Connected to the SALTICOR web.',
            bio: String(row.bio ?? 'Verified active member of SALTICOR — The Cyber Spider.'),
            interests: Array.isArray(row.skills) ? (row.skills as string[]) : [],
            vision: 'Contributing to learning, collaboration and real-world engineering with SALTICOR.',
            institution: typeof row.institution === 'string' ? row.institution : undefined,
          }))
        setExtraMembers(mapped)
      })
    return () => {
      active = false
    }
  }, [])
  return useMemo(() => [...foundingMembers, ...extraMembers], [extraMembers])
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
              label="TEAM"
              title={<>Our <span>Team</span></>}
              copy="The founding minds building SALTICOR. Every profile uses real supplied biographies and portraits — ready to scale seamlessly as new members join."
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
                  <ButtonLink to="/join" kind="outline">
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
              <ButtonLink to="/join" kind="red">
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
            <ButtonLink to={`/members/${founder.id}`} kind="red">
              View Full Profile <ArrowUpRight size={15} />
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
  const { id = '' } = useParams()
  const members = usePublicDirectory()
  const member = members.find(m => m.id === id)
  if (!member) {
    return (
      <div className="content-page wrap">
        <PageTitle
          eyebrow="Member profile"
          title={
            <>
              Profile not
              <br />
              <span>public yet.</span>
            </>
          }
          copy="We couldn’t find an approved public profile for this member ID."
        />
        <div className="profile-not-found">
          <ShieldCheck size={22} color="#e5ad52" />
          <div style={{ flex: 1 }}>
            <b>No public profile found</b>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#8d99ad' }}>
              Membership details are only displayed after administrator approval.
            </p>
          </div>
          <ButtonLink to="/members" kind="red">
            Back to Team <ArrowRight size={15} />
          </ButtonLink>
        </div>
      </div>
    )
  }
  return (
    <div className="content-page wrap">
      <div className="member-profile-hero">
        <img src={member.photo} alt={member.name} />
        <div>
          <Eyebrow>{member.id} · SALTICOR MEMBER</Eyebrow>
          <h1>{member.name}</h1>
          <h2>{member.designation}</h2>
          <p>{member.tagline}</p>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <ButtonLink to="/members" kind="blue">
              Back to Directory <ArrowRight size={15} />
            </ButtonLink>
            <ButtonLink to="/verify" kind="outline">
              Verify Credential <ShieldCheck size={15} />
            </ButtonLink>
          </div>
        </div>
      </div>
      <div className="profile-detail-grid">
        <div className="profile-panel">
          <span className="panel-label">BIOGRAPHY</span>
          <p>{member.bio}</p>
          <span className="panel-label">AREAS OF INTEREST</span>
          <div className="skill-tags">
            {member.interests.map(s => (
              <span key={s}>{s}</span>
            ))}
          </div>
          {member.philosophy && <blockquote className="member-philosophy">“{member.philosophy}”</blockquote>}
        </div>
        <div className="profile-panel profile-facts">
          <span className="panel-label">PROFILE RECORD</span>
          <p>
            <span>Member ID</span>
            <b>{member.id}</b>
          </p>
          <p>
            <span>Designation</span>
            <b>{member.designation}</b>
          </p>
          {member.institution && (
            <p>
              <span>Institution</span>
              <b>{member.institution}</b>
            </p>
          )}
          {member.year && (
            <p>
              <span>Study</span>
              <b>{member.year}</b>
            </p>
          )}
          <span className="panel-label" style={{ marginTop: 22 }}>
            VISION
          </span>
          <p style={{ border: 0, padding: 0 }}>{member.vision}</p>
        </div>
      </div>
    </div>
  )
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

function Join() {
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    if (!supabase) {
      setError('Applications are not connected yet. Configure Supabase to accept applications securely.')
      return
    }
    const form = new FormData(e.currentTarget)
    if (!form.get('consent')) {
      setError('Please agree to the privacy notice before submitting.')
      return
    }
    setBusy(true)
    const interests = String(form.get('interests') || '')
      .split(',')
      .map(x => x.trim())
      .filter(Boolean)
    const skills = String(form.get('skills') || '')
      .split(',')
      .map(x => x.trim())
      .filter(Boolean)
    const { error: submitError } = await supabase.from('membership_applications').insert({
      full_name: form.get('name'),
      email: form.get('email'),
      contact_number: form.get('phone'),
      college: form.get('college'),
      course: form.get('course'),
      current_year: form.get('year'),
      technical_interests: interests,
      skills,
      github_url: form.get('github') || null,
      linkedin_url: form.get('linkedin') || null,
      motivation: form.get('motivation'),
      privacy_consent: true,
    })
    setBusy(false)
    if (submitError) setError(submitError.message)
    else setSubmitted(true)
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
        copy="Tell us what you’re exploring and what you want to build. Every application is reviewed by authorized SALTICOR leadership."
      />
      {submitted ? (
        <div className="success-panel">
          <span>
            <Check size={22} />
          </span>
          <div>
            <Eyebrow>Application received</Eyebrow>
            <h2>Thanks for reaching out.</h2>
            <p>Your application is pending review. You’ll hear from the SALTICOR team using the email you provided.</p>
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
          <ButtonLink to="/join" kind="red">
            Apply to Join <ArrowRight size={15} />
          </ButtonLink>
        </div>
        <div className="contact-details">
          <div className="contact-line">
            <span>01 / EMAIL</span>
            <b>
              Official email <small>To be announced</small>
            </b>
            <span className="contact-pending">PENDING</span>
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
              Organization channels <small>LinkedIn · GitHub · Instagram</small>
            </b>
            <span className="contact-pending">COMING SOON</span>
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

function Login() {
  const { user, role } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) {
      setError('Authentication is not configured yet. Add your Supabase project URL and public anon key.')
      return
    }
    setBusy(true)
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (authError) setError(authError.message)
    else navigate('/dashboard')
  }

  if (user) {
    return (
      <div className="content-page wrap">
        <PageTitle
          eyebrow="Member access"
          title={
            <>
              You’re signed
              <br />
              <span>in already.</span>
            </>
          }
          copy="Open your dashboard or continue managing SALTICOR."
        />
        <ButtonLink to={role === 'admin' ? '/admin' : '/dashboard'} kind="red">
          Open {role === 'admin' ? 'Admin Console' : 'Dashboard'} <ArrowRight size={15} />
        </ButtonLink>
      </div>
    )
  }

  return (
    <div className="content-page wrap login-page">
      <div className="login-card">
        <div className="login-icon">
          <LockKeyhole size={20} />
        </div>
        <Eyebrow slash={false}>Authorized access</Eyebrow>
        <h1>
          Welcome
          <br />
          <span>back.</span>
        </h1>
        <p>Sign in with the credentials issued by a SALTICOR administrator.</p>
        <form onSubmit={submit}>
          <label className="form-field">
            <span>Email</span>
            <input
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="email"
              required
              autoComplete="username"
              placeholder="you@example.com"
            />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input
              value={password}
              onChange={e => setPassword(e.target.value)}
              type="password"
              required
              autoComplete="current-password"
              placeholder="Your password"
            />
          </label>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button className="button button-red submit-button" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign In Securely'} <ArrowRight size={15} />
          </button>
        </form>
        <div className="login-help">
          No public signup. Member and administrator accounts are provisioned exclusively by authorized leadership.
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
  return admin ? <AdminConsole /> : <MemberPortal />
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
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/leadership" element={<Leadership />} />
        <Route path="/members" element={<Members />} />
        <Route path="/members/:id" element={<MemberProfile />} />
        <Route path="/departments" element={<Departments />} />
        <Route path="/projects" element={<ContentCollection kind="projects" />} />
        <Route path="/achievements" element={<ContentCollection kind="achievements" />} />
        <Route path="/events" element={<ContentCollection kind="events" />} />
        <Route path="/join" element={<Join />} />
        <Route path="/invite" element={<InviteAcceptPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/verify/:token" element={<VerifyPage />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<DashboardGate admin />} />
        <Route path="/portal" element={<DashboardGate />} />
        <Route path="/dashboard" element={<DashboardGate />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </PageFrame>
  )
}

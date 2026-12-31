import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Briefcase,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Swords,
  Target,
  Trophy,
  User,
  X,
} from 'lucide-react'
import '../styles/salticorDesignSystem.css'
import { clearVerifiedLearner, readVerifiedLearner } from './LearnerAccessGate'

export function LearnerWorkspaceShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const session = readVerifiedLearner()
  const profileUrl = session?.learnerId ? `/u/${session.learnerId}` : '/leaderboard'

  const primaryLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/learn', label: 'Learn', icon: BookOpen },
    { to: '/roadmaps', label: 'Roadmaps', icon: Compass },
    { to: '/missions', label: 'Missions', icon: Target },
    { to: '/error-doctor', label: 'Error Doctor', icon: Swords },
    { to: '/mistake-notebook', label: 'Mistake Notebook', icon: Trophy },
  ]

  const secondaryLinks = [
    { to: '/pro', label: 'Career Hub', icon: Briefcase, career: true },
    { to: '/practice', label: 'Practice Arena', icon: Target },
    { to: '/ctf', label: 'CTF Arena', icon: Swords },
    { to: '/terminal', label: 'Studio IDE', icon: Compass },
    { to: '/duel', label: '1v1 Duels', icon: Trophy },
    { to: '/scam-check', label: 'Scam Check', icon: BookOpen },
    { to: profileUrl, label: 'My Profile', icon: User },
    { to: '/settings', label: 'Settings', icon: Settings },
  ]

  const handleQuickLogout = () => {
    clearVerifiedLearner()
    setDrawerOpen(false)
    navigate('/')
  }

  return (
    <div className="sd-shell">
      {/* Desktop Slim Sidebar */}
      <aside className="sd-sidebar" aria-label="Learner Workspace Navigation">
        <Link to="/" className="sd-brand">
          <span className="sd-brand-mark">S</span>
          <span>SALTICOR</span>
        </Link>

        <div className="sd-nav-group">
          <div className="sd-nav-label">Learn</div>
          {primaryLinks.map(item => {
            const Icon = item.icon
            const current = pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`sd-nav-link${current ? ' is-current' : ''}`}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </div>

        <div className="sd-nav-group">
          <div className="sd-nav-label">Grow</div>
          {secondaryLinks.map(item => {
            const Icon = item.icon
            const current = pathname === item.to
            return (
              <Link
                key={item.label}
                to={item.to}
                className={`sd-nav-link${current ? ' is-current' : ''}${item.career ? ' is-career' : ''}`}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </div>

        <div className="sd-sidebar-foot">
          {session?.learnerId ? (
            <div style={{ fontSize: 11.5, color: '#94a3b8', padding: '0 6px' }} className="sd-num">
              {session.learnerId}
            </div>
          ) : (
            <Link to="/join" className="sd-btn sd-btn-primary sd-btn-sm">
              Join SALTICOR
            </Link>
          )}
          <button type="button" onClick={handleQuickLogout} className="sd-btn sd-btn-secondary sd-btn-sm">
            <LogOut size={13} /> Quick Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="sd-main">{children}</main>

      {/* Mobile Fixed Bottom Nav */}
      <nav className="sd-mobile-bar" aria-label="Mobile workspace navigation">
        <Link to="/dashboard" className={`sd-mobile-tab${pathname === '/dashboard' ? ' is-current' : ''}`}>
          <LayoutDashboard size={18} />
          <span>Home</span>
        </Link>
        <Link to="/roadmaps" className={`sd-mobile-tab${pathname === '/roadmaps' ? ' is-current' : ''}`}>
          <Compass size={18} />
          <span>Paths</span>
        </Link>
        <Link to="/missions" className={`sd-mobile-tab${pathname === '/missions' ? ' is-current' : ''}`}>
          <Target size={18} />
          <span>Missions</span>
        </Link>
        <Link to="/pro" className={`sd-mobile-tab${pathname === '/pro' ? ' is-current' : ''}`}>
          <Briefcase size={18} />
          <span>Career</span>
        </Link>
        <button type="button" className="sd-mobile-tab" onClick={() => setDrawerOpen(true)}>
          <Menu size={18} />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDrawerOpen(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(2,6,14,0.78)', display: 'flex', justifyContent: 'flex-end' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ width: 'min(290px, 84vw)', height: '100%', background: '#0a101d', borderLeft: '1px solid #253247', padding: 18, display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 14, letterSpacing: '0.06em' }}>SALTICOR</strong>
              <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setDrawerOpen(false)}>
                <X size={14} /> Close
              </button>
            </div>
            {[...primaryLinks, ...secondaryLinks].map(item => {
              const Icon = item.icon
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setDrawerOpen(false)}
                  className={`sd-nav-link${pathname === item.to ? ' is-current' : ''}`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </Link>
              )
            })}
            <button type="button" onClick={handleQuickLogout} className="sd-btn sd-btn-secondary" style={{ marginTop: 'auto' }}>
              <LogOut size={14} /> Quick Logout
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

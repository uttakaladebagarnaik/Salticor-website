import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, Flag, LogOut, Terminal } from 'lucide-react'
import { SpiderMark } from '../brand'
import {
  clearVerifiedLearner,
  LearnerAccessGate,
  readVerifiedLearner,
  type VerifiedLearnerSession,
} from './LearnerAccessGate'
import type { SyncStatus } from '../lib/xpSync'
import '../styles/practiceSuite.css'

export type HudStat = {
  label: string
  value: string | number
  accent?: string
}

const TITLE_MAP: Record<string, string> = {
  '/practice': 'Practice Arena | SALTICOR',
  '/ctf': 'CTF Arena | SALTICOR',
  '/terminal': 'Terminal | SALTICOR',
  '/pro': 'Career Hub | SALTICOR',
}

/**
 * Lightweight static container kept for backwards compatibility with imports
 * that previously rendered 3D tilt wrappers.
 */
export function Tilt3DCard({
  children,
  style,
}: {
  children: ReactNode
  style?: CSSProperties
  intensity?: number
}) {
  return (
    <div
      style={{
        background: '#0e1014',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 12,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export function Practice3DShell({
  children,
  hudStats = [],
  syncStatus = 'idle',
  onSyncXp,
}: {
  children: ReactNode
  hudStats?: HudStat[]
  syncStatus?: SyncStatus
  onSyncXp?: () => void
  liteMode?: boolean
}) {
  const { pathname } = useLocation()
  const [session, setSession] = useState<VerifiedLearnerSession | null>(readVerifiedLearner)

  useEffect(() => {
    const desired = TITLE_MAP[pathname]
    if (desired) document.title = desired
  }, [pathname])

  const handleLock = () => {
    clearVerifiedLearner()
    setSession(null)
  }

  const xpStat = hudStats.find(s => s.label.toUpperCase().includes('XP'))
  const navLinks = [
    { to: '/practice', label: 'Practice', icon: Terminal, match: pathname === '/practice' },
    { to: '/ctf', label: 'CTF Arena', icon: Flag, match: pathname === '/ctf' },
    { to: '/terminal', label: 'Terminal', icon: Terminal, match: pathname === '/terminal' },
    { to: '/pro', label: 'Career Hub', icon: ArrowUpRight, match: pathname === '/pro' },
  ]

  const syncLabel =
    syncStatus === 'syncing'
      ? 'Syncing…'
      : syncStatus === 'synced'
      ? 'Synced'
      : syncStatus === 'local'
      ? 'Local'
      : 'Sync'

  const dotClass = syncStatus === 'synced' ? 'ps-dot ok' : syncStatus === 'local' ? 'ps-dot warn' : 'ps-dot'

  return (
    <div className="ps-shell">
      <header className="ps-topbar">
        <div className="ps-left">
          <Link to="/" className="ps-brand" title="Back to Main Site">
            <SpiderMark small />
            <span>SALTICOR</span>
          </Link>

          <nav aria-label="Practice suite navigation" className="ps-seg-nav">
            {navLinks.map(item => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`ps-seg-link${item.match ? ' is-current' : ''}`}
                >
                  <Icon size={13} />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="ps-right">
          {session && onSyncXp && (
            <button
              type="button"
              className="ps-sync-btn"
              onClick={onSyncXp}
              disabled={syncStatus === 'syncing'}
              title="Sync local XP to Leaderboard"
            >
              <span className={dotClass} />
              {syncLabel}
            </button>
          )}

          {session && xpStat && (
            <span className="ps-xp-readout">{xpStat.value} XP</span>
          )}

          {session && (
            <div className="ps-learner-pill" title={session.name}>
              <span>{session.learnerId}</span>
              <button
                type="button"
                className="ps-ghost-btn"
                onClick={handleLock}
                title="Switch learner ID"
                style={{ height: 22, padding: '0 4px', border: 'none' }}
              >
                <LogOut size={12} />
              </button>
            </div>
          )}

          <Link to="/leaderboard" className="ps-icon-link">
            Leaderboard <ArrowUpRight size={13} />
          </Link>
        </div>
      </header>

      <main className="ps-main">
        <LearnerAccessGate session={session} onVerified={setSession}>
          {children}
        </LearnerAccessGate>
      </main>
    </div>
  )
}

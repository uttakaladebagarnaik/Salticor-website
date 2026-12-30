import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Flag, LogOut, RefreshCw, ShieldCheck, Terminal, Trophy } from 'lucide-react'
import { SpiderMark } from '../brand'
import type { SyncStatus } from '../lib/xpSync'
import {
  clearVerifiedLearner,
  LearnerAccessGate,
  readVerifiedLearner,
  type VerifiedLearnerSession,
} from './LearnerAccessGate'

export type HudStat = {
  label: string
  value: string | number
  accent?: string
}

type Node3D = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
}

function Cyber3DCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let width = 0
    let height = 0
    let raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const isSmall = window.innerWidth < 768
    const nodeCount = isSmall ? 28 : 54
    const maxEdgeDist = isSmall ? 140 : 185

    const nodes: Node3D[] = Array.from({ length: nodeCount }, (_, i) => ({
      x: ((i * 97) % 200) / 100 - 1,
      y: ((i * 53) % 200) / 100 - 1,
      z: 0.25 + ((i * 37) % 100) / 100 * 1.45,
      vx: (((i * 29) % 100) / 100 - 0.5) * 0.0012,
      vy: (((i * 41) % 100) / 100 - 0.5) * 0.0012,
      vz: (((i * 19) % 100) / 100 - 0.5) * 0.0008,
    }))

    let targetPx = 0
    let targetPy = 0
    let px = 0
    let py = 0
    let tick = 0

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (reduced) return
      targetPx = (e.clientX / Math.max(1, width) - 0.5) * 2
      targetPy = (e.clientY / Math.max(1, height) - 0.5) * 2
    }

    const drawGridHorizon = (cx: number) => {
      const horizonY = height * 0.54 + py * 14
      const bottomY = height + 40
      const vanishX = cx + px * 32

      // Horizontal depth lines receding exponentially
      const rows = isSmall ? 8 : 12
      const scrollOffset = reduced ? 0 : (tick * 0.008) % 1
      ctx.lineWidth = 1
      for (let i = 0; i < rows; i++) {
        const t = (i + scrollOffset) / rows
        const y = horizonY + Math.pow(t, 2.3) * (bottomY - horizonY)
        const alpha = 0.03 + t * 0.12
        ctx.strokeStyle = i % 3 === 0 ? `rgba(229,57,53,${alpha})` : `rgba(56,189,248,${alpha})`
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }

      // Vertical perspective rays from vanishing point
      const rays = isSmall ? 9 : 15
      for (let i = -rays; i <= rays; i++) {
        const spread = i * (width / (rays * 1.15))
        ctx.strokeStyle = i === 0 ? 'rgba(229,57,53,0.16)' : 'rgba(56,189,248,0.065)'
        ctx.beginPath()
        ctx.moveTo(vanishX + spread * 0.04, horizonY)
        ctx.lineTo(vanishX + spread * 1.45, bottomY)
        ctx.stroke()
      }
    }

    const frame = () => {
      tick += 1
      // Lerp-damped parallax for buttery smoothness
      px += (targetPx - px) * 0.055
      py += (targetPy - py) * 0.055

      ctx.clearRect(0, 0, width, height)

      // Ambient obsidian + crimson + cyan depth field
      const grad = ctx.createRadialGradient(width * 0.14, height * 0.04, 20, width * 0.5, height * 0.5, Math.max(width, height) * 0.9)
      grad.addColorStop(0, 'rgba(229,57,53,0.14)')
      grad.addColorStop(0.45, 'rgba(8,14,24,0.08)')
      grad.addColorStop(1, 'rgba(3,6,11,0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, width, height)

      const grad2 = ctx.createRadialGradient(width * 0.88, height * 0.12, 10, width * 0.82, height * 0.25, Math.max(width, height) * 0.55)
      grad2.addColorStop(0, 'rgba(56,189,248,0.13)')
      grad2.addColorStop(1, 'rgba(3,6,11,0)')
      ctx.fillStyle = grad2
      ctx.fillRect(0, 0, width, height)

      const cx = width * 0.5
      const cy = height * 0.44
      drawGridHorizon(cx)

      // Project 3D spider-web node lattice
      const projected: Array<{ x: number; y: number; depth: number; r: number }> = []
      const focal = Math.min(width, height) * 0.68
      for (const n of nodes) {
        if (!reduced) {
          n.x += n.vx
          n.y += n.vy
          n.z += n.vz
          if (n.x < -1.15 || n.x > 1.15) n.vx *= -1
          if (n.y < -1.05 || n.y > 1.05) n.vy *= -1
          if (n.z < 0.25 || n.z > 1.8) n.vz *= -1
        }
        const z = Math.max(0.2, n.z)
        const sx = cx + ((n.x - px * 0.18) * focal) / z
        const sy = cy + ((n.y - py * 0.14) * focal) / z
        const depth = Math.max(0.15, Math.min(1, 1.5 - z * 0.65))
        projected.push({ x: sx, y: sy, depth, r: 1.1 + depth * 2.1 })
      }

      // Draw dynamic web lattice edges
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i]
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const dist = Math.hypot(dx, dy)
          if (dist < maxEdgeDist) {
            const fade = (1 - dist / maxEdgeDist) * Math.min(a.depth, b.depth)
            ctx.strokeStyle =
              (i + j) % 5 === 0
                ? `rgba(229,57,53,${(fade * 0.34).toFixed(3)})`
                : `rgba(56,189,248,${(fade * 0.26).toFixed(3)})`
            ctx.lineWidth = 0.85
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }

      // Draw glowing 3D lattice nodes
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i]
        const isCrimson = i % 4 === 0
        ctx.fillStyle = isCrimson
          ? `rgba(255,107,107,${(0.35 + p.depth * 0.55).toFixed(3)})`
          : `rgba(125,211,252,${(0.3 + p.depth * 0.55).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }

      if (!reduced) {
        raf = requestAnimationFrame(frame)
      }
    }

    resize()
    frame()
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  )
}

export function Tilt3DCard({
  children,
  style,
  intensity = 7,
}: {
  children: ReactNode
  style?: CSSProperties
  intensity?: number
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false })

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - rect.left) / Math.max(1, rect.width)
    const py = (e.clientY - rect.top) / Math.max(1, rect.height)
    setTilt({
      rx: (0.5 - py) * intensity,
      ry: (px - 0.5) * intensity,
      gx: px * 100,
      gy: py * 100,
      hovering: true,
    })
  }

  const handleLeave = () => {
    setTilt(prev => ({ ...prev, rx: 0, ry: 0, hovering: false }))
  }

  return (
    <div
      style={{ perspective: 1200, transformStyle: 'preserve-3d' }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div
        style={{
          position: 'relative',
          transformStyle: 'preserve-3d',
          transform: tilt.hovering
            ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateZ(4px)`
            : 'rotateX(0deg) rotateY(0deg) translateZ(0px)',
          transition: tilt.hovering ? 'transform 80ms ease-out' : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
          ...style,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            opacity: tilt.hovering ? 1 : 0,
            transition: 'opacity 220ms ease',
            background: `radial-gradient(280px circle at ${tilt.gx}% ${tilt.gy}%, rgba(56,189,248,0.14), rgba(229,57,53,0.06) 45%, transparent 72%)`,
          }}
        />
        <div style={{ position: 'relative', transform: 'translateZ(10px)' }}>{children}</div>
      </div>
    </div>
  )
}

export function Practice3DShell({
  children,
  hudStats = [],
  syncStatus = 'idle',
  onSyncXp,
  liteMode = false,
}: {
  children: ReactNode
  hudStats?: HudStat[]
  syncStatus?: SyncStatus
  onSyncXp?: () => void
  liteMode?: boolean
}) {
  const { pathname } = useLocation()
  const [session, setSession] = useState<VerifiedLearnerSession | null>(readVerifiedLearner)

  const handleLock = () => {
    clearVerifiedLearner()
    setSession(null)
  }

  const navLinks = [
    { to: '/practice', label: 'Practice Hub', icon: Terminal, match: pathname === '/practice' },
    { to: '/ctf', label: 'CTF Arena', icon: Flag, match: pathname === '/ctf' },
    { to: '/terminal', label: 'Terminal', icon: Terminal, match: pathname === '/terminal' },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy, match: pathname === '/leaderboard' },
  ]

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100vh',
        background: '#04070d',
        color: '#f4f7fb',
        overflowX: 'hidden',
      }}
    >
      {!liteMode && <Cyber3DCanvas />}

      {/* Dedicated Minimal Floating 3D Command HUD */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          background: 'rgba(5,9,16,0.78)',
          borderBottom: '1px solid rgba(56,189,248,0.18)',
          boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
        }}
      >
        <div
          style={{
            maxWidth: 1260,
            margin: '0 auto',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            overflowX: 'auto',
          }}
        >
          {/* Left: Custom 3D Arena Emblem + Exit */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <Link
              to="/practice"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: '#f8fafc' }}
            >
              <SpiderMark small />
              <span style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 800, letterSpacing: 1.2, whiteSpace: 'nowrap' }}>
                SALTICOR <span style={{ color: '#38bdf8' }}>// 3D ARENA</span>
              </span>
            </Link>
            <Link
              to="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 9px',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(200,214,232,0.18)',
                color: '#9fb3ce',
                fontFamily: 'monospace',
                fontSize: 11,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              <ArrowLeft size={12} /> Main Site
            </Link>
          </div>

          {/* Center: 3D Pill Navigation */}
          <nav aria-label="Arena navigation" style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {navLinks.map(item => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '7px 13px',
                    textDecoration: 'none',
                    fontFamily: 'monospace',
                    fontSize: 11.5,
                    fontWeight: item.match ? 800 : 600,
                    whiteSpace: 'nowrap',
                    color: item.match ? '#f8fafc' : '#9fb3ce',
                    background: item.match
                      ? 'linear-gradient(135deg, rgba(229,57,53,0.34), rgba(56,189,248,0.2))'
                      : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${item.match ? 'rgba(56,189,248,0.52)' : 'rgba(200,214,232,0.14)'}`,
                    boxShadow: item.match ? '0 0 18px rgba(56,189,248,0.18), inset 0 1px 0 rgba(255,255,255,0.14)' : 'none',
                  }}
                >
                  <Icon size={13} /> {item.label}
                </Link>
              )
            })}
          </nav>

          {/* Right: Live Compact Telemetry Pills + Verified Learner Switch/Lock */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {session && hudStats.map(stat => (
              <div
                key={stat.label}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 9px',
                  background: 'rgba(8,14,24,0.85)',
                  border: '1px solid rgba(200,214,232,0.16)',
                  fontFamily: 'monospace',
                  fontSize: 10.5,
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ color: '#7f93af' }}>{stat.label}</span>
                <span style={{ color: stat.accent || '#f8fafc', fontWeight: 700 }}>{stat.value}</span>
              </div>
            ))}
            <Link
              to="/pricing"
              title="View optional micro-packs & Pro Pass"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 8px',
                background: 'rgba(251,191,36,0.12)',
                border: '1px solid rgba(251,191,36,0.38)',
                color: '#fde68a',
                fontFamily: 'monospace',
                fontSize: 10.5,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              Upgrade
            </Link>
            {session && (
              <>
                {onSyncXp && (
                  <button
                    type="button"
                    onClick={onSyncXp}
                    disabled={syncStatus === 'syncing'}
                    title="Sync local Practice & CTF XP to Leaderboard"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '5px 9px',
                      background:
                        syncStatus === 'synced'
                          ? 'rgba(34,197,94,0.14)'
                          : syncStatus === 'local'
                          ? 'rgba(245,158,11,0.14)'
                          : 'rgba(56,189,248,0.14)',
                      border: `1px solid ${
                        syncStatus === 'synced'
                          ? 'rgba(74,222,128,0.42)'
                          : syncStatus === 'local'
                          ? 'rgba(251,191,36,0.42)'
                          : 'rgba(56,189,248,0.42)'
                      }`,
                      color:
                        syncStatus === 'synced'
                          ? '#86efac'
                          : syncStatus === 'local'
                          ? '#fde68a'
                          : '#bae6fd',
                      fontFamily: 'monospace',
                      fontSize: 10.5,
                      fontWeight: 700,
                      cursor: syncStatus === 'syncing' ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <RefreshCw size={11} />{' '}
                    {syncStatus === 'syncing'
                      ? 'Syncing…'
                      : syncStatus === 'synced'
                      ? 'Synced ✓'
                      : syncStatus === 'local'
                      ? 'Local only'
                      : 'Sync XP'}
                  </button>
                )}
                <div
                  title={session.name}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 9px',
                    background: 'rgba(34,197,94,0.12)',
                    border: '1px solid rgba(74,222,128,0.4)',
                    color: '#86efac',
                    fontFamily: 'monospace',
                    fontSize: 10.5,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <ShieldCheck size={12} /> {session.learnerId}
                </div>
                <button
                  type="button"
                  onClick={handleLock}
                  title="Switch learner ID or lock arena"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 8px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(200,214,232,0.2)',
                    color: '#cbd5e1',
                    fontFamily: 'monospace',
                    fontSize: 10.5,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <LogOut size={11} /> Switch / Lock
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Spatial Workspace (gated for verified learners only) */}
      <main
        style={{
          position: 'relative',
          zIndex: 2,
          maxWidth: 1240,
          margin: '0 auto',
          padding: '22px 14px 72px',
          display: 'grid',
          gap: 18,
        }}
      >
        <LearnerAccessGate session={session} onVerified={setSession}>
          {children}
        </LearnerAccessGate>
      </main>
    </div>
  )
}

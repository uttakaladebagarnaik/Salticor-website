import { useEffect, useRef, useState, type ReactNode, type MouseEvent as ReactMouseEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { SpiderMark } from '../brand'

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 })
  const reduced = useReducedMotion()
  if (reduced) return null
  return <motion.div className="scroll-progress-bar" style={{ scaleX }} aria-hidden="true" />
}

export function BootLoader() {
  const reduced = useReducedMotion()
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return !window.sessionStorage.getItem('salticor_booted')
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (!visible) return
    if (reduced) {
      setVisible(false)
      return
    }
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem('salticor_booted', '1')
      } catch {
        // ignore storage errors
      }
      setVisible(false)
    }, 1250)
    return () => window.clearTimeout(timer)
  }, [visible, reduced])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="boot-loader"
          role="status"
          aria-label="Initializing SALTICOR"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
        >
          <div className="boot-grid" aria-hidden="true" />
          <div className="boot-core">
            <motion.div
              className="boot-emblem"
              initial={{ scale: 0.78, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="boot-ring ring-outer" />
              <span className="boot-ring ring-inner" />
              <SpiderMark />
            </motion.div>
            <motion.div
              className="boot-title"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18, duration: 0.42 }}
            >
              SALTI<span>COR</span>
            </motion.div>
            <div className="boot-subtitle">THE CYBER SPIDER · INITIALIZING WEB</div>
            <div className="boot-bar">
              <motion.div
                className="boot-bar-fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function WebParticlesCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || reduced) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let raf = 0
    const mouse = { x: -9999, y: -9999, active: false }

    type Particle = { x: number; y: number; vx: number; vy: number; r: number; tone: 'blue' | 'red' }
    let particles: Particle[] = []

    const resize = () => {
      const parent = canvas.parentElement
      width = parent ? parent.clientWidth : window.innerWidth
      height = parent ? parent.clientHeight : window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = width < 640 ? 28 : width < 1024 ? 42 : 58
      particles = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        r: Math.random() * 1.5 + 0.8,
        tone: i % 6 === 0 ? 'red' : 'blue',
      }))
    }

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
      mouse.active = true
    }

    const onLeave = () => {
      mouse.active = false
    }

    const step = () => {
      ctx.clearRect(0, 0, width, height)
      const maxDist = width < 640 ? 95 : 135

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        p.x += p.vx
        p.y += p.vy
        if (p.x < 0 || p.x > width) p.vx *= -1
        if (p.y < 0 || p.y > height) p.vy *= -1

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j]
          const dx = p.x - q.x
          const dy = p.y - q.y
          const d = Math.hypot(dx, dy)
          if (d < maxDist) {
            const alpha = (1 - d / maxDist) * 0.22
            ctx.strokeStyle =
              p.tone === 'red' || q.tone === 'red'
                ? `rgba(255, 31, 56, ${alpha * 0.85})`
                : `rgba(38, 132, 255, ${alpha})`
            ctx.lineWidth = 0.8
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.stroke()
          }
        }

        if (mouse.active) {
          const md = Math.hypot(p.x - mouse.x, p.y - mouse.y)
          if (md < 160) {
            const alpha = (1 - md / 160) * 0.34
            ctx.strokeStyle = `rgba(38, 132, 255, ${alpha})`
            ctx.lineWidth = 0.9
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(mouse.x, mouse.y)
            ctx.stroke()
          }
        }

        ctx.fillStyle = p.tone === 'red' ? 'rgba(255, 45, 68, 0.8)' : 'rgba(65, 155, 255, 0.72)'
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }

      raf = window.requestAnimationFrame(step)
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mouseleave', onLeave)
    raf = window.requestAnimationFrame(step)

    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseleave', onLeave)
    }
  }, [reduced])

  return <canvas ref={canvasRef} className={`web-particles-canvas ${className}`} aria-hidden="true" />
}

export function TiltCard({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const reduced = useReducedMotion()

  const handleMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (reduced || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    const rx = (0.5 - py) * 7
    const ry = (px - 0.5) * 7
    ref.current.style.setProperty('--mx', `${px * 100}%`)
    ref.current.style.setProperty('--my', `${py * 100}%`)
    ref.current.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`
  }

  const handleLeave = () => {
    if (!ref.current) return
    ref.current.style.transform = ''
  }

  return (
    <div
      ref={ref}
      className={`tilt-card ${className}`}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <span className="tilt-spotlight" aria-hidden="true" />
      {children}
    </div>
  )
}

export function CyberReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  const reduced = useReducedMotion()
  if (reduced) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.58, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

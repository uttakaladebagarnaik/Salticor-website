import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Volume2 } from 'lucide-react'
import { SpiderMark } from '../brand'

type Stage = 1 | 2 | 3 | 4 | 5

export function SpiderAwakening({
  awaitingApi,
  needsSoundTap,
  onActivateSound,
  onSequenceComplete,
}: {
  awaitingApi: boolean
  needsSoundTap: boolean
  onActivateSound: () => void
  onSequenceComplete: () => void
}) {
  const reduced = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [stage, setStage] = useState<Stage>(reduced ? 4 : 1)

  useEffect(() => {
    if (reduced) {
      const t = window.setTimeout(onSequenceComplete, 350)
      return () => window.clearTimeout(t)
    }
    const t2 = window.setTimeout(() => setStage(2), 800)
    const t3 = window.setTimeout(() => setStage(3), 2100)
    const t4 = window.setTimeout(() => setStage(4), 3050)
    const t5 = window.setTimeout(() => {
      setStage(5)
      onSequenceComplete()
    }, 4350)
    return () => {
      window.clearTimeout(t2)
      window.clearTimeout(t3)
      window.clearTimeout(t4)
      window.clearTimeout(t5)
    }
  }, [reduced, onSequenceComplete])

  useEffect(() => {
    if (reduced) return
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return

    let raf = 0
    const resize = () => {
      c.width = window.innerWidth
      c.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const count = window.innerWidth < 640 ? 28 : 48
    const pts = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * c.width,
      y: Math.random() * c.height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      r: Math.random() * 1.6 + 0.6,
      color: i % 2 === 0 ? 'rgba(255,31,56,0.75)' : 'rgba(27,126,255,0.72)',
    }))

    const draw = () => {
      ctx.clearRect(0, 0, c.width, c.height)
      for (const p of pts) {
        p.x = (p.x + p.vx + c.width) % c.width
        p.y = (p.y + p.vy + c.height) % c.height
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = window.requestAnimationFrame(draw)
    }
    raf = window.requestAnimationFrame(draw)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [reduced])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      role="status"
      aria-live="polite"
      onClick={needsSoundTap ? onActivateSound : undefined}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        zIndex: 300,
        background:
          stage >= 3
            ? 'radial-gradient(circle at 50% 48%, #220611 0%, #061024 48%, #010205 100%)'
            : 'radial-gradient(circle at 50% 48%, #0f0510 0%, #03060f 58%, #010104 100%)',
        display: 'grid',
        placeItems: 'center',
        overflow: 'hidden',
        perspective: 1000,
        cursor: needsSoundTap ? 'pointer' : 'default',
      }}
    >
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />

      <motion.svg
        viewBox="0 0 500 500"
        initial={reduced ? false : { scale: 0.6, opacity: 0.08 }}
        animate={{
          scale: stage >= 3 ? 1.55 : stage >= 2 ? 1.08 : 0.72,
          opacity: stage >= 3 ? 0.55 : stage >= 2 ? 0.42 : 0.14,
          rotate: stage >= 3 ? 18 : 0,
        }}
        transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
        style={{
          position: 'absolute',
          width: 'min(580px, 130vw)',
          height: 'min(580px, 130vw)',
          pointerEvents: 'none',
        }}
      >
        <g fill="none" strokeWidth="1.05">
          <circle cx="250" cy="250" r="62" stroke="rgba(215,228,245,0.55)" />
          <circle cx="250" cy="250" r="124" stroke="rgba(255,31,56,0.68)" />
          <circle cx="250" cy="250" r="186" stroke="rgba(27,126,255,0.62)" />
          <circle cx="250" cy="250" r="236" stroke="rgba(200,214,232,0.34)" />
          <path
            d="M250 10 V490 M10 250 H490 M80 80 L420 420 M420 80 L80 420 M160 25 L340 475 M340 25 L160 475"
            stroke="rgba(200,214,232,0.34)"
          />
        </g>
      </motion.svg>

      {stage >= 3 && !reduced && (
        <motion.div
          key="shockwave"
          initial={{ scale: 0.2, opacity: 0.9 }}
          animate={{ scale: 2.8, opacity: 0 }}
          transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
          style={{
            position: 'absolute',
            width: 240,
            height: 240,
            borderRadius: '50%',
            border: '2px solid rgba(255,31,56,0.8)',
            boxShadow: '0 0 42px rgba(27,126,255,0.75), inset 0 0 28px rgba(255,31,56,0.55)',
            pointerEvents: 'none',
          }}
        />
      )}

      {stage <= 3 && (
        <motion.div
          initial={reduced ? false : { scale: 0.28, opacity: 0, z: -280 }}
          animate={{
            scale: stage === 3 ? 1.52 : stage === 2 ? 0.95 : 0.42,
            opacity: stage === 1 ? 0.45 : 1,
            rotateX: stage === 3 ? 14 : 0,
          }}
          transition={{ duration: stage === 3 ? 0.85 : 1.05, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'relative',
            zIndex: 2,
            transformStyle: 'preserve-3d',
            filter:
              stage === 3
                ? 'drop-shadow(0 0 38px rgba(255,31,56,0.85)) drop-shadow(0 0 64px rgba(27,126,255,0.65))'
                : 'drop-shadow(0 0 22px rgba(255,31,56,0.45))',
          }}
        >
          <svg viewBox="0 0 200 180" style={{ width: 'min(260px, 68vw)', height: 'auto' }}>
            <defs>
              <radialGradient id="obsidianArmor" cx="50%" cy="35%" r="60%">
                <stop offset="0%" stopColor="#465872" />
                <stop offset="48%" stopColor="#121a2a" />
                <stop offset="100%" stopColor="#04060b" />
              </radialGradient>
            </defs>
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M84 72 L50 38 L22 30 L8 56" stroke="#c8d6e8" strokeWidth="4.2" />
              <path d="M80 86 L38 66 L14 82 L18 112" stroke="#9eb2cc" strokeWidth="4" />
              <path d="M82 102 L42 108 L20 136 L34 162" stroke="#7d93b0" strokeWidth="3.8" />
              <path d="M88 114 L58 138 L52 168" stroke="#627896" strokeWidth="3.5" />
              <path d="M116 72 L150 38 L178 30 L192 56" stroke="#c8d6e8" strokeWidth="4.2" />
              <path d="M120 86 L162 66 L186 82 L182 112" stroke="#9eb2cc" strokeWidth="4" />
              <path d="M118 102 L158 108 L180 136 L166 162" stroke="#7d93b0" strokeWidth="3.8" />
              <path d="M112 114 L142 138 L148 168" stroke="#627896" strokeWidth="3.5" />
            </g>
            <g fill="#ff1f38">
              <circle cx="50" cy="38" r="2.8" />
              <circle cx="150" cy="38" r="2.8" />
              <circle cx="38" cy="66" r="2.6" />
              <circle cx="162" cy="66" r="2.6" />
              <circle cx="42" cy="108" r="2.4" />
              <circle cx="158" cy="108" r="2.4" />
            </g>
            <path d="M100 32 L80 54 L76 86 L100 108 L124 86 L120 54 Z" fill="url(#obsidianArmor)" stroke="#c8d6e8" strokeWidth="2.4" />
            <path d="M100 98 L74 116 L82 148 L100 164 L118 148 L126 116 Z" fill="url(#obsidianArmor)" stroke="#8fa4c2" strokeWidth="2.2" />
            <path d="M88 74 L100 84 L112 74 M89 124 L100 134 L111 124" fill="none" stroke="#ff1f38" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="91" cy="60" r="3.4" fill="#ff2442" />
            <circle cx="109" cy="60" r="3.4" fill="#ff2442" />
            <circle cx="84" cy="64" r="1.9" fill="#1b7eff" />
            <circle cx="116" cy="64" r="1.9" fill="#1b7eff" />
          </svg>
        </motion.div>
      )}

      {stage >= 4 && (
        <motion.div
          initial={reduced ? false : { opacity: 0, scale: 0.88, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: 'relative', zIndex: 3, textAlign: 'center', padding: '0 20px' }}
        >
          <div style={{ display: 'inline-block', filter: 'drop-shadow(0 0 28px rgba(255,31,56,0.65))' }}>
            <SpiderMark />
          </div>
          <div
            style={{
              marginTop: 14,
              fontFamily: 'var(--display)',
              fontSize: 'clamp(28px, 7.5vw, 52px)',
              fontWeight: 900,
              letterSpacing: '0.16em',
              color: '#fff',
              textShadow: '0 0 26px rgba(27,126,255,0.45)',
            }}
          >
            SALTI<span style={{ color: '#ff1f38' }}>COR</span>
          </div>
          <div
            style={{
              marginTop: 6,
              fontFamily: 'var(--mono)',
              fontSize: 'clamp(11px, 2.8vw, 14px)',
              letterSpacing: '0.32em',
              color: '#c8d6e8',
            }}
          >
            THE CYBER SPIDER
          </div>
          <div
            style={{
              marginTop: 14,
              fontFamily: 'var(--mono)',
              fontSize: 'clamp(10px, 2.4vw, 12px)',
              letterSpacing: '0.2em',
              color: '#ff4d61',
            }}
          >
            FIVE MINDS. ONE WEB. ZERO LIMITS.
          </div>
        </motion.div>
      )}

      <div
        style={{
          position: 'fixed',
          bottom: 'max(22px, env(safe-area-inset-bottom))',
          left: 16,
          right: 16,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          zIndex: 310,
        }}
      >
        {needsSoundTap && (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation()
              onActivateSound()
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 18px',
              borderRadius: 999,
              border: '1px solid rgba(255,31,56,0.65)',
              background: 'rgba(8,10,18,0.88)',
              color: '#fff',
              fontSize: 11.5,
              fontFamily: 'var(--mono)',
              letterSpacing: '0.08em',
              cursor: 'pointer',
              boxShadow: '0 0 20px rgba(255,31,56,0.35)',
            }}
          >
            <Volume2 size={14} color="#ff4d61" /> Tap to activate sound
          </button>
        )}
        <div
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 11,
            letterSpacing: '0.22em',
            color: awaitingApi ? '#5ec2ff' : 'rgba(200,214,232,0.55)',
          }}
        >
          {awaitingApi ? 'VERIFYING IDENTITY…' : 'SCAN · AWAKEN · VERIFY'}
        </div>
      </div>
    </motion.div>
  )
}

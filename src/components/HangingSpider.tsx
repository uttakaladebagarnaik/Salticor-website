import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

/**
 * Lightweight, realistic hanging cyber-spider & silk web animation for the
 * homepage hero section.
 * - Anchored on the upper right edge so it never obstructs headings or buttons.
 * - Swings naturally like a pendulum, climbs/descends its silk thread periodically,
 *   performs subtle articulated leg motion, and reacts gently to cursor proximity.
 * - Respects `prefers-reduced-motion` and uses simplified motion on mobile.
 * - Strictly `pointer-events: none` so it never intercepts user clicks.
 */
export function HangingSpider() {
  const reduced = useReducedMotion()
  const rigRef = useRef<HTMLDivElement | null>(null)
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  )

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize, { passive: true })
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (reduced || isMobile || !rigRef.current) return
    const rig = rigRef.current
    let raf = 0
    let targetOffset = 0
    let currentOffset = 0

    const onMove = (e: MouseEvent) => {
      const rect = rig.getBoundingClientRect()
      const dx = e.clientX - (rect.left + rect.width / 2)
      const dy = e.clientY - (rect.top + rect.height / 2)
      const dist = Math.hypot(dx, dy)
      if (dist < 260) {
        // Gentle reactive tilt away/toward cursor without chasing aggressively
        targetOffset = Math.max(-14, Math.min(14, (dx / 260) * 14))
      } else {
        targetOffset = 0
      }
    }
    const onLeave = () => {
      targetOffset = 0
    }

    const tick = () => {
      currentOffset += (targetOffset - currentOffset) * 0.05
      rig.style.setProperty('--cursor-swing', `${currentOffset.toFixed(2)}deg`)
      raf = window.requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mouseleave', onLeave)
    raf = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseleave', onLeave)
    }
  }, [reduced, isMobile])

  return (
    <div className="hanging-spider-layer" aria-hidden="true">
      {/* Subtle corner cyber web strands */}
      <svg className="hero-corner-web" viewBox="0 0 260 220" fill="none">
        <g stroke="rgba(195,212,235,0.16)" strokeWidth="0.9">
          <path d="M260 0 L40 0 M260 0 L70 95 M260 0 L135 165 M260 0 L205 215" />
          <path d="M195 0 Q202 30 222 52 Q240 70 260 76" stroke="rgba(27,126,255,0.18)" />
          <path d="M130 0 Q142 56 178 96 Q212 132 260 144" />
          <path d="M68 0 Q88 84 142 138 Q194 188 260 206" stroke="rgba(255,31,56,0.13)" />
        </g>
      </svg>

      {/* Swinging silk rig */}
      <div
        ref={rigRef}
        className={`hanging-spider-rig${reduced ? ' reduced' : ''}${isMobile ? ' mobile' : ''}`}
      >
        <div className="silk-thread" />
        <div className="hanging-spider-body">
          <svg
            viewBox="0 0 120 120"
            className="realistic-spider-svg"
            style={{ width: isMobile ? 48 : 74, height: isMobile ? 48 : 74 }}
          >
            <defs>
              <radialGradient id="spiderShell" cx="50%" cy="38%" r="58%">
                <stop offset="0%" stopColor="#283448" />
                <stop offset="55%" stopColor="#0d1320" />
                <stop offset="100%" stopColor="#04060b" />
              </radialGradient>
              <radialGradient id="spiderCoreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ff3b52" />
                <stop offset="100%" stopColor="#700010" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Articulated 8 legs — left side */}
            <g className="spider-legs-left" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M52 50 L36 32 L22 22 L14 34" stroke="#8ea3c2" strokeWidth="2.4" />
              <path d="M50 56 L28 46 L14 50 L8 66" stroke="#6f85a6" strokeWidth="2.3" />
              <path d="M51 64 L30 68 L16 80 L14 96" stroke="#5f7596" strokeWidth="2.2" />
              <path d="M54 71 L38 86 L30 104 L36 114" stroke="#4f6382" strokeWidth="2.1" />
            </g>

            {/* Articulated 8 legs — right side */}
            <g className="spider-legs-right" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M68 50 L84 32 L98 22 L106 34" stroke="#8ea3c2" strokeWidth="2.4" />
              <path d="M70 56 L92 46 L106 50 L112 66" stroke="#6f85a6" strokeWidth="2.3" />
              <path d="M69 64 L90 68 L104 80 L106 96" stroke="#5f7596" strokeWidth="2.2" />
              <path d="M66 71 L82 86 L90 104 L84 114" stroke="#4f6382" strokeWidth="2.1" />
            </g>

            {/* Subtle leg joint reflections */}
            <g fill="#ff1f38" opacity="0.85">
              <circle cx="36" cy="32" r="1.4" />
              <circle cx="84" cy="32" r="1.4" />
              <circle cx="28" cy="46" r="1.3" />
              <circle cx="92" cy="46" r="1.3" />
            </g>

            {/* Abdomen (upper when hanging head-down) */}
            <ellipse cx="60" cy="42" rx="14" ry="18" fill="url(#spiderShell)" stroke="#4c607d" strokeWidth="1.4" />
            <ellipse cx="60" cy="42" rx="7" ry="10" fill="url(#spiderCoreGlow)" opacity="0.55" />
            <path d="M55 37 L60 44 L65 37 M56 47 L60 51 L64 47" stroke="#ff1f38" strokeWidth="1.6" fill="none" strokeLinecap="round" />

            {/* Cephalothorax (lower when hanging head-down) */}
            <path
              d="M60 58 L50 66 L52 78 L60 84 L68 78 L70 66 Z"
              fill="url(#spiderShell)"
              stroke="#6c82a3"
              strokeWidth="1.5"
            />

            {/* Glowing crimson optical eyes & electric-blue side sensors */}
            <circle cx="56" cy="76" r="1.9" fill="#ff2a44" />
            <circle cx="64" cy="76" r="1.9" fill="#ff2a44" />
            <circle cx="52.5" cy="74" r="1.05" fill="#1b7eff" />
            <circle cx="67.5" cy="74" r="1.05" fill="#1b7eff" />
          </svg>
        </div>
      </div>
    </div>
  )
}

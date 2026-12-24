import { Link } from 'react-router-dom'

export function SpiderMark({
  small = false,
  className = '',
}: {
  small?: boolean
  className?: string
}) {
  return (
    <svg
      className={`spider-mark${small ? ' spider-mark-small' : ''}${className ? ` ${className}` : ''}`}
      viewBox="0 0 120 100"
      role="img"
      aria-label="SALTICOR cyber spider emblem"
    >
      <defs>
        <filter id="cyberGlowRed" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* Left legs */}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M47 36 28 16 14 14 6 28" />
        <path d="M45 45 20 34 8 44 12 60" />
        <path d="M46 54 22 57 12 72 21 86" />
        <path d="M49 62 32 75 28 90" />
        {/* Right legs */}
        <path d="M73 36 92 16 106 14 114 28" />
        <path d="M75 45 100 34 112 44 108 60" />
        <path d="M74 54 98 57 108 72 99 86" />
        <path d="M71 62 88 75 92 90" />
      </g>
      {/* Glowing joint highlights */}
      <g fill="#ff1f38" filter="url(#cyberGlowRed)">
        <circle cx="28" cy="16" r="1.9" />
        <circle cx="92" cy="16" r="1.9" />
        <circle cx="20" cy="34" r="1.8" />
        <circle cx="100" cy="34" r="1.8" />
        <circle cx="22" cy="57" r="1.7" />
        <circle cx="98" cy="57" r="1.7" />
      </g>
      {/* Armored carapace & abdomen */}
      <path
        d="M60 16 49 28 45 46 60 60 75 46 71 28Z"
        fill="#0d1320"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M60 54 46 64 50 81 60 89 70 81 74 64Z"
        fill="#090e18"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Red cyber core chevrons */}
      <path
        d="M52 38 60 44 68 38M53 67 60 72 67 67"
        fill="none"
        stroke="#ff1f38"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#cyberGlowRed)"
      />
      {/* Mandibles */}
      <path d="M55 18 52 10 56 13M65 18 68 10 64 13" fill="none" stroke="#ff1f38" strokeWidth="2" strokeLinecap="round" />
      {/* Optical eyes */}
      <circle cx="55" cy="31" r="2.2" fill="#ff1f38" />
      <circle cx="65" cy="31" r="2.2" fill="#ff1f38" />
      <circle cx="50" cy="33" r="1.2" fill="#2d8cff" />
      <circle cx="70" cy="33" r="1.2" fill="#2d8cff" />
    </svg>
  )
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className={`brand${compact ? ' brand-compact' : ''}`} to="/" aria-label="SALTICOR home">
      <span className="brand-mark-wrap">
        <SpiderMark small />
      </span>
      <span className="brand-word">
        <span className="brand-word-main">
          SALTI<em>COR</em>
        </span>
        <small>THE CYBER SPIDER</small>
      </span>
    </Link>
  )
}

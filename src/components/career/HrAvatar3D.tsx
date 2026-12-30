export type AvatarMode = 'idle' | 'speaking' | 'listening' | 'reviewingCv'

export function HrAvatar3D({ mode, name = 'Ananya Rao · Lead HR' }: { mode: AvatarMode; name?: string }) {
  const isReviewing = mode === 'reviewingCv'
  const statusLabel =
    mode === 'speaking'
      ? 'Ananya is speaking…'
      : mode === 'listening'
      ? 'Listening…'
      : isReviewing
      ? 'Checking your CV…'
      : 'Ready on call'
  const statusColor =
    mode === 'speaking'
      ? '#ff6b2b'
      : mode === 'listening'
      ? '#10b981'
      : isReviewing
      ? '#ec4899'
      : '#71717a'

  return (
    <div className="ch-avatar-stage">
      {/* Studio bokeh depth layer */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -26,
          left: -24,
          width: 155,
          height: 155,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,107,43,0.26), transparent 70%)',
          filter: 'blur(4px)',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 32,
          right: -18,
          width: 145,
          height: 145,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(236,72,153,0.24), transparent 70%)',
          filter: 'blur(6px)',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: 40,
          left: 24,
          width: 64,
          height: 64,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.65), transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 22,
          left: 90,
          width: 34,
          height: 34,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.55), transparent 70%)',
        }}
      />

      <div
        className={`ch-avatar-ring${
          mode === 'speaking'
            ? ' is-speaking'
            : mode === 'listening'
            ? ' is-listening'
            : isReviewing
            ? ' is-reviewing'
            : ''
        }`}
      />

      <div
        className={`ch-avatar-svg-wrap${
          mode === 'listening' ? ' is-listening' : isReviewing ? ' is-reviewing' : ''
        }`}
      >
        <svg viewBox="0 0 240 232" width="236" height="228" role="img" aria-label="Animated Female HR Interviewer Avatar">
          <defs>
            <linearGradient id="hrHairBack" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#351b29" />
              <stop offset="55%" stopColor="#1e111b" />
              <stop offset="100%" stopColor="#0f0a11" />
            </linearGradient>
            <radialGradient id="hrSkin" cx="44%" cy="34%" r="66%">
              <stop offset="0%" stopColor="#ffe0cd" />
              <stop offset="55%" stopColor="#f2ba9c" />
              <stop offset="100%" stopColor="#dc9777" />
            </radialGradient>
            <linearGradient id="hrBlazer" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e11d48" />
              <stop offset="52%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#ff6b2b" />
            </linearGradient>
            <linearGradient id="hrShirt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#ffe4ec" />
            </linearGradient>
            <radialGradient id="hrBlush" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(236,72,153,0.38)" />
              <stop offset="100%" stopColor="rgba(236,72,153,0)" />
            </radialGradient>
            <linearGradient id="hrDesk" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff7f4" />
              <stop offset="100%" stopColor="#f8e1da" />
            </linearGradient>
          </defs>

          {/* Soft Studio Backlight */}
          <ellipse cx="120" cy="108" rx="74" ry="70" fill="rgba(255,255,255,0.42)" />

          {/* Background Hair */}
          <path
            d="M72 118 C62 68 80 30 120 28 C160 30 178 68 168 118 C166 146 158 165 150 176 L90 176 C82 165 74 146 72 118 Z"
            fill="url(#hrHairBack)"
          />

          {/* Shoulders / 3D Blazer */}
          <path d="M46 218 C50 172 78 156 120 154 C162 156 190 172 194 218 Z" fill="url(#hrBlazer)" />
          {/* Rim highlight on shoulder */}
          <path d="M62 178 C78 164 98 158 120 157" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2.5" strokeLinecap="round" />
          {/* White Inner Blouse */}
          <path d="M100 156 L120 194 L140 156 Z" fill="url(#hrShirt)" />
          {/* Blazer Lapels */}
          <path d="M100 156 L87 188 L118 202 L110 166 Z" fill="#be123c" opacity="0.88" />
          <path d="M140 156 L153 188 L122 202 L130 166 Z" fill="#c2410c" opacity="0.82" />

          {/* Head Group (tilts gently down when checking CV) */}
          <g className={isReviewing ? 'ch-head-review' : ''}>
            {/* Neck */}
            <rect x="107" y="134" width="26" height="28" rx="12" fill="url(#hrSkin)" />
            <path d="M107 145 Q120 153 133 145" fill="none" stroke="rgba(160,90,65,0.28)" strokeWidth="4" />

            {/* Ears & Earrings */}
            <ellipse cx="83" cy="105" rx="7" ry="11" fill="#e7ac8e" />
            <ellipse cx="157" cy="105" rx="7" ry="11" fill="#e7ac8e" />
            <circle cx="82" cy="117" r="3.2" fill="#ffd166" />
            <circle cx="158" cy="117" r="3.2" fill="#ffd166" />

            {/* Face */}
            <ellipse cx="120" cy="101" rx="38" ry="45" fill="url(#hrSkin)" />
            {/* Subtle nose bridge highlight */}
            <ellipse cx="108" cy="92" rx="11" ry="14" fill="rgba(255,255,255,0.16)" />

            {/* Cheeks Blush */}
            <ellipse cx="99" cy="113" rx="9" ry="5.5" fill="url(#hrBlush)" />
            <ellipse cx="141" cy="113" rx="9" ry="5.5" fill="url(#hrBlush)" />

            {/* Side Hair Swoop */}
            <path
              d="M82 92 C82 56 102 40 128 42 C148 44 158 60 158 90 C148 70 126 62 104 70 C92 74 86 82 82 92 Z"
              fill="url(#hrHairBack)"
            />
            <path d="M94 52 Q122 44 144 58" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" strokeLinecap="round" />

            {/* Eyebrows */}
            <path d="M97 89 Q105 84 113 88" fill="none" stroke="#2c1721" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M127 88 Q135 84 143 89" fill="none" stroke="#2c1721" strokeWidth="2.8" strokeLinecap="round" />

            {/* Eyes (glance downward toward desk CV when reviewingCv) */}
            <g className="ch-avatar-eye">
              <ellipse cx="105" cy="99" rx="6.2" ry="5.4" fill="#ffffff" />
              <circle cx={isReviewing ? '104' : '105.5'} cy={isReviewing ? '101.6' : '99'} r="3.4" fill="#2a1622" />
              <circle cx={isReviewing ? '105.2' : '107'} cy={isReviewing ? '100.4' : '97.5'} r="1.2" fill="#ffffff" />
            </g>
            <g className="ch-avatar-eye">
              <ellipse cx="135" cy="99" rx="6.2" ry="5.4" fill="#ffffff" />
              <circle cx={isReviewing ? '134' : '135.5'} cy={isReviewing ? '101.6' : '99'} r="3.4" fill="#2a1622" />
              <circle cx={isReviewing ? '135.2' : '137'} cy={isReviewing ? '100.4' : '97.5'} r="1.2" fill="#ffffff" />
            </g>

            {/* Glasses Rim */}
            <rect x="94" y="91" width="22" height="16" rx="6" fill="none" stroke="#5b2333" strokeWidth="1.7" opacity="0.72" />
            <rect x="124" y="91" width="22" height="16" rx="6" fill="none" stroke="#5b2333" strokeWidth="1.7" opacity="0.72" />
            <line x1="116" y1="98" x2="124" y2="98" stroke="#5b2333" strokeWidth="1.7" opacity="0.72" />

            {/* Nose */}
            <path d="M120 102 Q123 111 118 114" fill="none" stroke="rgba(165,92,66,0.45)" strokeWidth="2" strokeLinecap="round" />

            {/* Mouth */}
            {mode === 'speaking' ? (
              <g className="ch-avatar-mouth is-speaking">
                <ellipse cx="120" cy="125" rx="9.5" ry="6.2" fill="#9f1239" />
                <ellipse cx="120" cy="122.5" rx="6.5" ry="2.2" fill="#fff1f2" />
              </g>
            ) : (
              <path
                d={isReviewing ? 'M111 125 Q120 129 129 124' : 'M109 124 Q120 132 131 124'}
                fill="none"
                stroke="#be123c"
                strokeWidth="3"
                strokeLinecap="round"
              />
            )}

            {/* Headset Mic Boom */}
            <path d="M158 107 Q162 129 136 133" fill="none" stroke="#3f3f46" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="134" cy="133" r="2.8" fill={statusColor} />
          </g>

          {/* Studio Desk Edge + Small Resume / Tablet Card */}
          <rect x="8" y="206" width="224" height="24" rx="10" fill="url(#hrDesk)" stroke="rgba(236,72,153,0.22)" />
          <g className={isReviewing ? 'ch-desk-card-glow' : ''}>
            <rect
              x="24"
              y="186"
              width="52"
              height="32"
              rx="5"
              transform="rotate(-8 50 202)"
              fill="#ffffff"
              stroke={isReviewing ? '#ec4899' : '#e4e4e7'}
              strokeWidth={isReviewing ? '2.2' : '1.4'}
            />
            <line x1="32" y1="194" x2="62" y2="190" stroke={isReviewing ? '#ec4899' : '#a1a1aa'} strokeWidth="2" strokeLinecap="round" />
            <line x1="33" y1="201" x2="65" y2="197" stroke="#d4d4d8" strokeWidth="2" strokeLinecap="round" />
            <line x1="34" y1="208" x2="57" y2="205" stroke="#d4d4d8" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      </div>

      {/* Bottom Name & Equalizer Badge */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          marginTop: 8,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          background: 'rgba(255,255,255,0.94)',
          border: '1px solid rgba(236,72,153,0.24)',
          borderRadius: 999,
          padding: '6px 14px',
          boxShadow: '0 8px 20px -10px rgba(24,24,27,0.18)',
        }}
      >
        <span style={{ fontSize: 12.5, fontWeight: 700, color: '#18181b' }}>{name}</span>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: statusColor }}>{statusLabel}</span>
        <span className="ch-eq-bars" aria-hidden="true">
          <span className={`ch-eq-bar${mode === 'speaking' || mode === 'listening' ? ' on' : ''}`} />
          <span className={`ch-eq-bar${mode === 'speaking' || mode === 'listening' ? ' on' : ''}`} />
          <span className={`ch-eq-bar${mode === 'speaking' || mode === 'listening' ? ' on' : ''}`} />
          <span className={`ch-eq-bar${mode === 'speaking' || mode === 'listening' ? ' on' : ''}`} />
        </span>
      </div>
    </div>
  )
}

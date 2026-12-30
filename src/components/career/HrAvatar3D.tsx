export type AvatarMode = 'idle' | 'speaking' | 'listening'

export function HrAvatar3D({ mode, name = 'Ananya Rao · Lead HR' }: { mode: AvatarMode; name?: string }) {
  const statusLabel =
    mode === 'speaking' ? 'Speaking…' : mode === 'listening' ? 'Listening to you…' : 'Ready on call'
  const statusColor = mode === 'speaking' ? '#ff6b2b' : mode === 'listening' ? '#10b981' : '#71717a'

  return (
    <div className="ch-avatar-stage">
      {/* Decorative soft glow orbs */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -30,
          left: -20,
          width: 140,
          height: 140,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,107,43,0.22), transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: -24,
          right: -18,
          width: 150,
          height: 150,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(236,72,153,0.22), transparent 70%)',
        }}
      />

      <div className={`ch-avatar-ring${mode === 'speaking' ? ' is-speaking' : mode === 'listening' ? ' is-listening' : ''}`} />

      <div className={`ch-avatar-svg-wrap${mode === 'listening' ? ' is-listening' : ''}`}>
        <svg viewBox="0 0 220 220" width="215" height="215" role="img" aria-label="Animated Female HR Interviewer Avatar">
          <defs>
            <linearGradient id="hrHairBack" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2b1824" />
              <stop offset="60%" stopColor="#1b1019" />
              <stop offset="100%" stopColor="#0f0a11" />
            </linearGradient>
            <radialGradient id="hrSkin" cx="46%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#fbd3be" />
              <stop offset="65%" stopColor="#f0b699" />
              <stop offset="100%" stopColor="#de9a7a" />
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
          </defs>

          {/* Background Hair */}
          <path
            d="M64 118 C54 70 72 34 110 32 C148 34 166 70 156 118 C154 145 148 164 140 174 L80 174 C72 164 66 145 64 118 Z"
            fill="url(#hrHairBack)"
          />

          {/* Shoulders / 3D Blazer */}
          <path
            d="M42 220 C44 176 70 160 110 158 C150 160 176 176 178 220 Z"
            fill="url(#hrBlazer)"
          />
          {/* White Inner Blouse */}
          <path d="M90 160 L110 198 L130 160 Z" fill="url(#hrShirt)" />
          {/* Blazer Lapels */}
          <path d="M90 160 L78 190 L108 206 L100 170 Z" fill="#be123c" opacity="0.88" />
          <path d="M130 160 L142 190 L112 206 L120 170 Z" fill="#c2410c" opacity="0.82" />

          {/* Neck */}
          <rect x="97" y="138" width="26" height="28" rx="12" fill="url(#hrSkin)" />
          <path d="M97 148 Q110 156 123 148" fill="none" stroke="rgba(160,90,65,0.28)" strokeWidth="4" />

          {/* Ears */}
          <ellipse cx="73" cy="108" rx="7" ry="11" fill="#e7ac8e" />
          <ellipse cx="147" cy="108" rx="7" ry="11" fill="#e7ac8e" />
          {/* Earrings */}
          <circle cx="72" cy="120" r="3" fill="#ffd166" />
          <circle cx="148" cy="120" r="3" fill="#ffd166" />

          {/* Face (3D shaded oval) */}
          <ellipse cx="110" cy="104" rx="38" ry="45" fill="url(#hrSkin)" />

          {/* Cheeks Blush */}
          <ellipse cx="89" cy="116" rx="9" ry="5.5" fill="url(#hrBlush)" />
          <ellipse cx="131" cy="116" rx="9" ry="5.5" fill="url(#hrBlush)" />

          {/* Side Hair Swoop */}
          <path
            d="M72 95 C72 60 92 44 118 46 C138 48 148 64 148 94 C138 74 116 66 94 74 C82 78 76 86 72 95 Z"
            fill="url(#hrHairBack)"
          />
          <path
            d="M84 56 Q112 48 134 62"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Eyebrows */}
          <path d="M87 92 Q95 87 103 91" fill="none" stroke="#2c1721" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M117 91 Q125 87 133 92" fill="none" stroke="#2c1721" strokeWidth="2.8" strokeLinecap="round" />

          {/* Eyes (with blinking animation) */}
          <g className="ch-avatar-eye">
            <ellipse cx="95" cy="102" rx="6.2" ry="5.4" fill="#ffffff" />
            <circle cx="95.5" cy="102" r="3.4" fill="#2a1622" />
            <circle cx="97" cy="100.5" r="1.2" fill="#ffffff" />
          </g>
          <g className="ch-avatar-eye">
            <ellipse cx="125" cy="102" rx="6.2" ry="5.4" fill="#ffffff" />
            <circle cx="125.5" cy="102" r="3.4" fill="#2a1622" />
            <circle cx="127" cy="100.5" r="1.2" fill="#ffffff" />
          </g>

          {/* Soft Glasses Rim for crisp HR look */}
          <rect x="84" y="94" width="22" height="16" rx="6" fill="none" stroke="#5b2333" strokeWidth="1.7" opacity="0.7" />
          <rect x="114" y="94" width="22" height="16" rx="6" fill="none" stroke="#5b2333" strokeWidth="1.7" opacity="0.7" />
          <line x1="106" y1="101" x2="114" y2="101" stroke="#5b2333" strokeWidth="1.7" opacity="0.7" />

          {/* Nose */}
          <path d="M110 105 Q113 114 108 117" fill="none" stroke="rgba(165,92,66,0.45)" strokeWidth="2" strokeLinecap="round" />

          {/* Mouth (lip-sync animates while speaking) */}
          {mode === 'speaking' ? (
            <g className="ch-avatar-mouth is-speaking">
              <ellipse cx="110" cy="128" rx="9.5" ry="6.2" fill="#9f1239" />
              <ellipse cx="110" cy="125.5" rx="6.5" ry="2.2" fill="#fff1f2" />
            </g>
          ) : (
            <path
              d="M99 127 Q110 135 121 127"
              fill="none"
              stroke="#be123c"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}

          {/* Small subtle headset mic boom */}
          <path d="M148 110 Q152 132 126 136" fill="none" stroke="#3f3f46" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="124" cy="136" r="2.8" fill={mode === 'speaking' ? '#ff6b2b' : mode === 'listening' ? '#10b981' : '#52525b'} />
        </svg>
      </div>

      {/* Bottom Name & Equalizer Badge */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          marginTop: 10,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          background: 'rgba(255,255,255,0.92)',
          border: '1px solid rgba(236,72,153,0.22)',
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

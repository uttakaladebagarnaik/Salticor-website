import { useState } from 'react'
import { Terminal } from 'lucide-react'
import { Practice3DShell } from '../components/Practice3DShell'
import { CyberTerminal } from '../components/CyberTerminal'

export function TerminalPage() {
  const [liteMode, setLiteMode] = useState(false)

  return (
    <Practice3DShell
      liteMode={liteMode}
      hudStats={[
        { label: 'SHELL', value: 'SANDBOX', accent: '#4ade80' },
        { label: 'MODE', value: liteMode ? 'LITE' : '3D', accent: '#38bdf8' },
      ]}
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'monospace', fontSize: 11, color: '#ff6b6b', letterSpacing: 1.4 }}>
            <Terminal size={13} /> SALTICOR // VIRTUAL LINUX &amp; CRYPTO SANDBOX
          </div>
          <h1 style={{ margin: '4px 0 0', fontSize: 'clamp(1.6rem, 4vw, 2.25rem)' }}>
            Cyber Command <span style={{ color: '#38bdf8' }}>Terminal</span>
          </h1>
          <p style={{ margin: '6px 0 0', color: '#9fb3ce', fontSize: 13.5, maxWidth: 680 }}>
            Practice Linux commands, log triage, pipes, permissions, and decoding safely inside your browser. Zero WASM downloads, Android &amp; low-RAM friendly.
          </p>
        </div>

        <CyberTerminal liteMode={liteMode} onToggleLiteMode={() => setLiteMode(v => !v)} />
      </div>
    </Practice3DShell>
  )
}

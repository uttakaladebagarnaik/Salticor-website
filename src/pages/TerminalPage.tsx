import { useState } from 'react'
import { Terminal } from 'lucide-react'
import { Practice3DShell } from '../components/Practice3DShell'
import { CyberTerminal } from '../components/CyberTerminal'

export function TerminalPage() {
  const [liteMode, setLiteMode] = useState(false)

  return (
    <Practice3DShell liteMode={liteMode}>
      <div className="ps-controlbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <Terminal size={14} color="#a1a1aa" />
          <span style={{ fontWeight: 600, color: '#f4f4f5' }}>Virtual Terminal</span>
          <span className="ps-mono" style={{ fontSize: 12, color: '#71717a' }}>
            In-memory sandbox · Zero remote execution
          </span>
        </div>
      </div>

      <div style={{ flex: 1, padding: '16px', display: 'flex', flexDirection: 'column', minHeight: 'calc(100vh - 104px)' }}>
        <CyberTerminal liteMode={liteMode} onToggleLiteMode={() => setLiteMode(v => !v)} />
      </div>
    </Practice3DShell>
  )
}

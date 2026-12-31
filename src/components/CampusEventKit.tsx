import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Trophy } from 'lucide-react'

function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob(blob => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }, 'image/png')
}

export function CampusEventKit({ defaultSquad = '', quizUrl = '' }: { defaultSquad?: string; quizUrl?: string }) {
  const [eventTitle, setEventTitle] = useState('Campus Cyber Sprint 2026')
  const [clubName, setClubName] = useState('Your College Tech Club')
  const [dateTime, setDateTime] = useState('Saturday · 6:00 PM IST')
  const [squadTag, setSquadTag] = useState(defaultSquad)
  const [winners, setWinners] = useState<[string, string, string]>(['', '', ''])

  const downloadPoster = () => {
    const c = document.createElement('canvas')
    c.width = 1080
    c.height = 1350
    const ctx = c.getContext('2d')
    if (!ctx) return

    // Matte obsidian backdrop
    ctx.fillStyle = '#09090b'
    ctx.fillRect(0, 0, c.width, c.height)

    // Accent top bar
    const grad = ctx.createLinearGradient(0, 0, c.width, 0)
    grad.addColorStop(0, '#ff6b2b')
    grad.addColorStop(0.5, '#ec4899')
    grad.addColorStop(1, '#e11d48')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, c.width, 22)

    // Card frame
    ctx.strokeStyle = 'rgba(236,72,153,0.45)'
    ctx.lineWidth = 4
    ctx.strokeRect(64, 84, c.width - 128, c.height - 168)

    ctx.fillStyle = '#fda4af'
    ctx.font = '700 30px monospace'
    ctx.fillText('SALTICOR · CAMPUS EVENT KIT', 110, 185)

    ctx.fillStyle = '#ffffff'
    ctx.font = '800 72px sans-serif'
    const words = (eventTitle.trim() || 'Campus Tech Sprint').split(' ')
    let line = ''
    let y = 340
    for (const w of words) {
      const test = line ? `${line} ${w}` : w
      if (ctx.measureText(test).width > 860 && line) {
        ctx.fillText(line, 110, y)
        line = w
        y += 88
      } else {
        line = test
      }
    }
    if (line) ctx.fillText(line, 110, y)

    ctx.fillStyle = '#38bdf8'
    ctx.font = '700 38px sans-serif'
    ctx.fillText(clubName.trim() || 'Student Tech Club', 110, y + 120)

    ctx.fillStyle = '#e4e4e7'
    ctx.font = '600 34px monospace'
    ctx.fillText(dateTime.trim() || 'Coming Soon', 110, y + 195)

    if (squadTag.trim()) {
      ctx.fillStyle = '#10b981'
      ctx.font = '700 30px monospace'
      ctx.fillText(`SQUAD: ${squadTag.trim()}`, 110, y + 265)
    }

    ctx.fillStyle = '#a1a1aa'
    ctx.font = '600 28px monospace'
    ctx.fillText('100% Free · Zero-Cost Campus Challenge', 110, 1120)
    ctx.fillStyle = '#ff6b2b'
    ctx.font = '700 28px monospace'
    ctx.fillText('salticor-website.uttakaladeba-codes.workers.dev', 110, 1175)

    downloadCanvasPng(c, `SALTICOR_Event_Poster_${Date.now()}.png`)
  }

  const downloadWinnerCard = (place: 1 | 2 | 3, name: string) => {
    const cleanName = name.trim() || `Winner #${place}`
    const c = document.createElement('canvas')
    c.width = 1080
    c.height = 1080
    const ctx = c.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#09090b'
    ctx.fillRect(0, 0, 1080, 1080)
    const accent = place === 1 ? '#ffd166' : place === 2 ? '#e2e8f0' : '#f59e0b'
    ctx.strokeStyle = accent
    ctx.lineWidth = 8
    ctx.strokeRect(54, 54, 972, 972)

    ctx.fillStyle = accent
    ctx.font = '800 38px monospace'
    ctx.fillText(`#${place} WINNER · CAMPUS CHALLENGE`, 110, 210)

    ctx.fillStyle = '#ffffff'
    ctx.font = '800 78px sans-serif'
    ctx.fillText(cleanName, 110, 410)

    ctx.fillStyle = '#fda4af'
    ctx.font = '700 40px sans-serif'
    ctx.fillText(eventTitle.trim() || 'Campus Tech Sprint', 110, 520)

    ctx.fillStyle = '#94a8c4'
    ctx.font = '600 32px monospace'
    ctx.fillText(clubName.trim() || 'SALTICOR Campus Club', 110, 610)
    if (squadTag.trim()) {
      ctx.fillStyle = '#6ee7b7'
      ctx.fillText(`Squad: ${squadTag.trim()}`, 110, 680)
    }

    ctx.fillStyle = '#71717a'
    ctx.font = '600 26px monospace'
    ctx.fillText('VERIFIED BY SALTICOR EVENT KIT', 110, 930)

    downloadCanvasPng(c, `SALTICOR_Winner_${place}_${cleanName.replace(/[^a-z0-9]+/gi, '_')}.png`)
  }

  return (
    <div className="eco-card" style={{ marginTop: 24, display: 'grid', gap: 14, border: '1px solid rgba(236,72,153,0.3)', boxSizing: 'border-box', overflow: 'hidden', maxWidth: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#fda4af', letterSpacing: 1.2 }}>
            ZERO-DB-COST · CLIENT-SIDE CANVAS
          </div>
          <h2 style={{ margin: '4px 0 0', fontSize: 20 }}>Campus Event Kit</h2>
        </div>
        {squadTag.trim() && (
          <Link to={`/leaderboard?squad=${encodeURIComponent(squadTag.trim())}`} className="button button-small button-outline">
            <Trophy size={13} /> Squad Leaderboard
          </Link>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
        <input value={eventTitle} onChange={e => setEventTitle(e.target.value)} placeholder="Event Title" style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }} />
        <input value={clubName} onChange={e => setClubName(e.target.value)} placeholder="College / Club Name" style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }} />
        <input value={dateTime} onChange={e => setDateTime(e.target.value)} placeholder="Date / Time" style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }} />
        <input value={squadTag} onChange={e => setSquadTag(e.target.value)} placeholder="Squad Tag (optional)" style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '9px 11px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <button type="button" className="button button-small button-red" onClick={downloadPoster} style={{ maxWidth: '100%', whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.3, padding: '8px 14px' }}>
          <Download size={13} /> Download Poster PNG (1080×1350)
        </button>
        {quizUrl && (
          <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#7dd3fc' }}>Quiz link ready above!</span>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        {([1, 2, 3] as const).map(place => (
          <div key={place} style={{ display: 'grid', gap: 6, minWidth: 0 }}>
            <input
              value={winners[place - 1]}
              onChange={e => {
                const next: [string, string, string] = [...winners] as [string, string, string]
                next[place - 1] = e.target.value
                setWinners(next)
              }}
              placeholder={`Winner #${place} Name`}
              style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '8px 10px', background: '#060a13', border: '1px solid var(--line)', color: '#fff', fontSize: 13 }}
            />
            <button type="button" className="button button-small button-outline" onClick={() => downloadWinnerCard(place, winners[place - 1])} style={{ width: '100%', boxSizing: 'border-box' }}>
              <Download size={12} /> Download #{place} Card
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

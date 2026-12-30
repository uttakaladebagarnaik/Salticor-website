export type FlexCardPayload = {
  title: string
  subtitle?: string
  metricLabel: string
  metricValue: string
  learnerId?: string
  learnerName?: string
  squad?: string
  accent?: '#e11d48' | '#10b981' | '#38bdf8' | '#f59e0b'
  shareUrl?: string
}

function getIstDateLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export function buildDefaultCaption(p: FlexCardPayload): string {
  const url = p.shareUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://salticor-website.uttakaladeba-codes.workers.dev')
  const who = p.learnerId ? ` (${p.learnerId})` : ''
  const squad = p.squad ? ` | Squad: ${p.squad}` : ''
  return `${p.title} — ${p.metricValue} ${p.metricLabel}${who}${squad} on SALTICOR! Try it free: ${url}/`
}

export function renderFlexCardCanvas(payload: FlexCardPayload): HTMLCanvasElement {
  const size = 1080
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const accent = payload.accent || '#e11d48'

  // Base matte obsidian background
  ctx.fillStyle = '#09090b'
  ctx.fillRect(0, 0, size, size)

  // Subtle ambient radial glows
  const g1 = ctx.createRadialGradient(180, 120, 40, 180, 120, 620)
  g1.addColorStop(0, `${accent}30`)
  g1.addColorStop(1, 'rgba(9,9,11,0)')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, size, size)

  const g2 = ctx.createRadialGradient(900, 960, 40, 900, 960, 560)
  g2.addColorStop(0, 'rgba(56,189,248,0.16)')
  g2.addColorStop(1, 'rgba(9,9,11,0)')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, size, size)

  // Subtle cyber grid
  ctx.strokeStyle = 'rgba(255,255,255,0.035)'
  ctx.lineWidth = 1
  for (let x = 90; x < size; x += 90) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, size)
    ctx.stroke()
  }
  for (let y = 90; y < size; y += 90) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(size, y)
    ctx.stroke()
  }

  // Card frame
  ctx.fillStyle = 'rgba(14,16,20,0.9)'
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(64, 64, size - 128, size - 128, 28)
  ctx.fill()
  ctx.stroke()

  // Top accent bar
  ctx.fillStyle = accent
  ctx.fillRect(112, 118, 84, 6)

  // Wordmark + Spider emblem geometry
  ctx.strokeStyle = '#e4e4e7'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(148, 168)
  ctx.lineTo(166, 188)
  ctx.lineTo(160, 218)
  ctx.lineTo(148, 228)
  ctx.lineTo(136, 218)
  ctx.lineTo(130, 188)
  ctx.closePath()
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(148, 198, 7, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#f4f4f5'
  ctx.font = '800 38px "Segoe UI", Arial, sans-serif'
  ctx.fillText('SALTICOR', 192, 206)
  ctx.fillStyle = '#71717a'
  ctx.font = '600 18px "Consolas", monospace'
  ctx.fillText('THE CYBER SPIDER', 194, 232)

  // Date pill top-right
  const dateStr = getIstDateLabel()
  ctx.fillStyle = '#14171d'
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(size - 290, 166, 178, 44, 10)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#d4d4d8'
  ctx.font = '600 18px "Consolas", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(dateStr, size - 201, 194)
  ctx.textAlign = 'left'

  // Achievement Title
  ctx.fillStyle = '#a1a1aa'
  ctx.font = '600 22px "Consolas", monospace'
  ctx.fillText('VERIFIED ACHIEVEMENT', 112, 336)

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 58px "Segoe UI", Arial, sans-serif'
  const words = payload.title.split(' ')
  let line = ''
  let y = 412
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > size - 224) {
      ctx.fillText(line, 112, y)
      line = w
      y += 68
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, 112, y)

  if (payload.subtitle) {
    ctx.fillStyle = '#a1a1aa'
    ctx.font = '500 28px "Segoe UI", Arial, sans-serif'
    ctx.fillText(payload.subtitle.slice(0, 56), 112, y + 52)
  }

  // Metric hero box
  ctx.fillStyle = '#14171d'
  ctx.strokeStyle = `${accent}66`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(112, 608, size - 224, 180, 20)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = accent
  ctx.font = '900 84px "Consolas", monospace'
  ctx.fillText(payload.metricValue, 152, 708)

  ctx.fillStyle = '#e4e4e7'
  ctx.font = '600 26px "Consolas", monospace'
  ctx.fillText(payload.metricLabel.toUpperCase(), 154, 756)

  // Learner metadata line
  const metaY = 858
  ctx.fillStyle = '#f4f4f5'
  ctx.font = '700 28px "Segoe UI", Arial, sans-serif'
  const who = payload.learnerName ? payload.learnerName : 'Verified Learner'
  ctx.fillText(who, 112, metaY)

  ctx.fillStyle = '#38bdf8'
  ctx.font = '600 22px "Consolas", monospace'
  const idParts = [payload.learnerId, payload.squad].filter(Boolean).join(' · ')
  ctx.fillText(idParts || 'SLC-VERIFIED', 112, metaY + 38)

  // Verification footer
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(112, 926)
  ctx.lineTo(size - 112, 926)
  ctx.stroke()

  ctx.fillStyle = '#71717a'
  ctx.font = '600 18px "Consolas", monospace'
  ctx.fillText('salticor.in  ·  FIVE MINDS. ONE WEB. ZERO LIMITS.', 112, 964)

  return canvas
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), 'image/png')
  })
}

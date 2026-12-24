import { useEffect, useRef, useState } from 'react'
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { Download, Printer, RotateCw, ShieldCheck } from 'lucide-react'

export type IdCardSubject = {
  member_id: string
  full_name: string
  designation: string
  department?: string | null
  institution?: string | null
  avatar_url?: string | null
  issue_date?: string | null
  verify_url: string
  status?: string
}

// Standard CR80 PVC landscape dimensions: 85.6 mm x 54.0 mm at 300 DPI
const CR80_W_MM = 85.6
const CR80_H_MM = 54.0
const CARD_W = 1011
const CARD_H = 638
const OFFICIAL_SITE = 'https://salticor-website.uttakaladeba-codes.workers.dev'

// Load image via fetch -> Blob URL so Canvas stays untainted for PDF/PNG exports
// even when photos come from Supabase Storage public buckets.
async function loadSafeImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null
  let objectUrl: string | null = null
  try {
    const res = await fetch(src, { mode: 'cors' })
    if (res.ok) {
      const blob = await res.blob()
      objectUrl = URL.createObjectURL(blob)
      const img = await new Promise<HTMLImageElement | null>(resolve => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => resolve(null)
        el.src = objectUrl!
      })
      if (img) return img
    }
  } catch {
    // Fallback to direct Image element for same-origin/relative assets
  } finally {
    if (objectUrl) {
      window.setTimeout(() => URL.revokeObjectURL(objectUrl!), 3000)
    }
  }
  return new Promise(resolve => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = () => resolve(null)
    el.src = src
  })
}

function drawSpiderEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  ctx.strokeStyle = '#eef3fa'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // Legs
  const legs: Array<Array<[number, number]>> = [
    [[-10, -8], [-24, -22], [-36, -24], [-44, -12]],
    [[-11, -2], [-28, -10], [-40, -2], [-36, 12]],
    [[-10, 4], [-26, 8], [-35, 22], [-27, 34]],
    [[-8, 10], [-20, 22], [-24, 36]],
    [[10, -8], [24, -22], [36, -24], [44, -12]],
    [[11, -2], [28, -10], [40, -2], [36, 12]],
    [[10, 4], [26, 8], [35, 22], [27, 34]],
    [[8, 10], [20, 22], [24, 36]],
  ]
  for (const pts of legs) {
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()
  }
  // Carapace
  ctx.fillStyle = '#0d1422'
  ctx.beginPath()
  ctx.moveTo(0, -20)
  ctx.lineTo(-10, -10)
  ctx.lineTo(-12, 4)
  ctx.lineTo(0, 16)
  ctx.lineTo(12, 4)
  ctx.lineTo(10, -10)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Abdomen
  ctx.beginPath()
  ctx.moveTo(0, 12)
  ctx.lineTo(-11, 20)
  ctx.lineTo(-8, 32)
  ctx.lineTo(0, 38)
  ctx.lineTo(8, 32)
  ctx.lineTo(11, 20)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Cyber red core chevron & eyes
  ctx.strokeStyle = '#ff1f38'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(-6, -1)
  ctx.lineTo(0, 4)
  ctx.lineTo(6, -1)
  ctx.stroke()
  ctx.fillStyle = '#ff1f38'
  ctx.beginPath()
  ctx.arc(-4, -8, 2.2, 0, Math.PI * 2)
  ctx.arc(4, -8, 2.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawCornerBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, size: number, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(x, y + size); ctx.lineTo(x, y); ctx.lineTo(x + size, y)
  ctx.moveTo(x + w - size, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + size)
  ctx.moveTo(x, y + h - size); ctx.lineTo(x, y + h); ctx.lineTo(x + size, y + h)
  ctx.moveTo(x + w - size, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - size)
  ctx.stroke()
}

async function drawCardFront(canvas: HTMLCanvasElement, member: IdCardSubject) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = CARD_W
  canvas.height = CARD_H

  // Obsidian midnight cyber gradient
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#04060b')
  bg.addColorStop(0.5, '#081020')
  bg.addColorStop(1, '#120610')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  // Soft holographic ambient lighting
  const blueGlow = ctx.createRadialGradient(840, 120, 20, 840, 120, 340)
  blueGlow.addColorStop(0, 'rgba(27,126,255,0.22)')
  blueGlow.addColorStop(1, 'transparent')
  ctx.fillStyle = blueGlow
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  const redGlow = ctx.createRadialGradient(140, 560, 20, 140, 560, 320)
  redGlow.addColorStop(0, 'rgba(255,31,56,0.18)')
  redGlow.addColorStop(1, 'transparent')
  ctx.fillStyle = redGlow
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  // Subtle circuit grid
  ctx.strokeStyle = 'rgba(130,170,220,0.06)'
  ctx.lineWidth = 1
  for (let x = 0; x < CARD_W; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CARD_H); ctx.stroke()
  }
  for (let y = 0; y < CARD_H; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CARD_W, y); ctx.stroke()
  }

  // Dual cyber trim lines
  const topTrim = ctx.createLinearGradient(0, 0, CARD_W, 0)
  topTrim.addColorStop(0, '#ff1f38')
  topTrim.addColorStop(0.5, '#1b7eff')
  topTrim.addColorStop(1, '#ff1f38')
  ctx.fillStyle = topTrim
  ctx.fillRect(0, 0, CARD_W, 9)
  ctx.fillRect(0, CARD_H - 7, CARD_W, 7)

  // Metallic silver inner frame & corner brackets
  ctx.strokeStyle = 'rgba(200,214,232,0.24)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(26, 26, CARD_W - 52, CARD_H - 52)
  drawCornerBrackets(ctx, 26, 26, CARD_W - 52, CARD_H - 52, 22, '#ff1f38')

  // Header: Spider emblem + SALTICOR + THE CYBER SPIDER
  drawSpiderEmblem(ctx, 84, 82, 0.72)
  ctx.fillStyle = '#f4f7fc'
  ctx.font = '800 38px sans-serif'
  ctx.fillText('SALTI', 130, 86)
  ctx.fillStyle = '#ff1f38'
  ctx.fillText('COR', 240, 86)
  ctx.fillStyle = '#99abc4'
  ctx.font = '600 12px monospace'
  ctx.fillText('THE CYBER SPIDER  ·  OFFICIAL IDENTITY CARD', 130, 108)

  // Status badge (top right)
  const st = (member.status ?? 'PENDING').toUpperCase()
  const isActive = st === 'ACTIVE'
  ctx.fillStyle = isActive ? 'rgba(60,216,159,0.14)' : 'rgba(255,31,56,0.15)'
  ctx.strokeStyle = isActive ? '#3cd89f' : '#ff475c'
  ctx.lineWidth = 1.8
  ctx.fillRect(CARD_W - 210, 54, 152, 38)
  ctx.strokeRect(CARD_W - 210, 54, 152, 38)
  ctx.fillStyle = isActive ? '#7ff0c6' : '#ff8c99'
  ctx.font = '700 13px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(isActive ? '● ACTIVE' : st, CARD_W - 134, 78)
  ctx.textAlign = 'left'

  // Member photo frame (aspect-preserving cover crop, never distorted)
  const px = 56
  const py = 160
  const pw = 240
  const ph = 300
  ctx.fillStyle = '#0c1526'
  ctx.fillRect(px, py, pw, ph)
  const photo = member.avatar_url ? await loadSafeImage(member.avatar_url) : null
  if (photo) {
    const imgRatio = photo.naturalWidth / Math.max(1, photo.naturalHeight)
    const boxRatio = pw / ph
    let sx = 0
    let sy = 0
    let sw = photo.naturalWidth
    let sh = photo.naturalHeight
    if (imgRatio > boxRatio) {
      sw = photo.naturalHeight * boxRatio
      sx = (photo.naturalWidth - sw) / 2
    } else {
      sh = photo.naturalWidth / boxRatio
      sy = Math.max(0, (photo.naturalHeight - sh) * 0.18)
    }
    ctx.drawImage(photo, sx, sy, sw, sh, px, py, pw, ph)
  } else {
    ctx.fillStyle = '#5f728f'
    ctx.font = '700 54px monospace'
    ctx.textAlign = 'center'
    const initials = member.full_name
      .split(' ')
      .map(p => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    ctx.fillText(initials, px + pw / 2, py + ph / 2 + 18)
    ctx.textAlign = 'left'
  }
  ctx.strokeStyle = 'rgba(200,214,232,0.5)'
  ctx.lineWidth = 2
  ctx.strokeRect(px, py, pw, ph)
  drawCornerBrackets(ctx, px - 5, py - 5, pw + 10, ph + 10, 16, '#1b7eff')

  // Member details column
  const tx = 332
  ctx.fillStyle = '#5ea5ff'
  ctx.font = '600 13px monospace'
  ctx.fillText('MEMBER NAME', tx, 192)
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 36px sans-serif'
  const cleanName = member.full_name.length > 22 ? `${member.full_name.slice(0, 21)}…` : member.full_name
  ctx.fillText(cleanName, tx, 236)

  ctx.fillStyle = '#ff5a6d'
  ctx.font = '700 20px sans-serif'
  ctx.fillText(member.designation, tx, 274)

  // Hairline divider
  ctx.strokeStyle = 'rgba(168,187,214,0.22)'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(tx, 300); ctx.lineTo(CARD_W - 270, 300); ctx.stroke()

  ctx.fillStyle = '#8294ae'
  ctx.font = '600 12px monospace'
  ctx.fillText('PERMANENT MEMBER ID', tx, 336)
  ctx.fillText('DEPARTMENT', tx, 404)

  ctx.fillStyle = '#eef3fa'
  ctx.font = '700 23px monospace'
  ctx.fillText(member.member_id, tx, 366)
  ctx.font = '600 18px sans-serif'
  ctx.fillText((member.department || 'Technology').slice(0, 28), tx, 434)

  // Direct verification QR code (no manual ID entry!)
  const qrData = await QRCode.toDataURL(member.verify_url, {
    width: 260,
    margin: 1,
    color: { dark: '#04060b', light: '#ffffff' },
  })
  const qrImg = await loadSafeImage(qrData)
  const qx = CARD_W - 244
  const qy = 224
  const qs = 186
  if (qrImg) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(qx, qy, qs, qs)
    ctx.drawImage(qrImg, qx + 8, qy + 8, qs - 16, qs - 16)
    ctx.strokeStyle = '#1b7eff'
    ctx.lineWidth = 2.5
    ctx.strokeRect(qx, qy, qs, qs)
  }
  ctx.fillStyle = '#a9bbd4'
  ctx.font = '600 11px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('DIRECT QR VERIFY', qx + qs / 2, qy + qs + 24)
  ctx.textAlign = 'left'

  // Footer band
  ctx.strokeStyle = 'rgba(168,187,214,0.16)'
  ctx.beginPath(); ctx.moveTo(56, 530); ctx.lineTo(CARD_W - 56, 530); ctx.stroke()
  ctx.fillStyle = '#97a9c4'
  ctx.font = '600 13px monospace'
  ctx.fillText('FIVE MINDS. ONE WEB. ZERO LIMITS.', 56, 568)
  ctx.fillStyle = '#5ea5ff'
  ctx.textAlign = 'right'
  ctx.fillText('SALTICOR · BHUBANESWAR, IN', CARD_W - 56, 568)
  ctx.textAlign = 'left'
}

function drawCardBack(canvas: HTMLCanvasElement, member: IdCardSubject) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = CARD_W
  canvas.height = CARD_H

  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#04060c')
  bg.addColorStop(0.55, '#091224')
  bg.addColorStop(1, '#140610')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  ctx.fillStyle = '#ff1f38'
  ctx.fillRect(0, 0, CARD_W, 9)
  ctx.fillStyle = '#1b7eff'
  ctx.fillRect(0, CARD_H - 7, CARD_W, 7)

  ctx.strokeStyle = 'rgba(200,214,232,0.22)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(26, 26, CARD_W - 52, CARD_H - 52)
  drawCornerBrackets(ctx, 26, 26, CARD_W - 52, CARD_H - 52, 22, '#1b7eff')

  // Subtle centered spider emblem watermark
  ctx.save()
  ctx.globalAlpha = 0.12
  drawSpiderEmblem(ctx, CARD_W / 2, CARD_H / 2 + 10, 3.2)
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#f3f6fb'
  ctx.font = '800 44px sans-serif'
  ctx.fillText('SALTICOR', CARD_W / 2, 114)
  ctx.fillStyle = '#ff475c'
  ctx.font = '600 15px monospace'
  ctx.fillText('FIVE MINDS. ONE WEB. ZERO LIMITS.', CARD_W / 2, 148)
  ctx.textAlign = 'left'

  ctx.strokeStyle = 'rgba(168,187,214,0.22)'
  ctx.beginPath(); ctx.moveTo(86, 184); ctx.lineTo(CARD_W - 86, 184); ctx.stroke()

  ctx.fillStyle = '#5ea5ff'
  ctx.font = '700 14px monospace'
  ctx.fillText('VERIFICATION INSTRUCTIONS', 86, 232)
  ctx.fillStyle = '#c8d4e5'
  ctx.font = '400 17px sans-serif'
  ctx.fillText('• Scan the front QR code with any mobile camera to open the live verification page.', 86, 270)
  ctx.fillText('• No manual code entry is required. Only ACTIVE cards indicate approved membership.', 86, 304)
  ctx.fillText('• Suspended or revoked credentials are invalidated immediately in real time.', 86, 338)

  ctx.fillStyle = '#5ea5ff'
  ctx.font = '700 14px monospace'
  ctx.fillText('ORGANIZATION DETAILS', 86, 404)
  ctx.fillStyle = '#aebcd0'
  ctx.font = '400 16px sans-serif'
  ctx.fillText('SALTICOR — The Cyber Spider · Bhubaneswar, Odisha, India', 86, 438)
  ctx.fillText(`Official Website: ${OFFICIAL_SITE}`, 86, 468)

  // Issue date & Authorized signature area
  ctx.fillStyle = '#8294ae'
  ctx.font = '600 12px monospace'
  ctx.fillText('ISSUE DATE', 86, 530)
  ctx.fillStyle = '#eef3fa'
  ctx.font = '700 18px monospace'
  ctx.fillText(member.issue_date || new Date().toISOString().slice(0, 10), 86, 558)

  ctx.strokeStyle = 'rgba(200,214,232,0.45)'
  ctx.beginPath(); ctx.moveTo(CARD_W - 310, 540); ctx.lineTo(CARD_W - 86, 540); ctx.stroke()
  ctx.fillStyle = '#9aaabe'
  ctx.font = '600 11px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('AUTHORIZED SIGNATURE · FOUNDER', CARD_W - 198, 562)
  ctx.textAlign = 'left'
}

export function IdCardStudio({
  member,
  onIssued,
}: {
  member: IdCardSubject
  onIssued?: (mode: 'digital_pdf' | 'physical_pvc') => void
}) {
  const frontRef = useRef<HTMLCanvasElement | null>(null)
  const backRef = useRef<HTMLCanvasElement | null>(null)
  const [side, setSide] = useState<'front' | 'back'>('front')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (frontRef.current) void drawCardFront(frontRef.current, member)
    if (backRef.current) drawCardBack(backRef.current, member)
  }, [member])

  const exportPdf = async (mode: 'digital_pdf' | 'physical_pvc') => {
    if (!frontRef.current || !backRef.current) return
    setBusy(true)
    await drawCardFront(frontRef.current, member)
    drawCardBack(backRef.current, member)

    const frontImg = frontRef.current.toDataURL('image/png', 1.0)
    const backImg = backRef.current.toDataURL('image/png', 1.0)

    if (mode === 'digital_pdf') {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CR80_W_MM, CR80_H_MM] })
      pdf.addImage(frontImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.addPage([CR80_W_MM, CR80_H_MM], 'landscape')
      pdf.addImage(backImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.save(`${member.member_id}-digital-id-card.pdf`)
    } else {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      pdf.setFontSize(12)
      pdf.text(`SALTICOR — Print-Ready CR80 PVC Sheet (300 DPI) · ${member.member_id}`, 20, 22)
      pdf.setFontSize(9)
      pdf.text('Cut along crop marks. Exact dimensions: 85.6 mm × 54.0 mm (100% scale, no fit-to-page).', 20, 29)
      const x = 62
      const drawMarks = (yTop: number) => {
        pdf.setDrawColor(100, 100, 100)
        pdf.setLineWidth(0.2)
        const m = 4
        pdf.line(x - m - 2, yTop, x - 2, yTop)
        pdf.line(x, yTop - m - 2, x, yTop - 2)
        pdf.line(x + CR80_W_MM + 2, yTop, x + CR80_W_MM + m + 2, yTop)
        pdf.line(x + CR80_W_MM, yTop - m - 2, x + CR80_W_MM, yTop - 2)
        pdf.line(x - m - 2, yTop + CR80_H_MM, x - 2, yTop + CR80_H_MM)
        pdf.line(x, yTop + CR80_H_MM + 2, x, yTop + CR80_H_MM + m + 2)
        pdf.line(x + CR80_W_MM + 2, yTop + CR80_H_MM, x + CR80_W_MM + m + 2, yTop + CR80_H_MM)
        pdf.line(x + CR80_W_MM, yTop + CR80_H_MM + 2, x + CR80_W_MM, yTop + CR80_H_MM + m + 2)
      }
      pdf.setFontSize(8)
      pdf.text('FRONT', x, 46)
      pdf.addImage(frontImg, 'PNG', x, 50, CR80_W_MM, CR80_H_MM)
      drawMarks(50)
      pdf.text('BACK', x, 128)
      pdf.addImage(backImg, 'PNG', x, 132, CR80_W_MM, CR80_H_MM)
      drawMarks(132)
      pdf.save(`${member.member_id}-pvc-print-ready-cr80.pdf`)
    }
    setBusy(false)
    onIssued?.(mode)
  }

  return (
    <div className="id-studio">
      <div className="id-studio-preview">
        <canvas
          ref={frontRef}
          className="id-card-canvas"
          style={{ display: side === 'front' ? 'block' : 'none' }}
          aria-label={`Front of ${member.full_name} CR80 membership card`}
        />
        <canvas
          ref={backRef}
          className="id-card-canvas"
          style={{ display: side === 'back' ? 'block' : 'none' }}
          aria-label={`Back of ${member.full_name} CR80 membership card`}
        />
      </div>

      <div className="id-studio-controls">
        <div className="id-studio-meta">
          <ShieldCheck size={16} />
          <span>CR80 PVC · 85.6 × 54.0 mm · 300 DPI · Direct QR URL</span>
        </div>
        <div className="id-studio-actions">
          <button
            type="button"
            className="button button-small button-outline"
            onClick={() => setSide(side === 'front' ? 'back' : 'front')}
          >
            <RotateCw size={14} /> Show {side === 'front' ? 'Back' : 'Front'}
          </button>
          <button
            type="button"
            disabled={busy}
            className="button button-small button-blue"
            onClick={() => void exportPdf('digital_pdf')}
          >
            <Download size={14} /> {busy ? 'Exporting…' : 'Digital PDF'}
          </button>
          <button
            type="button"
            disabled={busy}
            className="button button-small button-red"
            onClick={() => void exportPdf('physical_pvc')}
          >
            <Printer size={14} /> Print-Ready PVC PDF
          </button>
        </div>
      </div>
    </div>
  )
}

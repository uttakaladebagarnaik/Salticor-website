import { useEffect, useRef, useState } from 'react'
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { Download, Printer, RotateCw, ShieldCheck } from 'lucide-react'

export type IdCardSubject = {
  member_id: string
  full_name: string
  designation: string
  department?: string | null
  avatar_url?: string | null
  issue_date?: string | null
  verify_url: string
  status?: string
}

// CR80 physical dimensions: 85.6 mm x 54.0 mm at 300 DPI = 1011 x 638 px
const CR80_W_MM = 85.6
const CR80_H_MM = 54.0
const CARD_W = 1011
const CARD_H = 638

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

async function drawCardFront(canvas: HTMLCanvasElement, member: IdCardSubject) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = CARD_W
  canvas.height = CARD_H

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#04070e')
  bg.addColorStop(0.58, '#0a1222')
  bg.addColorStop(1, '#180710')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  // Subtle tech grid
  ctx.strokeStyle = 'rgba(27,126,255,0.08)'
  ctx.lineWidth = 1
  for (let x = 0; x < CARD_W; x += 44) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, CARD_H)
    ctx.stroke()
  }
  for (let y = 0; y < CARD_H; y += 44) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(CARD_W, y)
    ctx.stroke()
  }

  // Top & bottom accent bars
  const topBar = ctx.createLinearGradient(0, 0, CARD_W, 0)
  topBar.addColorStop(0, '#ff1f38')
  topBar.addColorStop(0.55, '#1b7eff')
  topBar.addColorStop(1, '#ff1f38')
  ctx.fillStyle = topBar
  ctx.fillRect(0, 0, CARD_W, 10)
  ctx.fillRect(0, CARD_H - 8, CARD_W, 8)

  // Safe inner border
  ctx.strokeStyle = 'rgba(255,31,56,0.34)'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48)

  // Brand lockup
  ctx.fillStyle = '#f4f7fc'
  ctx.font = '800 42px sans-serif'
  ctx.fillText('SALTI', 56, 86)
  ctx.fillStyle = '#ff1f38'
  ctx.fillText('COR', 176, 86)

  ctx.fillStyle = '#97a7bf'
  ctx.font = '600 13px monospace'
  ctx.fillText('THE CYBER SPIDER  ·  OFFICIAL MEMBER ID', 56, 112)

  // Status pill
  const active = (member.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE'
  ctx.fillStyle = active ? 'rgba(60,216,159,0.16)' : 'rgba(255,31,56,0.18)'
  ctx.strokeStyle = active ? '#3cd89f' : '#ff1f38'
  ctx.lineWidth = 2
  ctx.fillRect(CARD_W - 210, 52, 154, 40)
  ctx.strokeRect(CARD_W - 210, 52, 154, 40)
  ctx.fillStyle = active ? '#79ebc0' : '#ff7b8a'
  ctx.font = '700 15px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(active ? '● ACTIVE' : (member.status ?? 'PENDING').toUpperCase(), CARD_W - 133, 78)
  ctx.textAlign = 'left'

  // Member photo (cover-cropped, never distorted)
  const px = 56
  const py = 156
  const pw = 236
  const ph = 290
  ctx.fillStyle = '#0f182a'
  ctx.fillRect(px, py, pw, ph)
  if (member.avatar_url) {
    const img = await loadImage(member.avatar_url)
    if (img) {
      const imgRatio = img.width / img.height
      const boxRatio = pw / ph
      let sx = 0
      let sy = 0
      let sw = img.width
      let sh = img.height
      if (imgRatio > boxRatio) {
        sw = img.height * boxRatio
        sx = (img.width - sw) / 2
      } else {
        sh = img.width / boxRatio
        sy = Math.max(0, (img.height - sh) * 0.2)
      }
      ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph)
    }
  } else {
    ctx.fillStyle = '#6f819c'
    ctx.font = '700 44px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(member.full_name.slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2 + 14)
    ctx.textAlign = 'left'
  }
  ctx.strokeStyle = '#ff1f38'
  ctx.lineWidth = 3
  ctx.strokeRect(px, py, pw, ph)

  // Member identity text
  const tx = 328
  ctx.fillStyle = '#5ea5ff'
  ctx.font = '600 15px monospace'
  ctx.fillText('MEMBER NAME', tx, 186)

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 38px sans-serif'
  const displayName = member.full_name.length > 22 ? `${member.full_name.slice(0, 21)}…` : member.full_name
  ctx.fillText(displayName, tx, 232)

  ctx.fillStyle = '#ff5a6d'
  ctx.font = '600 22px sans-serif'
  ctx.fillText(member.designation, tx, 272)

  // Metadata rows
  ctx.fillStyle = '#8b9cb5'
  ctx.font = '600 13px monospace'
  ctx.fillText('MEMBER ID', tx, 330)
  ctx.fillText('DEPARTMENT', tx, 392)
  ctx.fillText('ISSUE DATE', tx, 454)

  ctx.fillStyle = '#eef3fa'
  ctx.font = '700 22px monospace'
  ctx.fillText(member.member_id, tx, 358)
  ctx.font = '600 18px sans-serif'
  ctx.fillText((member.department || 'Technology').slice(0, 28), tx, 420)
  ctx.font = '600 18px monospace'
  ctx.fillText(member.issue_date || new Date().toISOString().slice(0, 10), tx, 482)

  // Real scannable QR code on the right
  const qrDataUrl = await QRCode.toDataURL(member.verify_url, {
    width: 240,
    margin: 1,
    color: { dark: '#04060b', light: '#ffffff' },
  })
  const qrImg = await loadImage(qrDataUrl)
  if (qrImg) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(CARD_W - 246, 250, 190, 190)
    ctx.drawImage(qrImg, CARD_W - 238, 258, 174, 174)
    ctx.strokeStyle = '#1b7eff'
    ctx.lineWidth = 3
    ctx.strokeRect(CARD_W - 246, 250, 190, 190)
  }
  ctx.fillStyle = '#9db0c9'
  ctx.font = '600 12px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('SCAN TO VERIFY', CARD_W - 151, 468)
  ctx.textAlign = 'left'

  // Footer motto
  ctx.fillStyle = '#7e90aa'
  ctx.font = '600 14px monospace'
  ctx.fillText('FIVE MINDS. ONE WEB. ZERO LIMITS.', 56, 568)
  ctx.fillStyle = '#5ea5ff'
  ctx.textAlign = 'right'
  ctx.fillText('CR80 · 85.6 × 54 MM', CARD_W - 56, 568)
  ctx.textAlign = 'left'
}

function drawCardBack(canvas: HTMLCanvasElement, member: IdCardSubject) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = CARD_W
  canvas.height = CARD_H

  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#04060c')
  bg.addColorStop(0.5, '#091120')
  bg.addColorStop(1, '#130710')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  ctx.fillStyle = '#ff1f38'
  ctx.fillRect(0, 0, CARD_W, 10)
  ctx.fillStyle = '#1b7eff'
  ctx.fillRect(0, CARD_H - 8, CARD_W, 8)

  ctx.strokeStyle = 'rgba(27,126,255,0.32)'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48)

  // Center watermark wordmark
  ctx.fillStyle = '#f3f6fb'
  ctx.textAlign = 'center'
  ctx.font = '800 50px sans-serif'
  ctx.fillText('SALTICOR', CARD_W / 2, 130)
  ctx.fillStyle = '#ff475c'
  ctx.font = '600 16px monospace'
  ctx.fillText('FIVE MINDS. ONE WEB. ZERO LIMITS.', CARD_W / 2, 168)

  ctx.strokeStyle = 'rgba(168,187,214,0.22)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(110, 206)
  ctx.lineTo(CARD_W - 110, 206)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = '#5ea5ff'
  ctx.font = '700 15px monospace'
  ctx.fillText('VERIFICATION INSTRUCTIONS', 86, 256)

  ctx.fillStyle = '#c5d1e2'
  ctx.font = '400 17px sans-serif'
  ctx.fillText('1. Scan the personal QR code on the front side with any mobile camera.', 86, 294)
  ctx.fillText('2. Confirm the secure SALTICOR verification badge and ACTIVE status.', 86, 326)
  ctx.fillText('3. Suspended or revoked cards are never valid for organizational access.', 86, 358)

  ctx.fillStyle = '#5ea5ff'
  ctx.font = '700 15px monospace'
  ctx.fillText('MEMBERSHIP TERMS', 86, 424)
  ctx.fillStyle = '#9aaabe'
  ctx.font = '400 15px sans-serif'
  ctx.fillText('This credential remains the property of SALTICOR — The Cyber Spider.', 86, 456)
  ctx.fillText('It is non-transferable and must be surrendered upon revocation.', 86, 484)

  ctx.fillStyle = '#eef3fa'
  ctx.font = '600 15px monospace'
  ctx.fillText(`REF: ${member.member_id}`, 86, 558)
  ctx.fillStyle = '#5ea5ff'
  ctx.textAlign = 'right'
  ctx.fillText('BHUBANESWAR · ODISHA · INDIA', CARD_W - 86, 558)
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
      // A4 print-ready sheet with CR80 exact scale + crop marks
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
          <span>Standard CR80 · 85.6 × 54.0 mm · 300 DPI Export</span>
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

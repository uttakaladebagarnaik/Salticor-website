import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { Copy, Download, Eraser, Image as ImageIcon, Printer, RotateCw, Save, ShieldCheck, Trash2, Upload } from 'lucide-react'

export type IdCardSubject = {
  member_id: string
  full_name: string
  designation: string
  department?: string | null
  institution?: string | null
  avatar_url?: string | null
  issue_date?: string | null
  member_since?: string | null
  access_level?: string | null
  verify_url: string
  status?: string
}

type ThemeKey = 'dark_command' | 'obsidian' | 'crimson' | 'electric' | 'steel'
type FontKey = 'sans-serif' | 'monospace' | 'Georgia, serif'
type DraggableId = 'photo' | 'details' | 'qr'

type CardLayout = {
  theme: ThemeKey
  accent: string
  font: FontKey
  nameSize: number
  photoZoom: number
  photoOffsetX: number
  photoOffsetY: number
  photoPos: { x: number; y: number; w: number; h: number }
  detailsPos: { x: number; y: number }
  qrPos: { x: number; y: number; size: number }
  backQrSize: number
  sigPos: { x: number; y: number; w: number; h: number }
  motto: string
  secondaryPhrase: string
  website: string
  showGrid: boolean
}

type SavedTemplate = { name: string; layout: CardLayout }

const CR80_W_MM = 85.6
const CR80_H_MM = 54.0
const CARD_W = 1011
const CARD_H = 638
const TEMPLATE_KEY = 'salticor_id_templates_v3'
export const OFFICIAL_HOMEPAGE_URL = 'https://salticor-website.uttakaladeba-codes.workers.dev/'

const DARK_COMMAND_BG = '/assets/visuals/dark-command-bg.jpg'

const THEMES: Record<ThemeKey, { label: string; c1: string; c2: string; c3: string; accent: string; bgImage?: string }> = {
  dark_command: {
    label: 'DARK COMMAND — CYBER SPIDER',
    c1: '#04060b',
    c2: '#070d1a',
    c3: '#04060b',
    accent: '#ff1f38',
    bgImage: DARK_COMMAND_BG,
  },
  obsidian: { label: 'Cyber Obsidian', c1: '#04060c', c2: '#081226', c3: '#120612', accent: '#ff1f38' },
  crimson: { label: 'Crimson Command', c1: '#0b0306', c2: '#1b070e', c3: '#060a16', accent: '#ff2b44' },
  electric: { label: 'Electric Grid', c1: '#030812', c2: '#091f3d', c3: '#04060c', accent: '#1b7eff' },
  steel: { label: 'Steel Silver', c1: '#090d14', c2: '#182130', c3: '#0b0f18', accent: '#c8d6e8' },
}

const DEFAULT_LAYOUT: CardLayout = {
  theme: 'obsidian',
  accent: '#ff1f38',
  font: 'sans-serif',
  nameSize: 34,
  photoZoom: 1,
  photoOffsetX: 0,
  photoOffsetY: 0,
  photoPos: { x: 54, y: 156, w: 232, h: 292 },
  detailsPos: { x: 320, y: 186 },
  qrPos: { x: 766, y: 218, size: 186 },
  backQrSize: 164,
  sigPos: { x: 688, y: 454, w: 234, h: 60 },
  motto: 'FIVE MINDS. ONE WEB. ZERO LIMITS.',
  secondaryPhrase: 'WE LEARN TOGETHER. WE BUILD TOGETHER. WE WIN TOGETHER.',
  website: OFFICIAL_HOMEPAGE_URL,
  showGrid: true,
}

async function loadSafeImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null
  if (src.startsWith('data:')) {
    return new Promise(resolve => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => resolve(null)
      el.src = src
    })
  }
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
    // Fallback to direct Image element
  } finally {
    if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl!), 4000)
  }
  return new Promise(resolve => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = () => resolve(null)
    el.src = src
  })
}

function drawSpiderEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, accent: string) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  ctx.strokeStyle = '#eef3fa'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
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
  ctx.fillStyle = '#0d1422'
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-10, -10); ctx.lineTo(-12, 4); ctx.lineTo(0, 16); ctx.lineTo(12, 4); ctx.lineTo(10, -10); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-11, 20); ctx.lineTo(-8, 32); ctx.lineTo(0, 38); ctx.lineTo(8, 32); ctx.lineTo(11, 20); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = accent
  ctx.lineWidth = 2.6
  ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(0, 4); ctx.lineTo(6, -1); ctx.stroke()
  ctx.fillStyle = accent
  ctx.beginPath(); ctx.arc(-4, -8, 2.2, 0, Math.PI * 2); ctx.arc(4, -8, 2.2, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function drawWebCircuit(ctx: CanvasRenderingContext2D, cx: number, cy: number, rings: number) {
  ctx.save()
  ctx.strokeStyle = 'rgba(27,126,255,0.08)'
  ctx.lineWidth = 1
  for (let r = 1; r <= rings; r++) {
    ctx.beginPath()
    const radius = r * 85
    for (let i = 0; i <= 8; i++) {
      const a = (Math.PI * 2 * i) / 8
      const x = cx + Math.cos(a) * radius
      const y = cy + Math.sin(a) * radius
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(a) * rings * 95, cy + Math.sin(a) * rings * 95)
    ctx.stroke()
  }
  ctx.restore()
}

function drawBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = 2.8
  ctx.beginPath()
  ctx.moveTo(x, y + s); ctx.lineTo(x, y); ctx.lineTo(x + s, y)
  ctx.moveTo(x + w - s, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + s)
  ctx.moveTo(x, y + h - s); ctx.lineTo(x, y + h); ctx.lineTo(x + s, y + h)
  ctx.moveTo(x + w - s, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - s)
  ctx.stroke()
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

export function IdCardStudio({
  member,
  readOnly = false,
  onIssued,
}: {
  member: IdCardSubject
  readOnly?: boolean
  onIssued?: (mode: 'digital_pdf' | 'physical_pvc') => void
}) {
  const frontRef = useRef<HTMLCanvasElement | null>(null)
  const backRef = useRef<HTMLCanvasElement | null>(null)
  const sigPadRef = useRef<HTMLCanvasElement | null>(null)
  const dragState = useRef<{ id: DraggableId; dx: number; dy: number } | null>(null)
  const drawingSig = useRef(false)

  const [side, setSide] = useState<'front' | 'back'>('front')
  const [layout, setLayout] = useState<CardLayout>(() => {
    try {
      const saved = localStorage.getItem(TEMPLATE_KEY)
      const list = saved ? (JSON.parse(saved) as SavedTemplate[]) : []
      return list[0]?.layout ?? DEFAULT_LAYOUT
    } catch {
      return DEFAULT_LAYOUT
    }
  })
  const [fields, setFields] = useState({
    full_name: member.full_name,
    designation: member.designation,
    department: member.department ?? 'Technology',
    member_id: member.member_id,
    issue_date: member.issue_date ?? new Date().toISOString().slice(0, 10),
    member_since: member.member_since ?? (member.issue_date ? member.issue_date.slice(0, 4) : String(new Date().getFullYear())),
  })
  const [photoSrc, setPhotoSrc] = useState<string>(member.avatar_url ?? '')
  const [logoSrc, setLogoSrc] = useState<string>('')
  const [bgSrc, setBgSrc] = useState<string>('')
  const [sigSrc, setSigSrc] = useState<string>('')
  const [templates, setTemplates] = useState<SavedTemplate[]>(() => {
    try {
      const raw = localStorage.getItem(TEMPLATE_KEY)
      return raw ? (JSON.parse(raw) as SavedTemplate[]) : []
    } catch {
      return []
    }
  })
  const [templateName, setTemplateName] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setFields({
      full_name: member.full_name,
      designation: member.designation,
      department: member.department ?? 'Technology',
      member_id: member.member_id,
      issue_date: member.issue_date ?? new Date().toISOString().slice(0, 10),
      member_since: member.member_since ?? (member.issue_date ? member.issue_date.slice(0, 4) : String(new Date().getFullYear())),
    })
    setPhotoSrc(member.avatar_url ?? '')
  }, [member.member_id, member.full_name, member.designation, member.department, member.issue_date, member.member_since, member.avatar_url])

  const renderFront = async (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = CARD_W
    canvas.height = CARD_H
    const t = THEMES[layout.theme]

    // Midnight obsidian & deep navy base
    const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
    bg.addColorStop(0, t.c1); bg.addColorStop(0.5, t.c2); bg.addColorStop(1, t.c3)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, CARD_W, CARD_H)

    // Reusable template background asset (e.g. DARK COMMAND — CYBER SPIDER)
    const activeBg = bgSrc || t.bgImage || ''
    if (activeBg) {
      const bgImg = await loadSafeImage(activeBg)
      if (bgImg) {
        ctx.save()
        ctx.globalAlpha = bgSrc ? 0.35 : 0.96
        const ir = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight)
        const cr = CARD_W / CARD_H
        let dw = CARD_W, dh = CARD_H, dx = 0, dy = 0
        if (ir > cr) { dw = CARD_H * ir; dx = (CARD_W - dw) / 2 } else { dh = CARD_W / ir; dy = (CARD_H - dh) / 2 }
        ctx.drawImage(bgImg, dx, dy, dw, dh)
        ctx.restore()
      }
    }

    if (!t.bgImage) {
      // Holographic corner glow for procedural themes
      const blueGlow = ctx.createRadialGradient(840, 120, 20, 840, 120, 320)
      blueGlow.addColorStop(0, 'rgba(27,126,255,0.22)'); blueGlow.addColorStop(1, 'transparent')
      ctx.fillStyle = blueGlow; ctx.fillRect(0, 0, CARD_W, CARD_H)

      if (layout.showGrid) drawWebCircuit(ctx, 860, 300, 5)

      // Dual edge accent bars
      const trim = ctx.createLinearGradient(0, 0, CARD_W, 0)
      trim.addColorStop(0, layout.accent); trim.addColorStop(0.5, '#1b7eff'); trim.addColorStop(1, layout.accent)
      ctx.fillStyle = trim
      ctx.fillRect(0, 0, CARD_W, 9)
      ctx.fillRect(0, CARD_H - 7, CARD_W, 7)

      // Metallic silver bevel border + corner markers
      ctx.strokeStyle = 'rgba(204,218,236,0.26)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48)
      drawBrackets(ctx, 24, 24, CARD_W - 48, CARD_H - 48, 22, layout.accent)
    } else {
      // Subtle translucent dark scrim in center for ultra-readable text over Dark Command
      const scrim = ctx.createRadialGradient(505, 310, 80, 505, 310, 380)
      scrim.addColorStop(0, 'rgba(4,6,11,0.52)')
      scrim.addColorStop(1, 'rgba(4,6,11,0.08)')
      ctx.fillStyle = scrim
      ctx.fillRect(0, 0, CARD_W, CARD_H)
    }

    // Security microtext strip
    ctx.fillStyle = 'rgba(160,185,220,0.28)'
    ctx.font = '600 8px monospace'
    ctx.fillText('SALTICOR // CYBER-SPIDER // AUTHENTICATED ACCESS CREDENTIAL // CR80-300DPI // NON-TRANSFERABLE', 44, 42)

    // Logo / Spider emblem + Branding
    if (logoSrc) {
      const lImg = await loadSafeImage(logoSrc)
      if (lImg) ctx.drawImage(lImg, 52, 54, 58, 58)
    } else {
      drawSpiderEmblem(ctx, 82, 84, 0.72, layout.accent)
    }
    ctx.fillStyle = '#f4f7fc'
    ctx.font = `800 37px ${layout.font}`
    ctx.fillText('SALTI', 128, 88)
    ctx.fillStyle = layout.accent
    ctx.fillText('COR', 238, 88)
    ctx.fillStyle = '#9db0cb'
    ctx.font = '600 12px monospace'
    ctx.fillText('THE CYBER SPIDER  ·  MEMBER VERIFICATION', 128, 110)

    // Live status pill
    const st = (member.status ?? 'PENDING').toUpperCase()
    const isActive = st === 'ACTIVE'
    ctx.fillStyle = isActive ? 'rgba(60,216,159,0.14)' : 'rgba(255,31,56,0.16)'
    ctx.strokeStyle = isActive ? '#3cd89f' : '#ff475c'
    ctx.lineWidth = 1.8
    ctx.fillRect(CARD_W - 210, 56, 154, 38)
    ctx.strokeRect(CARD_W - 210, 56, 154, 38)
    ctx.fillStyle = isActive ? '#7ff0c6' : '#ff8c99'
    ctx.font = '700 13px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(isActive ? '● ACTIVE' : st, CARD_W - 133, 80)
    ctx.textAlign = 'left'

    // Member Photo
    const { x: px, y: py, w: pw, h: ph } = layout.photoPos
    ctx.save()
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip()
    ctx.fillStyle = '#0c1526'
    ctx.fillRect(px, py, pw, ph)
    const img = photoSrc ? await loadSafeImage(photoSrc) : null
    if (img) {
      const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight)
      const boxRatio = pw / ph
      let dw = pw
      let dh = ph
      if (imgRatio > boxRatio) {
        dh = ph * layout.photoZoom; dw = dh * imgRatio
      } else {
        dw = pw * layout.photoZoom; dh = dw / imgRatio
      }
      ctx.drawImage(img, px + (pw - dw) / 2 + layout.photoOffsetX, py + (ph - dh) / 2 + layout.photoOffsetY, dw, dh)
    } else {
      ctx.fillStyle = '#627692'; ctx.font = '700 50px monospace'; ctx.textAlign = 'center'
      ctx.fillText(fields.full_name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2 + 16)
      ctx.textAlign = 'left'
    }
    ctx.restore()
    ctx.strokeStyle = 'rgba(204,218,236,0.52)'
    ctx.lineWidth = 2
    ctx.strokeRect(px, py, pw, ph)
    drawBrackets(ctx, px - 5, py - 5, pw + 10, ph + 10, 14, '#1b7eff')

    // Personal Details Block
    const { x: tx, y: ty } = layout.detailsPos
    ctx.fillStyle = '#5ea5ff'; ctx.font = '600 12px monospace'
    ctx.fillText('MEMBER NAME', tx, ty)
    ctx.fillStyle = '#ffffff'; ctx.font = `800 ${layout.nameSize}px ${layout.font}`
    ctx.fillText(fields.full_name.slice(0, 24), tx, ty + 40)
    ctx.fillStyle = layout.accent; ctx.font = `700 19px ${layout.font}`
    ctx.fillText(fields.designation, tx, ty + 74)

    ctx.strokeStyle = 'rgba(168,187,214,0.22)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(tx, ty + 96); ctx.lineTo(CARD_W - 266, ty + 96); ctx.stroke()

    ctx.fillStyle = '#8294ae'; ctx.font = '600 11px monospace'
    ctx.fillText('MEMBER ID', tx, ty + 126)
    ctx.fillText('DEPARTMENT', tx, ty + 186)
    ctx.fillText('MEMBER SINCE', tx, ty + 246)

    ctx.fillStyle = '#eef3fa'; ctx.font = '700 22px monospace'
    ctx.fillText(fields.member_id, tx, ty + 153)
    ctx.font = `600 17px ${layout.font}`
    ctx.fillText(fields.department.slice(0, 28), tx, ty + 212)
    ctx.font = '700 17px monospace'
    ctx.fillText(fields.member_since, tx, ty + 272)

    // Optional Access Level — ONLY shown when defined in database
    if (member.access_level) {
      ctx.fillStyle = '#8294ae'; ctx.font = '600 11px monospace'
      ctx.fillText('ACCESS LEVEL', tx + 165, ty + 246)
      ctx.fillStyle = '#5ea5ff'; ctx.font = '700 16px monospace'
      ctx.fillText(member.access_level.toUpperCase(), tx + 165, ty + 272)
    }

    // Individual Member Verification QR (FRONT)
    const { x: qx, y: qy, size: qs } = layout.qrPos
    const verifyQrData = await QRCode.toDataURL(member.verify_url, {
      width: 260,
      margin: 1,
      color: { dark: '#04060b', light: '#ffffff' },
    })
    const verifyQrImg = await loadSafeImage(verifyQrData)
    if (verifyQrImg) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(qx, qy, qs, qs)
      ctx.drawImage(verifyQrImg, qx + 8, qy + 8, qs - 16, qs - 16)
      ctx.strokeStyle = '#1b7eff'; ctx.lineWidth = 2.5
      ctx.strokeRect(qx, qy, qs, qs)
    }
    ctx.fillStyle = '#a9bbd4'; ctx.font = '600 10.5px monospace'; ctx.textAlign = 'center'
    ctx.fillText('VERIFY MEMBER QR', qx + qs / 2, qy + qs + 19)
    ctx.textAlign = 'left'

    // Footer
    ctx.strokeStyle = 'rgba(168,187,214,0.16)'
    ctx.beginPath(); ctx.moveTo(54, 536); ctx.lineTo(CARD_W - 54, 536); ctx.stroke()
    ctx.fillStyle = '#97a9c4'; ctx.font = '600 12.5px monospace'
    ctx.fillText(layout.motto, 54, 570)
    ctx.fillStyle = '#5ea5ff'; ctx.textAlign = 'right'
    ctx.fillText('SALTICOR · BHUBANESWAR, IN', CARD_W - 54, 570)
    ctx.textAlign = 'left'
  }

  const renderBack = async (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = CARD_W
    canvas.height = CARD_H
    const t = THEMES[layout.theme]

    const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
    bg.addColorStop(0, t.c1); bg.addColorStop(0.55, t.c2); bg.addColorStop(1, t.c3)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, CARD_W, CARD_H)

    if (t.bgImage) {
      const bgImg = await loadSafeImage(t.bgImage)
      if (bgImg) {
        ctx.save()
        ctx.globalAlpha = 0.65
        const ir = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight)
        const cr = CARD_W / CARD_H
        let dw = CARD_W, dh = CARD_H, dx = 0, dy = 0
        if (ir > cr) { dw = CARD_H * ir; dx = (CARD_W - dw) / 2 } else { dh = CARD_W / ir; dy = (CARD_H - dh) / 2 }
        ctx.drawImage(bgImg, dx, dy, dw, dh)
        ctx.restore()
        ctx.fillStyle = 'rgba(4,6,11,0.58)'
        ctx.fillRect(0, 0, CARD_W, CARD_H)
      }
    } else {
      if (layout.showGrid) drawWebCircuit(ctx, CARD_W / 2, CARD_H / 2, 5)
      ctx.fillStyle = layout.accent; ctx.fillRect(0, 0, CARD_W, 9)
      ctx.fillStyle = '#1b7eff'; ctx.fillRect(0, CARD_H - 7, CARD_W, 7)
      ctx.strokeStyle = 'rgba(204,218,236,0.24)'; ctx.lineWidth = 1.5
      ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48)
      drawBrackets(ctx, 24, 24, CARD_W - 48, CARD_H - 48, 22, '#1b7eff')
    }

    // Subtle spider watermark
    ctx.save(); ctx.globalAlpha = 0.1; drawSpiderEmblem(ctx, CARD_W / 2, CARD_H / 2 + 12, 3.2, layout.accent); ctx.restore()

    // Large Organization Branding
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f4f7fc'; ctx.font = `800 46px ${layout.font}`
    ctx.fillText('SALTICOR', CARD_W / 2, 108)
    ctx.fillStyle = layout.accent; ctx.font = '600 14px monospace'
    ctx.fillText(layout.motto, CARD_W / 2, 140)
    ctx.textAlign = 'left'

    ctx.strokeStyle = 'rgba(168,187,214,0.22)'
    ctx.beginPath(); ctx.moveTo(64, 168); ctx.lineTo(CARD_W - 64, 168); ctx.stroke()

    // Left column: Org description, verification instructions, validity, issue date
    ctx.fillStyle = '#5ea5ff'; ctx.font = '700 12.5px monospace'
    ctx.fillText('ORGANIZATION', 64, 210)
    ctx.fillStyle = '#c8d4e5'; ctx.font = `400 15px ${layout.font}`
    ctx.fillText('A student-led technology organization driven by curiosity,', 64, 238)
    ctx.fillText('creativity, cybersecurity, AI and collaborative innovation.', 64, 260)

    ctx.fillStyle = '#5ea5ff'; ctx.font = '700 12.5px monospace'
    ctx.fillText('VERIFICATION INSTRUCTIONS', 64, 308)
    ctx.fillStyle = '#b9c8dc'; ctx.font = `400 14.5px ${layout.font}`
    ctx.fillText('• Scan the FRONT QR code to verify this specific member live.', 64, 336)
    ctx.fillText('• Scan the BACK QR code to visit the official SALTICOR website.', 64, 360)

    ctx.fillStyle = '#8294ae'; ctx.font = '600 11px monospace'
    ctx.fillText('OFFICIAL WEBSITE', 64, 412)
    ctx.fillStyle = '#5ea5ff'; ctx.font = '600 13.5px monospace'
    ctx.fillText(layout.website, 64, 434)

    ctx.fillStyle = '#8294ae'; ctx.font = '600 11px monospace'
    ctx.fillText('ISSUE DATE', 64, 480)
    ctx.fillStyle = '#eef3fa'; ctx.font = '700 16px monospace'
    ctx.fillText(fields.issue_date, 64, 504)

    ctx.fillStyle = '#3cd89f'; ctx.font = '600 12px monospace'
    ctx.fillText('Valid while membership status is ACTIVE.', 64, 534)

    // Right column: SEPARATE Website Homepage QR Code + Founder Signature
    const bqs = layout.backQrSize
    const bqx = CARD_W - 64 - bqs
    const bqy = 198
    const siteQrData = await QRCode.toDataURL(OFFICIAL_HOMEPAGE_URL, {
      width: 240,
      margin: 1,
      color: { dark: '#04060b', light: '#ffffff' },
    })
    const siteQrImg = await loadSafeImage(siteQrData)
    if (siteQrImg) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(bqx, bqy, bqs, bqs)
      ctx.drawImage(siteQrImg, bqx + 7, bqy + 7, bqs - 14, bqs - 14)
      ctx.strokeStyle = layout.accent; ctx.lineWidth = 2.2
      ctx.strokeRect(bqx, bqy, bqs, bqs)
    }
    ctx.fillStyle = '#a9bbd4'; ctx.font = '600 10px monospace'; ctx.textAlign = 'center'
    ctx.fillText('OFFICIAL WEBSITE QR', bqx + bqs / 2, bqy + bqs + 18)
    ctx.textAlign = 'left'

    const { x: sx, y: sy, w: sw, h: sh } = layout.sigPos
    if (sigSrc) {
      const sigImg = await loadSafeImage(sigSrc)
      if (sigImg) ctx.drawImage(sigImg, sx, sy, sw, sh)
    }
    ctx.strokeStyle = 'rgba(204,218,236,0.45)'
    ctx.beginPath(); ctx.moveTo(sx, sy + sh + 4); ctx.lineTo(sx + sw, sy + sh + 4); ctx.stroke()
    ctx.fillStyle = '#9aaabe'; ctx.font = '600 10.5px monospace'; ctx.textAlign = 'center'
    ctx.fillText('AUTHORIZED SIGNATURE · FOUNDER', sx + sw / 2, sy + sh + 20)

    // Bottom secondary phrase
    ctx.fillStyle = '#899cb8'; ctx.font = '600 11.5px monospace'
    ctx.fillText(layout.secondaryPhrase, CARD_W / 2, 586)
    ctx.textAlign = 'left'
  }

  useEffect(() => {
    if (frontRef.current) void renderFront(frontRef.current)
    if (backRef.current) void renderBack(backRef.current)
  }, [layout, fields, photoSrc, logoSrc, bgSrc, sigSrc, member.verify_url, member.status, member.access_level])

  const getPt = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * CARD_W, y: ((e.clientY - r.top) / r.height) * CARD_H }
  }

  const onFrontDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (readOnly) return
    const pt = getPt(e)
    const { photoPos, qrPos, detailsPos } = layout
    if (pt.x >= photoPos.x && pt.x <= photoPos.x + photoPos.w && pt.y >= photoPos.y && pt.y <= photoPos.y + photoPos.h) {
      dragState.current = { id: 'photo', dx: pt.x - photoPos.x, dy: pt.y - photoPos.y }
    } else if (pt.x >= qrPos.x && pt.x <= qrPos.x + qrPos.size && pt.y >= qrPos.y && pt.y <= qrPos.y + qrPos.size) {
      dragState.current = { id: 'qr', dx: pt.x - qrPos.x, dy: pt.y - qrPos.y }
    } else if (pt.x >= detailsPos.x && pt.x <= detailsPos.x + 380 && pt.y >= detailsPos.y - 20 && pt.y <= detailsPos.y + 275) {
      dragState.current = { id: 'details', dx: pt.x - detailsPos.x, dy: pt.y - detailsPos.y }
    }
  }

  const onFrontMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (readOnly || !dragState.current) return
    const pt = getPt(e)
    const { id, dx, dy } = dragState.current
    setLayout(prev => {
      if (id === 'photo') return { ...prev, photoPos: { ...prev.photoPos, x: Math.max(28, Math.min(CARD_W - prev.photoPos.w - 28, pt.x - dx)), y: Math.max(124, Math.min(CARD_H - prev.photoPos.h - 28, pt.y - dy)) } }
      if (id === 'qr') return { ...prev, qrPos: { ...prev.qrPos, x: Math.max(28, Math.min(CARD_W - prev.qrPos.size - 28, pt.x - dx)), y: Math.max(124, Math.min(CARD_H - prev.qrPos.size - 40, pt.y - dy)) } }
      if (id === 'details') return { ...prev, detailsPos: { x: Math.max(28, Math.min(CARD_W - 220, pt.x - dx)), y: Math.max(140, Math.min(CARD_H - 250, pt.y - dy)) } }
      return prev
    })
  }

  const onUpload = async (e: ChangeEvent<HTMLInputElement>, setter: (url: string) => void) => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    setter(await readFileAsDataUrl(file))
  }

  const sigDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = sigPadRef.current; if (!c) return
    const ctx = c.getContext('2d'); if (!ctx) return
    const r = c.getBoundingClientRect()
    drawingSig.current = true
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height)
  }
  const sigMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingSig.current || !sigPadRef.current) return
    const c = sigPadRef.current; const ctx = c.getContext('2d'); if (!ctx) return
    const r = c.getBoundingClientRect()
    ctx.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height)
    ctx.stroke()
  }
  const sigUp = () => {
    if (!drawingSig.current || !sigPadRef.current) return
    drawingSig.current = false
    setSigSrc(sigPadRef.current.toDataURL('image/png'))
  }
  const clearSig = () => {
    sigPadRef.current?.getContext('2d')?.clearRect(0, 0, 420, 100)
    setSigSrc('')
  }

  const saveTemplate = (customName?: string) => {
    const name = (customName ?? templateName).trim()
    if (!name) return
    const next = [...templates.filter(t => t.name !== name), { name, layout }]
    setTemplates(next)
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next))
    setTemplateName('')
  }

  const duplicateTemplate = (tpl: SavedTemplate) => {
    const copyName = `${tpl.name} Copy`
    const next = [...templates.filter(t => t.name !== copyName), { name: copyName, layout: { ...tpl.layout } }]
    setTemplates(next)
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next))
  }

  const deleteTemplate = (name: string) => {
    const next = templates.filter(t => t.name !== name)
    setTemplates(next)
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next))
  }

  const exportPdf = async (mode: 'digital_pdf' | 'physical_pvc') => {
    if (!frontRef.current || !backRef.current) return
    setBusy(true)
    await renderFront(frontRef.current)
    await renderBack(backRef.current)
    const frontImg = frontRef.current.toDataURL('image/png', 1.0)
    const backImg = backRef.current.toDataURL('image/png', 1.0)

    if (mode === 'digital_pdf') {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CR80_W_MM, CR80_H_MM] })
      pdf.addImage(frontImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.addPage([CR80_W_MM, CR80_H_MM], 'landscape')
      pdf.addImage(backImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.save(`${fields.member_id}-digital-id-card-v3.pdf`)
    } else {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      pdf.setFontSize(12)
      pdf.text(`SALTICOR — Print-Ready CR80 PVC Sheet (300 DPI) · ${fields.member_id}`, 20, 22)
      pdf.setFontSize(9)
      pdf.text('Cut along crop marks. Exact dimensions: 85.6 mm × 54.0 mm (100% scale).', 20, 29)
      const x = 62
      const drawMarks = (yTop: number) => {
        pdf.setDrawColor(100, 100, 100); pdf.setLineWidth(0.2); const m = 4
        pdf.line(x - m - 2, yTop, x - 2, yTop); pdf.line(x, yTop - m - 2, x, yTop - 2)
        pdf.line(x + CR80_W_MM + 2, yTop, x + CR80_W_MM + m + 2, yTop); pdf.line(x + CR80_W_MM, yTop - m - 2, x + CR80_W_MM, yTop - 2)
        pdf.line(x - m - 2, yTop + CR80_H_MM, x - 2, yTop + CR80_H_MM); pdf.line(x, yTop + CR80_H_MM + 2, x, yTop + CR80_H_MM + m + 2)
        pdf.line(x + CR80_W_MM + 2, yTop + CR80_H_MM, x + CR80_W_MM + m + 2, yTop + CR80_H_MM); pdf.line(x + CR80_W_MM, yTop + CR80_H_MM + 2, x + CR80_W_MM, yTop + CR80_H_MM + m + 2)
      }
      pdf.setFontSize(8); pdf.text('FRONT (MEMBER VERIFICATION QR)', x, 46); pdf.addImage(frontImg, 'PNG', x, 50, CR80_W_MM, CR80_H_MM); drawMarks(50)
      pdf.text('BACK (OFFICIAL WEBSITE QR)', x, 128); pdf.addImage(backImg, 'PNG', x, 132, CR80_W_MM, CR80_H_MM); drawMarks(132)
      pdf.save(`${fields.member_id}-pvc-print-ready-cr80-v3.pdf`)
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
          style={{ display: side === 'front' ? 'block' : 'none', cursor: readOnly ? 'default' : 'grab', touchAction: readOnly ? 'auto' : 'none' }}
          onPointerDown={onFrontDown}
          onPointerMove={onFrontMove}
          onPointerUp={() => { dragState.current = null }}
          onPointerLeave={() => { dragState.current = null }}
          aria-label="Front CR80 membership card"
        />
        <canvas
          ref={backRef}
          className="id-card-canvas"
          style={{ display: side === 'back' ? 'block' : 'none' }}
          aria-label="Back CR80 membership card"
        />
        <small style={{ color: '#8294ae', marginTop: 10, fontSize: 11, fontFamily: 'var(--mono)' }}>
          {side === 'front'
            ? readOnly
              ? 'Front: Individual Member Verification QR'
              : 'Front: Drag Photo, Name Block or Verification QR to reposition.'
            : 'Back: Separate Official SALTICOR Website QR'}
        </small>
      </div>

      <div className="id-studio-controls">
        <div className="id-studio-meta">
          <ShieldCheck size={16} />
          <span>CR80 · 85.6 × 54.0 mm · 300 DPI · Dual Independent QRs</span>
        </div>
        <div className="id-studio-actions">
          <button type="button" className="button button-small button-outline" onClick={() => setSide(side === 'front' ? 'back' : 'front')}>
            <RotateCw size={14} /> Show {side === 'front' ? 'Back' : 'Front'}
          </button>
          <button type="button" disabled={busy} className="button button-small button-blue" onClick={() => void exportPdf('digital_pdf')}>
            <Download size={14} /> Digital PDF
          </button>
          <button type="button" disabled={busy} className="button button-small button-red" onClick={() => void exportPdf('physical_pvc')}>
            <Printer size={14} /> Print-Ready PVC PDF
          </button>
        </div>
      </div>

      {!readOnly && (
        <>
          <div className="form-grid" style={{ marginTop: 8 }}>
            <label className="form-field"><span>Full Name</span><input value={fields.full_name} onChange={e => setFields({ ...fields, full_name: e.target.value })} /></label>
            <label className="form-field"><span>Designation</span><input value={fields.designation} onChange={e => setFields({ ...fields, designation: e.target.value })} /></label>
            <label className="form-field"><span>Department</span><input value={fields.department} onChange={e => setFields({ ...fields, department: e.target.value })} /></label>
            <label className="form-field"><span>Member Since</span><input value={fields.member_since} onChange={e => setFields({ ...fields, member_since: e.target.value })} /></label>
            <label className="form-field"><span>Theme Preset</span>
              <select value={layout.theme} onChange={e => { const k = e.target.value as ThemeKey; setLayout({ ...layout, theme: k, accent: THEMES[k].accent }) }}>
                {Object.entries(THEMES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label className="form-field"><span>Font Family</span>
              <select value={layout.font} onChange={e => setLayout({ ...layout, font: e.target.value as FontKey })}>
                <option value="sans-serif">Modern Sans</option>
                <option value="monospace">Cyber Mono</option>
                <option value="Georgia, serif">Editorial Serif</option>
              </select>
            </label>
            <label className="form-field"><span>Accent Color</span><input type="color" value={layout.accent} onChange={e => setLayout({ ...layout, accent: e.target.value })} style={{ padding: 4, height: 42 }} /></label>
            <label className="form-field"><span>Name Size ({layout.nameSize}px)</span><input type="range" min={22} max={46} value={layout.nameSize} onChange={e => setLayout({ ...layout, nameSize: Number(e.target.value) })} /></label>
            <label className="form-field"><span>Photo Zoom ({layout.photoZoom.toFixed(1)}×)</span><input type="range" min={1} max={2.4} step={0.1} value={layout.photoZoom} onChange={e => setLayout({ ...layout, photoZoom: Number(e.target.value) })} /></label>
            <label className="form-field"><span>Front QR Size ({layout.qrPos.size}px)</span><input type="range" min={130} max={220} value={layout.qrPos.size} onChange={e => setLayout({ ...layout, qrPos: { ...layout.qrPos, size: Number(e.target.value) } })} /></label>
            <label className="form-field"><span>Back Website QR Size ({layout.backQrSize}px)</span><input type="range" min={120} max={190} value={layout.backQrSize} onChange={e => setLayout({ ...layout, backQrSize: Number(e.target.value) })} /></label>
            <label className="form-field"><span>Photo X / Y Offset</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="range" min={-80} max={80} value={layout.photoOffsetX} onChange={e => setLayout({ ...layout, photoOffsetX: Number(e.target.value) })} />
                <input type="range" min={-80} max={80} value={layout.photoOffsetY} onChange={e => setLayout({ ...layout, photoOffsetY: Number(e.target.value) })} />
              </div>
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><Upload size={14} /> Upload Photo<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setPhotoSrc)} /></label>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><ImageIcon size={14} /> Upload Logo<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setLogoSrc)} /></label>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><ImageIcon size={14} /> Upload Background<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setBgSrc)} /></label>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><Upload size={14} /> Upload Signature<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setSigSrc)} /></label>
          </div>

          <div style={{ marginTop: 14, padding: 14, border: '1px solid var(--line)', background: '#060a13' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="panel-label" style={{ margin: 0 }}>AUTHORIZED FOUNDER SIGNATURE (CARD BACK)</span>
              <button type="button" className="text-button" onClick={clearSig}><Eraser size={13} /> Clear</button>
            </div>
            <canvas
              ref={sigPadRef}
              width={420}
              height={100}
              onPointerDown={sigDown}
              onPointerMove={sigMove}
              onPointerUp={sigUp}
              onPointerLeave={sigUp}
              style={{ width: '100%', maxWidth: 420, height: 90, background: '#0c1322', border: '1px dashed rgba(200,214,232,0.35)', cursor: 'crosshair', touchAction: 'none' }}
            />
          </div>

          <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <input
              value={templateName}
              onChange={e => setTemplateName(e.target.value)}
              placeholder="Template name (e.g. Salticor V3)"
              style={{ background: '#070c16', border: '1px solid var(--line-strong)', padding: '9px 12px', color: '#fff', fontSize: 13 }}
            />
            <button type="button" className="button button-small button-blue" onClick={() => saveTemplate()}>
              <Save size={14} /> Save Template
            </button>
            {templates.map(tpl => (
              <div key={tpl.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--line-strong)', padding: '4px 10px', fontSize: 12 }}>
                <button type="button" className="text-button" style={{ border: 0, padding: 0 }} onClick={() => setLayout(tpl.layout)}>{tpl.name}</button>
                <button type="button" aria-label={`Duplicate ${tpl.name}`} title="Duplicate" style={{ background: 'none', border: 0, color: '#5ea5ff', cursor: 'pointer', padding: 0 }} onClick={() => duplicateTemplate(tpl)}><Copy size={12} /></button>
                <button type="button" aria-label={`Delete ${tpl.name}`} title="Delete" style={{ background: 'none', border: 0, color: '#ff5a6d', cursor: 'pointer', padding: 0 }} onClick={() => deleteTemplate(tpl.name)}><Trash2 size={12} /></button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

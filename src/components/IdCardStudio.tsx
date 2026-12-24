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
const RENDER_SCALE = 2 // 2022 × 1276 px (600 DPI effective — ultra-sharp 4K preview & PDF)
const TEMPLATE_KEY = 'salticor_id_templates_v5'
const DARK_COMMAND_BG = '/assets/visuals/dark-command-bg.jpg'
export const OFFICIAL_HOMEPAGE_URL = 'https://salticor-website.uttakaladeba-codes.workers.dev/'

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
  theme: 'dark_command',
  accent: '#ff1f38',
  font: 'sans-serif',
  nameSize: 38,
  photoZoom: 1,
  photoOffsetX: 0,
  photoOffsetY: 0,
  photoPos: { x: 44, y: 170, w: 232, h: 280 },
  detailsPos: { x: 306, y: 184 },
  qrPos: { x: 766, y: 214, size: 192 },
  backQrSize: 168,
  sigPos: { x: 696, y: 452, w: 244, h: 62 },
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

function chamferPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number) {
  ctx.beginPath()
  ctx.moveTo(x + c, y)
  ctx.lineTo(x + w - c, y)
  ctx.lineTo(x + w, y + c)
  ctx.lineTo(x + w, y + h - c)
  ctx.lineTo(x + w - c, y + h)
  ctx.lineTo(x + c, y + h)
  ctx.lineTo(x, y + h - c)
  ctx.lineTo(x, y + c)
  ctx.closePath()
}

function drawSpiderEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, accent: string) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  ctx.strokeStyle = '#f2f6fc'
  ctx.lineWidth = 3.6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const legs: Array<Array<[number, number]>> = [
    [[-10, -8], [-25, -22], [-38, -22], [-46, -8]],
    [[-11, -1], [-29, -8], [-42, 4], [-35, 18]],
    [[-10, 6], [-26, 12], [-34, 26], [-25, 38]],
    [[10, -8], [25, -22], [38, -22], [46, -8]],
    [[11, -1], [29, -8], [42, 4], [35, 18]],
    [[10, 6], [26, 12], [34, 26], [25, 38]],
  ]
  for (const pts of legs) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()
  }
  ctx.fillStyle = '#0d1422'
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(-10, -6); ctx.lineTo(-9, 14); ctx.lineTo(0, 26); ctx.lineTo(9, 14); ctx.lineTo(10, -6); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.fillStyle = accent
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-5, 4); ctx.lineTo(0, 16); ctx.lineTo(5, 4); ctx.closePath(); ctx.fill()
  ctx.restore()
}

function drawBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number, color: string, lw = 3) {
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y + s); ctx.lineTo(x, y); ctx.lineTo(x + s, y)
  ctx.moveTo(x + w - s, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + s)
  ctx.moveTo(x, y + h - s); ctx.lineTo(x, y + h); ctx.lineTo(x + s, y + h)
  ctx.moveTo(x + w - s, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - s)
  ctx.stroke()
}

function drawRowIcon(ctx: CanvasRenderingContext2D, kind: 'id' | 'dept' | 'since' | 'access', x: number, y: number) {
  ctx.save()
  ctx.strokeStyle = '#dce6f5'
  ctx.fillStyle = '#dce6f5'
  ctx.lineWidth = 1.9
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (kind === 'id') {
    ctx.strokeRect(x, y - 9, 24, 17)
    ctx.beginPath(); ctx.arc(x + 6.5, y - 2, 2.4, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x + 3.5, y + 5); ctx.quadraticCurveTo(x + 6.5, y + 1, x + 9.5, y + 5); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x + 13, y - 3); ctx.lineTo(x + 20, y - 3); ctx.moveTo(x + 13, y + 1); ctx.lineTo(x + 19, y + 1); ctx.stroke()
  } else if (kind === 'dept') {
    ctx.beginPath(); ctx.moveTo(x + 12, y - 10); ctx.lineTo(x + 23, y - 4); ctx.lineTo(x + 12, y + 2); ctx.lineTo(x + 1, y - 4); ctx.closePath(); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x + 2, y + 1); ctx.lineTo(x + 12, y + 7); ctx.lineTo(x + 22, y + 1); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x + 2, y + 6); ctx.lineTo(x + 12, y + 12); ctx.lineTo(x + 22, y + 6); ctx.stroke()
  } else if (kind === 'since') {
    ctx.strokeRect(x + 1, y - 9, 22, 19)
    ctx.beginPath(); ctx.moveTo(x + 1, y - 3); ctx.lineTo(x + 23, y - 3); ctx.moveTo(x + 7, y - 12); ctx.lineTo(x + 7, y - 6); ctx.moveTo(x + 17, y - 12); ctx.lineTo(x + 17, y - 6); ctx.stroke()
    ctx.fillRect(x + 5, y + 1, 3, 3); ctx.fillRect(x + 10.5, y + 1, 3, 3); ctx.fillRect(x + 16, y + 1, 3, 3)
  } else {
    ctx.beginPath()
    ctx.moveTo(x + 12, y - 11); ctx.lineTo(x + 22, y - 7); ctx.lineTo(x + 20, y + 3); ctx.quadraticCurveTo(x + 16, y + 10, x + 12, y + 12)
    ctx.quadraticCurveTo(x + 8, y + 10, x + 4, y + 3); ctx.lineTo(x + 2, y - 7); ctx.closePath(); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x + 7.5, y); ctx.lineTo(x + 11, y + 3.5); ctx.lineTo(x + 17, y - 3.5); ctx.stroke()
  }
  ctx.restore()
}

function drawGlowingPill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, color: string) {
  ctx.save()
  ctx.shadowColor = color
  ctx.shadowBlur = 12
  chamferPath(ctx, x, y, w, h, 8)
  ctx.fillStyle = 'rgba(22, 6, 12, 0.82)'
  ctx.fill()
  ctx.lineWidth = 1.9
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 21px monospace'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + 14, y + h / 2 + 1)
  ctx.textBaseline = 'alphabetic'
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
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rings * 95, cy + Math.sin(a) * rings * 95); ctx.stroke()
  }
  ctx.restore()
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
    canvas.width = CARD_W * RENDER_SCALE
    canvas.height = CARD_H * RENDER_SCALE
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const t = THEMES[layout.theme]

    // 1. Base gradient + DARK COMMAND reusable background asset (spider + red/blue bevels + world map)
    const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
    bg.addColorStop(0, t.c1); bg.addColorStop(0.5, t.c2); bg.addColorStop(1, t.c3)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, CARD_W, CARD_H)

    const activeBg = bgSrc || t.bgImage || ''
    if (activeBg) {
      const bgImg = await loadSafeImage(activeBg)
      if (bgImg) {
        ctx.save()
        ctx.globalAlpha = bgSrc ? 0.42 : 1
        const ir = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight)
        const cr = CARD_W / CARD_H
        let dw = CARD_W, dh = CARD_H, dx = 0, dy = 0
        if (ir > cr) { dw = CARD_H * ir; dx = (CARD_W - dw) / 2 } else { dh = CARD_W / ir; dy = (CARD_H - dh) / 2 }
        ctx.drawImage(bgImg, dx, dy, dw, dh)
        ctx.restore()
      }
    } else {
      if (layout.showGrid) drawWebCircuit(ctx, 840, 290, 5)
      const trim = ctx.createLinearGradient(0, 0, CARD_W, 0)
      trim.addColorStop(0, layout.accent); trim.addColorStop(0.5, '#1b7eff'); trim.addColorStop(1, layout.accent)
      ctx.fillStyle = trim; ctx.fillRect(0, 0, CARD_W, 9); ctx.fillRect(0, CARD_H - 7, CARD_W, 7)
      ctx.strokeStyle = 'rgba(204,218,236,0.28)'; ctx.lineWidth = 1.5; ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48)
    }

    // Subtle dark readability panel behind center text block (preserves spider & world map!)
    const scrim = ctx.createRadialGradient(515, 315, 60, 515, 315, 310)
    scrim.addColorStop(0, 'rgba(3,5,10,0.78)')
    scrim.addColorStop(1, 'rgba(3,5,10,0.08)')
    ctx.fillStyle = scrim
    ctx.fillRect(260, 150, 505, 355)

    // 2. Top HUD micro-bar + barcode
    ctx.fillStyle = 'rgba(220,232,248,0.82)'
    ctx.font = '700 12.5px monospace'
    ctx.fillText('SLC://IDENTITY.SYS  |  MEMBER_VERIFICATION  |  CR80  |  v3.0', 74, 48)
    const bxStart = CARD_W - 168
    ctx.fillStyle = 'rgba(218,228,242,0.58)'
    for (let i = 0; i < 18; i++) {
      const bw = i % 3 === 0 ? 3 : i % 2 === 0 ? 2 : 1
      ctx.fillRect(bxStart + i * 5.2, 36, bw, 14)
    }

    // 3. Top-left brand lockup
    if (logoSrc) {
      const lImg = await loadSafeImage(logoSrc)
      if (lImg) ctx.drawImage(lImg, 64, 72, 62, 62)
    } else {
      drawSpiderEmblem(ctx, 102, 102, 0.78, layout.accent)
    }
    ctx.fillStyle = layout.accent
    ctx.fillRect(150, 74, 3, 56)

    ctx.font = `900 48px ${layout.font}`
    ctx.fillStyle = '#ffffff'
    ctx.fillText('SALTI', 168, 114)
    ctx.fillStyle = layout.accent
    ctx.fillText('COR', 306, 114)
    ctx.fillStyle = 'rgba(235,242,252,0.92)'
    ctx.font = '700 14.5px monospace'
    ctx.fillText('T H E  C Y B E R  S P I D E R', 170, 139)

    // 4. Top-right octagonal green ACTIVE badge + VERIFIED MEMBER
    const st = (member.status ?? 'PENDING').toUpperCase()
    const isActive = st === 'ACTIVE'
    const badgeColor = isActive ? '#10e87a' : '#ff475c'
    ctx.save()
    ctx.shadowColor = badgeColor
    ctx.shadowBlur = 16
    chamferPath(ctx, CARD_W - 232, 74, 176, 46, 10)
    ctx.fillStyle = isActive ? 'rgba(6, 44, 26, 0.92)' : 'rgba(46, 8, 18, 0.92)'
    ctx.fill()
    ctx.lineWidth = 2.6
    ctx.strokeStyle = badgeColor
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.fillStyle = badgeColor
    ctx.beginPath(); ctx.arc(CARD_W - 196, 97, 6.5, 0, Math.PI * 2); ctx.fill()
    ctx.font = '800 22px sans-serif'
    ctx.textBaseline = 'middle'
    ctx.fillText(isActive ? 'ACTIVE' : st, CARD_W - 180, 98)
    ctx.textBaseline = 'alphabetic'
    ctx.restore()
    ctx.fillStyle = '#e6eef9'
    ctx.font = '700 13px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(isActive ? 'VERIFIED MEMBER' : 'NOT VERIFIED ACTIVE', CARD_W - 144, 138)
    ctx.textAlign = 'left'

    // 5. Left chamfered metallic + crimson glowing Portrait Frame
    const { x: px, y: py, w: pw, h: ph } = layout.photoPos
    ctx.save()
    ctx.shadowColor = layout.accent
    ctx.shadowBlur = 22
    chamferPath(ctx, px - 7, py - 7, pw + 14, ph + 14, 24)
    ctx.strokeStyle = layout.accent
    ctx.lineWidth = 3.5
    ctx.stroke()
    ctx.shadowBlur = 0
    // Metallic outer bevel
    chamferPath(ctx, px - 3, py - 3, pw + 6, ph + 6, 21)
    const bevel = ctx.createLinearGradient(px, py, px + pw, py + ph)
    bevel.addColorStop(0, '#c8d4e3'); bevel.addColorStop(0.5, '#3b4658'); bevel.addColorStop(1, '#c8d4e3')
    ctx.strokeStyle = bevel
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.restore()

    // Photo interior (clip to chamfered octagon)
    ctx.save()
    chamferPath(ctx, px, py, pw, ph, 19)
    ctx.clip()
    ctx.fillStyle = '#09111f'
    ctx.fillRect(px, py, pw, ph)
    const photo = photoSrc ? await loadSafeImage(photoSrc) : null
    if (photo) {
      const imgRatio = photo.naturalWidth / Math.max(1, photo.naturalHeight)
      const boxRatio = pw / ph
      let dw = pw, dh = ph
      if (imgRatio > boxRatio) {
        dh = ph * layout.photoZoom; dw = dh * imgRatio
      } else {
        dw = pw * layout.photoZoom; dh = dw / imgRatio
      }
      ctx.drawImage(photo, px + (pw - dw) / 2 + layout.photoOffsetX, py + (ph - dh) / 2 + layout.photoOffsetY, dw, dh)
    } else {
      // Subtle scanning radar circle + brackets + initials ONLY when no photo exists
      ctx.strokeStyle = 'rgba(130,170,220,0.16)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, 74, 0, Math.PI * 2); ctx.stroke()
      ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, 52, 0, Math.PI * 2); ctx.stroke()
      drawBrackets(ctx, px + 46, py + 70, pw - 92, ph - 140, 20, 'rgba(170,195,225,0.45)', 2.4)
      ctx.fillStyle = '#9aaec8'; ctx.font = '700 44px monospace'; ctx.textAlign = 'center'
      ctx.fillText(fields.full_name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2 + 15)
      ctx.textAlign = 'left'
    }
    ctx.restore()

    // 6. Center member information stack (4K ultra-readable hierarchy)
    const { x: tx, y: ty } = layout.detailsPos
    ctx.fillStyle = '#5ec2ff'
    ctx.font = '800 14.5px monospace'
    ctx.fillText('// MEMBER NAME', tx, ty)

    ctx.save()
    ctx.fillStyle = '#ffffff'
    ctx.font = `italic 900 ${layout.nameSize}px ${layout.font}`
    ctx.shadowColor = 'rgba(0,0,0,0.92)'
    ctx.shadowBlur = 12
    ctx.fillText(fields.full_name.slice(0, 24), tx, ty + 42)
    ctx.restore()

    // Thin crimson separator
    ctx.fillStyle = layout.accent
    ctx.fillRect(tx, ty + 54, 424, 2.5)

    // Designation + 4 slanted crimson slashes
    ctx.fillStyle = '#ff5266'
    ctx.font = `italic 800 22px ${layout.font}`
    ctx.fillText(fields.designation, tx, ty + 84)
    const desWidth = ctx.measureText(fields.designation).width
    const slX = Math.min(tx + desWidth + 14, tx + 350)
    ctx.fillStyle = 'rgba(255,48,70,0.82)'
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.moveTo(slX + i * 15, ty + 84)
      ctx.lineTo(slX + i * 15 + 9, ty + 68)
      ctx.lineTo(slX + i * 15 + 16, ty + 68)
      ctx.lineTo(slX + i * 15 + 7, ty + 84)
      ctx.closePath(); ctx.fill()
    }

    // Four vector-icon rows (bold, high-contrast, generously spaced)
    const rowLabelX = tx + 34
    const rowValX = tx + 216
    const rowY = [ty + 132, ty + 182, ty + 232, ty + 282]

    // Row 1: MEMBER ID (glowing crimson angular pill)
    drawRowIcon(ctx, 'id', tx, rowY[0])
    ctx.fillStyle = '#dce8f7'; ctx.font = '700 15.5px monospace'
    ctx.fillText('MEMBER ID', rowLabelX, rowY[0] + 5)
    drawGlowingPill(ctx, rowValX, rowY[0] - 19, 198, 38, fields.member_id, layout.accent)

    ctx.fillStyle = 'rgba(180,200,228,0.18)'
    ctx.fillRect(tx, rowY[0] + 27, 422, 1)

    // Row 2: DEPARTMENT
    drawRowIcon(ctx, 'dept', tx, rowY[1])
    ctx.fillStyle = '#dce8f7'; ctx.font = '700 15.5px monospace'
    ctx.fillText('DEPARTMENT', rowLabelX, rowY[1] + 5)
    ctx.fillStyle = '#ffffff'; ctx.font = `800 22px ${layout.font}`
    ctx.fillText(fields.department.slice(0, 18), rowValX + 4, rowY[1] + 7)

    ctx.fillStyle = 'rgba(180,200,228,0.18)'
    ctx.fillRect(tx, rowY[1] + 27, 422, 1)

    // Row 3: MEMBER SINCE
    drawRowIcon(ctx, 'since', tx, rowY[2])
    ctx.fillStyle = '#dce8f7'; ctx.font = '700 15.5px monospace'
    ctx.fillText('MEMBER SINCE', rowLabelX, rowY[2] + 5)
    ctx.fillStyle = '#ffffff'; ctx.font = '800 22px monospace'
    ctx.fillText(fields.member_since, rowValX + 4, rowY[2] + 7)

    // Row 4: ACCESS LEVEL (only when present in actual data!)
    if (member.access_level) {
      ctx.fillStyle = 'rgba(180,200,228,0.18)'
      ctx.fillRect(tx, rowY[2] + 27, 422, 1)
      drawRowIcon(ctx, 'access', tx, rowY[3])
      ctx.fillStyle = '#dce8f7'; ctx.font = '700 15.5px monospace'
      ctx.fillText('ACCESS LEVEL', rowLabelX, rowY[3] + 5)
      drawGlowingPill(ctx, rowValX, rowY[3] - 19, 198, 38, member.access_level.toUpperCase(), layout.accent)
    }

    // Thin vertical silver divider between info stack and QR code
    ctx.fillStyle = 'rgba(195,212,235,0.28)'
    ctx.fillRect(740, 224, 1.5, 210)

    // 7. Right framed real live QR code
    const { x: qx, y: qy, size: qs } = layout.qrPos
    const verifyQrData = await QRCode.toDataURL(member.verify_url, {
      width: 560,
      margin: 1,
      color: { dark: '#04060b', light: '#ffffff' },
    })
    const verifyQrImg = await loadSafeImage(verifyQrData)
    ctx.save()
    ctx.shadowColor = layout.accent
    ctx.shadowBlur = 16
    drawBrackets(ctx, qx - 10, qy - 10, qs + 20, qs + 20, 26, layout.accent, 3.6)
    ctx.restore()
    if (verifyQrImg) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(qx, qy, qs, qs)
      ctx.drawImage(verifyQrImg, qx + 7, qy + 7, qs - 14, qs - 14)
    }
    ctx.fillStyle = '#eef4fc'
    ctx.font = '700 14px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('[=] VERIFY MEMBER QR', qx + qs / 2, qy + qs + 28)
    ctx.textAlign = 'left'

    // 8. Bottom angular footer panels + alternating hash strip
    ctx.fillStyle = 'rgba(6,11,22,0.86)'
    ctx.strokeStyle = 'rgba(200,214,232,0.28)'
    ctx.lineWidth = 1.4
    chamferPath(ctx, 44, 536, 384, 44, 10)
    ctx.fill(); ctx.stroke()
    ctx.strokeStyle = layout.accent
    ctx.lineWidth = 2.8
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(64 + i * 9, 550); ctx.lineTo(71 + i * 9, 558); ctx.lineTo(64 + i * 9, 566); ctx.stroke()
    }
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 14.5px monospace'
    ctx.fillText(layout.motto, 100, 563)

    chamferPath(ctx, CARD_W - 356, 536, 312, 44, 10)
    ctx.fillStyle = 'rgba(6,11,22,0.86)'; ctx.fill()
    ctx.strokeStyle = 'rgba(200,214,232,0.28)'; ctx.lineWidth = 1.4; ctx.stroke()
    ctx.fillStyle = layout.accent
    ctx.beginPath(); ctx.arc(CARD_W - 330, 555, 7, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.moveTo(CARD_W - 336, 558); ctx.lineTo(CARD_W - 330, 569); ctx.lineTo(CARD_W - 324, 558); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#04060b'; ctx.beginPath(); ctx.arc(CARD_W - 330, 555, 2.5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#ffffff'; ctx.font = '700 14px monospace'
    ctx.fillText('SALTICOR • BHUBANESWAR, IN', CARD_W - 312, 563)

    // Bottom center alternating red & blue angled hash marks
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i < 7 ? layout.accent : '#1b7eff'
      ctx.beginPath()
      const hx = 374 + i * 19
      ctx.moveTo(hx, 610); ctx.lineTo(hx + 8, 598); ctx.lineTo(hx + 17, 598); ctx.lineTo(hx + 9, 610); ctx.closePath(); ctx.fill()
    }
  }

  const renderBack = async (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = CARD_W * RENDER_SCALE
    canvas.height = CARD_H * RENDER_SCALE
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const t = THEMES[layout.theme]

    const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
    bg.addColorStop(0, t.c1); bg.addColorStop(0.55, t.c2); bg.addColorStop(1, t.c3)
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CARD_W, CARD_H)

    if (t.bgImage) {
      const bgImg = await loadSafeImage(t.bgImage)
      if (bgImg) {
        ctx.save(); ctx.globalAlpha = 0.6
        const ir = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight); const cr = CARD_W / CARD_H
        let dw = CARD_W, dh = CARD_H, dx = 0, dy = 0
        if (ir > cr) { dw = CARD_H * ir; dx = (CARD_W - dw) / 2 } else { dh = CARD_W / ir; dy = (CARD_H - dh) / 2 }
        ctx.drawImage(bgImg, dx, dy, dw, dh); ctx.restore()
        ctx.fillStyle = 'rgba(4,6,11,0.58)'; ctx.fillRect(0, 0, CARD_W, CARD_H)
      }
    } else {
      if (layout.showGrid) drawWebCircuit(ctx, CARD_W / 2, CARD_H / 2, 5)
      ctx.fillStyle = layout.accent; ctx.fillRect(0, 0, CARD_W, 9)
      ctx.fillStyle = '#1b7eff'; ctx.fillRect(0, CARD_H - 7, CARD_W, 7)
      ctx.strokeStyle = 'rgba(204,218,236,0.24)'; ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48)
    }

    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'; ctx.font = `900 54px ${layout.font}`
    ctx.fillText('SALTICOR', CARD_W / 2, 102)
    ctx.fillStyle = '#ff4d61'; ctx.font = '700 18px monospace'
    ctx.fillText(layout.motto, CARD_W / 2, 138)
    ctx.textAlign = 'left'

    ctx.strokeStyle = 'rgba(180,200,228,0.28)'
    ctx.beginPath(); ctx.moveTo(56, 162); ctx.lineTo(CARD_W - 56, 162); ctx.stroke()

    // Dark translucent readability panel behind left backside content
    chamferPath(ctx, 50, 178, 608, 376, 14)
    ctx.fillStyle = 'rgba(4,8,16,0.78)'; ctx.fill()
    ctx.strokeStyle = 'rgba(168,195,230,0.22)'; ctx.lineWidth = 1.4; ctx.stroke()

    ctx.fillStyle = '#5ec2ff'; ctx.font = '800 16.5px monospace'
    ctx.fillText('ORGANIZATION DETAILS', 74, 214)
    ctx.fillStyle = '#e8f0fa'; ctx.font = `600 18.5px ${layout.font}`
    ctx.fillText('A student-led technology organization driven by', 74, 244)
    ctx.fillText('curiosity, cybersecurity, AI and innovation.', 74, 270)

    ctx.fillStyle = '#5ec2ff'; ctx.font = '800 16.5px monospace'
    ctx.fillText('VERIFICATION INSTRUCTIONS', 74, 316)
    ctx.fillStyle = '#e0eaf7'; ctx.font = `600 17.5px ${layout.font}`
    ctx.fillText('• Scan FRONT QR to verify this member live.', 74, 346)
    ctx.fillText('• Scan BACK QR to open the official website.', 74, 374)

    ctx.fillStyle = '#9bb2cf'; ctx.font = '700 14px monospace'; ctx.fillText('OFFICIAL WEBSITE', 74, 418)
    ctx.fillStyle = '#6ec6ff'; ctx.font = '700 15.5px monospace'; ctx.fillText(layout.website, 74, 444)

    ctx.fillStyle = '#9bb2cf'; ctx.font = '700 14px monospace'; ctx.fillText('ISSUE DATE', 74, 488)
    ctx.fillStyle = '#ffffff'; ctx.font = '800 20px monospace'; ctx.fillText(fields.issue_date, 74, 514)
    ctx.fillStyle = '#4ef0b0'; ctx.font = '700 15.5px monospace'; ctx.fillText('Valid while membership status is ACTIVE.', 74, 540)

    // Separate Back Website Homepage QR Code (4K vector sharpness)
    const bqs = layout.backQrSize
    const bqx = CARD_W - 60 - bqs
    const bqy = 190
    const siteQrData = await QRCode.toDataURL(OFFICIAL_HOMEPAGE_URL, { width: 520, margin: 1, color: { dark: '#04060b', light: '#ffffff' } })
    const siteQrImg = await loadSafeImage(siteQrData)
    if (siteQrImg) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bqx, bqy, bqs, bqs)
      ctx.drawImage(siteQrImg, bqx + 7, bqy + 7, bqs - 14, bqs - 14)
      ctx.strokeStyle = layout.accent; ctx.lineWidth = 2.6; ctx.strokeRect(bqx, bqy, bqs, bqs)
    }
    ctx.fillStyle = '#eef4fc'; ctx.font = '700 13.5px monospace'; ctx.textAlign = 'center'
    ctx.fillText('OFFICIAL WEBSITE QR', bqx + bqs / 2, bqy + bqs + 22)

    const { x: sx, y: sy, w: sw, h: sh } = layout.sigPos
    if (sigSrc) {
      const sigImg = await loadSafeImage(sigSrc)
      if (sigImg) ctx.drawImage(sigImg, sx, sy, sw, sh)
    }
    ctx.strokeStyle = 'rgba(218,230,245,0.6)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(sx, sy + sh + 4); ctx.lineTo(sx + sw, sy + sh + 4); ctx.stroke()
    ctx.fillStyle = '#d8e4f5'; ctx.font = '700 13px monospace'
    ctx.fillText('AUTHORIZED SIGNATURE · FOUNDER', sx + sw / 2, sy + sh + 24)
    ctx.fillStyle = '#eef4fc'; ctx.font = '700 15px monospace'
    ctx.fillText(layout.secondaryPhrase, CARD_W / 2, 592)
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
      if (id === 'photo') return { ...prev, photoPos: { ...prev.photoPos, x: Math.max(24, Math.min(CARD_W - prev.photoPos.w - 24, pt.x - dx)), y: Math.max(124, Math.min(CARD_H - prev.photoPos.h - 24, pt.y - dy)) } }
      if (id === 'qr') return { ...prev, qrPos: { ...prev.qrPos, x: Math.max(24, Math.min(CARD_W - prev.qrPos.size - 24, pt.x - dx)), y: Math.max(124, Math.min(CARD_H - prev.qrPos.size - 40, pt.y - dy)) } }
      if (id === 'details') return { ...prev, detailsPos: { x: Math.max(24, Math.min(CARD_W - 220, pt.x - dx)), y: Math.max(140, Math.min(CARD_H - 250, pt.y - dy)) } }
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
    ctx.beginPath(); ctx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height)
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
  const clearSig = () => { sigPadRef.current?.getContext('2d')?.clearRect(0, 0, 420, 100); setSigSrc('') }

  const saveTemplate = (customName?: string) => {
    const name = (customName ?? templateName).trim(); if (!name) return
    const next = [...templates.filter(t => t.name !== name), { name, layout }]
    setTemplates(next); localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next)); setTemplateName('')
  }
  const duplicateTemplate = (tpl: SavedTemplate) => {
    const copyName = `${tpl.name} Copy`
    const next = [...templates.filter(t => t.name !== copyName), { name: copyName, layout: { ...tpl.layout } }]
    setTemplates(next); localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next))
  }
  const deleteTemplate = (name: string) => {
    const next = templates.filter(t => t.name !== name)
    setTemplates(next); localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next))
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
      pdf.save(`${fields.member_id}-dark-command-digital.pdf`)
    } else {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      pdf.setFontSize(12); pdf.text(`SALTICOR — Print-Ready CR80 PVC Sheet (300 DPI) · ${fields.member_id}`, 20, 22)
      pdf.setFontSize(9); pdf.text('Cut along crop marks. Exact dimensions: 85.6 mm × 54.0 mm (100% scale).', 20, 29)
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
      pdf.save(`${fields.member_id}-dark-command-pvc-cr80.pdf`)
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
          aria-label="Front CR80 DARK COMMAND membership card"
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
              : 'Front: Drag Photo, Info Stack or Verification QR directly on the card.'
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
            <label className="form-field"><span>Name Size ({layout.nameSize}px)</span><input type="range" min={22} max={44} value={layout.nameSize} onChange={e => setLayout({ ...layout, nameSize: Number(e.target.value) })} /></label>
            <label className="form-field"><span>Photo Zoom ({layout.photoZoom.toFixed(1)}×)</span><input type="range" min={1} max={2.4} step={0.1} value={layout.photoZoom} onChange={e => setLayout({ ...layout, photoZoom: Number(e.target.value) })} /></label>
            <label className="form-field"><span>Front QR Size ({layout.qrPos.size}px)</span><input type="range" min={140} max={220} value={layout.qrPos.size} onChange={e => setLayout({ ...layout, qrPos: { ...layout.qrPos, size: Number(e.target.value) } })} /></label>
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
              placeholder="Template name (e.g. Dark Command)"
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

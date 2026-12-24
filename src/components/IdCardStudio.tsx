import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import { Download, Eraser, Image as ImageIcon, Printer, RotateCw, Save, ShieldCheck, Trash2, Upload } from 'lucide-react'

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

type ThemeKey = 'obsidian' | 'crimson' | 'electric' | 'steel'
type FontKey = 'sans-serif' | 'monospace' | 'Georgia, serif'
type DraggableId = 'photo' | 'details' | 'qr' | 'signature'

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
  sigPos: { x: number; y: number; w: number; h: number }
  motto: string
  website: string
  showGrid: boolean
}

type SavedTemplate = { name: string; layout: CardLayout }

const CR80_W_MM = 85.6
const CR80_H_MM = 54.0
const CARD_W = 1011
const CARD_H = 638
const TEMPLATE_KEY = 'salticor_id_templates_v1'
const DEFAULT_SITE = 'https://salticor-website.uttakaladeba-codes.workers.dev'

const THEMES: Record<ThemeKey, { label: string; c1: string; c2: string; c3: string; accent: string }> = {
  obsidian: { label: 'Cyber Obsidian', c1: '#04060b', c2: '#081020', c3: '#120610', accent: '#ff1f38' },
  crimson: { label: 'Crimson Command', c1: '#0b0306', c2: '#1d070e', c3: '#070a14', accent: '#ff2b44' },
  electric: { label: 'Electric Grid', c1: '#030812', c2: '#081d38', c3: '#04060b', accent: '#1b7eff' },
  steel: { label: 'Steel Silver', c1: '#090c12', c2: '#18202c', c3: '#0b0f17', accent: '#c8d6e8' },
}

const DEFAULT_LAYOUT: CardLayout = {
  theme: 'obsidian',
  accent: '#ff1f38',
  font: 'sans-serif',
  nameSize: 36,
  photoZoom: 1,
  photoOffsetX: 0,
  photoOffsetY: 0,
  photoPos: { x: 56, y: 160, w: 238, h: 298 },
  detailsPos: { x: 328, y: 192 },
  qrPos: { x: 766, y: 220, size: 186 },
  sigPos: { x: 700, y: 478, w: 224, h: 64 },
  motto: 'FIVE MINDS. ONE WEB. ZERO LIMITS.',
  website: DEFAULT_SITE,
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
    // Fallback to direct Image element for same-origin/relative assets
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
  onIssued,
}: {
  member: IdCardSubject
  onIssued?: (mode: 'digital_pdf' | 'physical_pvc') => void
}) {
  const frontRef = useRef<HTMLCanvasElement | null>(null)
  const backRef = useRef<HTMLCanvasElement | null>(null)
  const sigPadRef = useRef<HTMLCanvasElement | null>(null)
  const dragState = useRef<{ id: DraggableId; dx: number; dy: number } | null>(null)
  const drawingSig = useRef(false)

  const [side, setSide] = useState<'front' | 'back'>('front')
  const [layout, setLayout] = useState<CardLayout>(DEFAULT_LAYOUT)
  const [fields, setFields] = useState({
    full_name: member.full_name,
    designation: member.designation,
    department: member.department ?? 'Technology',
    member_id: member.member_id,
    issue_date: member.issue_date ?? new Date().toISOString().slice(0, 10),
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

  // Sync when the Founder switches selected member
  useEffect(() => {
    setFields({
      full_name: member.full_name,
      designation: member.designation,
      department: member.department ?? 'Technology',
      member_id: member.member_id,
      issue_date: member.issue_date ?? new Date().toISOString().slice(0, 10),
    })
    setPhotoSrc(member.avatar_url ?? '')
  }, [member.member_id, member.full_name, member.designation, member.department, member.issue_date, member.avatar_url])

  const renderFront = async (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = CARD_W
    canvas.height = CARD_H
    const t = THEMES[layout.theme]

    // Background
    const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
    bg.addColorStop(0, t.c1); bg.addColorStop(0.52, t.c2); bg.addColorStop(1, t.c3)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, CARD_W, CARD_H)

    if (bgSrc) {
      const bgImg = await loadSafeImage(bgSrc)
      if (bgImg) {
        ctx.save()
        ctx.globalAlpha = 0.28
        ctx.drawImage(bgImg, 0, 0, CARD_W, CARD_H)
        ctx.restore()
      }
    }

    if (layout.showGrid) {
      ctx.strokeStyle = 'rgba(130,170,220,0.065)'
      ctx.lineWidth = 1
      for (let x = 0; x < CARD_W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CARD_H); ctx.stroke() }
      for (let y = 0; y < CARD_H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CARD_W, y); ctx.stroke() }
    }

    // Accent bars + silver frame
    const topBar = ctx.createLinearGradient(0, 0, CARD_W, 0)
    topBar.addColorStop(0, layout.accent); topBar.addColorStop(0.5, '#1b7eff'); topBar.addColorStop(1, layout.accent)
    ctx.fillStyle = topBar
    ctx.fillRect(0, 0, CARD_W, 9)
    ctx.fillRect(0, CARD_H - 7, CARD_W, 7)
    ctx.strokeStyle = 'rgba(200,214,232,0.24)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(26, 26, CARD_W - 52, CARD_H - 52)
    drawBrackets(ctx, 26, 26, CARD_W - 52, CARD_H - 52, 22, layout.accent)

    // Header logo or default spider emblem
    if (logoSrc) {
      const logoImg = await loadSafeImage(logoSrc)
      if (logoImg) ctx.drawImage(logoImg, 54, 52, 58, 58)
    } else {
      drawSpiderEmblem(ctx, 84, 82, 0.72, layout.accent)
    }
    ctx.fillStyle = '#f4f7fc'
    ctx.font = `800 38px ${layout.font}`
    ctx.fillText('SALTI', 130, 86)
    ctx.fillStyle = layout.accent
    ctx.fillText('COR', 242, 86)
    ctx.fillStyle = '#99abc4'
    ctx.font = '600 12px monospace'
    ctx.fillText('THE CYBER SPIDER  ·  OFFICIAL IDENTITY CARD', 130, 108)

    // Status pill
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

    // Draggable Member Photo with Zoom & X/Y Crop Position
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
        dh = ph * layout.photoZoom
        dw = dh * imgRatio
      } else {
        dw = pw * layout.photoZoom
        dh = dw / imgRatio
      }
      const dx = px + (pw - dw) / 2 + layout.photoOffsetX
      const dy = py + (ph - dh) / 2 + layout.photoOffsetY
      ctx.drawImage(img, dx, dy, dw, dh)
    } else {
      ctx.fillStyle = '#627692'
      ctx.font = '700 50px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(fields.full_name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2 + 16)
      ctx.textAlign = 'left'
    }
    ctx.restore()
    ctx.strokeStyle = 'rgba(200,214,232,0.5)'
    ctx.lineWidth = 2
    ctx.strokeRect(px, py, pw, ph)
    drawBrackets(ctx, px - 5, py - 5, pw + 10, ph + 10, 14, '#1b7eff')

    // Draggable Text Details
    const { x: tx, y: ty } = layout.detailsPos
    ctx.fillStyle = '#5ea5ff'
    ctx.font = '600 13px monospace'
    ctx.fillText('MEMBER NAME', tx, ty)
    ctx.fillStyle = '#ffffff'
    ctx.font = `800 ${layout.nameSize}px ${layout.font}`
    ctx.fillText(fields.full_name.slice(0, 24), tx, ty + 42)
    ctx.fillStyle = layout.accent
    ctx.font = `700 20px ${layout.font}`
    ctx.fillText(fields.designation, tx, ty + 80)

    ctx.fillStyle = '#8294ae'
    ctx.font = '600 12px monospace'
    ctx.fillText('PERMANENT MEMBER ID', tx, ty + 140)
    ctx.fillText('DEPARTMENT', tx, ty + 206)
    ctx.fillStyle = '#eef3fa'
    ctx.font = '700 22px monospace'
    ctx.fillText(fields.member_id, tx, ty + 168)
    ctx.font = `600 18px ${layout.font}`
    ctx.fillText(fields.department.slice(0, 28), tx, ty + 234)

    // Draggable Direct QR Code
    const { x: qx, y: qy, size: qs } = layout.qrPos
    const qrData = await QRCode.toDataURL(member.verify_url, {
      width: 260,
      margin: 1,
      color: { dark: '#04060b', light: '#ffffff' },
    })
    const qrImg = await loadSafeImage(qrData)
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
    ctx.fillText('SCAN TO VERIFY', qx + qs / 2, qy + qs + 20)
    ctx.textAlign = 'left'

    // Footer
    ctx.strokeStyle = 'rgba(168,187,214,0.16)'
    ctx.beginPath(); ctx.moveTo(56, 534); ctx.lineTo(CARD_W - 56, 534); ctx.stroke()
    ctx.fillStyle = '#97a9c4'
    ctx.font = '600 13px monospace'
    ctx.fillText(layout.motto, 56, 570)
    ctx.fillStyle = '#5ea5ff'
    ctx.textAlign = 'right'
    ctx.fillText('SALTICOR · BHUBANESWAR, IN', CARD_W - 56, 570)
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

    ctx.fillStyle = layout.accent
    ctx.fillRect(0, 0, CARD_W, 9)
    ctx.fillStyle = '#1b7eff'
    ctx.fillRect(0, CARD_H - 7, CARD_W, 7)
    ctx.strokeStyle = 'rgba(200,214,232,0.22)'
    ctx.strokeRect(26, 26, CARD_W - 52, CARD_H - 52)
    drawBrackets(ctx, 26, 26, CARD_W - 52, CARD_H - 52, 22, '#1b7eff')

    ctx.save()
    ctx.globalAlpha = 0.1
    drawSpiderEmblem(ctx, CARD_W / 2, CARD_H / 2 + 10, 3.1, layout.accent)
    ctx.restore()

    ctx.textAlign = 'center'
    ctx.fillStyle = '#f3f6fb'
    ctx.font = `800 44px ${layout.font}`
    ctx.fillText('SALTICOR', CARD_W / 2, 114)
    ctx.fillStyle = layout.accent
    ctx.font = '600 15px monospace'
    ctx.fillText(layout.motto, CARD_W / 2, 148)
    ctx.textAlign = 'left'

    ctx.strokeStyle = 'rgba(168,187,214,0.22)'
    ctx.beginPath(); ctx.moveTo(86, 184); ctx.lineTo(CARD_W - 86, 184); ctx.stroke()

    ctx.fillStyle = '#5ea5ff'
    ctx.font = '700 14px monospace'
    ctx.fillText('VERIFICATION INSTRUCTIONS', 86, 232)
    ctx.fillStyle = '#c8d4e5'
    ctx.font = `400 17px ${layout.font}`
    ctx.fillText('• Scan the front QR code with any phone camera to open live verification.', 86, 268)
    ctx.fillText('• No manual code entry is required. Only ACTIVE cards confirm approval.', 86, 300)
    ctx.fillText('• Suspended or revoked credentials invalidate immediately in real time.', 86, 332)

    ctx.fillStyle = '#5ea5ff'
    ctx.font = '700 14px monospace'
    ctx.fillText('ORGANIZATION DETAILS', 86, 396)
    ctx.fillStyle = '#aebcd0'
    ctx.font = `400 16px ${layout.font}`
    ctx.fillText('SALTICOR — The Cyber Spider · Bhubaneswar, Odisha, India', 86, 430)
    ctx.fillText(`Official Website: ${layout.website}`, 86, 460)

    ctx.fillStyle = '#8294ae'
    ctx.font = '600 12px monospace'
    ctx.fillText('ISSUE DATE', 86, 530)
    ctx.fillStyle = '#eef3fa'
    ctx.font = '700 18px monospace'
    ctx.fillText(fields.issue_date, 86, 558)

    // Draggable / uploaded or drawn digital signature on back
    const { x: sx, y: sy, w: sw, h: sh } = layout.sigPos
    if (sigSrc) {
      const sigImg = await loadSafeImage(sigSrc)
      if (sigImg) ctx.drawImage(sigImg, sx, sy, sw, sh)
    }
    ctx.strokeStyle = 'rgba(200,214,232,0.45)'
    ctx.beginPath(); ctx.moveTo(sx, sy + sh + 4); ctx.lineTo(sx + sw, sy + sh + 4); ctx.stroke()
    ctx.fillStyle = '#9aaabe'
    ctx.font = '600 11px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('AUTHORIZED SIGNATURE · FOUNDER', sx + sw / 2, sy + sh + 22)
    ctx.textAlign = 'left'
  }

  useEffect(() => {
    if (frontRef.current) void renderFront(frontRef.current)
    if (backRef.current) void renderBack(backRef.current)
  }, [layout, fields, photoSrc, logoSrc, bgSrc, sigSrc, member.verify_url, member.status])

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * CARD_W,
      y: ((e.clientY - rect.top) / rect.height) * CARD_H,
    }
  }

  const onFrontPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e)
    const { photoPos, qrPos, detailsPos } = layout
    if (pt.x >= photoPos.x && pt.x <= photoPos.x + photoPos.w && pt.y >= photoPos.y && pt.y <= photoPos.y + photoPos.h) {
      dragState.current = { id: 'photo', dx: pt.x - photoPos.x, dy: pt.y - photoPos.y }
    } else if (pt.x >= qrPos.x && pt.x <= qrPos.x + qrPos.size && pt.y >= qrPos.y && pt.y <= qrPos.y + qrPos.size) {
      dragState.current = { id: 'qr', dx: pt.x - qrPos.x, dy: pt.y - qrPos.y }
    } else if (pt.x >= detailsPos.x && pt.x <= detailsPos.x + 380 && pt.y >= detailsPos.y - 20 && pt.y <= detailsPos.y + 240) {
      dragState.current = { id: 'details', dx: pt.x - detailsPos.x, dy: pt.y - detailsPos.y }
    }
  }

  const onFrontPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragState.current) return
    const pt = getCanvasPoint(e)
    const { id, dx, dy } = dragState.current
    setLayout(prev => {
      if (id === 'photo') return { ...prev, photoPos: { ...prev.photoPos, x: Math.max(28, Math.min(CARD_W - prev.photoPos.w - 28, pt.x - dx)), y: Math.max(120, Math.min(CARD_H - prev.photoPos.h - 28, pt.y - dy)) } }
      if (id === 'qr') return { ...prev, qrPos: { ...prev.qrPos, x: Math.max(28, Math.min(CARD_W - prev.qrPos.size - 28, pt.x - dx)), y: Math.max(120, Math.min(CARD_H - prev.qrPos.size - 38, pt.y - dy)) } }
      if (id === 'details') return { ...prev, detailsPos: { x: Math.max(28, Math.min(CARD_W - 220, pt.x - dx)), y: Math.max(140, Math.min(CARD_H - 220, pt.y - dy)) } }
      return prev
    })
  }

  const onUpload = async (e: ChangeEvent<HTMLInputElement>, setter: (url: string) => void) => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    setter(await readFileAsDataUrl(file))
  }

  // Interactive signature pad handlers
  const sigDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = sigPadRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const r = c.getBoundingClientRect()
    drawingSig.current = true
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height)
  }
  const sigMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingSig.current || !sigPadRef.current) return
    const c = sigPadRef.current
    const ctx = c.getContext('2d')
    if (!ctx) return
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
    const c = sigPadRef.current
    if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
    setSigSrc('')
  }

  const saveTemplate = () => {
    const name = templateName.trim()
    if (!name) return
    const next = [...templates.filter(t => t.name !== name), { name, layout }]
    setTemplates(next)
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next))
    setTemplateName('')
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
      pdf.save(`${fields.member_id}-digital-id-card.pdf`)
    } else {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      pdf.setFontSize(12)
      pdf.text(`SALTICOR — Print-Ready CR80 PVC Sheet (300 DPI) · ${fields.member_id}`, 20, 22)
      pdf.setFontSize(9)
      pdf.text('Cut along crop marks. Exact dimensions: 85.6 mm × 54.0 mm (100% scale).', 20, 29)
      const x = 62
      const drawMarks = (yTop: number) => {
        pdf.setDrawColor(100, 100, 100); pdf.setLineWidth(0.2)
        const m = 4
        pdf.line(x - m - 2, yTop, x - 2, yTop); pdf.line(x, yTop - m - 2, x, yTop - 2)
        pdf.line(x + CR80_W_MM + 2, yTop, x + CR80_W_MM + m + 2, yTop); pdf.line(x + CR80_W_MM, yTop - m - 2, x + CR80_W_MM, yTop - 2)
        pdf.line(x - m - 2, yTop + CR80_H_MM, x - 2, yTop + CR80_H_MM); pdf.line(x, yTop + CR80_H_MM + 2, x, yTop + CR80_H_MM + m + 2)
        pdf.line(x + CR80_W_MM + 2, yTop + CR80_H_MM, x + CR80_W_MM + m + 2, yTop + CR80_H_MM); pdf.line(x + CR80_W_MM, yTop + CR80_H_MM + 2, x + CR80_W_MM, yTop + CR80_H_MM + m + 2)
      }
      pdf.setFontSize(8); pdf.text('FRONT', x, 46); pdf.addImage(frontImg, 'PNG', x, 50, CR80_W_MM, CR80_H_MM); drawMarks(50)
      pdf.text('BACK', x, 128); pdf.addImage(backImg, 'PNG', x, 132, CR80_W_MM, CR80_H_MM); drawMarks(132)
      pdf.save(`${fields.member_id}-pvc-print-ready-cr80.pdf`)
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
          style={{ display: side === 'front' ? 'block' : 'none', cursor: 'grab', touchAction: 'none' }}
          onPointerDown={onFrontPointerDown}
          onPointerMove={onFrontPointerMove}
          onPointerUp={() => { dragState.current = null }}
          onPointerLeave={() => { dragState.current = null }}
          aria-label="Interactive front CR80 membership card canvas"
        />
        <canvas
          ref={backRef}
          className="id-card-canvas"
          style={{ display: side === 'back' ? 'block' : 'none' }}
          aria-label="Back CR80 membership card canvas"
        />
        <small style={{ color: '#8294ae', marginTop: 10, fontSize: 11, fontFamily: 'var(--mono)' }}>
          {side === 'front' ? 'Tip: Drag Photo, Name Block, or QR Code directly on the card to reposition.' : 'Back preview (CR80 · 85.6 × 54.0 mm)'}
        </small>
      </div>

      <div className="id-studio-controls">
        <div className="id-studio-meta">
          <ShieldCheck size={16} />
          <span>CR80 PVC · 85.6 × 54.0 mm · 300 DPI · Direct QR</span>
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

      <div className="form-grid" style={{ marginTop: 8 }}>
        <label className="form-field"><span>Full Name</span><input value={fields.full_name} onChange={e => setFields({ ...fields, full_name: e.target.value })} /></label>
        <label className="form-field"><span>Designation</span><input value={fields.designation} onChange={e => setFields({ ...fields, designation: e.target.value })} /></label>
        <label className="form-field"><span>Department</span><input value={fields.department} onChange={e => setFields({ ...fields, department: e.target.value })} /></label>
        <label className="form-field"><span>Permanent Member ID</span><input value={fields.member_id} onChange={e => setFields({ ...fields, member_id: e.target.value })} /></label>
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
        <label className="form-field"><span>Name Size ({layout.nameSize}px)</span><input type="range" min={24} max={48} value={layout.nameSize} onChange={e => setLayout({ ...layout, nameSize: Number(e.target.value) })} /></label>
        <label className="form-field"><span>Photo Zoom ({layout.photoZoom.toFixed(1)}×)</span><input type="range" min={1} max={2.4} step={0.1} value={layout.photoZoom} onChange={e => setLayout({ ...layout, photoZoom: Number(e.target.value) })} /></label>
        <label className="form-field"><span>QR Size ({layout.qrPos.size}px)</span><input type="range" min={130} max={220} value={layout.qrPos.size} onChange={e => setLayout({ ...layout, qrPos: { ...layout.qrPos, size: Number(e.target.value) } })} /></label>
        <label className="form-field"><span>Photo X / Y Offset</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="range" min={-80} max={80} value={layout.photoOffsetX} onChange={e => setLayout({ ...layout, photoOffsetX: Number(e.target.value) })} />
            <input type="range" min={-80} max={80} value={layout.photoOffsetY} onChange={e => setLayout({ ...layout, photoOffsetY: Number(e.target.value) })} />
          </div>
        </label>
        <label className="form-field"><span>Official Motto</span><input value={layout.motto} onChange={e => setLayout({ ...layout, motto: e.target.value })} /></label>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
        <label className="button button-small button-outline" style={{ cursor: 'pointer' }}>
          <Upload size={14} /> Upload Photo
          <input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setPhotoSrc)} />
        </label>
        <label className="button button-small button-outline" style={{ cursor: 'pointer' }}>
          <ImageIcon size={14} /> Upload Logo
          <input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setLogoSrc)} />
        </label>
        <label className="button button-small button-outline" style={{ cursor: 'pointer' }}>
          <ImageIcon size={14} /> Upload Background
          <input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setBgSrc)} />
        </label>
        <label className="button button-small button-outline" style={{ cursor: 'pointer' }}>
          <Upload size={14} /> Upload Signature
          <input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setSigSrc)} />
        </label>
      </div>

      <div style={{ marginTop: 14, padding: 14, border: '1px solid var(--line)', background: '#060a13' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span className="panel-label" style={{ margin: 0 }}>DRAW DIGITAL SIGNATURE (APPEARS ON CARD BACK)</span>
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
          placeholder="Template name (e.g. Executive 2026)"
          style={{ background: '#070c16', border: '1px solid var(--line-strong)', padding: '9px 12px', color: '#fff', fontSize: 13 }}
        />
        <button type="button" className="button button-small button-blue" onClick={saveTemplate}>
          <Save size={14} /> Save Template
        </button>
        {templates.map(tpl => (
          <div key={tpl.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--line-strong)', padding: '4px 10px', fontSize: 12 }}>
            <button type="button" className="text-button" style={{ border: 0, padding: 0 }} onClick={() => setLayout(tpl.layout)}>{tpl.name}</button>
            <button type="button" aria-label={`Delete ${tpl.name}`} style={{ background: 'none', border: 0, color: '#ff5a6d', cursor: 'pointer', padding: 0 }} onClick={() => deleteTemplate(tpl.name)}><Trash2 size={12} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}

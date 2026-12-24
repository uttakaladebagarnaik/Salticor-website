import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import {
  Check,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Printer,
  RotateCcw,
  RotateCw,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react'
import { supabase } from '../supabase'
import {
  DEFAULT_LAYOUT_CONFIG,
  DEFAULT_TEXTS,
  OFFICIAL_HOMEPAGE_URL,
  THEMES,
  mergeLayoutConfig,
  type CardLayoutConfig,
  type FontKey,
  type TextElementKey,
  type TextStyleConfig,
  type ThemeKey,
} from './idCardSchema'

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

type DbTemplate = {
  id: string
  name: string
  schema_version: number
  config: CardLayoutConfig
  is_default: boolean
  updated_at: string
}

const CR80_W_MM = 85.6
const CR80_H_MM = 54.0
const CARD_W = 1011
const CARD_H = 638
const RENDER_SCALE = 2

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
    // Fallback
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
  ctx.moveTo(x + c, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c); ctx.lineTo(x + w, y + h - c)
  ctx.lineTo(x + w - c, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h - c); ctx.lineTo(x, y + c)
  ctx.closePath()
}

function drawBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number, color: string, lw = 3) {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y + s); ctx.lineTo(x, y); ctx.lineTo(x + s, y)
  ctx.moveTo(x + w - s, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + s)
  ctx.moveTo(x, y + h - s); ctx.lineTo(x, y + h); ctx.lineTo(x + s, y + h)
  ctx.moveTo(x + w - s, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - s)
  ctx.stroke()
}

function drawSpiderEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, accent: string) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale)
  ctx.strokeStyle = '#f2f6fc'; ctx.lineWidth = 3.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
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

function drawRowIcon(ctx: CanvasRenderingContext2D, kind: 'id' | 'dept' | 'since' | 'access', x: number, y: number) {
  ctx.save(); ctx.strokeStyle = '#dce6f5'; ctx.fillStyle = '#dce6f5'; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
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

function drawStyledText(ctx: CanvasRenderingContext2D, text: string, st: TextStyleConfig, overrideColor?: string) {
  if (!st.visible) return
  ctx.save()
  ctx.font = `${st.italic ? 'italic ' : ''}${st.fontWeight} ${st.fontSize}px ${st.fontFamily}`
  ctx.fillStyle = overrideColor ?? st.color
  ctx.textAlign = st.align
  const lines = text.split('\n')
  const stepY = st.fontSize * st.lineHeight
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const yPos = st.y + i * stepY
    if (st.letterSpacing !== 0) {
      // Manual letter-spacing render for crisp cross-browser consistency
      const chars = Array.from(line)
      const totalWidth = chars.reduce((acc, ch, idx) => acc + ctx.measureText(ch).width + (idx < chars.length - 1 ? st.letterSpacing : 0), 0)
      let cursor = st.align === 'center' ? st.x - totalWidth / 2 : st.align === 'right' ? st.x - totalWidth : st.x
      ctx.textAlign = 'left'
      for (const ch of chars) {
        ctx.fillText(ch, cursor, yPos)
        cursor += ctx.measureText(ch).width + st.letterSpacing
      }
      ctx.textAlign = st.align
    } else {
      ctx.fillText(line, st.x, yPos, st.width > 0 ? st.width : undefined)
    }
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
  const dragRef = useRef<{ kind: 'photo' | 'qr' | TextElementKey; dx: number; dy: number } | null>(null)
  const drawingSig = useRef(false)

  const [side, setSide] = useState<'front' | 'back'>('front')
  const [layout, setLayout] = useState<CardLayoutConfig>(() => structuredClone(DEFAULT_LAYOUT_CONFIG))
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(DEFAULT_LAYOUT_CONFIG))
  const [selectedEl, setSelectedEl] = useState<TextElementKey>('member_id_value')
  const [fields, setFields] = useState({
    full_name: member.full_name,
    designation: member.designation,
    department: member.department ?? 'Technology',
    member_id: member.member_id,
    issue_date: member.issue_date ?? new Date().toISOString().slice(0, 10),
    member_since: member.member_since ?? (member.issue_date ? member.issue_date.slice(0, 4) : String(new Date().getFullYear())),
  })
  const [photoSrc, setPhotoSrc] = useState(member.avatar_url ?? '')
  const [logoSrc, setLogoSrc] = useState('')
  const [bgSrc, setBgSrc] = useState('')
  const [sigSrc, setSigSrc] = useState('')

  // Permanent Supabase template state
  const [templates, setTemplates] = useState<DbTemplate[]>([])
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null)
  const [newTemplateName, setNewTemplateName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const [busyExport, setBusyExport] = useState(false)

  const isDirty = JSON.stringify(layout) !== savedSnapshot

  // Warn before leaving page with unsaved changes
  useEffect(() => {
    if (readOnly || !isDirty) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [readOnly, isDirty])

  // Load saved templates from Supabase on mount (applies default template org-wide!)
  const loadTemplates = async () => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('id_card_templates')
      .select('id,name,schema_version,config,is_default,updated_at')
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false })
    if (error) {
      if (!readOnly) setSaveError(`Database templates unavailable: ${error.message}`)
      return
    }
    const list = (data ?? []) as DbTemplate[]
    setTemplates(list)
    const def = list.find(t => t.is_default) ?? list[0]
    if (def) {
      const merged = mergeLayoutConfig(def.config)
      setActiveTemplateId(def.id)
      setLayout(merged)
      setSavedSnapshot(JSON.stringify(merged))
      setLastSavedAt(def.updated_at)
    }
  }

  useEffect(() => {
    void loadTemplates()
  }, [])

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

  // Render FRONT (4K 2x supersampled)
  const renderFront = async (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = CARD_W * RENDER_SCALE
    canvas.height = CARD_H * RENDER_SCALE
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const t = THEMES[layout.theme]

    const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
    bg.addColorStop(0, t.c1); bg.addColorStop(0.5, t.c2); bg.addColorStop(1, t.c3)
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CARD_W, CARD_H)

    const activeBg = bgSrc || t.bgImage || ''
    if (activeBg) {
      const bgImg = await loadSafeImage(activeBg)
      if (bgImg) {
        ctx.save(); ctx.globalAlpha = bgSrc ? 0.42 : 1
        const ir = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight); const cr = CARD_W / CARD_H
        let dw = CARD_W, dh = CARD_H, dx = 0, dy = 0
        if (ir > cr) { dw = CARD_H * ir; dx = (CARD_W - dw) / 2 } else { dh = CARD_W / ir; dy = (CARD_H - dh) / 2 }
        ctx.drawImage(bgImg, dx, dy, dw, dh); ctx.restore()
      }
    }

    const scrim = ctx.createRadialGradient(515, 315, 60, 515, 315, 310)
    scrim.addColorStop(0, 'rgba(3,5,10,0.78)'); scrim.addColorStop(1, 'rgba(3,5,10,0.08)')
    ctx.fillStyle = scrim; ctx.fillRect(260, 150, 505, 355)

    ctx.fillStyle = 'rgba(220,232,248,0.82)'; ctx.font = '700 12.5px monospace'
    ctx.fillText('SLC://IDENTITY.SYS  |  MEMBER_VERIFICATION  |  CR80  |  v3.0', 74, 48)
    for (let i = 0; i < 18; i++) ctx.fillRect(CARD_W - 168 + i * 5.2, 36, i % 3 === 0 ? 3 : 2, 14)

    if (logoSrc) {
      const lImg = await loadSafeImage(logoSrc)
      if (lImg) ctx.drawImage(lImg, 64, 72, 62, 62)
    } else {
      drawSpiderEmblem(ctx, 102, 102, 0.78, layout.accent)
    }
    ctx.fillStyle = layout.accent; ctx.fillRect(150, 74, 3, 56)

    // Independent Brand Text
    if (layout.texts.brand_salti.visible) {
      const bs = layout.texts.brand_salti
      ctx.font = `${bs.italic ? 'italic ' : ''}${bs.fontWeight} ${bs.fontSize}px ${bs.fontFamily}`
      ctx.fillStyle = bs.color; ctx.fillText('SALTI', bs.x, bs.y)
      const w = ctx.measureText('SALTI').width
      ctx.fillStyle = layout.accent; ctx.fillText('COR', bs.x + w, bs.y)
    }
    drawStyledText(ctx, 'THE CYBER SPIDER', layout.texts.brand_subtitle)

    // Status badge
    const stText = (member.status ?? 'PENDING').toUpperCase()
    const isActive = stText === 'ACTIVE'
    const badgeColor = isActive ? layout.texts.status_badge.color : '#ff475c'
    if (layout.texts.status_badge.visible) {
      const sb = layout.texts.status_badge
      ctx.save(); ctx.shadowColor = badgeColor; ctx.shadowBlur = 16
      chamferPath(ctx, sb.x - sb.width / 2, sb.y - sb.height / 2, sb.width, sb.height, 10)
      ctx.fillStyle = isActive ? 'rgba(6,44,26,0.92)' : 'rgba(46,8,18,0.92)'; ctx.fill()
      ctx.lineWidth = 2.6; ctx.strokeStyle = badgeColor; ctx.stroke(); ctx.shadowBlur = 0
      ctx.fillStyle = badgeColor; ctx.beginPath(); ctx.arc(sb.x - sb.width / 2 + 34, sb.y, 6.5, 0, Math.PI * 2); ctx.fill()
      ctx.font = `${sb.italic ? 'italic ' : ''}${sb.fontWeight} ${sb.fontSize}px ${sb.fontFamily}`
      ctx.textBaseline = 'middle'; ctx.fillText(isActive ? 'ACTIVE' : stText, sb.x - sb.width / 2 + 50, sb.y + 1)
      ctx.textBaseline = 'alphabetic'; ctx.restore()
      ctx.fillStyle = '#e6eef9'; ctx.font = '700 13px monospace'; ctx.textAlign = 'center'
      ctx.fillText(isActive ? 'VERIFIED MEMBER' : 'NOT VERIFIED ACTIVE', sb.x, sb.y + 40); ctx.textAlign = 'left'
    }

    // Portrait frame
    const { x: px, y: py, w: pw, h: ph } = layout.photoPos
    ctx.save(); ctx.shadowColor = layout.accent; ctx.shadowBlur = 22
    chamferPath(ctx, px - 7, py - 7, pw + 14, ph + 14, 24); ctx.strokeStyle = layout.accent; ctx.lineWidth = 3.5; ctx.stroke()
    ctx.shadowBlur = 0
    chamferPath(ctx, px - 3, py - 3, pw + 6, ph + 6, 21)
    const bevel = ctx.createLinearGradient(px, py, px + pw, py + ph)
    bevel.addColorStop(0, '#c8d4e3'); bevel.addColorStop(0.5, '#3b4658'); bevel.addColorStop(1, '#c8d4e3')
    ctx.strokeStyle = bevel; ctx.lineWidth = 5; ctx.stroke(); ctx.restore()

    ctx.save(); chamferPath(ctx, px, py, pw, ph, 19); ctx.clip()
    ctx.fillStyle = '#09111f'; ctx.fillRect(px, py, pw, ph)
    const photo = photoSrc ? await loadSafeImage(photoSrc) : null
    if (photo) {
      const ir = photo.naturalWidth / Math.max(1, photo.naturalHeight); const br = pw / ph
      let dw = pw, dh = ph
      if (ir > br) { dh = ph * layout.photoZoom; dw = dh * ir } else { dw = pw * layout.photoZoom; dh = dw / ir }
      ctx.drawImage(photo, px + (pw - dw) / 2 + layout.photoOffsetX, py + (ph - dh) / 2 + layout.photoOffsetY, dw, dh)
    } else {
      ctx.fillStyle = '#9aaec8'; ctx.font = '700 44px monospace'; ctx.textAlign = 'center'
      ctx.fillText(fields.full_name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2 + 15)
      ctx.textAlign = 'left'
    }
    ctx.restore()

    // Independent Text Elements
    drawStyledText(ctx, '// MEMBER NAME', layout.texts.member_name_label)
    drawStyledText(ctx, fields.full_name, layout.texts.member_name)
    ctx.fillStyle = layout.accent; ctx.fillRect(layout.texts.member_name.x, layout.texts.member_name.y + 12, 424, 2.5)
    drawStyledText(ctx, fields.designation, layout.texts.designation)

    drawRowIcon(ctx, 'id', layout.texts.member_id_label.x - 34, layout.texts.member_id_label.y - 5)
    drawStyledText(ctx, 'MEMBER ID', layout.texts.member_id_label)
    if (layout.texts.member_id_value.visible) {
      const mv = layout.texts.member_id_value
      ctx.save(); ctx.shadowColor = layout.accent; ctx.shadowBlur = 12
      chamferPath(ctx, mv.x, mv.y - mv.height / 2, mv.width, mv.height, 8)
      ctx.fillStyle = 'rgba(22,6,12,0.84)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = layout.accent; ctx.stroke()
      ctx.shadowBlur = 0; ctx.restore()
      drawStyledText(ctx, fields.member_id, { ...mv, x: mv.x + 14, y: mv.y + mv.fontSize * 0.34 })
    }

    drawRowIcon(ctx, 'dept', layout.texts.department_label.x - 34, layout.texts.department_label.y - 5)
    drawStyledText(ctx, 'DEPARTMENT', layout.texts.department_label)
    drawStyledText(ctx, fields.department, layout.texts.department_value)

    drawRowIcon(ctx, 'since', layout.texts.member_since_label.x - 34, layout.texts.member_since_label.y - 5)
    drawStyledText(ctx, 'MEMBER SINCE', layout.texts.member_since_label)
    drawStyledText(ctx, fields.member_since, layout.texts.member_since_value)

    if (member.access_level) {
      drawRowIcon(ctx, 'access', layout.texts.access_level_label.x - 34, layout.texts.access_level_label.y - 5)
      drawStyledText(ctx, 'ACCESS LEVEL', layout.texts.access_level_label)
      if (layout.texts.access_level_value.visible) {
        const av = layout.texts.access_level_value
        ctx.save(); ctx.shadowColor = layout.accent; ctx.shadowBlur = 12
        chamferPath(ctx, av.x, av.y - av.height / 2, av.width, av.height, 8)
        ctx.fillStyle = 'rgba(22,6,12,0.84)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = layout.accent; ctx.stroke()
        ctx.shadowBlur = 0; ctx.restore()
        drawStyledText(ctx, member.access_level.toUpperCase(), { ...av, x: av.x + 14, y: av.y + av.fontSize * 0.34 })
      }
    }

    ctx.fillStyle = 'rgba(195,212,235,0.28)'; ctx.fillRect(740, 224, 1.5, 210)

    // Front QR
    const { x: qx, y: qy, size: qs } = layout.qrPos
    const verifyQrData = await QRCode.toDataURL(member.verify_url, { width: 560, margin: 1, color: { dark: '#04060b', light: '#ffffff' } })
    const verifyQrImg = await loadSafeImage(verifyQrData)
    ctx.save(); ctx.shadowColor = layout.accent; ctx.shadowBlur = 16
    drawBrackets(ctx, qx - 10, qy - 10, qs + 20, qs + 20, 26, layout.accent, 3.6); ctx.restore()
    if (verifyQrImg) { ctx.fillStyle = '#ffffff'; ctx.fillRect(qx, qy, qs, qs); ctx.drawImage(verifyQrImg, qx + 7, qy + 7, qs - 14, qs - 14) }
    drawStyledText(ctx, '[=] VERIFY MEMBER QR', layout.texts.qr_caption)

    // Bottom footer panels
    ctx.fillStyle = 'rgba(6,11,22,0.86)'; ctx.strokeStyle = 'rgba(200,214,232,0.28)'; ctx.lineWidth = 1.4
    chamferPath(ctx, 44, 536, 384, 44, 10); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = layout.accent; ctx.lineWidth = 2.8
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(64 + i * 9, 550); ctx.lineTo(71 + i * 9, 558); ctx.lineTo(64 + i * 9, 566); ctx.stroke() }
    drawStyledText(ctx, layout.motto, layout.texts.footer_motto)

    chamferPath(ctx, CARD_W - 356, 536, 312, 44, 10)
    ctx.fillStyle = 'rgba(6,11,22,0.86)'; ctx.fill(); ctx.strokeStyle = 'rgba(200,214,232,0.28)'; ctx.stroke()
    drawStyledText(ctx, layout.locationText, layout.texts.footer_location)

    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i < 7 ? layout.accent : '#1b7eff'
      ctx.beginPath(); const hx = 374 + i * 19
      ctx.moveTo(hx, 610); ctx.lineTo(hx + 8, 598); ctx.lineTo(hx + 17, 598); ctx.lineTo(hx + 9, 610); ctx.closePath(); ctx.fill()
    }
  }

  // Render BACK (4K 2x supersampled, independent text styles!)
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
    }

    drawStyledText(ctx, 'SALTICOR', layout.texts.back_title)
    drawStyledText(ctx, layout.motto, layout.texts.back_motto)

    ctx.strokeStyle = 'rgba(180,200,228,0.28)'; ctx.beginPath(); ctx.moveTo(56, 162); ctx.lineTo(CARD_W - 56, 162); ctx.stroke()
    chamferPath(ctx, 50, 178, 608, 376, 14)
    ctx.fillStyle = 'rgba(4,8,16,0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(168,195,230,0.22)'; ctx.lineWidth = 1.4; ctx.stroke()

    drawStyledText(ctx, 'ORGANIZATION DETAILS', layout.texts.back_org_heading)
    drawStyledText(ctx, 'A student-led technology organization driven by\ncuriosity, cybersecurity, AI and innovation.', layout.texts.back_org_desc)
    drawStyledText(ctx, 'VERIFICATION INSTRUCTIONS', layout.texts.back_instructions_heading)
    drawStyledText(ctx, '• Scan FRONT QR to verify this member live.\n• Scan BACK QR to open the official website.', layout.texts.back_instructions)
    drawStyledText(ctx, 'OFFICIAL WEBSITE', layout.texts.back_website_label)
    drawStyledText(ctx, layout.website, layout.texts.back_website_value)
    drawStyledText(ctx, 'ISSUE DATE', layout.texts.back_issue_label)
    drawStyledText(ctx, fields.issue_date, layout.texts.back_issue_value)
    drawStyledText(ctx, 'Valid while membership status is ACTIVE.', layout.texts.back_validity)

    const bqs = layout.backQrSize; const bqx = CARD_W - 60 - bqs; const bqy = 190
    const siteQrData = await QRCode.toDataURL(OFFICIAL_HOMEPAGE_URL, { width: 520, margin: 1, color: { dark: '#04060b', light: '#ffffff' } })
    const siteQrImg = await loadSafeImage(siteQrData)
    if (siteQrImg) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bqx, bqy, bqs, bqs)
      ctx.drawImage(siteQrImg, bqx + 7, bqy + 7, bqs - 14, bqs - 14)
      ctx.strokeStyle = layout.accent; ctx.lineWidth = 2.6; ctx.strokeRect(bqx, bqy, bqs, bqs)
    }
    drawStyledText(ctx, 'OFFICIAL WEBSITE QR', layout.texts.back_qr_caption)

    const { x: sx, y: sy, w: sw, h: sh } = layout.sigPos
    if (sigSrc) {
      const sigImg = await loadSafeImage(sigSrc)
      if (sigImg) ctx.drawImage(sigImg, sx, sy, sw, sh)
    }
    ctx.strokeStyle = 'rgba(218,230,245,0.6)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(sx, sy + sh + 4); ctx.lineTo(sx + sw, sy + sh + 4); ctx.stroke()
    drawStyledText(ctx, 'AUTHORIZED SIGNATURE · FOUNDER', layout.texts.back_sig_label)
    drawStyledText(ctx, layout.secondaryPhrase, layout.texts.back_secondary_motto)
  }

  useEffect(() => {
    if (frontRef.current) void renderFront(frontRef.current)
    if (backRef.current) void renderBack(backRef.current)
  }, [layout, fields, photoSrc, logoSrc, bgSrc, sigSrc, member.verify_url, member.status, member.access_level])

  // Direct drag on canvas for photo, QR, or selected text element
  const getPt = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * CARD_W, y: ((e.clientY - r.top) / r.height) * CARD_H }
  }
  const onCanvasDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (readOnly) return
    const pt = getPt(e)
    if (side === 'front' && pt.x >= layout.photoPos.x && pt.x <= layout.photoPos.x + layout.photoPos.w && pt.y >= layout.photoPos.y && pt.y <= layout.photoPos.y + layout.photoPos.h) {
      dragRef.current = { kind: 'photo', dx: pt.x - layout.photoPos.x, dy: pt.y - layout.photoPos.y }
      return
    }
    if (side === 'front' && pt.x >= layout.qrPos.x && pt.x <= layout.qrPos.x + layout.qrPos.size && pt.y >= layout.qrPos.y && pt.y <= layout.qrPos.y + layout.qrPos.size) {
      dragRef.current = { kind: 'qr', dx: pt.x - layout.qrPos.x, dy: pt.y - layout.qrPos.y }
      return
    }
    const el = layout.texts[selectedEl]
    if (el.side === side) {
      dragRef.current = { kind: selectedEl, dx: pt.x - el.x, dy: pt.y - el.y }
    }
  }
  const onCanvasMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (readOnly || !dragRef.current) return
    const pt = getPt(e)
    const { kind, dx, dy } = dragRef.current
    setLayout(prev => {
      if (kind === 'photo') return { ...prev, photoPos: { ...prev.photoPos, x: Math.round(pt.x - dx), y: Math.round(pt.y - dy) } }
      if (kind === 'qr') return { ...prev, qrPos: { ...prev.qrPos, x: Math.round(pt.x - dx), y: Math.round(pt.y - dy) } }
      return {
        ...prev,
        texts: {
          ...prev.texts,
          [kind]: { ...prev.texts[kind], x: Math.round(pt.x - dx), y: Math.round(pt.y - dy) },
        },
      }
    })
  }

  const updateTextStyle = (key: TextElementKey, patch: Partial<TextStyleConfig>) => {
    setLayout(prev => ({
      ...prev,
      texts: { ...prev.texts, [key]: { ...prev.texts[key], ...patch } },
    }))
  }

  const resetElement = (key: TextElementKey) => {
    setLayout(prev => ({ ...prev, texts: { ...prev.texts, [key]: { ...DEFAULT_TEXTS[key] } } }))
  }

  // Permanent Supabase save operations
  const saveChanges = async () => {
    if (!supabase || saving) {
      setSaveError('Supabase is not connected.')
      return
    }
    setSaving(true); setSaveError(''); setSaveMessage('')
    try {
      const target = templates.find(t => t.id === activeTemplateId)
      if (!target) {
        await saveAsNew('SALTICOR Default V3')
        return
      }
      const { data, error } = await supabase
        .from('id_card_templates')
        .update({ config: layout, schema_version: 1 })
        .eq('id', target.id)
        .select('id,updated_at')
        .single()
      if (error || !data) {
        setSaveError(error?.message ?? 'Save failed. Confirm migration 202612250004_id_card_templates.sql is applied and you are signed in as Founder.')
        return
      }
      setSavedSnapshot(JSON.stringify(layout))
      setLastSavedAt(String(data.updated_at))
      setSaveMessage('Saved successfully to Supabase.')
      await loadTemplates()
    } finally {
      setSaving(false)
    }
  }

  const saveAsNew = async (overrideName?: string) => {
    const name = (overrideName ?? newTemplateName).trim()
    if (!name || !supabase || saving) return
    setSaving(true); setSaveError(''); setSaveMessage('')
    try {
      const { data, error } = await supabase
        .from('id_card_templates')
        .insert({ name, schema_version: 1, config: layout, is_default: templates.length === 0 })
        .select('id,updated_at')
        .single()
      if (error || !data) {
        setSaveError(error?.message ?? 'Could not create template.')
        return
      }
      setActiveTemplateId(String(data.id))
      setSavedSnapshot(JSON.stringify(layout))
      setLastSavedAt(String(data.updated_at))
      setNewTemplateName('')
      setSaveMessage(`Saved template "${name}" permanently.`)
      await loadTemplates()
    } finally {
      setSaving(false)
    }
  }

  const setAsDefault = async (id: string) => {
    if (!supabase || saving) return
    setSaving(true); setSaveError(''); setSaveMessage('')
    try {
      await supabase.from('id_card_templates').update({ is_default: false }).eq('is_default', true)
      const { error } = await supabase.from('id_card_templates').update({ is_default: true }).eq('id', id)
      if (error) setSaveError(error.message)
      else {
        setSaveMessage('Set as organization-wide default template.')
        await loadTemplates()
      }
    } finally {
      setSaving(false)
    }
  }

  const deleteDbTemplate = async (id: string) => {
    if (!supabase || saving) return
    setSaving(true); setSaveError(''); setSaveMessage('')
    try {
      const { error } = await supabase.from('id_card_templates').delete().eq('id', id)
      if (error) setSaveError(error.message)
      else {
        setSaveMessage('Template deleted.')
        await loadTemplates()
      }
    } finally {
      setSaving(false)
    }
  }

  const duplicateDbTemplate = async (tpl: DbTemplate) => {
    setNewTemplateName(`${tpl.name} Copy`)
    setLayout(mergeLayoutConfig(tpl.config))
    await saveAsNew(`${tpl.name} Copy`)
  }

  const resetUnsaved = () => {
    setLayout(JSON.parse(savedSnapshot) as CardLayoutConfig)
    setSaveMessage('Reverted unsaved changes.')
    setSaveError('')
  }

  const onUpload = async (e: ChangeEvent<HTMLInputElement>, setter: (url: string) => void) => {
    const file = e.target.files?.[0]; if (!file || !file.type.startsWith('image/')) return
    setter(await readFileAsDataUrl(file))
  }
  const sigDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = sigPadRef.current; const ctx = c?.getContext('2d'); if (!c || !ctx) return
    const r = c.getBoundingClientRect(); drawingSig.current = true
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height)
  }
  const sigMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingSig.current || !sigPadRef.current) return
    const c = sigPadRef.current; const ctx = c.getContext('2d'); if (!ctx) return
    const r = c.getBoundingClientRect()
    ctx.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height); ctx.stroke()
  }
  const sigUp = () => { if (!drawingSig.current || !sigPadRef.current) return; drawingSig.current = false; setSigSrc(sigPadRef.current.toDataURL('image/png')) }
  const clearSig = () => { sigPadRef.current?.getContext('2d')?.clearRect(0, 0, 420, 100); setSigSrc('') }

  const exportPdf = async (mode: 'digital_pdf' | 'physical_pvc') => {
    if (!frontRef.current || !backRef.current) return
    setBusyExport(true)
    await renderFront(frontRef.current); await renderBack(backRef.current)
    const frontImg = frontRef.current.toDataURL('image/png', 1.0)
    const backImg = backRef.current.toDataURL('image/png', 1.0)
    if (mode === 'digital_pdf') {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CR80_W_MM, CR80_H_MM] })
      pdf.addImage(frontImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.addPage([CR80_W_MM, CR80_H_MM], 'landscape'); pdf.addImage(backImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.save(`${fields.member_id}-digital-id-card.pdf`)
    } else {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      pdf.setFontSize(12); pdf.text(`SALTICOR — CR80 PVC Print Sheet (300 DPI) · ${fields.member_id}`, 20, 22)
      const x = 62
      pdf.setFontSize(8); pdf.text('FRONT', x, 46); pdf.addImage(frontImg, 'PNG', x, 50, CR80_W_MM, CR80_H_MM)
      pdf.text('BACK', x, 128); pdf.addImage(backImg, 'PNG', x, 132, CR80_W_MM, CR80_H_MM)
      pdf.save(`${fields.member_id}-pvc-print-cr80.pdf`)
    }
    setBusyExport(false); onIssued?.(mode)
  }

  const activeText = layout.texts[selectedEl]
  const sideTextKeys = (Object.keys(layout.texts) as TextElementKey[]).filter(k => layout.texts[k].side === side)

  return (
    <div className="id-studio">
      <div className="id-studio-preview">
        <canvas
          ref={frontRef}
          className="id-card-canvas"
          style={{ display: side === 'front' ? 'block' : 'none', cursor: readOnly ? 'default' : 'grab', touchAction: readOnly ? 'auto' : 'none' }}
          onPointerDown={onCanvasDown}
          onPointerMove={onCanvasMove}
          onPointerUp={() => { dragRef.current = null }}
          onPointerLeave={() => { dragRef.current = null }}
        />
        <canvas
          ref={backRef}
          className="id-card-canvas"
          style={{ display: side === 'back' ? 'block' : 'none', cursor: readOnly ? 'default' : 'grab', touchAction: readOnly ? 'auto' : 'none' }}
          onPointerDown={onCanvasDown}
          onPointerMove={onCanvasMove}
          onPointerUp={() => { dragRef.current = null }}
          onPointerLeave={() => { dragRef.current = null }}
        />
      </div>

      <div className="id-studio-controls">
        <div className="id-studio-meta">
          <ShieldCheck size={16} />
          <span>CR80 · 85.6 × 54.0 mm · 4K Supersampled{isDirty && !readOnly ? ' · UNSAVED CHANGES' : ''}</span>
        </div>
        <div className="id-studio-actions">
          <button type="button" className="button button-small button-outline" onClick={() => setSide(side === 'front' ? 'back' : 'front')}>
            <RotateCw size={14} /> Show {side === 'front' ? 'Back' : 'Front'}
          </button>
          <button type="button" disabled={busyExport} className="button button-small button-blue" onClick={() => void exportPdf('digital_pdf')}>
            <Download size={14} /> Digital PDF
          </button>
          <button type="button" disabled={busyExport} className="button button-small button-red" onClick={() => void exportPdf('physical_pvc')}>
            <Printer size={14} /> Print-Ready PVC PDF
          </button>
        </div>
      </div>

      {!readOnly && (
        <>
          {/* Permanent Supabase Save Bar */}
          <div style={{ padding: 14, border: '1px solid var(--line-strong)', background: '#070d18', display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="panel-label" style={{ margin: 0 }}>
                PERMANENT TEMPLATE SAVE {lastSavedAt ? `· LAST SAVED ${new Date(lastSavedAt).toLocaleString()}` : ''}
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="button button-small button-outline" disabled={!isDirty || saving} onClick={resetUnsaved}>
                  <RotateCcw size={13} /> Reset Unsaved
                </button>
                <button type="button" className="button button-small button-red" disabled={saving} onClick={() => void saveChanges()}>
                  <Save size={13} /> {saving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </div>
            {saveMessage && <div className="success-inline" style={{ marginTop: 0 }}><Check size={14} /> {saveMessage}</div>}
            {saveError && <div className="form-error" style={{ margin: 0 }}>{saveError}</div>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <input value={newTemplateName} onChange={e => setNewTemplateName(e.target.value)} placeholder="New template name" style={{ background: '#050912', border: '1px solid var(--line-strong)', padding: '8px 11px', color: '#fff', fontSize: 13 }} />
              <button type="button" className="button button-small button-blue" disabled={saving || !newTemplateName.trim()} onClick={() => void saveAsNew()}>
                Save as New Template
              </button>
              {templates.map(tpl => (
                <div key={tpl.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: `1px solid ${tpl.is_default ? '#10e87a' : 'var(--line-strong)'}`, padding: '4px 10px', fontSize: 12 }}>
                  <button type="button" className="text-button" style={{ border: 0, padding: 0 }} onClick={() => { const m = mergeLayoutConfig(tpl.config); setActiveTemplateId(tpl.id); setLayout(m); setSavedSnapshot(JSON.stringify(m)); setLastSavedAt(tpl.updated_at) }}>
                    {tpl.name}{tpl.is_default ? ' ★' : ''}
                  </button>
                  {!tpl.is_default && (
                    <button type="button" title="Set as Organization Default" style={{ background: 'none', border: 0, color: '#10e87a', cursor: 'pointer', padding: 0 }} onClick={() => void setAsDefault(tpl.id)}><Star size={12} /></button>
                  )}
                  <button type="button" title="Duplicate" style={{ background: 'none', border: 0, color: '#5ea5ff', cursor: 'pointer', padding: 0 }} onClick={() => void duplicateDbTemplate(tpl)}><Copy size={12} /></button>
                  <button type="button" title="Delete" style={{ background: 'none', border: 0, color: '#ff5a6d', cursor: 'pointer', padding: 0 }} onClick={() => void deleteDbTemplate(tpl.id)}><Trash2 size={12} /></button>
                </div>
              ))}
            </div>
          </div>

          {/* Individual Text Element Inspector (All 12 Controls!) */}
          <div style={{ padding: 16, border: '1px solid var(--line-strong)', background: '#060b15' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <label className="form-field" style={{ minWidth: 260 }}>
                <span>SELECT {side.toUpperCase()} TEXT ELEMENT TO CUSTOMIZE</span>
                <select value={selectedEl} onChange={e => setSelectedEl(e.target.value as TextElementKey)}>
                  {sideTextKeys.map(k => (
                    <option key={k} value={k}>{layout.texts[k].label}</option>
                  ))}
                </select>
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="button button-small button-outline" onClick={() => updateTextStyle(selectedEl, { visible: !activeText.visible })}>
                  {activeText.visible ? <><Eye size={14} /> Visible</> : <><EyeOff size={14} /> Hidden</>}
                </button>
                <button type="button" className="button button-small button-outline" onClick={() => resetElement(selectedEl)}>
                  <RotateCcw size={14} /> Reset Element
                </button>
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 0 }}>
              <label className="form-field"><span>Font Size ({activeText.fontSize}px)</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="range" min={8} max={72} step={0.5} value={activeText.fontSize} onChange={e => updateTextStyle(selectedEl, { fontSize: Number(e.target.value) })} style={{ flex: 1 }} />
                  <input type="number" min={8} max={72} step={0.5} value={activeText.fontSize} onChange={e => updateTextStyle(selectedEl, { fontSize: Number(e.target.value) })} style={{ width: 70 }} />
                </div>
              </label>
              <label className="form-field"><span>Font Family</span>
                <select value={activeText.fontFamily} onChange={e => updateTextStyle(selectedEl, { fontFamily: e.target.value as FontKey })}>
                  <option value="sans-serif">Modern Sans</option>
                  <option value="monospace">Cyber Mono</option>
                  <option value="Georgia, serif">Editorial Serif</option>
                </select>
              </label>
              <label className="form-field"><span>Font Weight</span>
                <select value={activeText.fontWeight} onChange={e => updateTextStyle(selectedEl, { fontWeight: e.target.value as TextStyleConfig['fontWeight'] })}>
                  {(['400', '500', '600', '700', '800', '900'] as const).map(w => <option key={w} value={w}>{w}</option>)}
                </select>
              </label>
              <label className="form-field"><span>Style Toggles</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className={`button button-small ${Number(activeText.fontWeight) >= 700 ? 'button-blue' : 'button-outline'}`} onClick={() => updateTextStyle(selectedEl, { fontWeight: Number(activeText.fontWeight) >= 700 ? '400' : '800' })}>Bold</button>
                  <button type="button" className={`button button-small ${activeText.italic ? 'button-blue' : 'button-outline'}`} onClick={() => updateTextStyle(selectedEl, { italic: !activeText.italic })}>Italic</button>
                </div>
              </label>
              <label className="form-field"><span>Text Color &amp; HEX</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="color" value={activeText.color} onChange={e => updateTextStyle(selectedEl, { color: e.target.value })} style={{ width: 52, padding: 2, height: 42 }} />
                  <input type="text" value={activeText.color} onChange={e => updateTextStyle(selectedEl, { color: e.target.value })} style={{ flex: 1 }} />
                </div>
              </label>
              <label className="form-field"><span>Alignment</span>
                <select value={activeText.align} onChange={e => updateTextStyle(selectedEl, { align: e.target.value as TextStyleConfig['align'] })}>
                  <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                </select>
              </label>
              <label className="form-field"><span>Letter Spacing ({activeText.letterSpacing}px)</span>
                <input type="range" min={-2} max={10} step={0.2} value={activeText.letterSpacing} onChange={e => updateTextStyle(selectedEl, { letterSpacing: Number(e.target.value) })} />
              </label>
              <label className="form-field"><span>Line Height ({activeText.lineHeight.toFixed(2)})</span>
                <input type="range" min={0.9} max={2.2} step={0.05} value={activeText.lineHeight} onChange={e => updateTextStyle(selectedEl, { lineHeight: Number(e.target.value) })} />
              </label>
              <label className="form-field"><span>X / Y Position</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="number" value={activeText.x} onChange={e => updateTextStyle(selectedEl, { x: Number(e.target.value) })} />
                  <input type="number" value={activeText.y} onChange={e => updateTextStyle(selectedEl, { y: Number(e.target.value) })} />
                </div>
              </label>
              <label className="form-field"><span>Width / Height</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="number" value={activeText.width} onChange={e => updateTextStyle(selectedEl, { width: Number(e.target.value) })} />
                  <input type="number" value={activeText.height} onChange={e => updateTextStyle(selectedEl, { height: Number(e.target.value) })} />
                </div>
              </label>
            </div>
          </div>

          {/* Theme, Photo, Signature & Assets */}
          <div className="form-grid" style={{ marginTop: 8 }}>
            <label className="form-field"><span>Theme Preset</span>
              <select value={layout.theme} onChange={e => { const k = e.target.value as ThemeKey; setLayout({ ...layout, theme: k, accent: THEMES[k].accent }) }}>
                {Object.entries(THEMES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label className="form-field"><span>Accent Color</span><input type="color" value={layout.accent} onChange={e => setLayout({ ...layout, accent: e.target.value })} style={{ padding: 4, height: 42 }} /></label>
            <label className="form-field"><span>Photo Zoom ({layout.photoZoom.toFixed(1)}×)</span><input type="range" min={1} max={2.4} step={0.1} value={layout.photoZoom} onChange={e => setLayout({ ...layout, photoZoom: Number(e.target.value) })} /></label>
            <label className="form-field"><span>Front QR Size ({layout.qrPos.size}px)</span><input type="range" min={140} max={220} value={layout.qrPos.size} onChange={e => setLayout({ ...layout, qrPos: { ...layout.qrPos, size: Number(e.target.value) } })} /></label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><Upload size={14} /> Upload Photo<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setPhotoSrc)} /></label>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><ImageIcon size={14} /> Upload Logo<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setLogoSrc)} /></label>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><ImageIcon size={14} /> Upload Background<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setBgSrc)} /></label>
            <label className="button button-small button-outline" style={{ cursor: 'pointer' }}><Upload size={14} /> Upload Signature<input type="file" accept="image/*" hidden onChange={e => void onUpload(e, setSigSrc)} /></label>
          </div>

          <div style={{ marginTop: 12, padding: 14, border: '1px solid var(--line)', background: '#060a13' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="panel-label" style={{ margin: 0 }}>AUTHORIZED FOUNDER SIGNATURE (CARD BACK)</span>
              <button type="button" className="text-button" onClick={clearSig}><Eraser size={13} /> Clear</button>
            </div>
            <canvas ref={sigPadRef} width={420} height={100} onPointerDown={sigDown} onPointerMove={sigMove} onPointerUp={sigUp} onPointerLeave={sigUp} style={{ width: '100%', maxWidth: 420, height: 90, background: '#0c1322', border: '1px dashed rgba(200,214,232,0.35)', cursor: 'crosshair', touchAction: 'none' }} />
          </div>
        </>
      )}
    </div>
  )
}

import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react'
import QRCode from 'qrcode'
import { Check, Download, Eraser, Image as ImageIcon, Printer, RotateCw, Save, ShieldCheck, Upload } from 'lucide-react'
import { supabase } from '../supabase'
import {
  DEFAULT_LAYOUT_CONFIG,
  OFFICIAL_HOMEPAGE_URL,
  THEMES,
  mergeLayoutConfig,
  type CardLayoutConfig,
  type TextStyleConfig,
} from './idCardSchema'

export type IdCardSubject = {
  member_id: string
  full_name: string
  designation: string
  department?: string | null
  skills?: string[] | null
  institution?: string | null
  avatar_url?: string | null
  issue_date?: string | null
  member_since?: string | null
  access_level?: string | null
  verify_url: string
  status?: string
}

type PersistedAssets = {
  logo_url?: string | null
  logo_path?: string | null
  signature_url?: string | null
  signature_path?: string | null
}

type SavedConfig = CardLayoutConfig & {
  assets?: PersistedAssets
}

const CR80_W_MM = 85.6
const CR80_H_MM = 54.0
const CARD_W = 1011
const CARD_H = 638
const RENDER_SCALE = 2
const STORAGE_BUCKET = 'member-avatars'
const ALLOWED_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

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
    const res = await fetch(src, { mode: 'cors', cache: 'no-store' })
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

function measureSpacedText(ctx: CanvasRenderingContext2D, text: string, letterSpacing: number): number {
  const chars = Array.from(text)
  if (!chars.length) return 0
  return chars.reduce((acc, ch, idx) => acc + ctx.measureText(ch).width + (idx < chars.length - 1 ? letterSpacing : 0), 0)
}

function drawStyledText(ctx: CanvasRenderingContext2D, text: string, st: TextStyleConfig) {
  if (!st.visible) return
  ctx.save()
  ctx.font = `${st.italic ? 'italic ' : ''}${st.fontWeight} ${st.fontSize}px ${st.fontFamily}`
  ctx.fillStyle = st.color
  ctx.textAlign = st.align
  const lines = text.split('\n')
  const stepY = st.fontSize * st.lineHeight
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const yPos = st.y + i * stepY
    if (st.letterSpacing !== 0) {
      const totalWidth = measureSpacedText(ctx, line, st.letterSpacing)
      let cursor = st.align === 'center' ? st.x - totalWidth / 2 : st.align === 'right' ? st.x - totalWidth : st.x
      ctx.textAlign = 'left'
      for (const ch of Array.from(line)) {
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

function drawAutoFitPillValue(ctx: CanvasRenderingContext2D, text: string, st: TextStyleConfig, maxRight: number, accent: string) {
  if (!st.visible) return
  const padX = 14
  const pillX = Math.min(st.x, maxRight - 96)
  const pillW = Math.max(96, Math.min(st.width, maxRight - pillX))
  const availTextW = Math.max(60, pillW - padX * 2)

  ctx.save()
  let size = st.fontSize
  const minSize = 11
  ctx.font = `${st.italic ? 'italic ' : ''}${st.fontWeight} ${size}px ${st.fontFamily}`
  let measured = measureSpacedText(ctx, text, st.letterSpacing)
  while (measured > availTextW && size > minSize) {
    size = Math.max(minSize, size - 0.5)
    ctx.font = `${st.italic ? 'italic ' : ''}${st.fontWeight} ${size}px ${st.fontFamily}`
    measured = measureSpacedText(ctx, text, st.letterSpacing)
  }

  ctx.shadowColor = accent; ctx.shadowBlur = 12
  chamferPath(ctx, pillX, st.y - st.height / 2, pillW, st.height, 8)
  ctx.fillStyle = 'rgba(22,6,12,0.86)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = accent; ctx.stroke()
  ctx.shadowBlur = 0

  ctx.fillStyle = st.color; ctx.textBaseline = 'middle'
  if (st.letterSpacing !== 0) {
    let cursor = pillX + padX + (st.align === 'center' ? Math.max(0, (availTextW - measured) / 2) : st.align === 'right' ? Math.max(0, availTextW - measured) : 0)
    ctx.textAlign = 'left'
    for (const ch of Array.from(text)) {
      ctx.fillText(ch, cursor, st.y + 1)
      cursor += ctx.measureText(ch).width + st.letterSpacing
    }
  } else {
    ctx.textAlign = st.align
    const tx = st.align === 'center' ? pillX + pillW / 2 : st.align === 'right' ? pillX + pillW - padX : pillX + padX
    ctx.fillText(text, tx, st.y + 1)
  }
  ctx.textBaseline = 'alphabetic'
  ctx.restore()
}

function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME[file.type]) return 'Only PNG, JPEG, and WebP images are permitted.'
  if (file.size > MAX_UPLOAD_BYTES) return 'Image exceeds the 5 MB upload limit.'
  return null
}

function withCacheBust(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`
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
  const drawingSig = useRef(false)

  const [side, setSide] = useState<'front' | 'back'>('front')
  const [layout, setLayout] = useState<CardLayoutConfig>(() => structuredClone(DEFAULT_LAYOUT_CONFIG))
  const [templateId, setTemplateId] = useState<string | null>(null)
  const [templateName, setTemplateName] = useState('SALTICOR Default V3')

  // Persisted permanent asset URLs (loaded from Supabase Storage paths stored in DB)
  const [logoUrl, setLogoUrl] = useState<string>('')
  const [signatureUrl, setSignatureUrl] = useState<string>('')
  const [photoUrl, setPhotoUrl] = useState<string>(member.avatar_url ?? '')

  // Editable organization text fields in predefined locked positions
  const [motto, setMotto] = useState(DEFAULT_LAYOUT_CONFIG.motto)
  const [secondaryPhrase, setSecondaryPhrase] = useState(DEFAULT_LAYOUT_CONFIG.secondaryPhrase)
  const [website, setWebsite] = useState(DEFAULT_LAYOUT_CONFIG.website)
  const [locationText, setLocationText] = useState(DEFAULT_LAYOUT_CONFIG.locationText)

  const [busy, setBusy] = useState(false)
  const [busyExport, setBusyExport] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)

  const memberSince = member.member_since ?? (member.issue_date ? member.issue_date.slice(0, 4) : String(new Date().getFullYear()))
  const issueDate = member.issue_date ?? new Date().toISOString().slice(0, 10)

  // Load persisted organization template + permanent logo/signature URLs from Supabase on mount
  const loadPersistedTemplate = async () => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('id_card_templates')
      .select('id,name,config,is_default,updated_at')
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(1)
    if (error) {
      if (!readOnly) setSaveError(`Could not load saved card template: ${error.message}`)
      return
    }
    const row = data?.[0] as { id: string; name: string; config: SavedConfig; updated_at: string } | undefined
    if (!row) return
    const merged = mergeLayoutConfig(row.config)
    setTemplateId(row.id)
    setTemplateName(row.name)
    setLayout(merged)
    setMotto(merged.motto)
    setSecondaryPhrase(merged.secondaryPhrase)
    setWebsite(merged.website)
    setLocationText(merged.locationText)
    setLastSavedAt(row.updated_at)

    const assets = row.config?.assets
    if (assets?.logo_path) {
      setLogoUrl(supabase.storage.from(STORAGE_BUCKET).getPublicUrl(assets.logo_path).data.publicUrl)
    } else if (assets?.logo_url) {
      setLogoUrl(assets.logo_url)
    }
    if (assets?.signature_path) {
      setSignatureUrl(supabase.storage.from(STORAGE_BUCKET).getPublicUrl(assets.signature_path).data.publicUrl)
    } else if (assets?.signature_url) {
      setSignatureUrl(assets.signature_url)
    }
  }

  useEffect(() => {
    void loadPersistedTemplate()
  }, [])

  // Always keep member photo synced from the canonical DB member record
  useEffect(() => {
    setPhotoUrl(member.avatar_url ?? '')
  }, [member.member_id, member.avatar_url])

  // Locked, identical V3 DARK COMMAND front render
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

    if (t.bgImage) {
      const bgImg = await loadSafeImage(t.bgImage)
      if (bgImg) {
        const ir = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight); const cr = CARD_W / CARD_H
        let dw = CARD_W, dh = CARD_H, dx = 0, dy = 0
        if (ir > cr) { dw = CARD_H * ir; dx = (CARD_W - dw) / 2 } else { dh = CARD_W / ir; dy = (CARD_H - dh) / 2 }
        ctx.drawImage(bgImg, dx, dy, dw, dh)
      }
    }

    const scrim = ctx.createRadialGradient(515, 315, 60, 515, 315, 310)
    scrim.addColorStop(0, 'rgba(3,5,10,0.78)'); scrim.addColorStop(1, 'rgba(3,5,10,0.08)')
    ctx.fillStyle = scrim; ctx.fillRect(260, 150, 505, 355)

    ctx.fillStyle = 'rgba(220,232,248,0.82)'; ctx.font = '700 12.5px monospace'
    ctx.fillText('SLC://IDENTITY.SYS  |  MEMBER_VERIFICATION  |  CR80  |  v3.0', 74, 48)
    for (let i = 0; i < 18; i++) ctx.fillRect(CARD_W - 168 + i * 5.2, 36, i % 3 === 0 ? 3 : 2, 14)

    if (logoUrl) {
      const lImg = await loadSafeImage(logoUrl)
      if (lImg) ctx.drawImage(lImg, 64, 72, 62, 62)
      else drawSpiderEmblem(ctx, 102, 102, 0.78, layout.accent)
    } else {
      drawSpiderEmblem(ctx, 102, 102, 0.78, layout.accent)
    }
    ctx.fillStyle = layout.accent; ctx.fillRect(150, 74, 3, 56)

    const bs = layout.texts.brand_salti
    ctx.font = `${bs.italic ? 'italic ' : ''}${bs.fontWeight} ${bs.fontSize}px ${bs.fontFamily}`
    ctx.fillStyle = bs.color; ctx.fillText('SALTI', bs.x, bs.y)
    const w = ctx.measureText('SALTI').width
    ctx.fillStyle = layout.accent; ctx.fillText('COR', bs.x + w, bs.y)
    drawStyledText(ctx, 'THE CYBER SPIDER', layout.texts.brand_subtitle)

    const stText = (member.status ?? 'PENDING').toUpperCase()
    const isActive = stText === 'ACTIVE'
    const badgeColor = isActive ? layout.texts.status_badge.color : '#ff475c'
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
    const photo = photoUrl ? await loadSafeImage(photoUrl) : null
    if (photo) {
      const ir = photo.naturalWidth / Math.max(1, photo.naturalHeight); const br = pw / ph
      let dw = pw, dh = ph
      if (ir > br) { dh = ph; dw = dh * ir } else { dw = pw; dh = dw / ir }
      ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) * 0.2, dw, dh)
    } else {
      ctx.fillStyle = '#9aaec8'; ctx.font = '700 44px monospace'; ctx.textAlign = 'center'
      ctx.fillText(member.full_name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2 + 15)
      ctx.textAlign = 'left'
    }
    ctx.restore()

    const qrSafeRight = Math.min(layout.qrPos.x - 24, 734)
    drawStyledText(ctx, '// MEMBER NAME', layout.texts.member_name_label)
    drawStyledText(ctx, member.full_name, layout.texts.member_name)
    ctx.fillStyle = layout.accent; ctx.fillRect(layout.texts.member_name.x, layout.texts.member_name.y + 12, Math.max(180, qrSafeRight - layout.texts.member_name.x), 2.5)
    drawStyledText(ctx, member.designation, layout.texts.designation)

    drawRowIcon(ctx, 'id', layout.texts.member_id_label.x - 34, layout.texts.member_id_label.y - 5)
    drawStyledText(ctx, 'MEMBER ID', layout.texts.member_id_label)
    drawAutoFitPillValue(ctx, member.member_id, layout.texts.member_id_value, qrSafeRight, layout.accent)

    drawRowIcon(ctx, 'dept', layout.texts.department_label.x - 34, layout.texts.department_label.y - 5)
    drawStyledText(ctx, 'SKILLS', layout.texts.department_label)
    const skillsLabel = member.skills && member.skills.length > 0 ? member.skills.join(', ').trim() : ''
    if (skillsLabel) {
      const sv = layout.texts.department_value
      const maxSkillW = Math.max(80, Math.min(sv.width, qrSafeRight - sv.x))
      ctx.save()
      let skillSize = sv.fontSize
      const minSkillSize = 11
      ctx.font = `${sv.italic ? 'italic ' : ''}${sv.fontWeight} ${skillSize}px ${sv.fontFamily}`
      while (measureSpacedText(ctx, skillsLabel, sv.letterSpacing) > maxSkillW && skillSize > minSkillSize) {
        skillSize = Math.max(minSkillSize, skillSize - 0.5)
        ctx.font = `${sv.italic ? 'italic ' : ''}${sv.fontWeight} ${skillSize}px ${sv.fontFamily}`
      }
      ctx.fillStyle = sv.color
      ctx.textAlign = sv.align
      ctx.fillText(skillsLabel, sv.x, sv.y, maxSkillW)
      ctx.restore()
    }

    drawRowIcon(ctx, 'since', layout.texts.member_since_label.x - 34, layout.texts.member_since_label.y - 5)
    drawStyledText(ctx, 'MEMBER SINCE', layout.texts.member_since_label)
    drawStyledText(ctx, memberSince, layout.texts.member_since_value)

    if (member.access_level) {
      drawRowIcon(ctx, 'access', layout.texts.access_level_label.x - 34, layout.texts.access_level_label.y - 5)
      drawStyledText(ctx, 'ACCESS LEVEL', layout.texts.access_level_label)
      drawAutoFitPillValue(ctx, member.access_level.toUpperCase(), layout.texts.access_level_value, qrSafeRight, layout.accent)
    }

    ctx.fillStyle = 'rgba(195,212,235,0.28)'; ctx.fillRect(qrSafeRight + 10, 224, 1.5, 210)

    const { x: qx, y: qy, size: qs } = layout.qrPos
    const verifyQrData = await QRCode.toDataURL(member.verify_url, { width: 560, margin: 1, color: { dark: '#04060b', light: '#ffffff' } })
    const verifyQrImg = await loadSafeImage(verifyQrData)
    ctx.save(); ctx.shadowColor = layout.accent; ctx.shadowBlur = 16
    drawBrackets(ctx, qx - 10, qy - 10, qs + 20, qs + 20, 26, layout.accent, 3.6); ctx.restore()
    if (verifyQrImg) { ctx.fillStyle = '#ffffff'; ctx.fillRect(qx, qy, qs, qs); ctx.drawImage(verifyQrImg, qx + 7, qy + 7, qs - 14, qs - 14) }
    drawStyledText(ctx, '[=] VERIFY MEMBER QR', layout.texts.qr_caption)

    ctx.fillStyle = 'rgba(6,11,22,0.86)'; ctx.strokeStyle = 'rgba(200,214,232,0.28)'; ctx.lineWidth = 1.4
    chamferPath(ctx, 44, 536, 384, 44, 10); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = layout.accent; ctx.lineWidth = 2.8
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(64 + i * 9, 550); ctx.lineTo(71 + i * 9, 558); ctx.lineTo(64 + i * 9, 566); ctx.stroke() }
    drawStyledText(ctx, motto, layout.texts.footer_motto)

    chamferPath(ctx, CARD_W - 356, 536, 312, 44, 10)
    ctx.fillStyle = 'rgba(6,11,22,0.86)'; ctx.fill(); ctx.strokeStyle = 'rgba(200,214,232,0.28)'; ctx.stroke()
    drawStyledText(ctx, locationText, layout.texts.footer_location)

    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i < 7 ? layout.accent : '#1b7eff'
      ctx.beginPath(); const hx = 374 + i * 19
      ctx.moveTo(hx, 610); ctx.lineTo(hx + 8, 598); ctx.lineTo(hx + 17, 598); ctx.lineTo(hx + 9, 610); ctx.closePath(); ctx.fill()
    }
  }

  // Locked, identical V3 DARK COMMAND back render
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
    drawStyledText(ctx, motto, layout.texts.back_motto)
    ctx.strokeStyle = 'rgba(180,200,228,0.28)'; ctx.beginPath(); ctx.moveTo(56, 162); ctx.lineTo(CARD_W - 56, 162); ctx.stroke()
    chamferPath(ctx, 50, 178, 608, 376, 14)
    ctx.fillStyle = 'rgba(4,8,16,0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(168,195,230,0.22)'; ctx.lineWidth = 1.4; ctx.stroke()

    drawStyledText(ctx, 'ORGANIZATION DETAILS', layout.texts.back_org_heading)
    drawStyledText(ctx, 'A student-led technology organization driven by\ncuriosity, cybersecurity, AI and innovation.', layout.texts.back_org_desc)
    drawStyledText(ctx, 'VERIFICATION INSTRUCTIONS', layout.texts.back_instructions_heading)
    drawStyledText(ctx, '• Scan FRONT QR to verify this member live.\n• Scan BACK QR to open the official website.', layout.texts.back_instructions)
    drawStyledText(ctx, 'OFFICIAL WEBSITE', layout.texts.back_website_label)
    drawStyledText(ctx, website, layout.texts.back_website_value)
    drawStyledText(ctx, 'ISSUE DATE', layout.texts.back_issue_label)
    drawStyledText(ctx, issueDate, layout.texts.back_issue_value)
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
    if (signatureUrl) {
      const sigImg = await loadSafeImage(signatureUrl)
      if (sigImg) ctx.drawImage(sigImg, sx, sy, sw, sh)
    }
    ctx.strokeStyle = 'rgba(218,230,245,0.6)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(sx, sy + sh + 4); ctx.lineTo(sx + sw, sy + sh + 4); ctx.stroke()
    drawStyledText(ctx, 'AUTHORIZED SIGNATURE · FOUNDER', layout.texts.back_sig_label)
    drawStyledText(ctx, secondaryPhrase, layout.texts.back_secondary_motto)
  }

  useEffect(() => {
    if (frontRef.current) void renderFront(frontRef.current)
    if (backRef.current) void renderBack(backRef.current)
  }, [layout, member, photoUrl, logoUrl, signatureUrl, motto, secondaryPhrase, website, locationText])

  // Persist organization template JSON + permanent Storage paths to public.id_card_templates
  const upsertOrgTemplate = async (assetPatch: PersistedAssets = {}) => {
    if (!supabase) {
      setSaveError('Supabase is not connected.')
      return false
    }
    const { data: existing } = await supabase
      .from('id_card_templates')
      .select('id,config')
      .order('is_default', { ascending: false })
      .limit(1)
    const currentRow = existing?.[0] as { id: string; config: SavedConfig } | undefined
    const mergedAssets: PersistedAssets = { ...(currentRow?.config?.assets ?? {}), ...assetPatch }
    const nextConfig: SavedConfig = {
      ...layout,
      motto,
      secondaryPhrase,
      website,
      locationText,
      assets: mergedAssets,
    }

    if (currentRow?.id || templateId) {
      const targetId = currentRow?.id ?? templateId!
      const { data, error } = await supabase
        .from('id_card_templates')
        .update({ config: nextConfig, schema_version: 1, is_default: true })
        .eq('id', targetId)
        .select('id,updated_at')
        .single()
      if (error || !data) {
        setSaveError(error?.message ?? 'Failed to persist template settings in database.')
        return false
      }
      setTemplateId(String(data.id))
      setLastSavedAt(String(data.updated_at))
      return true
    }

    const { data, error } = await supabase
      .from('id_card_templates')
      .insert({ name: templateName, schema_version: 1, config: nextConfig, is_default: true })
      .select('id,updated_at')
      .single()
    if (error || !data) {
      setSaveError(error?.message ?? 'Failed to create template record in database.')
      return false
    }
    setTemplateId(String(data.id))
    setLastSavedAt(String(data.updated_at))
    return true
  }

  // Permanent upload to Supabase Storage + DB persistence (no local-only state / Blob URLs!)
  const uploadOrgAsset = async (file: File, kind: 'logo' | 'signature') => {
    const validationErr = validateImageFile(file)
    if (validationErr) { setSaveError(validationErr); return }
    if (!supabase) { setSaveError('Supabase is not connected.'); return }
    setBusy(true); setSaveError(''); setSaveMessage('')
    try {
      const ext = ALLOWED_MIME[file.type]
      const objectPath = `organization/${kind}/${kind}.${ext}`
      const { error: uploadErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(objectPath, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
      if (uploadErr) {
        setSaveError(`Storage upload failed: ${uploadErr.message}`)
        return
      }
      const publicUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath).data.publicUrl
      const patch: PersistedAssets =
        kind === 'logo'
          ? { logo_path: objectPath, logo_url: publicUrl }
          : { signature_path: objectPath, signature_url: publicUrl }
      const dbOk = await upsertOrgTemplate(patch)
      if (!dbOk) return
      const freshUrl = withCacheBust(publicUrl)
      if (kind === 'logo') setLogoUrl(freshUrl)
      else setSignatureUrl(freshUrl)
      setSaveMessage(`${kind === 'logo' ? 'Organization logo' : 'Founder signature'} uploaded & saved permanently.`)
    } finally {
      setBusy(false)
    }
  }

  const uploadMemberPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const validationErr = validateImageFile(file)
    if (validationErr) { setSaveError(validationErr); return }
    if (!supabase) { setSaveError('Supabase is not connected.'); return }
    setBusy(true); setSaveError(''); setSaveMessage('')
    try {
      const ext = ALLOWED_MIME[file.type]
      const safeId = member.member_id.replace(/[^A-Za-z0-9_-]/g, '')
      const objectPath = `members/${safeId}/photo.${ext}`
      const { error: uploadErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(objectPath, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
      if (uploadErr) {
        setSaveError(`Photo upload failed: ${uploadErr.message}`)
        return
      }
      const publicUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath).data.publicUrl
      const { error: dbErr } = await supabase.rpc('admin_set_member_avatar', {
        p_member_id: member.member_id,
        p_avatar_url: publicUrl,
      })
      if (dbErr) {
        setSaveError(`Photo uploaded to Storage, but saving URL to member record failed: ${dbErr.message}`)
        return
      }
      setPhotoUrl(withCacheBust(publicUrl))
      setSaveMessage(`Member photo uploaded & saved permanently for ${member.member_id}.`)
    } finally {
      setBusy(false)
    }
  }

  // Save drawn signature permanently to Supabase Storage
  const saveDrawnSignature = async () => {
    const c = sigPadRef.current
    if (!c) return
    const blob = await new Promise<Blob | null>(resolve => c.toBlob(resolve, 'image/png'))
    if (!blob) { setSaveError('Could not capture drawn signature.'); return }
    const file = new File([blob], 'signature.png', { type: 'image/png' })
    await uploadOrgAsset(file, 'signature')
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
  const sigUp = () => { drawingSig.current = false }
  const clearSigPad = () => { sigPadRef.current?.getContext('2d')?.clearRect(0, 0, 420, 100) }

  const saveOrgText = async () => {
    setBusy(true); setSaveError(''); setSaveMessage('')
    try {
      const ok = await upsertOrgTemplate()
      if (ok) setSaveMessage('Organization card text saved permanently.')
    } finally {
      setBusy(false)
    }
  }

  const exportPdf = async (mode: 'digital_pdf' | 'physical_pvc') => {
    if (!frontRef.current || !backRef.current) return
    setBusyExport(true)
    await renderFront(frontRef.current)
    await renderBack(backRef.current)
    const frontImg = frontRef.current.toDataURL('image/png', 1.0)
    const backImg = backRef.current.toDataURL('image/png', 1.0)
    const { jsPDF } = await import('jspdf')
    if (mode === 'digital_pdf') {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CR80_W_MM, CR80_H_MM] })
      pdf.addImage(frontImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.addPage([CR80_W_MM, CR80_H_MM], 'landscape'); pdf.addImage(backImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM)
      pdf.save(`${member.member_id}-digital-id-card.pdf`)
    } else {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      pdf.setFontSize(12); pdf.text(`SALTICOR — CR80 PVC Print Sheet (300 DPI) · ${member.member_id}`, 20, 22)
      const x = 62
      pdf.setFontSize(8); pdf.text('FRONT', x, 46); pdf.addImage(frontImg, 'PNG', x, 50, CR80_W_MM, CR80_H_MM)
      pdf.text('BACK', x, 128); pdf.addImage(backImg, 'PNG', x, 132, CR80_W_MM, CR80_H_MM)
      pdf.save(`${member.member_id}-pvc-print-cr80.pdf`)
    }
    setBusyExport(false)
    onIssued?.(mode)
  }

  return (
    <div className="id-studio">
      <div className="id-studio-preview">
        <canvas ref={frontRef} className="id-card-canvas" style={{ display: side === 'front' ? 'block' : 'none' }} />
        <canvas ref={backRef} className="id-card-canvas" style={{ display: side === 'back' ? 'block' : 'none' }} />
      </div>

      <div className="id-studio-controls">
        <div className="id-studio-meta">
          <ShieldCheck size={16} />
          <span>Fixed CR80 Design · 85.6 × 54.0 mm · 4K Quality{lastSavedAt ? ` · Saved ${new Date(lastSavedAt).toLocaleDateString()}` : ''}</span>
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
          {saveMessage && <div className="success-inline" role="status"><Check size={14} /> {saveMessage}</div>}
          {saveError && <div className="form-error" role="alert">{saveError}</div>}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
            <label className="button button-small button-red" style={{ cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 }}>
              <Upload size={14} /> Upload Member Photo
              <input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp" hidden onChange={e => void uploadMemberPhoto(e)} />
            </label>
            <label className="button button-small button-blue" style={{ cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 }}>
              <ImageIcon size={14} /> Upload Organization Logo
              <input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void uploadOrgAsset(f, 'logo') }} />
            </label>
            <label className="button button-small button-outline" style={{ cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 }}>
              <Upload size={14} /> Upload Founder Signature
              <input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void uploadOrgAsset(f, 'signature') }} />
            </label>
          </div>

          <div style={{ marginTop: 12, padding: 14, border: '1px solid var(--line)', background: '#060a13' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="panel-label" style={{ margin: 0 }}>DRAW &amp; SAVE FOUNDER SIGNATURE (PERMANENT STORAGE)</span>
              <div style={{ display: 'flex', gap: 12 }}>
                <button type="button" className="text-button" onClick={clearSigPad}><Eraser size={13} /> Clear</button>
                <button type="button" className="button button-small button-blue" disabled={busy} onClick={() => void saveDrawnSignature()}>
                  <Save size={13} /> {busy ? 'Saving…' : 'Save Signature'}
                </button>
              </div>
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

          <div className="form-grid" style={{ marginTop: 12 }}>
            <label className="form-field"><span>Official Motto</span><input value={motto} onChange={e => setMotto(e.target.value)} /></label>
            <label className="form-field"><span>Secondary Phrase (Card Back)</span><input value={secondaryPhrase} onChange={e => setSecondaryPhrase(e.target.value)} /></label>
            <label className="form-field"><span>Official Website URL</span><input value={website} onChange={e => setWebsite(e.target.value)} /></label>
            <label className="form-field"><span>Organization Location</span><input value={locationText} onChange={e => setLocationText(e.target.value)} /></label>
          </div>
          <button type="button" className="button button-small button-red" disabled={busy} onClick={() => void saveOrgText()}>
            <Save size={14} /> {busy ? 'Saving…' : 'Save Organization Text'}
          </button>
        </>
      )}
    </div>
  )
}

import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react'
import QRCode from 'qrcode'
import { Check, Download, Eraser, Image as ImageIcon, Loader2, Printer, RotateCw, Save, ShieldCheck, Upload } from 'lucide-react'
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
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return new Promise(resolve => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => resolve(null)
      el.src = src
    })
  }

  // Prefer CORS fetch -> same-origin blob: URL so canvas export (toDataURL) is never tainted.
  const fetchAttempts: RequestInit[] = [
    { mode: 'cors', credentials: 'omit', cache: 'no-store' },
    { mode: 'cors', credentials: 'omit' },
  ]
  for (const init of fetchAttempts) {
    let objectUrl: string | null = null
    try {
      const res = await fetch(src, init)
      if (res.ok) {
        const blob = await res.blob()
        objectUrl = URL.createObjectURL(blob)
        const img = await new Promise<HTMLImageElement | null>(resolve => {
          const el = new Image()
          el.onload = () => resolve(el)
          el.onerror = () => resolve(null)
          el.src = objectUrl!
        })
        if (img) {
          window.setTimeout(() => URL.revokeObjectURL(objectUrl!), 8000)
          return img
        }
        URL.revokeObjectURL(objectUrl)
      }
    } catch {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }

  // Final fallback strictly with crossOrigin='anonymous' so a blocked host fails cleanly instead of tainting canvas.
  return new Promise(resolve => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = () => resolve(null)
    el.src = src
  })
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  window.setTimeout(() => {
    anchor.remove()
    URL.revokeObjectURL(url)
  }, 5000)
}

function canvasToPngDataUrl(canvas: HTMLCanvasElement, sideLabel: string): string {
  try {
    return canvas.toDataURL('image/png', 1.0)
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Canvas export blocked'
    throw new Error(`Could not export card ${sideLabel} image (${reason}). Check that all uploaded images allow CORS access.`)
  }
}

function sanitizeFilenameId(raw: string): string {
  return (raw || 'MEMBER').trim().replace(/[^A-Za-z0-9_-]+/g, '_')
}

function drawCropMarks(
  pdf: {
    setDrawColor: (r: number, g: number, b: number) => void
    setLineWidth: (w: number) => void
    setLineDashPattern?: (pattern: number[], phase: number) => void
    line: (x1: number, y1: number, x2: number, y2: number) => void
    rect: (x: number, y: number, w: number, h: number, style?: string) => void
  },
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const gap = 1.5
  const len = 5.5
  pdf.setDrawColor(180, 180, 180)
  pdf.setLineWidth(0.18)
  if (typeof pdf.setLineDashPattern === 'function') {
    pdf.setLineDashPattern([1.5, 1.5], 0)
  }
  pdf.rect(x, y, w, h, 'S')
  if (typeof pdf.setLineDashPattern === 'function') {
    pdf.setLineDashPattern([], 0)
  }

  // Solid black registration crop marks at all 4 corners
  pdf.setDrawColor(20, 20, 20)
  pdf.setLineWidth(0.28)
  // Top-left
  pdf.line(x - gap - len, y, x - gap, y)
  pdf.line(x, y - gap - len, x, y - gap)
  // Top-right
  pdf.line(x + w + gap, y, x + w + gap + len, y)
  pdf.line(x + w, y - gap - len, x + w, y - gap)
  // Bottom-left
  pdf.line(x - gap - len, y + h, x - gap, y + h)
  pdf.line(x, y + h + gap, x, y + h + gap + len)
  // Bottom-right
  pdf.line(x + w + gap, y + h, x + w + gap + len, y + h)
  pdf.line(x + w, y + h + gap, x + w, y + h + gap + len)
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

function normalizeSkills(raw?: string[] | null): string[] {
  if (!raw || raw.length === 0) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const entry of raw) {
    if (typeof entry !== 'string') continue
    const parts = entry.split(/[,;|]/g)
    for (const part of parts) {
      const cleaned = part.replace(/\s+/g, ' ').trim()
      if (!cleaned) continue
      const key = cleaned.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push(cleaned)
    }
  }
  return out
}

function wrapSkillsIntoLines(
  ctx: CanvasRenderingContext2D,
  items: string[],
  maxWidth: number,
  separator = ', ',
): string[] | null {
  if (items.length === 0) return []
  const lines: string[] = []
  let current = ''
  for (const item of items) {
    const candidate = current ? `${current}${separator}${item}` : item
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else if (!current) {
      // Single skill exceeds one line: split by words
      const words = item.split(' ')
      let wordLine = ''
      for (const word of words) {
        const nextWordLine = wordLine ? `${wordLine} ${word}` : word
        if (ctx.measureText(nextWordLine).width <= maxWidth) {
          wordLine = nextWordLine
        } else {
          if (wordLine) lines.push(wordLine)
          if (lines.length >= 2) return null
          if (ctx.measureText(word).width > maxWidth) return null
          wordLine = word
        }
      }
      current = wordLine
    } else {
      lines.push(current)
      if (lines.length >= 2) return null
      if (ctx.measureText(item).width > maxWidth) return null
      current = item
    }
  }
  if (current) lines.push(current)
  return lines.length <= 2 ? lines : null
}

function layoutSkillsText(
  ctx: CanvasRenderingContext2D,
  rawSkills: string[] | null | undefined,
  maxWidth: number,
  fontFamily: string,
  fontWeight: string,
): { lines: string[]; fontSize: number } {
  const skills = normalizeSkills(rawSkills)
  if (skills.length === 0) return { lines: [], fontSize: 16 }

  const preferredSize = 17
  const minSize = 14.5

  // 1) Try to show ALL skills naturally within 2 lines at the largest readable size
  for (let size = preferredSize; size >= minSize; size -= 0.5) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`
    const fitted = wrapSkillsIntoLines(ctx, skills, maxWidth)
    if (fitted) {
      return { lines: fitted, fontSize: size }
    }
  }

  // 2) Intentional shortened display at minSize (never shrink below readable minimum)
  ctx.font = `${fontWeight} ${minSize}px ${fontFamily}`
  for (let count = skills.length - 1; count >= 1; count--) {
    const remaining = skills.length - count
    const suffix = `+${remaining} more`
    const subset = skills.slice(0, count)
    // Try appending " +N more" to the last item or as a separate trailing label
    const last = subset[subset.length - 1]
    const withSuffix = [...subset.slice(0, -1), `${last} ${suffix}`]
    const fitted = wrapSkillsIntoLines(ctx, withSuffix, maxWidth)
    if (fitted) {
      return { lines: fitted, fontSize: minSize }
    }
  }

  // 3) Extreme single long skill fallback: wrap up to 2 lines and ellipsis only if needed
  const single = skills[0]
  const moreTag = skills.length > 1 ? ` +${skills.length - 1} more` : ''
  const target = `${single}${moreTag}`
  const words = target.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const cand = line ? `${line} ${w}` : w
    if (ctx.measureText(cand).width <= maxWidth) {
      line = cand
    } else {
      if (line) lines.push(line)
      if (lines.length === 1) {
        // Fill second line with safe ellipsis if still overflowing
        let clipped = w
        while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1)
        }
        lines.push(`${clipped}…`)
        return { lines, fontSize: minSize }
      }
      line = w
    }
  }
  if (line && lines.length < 2) lines.push(line)
  if (lines.length === 0) {
    let clipped = single
    while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
      clipped = clipped.slice(0, -1)
    }
    lines.push(`${clipped}…`)
  }
  return { lines: lines.slice(0, 2), fontSize: minSize }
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
  const [exportMode, setExportMode] = useState<'digital_pdf' | 'physical_pvc' | null>(null)
  const [exportMessage, setExportMessage] = useState('')
  const [exportError, setExportError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const busyExport = exportMode !== null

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

    // Carefully spaced metadata rows to give SKILLS generous 2-line readability without overlapping QR or other rows
    const rowLabelX = layout.texts.member_id_label.x
    const idRowY = 314
    const skillsRowY = 362
    const sinceRowY = 428
    const accessRowY = 474

    drawRowIcon(ctx, 'id', rowLabelX - 34, idRowY - 5)
    drawStyledText(ctx, 'MEMBER ID', { ...layout.texts.member_id_label, y: idRowY })
    drawAutoFitPillValue(ctx, member.member_id, { ...layout.texts.member_id_value, y: idRowY - 4 }, qrSafeRight, layout.accent)

    drawRowIcon(ctx, 'dept', rowLabelX - 34, skillsRowY - 5)
    drawStyledText(ctx, 'SKILLS', { ...layout.texts.department_label, x: rowLabelX, y: skillsRowY })
    if (layout.texts.department_value.visible) {
      const sv = layout.texts.department_value
      const skillsStartX = rowLabelX + 92 // 432px — clears "SKILLS" label (~62px) with generous breathing room
      const maxSkillW = Math.max(120, qrSafeRight - 8 - skillsStartX)
      const skillFontFamily = sv.fontFamily || 'sans-serif'
      const skillFontWeight = '700'
      const { lines: skillLines, fontSize: skillSize } = layoutSkillsText(
        ctx,
        member.skills,
        maxSkillW,
        skillFontFamily,
        skillFontWeight,
      )
      if (skillLines.length > 0) {
        ctx.save()
        ctx.font = `${skillFontWeight} ${skillSize}px ${skillFontFamily}`
        ctx.fillStyle = sv.color || '#eef4fc'
        ctx.textAlign = 'left'
        const lineHeight = Math.round(skillSize * 1.32)
        const baseY = skillLines.length === 1 ? skillsRowY + 1 : skillsRowY - 3
        for (let i = 0; i < skillLines.length; i++) {
          ctx.fillText(skillLines[i], skillsStartX, baseY + i * lineHeight)
        }
        ctx.restore()
      }
    }

    drawRowIcon(ctx, 'since', rowLabelX - 34, sinceRowY - 5)
    drawStyledText(ctx, 'MEMBER SINCE', { ...layout.texts.member_since_label, x: rowLabelX, y: sinceRowY })
    drawStyledText(ctx, memberSince, { ...layout.texts.member_since_value, y: sinceRowY + 2 })

    if (member.access_level) {
      drawRowIcon(ctx, 'access', rowLabelX - 34, accessRowY - 5)
      drawStyledText(ctx, 'ACCESS LEVEL', { ...layout.texts.access_level_label, x: rowLabelX, y: accessRowY })
      drawAutoFitPillValue(ctx, member.access_level.toUpperCase(), { ...layout.texts.access_level_value, y: accessRowY - 4 }, qrSafeRight, layout.accent)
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
    drawStyledText(ctx, '• Scan FRONT QR to verify this member live.\n• Scan BACK QR to view public portfolio.', layout.texts.back_instructions)
    drawStyledText(ctx, 'OFFICIAL WEBSITE', layout.texts.back_website_label)
    drawStyledText(ctx, website, layout.texts.back_website_value)
    drawStyledText(ctx, 'ISSUE DATE', layout.texts.back_issue_label)
    drawStyledText(ctx, issueDate, layout.texts.back_issue_value)
    drawStyledText(ctx, 'Valid while membership status is ACTIVE.', layout.texts.back_validity)

    const bqs = layout.backQrSize; const bqx = CARD_W - 60 - bqs; const bqy = 190
    // Dynamic member-specific public Portfolio QR (keeps front verification QR untouched!)
    const portfolioOrigin = (typeof window !== 'undefined' ? window.location.origin : OFFICIAL_HOMEPAGE_URL).replace(/\/+$/, '')
    const memberPortfolioUrl = `${portfolioOrigin}/portfolio/${encodeURIComponent(member.member_id)}`
    const portfolioQrData = await QRCode.toDataURL(memberPortfolioUrl, { width: 520, margin: 1, color: { dark: '#04060b', light: '#ffffff' } })
    const portfolioQrImg = await loadSafeImage(portfolioQrData)
    if (portfolioQrImg) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bqx, bqy, bqs, bqs)
      ctx.drawImage(portfolioQrImg, bqx + 7, bqy + 7, bqs - 14, bqs - 14)
      ctx.strokeStyle = layout.accent; ctx.lineWidth = 2.6; ctx.strokeRect(bqx, bqy, bqs, bqs)
    }
    drawStyledText(ctx, 'MEMBER PORTFOLIO QR', layout.texts.back_qr_caption)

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
    if (exportMode !== null) return
    setExportMode(mode)
    setExportError('')
    setExportMessage('')
    try {
      // Use dedicated offscreen canvases so export never races with live preview renders
      const offFront = document.createElement('canvas')
      const offBack = document.createElement('canvas')
      await renderFront(offFront)
      await renderBack(offBack)

      const frontImg = canvasToPngDataUrl(offFront, 'front')
      const backImg = canvasToPngDataUrl(offBack, 'back')

      const { jsPDF } = await import('jspdf')
      const safeId = sanitizeFilenameId(member.member_id)

      if (mode === 'digital_pdf') {
        const pdf = new jsPDF({
          orientation: 'landscape',
          unit: 'mm',
          format: [CR80_W_MM, CR80_H_MM],
          compress: true,
        })
        pdf.addImage(frontImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM, undefined, 'FAST')
        pdf.addPage([CR80_W_MM, CR80_H_MM], 'landscape')
        pdf.addImage(backImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM, undefined, 'FAST')

        const filename = `SALTICOR_ID_${safeId}.pdf`
        const blob = pdf.output('blob')
        if (!blob || blob.size === 0) {
          throw new Error('Generated Digital PDF was empty.')
        }
        triggerBlobDownload(blob, filename)
        setExportMessage(`Downloaded ${filename} (2 pages · CR80 85.6 × 54.0 mm).`)
      } else {
        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: 'a4',
          compress: true,
        })
        const pageW = pdf.internal.pageSize.getWidth()
        const x = (pageW - CR80_W_MM) / 2 // 62.2 mm — centered at exact 1:1 CR80 scale

        pdf.setTextColor(20, 24, 34)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(13)
        pdf.text('SALTICOR — CR80 PVC PRINT SHEET (100% SCALE · 600 DPI)', 20, 22)

        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(9.5)
        pdf.setTextColor(80, 88, 104)
        pdf.text(`Member: ${member.full_name}   |   ID: ${member.member_id}   |   Trim Size: 85.6 × 54.0 mm`, 20, 29)
        pdf.text('Print at 100% / Actual Size (do NOT scale to fit). Cut along dashed guide using corner crop marks.', 20, 35)

        // FRONT card with exact physical dimensions + crop marks
        const frontY = 50
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(8.5)
        pdf.setTextColor(40, 44, 54)
        pdf.text('FRONT', x, frontY - 8)
        drawCropMarks(pdf, x, frontY, CR80_W_MM, CR80_H_MM)
        pdf.addImage(frontImg, 'PNG', x, frontY, CR80_W_MM, CR80_H_MM, undefined, 'FAST')

        // BACK card with exact physical dimensions + crop marks
        const backY = 132
        pdf.text('BACK', x, backY - 8)
        drawCropMarks(pdf, x, backY, CR80_W_MM, CR80_H_MM)
        pdf.addImage(backImg, 'PNG', x, backY, CR80_W_MM, CR80_H_MM, undefined, 'FAST')

        // 50 mm scale calibration bar
        const calY = 216
        pdf.setDrawColor(20, 20, 20)
        pdf.setLineWidth(0.35)
        pdf.line(x, calY, x + 50, calY)
        for (let mm = 0; mm <= 50; mm += 10) {
          pdf.line(x + mm, calY - (mm % 50 === 0 ? 3 : 2), x + mm, calY + (mm % 50 === 0 ? 3 : 2))
        }
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(7.5)
        pdf.setTextColor(80, 88, 104)
        pdf.text('Scale Check: 50 mm (verify with ruler before PVC printing)', x, calY + 7)

        const filename = `SALTICOR_ID_${safeId}_PVC_PRINT.pdf`
        const blob = pdf.output('blob')
        if (!blob || blob.size === 0) {
          throw new Error('Generated Print-Ready PVC PDF was empty.')
        }
        triggerBlobDownload(blob, filename)
        setExportMessage(`Downloaded ${filename} (A4 · exact 85.6 × 54.0 mm with crop marks).`)
      }

      onIssued?.(mode)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error while generating PDF.'
      console.error('[IdCardStudio] PDF export failed:', err)
      setExportError(`PDF export failed: ${msg}`)
    } finally {
      setExportMode(null)
    }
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
            {exportMode === 'digital_pdf' ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
            {exportMode === 'digital_pdf' ? 'Generating PDF…' : 'Digital PDF'}
          </button>
          <button type="button" disabled={busyExport} className="button button-small button-red" onClick={() => void exportPdf('physical_pvc')}>
            {exportMode === 'physical_pvc' ? <Loader2 size={14} className="spin" /> : <Printer size={14} />}
            {exportMode === 'physical_pvc' ? 'Generating PVC PDF…' : 'Print-Ready PVC PDF'}
          </button>
        </div>
      </div>

      {exportMessage && <div className="success-inline" role="status"><Check size={14} /> {exportMessage}</div>}
      {exportError && <div className="form-error" role="alert">{exportError}</div>}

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

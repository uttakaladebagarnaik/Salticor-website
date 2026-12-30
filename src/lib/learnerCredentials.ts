import QRCode from 'qrcode'

export type LearnerCredentialData = {
  learner_id: string
  full_name: string
  college: string
  course: string
  current_year: string
  welcome_certificate_id: string
  issued_at: string
  status: 'active' | 'revoked'
  verification_token?: string | null
  avatar_url?: string | null
  photo_data_url?: string | null
  subtrack?: string | null
  level?: string | null
}

export type DepartmentLeadSignature = {
  name: string
  title: string
  signatureUrl: string
  signaturePath?: string
}

export type LearnerStudioConfig = {
  signerName: string
  signerTitle: string
  cardTagline: string
  certHeading: string
  certSubtitle: string
  signatureUrl: string
  signaturePath?: string
  departmentLeads?: Record<string, DepartmentLeadSignature>
}

export const LEARNER_DEPARTMENTS = [
  { key: 'cybersecurity', label: 'Cybersecurity' },
  { key: 'ai_ml', label: 'AI & Machine Learning' },
  { key: 'software_dev', label: 'Software Development' },
  { key: 'data_analytics', label: 'Data Analytics' },
  { key: 'general_tech', label: 'General Tech' },
] as const

export const DEFAULT_LEARNER_STUDIO_CONFIG: LearnerStudioConfig = {
  signerName: 'UTTAKALADEBA GARNAIK',
  signerTitle: 'FOUNDER & TEAM LEADER · SALTICOR',
  cardTagline: 'FIVE MINDS. ONE WEB. ZERO LIMITS.',
  certHeading: 'CERTIFICATE OF MEMBERSHIP',
  certSubtitle: 'WELCOME LEARNER CREDENTIAL',
  signatureUrl: '',
  signaturePath: '',
  departmentLeads: {},
}

export const LEARNER_DISCLAIMER =
  'Organizer-issued credential by SALTICOR. Not a government-registered or accredited academic qualification.'

const CR80_W_MM = 85.6
const CR80_H_MM = 54.0
const CARD_W = 1011
const CARD_H = 638
const CARD_SCALE = 2
const CERT_W = 1485
const CERT_H = 1050

const PRODUCTION_SITE_URL = 'https://salticor-website.uttakaladeba-codes.workers.dev'

function getPublicSiteOrigin(): string {
  const configuredSite = (import.meta.env?.VITE_SITE_URL as string | undefined)?.trim()
  if (configuredSite && /^https:\/\//i.test(configuredSite)) {
    return configuredSite.replace(/\/+$/, '')
  }
  if (typeof window !== 'undefined' && /^https:\/\//i.test(window.location.origin)) {
    return window.location.origin.replace(/\/+$/, '')
  }
  // Never embed http://localhost:* into scannable PDF/PVC QR codes
  return PRODUCTION_SITE_URL
}

function getVerifyUrl(token: string, view: 'id' | 'certificate'): string {
  return `${getPublicSiteOrigin()}/verify-learner/${encodeURIComponent(token)}?view=${view}`
}

export function loadSafeImage(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return new Promise(resolve => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = src
    })
  }
  return (async () => {
    for (const init of [
      { mode: 'cors' as const, credentials: 'omit' as const, cache: 'no-store' as const },
      { mode: 'cors' as const, credentials: 'omit' as const },
    ]) {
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
    return new Promise<HTMLImageElement | null>(resolve => {
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.onload = () => resolve(el)
      el.onerror = () => resolve(null)
      el.src = src
    })
  })()
}

function canvasToPngDataUrl(canvas: HTMLCanvasElement, label: string): string {
  try {
    return canvas.toDataURL('image/png', 1.0)
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Canvas export blocked'
    throw new Error(`Could not export ${label} (${reason}). Ensure uploaded images allow CORS access.`)
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  window.setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 5000)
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
  if (typeof pdf.setLineDashPattern === 'function') pdf.setLineDashPattern([1.5, 1.5], 0)
  pdf.rect(x, y, w, h, 'S')
  if (typeof pdf.setLineDashPattern === 'function') pdf.setLineDashPattern([], 0)
  pdf.setDrawColor(20, 20, 20)
  pdf.setLineWidth(0.28)
  pdf.line(x - gap - len, y, x - gap, y)
  pdf.line(x, y - gap - len, x, y - gap)
  pdf.line(x + w + gap, y, x + w + gap + len, y)
  pdf.line(x + w, y - gap - len, x + w, y - gap)
  pdf.line(x - gap - len, y + h, x - gap, y + h)
  pdf.line(x, y + h + gap, x, y + h + gap + len)
  pdf.line(x + w + gap, y + h, x + w + gap + len, y + h)
  pdf.line(x + w, y + h + gap, x + w, y + h + gap + len)
}

function drawCyberGridAndWeb(ctx: CanvasRenderingContext2D, w: number, h: number, cx: number, cy: number, maxR: number, opacity = 0.14) {
  ctx.save()
  // Subtle cyber grid
  ctx.strokeStyle = `rgba(180, 198, 224, ${opacity * 0.45})`
  ctx.lineWidth = 1
  const step = Math.round(Math.min(w, h) / 14)
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  // Geometric spider-web watermark
  ctx.strokeStyle = `rgba(255, 46, 68, ${opacity})`
  ctx.lineWidth = 1.2
  const spokes = 12
  for (let i = 0; i < spokes; i++) {
    const angle = (Math.PI * 2 * i) / spokes
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR)
    ctx.stroke()
  }
  for (const frac of [0.22, 0.4, 0.58, 0.76, 0.94]) {
    ctx.beginPath()
    for (let i = 0; i <= spokes; i++) {
      const angle = (Math.PI * 2 * i) / spokes
      const px = cx + Math.cos(angle) * maxR * frac
      const py = cy + Math.sin(angle) * maxR * frac
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
  }
  ctx.restore()
}

function drawCornerBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number, color: string, lw = 3) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'square'
  ctx.beginPath()
  ctx.moveTo(x, y + s); ctx.lineTo(x, y); ctx.lineTo(x + s, y)
  ctx.moveTo(x + w - s, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + s)
  ctx.moveTo(x, y + h - s); ctx.lineTo(x, y + h); ctx.lineTo(x + s, y + h)
  ctx.moveTo(x + w - s, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - s)
  ctx.stroke()
  ctx.restore()
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const clean = (text || '').trim()
  if (ctx.measureText(clean).width <= maxWidth) return clean
  let out = clean
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1)
  }
  return `${out}…`
}

function drawMinimalSpiderEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, accent = '#ff2e44') {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  ctx.strokeStyle = '#eef3fa'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const legs: Array<Array<[number, number]>> = [
    [[-9, -7], [-24, -20], [-36, -20], [-43, -7]],
    [[-10, 0], [-27, -7], [-39, 4], [-32, 16]],
    [[-9, 6], [-24, 11], [-32, 24], [-23, 35]],
    [[9, -7], [24, -20], [36, -20], [43, -7]],
    [[10, 0], [27, -7], [39, 4], [32, 16]],
    [[9, 6], [24, 11], [32, 24], [23, 35]],
  ]
  for (const pts of legs) {
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()
  }
  ctx.fillStyle = '#0f1117'
  ctx.beginPath()
  ctx.moveTo(0, -16); ctx.lineTo(-9, -5); ctx.lineTo(-8, 12); ctx.lineTo(0, 23); ctx.lineTo(8, 12); ctx.lineTo(9, -5)
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.moveTo(0, -7); ctx.lineTo(-4.5, 3.5); ctx.lineTo(0, 14); ctx.lineTo(4.5, 3.5)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

export async function renderLearnerIdFront(
  canvas: HTMLCanvasElement,
  learner: LearnerCredentialData,
  studio: LearnerStudioConfig = DEFAULT_LEARNER_STUDIO_CONFIG,
  previewPlaceholder = false,
): Promise<void> {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = CARD_W * CARD_SCALE
  canvas.height = CARD_H * CARD_SCALE
  ctx.setTransform(CARD_SCALE, 0, 0, CARD_SCALE, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // Deep obsidian background
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#08090c')
  bg.addColorStop(0.55, '#0f1117')
  bg.addColorStop(1, '#08090c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  // Subtle crimson glow wash (top-right)
  const glow = ctx.createRadialGradient(CARD_W * 0.78, CARD_H * 0.2, 20, CARD_W * 0.78, CARD_H * 0.2, 340)
  glow.addColorStop(0, 'rgba(255, 46, 68, 0.16)')
  glow.addColorStop(1, 'rgba(255, 46, 68, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  drawCyberGridAndWeb(ctx, CARD_W, CARD_H, CARD_W * 0.78, CARD_H * 0.28, 320, 0.14)

  // Hairline outer frame & glowing corner brackets
  ctx.strokeStyle = 'rgba(200, 212, 230, 0.24)'
  ctx.lineWidth = 2
  ctx.strokeRect(18, 18, CARD_W - 36, CARD_H - 36)
  drawCornerBrackets(ctx, 14, 14, CARD_W - 28, CARD_H - 28, 42, '#ff2e44', 4)

  // Header
  drawMinimalSpiderEmblem(ctx, 84, 86, 0.72, '#ff2e44')
  ctx.fillStyle = '#ff2e44'
  ctx.fillRect(128, 56, 3, 60)
  ctx.font = '900 42px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('SALTI', 148, 92)
  const saltiW = ctx.measureText('SALTI').width
  ctx.fillStyle = '#ff2e44'
  ctx.fillText('COR', 148 + saltiW, 92)
  ctx.font = '700 13px monospace'
  ctx.fillStyle = '#c8d6e8'
  ctx.fillText('THE CYBER SPIDER  ·  LEARNER CREDENTIAL', 150, 115)

  // Right identity tag (NO "ACTIVE" badge/dot/pill!)
  ctx.strokeStyle = learner.status === 'revoked' ? '#ff2e44' : 'rgba(200, 214, 232, 0.45)'
  ctx.fillStyle = learner.status === 'revoked' ? 'rgba(255,46,68,0.16)' : 'rgba(20, 24, 34, 0.85)'
  ctx.lineWidth = 2
  ctx.fillRect(722, 56, 238, 44)
  ctx.strokeRect(722, 56, 238, 44)
  ctx.font = '800 14px monospace'
  ctx.fillStyle = learner.status === 'revoked' ? '#ff5d73' : '#f1f5fb'
  ctx.textAlign = 'center'
  ctx.fillText(learner.status === 'revoked' ? 'CREDENTIAL REVOKED' : 'REGISTERED LEARNER', 841, 83)
  ctx.textAlign = 'left'

  // Thin horizontal separator
  ctx.fillStyle = 'rgba(255, 46, 68, 0.55)'
  ctx.fillRect(46, 136, CARD_W - 92, 1.5)

  // Photo frame (avatar or clean initials placeholder)
  const px = 48, py = 166, pw = 216, ph = 266
  ctx.fillStyle = '#0c1018'
  ctx.fillRect(px, py, pw, ph)
  const photoSrc = learner.photo_data_url || learner.avatar_url || null
  const avatar = photoSrc ? await loadSafeImage(photoSrc) : null
  if (avatar) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(px, py, pw, ph)
    ctx.clip()
    const ir = avatar.naturalWidth / Math.max(1, avatar.naturalHeight)
    const br = pw / ph
    let dw = pw, dh = ph
    if (ir > br) { dh = ph; dw = dh * ir } else { dw = pw; dh = dw / ir }
    ctx.drawImage(avatar, px + (pw - dw) / 2, py + (ph - dh) * 0.2, dw, dh)
    ctx.restore()
  } else {
    const initials = (learner.full_name || 'LR')
      .split(/\s+/)
      .filter(Boolean)
      .map(p => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    ctx.strokeStyle = 'rgba(255, 46, 68, 0.28)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(px + 18, py + 18, pw - 36, ph - 36)
    ctx.fillStyle = '#9db1cc'
    ctx.font = '800 54px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(initials, px + pw / 2, py + ph / 2 + 12)
    ctx.font = '700 11px monospace'
    ctx.fillStyle = '#6f84a0'
    ctx.fillText('LEARNER PHOTO', px + pw / 2, py + ph - 34)
    ctx.textAlign = 'left'
  }
  ctx.strokeStyle = 'rgba(200, 214, 232, 0.36)'
  ctx.lineWidth = 2
  ctx.strokeRect(px, py, pw, ph)
  drawCornerBrackets(ctx, px - 5, py - 5, pw + 10, ph + 10, 20, '#ff2e44', 3)

  // Center Details Column (strictly stops before QR column)
  const cx = 296
  const maxColW = 420
  const issueStr = learner.issued_at ? learner.issued_at.slice(0, 10) : new Date().toISOString().slice(0, 10)

  ctx.font = '700 12.5px monospace'
  ctx.fillStyle = '#ff5d73'
  ctx.fillText('// REGISTERED LEARNER', cx, 186)

  ctx.font = '900 34px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(truncateText(ctx, learner.full_name, maxColW), cx, 226)

  ctx.fillStyle = '#ff2e44'
  ctx.fillRect(cx, 240, maxColW, 2)

  // Learner ID panel
  ctx.font = '700 12px monospace'
  ctx.fillStyle = '#94a8c4'
  ctx.fillText('LEARNER ID', cx, 274)
  ctx.fillStyle = 'rgba(255, 46, 68, 0.14)'
  ctx.strokeStyle = '#ff2e44'
  ctx.lineWidth = 1.8
  ctx.fillRect(cx, 284, 276, 40)
  ctx.strokeRect(cx, 284, 276, 40)
  ctx.font = '800 22px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(learner.learner_id, cx + 14, 311)

  // Department / Course
  ctx.font = '700 12px monospace'
  ctx.fillStyle = '#94a8c4'
  ctx.fillText('TRACK / COURSE', cx, 354)
  ctx.font = '700 18px sans-serif'
  ctx.fillStyle = '#eef3fa'
  ctx.fillText(truncateText(ctx, `${learner.course} · ${learner.current_year}`, maxColW), cx, 378)

  // College (cleanly truncated if long)
  ctx.font = '700 12px monospace'
  ctx.fillStyle = '#94a8c4'
  ctx.fillText('INSTITUTION', cx, 412)
  ctx.font = '600 16px sans-serif'
  ctx.fillStyle = '#d3deee'
  ctx.fillText(truncateText(ctx, learner.college, maxColW), cx, 434)

  // Issue Date
  ctx.font = '700 12px monospace'
  ctx.fillStyle = '#94a8c4'
  ctx.fillText('ISSUE DATE', cx, 468)
  ctx.font = '700 16px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(issueStr, cx, 490)

  // Dedicated Right QR Area
  const qs = 196
  const qx = CARD_W - 48 - qs // 767
  const qy = 186
  ctx.strokeStyle = 'rgba(200, 214, 232, 0.2)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(qx - 24, 174)
  ctx.lineTo(qx - 24, 492)
  ctx.stroke()

  const qrPayload = learner.verification_token
    ? getVerifyUrl(learner.verification_token, 'id')
    : previewPlaceholder
    ? 'https://salticor-website.uttakaladeba-codes.workers.dev/verify-learner/PREVIEW-ONLY'
    : ''
  if (qrPayload) {
    const qrData = await QRCode.toDataURL(qrPayload, {
      width: 520,
      margin: 1,
      color: { dark: '#08090c', light: '#ffffff' },
    })
    const qrImg = await loadSafeImage(qrData)
    if (qrImg) {
      drawCornerBrackets(ctx, qx - 9, qy - 9, qs + 18, qs + 18, 24, '#ff2e44', 3.2)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(qx, qy, qs, qs)
      ctx.drawImage(qrImg, qx + 7, qy + 7, qs - 14, qs - 14)
    }
  }
  ctx.font = '700 12.5px monospace'
  ctx.fillStyle = '#eef3fa'
  ctx.textAlign = 'center'
  ctx.fillText(previewPlaceholder && !learner.verification_token ? 'SAMPLE QR (PREVIEW)' : 'VERIFY LEARNER ID', qx + qs / 2, qy + qs + 28)
  ctx.textAlign = 'left'

  // Signature Block (bottom-right below QR)
  const sigX = qx - 6, sigY = 434, sigW = qs + 12, sigH = 44
  if (studio.signatureUrl) {
    const sigImg = await loadSafeImage(studio.signatureUrl)
    if (sigImg) {
      const sr = sigImg.naturalWidth / Math.max(1, sigImg.naturalHeight)
      let dw = sigW, dh = dw / sr
      if (dh > sigH) { dh = sigH; dw = dh * sr }
      ctx.drawImage(sigImg, sigX + (sigW - dw) / 2, sigY + (sigH - dh), dw, dh)
    }
  }
  ctx.strokeStyle = 'rgba(200, 214, 232, 0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(sigX, sigY + sigH + 3)
  ctx.lineTo(sigX + sigW, sigY + sigH + 3)
  ctx.stroke()
  ctx.font = '700 10.5px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.fillText(truncateText(ctx, studio.signerName, sigW), sigX + sigW / 2, sigY + sigH + 18)
  ctx.font = '600 8.5px monospace'
  ctx.fillStyle = '#ff5d73'
  ctx.fillText(truncateText(ctx, studio.signerTitle, sigW + 20), sigX + sigW / 2, sigY + sigH + 31)
  ctx.textAlign = 'left'

  // Bottom bar
  ctx.fillStyle = 'rgba(15, 17, 23, 0.92)'
  ctx.fillRect(20, 560, CARD_W - 40, 56)
  ctx.strokeStyle = 'rgba(255, 46, 68, 0.35)'
  ctx.lineWidth = 1.2
  ctx.strokeRect(20, 560, CARD_W - 40, 56)
  ctx.font = '700 12.5px monospace'
  ctx.fillStyle = '#e5edf8'
  ctx.fillText(truncateText(ctx, studio.cardTagline, 520), 46, 593)
  ctx.font = '600 11px monospace'
  ctx.fillStyle = '#94a8c4'
  ctx.textAlign = 'right'
  ctx.fillText('ORGANIZER-ISSUED · NON-ACCREDITED', CARD_W - 46, 593)
  ctx.textAlign = 'left'
}

export async function renderLearnerIdBack(
  canvas: HTMLCanvasElement,
  learner: LearnerCredentialData,
  studio: LearnerStudioConfig = DEFAULT_LEARNER_STUDIO_CONFIG,
): Promise<void> {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = CARD_W * CARD_SCALE
  canvas.height = CARD_H * CARD_SCALE
  ctx.setTransform(CARD_SCALE, 0, 0, CARD_SCALE, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#08090c')
  bg.addColorStop(0.5, '#0f1117')
  bg.addColorStop(1, '#08090c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  drawCyberGridAndWeb(ctx, CARD_W, CARD_H, CARD_W / 2, CARD_H / 2, 420, 0.16)

  ctx.strokeStyle = 'rgba(200, 212, 230, 0.24)'
  ctx.lineWidth = 2
  ctx.strokeRect(18, 18, CARD_W - 36, CARD_H - 36)
  drawCornerBrackets(ctx, 14, 14, CARD_W - 28, CARD_H - 28, 42, '#ff2e44', 4)

  drawMinimalSpiderEmblem(ctx, CARD_W / 2, 92, 0.85, '#ff2e44')
  ctx.font = '900 32px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.fillText('SALTICOR — REGISTERED LEARNER', CARD_W / 2, 162)
  ctx.font = '700 13px monospace'
  ctx.fillStyle = '#ff5d73'
  ctx.fillText(studio.cardTagline, CARD_W / 2, 188)

  // Center info box (NO email, phone, motivation, or internal UUID!) — shifted left to give QR clean quiet zone
  const bx = 56, by = 216, bw = 640, bh = 266
  ctx.fillStyle = 'rgba(8, 9, 12, 0.84)'
  ctx.fillRect(bx, by, bw, bh)
  ctx.strokeStyle = 'rgba(200, 214, 232, 0.28)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(bx, by, bw, bh)

  ctx.textAlign = 'left'
  ctx.font = '800 13.5px monospace'
  ctx.fillStyle = '#ff5d73'
  ctx.fillText('CREDENTIAL IDENTIFICATION & TERMS', bx + 28, by + 38)

  ctx.font = '700 18px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(`LEARNER ID: ${learner.learner_id}`, bx + 28, by + 76)

  const rules = [
    '• Approved SALTICOR Learner community credential.',
    '• Does NOT grant Founder or Core Team privileges.',
    '• Scan FRONT QR to verify live credential status.',
    '• Revoked credentials show REVOKED on verification.',
    `• Organizer-issued · Non-accredited qualification.`,
  ]
  ctx.font = '500 15.5px sans-serif'
  ctx.fillStyle = '#d5e0ef'
  rules.forEach((line, i) => {
    ctx.fillText(line, bx + 28, by + 118 + i * 28)
  })

  // Dedicated Right Back-Side QR -> Official SALTICOR Website Homepage
  const bqs = 186
  const bqx = CARD_W - 56 - bqs // 769
  const bqy = 236
  const websiteQrData = await QRCode.toDataURL(`${getPublicSiteOrigin()}/`, {
    width: 480,
    margin: 1,
    color: { dark: '#08090c', light: '#ffffff' },
  })
  const websiteQrImg = await loadSafeImage(websiteQrData)
  if (websiteQrImg) {
    drawCornerBrackets(ctx, bqx - 8, bqy - 8, bqs + 16, bqs + 16, 22, '#ff2e44', 3.2)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(bqx, bqy, bqs, bqs)
    ctx.drawImage(websiteQrImg, bqx + 8, bqy + 8, bqs - 16, bqs - 16)
  }
  ctx.textAlign = 'center'
  ctx.font = '700 12px monospace'
  ctx.fillStyle = '#eef3fa'
  ctx.fillText('VISIT SALTICOR WEBSITE', bqx + bqs / 2, bqy + bqs + 26)
  ctx.textAlign = 'left'

  // Footer
  ctx.textAlign = 'center'
  ctx.font = '700 12.5px monospace'
  ctx.fillStyle = '#9db1cc'
  ctx.fillText('SALTICOR · BHUBANESWAR, ODISHA, INDIA · salticor.official@gmail.com', CARD_W / 2, 540)
  ctx.font = '600 11px monospace'
  ctx.fillStyle = '#6f84a0'
  ctx.fillText('WE LEARN TOGETHER. WE BUILD TOGETHER. WE WIN TOGETHER.', CARD_W / 2, 570)
  ctx.textAlign = 'left'
}

export async function renderLearnerCertificate(
  canvas: HTMLCanvasElement,
  learner: LearnerCredentialData,
  studio: LearnerStudioConfig = DEFAULT_LEARNER_STUDIO_CONFIG,
  previewPlaceholder = false,
): Promise<void> {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = CERT_W
  canvas.height = CERT_H
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  // Obsidian cyber background
  const bg = ctx.createLinearGradient(0, 0, CERT_W, CERT_H)
  bg.addColorStop(0, '#08090c')
  bg.addColorStop(0.5, '#0f1117')
  bg.addColorStop(1, '#08090c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CERT_W, CERT_H)

  // Subtle crimson corner ambient glows
  const g1 = ctx.createRadialGradient(120, 120, 20, 120, 120, 420)
  g1.addColorStop(0, 'rgba(255, 46, 68, 0.14)')
  g1.addColorStop(1, 'rgba(255, 46, 68, 0)')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, CERT_W, CERT_H)

  const g2 = ctx.createRadialGradient(CERT_W - 120, CERT_H - 120, 20, CERT_W - 120, CERT_H - 120, 460)
  g2.addColorStop(0, 'rgba(255, 46, 68, 0.12)')
  g2.addColorStop(1, 'rgba(255, 46, 68, 0)')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, CERT_W, CERT_H)

  drawCyberGridAndWeb(ctx, CERT_W, CERT_H, CERT_W / 2, CERT_H * 0.44, 520, 0.12)

  // Double hairline tech border + glowing corner brackets
  ctx.strokeStyle = 'rgba(200, 214, 232, 0.3)'
  ctx.lineWidth = 3
  ctx.strokeRect(42, 42, CERT_W - 84, CERT_H - 84)
  ctx.strokeStyle = 'rgba(255, 46, 68, 0.6)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(56, 56, CERT_W - 112, CERT_H - 112)
  drawCornerBrackets(ctx, 32, 32, CERT_W - 64, CERT_H - 64, 70, '#ff2e44', 6)

  // Top emblem & brand
  drawMinimalSpiderEmblem(ctx, CERT_W / 2, 138, 1.15, '#ff2e44')
  ctx.textAlign = 'center'
  ctx.font = '900 48px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('SALTICOR', CERT_W / 2, 224)
  ctx.font = '700 17px monospace'
  ctx.fillStyle = '#ff5d73'
  ctx.fillText('THE CYBER SPIDER  ·  ' + studio.cardTagline, CERT_W / 2, 258)

  // Headings
  ctx.fillStyle = 'rgba(255, 46, 68, 0.5)'
  ctx.fillRect(CERT_W / 2 - 220, 286, 440, 2)

  ctx.font = '800 42px sans-serif'
  ctx.fillStyle = '#f1f5fb'
  ctx.fillText(truncateText(ctx, studio.certHeading, 1100), CERT_W / 2, 354)
  ctx.font = '700 19px monospace'
  ctx.fillStyle = '#9fb4d0'
  ctx.fillText(truncateText(ctx, studio.certSubtitle, 980), CERT_W / 2, 392)

  // Recipient
  ctx.font = '500 22px sans-serif'
  ctx.fillStyle = '#b9c9de'
  ctx.fillText('This credential is proudly issued to', CERT_W / 2, 466)

  ctx.font = '900 66px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(truncateText(ctx, learner.full_name.toUpperCase(), 1180), CERT_W / 2, 548)

  ctx.fillStyle = '#ff2e44'
  ctx.fillRect(CERT_W / 2 - 290, 572, 580, 3)

  // Body (distinct REGISTERED LEARNER identity, NO "ACTIVE" text)
  const levelLabel = learner.level ? ` (${learner.level.charAt(0).toUpperCase() + learner.level.slice(1)})` : ''
  const trackText = learner.subtrack
    ? `${learner.course} — ${learner.subtrack}${levelLabel}`
    : `${learner.college}  ·  ${learner.course} (${learner.current_year})`
  ctx.font = '600 23px sans-serif'
  ctx.fillStyle = '#dce6f5'
  ctx.fillText('in recognition of approval as a REGISTERED LEARNER at SALTICOR — The Cyber Spider.', CERT_W / 2, 626)
  ctx.font = '500 20px sans-serif'
  ctx.fillStyle = '#a9bed8'
  ctx.fillText(truncateText(ctx, trackText, 1120), CERT_W / 2, 666)

  const issueStr = learner.issued_at ? learner.issued_at.slice(0, 10) : new Date().toISOString().slice(0, 10)

  // Bottom Left: Founder Signature (global across all learner certificates)
  const sigX = 96, sigY = 768, sigW = 280, sigH = 84
  if (studio.signatureUrl) {
    const sigImg = await loadSafeImage(studio.signatureUrl)
    if (sigImg) {
      const sr = sigImg.naturalWidth / Math.max(1, sigImg.naturalHeight)
      let dw = sigW, dh = dw / sr
      if (dh > sigH) { dh = sigH; dw = dh * sr }
      ctx.drawImage(sigImg, sigX + (sigW - dw) / 2, sigY + (sigH - dh), dw, dh)
    }
  }
  ctx.strokeStyle = 'rgba(220, 232, 248, 0.7)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(sigX, sigY + sigH + 6)
  ctx.lineTo(sigX + sigW, sigY + sigH + 6)
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.font = '800 18px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(truncateText(ctx, studio.signerName, sigW + 10), sigX, sigY + sigH + 32)
  ctx.font = '700 12.5px monospace'
  ctx.fillStyle = '#ff5d73'
  ctx.fillText(truncateText(ctx, studio.signerTitle, sigW + 20), sigX, sigY + sigH + 54)

  // Bottom Center-Left: Optional Department Lead / Co-Founder Signature (side-by-side, zero overlap with QR/metadata!)
  const courseLow = (learner.course || '').toLowerCase()
  const leadKey = /cyber|sec/.test(courseLow)
    ? 'cybersecurity'
    : /ai|ml|machine/.test(courseLow)
    ? 'ai_ml'
    : /data|sql|analytic/.test(courseLow)
    ? 'data_analytics'
    : /soft|web|dev|code/.test(courseLow)
    ? 'software_dev'
    : 'general_tech'
  const lead = studio.departmentLeads?.[leadKey]
  if (lead && (lead.name || lead.signatureUrl)) {
    const lSigX = 418, lSigY = 768, lSigW = 280, lSigH = 84
    if (lead.signatureUrl) {
      const lImg = await loadSafeImage(lead.signatureUrl)
      if (lImg) {
        const lsr = lImg.naturalWidth / Math.max(1, lImg.naturalHeight)
        let dw = lSigW, dh = dw / lsr
        if (dh > lSigH) { dh = lSigH; dw = dh * lsr }
        ctx.drawImage(lImg, lSigX + (lSigW - dw) / 2, lSigY + (lSigH - dh), dw, dh)
      }
    }
    ctx.strokeStyle = 'rgba(220, 232, 248, 0.7)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(lSigX, lSigY + lSigH + 6)
    ctx.lineTo(lSigX + lSigW, lSigY + lSigH + 6)
    ctx.stroke()
    ctx.font = '800 18px monospace'
    ctx.fillStyle = '#ffffff'
    ctx.fillText(truncateText(ctx, lead.name || 'DEPARTMENT LEAD', lSigW + 10), lSigX, lSigY + lSigH + 32)
    ctx.font = '700 12.5px monospace'
    ctx.fillStyle = '#ff5d73'
    ctx.fillText(truncateText(ctx, lead.title || 'DEPT LEAD · SALTICOR', lSigW + 20), lSigX, lSigY + lSigH + 54)
  }

  // Dedicated Non-Overlapping Bottom-Right Region: Metadata (left) + QR (right)
  const metaX = 760
  const metaY = 774
  ctx.textAlign = 'left'
  ctx.font = '700 15px monospace'
  ctx.fillStyle = '#8fa6c4'
  ctx.fillText('LEARNER ID', metaX, metaY)
  ctx.font = '800 22px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(learner.learner_id, metaX, metaY + 26)

  ctx.font = '700 15px monospace'
  ctx.fillStyle = '#8fa6c4'
  ctx.fillText('CERTIFICATE ID', metaX, metaY + 62)
  ctx.font = '800 20px monospace'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(truncateText(ctx, learner.welcome_certificate_id, 380), metaX, metaY + 86)

  ctx.font = '700 15px monospace'
  ctx.fillStyle = '#8fa6c4'
  ctx.fillText('ISSUE DATE', metaX, metaY + 120)
  ctx.font = '800 20px monospace'
  ctx.fillStyle = '#eef3fa'
  ctx.fillText(issueStr, metaX, metaY + 144)

  // Vertical divider between metadata and QR
  ctx.strokeStyle = 'rgba(200, 214, 232, 0.25)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(1152, 756)
  ctx.lineTo(1152, 922)
  ctx.stroke()

  // Square QR box on far right
  const cqs = 178
  const cqx = CERT_W - 112 - cqs // 1195
  const cqy = 746
  const qrPayload = learner.verification_token
    ? getVerifyUrl(learner.verification_token, 'certificate')
    : previewPlaceholder
    ? 'https://salticor-website.uttakaladeba-codes.workers.dev/verify-learner/PREVIEW-ONLY?view=certificate'
    : ''
  if (qrPayload) {
    const qrData = await QRCode.toDataURL(qrPayload, {
      width: 560,
      margin: 1,
      color: { dark: '#08090c', light: '#ffffff' },
    })
    const qrImg = await loadSafeImage(qrData)
    if (qrImg) {
      drawCornerBrackets(ctx, cqx - 8, cqy - 8, cqs + 16, cqs + 16, 22, '#ff2e44', 3.5)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(cqx, cqy, cqs, cqs)
      ctx.drawImage(qrImg, cqx + 6, cqy + 6, cqs - 12, cqs - 12)
    }
  }
  ctx.textAlign = 'center'
  ctx.font = '700 13px monospace'
  ctx.fillStyle = '#eef3fa'
  ctx.fillText(previewPlaceholder && !learner.verification_token ? 'SAMPLE QR' : 'VERIFY CERTIFICATE', cqx + cqs / 2, cqy + cqs + 26)

  // Explicit disclaimer footer
  ctx.font = 'italic 15px sans-serif'
  ctx.fillStyle = '#8fa6c4'
  ctx.fillText(LEARNER_DISCLAIMER, CERT_W / 2, 982)
  ctx.textAlign = 'left'
}

export async function downloadLearnerIdCardPdf(
  learner: LearnerCredentialData,
  studio: LearnerStudioConfig = DEFAULT_LEARNER_STUDIO_CONFIG,
): Promise<string> {
  if (!learner.verification_token) {
    throw new Error('Missing opaque verification token. Rotate the QR token first so the printed QR verifies securely.')
  }
  const offFront = document.createElement('canvas')
  const offBack = document.createElement('canvas')
  await renderLearnerIdFront(offFront, learner, studio, false)
  await renderLearnerIdBack(offBack, learner, studio)
  const frontImg = canvasToPngDataUrl(offFront, 'learner ID front')
  const backImg = canvasToPngDataUrl(offBack, 'learner ID back')

  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CR80_W_MM, CR80_H_MM], compress: true })
  pdf.addImage(frontImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM, undefined, 'FAST')
  pdf.addPage([CR80_W_MM, CR80_H_MM], 'landscape')
  pdf.addImage(backImg, 'PNG', 0, 0, CR80_W_MM, CR80_H_MM, undefined, 'FAST')

  const safeId = learner.learner_id.replace(/[^A-Za-z0-9_-]/g, '')
  const filename = `SALTICOR_LEARNER_ID_${safeId}.pdf`
  const blob = pdf.output('blob')
  if (!blob || blob.size === 0) throw new Error('Generated Learner ID PDF was empty.')
  triggerBlobDownload(blob, filename)
  return filename
}

export async function downloadLearnerIdCardPvcPdf(
  learner: LearnerCredentialData,
  studio: LearnerStudioConfig = DEFAULT_LEARNER_STUDIO_CONFIG,
): Promise<string> {
  if (!learner.verification_token) {
    throw new Error('Missing opaque verification token. Rotate the QR token first so the printed QR verifies securely.')
  }
  const offFront = document.createElement('canvas')
  const offBack = document.createElement('canvas')
  await renderLearnerIdFront(offFront, learner, studio, false)
  await renderLearnerIdBack(offBack, learner, studio)
  const frontImg = canvasToPngDataUrl(offFront, 'learner ID front')
  const backImg = canvasToPngDataUrl(offBack, 'learner ID back')

  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const pageW = pdf.internal.pageSize.getWidth()
  const x = (pageW - CR80_W_MM) / 2 // 62.2 mm exact centered CR80

  pdf.setTextColor(20, 24, 34)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(13)
  pdf.text('SALTICOR — LEARNER CR80 PVC PRINT SHEET (100% SCALE)', 20, 22)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9.5)
  pdf.setTextColor(80, 88, 104)
  pdf.text(`Learner: ${learner.full_name}  |  ID: ${learner.learner_id}  |  Trim Size: 85.6 × 54.0 mm`, 20, 29)
  pdf.text('Print at 100% / Actual Size (do NOT scale to fit). Cut along dashed guide using corner crop marks.', 20, 35)

  const frontY = 50
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(8.5)
  pdf.setTextColor(40, 44, 54)
  pdf.text('FRONT', x, frontY - 8)
  drawCropMarks(pdf, x, frontY, CR80_W_MM, CR80_H_MM)
  pdf.addImage(frontImg, 'PNG', x, frontY, CR80_W_MM, CR80_H_MM, undefined, 'FAST')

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

  const safeId = learner.learner_id.replace(/[^A-Za-z0-9_-]/g, '')
  const filename = `SALTICOR_LEARNER_ID_${safeId}_PVC_PRINT.pdf`
  const blob = pdf.output('blob')
  if (!blob || blob.size === 0) throw new Error('Generated Learner PVC Print PDF was empty.')
  triggerBlobDownload(blob, filename)
  return filename
}

export async function downloadLearnerCertificatePdf(
  learner: LearnerCredentialData,
  studio: LearnerStudioConfig = DEFAULT_LEARNER_STUDIO_CONFIG,
): Promise<string> {
  if (!learner.verification_token) {
    throw new Error('Missing opaque verification token. Rotate the QR token first so the certificate QR verifies securely.')
  }
  const offCert = document.createElement('canvas')
  await renderLearnerCertificate(offCert, learner, studio, false)
  const certImg = canvasToPngDataUrl(offCert, 'learner certificate')

  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  const W = pdf.internal.pageSize.getWidth()
  const H = pdf.internal.pageSize.getHeight()
  pdf.addImage(certImg, 'PNG', 0, 0, W, H, undefined, 'FAST')

  const safeId = learner.learner_id.replace(/[^A-Za-z0-9_-]/g, '')
  const filename = `SALTICOR_LEARNER_CERT_${safeId}.pdf`
  const blob = pdf.output('blob')
  if (!blob || blob.size === 0) throw new Error('Generated Learner Certificate PDF was empty.')
  triggerBlobDownload(blob, filename)
  return filename
}

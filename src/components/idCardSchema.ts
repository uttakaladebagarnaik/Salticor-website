export type ThemeKey = 'dark_command' | 'obsidian' | 'crimson' | 'electric' | 'steel'
export type FontKey = 'sans-serif' | 'monospace' | 'Georgia, serif'

export type TextElementKey =
  | 'brand_salti'
  | 'brand_subtitle'
  | 'status_badge'
  | 'member_name_label'
  | 'member_name'
  | 'designation'
  | 'member_id_label'
  | 'member_id_value'
  | 'department_label'
  | 'department_value'
  | 'member_since_label'
  | 'member_since_value'
  | 'access_level_label'
  | 'access_level_value'
  | 'qr_caption'
  | 'footer_motto'
  | 'footer_location'
  | 'back_title'
  | 'back_motto'
  | 'back_org_heading'
  | 'back_org_desc'
  | 'back_instructions_heading'
  | 'back_instructions'
  | 'back_website_label'
  | 'back_website_value'
  | 'back_issue_label'
  | 'back_issue_value'
  | 'back_validity'
  | 'back_qr_caption'
  | 'back_sig_label'
  | 'back_secondary_motto'

export type TextStyleConfig = {
  label: string
  side: 'front' | 'back'
  x: number
  y: number
  fontSize: number
  fontFamily: FontKey
  fontWeight: '400' | '500' | '600' | '700' | '800' | '900'
  italic: boolean
  color: string
  letterSpacing: number
  lineHeight: number
  align: 'left' | 'center' | 'right'
  width: number
  height: number
  visible: boolean
}

export type CardLayoutConfig = {
  schemaVersion: 1
  theme: ThemeKey
  accent: string
  photoZoom: number
  photoOffsetX: number
  photoOffsetY: number
  photoPos: { x: number; y: number; w: number; h: number }
  qrPos: { x: number; y: number; size: number }
  backQrSize: number
  sigPos: { x: number; y: number; w: number; h: number }
  motto: string
  secondaryPhrase: string
  website: string
  locationText: string
  showGrid: boolean
  texts: Record<TextElementKey, TextStyleConfig>
}

export const DARK_COMMAND_BG = '/assets/visuals/dark-command-bg.jpg'
export const OFFICIAL_HOMEPAGE_URL = 'https://salticor-website.uttakaladeba-codes.workers.dev/'

export const THEMES: Record<ThemeKey, { label: string; c1: string; c2: string; c3: string; accent: string; bgImage?: string }> = {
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

export const DEFAULT_TEXTS: Record<TextElementKey, TextStyleConfig> = {
  brand_salti: { label: 'Brand: SALTICOR', side: 'front', x: 168, y: 114, fontSize: 48, fontFamily: 'sans-serif', fontWeight: '900', italic: false, color: '#ffffff', letterSpacing: 1, lineHeight: 1.1, align: 'left', width: 280, height: 52, visible: true },
  brand_subtitle: { label: 'Brand: THE CYBER SPIDER', side: 'front', x: 170, y: 139, fontSize: 14, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#ebf2fc', letterSpacing: 3.5, lineHeight: 1.2, align: 'left', width: 280, height: 22, visible: true },
  status_badge: { label: 'Status Badge (ACTIVE)', side: 'front', x: 867, y: 98, fontSize: 22, fontFamily: 'sans-serif', fontWeight: '800', italic: false, color: '#10e87a', letterSpacing: 0.5, lineHeight: 1.1, align: 'center', width: 176, height: 46, visible: true },
  member_name_label: { label: '// MEMBER NAME Label', side: 'front', x: 306, y: 184, fontSize: 14.5, fontFamily: 'monospace', fontWeight: '800', italic: false, color: '#5ec2ff', letterSpacing: 1, lineHeight: 1.2, align: 'left', width: 260, height: 22, visible: true },
  member_name: { label: 'Member Full Name', side: 'front', x: 306, y: 226, fontSize: 38, fontFamily: 'sans-serif', fontWeight: '900', italic: true, color: '#ffffff', letterSpacing: 0, lineHeight: 1.1, align: 'left', width: 420, height: 48, visible: true },
  designation: { label: 'Designation', side: 'front', x: 306, y: 268, fontSize: 22, fontFamily: 'sans-serif', fontWeight: '800', italic: true, color: '#ff5266', letterSpacing: 0.2, lineHeight: 1.15, align: 'left', width: 380, height: 30, visible: true },
  member_id_label: { label: 'MEMBER ID Label', side: 'front', x: 340, y: 321, fontSize: 15.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#dce8f7', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 170, height: 24, visible: true },
  member_id_value: { label: 'Member ID Value', side: 'front', x: 522, y: 317, fontSize: 21, fontFamily: 'monospace', fontWeight: '800', italic: false, color: '#ffffff', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 198, height: 38, visible: true },
  department_label: { label: 'DEPARTMENT Label', side: 'front', x: 340, y: 371, fontSize: 15.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#dce8f7', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 170, height: 24, visible: true },
  department_value: { label: 'Department Value', side: 'front', x: 526, y: 373, fontSize: 22, fontFamily: 'sans-serif', fontWeight: '800', italic: false, color: '#ffffff', letterSpacing: 0, lineHeight: 1.2, align: 'left', width: 210, height: 30, visible: true },
  member_since_label: { label: 'MEMBER SINCE Label', side: 'front', x: 340, y: 421, fontSize: 15.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#dce8f7', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 170, height: 24, visible: true },
  member_since_value: { label: 'Member Since Value', side: 'front', x: 526, y: 423, fontSize: 22, fontFamily: 'monospace', fontWeight: '800', italic: false, color: '#ffffff', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 160, height: 30, visible: true },
  access_level_label: { label: 'ACCESS LEVEL Label', side: 'front', x: 340, y: 471, fontSize: 15.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#dce8f7', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 170, height: 24, visible: true },
  access_level_value: { label: 'Access Level Value', side: 'front', x: 522, y: 467, fontSize: 21, fontFamily: 'monospace', fontWeight: '800', italic: false, color: '#ffffff', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 198, height: 38, visible: true },
  qr_caption: { label: 'Front QR Caption', side: 'front', x: 862, y: 434, fontSize: 14, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#eef4fc', letterSpacing: 0.5, lineHeight: 1.2, align: 'center', width: 210, height: 22, visible: true },
  footer_motto: { label: 'Footer Motto', side: 'front', x: 100, y: 563, fontSize: 14.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#ffffff', letterSpacing: 0.4, lineHeight: 1.2, align: 'left', width: 340, height: 24, visible: true },
  footer_location: { label: 'Footer Location', side: 'front', x: 699, y: 563, fontSize: 14, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#ffffff', letterSpacing: 0.3, lineHeight: 1.2, align: 'left', width: 265, height: 24, visible: true },
  back_title: { label: 'Back: SALTICOR Heading', side: 'back', x: 505, y: 102, fontSize: 54, fontFamily: 'sans-serif', fontWeight: '900', italic: false, color: '#ffffff', letterSpacing: 2, lineHeight: 1.1, align: 'center', width: 460, height: 60, visible: true },
  back_motto: { label: 'Back: Official Motto', side: 'back', x: 505, y: 138, fontSize: 18, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#ff4d61', letterSpacing: 1.2, lineHeight: 1.2, align: 'center', width: 640, height: 26, visible: true },
  back_org_heading: { label: 'Back: Org Heading', side: 'back', x: 74, y: 214, fontSize: 16.5, fontFamily: 'monospace', fontWeight: '800', italic: false, color: '#5ec2ff', letterSpacing: 0.8, lineHeight: 1.2, align: 'left', width: 380, height: 24, visible: true },
  back_org_desc: { label: 'Back: Org Description', side: 'back', x: 74, y: 244, fontSize: 18, fontFamily: 'sans-serif', fontWeight: '600', italic: false, color: '#e8f0fa', letterSpacing: 0, lineHeight: 1.38, align: 'left', width: 540, height: 58, visible: true },
  back_instructions_heading: { label: 'Back: Instructions Heading', side: 'back', x: 74, y: 316, fontSize: 16.5, fontFamily: 'monospace', fontWeight: '800', italic: false, color: '#5ec2ff', letterSpacing: 0.8, lineHeight: 1.2, align: 'left', width: 420, height: 24, visible: true },
  back_instructions: { label: 'Back: Instructions Body', side: 'back', x: 74, y: 346, fontSize: 17.5, fontFamily: 'sans-serif', fontWeight: '600', italic: false, color: '#e0eaf7', letterSpacing: 0, lineHeight: 1.5, align: 'left', width: 550, height: 64, visible: true },
  back_website_label: { label: 'Back: Website Label', side: 'back', x: 74, y: 418, fontSize: 14, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#9bb2cf', letterSpacing: 0.6, lineHeight: 1.2, align: 'left', width: 280, height: 20, visible: true },
  back_website_value: { label: 'Back: Website URL', side: 'back', x: 74, y: 444, fontSize: 15.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#6ec6ff', letterSpacing: 0, lineHeight: 1.2, align: 'left', width: 540, height: 24, visible: true },
  back_issue_label: { label: 'Back: Issue Date Label', side: 'back', x: 74, y: 488, fontSize: 14, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#9bb2cf', letterSpacing: 0.6, lineHeight: 1.2, align: 'left', width: 200, height: 20, visible: true },
  back_issue_value: { label: 'Back: Issue Date Value', side: 'back', x: 74, y: 514, fontSize: 20, fontFamily: 'monospace', fontWeight: '800', italic: false, color: '#ffffff', letterSpacing: 0.5, lineHeight: 1.2, align: 'left', width: 260, height: 26, visible: true },
  back_validity: { label: 'Back: Validity Statement', side: 'back', x: 74, y: 540, fontSize: 15.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#4ef0b0', letterSpacing: 0.2, lineHeight: 1.2, align: 'left', width: 480, height: 22, visible: true },
  back_qr_caption: { label: 'Back: Website QR Caption', side: 'back', x: 867, y: 380, fontSize: 13.5, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#eef4fc', letterSpacing: 0.4, lineHeight: 1.2, align: 'center', width: 200, height: 20, visible: true },
  back_sig_label: { label: 'Back: Signature Label', side: 'back', x: 818, y: 540, fontSize: 13, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#d8e4f5', letterSpacing: 0.4, lineHeight: 1.2, align: 'center', width: 260, height: 20, visible: true },
  back_secondary_motto: { label: 'Back: Secondary Motto', side: 'back', x: 505, y: 592, fontSize: 15, fontFamily: 'monospace', fontWeight: '700', italic: false, color: '#eef4fc', letterSpacing: 0.6, lineHeight: 1.2, align: 'center', width: 740, height: 24, visible: true },
}

export const DEFAULT_LAYOUT_CONFIG: CardLayoutConfig = {
  schemaVersion: 1,
  theme: 'dark_command',
  accent: '#ff1f38',
  photoZoom: 1,
  photoOffsetX: 0,
  photoOffsetY: 0,
  photoPos: { x: 44, y: 170, w: 232, h: 280 },
  qrPos: { x: 766, y: 214, size: 192 },
  backQrSize: 168,
  sigPos: { x: 696, y: 452, w: 244, h: 62 },
  motto: 'FIVE MINDS. ONE WEB. ZERO LIMITS.',
  secondaryPhrase: 'WE LEARN TOGETHER. WE BUILD TOGETHER. WE WIN TOGETHER.',
  website: OFFICIAL_HOMEPAGE_URL,
  locationText: 'SALTICOR • BHUBANESWAR, IN',
  showGrid: true,
  texts: DEFAULT_TEXTS,
}

export function mergeLayoutConfig(raw: unknown): CardLayoutConfig {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_LAYOUT_CONFIG)
  const partial = raw as Partial<CardLayoutConfig>
  const texts = { ...structuredClone(DEFAULT_TEXTS) }
  if (partial.texts && typeof partial.texts === 'object') {
    for (const key of Object.keys(DEFAULT_TEXTS) as TextElementKey[]) {
      if (partial.texts[key]) {
        texts[key] = { ...DEFAULT_TEXTS[key], ...partial.texts[key] }
      }
    }
  }
  return {
    ...structuredClone(DEFAULT_LAYOUT_CONFIG),
    ...partial,
    photoPos: { ...DEFAULT_LAYOUT_CONFIG.photoPos, ...(partial.photoPos ?? {}) },
    qrPos: { ...DEFAULT_LAYOUT_CONFIG.qrPos, ...(partial.qrPos ?? {}) },
    sigPos: { ...DEFAULT_LAYOUT_CONFIG.sigPos, ...(partial.sigPos ?? {}) },
    texts,
  }
}

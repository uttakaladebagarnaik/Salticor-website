import type {
  ChampionshipEvent,
  CollegeRecord,
  EventCertificate,
  EventFormat,
  EventPrize,
  EventsPlatformState,
  EventSponsor,
  EventTeam,
  JudgingCriterion,
  ReadinessChecklist,
} from '../data/eventsTypes'

const STORAGE_KEY = 'salticor_events_platform_v1'

export function emptyReadiness(): ReadinessChecklist {
  return {
    rulesApproved: false,
    venueConfirmed: false,
    organizingTeamAssigned: false,
    judgesConfirmed: false,
    problemStatementsReviewed: false,
    prizeFundingFinalized: false,
    participantTermsPublished: false,
    registrationTested: false,
    submissionTested: false,
  }
}

export function defaultJudgingCriteria(): JudgingCriterion[] {
  return [
    { id: 'c-innov', name: 'Innovation', maxScore: 10, weightPct: 25 },
    { id: 'c-tech', name: 'Technical Implementation', maxScore: 10, weightPct: 30 },
    { id: 'c-ux', name: 'Functionality & UX', maxScore: 10, weightPct: 25 },
    { id: 'c-impact', name: 'Practical Impact', maxScore: 10, weightPct: 20 },
  ]
}

export function getReadinessScore(r: ReadinessChecklist): { done: number; total: number; ready: boolean } {
  const vals = Object.values(r)
  const done = vals.filter(Boolean).length
  return { done, total: vals.length, ready: done === vals.length }
}

/**
 * Honest empty initial state — NEVER invents fake events, colleges, prizes, or sponsors.
 */
export function emptyEventsState(): EventsPlatformState {
  return {
    events: [],
    colleges: [],
    teams: [],
    submissions: [],
    prizes: [],
    sponsors: [],
    certificates: [],
    announcements: [],
    scores: [],
  }
}

export function loadEventsState(): EventsPlatformState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyEventsState()
    const parsed = JSON.parse(raw) as Partial<EventsPlatformState>
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      colleges: Array.isArray(parsed.colleges) ? parsed.colleges : [],
      teams: Array.isArray(parsed.teams) ? parsed.teams : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      prizes: Array.isArray(parsed.prizes) ? parsed.prizes : [],
      sponsors: Array.isArray(parsed.sponsors) ? parsed.sponsors : [],
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      scores: Array.isArray(parsed.scores) ? parsed.scores : [],
    }
  } catch {
    return emptyEventsState()
  }
}

export function saveEventsState(state: EventsPlatformState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota
  }
}

export function slugifyEvent(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || `event-${Date.now().toString(36)}`
}

export function makeEventId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function makeInviteCode(): string {
  return `SLC-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`
}

export function makeCertificateCode(): string {
  const year = new Date().getFullYear()
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase()
  return `SLC-EVT-${year}-${rand}`
}

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return true
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function calculateWeightedScore(
  criteria: JudgingCriterion[],
  rawScores: Record<string, number>,
): number {
  let totalWeight = 0
  let weightedSum = 0
  for (const c of criteria) {
    const max = Math.max(1, c.maxScore)
    const raw = Math.max(0, Math.min(max, Number(rawScores[c.id] ?? 0)))
    const pct = (raw / max) * 100
    weightedSum += pct * c.weightPct
    totalWeight += c.weightPct
  }
  if (totalWeight <= 0) return 0
  return Math.round((weightedSum / totalWeight) * 100) / 100
}

export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function createBlankEvent(params: {
  title: string
  format: EventFormat
  deliveryMode: 'online' | 'offline' | 'hybrid'
  location: string
  tagline?: string
  description?: string
}): ChampionshipEvent {
  return {
    id: makeEventId('evt'),
    slug: slugifyEvent(params.title),
    title: params.title.trim(),
    tagline: params.tagline?.trim() || '',
    description: params.description?.trim() || '',
    format: params.format,
    deliveryMode: params.deliveryMode,
    location: params.location.trim(),
    stage: 'draft',
    isPublished: false,
    minTeamSize: 1,
    maxTeamSize: 4,
    allowIndividual: true,
    maxParticipants: null,
    waitlistEnabled: true,
    feeMode: 'free',
    feeAmountInr: 0,
    registrationDeadline: '',
    submissionDeadline: '',
    startsAt: '',
    endsAt: '',
    eligibility: '',
    rules: '',
    schedule: [],
    problemStatements: [],
    problemStatementsPublished: false,
    judgingCriteria: defaultJudgingCriteria(),
    faqs: [],
    contactEmail: '',
    readiness: emptyReadiness(),
    createdAt: Date.now(),
  }
}

export type {
  ChampionshipEvent,
  CollegeRecord,
  EventCertificate,
  EventPrize,
  EventSponsor,
  EventTeam,
}

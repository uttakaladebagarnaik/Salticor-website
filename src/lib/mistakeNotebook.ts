import { bumpDailyActivity, getTodayKey, loadProofState, saveProofState } from './proofStore'

export type MistakeEntry = {
  id: string
  domain: string
  category: string
  errorSummary: string
  hint: string
  correctedCode: string
  explanation: string
  intervalIdx: number // 0->1d, 1->3d, 2->7d, 3->14d, 4->Mastered
  nextReviewDate: string // YYYY-MM-DD
  createdAt: string
}

export const SPACED_INTERVALS_DAYS = [1, 3, 7, 14] as const

export function getMistakeKey(learnerId?: string | null): string {
  const clean = (learnerId || 'guest').trim().toUpperCase()
  return `salticor_mistakes_v1_${clean}`
}

export function addDaysKey(baseDateKey: string, days: number): string {
  const d = new Date(`${baseDateKey}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function loadMistakes(learnerId?: string | null): MistakeEntry[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(getMistakeKey(learnerId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as MistakeEntry[]) : []
  } catch {
    return []
  }
}

export function saveMistakes(list: MistakeEntry[], learnerId?: string | null): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(getMistakeKey(learnerId), JSON.stringify(list))
  } catch {
    // Ignore quota errors
  }
}

export function addMistakeEntry(
  learnerId: string | null | undefined,
  input: Omit<MistakeEntry, 'id' | 'intervalIdx' | 'nextReviewDate' | 'createdAt'>,
  todayKey = getTodayKey(),
): MistakeEntry[] {
  const list = loadMistakes(learnerId)
  const entry: MistakeEntry = {
    ...input,
    id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    intervalIdx: 0,
    nextReviewDate: addDaysKey(todayKey, SPACED_INTERVALS_DAYS[0]),
    createdAt: todayKey,
  }
  const next = [entry, ...list].slice(0, 80)
  saveMistakes(next, learnerId)
  return next
}

export function advanceMistakeReview(entry: MistakeEntry, todayKey = getTodayKey()): MistakeEntry {
  const nextIdx = Math.min(SPACED_INTERVALS_DAYS.length, entry.intervalIdx + 1)
  if (nextIdx >= SPACED_INTERVALS_DAYS.length) {
    return { ...entry, intervalIdx: SPACED_INTERVALS_DAYS.length, nextReviewDate: 'MASTERED' }
  }
  return {
    ...entry,
    intervalIdx: nextIdx,
    nextReviewDate: addDaysKey(todayKey, SPACED_INTERVALS_DAYS[nextIdx]),
  }
}

export function markMistakeReviewed(learnerId: string | null | undefined, id: string): MistakeEntry[] {
  const today = getTodayKey()
  const next = loadMistakes(learnerId).map(item => (item.id === id ? advanceMistakeReview(item, today) : item))
  saveMistakes(next, learnerId)
  const proof = loadProofState(learnerId)
  saveProofState(bumpDailyActivity(proof, today), learnerId)
  return next
}

export function removeMistakeEntry(learnerId: string | null | undefined, id: string): MistakeEntry[] {
  const next = loadMistakes(learnerId).filter(item => item.id !== id)
  saveMistakes(next, learnerId)
  return next
}

export function countDueMistakes(list: MistakeEntry[], todayKey = getTodayKey()): number {
  return list.filter(item => item.nextReviewDate !== 'MASTERED' && item.nextReviewDate <= todayKey).length
}

export function getTopMistakePattern(list: MistakeEntry[]): { category: string; count: number } | null {
  if (!list.length) return null
  const counts = new Map<string, number>()
  for (const item of list) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
  }
  let top: { category: string; count: number } | null = null
  for (const [category, count] of counts.entries()) {
    if (!top || count > top.count) top = { category, count }
  }
  return top
}

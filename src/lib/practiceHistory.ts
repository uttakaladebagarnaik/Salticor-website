import type { PracticeDifficulty } from '../data/practiceBank'

export type PracticeAttemptStatus = 'passed' | 'failed'

export type PracticeSubmissionRecord = {
  id: string
  challengeId: string
  title: string
  domain: string
  tool: string
  difficulty: PracticeDifficulty
  status: PracticeAttemptStatus
  verificationMode: 'practice_only'
  durationMs: number
  timestamp: number
}

const HISTORY_STORAGE_KEY = 'salticor_practice_history_v1'
const MAX_HISTORY_ITEMS = 150

export function loadPracticeHistory(): PracticeSubmissionRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is PracticeSubmissionRecord =>
        Boolean(
          item &&
            typeof item.id === 'string' &&
            typeof item.challengeId === 'string' &&
            (item.status === 'passed' || item.status === 'failed'),
        ),
    )
  } catch {
    return []
  }
}

export function appendPracticeSubmission(
  entry: Omit<PracticeSubmissionRecord, 'id' | 'timestamp' | 'verificationMode'>,
): PracticeSubmissionRecord[] {
  const prev = loadPracticeHistory()
  const record: PracticeSubmissionRecord = {
    ...entry,
    id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    verificationMode: 'practice_only',
    timestamp: Date.now(),
  }
  const next = [record, ...prev].slice(0, MAX_HISTORY_ITEMS)
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore quota
  }
  return next
}

export function clearPracticeHistory(): void {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY)
  } catch {
    // ignore
  }
}

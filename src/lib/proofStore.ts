export type SkillTier = 'registered' | 'practiced' | 'verified'

export type ProofState = {
  registeredSkills: string[]
  practicedRoadmaps: string[]
  verifiedMissions: string[]
  lastPath?: string
  dailyActivityMap: Record<string, number>
  currentStreakDays: number
  bestStreakDays: number
}

const DEFAULT_STATE: ProofState = {
  registeredSkills: ['Web Development', 'Cybersecurity', 'Programming & DSA'],
  practicedRoadmaps: [],
  verifiedMissions: [],
  lastPath: '',
  dailyActivityMap: {},
  currentStreakDays: 0,
  bestStreakDays: 0,
}

export function getProofKey(learnerId?: string | null): string {
  const clean = (learnerId || 'guest').trim().toUpperCase()
  return `salticor_proof_v1_${clean}`
}

export function getTodayKey(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export function computeStreak(map: Record<string, number>, todayKey = getTodayKey()): number {
  let streak = 0
  const base = new Date(`${todayKey}T12:00:00Z`)
  for (let i = 0; i < 365; i++) {
    const d = new Date(base.getTime() - i * 86400000)
    const key = d.toISOString().slice(0, 10)
    if ((map[key] ?? 0) > 0) {
      streak++
    } else if (i === 0) {
      // Allow streak to continue if user hasn't logged today yet
      continue
    } else {
      break
    }
  }
  return streak
}

export function loadProofState(learnerId?: string | null): ProofState {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_STATE, dailyActivityMap: {} }
  try {
    const raw = localStorage.getItem(getProofKey(learnerId))
    if (!raw) return { ...DEFAULT_STATE, dailyActivityMap: {} }
    const p = JSON.parse(raw) as Partial<ProofState>
    const map = p.dailyActivityMap && typeof p.dailyActivityMap === 'object' ? p.dailyActivityMap : {}
    const currentStreakDays = computeStreak(map)
    return {
      registeredSkills: Array.isArray(p.registeredSkills)
        ? p.registeredSkills.filter(x => typeof x === 'string')
        : [...DEFAULT_STATE.registeredSkills],
      practicedRoadmaps: Array.isArray(p.practicedRoadmaps)
        ? Array.from(new Set(p.practicedRoadmaps.filter(x => typeof x === 'string')))
        : [],
      verifiedMissions: Array.isArray(p.verifiedMissions)
        ? Array.from(new Set(p.verifiedMissions.filter(x => typeof x === 'string')))
        : [],
      lastPath: typeof p.lastPath === 'string' ? p.lastPath : '',
      dailyActivityMap: map,
      currentStreakDays,
      bestStreakDays: Math.max(
        typeof p.bestStreakDays === 'number' ? Math.max(0, Math.floor(p.bestStreakDays)) : 0,
        currentStreakDays,
      ),
    }
  } catch {
    return { ...DEFAULT_STATE, dailyActivityMap: {} }
  }
}

export function saveProofState(state: ProofState, learnerId?: string | null): ProofState {
  const currentStreakDays = computeStreak(state.dailyActivityMap)
  const next: ProofState = {
    ...state,
    practicedRoadmaps: Array.from(new Set(state.practicedRoadmaps)),
    verifiedMissions: Array.from(new Set(state.verifiedMissions)),
    currentStreakDays,
    bestStreakDays: Math.max(state.bestStreakDays, currentStreakDays),
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(getProofKey(learnerId), JSON.stringify(next))
    } catch {
      // Ignore quota errors
    }
  }
  return next
}

export function bumpDailyActivity(state: ProofState, todayKey = getTodayKey()): ProofState {
  const map = { ...state.dailyActivityMap, [todayKey]: (state.dailyActivityMap[todayKey] ?? 0) + 1 }
  const currentStreakDays = computeStreak(map, todayKey)
  return {
    ...state,
    dailyActivityMap: map,
    currentStreakDays,
    bestStreakDays: Math.max(state.bestStreakDays, currentStreakDays),
  }
}

export function toggleRoadmapStage(learnerId: string | null | undefined, stageId: string): ProofState {
  const cur = loadProofState(learnerId)
  const exists = cur.practicedRoadmaps.includes(stageId)
  const practicedRoadmaps = exists
    ? cur.practicedRoadmaps.filter(id => id !== stageId)
    : [...cur.practicedRoadmaps, stageId]
  const updated = exists
    ? { ...cur, practicedRoadmaps, lastPath: stageId }
    : bumpDailyActivity({ ...cur, practicedRoadmaps, lastPath: stageId })
  return saveProofState(updated, learnerId)
}

export function recordVerifiedMission(learnerId: string | null | undefined, missionId: string): ProofState {
  const cur = loadProofState(learnerId)
  if (cur.verifiedMissions.includes(missionId)) return cur
  const updated = bumpDailyActivity({
    ...cur,
    verifiedMissions: [...cur.verifiedMissions, missionId],
    lastPath: missionId,
  })
  return saveProofState(updated, learnerId)
}

export function classifySkillTier(
  skillKey: string,
  state: ProofState,
  verifiedSkillMap: Record<string, string[]>,
  practicedPrefixMap: Record<string, string>,
): SkillTier {
  const missionIds = verifiedSkillMap[skillKey] ?? []
  if (missionIds.some(id => state.verifiedMissions.includes(id))) return 'verified'
  const prefix = practicedPrefixMap[skillKey]
  if (prefix && state.practicedRoadmaps.some(id => id.startsWith(prefix))) return 'practiced'
  return 'registered'
}

export const LOW_DATA_KEY = 'salticor_low_data_mode'

export function readLowDataMode(): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    return localStorage.getItem(LOW_DATA_KEY) === '1'
  } catch {
    return false
  }
}

export function applyLowDataMode(enabled: boolean): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LOW_DATA_KEY, enabled ? '1' : '0')
    } catch {
      // ignore
    }
  }
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('low-data-mode', enabled)
  }
}

export function getWeeklySprintMeta(now = new Date()): {
  title: string
  subtitle: string
  weekNumber: number
  endsInLabel: string
} {
  const themes = [
    { title: 'SQL Debugging Week', subtitle: 'Fix broken JOINs, NULL traps & parameterized queries.' },
    { title: 'API Security Sprint', subtitle: 'Harden JWT checks, CORS & input validation safely.' },
    { title: 'DSA Speed Challenge', subtitle: 'Master hashing, sliding windows & binary search bounds.' },
    { title: 'Linux & Log Triage Week', subtitle: 'Trace auth bursts, chmod hardening & CLI pipelines.' },
  ]
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1))
  const weekNumber = Math.max(1, Math.ceil(((now.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getUTCDay() + 1) / 7))
  const theme = themes[weekNumber % themes.length]
  const daysLeft = Math.max(1, 7 - now.getUTCDay())
  return { ...theme, weekNumber, endsInLabel: `${daysLeft}d left` }
}

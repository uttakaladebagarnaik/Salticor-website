import { getApiBase } from './api'
import { readVerifiedLearner } from '../components/LearnerAccessGate'

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'local'

function readLocalXpSnapshot(): { practiceXp: number; solvedCount: number; ctfXp: number } {
  let practiceXp = 0
  let solvedCount = 0
  let ctfXp = 0
  try {
    const rawP = localStorage.getItem('salticor_practice_progress')
    if (rawP) {
      const p = JSON.parse(rawP) as { xp?: number; solvedDsa?: string[]; solvedMcq?: string[] }
      practiceXp = typeof p.xp === 'number' && Number.isFinite(p.xp) ? Math.max(0, Math.round(p.xp)) : 0
      solvedCount = (Array.isArray(p.solvedDsa) ? p.solvedDsa.length : 0) + (Array.isArray(p.solvedMcq) ? p.solvedMcq.length : 0)
    }
  } catch {
    // Ignore storage read errors
  }
  try {
    const rawC = localStorage.getItem('salticor_ctf_progress')
    if (rawC) {
      const c = JSON.parse(rawC) as { xp?: number }
      ctfXp = typeof c.xp === 'number' && Number.isFinite(c.xp) ? Math.max(0, Math.round(c.xp)) : 0
    }
  } catch {
    // Ignore storage read errors
  }
  return { practiceXp, solvedCount, ctfXp }
}

export async function syncLocalXpToLeaderboard(): Promise<SyncStatus> {
  const session = readVerifiedLearner()
  if (!session?.learnerId) return 'local'
  const { practiceXp, solvedCount, ctfXp } = readLocalXpSnapshot()
  if (practiceXp === 0 && solvedCount === 0 && ctfXp === 0) return 'synced'

  try {
    const apiBase = getApiBase().replace(/\/+$/, '')
    const res = await fetch(`${apiBase}/api/public/sync-practice-xp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        learner_id: session.learnerId,
        practice_xp: practiceXp,
        solved_count: solvedCount,
        ctf_xp: ctfXp,
      }),
    })
    if (!res.ok) return 'local'
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean }
    return data.ok ? 'synced' : 'local'
  } catch {
    return 'local'
  }
}

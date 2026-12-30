import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { getApiBase } from '../lib/api'

const CACHE_KEY = 'salticor_ai_solution_cache'
const MAX_CACHE_ENTRIES = 80
const memoryCache = new Map<string, { text: string; source: 'ai' | 'local' }>()

type CacheMap = Record<string, { text: string; source: 'ai' | 'local'; ts: number }>

function readLocalCache(): CacheMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as CacheMap) : {}
  } catch {
    return {}
  }
}

function writeLocalCache(key: string, entry: { text: string; source: 'ai' | 'local' }) {
  try {
    const all = readLocalCache()
    all[key] = { ...entry, ts: Date.now() }
    const entries = Object.entries(all)
    if (entries.length > MAX_CACHE_ENTRIES) {
      entries.sort((a, b) => (a[1]?.ts ?? 0) - (b[1]?.ts ?? 0))
      const trimmed: CacheMap = {}
      for (const [k, v] of entries.slice(entries.length - MAX_CACHE_ENTRIES)) {
        trimmed[k] = v
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed))
    } else {
      localStorage.setItem(CACHE_KEY, JSON.stringify(all))
    }
  } catch {
    // Ignore storage quota errors
  }
}

function buildLocalBreakdown({
  wrongOption,
  correctOption,
  explanation,
  topic,
  difficulty,
}: {
  wrongOption: string
  correctOption: string
  explanation: string
  topic: string
  difficulty: string
}): string {
  return [
    `1) Why your pick was wrong: "${wrongOption}" does not match the exact rule/result here.`,
    `2) Step-by-step walkthrough: ${explanation} Correct answer: "${correctOption}".`,
    `3) Study tip (${topic} · ${difficulty}): Pause and trace one small example by hand before selecting an option.`,
  ].join('\n\n')
}

export function AiTutorSolution({
  questionId,
  selectedIndex,
  question,
  topic,
  difficulty,
  wrongOption,
  correctOption,
  explanation,
}: {
  questionId: string
  selectedIndex: number
  question: string
  topic: string
  difficulty: string
  wrongOption: string
  correctOption: string
  explanation: string
}) {
  const cacheKey = `${questionId}:${selectedIndex}`
  const [state, setState] = useState<{ loading: boolean; text: string; source: 'ai' | 'local' }>(() => {
    const mem = memoryCache.get(cacheKey)
    if (mem) return { loading: false, text: mem.text, source: mem.source }
    const local = readLocalCache()[cacheKey]
    if (local?.text) {
      memoryCache.set(cacheKey, { text: local.text, source: local.source })
      return { loading: false, text: local.text, source: local.source }
    }
    return { loading: true, text: '', source: 'local' }
  })

  useEffect(() => {
    const mem = memoryCache.get(cacheKey)
    if (mem) {
      setState({ loading: false, text: mem.text, source: mem.source })
      return
    }
    const local = readLocalCache()[cacheKey]
    if (local?.text) {
      memoryCache.set(cacheKey, { text: local.text, source: local.source })
      setState({ loading: false, text: local.text, source: local.source })
      return
    }

    let cancelled = false
    setState({ loading: true, text: '', source: 'local' })
    const fallbackText = buildLocalBreakdown({ wrongOption, correctOption, explanation, topic, difficulty })

    const prompt = [
      `The learner selected the WRONG option: "${wrongOption}".`,
      `The CORRECT option is: "${correctOption}".`,
      `Verified note: ${explanation}`,
      'Reply concisely with exactly 3 numbered points:',
      '1) Why your pick was wrong (reference the learner option).',
      '2) Step-by-step walkthrough to reach the correct answer.',
      '3) 1 quick exam/coding tip to avoid repeating this mistake.',
    ].join('\n')

    const apiBase = getApiBase().replace(/\/+$/, '')
    fetch(`${apiBase}/api/public/solve-doubt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context_title: `${topic} (${difficulty})`,
        context_type: 'mcq',
        difficulty,
        question,
        user_doubt: prompt,
      }),
    })
      .then(async res => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean
          answer?: string
          fallback?: boolean
        }
        if (cancelled) return
        if (res.ok && data.ok && data.answer && !data.fallback) {
          const entry = { text: data.answer, source: 'ai' as const }
          memoryCache.set(cacheKey, entry)
          writeLocalCache(cacheKey, entry)
          setState({ loading: false, ...entry })
        } else {
          const entry = { text: fallbackText, source: 'local' as const }
          memoryCache.set(cacheKey, entry)
          writeLocalCache(cacheKey, entry)
          setState({ loading: false, ...entry })
        }
      })
      .catch(() => {
        if (cancelled) return
        const entry = { text: fallbackText, source: 'local' as const }
        memoryCache.set(cacheKey, entry)
        writeLocalCache(cacheKey, entry)
        setState({ loading: false, ...entry })
      })

    return () => {
      cancelled = true
    }
  }, [cacheKey, question, topic, difficulty, wrongOption, correctOption, explanation])

  return (
    <div
      style={{
        padding: '14px 16px',
        background: '#14171d',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 10,
        display: 'grid',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#f4f4f5' }}>
          <Sparkles size={13} color="#e11d48" /> AI Tutor Explanation
        </span>
        {!state.loading && (
          <span className="ps-mono" style={{ fontSize: 11, color: '#71717a' }}>
            {state.source === 'ai' ? 'Cached AI walkthrough' : 'Mentor breakdown'}
          </span>
        )}
      </div>

      {state.loading ? (
        <div style={{ fontSize: 12.5, color: '#a1a1aa' }}>
          Generating step-by-step walkthrough…
        </div>
      ) : (
        <div style={{ fontSize: 13.5, color: '#d4d4d8', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
          {state.text}
        </div>
      )}
    </div>
  )
}

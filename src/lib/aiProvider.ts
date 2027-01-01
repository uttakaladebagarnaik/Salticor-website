import { getApiBase } from './api'

export type AiActionType =
  | 'explain'
  | 'debug'
  | 'find_bug'
  | 'optimize'
  | 'explain_output'
  | 'generate_tests'
  | 'add_comments'
  | 'convert'
  | 'review'
  | 'concept'
  | 'hint'
  | 'improve'
  | 'generate_challenge'

export type AiResponseStatus = 'ok' | 'unconfigured' | 'offline' | 'rate_limited' | 'error'

export type AiAssistantResponse = {
  ok: boolean
  status: AiResponseStatus
  text: string
  provider: string
  suggestedCode?: string
  disclaimer?: string
}

export const AI_DEV_ACTIONS: Array<{ id: AiActionType; label: string; prompt: string }> = [
  { id: 'explain', label: 'Explain Code', prompt: 'Explain how this code works step by step in plain English.' },
  { id: 'debug', label: 'Debug Error', prompt: 'Explain the error, identify the likely cause, give a correction direction, and suggest a minimal fix in a fenced code block.' },
  { id: 'find_bug', label: 'Find Bug', prompt: 'Find any logical bugs or edge-case issues in this code without rewriting everything.' },
  { id: 'optimize', label: 'Optimize Code', prompt: 'Suggest performance and complexity improvements with brief reasoning.' },
  { id: 'explain_output', label: 'Explain Output', prompt: 'Explain why this program produced its execution output.' },
  { id: 'generate_tests', label: 'Generate Test Cases', prompt: 'Generate 4–6 concise test cases covering normal inputs and edge cases.' },
  { id: 'add_comments', label: 'Add Code Comments', prompt: 'Add clear, concise comments explaining non-obvious logic in a fenced code block.' },
  { id: 'convert', label: 'Convert Language', prompt: 'Convert this code cleanly to the requested target language inside a fenced code block.' },
  { id: 'review', label: 'Review Code', prompt: 'Provide a structured code review grouped by severity (High/Medium/Low) covering Correctness, Readability, Maintainability, Performance, Security, Error Handling, Naming, and Best Practices.' },
  { id: 'concept', label: 'Explain Concepts', prompt: 'Explain the core programming or domain concepts used here.' },
  { id: 'hint', label: 'Learning Hints', prompt: 'Give a teaching-first progressive hint WITHOUT revealing the full solution.' },
  { id: 'improve', label: 'Suggest Improvements', prompt: 'Suggest practical improvements to make this code cleaner and more reliable.' },
]

const SECRET_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /sk-[0-9A-Za-z\-_]{16,}/g,
  /ghp_[0-9A-Za-z]{20,}/g,
  /eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g,
  /(Bearer\s+)[A-Za-z0-9\-_.~+/=]{16,}/gi,
  /((?:GEMINI_API_KEY|SUPABASE_SERVICE_ROLE_KEY|API_KEY|SECRET|PASSWORD|TOKEN)\s*[:=]\s*['"]?)([^\s'",;\n]{6,})/gi,
]

export function redactSecrets(input: string): { redacted: string; count: number } {
  let redacted = input
  let count = 0
  for (const pattern of SECRET_PATTERNS) {
    pattern.lastIndex = 0
    redacted = redacted.replace(pattern, (...args) => {
      count += 1
      if (args.length >= 4 && typeof args[1] === 'string' && args[1].length > 0 && /^(Bearer|GEMINI|SUPABASE|API|SECRET|PASSWORD|TOKEN)/i.test(args[1])) {
        return `${args[1]}[REDACTED]`
      }
      return '[REDACTED_SECRET]'
    })
  }
  return { redacted, count }
}

export function extractSuggestedCodeBlock(text: string): string | undefined {
  const match = /```[a-zA-Z0-9_-]*\n([\s\S]*?)```/.exec(text)
  return match ? match[1].trimEnd() : undefined
}

export async function requestAiAssistant(params: {
  endpoint: 'studio-ai' | 'solve-doubt'
  action: AiActionType
  title: string
  language: string
  difficulty?: 'Beginner' | 'Intermediate' | 'Advanced'
  preferredLang?: 'en' | 'hinglish' | 'odia'
  userMessage: string
  code?: string
  output?: string
  error?: string
  targetLanguage?: string
  challengeContext?: string
}): Promise<AiAssistantResponse> {
  const apiBase = getApiBase().replace(/\/+$/, '')
  if (!apiBase && typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return {
      ok: false,
      status: 'unconfigured',
      provider: 'SALTICOR Worker AI (unconfigured locally)',
      text: 'No backend AI URL is configured on localhost. To activate live Gemini responses, configure `VITE_API_URL` pointing to your deployed Cloudflare Worker with `GEMINI_API_KEY` secret set (`npx wrangler secret put GEMINI_API_KEY`). No static mock response has been fabricated.',
    }
  }

  const safeCode = params.code ? redactSecrets(params.code).redacted : ''
  const safeOutput = params.output ? redactSecrets(params.output).redacted : ''
  const safeError = params.error ? redactSecrets(params.error).redacted : ''
  const safePrompt = redactSecrets(params.userMessage).redacted

  try {
    if (params.endpoint === 'solve-doubt') {
      const res = await fetch(`${apiBase}/api/public/solve-doubt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context_title: params.title,
          context_type: params.action === 'hint' ? 'dsa' : 'mcq',
          difficulty: params.difficulty ?? 'Beginner',
          language: params.language,
          preferred_lang: params.preferredLang ?? 'en',
          question: params.challengeContext ?? '',
          user_code: safeCode,
          terminal_error: safeError || undefined,
          user_doubt: safePrompt,
        }),
      })

      if (res.status === 429) {
        return {
          ok: false,
          status: 'rate_limited',
          provider: 'SALTICOR Worker AI (Gemini)',
          text: 'Rate limit reached for the free AI quota. Please wait a minute before retrying.',
        }
      }

      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; answer?: string; error?: string }
      if (!res.ok || !data.ok || !data.answer) {
        return {
          ok: false,
          status: 'unconfigured',
          provider: 'SALTICOR Worker AI',
          text: data.error || 'AI Tutor endpoint is currently unavailable or GEMINI_API_KEY is not configured in Cloudflare Worker secrets.',
        }
      }

      return {
        ok: true,
        status: 'ok',
        provider: 'SALTICOR Worker AI (Gemini)',
        text: data.answer,
        suggestedCode: extractSuggestedCodeBlock(data.answer),
        disclaimer: 'AI-generated guidance — verify and test before relying on it.',
      }
    }

    const composedPrompt = [
      `Action: ${params.action}${params.targetLanguage ? ` -> Convert to ${params.targetLanguage}` : ''}`,
      params.difficulty ? `Explanation level: ${params.difficulty}` : '',
      params.preferredLang ? `Reply language: ${params.preferredLang}` : '',
      `Request: ${safePrompt}`,
      safeError ? `\nLatest Error:\n${safeError.slice(0, 1000)}` : '',
      safeOutput ? `\nLatest Output:\n${safeOutput.slice(0, 1000)}` : '',
      params.action === 'review' ? '\nNote: Include severity groups (High/Medium/Low) and remind user this is not a verified security audit.' : '',
      params.action === 'generate_challenge' ? '\nFormat with: Title, Difficulty, Topic, Problem Statement, Learning Objective, Starter Code, Example Input/Output, Validation Approach, Explanation.' : '',
    ]
      .filter(Boolean)
      .join('\n')

    const res = await fetch(`${apiBase}/api/public/studio-ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: params.title,
        language: params.language,
        code: safeCode,
        prompt: composedPrompt,
      }),
    })

    if (res.status === 429) {
      return {
        ok: false,
        status: 'rate_limited',
        provider: 'SALTICOR Worker AI (Gemini)',
        text: 'Rate limit reached (free quota protection). Please wait a few minutes and try again.',
      }
    }

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      fallback?: boolean
      reply?: string
      error?: string
    }

    if (!res.ok || data.fallback || !data.ok || !data.reply) {
      return {
        ok: false,
        status: 'unconfigured',
        provider: 'SALTICOR Worker AI',
        text: data.reply || data.error || 'AI provider is not configured on the Worker yet (`GEMINI_API_KEY` secret required).',
      }
    }

    return {
      ok: true,
      status: 'ok',
      provider: 'SALTICOR Worker AI (Gemini)',
      text: data.reply,
      suggestedCode: extractSuggestedCodeBlock(data.reply),
      disclaimer:
        params.action === 'review'
          ? 'AI-assisted code review — not a verified security audit.'
          : params.action === 'generate_challenge'
          ? 'AI-GENERATED challenge — not added to the official verified bank.'
          : 'AI suggestions may be imperfect — always review and test before relying on them.',
    }
  } catch {
    return {
      ok: false,
      status: 'offline',
      provider: 'SALTICOR Worker AI',
      text: 'Could not reach the SALTICOR AI backend. Check network connectivity or Worker configuration.',
    }
  }
}

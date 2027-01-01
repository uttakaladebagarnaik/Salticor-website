import type { TopicChallenge } from '../data/topicPractice/types'
import { executeProblemCode, type ArenaExecutionResult, type TestCaseResult } from './practiceRunner'
import type { ProblemTestSuite } from '../data/practiceTestSuites'

function checkBalancedDelimiters(input: string): string | null {
  const stack: string[] = []
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    const prev = i > 0 ? input[i - 1] : ''
    if (ch === "'" && !inDouble && prev !== '\\') {
      inSingle = !inSingle
      continue
    }
    if (ch === '"' && !inSingle && prev !== '\\') {
      inDouble = !inDouble
      continue
    }
    if (inSingle || inDouble) continue
    if (ch === '(' || ch === '[' || ch === '{') {
      stack.push(ch)
    } else if (pairs[ch]) {
      const top = stack.pop()
      if (top !== pairs[ch]) {
        return `SyntaxError: Unbalanced delimiter '${ch}' at position ${i + 1}.`
      }
    }
  }
  if (inSingle) return 'SyntaxError: Unclosed single quote (\').'
  if (inDouble) return 'SyntaxError: Unclosed double quote (").'
  if (stack.length > 0) return `SyntaxError: Unclosed delimiter '${stack[stack.length - 1]}'.`
  return null
}

/**
 * Strips SQL/Bash/JS/Python comments to avoid passing rules via comments only.
 */
function stripComments(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/#[^\n]*/g, ' ')
}

export async function runTopicChallenge(params: {
  challenge: TopicChallenge
  code: string
  mode: 'run' | 'submit'
  onStatus?: (msg: string) => void
}): Promise<ArenaExecutionResult> {
  const { challenge, code, mode, onStatus } = params
  const start = performance.now()

  if (!code.trim()) {
    return {
      ok: false,
      exitCode: 1,
      durationMs: 0,
      stdout: '',
      stderr: 'Editor is empty. Write your solution before running.',
      caseResults: [],
      engine: challenge.tool,
    }
  }

  // Executable coding tasks (Python / JavaScript / C)
  if (challenge.mode === 'executable' && challenge.execLang && challenge.functionName && challenge.testCases) {
    const suite: ProblemTestSuite = {
      problemId: challenge.id,
      supportedLanguages: [challenge.execLang],
      functionName: {
        Python: challenge.functionName,
        C: challenge.functionName,
        JavaScript: challenge.functionName,
      },
      cases: [
        ...challenge.testCases.visible.map(c => ({ ...c, hidden: false })),
        ...challenge.testCases.hidden.map(c => ({ ...c, hidden: true })),
      ],
      buildCHarness: () =>
        `#include <stdio.h>\nint main(void){fprintf(stderr,"Use JavaScript or Python for this challenge.\\n");return 1;}`,
    }

    return executeProblemCode({
      lang: challenge.execLang,
      code,
      suite,
      mode,
      onStatus,
    })
  }

  // Formula / Query / Command / Config Validator
  const cleaned = stripComments(code).trim()
  const caseResults: TestCaseResult[] = []
  const errors: string[] = []

  // 1. Minimum substantive content check
  const minLen = challenge.minLength ?? 10
  if (cleaned.length < minLen) {
    errors.push(`SubmissionError: Solution is too short (${cleaned.length} chars excluding comments; expected >= ${minLen}).`)
  }

  // 2. Balanced quotes/parens/brackets
  if (challenge.requireBalancedParens !== false) {
    const balanceErr = checkBalancedDelimiters(code)
    if (balanceErr) errors.push(balanceErr)
  }

  // 3. Evaluate all rules
  const rules = challenge.rules ?? []
  const activeRules = mode === 'run' ? rules.slice(0, Math.max(2, Math.ceil(rules.length * 0.7))) : rules

  activeRules.forEach((rule, idx) => {
    let passed = true
    if (rule.includes) {
      passed = cleaned.toLowerCase().includes(rule.includes.toLowerCase())
      if (rule.forbid) passed = !passed
    } else if (rule.pattern) {
      try {
        const re = new RegExp(rule.pattern, 'is')
        const matched = re.test(cleaned)
        passed = rule.forbid ? !matched : matched
      } catch {
        passed = false
      }
    }

    if (!passed) errors.push(`Check failed [${rule.label}]: ${rule.message}`)

    caseResults.push({
      id: rule.id,
      label: rule.label,
      hidden: mode === 'submit' && idx >= Math.max(2, Math.ceil(rules.length * 0.7)),
      passed,
      inputDisplay: challenge.tool,
      expectedDisplay: rule.forbid ? 'Forbidden pattern absent' : rule.message,
      gotDisplay: passed ? 'Verified' : rule.message,
      error: passed ? undefined : rule.message,
    })
  })

  const durationMs = Math.max(1, Math.round(performance.now() - start))
  const allPassed = errors.length === 0 && caseResults.every(r => r.passed)

  return {
    ok: allPassed,
    exitCode: allPassed ? 0 : 1,
    durationMs,
    stdout: allPassed
      ? `Validated ${caseResults.length}/${caseResults.length} structural & safety checks for ${challenge.tool}.`
      : '',
    stderr: errors.join('\n'),
    caseResults,
    engine: `${challenge.tool} Validator`,
  }
}

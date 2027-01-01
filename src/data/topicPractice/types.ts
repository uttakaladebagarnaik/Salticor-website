import type { CodeLang, PracticeDifficulty } from '../practiceBank'
import type { CompareMode } from '../practiceTestSuites'

export type TopicDomain =
  | 'Data Analytics & BI'
  | 'Software Development'
  | 'Cybersecurity'
  | 'AI & Machine Learning'
  | 'Databases & SQL'
  | 'Cloud & Linux'

export type ChallengeMode = 'executable' | 'formula_or_query'

export type TopicExample = {
  input: string
  output: string
  explanation: string
}

export type TopicTestCase = {
  id: string
  label: string
  inputDisplay: string
  expectedDisplay: string
  args: unknown[]
  expected: unknown
  mode?: CompareMode
}

export type ValidationRule = {
  id: string
  label: string
  /** Case-insensitive regex source tested against normalized user submission */
  pattern?: string
  /** If true, the regex must NOT match (used to block unsafe/bad patterns) */
  forbid?: boolean
  /** Exact substring that must appear (case-insensitive) */
  includes?: string
  /** Hint/error shown when this rule fails */
  message: string
}

export type TopicChallenge = {
  id: string
  title: string
  domain: TopicDomain
  tool: string
  difficulty: PracticeDifficulty
  xp: number
  scenario: string
  whyItMatters: string
  deliverable: string
  examples: TopicExample[]
  constraints: string[]
  hints: [string, string] | [string]
  starterCode: string
  mode: ChallengeMode
  /** Used when mode === 'executable' */
  execLang?: CodeLang
  functionName?: string
  testCases?: {
    visible: TopicTestCase[]
    hidden: TopicTestCase[]
  }
  /** Used when mode === 'formula_or_query' */
  rules?: ValidationRule[]
  requireBalancedParens?: boolean
  minLength?: number
}

export const TOPIC_DOMAINS: TopicDomain[] = [
  'Data Analytics & BI',
  'Software Development',
  'Cybersecurity',
  'AI & Machine Learning',
  'Databases & SQL',
  'Cloud & Linux',
]

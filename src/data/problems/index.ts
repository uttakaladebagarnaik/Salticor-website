import type { DsaProblem } from '../practiceBank'
import type { ProblemTestSuite } from '../practiceTestSuites'
import { ARRAYS_HASHING_PROBLEMS } from './arraysHashing'
import { FOUNDATIONS_PROBLEMS } from './foundations'
import { SECURITY_BITS_PROBLEMS } from './securityBits'
import { STACKS_SEARCH_LISTS_PROBLEMS } from './stacksSearchLists'
import { TREES_GRAPHS_DP_PROBLEMS } from './treesGraphsDp'
import { toDsaProblem, toTestSuite, type ProblemRecord } from './types'

export type { ProblemRecord, ProblemTrack, ProblemExample, StructuredTestCase } from './types'

export const ALL_PROBLEMS: ProblemRecord[] = [
  ...FOUNDATIONS_PROBLEMS,
  ...ARRAYS_HASHING_PROBLEMS,
  ...STACKS_SEARCH_LISTS_PROBLEMS,
  ...TREES_GRAPHS_DP_PROBLEMS,
  ...SECURITY_BITS_PROBLEMS,
]

export const ALL_DSA_PROBLEMS: DsaProblem[] = ALL_PROBLEMS.map(toDsaProblem)

export const ALL_TEST_SUITES: Record<string, ProblemTestSuite> = Object.fromEntries(
  ALL_PROBLEMS.map(problem => [problem.id, toTestSuite(problem)]),
)

export const ALL_PROBLEM_TOPICS: string[] = Array.from(
  new Set(ALL_PROBLEMS.map(problem => problem.topic)),
).sort()

export const PROBLEM_COUNTS = {
  total: ALL_PROBLEMS.length,
  beginner: ALL_PROBLEMS.filter(p => p.difficulty === 'Beginner').length,
  intermediate: ALL_PROBLEMS.filter(p => p.difficulty === 'Intermediate').length,
  advanced: ALL_PROBLEMS.filter(p => p.difficulty === 'Advanced').length,
}

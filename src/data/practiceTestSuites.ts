import type { CodeLang } from './practiceBank'

export type FutureCodeLang = CodeLang | 'SQL' | 'Java' | 'Bash'

export type CompareMode = 'json' | 'string' | 'number' | 'boolean' | 'sorted_pair'

export type PracticeTestCase = {
  id: string
  label: string
  hidden?: boolean
  inputDisplay: string
  expectedDisplay: string
  args: unknown[]
  expected: unknown
  mode?: CompareMode
}

export type ProblemTestSuite = {
  problemId: string
  supportedLanguages: CodeLang[]
  functionName: Record<CodeLang, string>
  cases: PracticeTestCase[]
  /** Optional C harness builder. Receives user's C code and the cases to evaluate. */
  buildCHarness: (userCode: string, cases: PracticeTestCase[]) => string
}

function defaultUnsupportedCHarness(fnName: string): string {
  return `#include <stdio.h>
int main(void) {
  fprintf(stderr, "C auto-grading harness is not yet wired for ${fnName}. Switch to JavaScript or Python to run automated tests.\\n");
  return 1;
}`
}

function makeIntArrayCHarness(
  userCode: string,
  fnName: string,
  cases: PracticeTestCase[],
  kind: 'single_arr' | 'arr_target',
): string {
  const checks = cases
    .map((tc, i) => {
      const arr = tc.args[0] as number[]
      const cArr = arr.length > 0 ? arr.join(', ') : '0'
      const exp = Number(tc.expected)
      if (kind === 'arr_target') {
        const target = Number(tc.args[1])
        return `  { int a${i}[] = {${cArr}}; int got = ${fnName}(a${i}, ${arr.length}, ${target}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
      }
      return `  { int a${i}[] = {${cArr}}; int got = ${fnName}(a${i}, ${arr.length}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
    })
    .join('\n')
  return `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <limits.h>
${userCode}
int main(void) {
${checks}
  return 0;
}`
}

function makeStrToBoolCHarness(userCode: string, fnName: string, cases: PracticeTestCase[]): string {
  const checks = cases
    .map((tc, i) => {
      const str = JSON.stringify(String(tc.args[0]))
      const exp = tc.expected ? 1 : 0
      return `  { char s${i}[1024]; strncpy(s${i}, ${str}, 1023); s${i}[1023] = '\\0'; int got = ${fnName}(s${i}) ? 1 : 0; printf("__CASE__:${tc.id}:%s:%s\\n", got ? "true" : "false", got == ${exp} ? "PASS" : "FAIL"); }`
    })
    .join('\n')
  return `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
${userCode}
int main(void) {
${checks}
  return 0;
}`
}

function makeStrReverseCHarness(userCode: string, fnName: string, cases: PracticeTestCase[]): string {
  const checks = cases
    .map((tc, i) => {
      const str = JSON.stringify(String(tc.args[0]))
      const exp = JSON.stringify(String(tc.expected))
      return `  { char s${i}[1024]; strncpy(s${i}, ${str}, 1023); s${i}[1023] = '\\0'; ${fnName}(s${i}); printf("__CASE__:${tc.id}:%s:%s\\n", s${i}, strcmp(s${i}, ${exp}) == 0 ? "PASS" : "FAIL"); }`
    })
    .join('\n')
  return `#include <stdio.h>
#include <string.h>
${userCode}
int main(void) {
${checks}
  return 0;
}`
}

function makeStrToIntCHarness(userCode: string, fnName: string, cases: PracticeTestCase[]): string {
  const checks = cases
    .map((tc, i) => {
      const str = JSON.stringify(String(tc.args[0]))
      const exp = Number(tc.expected)
      return `  { const char *s${i} = ${str}; int got = ${fnName}(s${i}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
    })
    .join('\n')
  return `#include <stdio.h>
#include <string.h>
${userCode}
int main(void) {
${checks}
  return 0;
}`
}

function makeIntToLongCHarness(userCode: string, fnName: string, cases: PracticeTestCase[]): string {
  const checks = cases
    .map(tc => {
      const n = Number(tc.args[0])
      const exp = Number(tc.expected)
      return `  { long long got = (long long)${fnName}(${n}); printf("__CASE__:${tc.id}:%lld:%s\\n", got, got == ${exp}LL ? "PASS" : "FAIL"); }`
    })
    .join('\n')
  return `#include <stdio.h>
${userCode}
int main(void) {
${checks}
  return 0;
}`
}

function makeCoinChangeCHarness(userCode: string, cases: PracticeTestCase[]): string {
  const checks = cases
    .map((tc, i) => {
      const arr = tc.args[0] as number[]
      const amount = Number(tc.args[1])
      const exp = Number(tc.expected)
      const cArr = arr.length > 0 ? arr.join(', ') : '0'
      return `  { int c${i}[] = {${cArr}}; int got = coinChange(c${i}, ${arr.length}, ${amount}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
    })
    .join('\n')
  return `#include <stdio.h>
#include <stdlib.h>
#include <limits.h>
${userCode}
int main(void) {
${checks}
  return 0;
}`
}

export const PRACTICE_TEST_SUITES: Record<string, ProblemTestSuite> = {
  'dsa-b1': {
    problemId: 'dsa-b1',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'find_max', C: 'findMax', JavaScript: 'findMax' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '[3, 9, 2, 14, 7]', expectedDisplay: '14', args: [[3, 9, 2, 14, 7]], expected: 14, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: '[-10, -3, -25, -7]', expectedDisplay: '-3', args: [[-10, -3, -25, -7]], expected: -3, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '[42]', expectedDisplay: '42', args: [[42]], expected: 42, mode: 'number' },
      { id: 'h2', label: 'Hidden 2', hidden: true, inputDisplay: '[5, 5, 5, 5]', expectedDisplay: '5', args: [[5, 5, 5, 5]], expected: 5, mode: 'number' },
    ],
    buildCHarness: (code, cases) => makeIntArrayCHarness(code, 'findMax', cases, 'single_arr'),
  },
  'dsa-b2': {
    problemId: 'dsa-b2',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'reverse_str', C: 'reverseStr', JavaScript: 'reverseStr' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '"salticor"', expectedDisplay: '"rocitlas"', args: ['salticor'], expected: 'rocitlas', mode: 'string' },
      { id: 'c2', label: 'Case 2', inputDisplay: '"cyber"', expectedDisplay: '"rebyc"', args: ['cyber'], expected: 'rebyc', mode: 'string' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '"a"', expectedDisplay: '"a"', args: ['a'], expected: 'a', mode: 'string' },
      { id: 'h2', label: 'Hidden 2', hidden: true, inputDisplay: '""', expectedDisplay: '""', args: [''], expected: '', mode: 'string' },
    ],
    buildCHarness: (code, cases) => makeStrReverseCHarness(code, 'reverseStr', cases),
  },
  'dsa-b3': {
    problemId: 'dsa-b3',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'is_palindrome', C: 'isPalindrome', JavaScript: 'isPalindrome' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '"madam"', expectedDisplay: 'true', args: ['madam'], expected: true, mode: 'boolean' },
      { id: 'c2', label: 'Case 2', inputDisplay: '"salticor"', expectedDisplay: 'false', args: ['salticor'], expected: false, mode: 'boolean' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '"racecar"', expectedDisplay: 'true', args: ['racecar'], expected: true, mode: 'boolean' },
      { id: 'h2', label: 'Hidden 2', hidden: true, inputDisplay: '"x"', expectedDisplay: 'true', args: ['x'], expected: true, mode: 'boolean' },
    ],
    buildCHarness: (code, cases) => makeStrToBoolCHarness(code, 'isPalindrome', cases),
  },
  'dsa-b4': {
    problemId: 'dsa-b4',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'char_freq', C: 'charFreq', JavaScript: 'charFreq' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '"cyber"', expectedDisplay: '{"c":1,"y":1,"b":1,"e":1,"r":1}', args: ['cyber'], expected: { c: 1, y: 1, b: 1, e: 1, r: 1 }, mode: 'json' },
      { id: 'c2', label: 'Case 2', inputDisplay: '"aabbc"', expectedDisplay: '{"a":2,"b":2,"c":1}', args: ['aabbc'], expected: { a: 2, b: 2, c: 1 }, mode: 'json' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '"zzz"', expectedDisplay: '{"z":3}', args: ['zzz'], expected: { z: 3 }, mode: 'json' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('charFreq'),
  },
  'dsa-b5': {
    problemId: 'dsa-b5',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'factorial', C: 'factorial', JavaScript: 'factorial' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '5', expectedDisplay: '120', args: [5], expected: 120, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: '0', expectedDisplay: '1', args: [0], expected: 1, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '10', expectedDisplay: '3628800', args: [10], expected: 3628800, mode: 'number' },
      { id: 'h2', label: 'Hidden 2', hidden: true, inputDisplay: '1', expectedDisplay: '1', args: [1], expected: 1, mode: 'number' },
    ],
    buildCHarness: (code, cases) => makeIntToLongCHarness(code, 'factorial', cases),
  },
  'dsa-b6': {
    problemId: 'dsa-b6',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'two_sum', C: 'twoSum', JavaScript: 'twoSum' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: 'arr=[2,7,11,15], target=9', expectedDisplay: '[0,1]', args: [[2, 7, 11, 15], 9], expected: [0, 1], mode: 'sorted_pair' },
      { id: 'c2', label: 'Case 2', inputDisplay: 'arr=[3,2,4], target=6', expectedDisplay: '[1,2]', args: [[3, 2, 4], 6], expected: [1, 2], mode: 'sorted_pair' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: 'arr=[3,3], target=6', expectedDisplay: '[0,1]', args: [[3, 3], 6], expected: [0, 1], mode: 'sorted_pair' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('twoSum'),
  },
  'dsa-i1': {
    problemId: 'dsa-i1',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'is_valid', C: 'isValid', JavaScript: 'isValid' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '"{[()]}"', expectedDisplay: 'true', args: ['{[()]}'], expected: true, mode: 'boolean' },
      { id: 'c2', label: 'Case 2', inputDisplay: '"([)]"', expectedDisplay: 'false', args: ['([)]'], expected: false, mode: 'boolean' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '"()"', expectedDisplay: 'true', args: ['()'], expected: true, mode: 'boolean' },
      { id: 'h2', label: 'Hidden 2', hidden: true, inputDisplay: '"((("', expectedDisplay: 'false', args: ['((('], expected: false, mode: 'boolean' },
    ],
    buildCHarness: (code, cases) => makeStrToBoolCHarness(code, 'isValid', cases),
  },
  'dsa-i2': {
    problemId: 'dsa-i2',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'binary_search', C: 'binarySearch', JavaScript: 'binarySearch' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: 'arr=[1,4,7,10,15], target=10', expectedDisplay: '3', args: [[1, 4, 7, 10, 15], 10], expected: 3, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: 'arr=[1,4,7,10,15], target=8', expectedDisplay: '-1', args: [[1, 4, 7, 10, 15], 8], expected: -1, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: 'arr=[5], target=5', expectedDisplay: '0', args: [[5], 5], expected: 0, mode: 'number' },
    ],
    buildCHarness: (code, cases) => makeIntArrayCHarness(code, 'binarySearch', cases, 'arr_target'),
  },
  'dsa-i3': {
    problemId: 'dsa-i3',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'reverse_list', C: 'reverseList', JavaScript: 'reverseList' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '[1,2,3] (array->list)', expectedDisplay: '[3,2,1]', args: [[1, 2, 3]], expected: [3, 2, 1], mode: 'json' },
      { id: 'c2', label: 'Case 2', inputDisplay: '[10,20]', expectedDisplay: '[20,10]', args: [[10, 20]], expected: [20, 10], mode: 'json' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '[]', expectedDisplay: '[]', args: [[]], expected: [], mode: 'json' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('reverseList'),
  },
  'dsa-i4': {
    problemId: 'dsa-i4',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'longest_unique', C: 'longestUnique', JavaScript: 'longestUnique' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '"abcabcbb"', expectedDisplay: '3', args: ['abcabcbb'], expected: 3, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: '"bbbbb"', expectedDisplay: '1', args: ['bbbbb'], expected: 1, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '"pwwkew"', expectedDisplay: '3', args: ['pwwkew'], expected: 3, mode: 'number' },
      { id: 'h2', label: 'Hidden 2', hidden: true, inputDisplay: '""', expectedDisplay: '0', args: [''], expected: 0, mode: 'number' },
    ],
    buildCHarness: (code, cases) => makeStrToIntCHarness(code, 'longestUnique', cases),
  },
  'dsa-i5': {
    problemId: 'dsa-i5',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'climb_stairs', C: 'climbStairs', JavaScript: 'climbStairs' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: 'n = 4', expectedDisplay: '5', args: [4], expected: 5, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: 'n = 2', expectedDisplay: '2', args: [2], expected: 2, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: 'n = 1', expectedDisplay: '1', args: [1], expected: 1, mode: 'number' },
      { id: 'h2', label: 'Hidden 2', hidden: true, inputDisplay: 'n = 10', expectedDisplay: '89', args: [10], expected: 89, mode: 'number' },
    ],
    buildCHarness: (code, cases) => makeIntToLongCHarness(code, 'climbStairs', cases),
  },
  'dsa-i6': {
    problemId: 'dsa-i6',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'level_order', C: 'levelOrder', JavaScript: 'levelOrder' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '[3,9,20,null,null,15,7]', expectedDisplay: '[[3],[9,20],[15,7]]', args: [[3, 9, 20, null, null, 15, 7]], expected: [[3], [9, 20], [15, 7]], mode: 'json' },
      { id: 'c2', label: 'Case 2', inputDisplay: '[1]', expectedDisplay: '[[1]]', args: [[1]], expected: [[1]], mode: 'json' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '[]', expectedDisplay: '[]', args: [[]], expected: [], mode: 'json' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('levelOrder'),
  },
  'dsa-a1': {
    problemId: 'dsa-a1',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'knapsack', C: 'knapsack', JavaScript: 'knapsack' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: 'w=[1,3,4], v=[15,20,30], W=4', expectedDisplay: '35', args: [[1, 3, 4], [15, 20, 30], 4], expected: 35, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: 'w=[2,3,4], v=[3,4,5], W=5', expectedDisplay: '7', args: [[2, 3, 4], [3, 4, 5], 5], expected: 7, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: 'w=[5], v=[10], W=4', expectedDisplay: '0', args: [[5], [10], 4], expected: 0, mode: 'number' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('knapsack'),
  },
  'dsa-a2': {
    problemId: 'dsa-a2',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'num_islands', C: 'numIslands', JavaScript: 'numIslands' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '[[1,1,0],[0,1,0],[0,0,1]]', expectedDisplay: '2', args: [[[1, 1, 0], [0, 1, 0], [0, 0, 1]]], expected: 2, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: '[[0,0],[0,0]]', expectedDisplay: '0', args: [[[0, 0], [0, 0]]], expected: 0, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '[[1,0,1],[0,1,0],[1,0,1]]', expectedDisplay: '5', args: [[[1, 0, 1], [0, 1, 0], [1, 0, 1]]], expected: 5, mode: 'number' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('numIslands'),
  },
  'dsa-a3': {
    problemId: 'dsa-a3',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'largest_rectangle', C: 'largestRectangle', JavaScript: 'largestRectangle' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: '[2,1,5,6,2,3]', expectedDisplay: '10', args: [[2, 1, 5, 6, 2, 3]], expected: 10, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: '[2,4]', expectedDisplay: '4', args: [[2, 4]], expected: 4, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: '[1,1,1,1]', expectedDisplay: '4', args: [[1, 1, 1, 1]], expected: 4, mode: 'number' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('largestRectangle'),
  },
  'dsa-a4': {
    problemId: 'dsa-a4',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'search_rotated', C: 'searchRotated', JavaScript: 'searchRotated' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: 'arr=[4,5,6,7,0,1,2], target=0', expectedDisplay: '4', args: [[4, 5, 6, 7, 0, 1, 2], 0], expected: 4, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: 'arr=[4,5,6,7,0,1,2], target=3', expectedDisplay: '-1', args: [[4, 5, 6, 7, 0, 1, 2], 3], expected: -1, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: 'arr=[1], target=1', expectedDisplay: '0', args: [[1], 1], expected: 0, mode: 'number' },
    ],
    buildCHarness: (code, cases) => makeIntArrayCHarness(code, 'searchRotated', cases, 'arr_target'),
  },
  'dsa-a5': {
    problemId: 'dsa-a5',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'coin_change', C: 'coinChange', JavaScript: 'coinChange' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: 'coins=[1,2,5], amount=11', expectedDisplay: '3', args: [[1, 2, 5], 11], expected: 3, mode: 'number' },
      { id: 'c2', label: 'Case 2', inputDisplay: 'coins=[2], amount=3', expectedDisplay: '-1', args: [[2], 3], expected: -1, mode: 'number' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: 'coins=[1], amount=0', expectedDisplay: '0', args: [[1], 0], expected: 0, mode: 'number' },
    ],
    buildCHarness: (code, cases) => makeCoinChangeCHarness(code, cases),
  },
  'dsa-a6': {
    problemId: 'dsa-a6',
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: { Python: 'has_cycle', C: 'hasCycle', JavaScript: 'hasCycle' },
    cases: [
      { id: 'c1', label: 'Case 1', inputDisplay: 'V=3, edges=[[0,1],[1,2],[2,0]]', expectedDisplay: 'true', args: [3, [[0, 1], [1, 2], [2, 0]]], expected: true, mode: 'boolean' },
      { id: 'c2', label: 'Case 2', inputDisplay: 'V=3, edges=[[0,1],[1,2]]', expectedDisplay: 'false', args: [3, [[0, 1], [1, 2]]], expected: false, mode: 'boolean' },
      { id: 'h1', label: 'Hidden 1', hidden: true, inputDisplay: 'V=2, edges=[[0,0]]', expectedDisplay: 'true', args: [2, [[0, 0]]], expected: true, mode: 'boolean' },
    ],
    buildCHarness: () => defaultUnsupportedCHarness('hasCycle'),
  },
}

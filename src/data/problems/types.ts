import type { CodeLang, DsaProblem, PracticeDifficulty } from '../practiceBank'
import type { CompareMode, PracticeTestCase, ProblemTestSuite } from '../practiceTestSuites'

export type ProblemTrack = 'scratchpad' | 'dsa' | 'topic'

export type ProblemExample = {
  input: string
  output: string
  explanation: string
}

export type StructuredTestCase = {
  id: string
  label: string
  inputDisplay: string
  expectedDisplay: string
  args: unknown[]
  expected: unknown
  mode?: CompareMode
}

export type ProblemRecord = {
  id: string
  title: string
  track: ProblemTrack
  topic: string
  difficulty: PracticeDifficulty
  xp: number
  description: string
  examples: ProblemExample[]
  constraints: string[]
  hints: [string, string, string] | [string, string]
  approach: string
  timeComplexity: string
  spaceComplexity: string
  functionName: Record<CodeLang, string>
  languages: Record<CodeLang, string>
  testCases: {
    visible: StructuredTestCase[]
    hidden: StructuredTestCase[]
  }
  cHarnessKind?:
    | 'int_arr_to_int'
    | 'int_arr_target_to_int'
    | 'int_to_int'
    | 'int_to_long'
    | 'int_to_bool'
    | 'two_int_to_int'
    | 'str_to_bool'
    | 'str_to_int'
    | 'str_reverse_inplace'
    | 'two_str_to_bool'
    | 'coin_change'
    | 'unsupported'
}

export function buildCHarnessFromKind(
  kind: ProblemRecord['cHarnessKind'],
  fnName: string,
  userCode: string,
  cases: PracticeTestCase[],
): string {
  switch (kind) {
    case 'int_arr_to_int': {
      const checks = cases
        .map((tc, i) => {
          const arr = (tc.args[0] as number[]) || []
          const cArr = arr.length > 0 ? arr.join(', ') : '0'
          const exp = Number(tc.expected)
          return `  { int a${i}[] = {${cArr}}; int got = ${fnName}(a${i}, ${arr.length}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <stdlib.h>\n#include <limits.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'int_arr_target_to_int': {
      const checks = cases
        .map((tc, i) => {
          const arr = (tc.args[0] as number[]) || []
          const target = Number(tc.args[1])
          const cArr = arr.length > 0 ? arr.join(', ') : '0'
          const exp = Number(tc.expected)
          return `  { int a${i}[] = {${cArr}}; int got = ${fnName}(a${i}, ${arr.length}, ${target}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <stdlib.h>\n#include <limits.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'int_to_int': {
      const checks = cases
        .map(tc => {
          const n = Number(tc.args[0])
          const exp = Number(tc.expected)
          return `  { int got = ${fnName}(${n}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <stdlib.h>\n#include <math.h>\n#include <limits.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'int_to_long': {
      const checks = cases
        .map(tc => {
          const n = Number(tc.args[0])
          const exp = Number(tc.expected)
          return `  { long long got = (long long)${fnName}(${n}); printf("__CASE__:${tc.id}:%lld:%s\\n", got, got == ${exp}LL ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'int_to_bool': {
      const checks = cases
        .map(tc => {
          const n = Number(tc.args[0])
          const exp = tc.expected ? 1 : 0
          return `  { int got = ${fnName}(${n}) ? 1 : 0; printf("__CASE__:${tc.id}:%s:%s\\n", got ? "true" : "false", got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <stdbool.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'two_int_to_int': {
      const checks = cases
        .map(tc => {
          const a = Number(tc.args[0])
          const b = Number(tc.args[1])
          const exp = Number(tc.expected)
          return `  { int got = ${fnName}(${a}, ${b}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <stdlib.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'str_to_bool': {
      const checks = cases
        .map((tc, i) => {
          const str = JSON.stringify(String(tc.args[0]))
          const exp = tc.expected ? 1 : 0
          return `  { char s${i}[1024]; strncpy(s${i}, ${str}, 1023); s${i}[1023] = '\\0'; int got = ${fnName}(s${i}) ? 1 : 0; printf("__CASE__:${tc.id}:%s:%s\\n", got ? "true" : "false", got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <ctype.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'str_to_int': {
      const checks = cases
        .map((tc, i) => {
          const str = JSON.stringify(String(tc.args[0]))
          const exp = Number(tc.expected)
          return `  { const char *s${i} = ${str}; int got = ${fnName}(s${i}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <string.h>\n#include <ctype.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'str_reverse_inplace': {
      const checks = cases
        .map((tc, i) => {
          const str = JSON.stringify(String(tc.args[0]))
          const exp = JSON.stringify(String(tc.expected))
          return `  { char s${i}[1024]; strncpy(s${i}, ${str}, 1023); s${i}[1023] = '\\0'; ${fnName}(s${i}); printf("__CASE__:${tc.id}:%s:%s\\n", s${i}, strcmp(s${i}, ${exp}) == 0 ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <string.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'two_str_to_bool': {
      const checks = cases
        .map((tc, i) => {
          const a = JSON.stringify(String(tc.args[0]))
          const b = JSON.stringify(String(tc.args[1]))
          const exp = tc.expected ? 1 : 0
          return `  { const char *a${i} = ${a}; const char *b${i} = ${b}; int got = ${fnName}(a${i}, b${i}) ? 1 : 0; printf("__CASE__:${tc.id}:%s:%s\\n", got ? "true" : "false", got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <string.h>\n#include <ctype.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    case 'coin_change': {
      const checks = cases
        .map((tc, i) => {
          const arr = (tc.args[0] as number[]) || []
          const amount = Number(tc.args[1])
          const exp = Number(tc.expected)
          const cArr = arr.length > 0 ? arr.join(', ') : '0'
          return `  { int c${i}[] = {${cArr}}; int got = ${fnName}(c${i}, ${arr.length}, ${amount}); printf("__CASE__:${tc.id}:%d:%s\\n", got, got == ${exp} ? "PASS" : "FAIL"); }`
        })
        .join('\n')
      return `#include <stdio.h>\n#include <stdlib.h>\n#include <limits.h>\n${userCode}\nint main(void) {\n${checks}\n  return 0;\n}`
    }
    default:
      return `#include <stdio.h>\nint main(void) {\n  fprintf(stderr, "C auto-grading harness is not yet wired for ${fnName}. Switch to JavaScript or Python to run automated tests.\\n");\n  return 1;\n}`
  }
}

export function toDsaProblem(r: ProblemRecord): DsaProblem {
  const hints: [string, string, string] =
    r.hints.length === 3
      ? r.hints
      : [r.hints[0], r.hints[1], 'Check edge cases and constraints carefully.']
  return {
    id: r.id,
    title: r.title,
    difficulty: r.difficulty,
    topic: r.topic,
    xp: r.xp,
    statement: r.description,
    examples: r.examples,
    constraints: r.constraints,
    starterCode: r.languages,
    hints,
    approach: r.approach,
    timeComplexity: r.timeComplexity,
    spaceComplexity: r.spaceComplexity,
  }
}

export function toTestSuite(r: ProblemRecord): ProblemTestSuite {
  const cases: PracticeTestCase[] = [
    ...r.testCases.visible.map(c => ({ ...c, hidden: false })),
    ...r.testCases.hidden.map(c => ({ ...c, hidden: true })),
  ]
  return {
    problemId: r.id,
    supportedLanguages: ['Python', 'C', 'JavaScript'],
    functionName: r.functionName,
    cases,
    buildCHarness: (userCode, activeCases) =>
      buildCHarnessFromKind(r.cHarnessKind, r.functionName.C, userCode, activeCases),
  }
}

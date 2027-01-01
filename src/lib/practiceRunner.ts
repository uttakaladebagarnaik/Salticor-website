import type { CodeLang } from '../data/practiceBank'
import type { CompareMode, PracticeTestCase, ProblemTestSuite } from '../data/practiceTestSuites'
import { runCompiledLanguage, runPythonCode } from './codeRunner'

export type TestCaseResult = {
  id: string
  label: string
  hidden: boolean
  passed: boolean
  inputDisplay: string
  expectedDisplay: string
  gotDisplay: string
  error?: string
}

export type ArenaExecutionResult = {
  ok: boolean
  exitCode: number
  durationMs: number
  stdout: string
  stderr: string
  caseResults: TestCaseResult[]
  engine: string
  timedOut?: boolean
}

function normalizeValue(val: unknown): string {
  if (val === undefined) return 'undefined'
  if (typeof val === 'string') return JSON.stringify(val)
  try {
    return JSON.stringify(val)
  } catch {
    return String(val)
  }
}

function compareValues(got: unknown, expected: unknown, mode: CompareMode = 'json'): boolean {
  if (mode === 'number') {
    return typeof got === 'number' && typeof expected === 'number' && got === expected
  }
  if (mode === 'boolean') {
    return Boolean(got) === Boolean(expected) && typeof got === 'boolean'
  }
  if (mode === 'string') {
    return typeof got === 'string' && got === expected
  }
  if (mode === 'sorted_pair') {
    if (!Array.isArray(got) || !Array.isArray(expected) || got.length !== expected.length) return false
    const a = [...got].map(Number).sort((x, y) => x - y)
    const b = [...expected].map(Number).sort((x, y) => x - y)
    return a.every((v, i) => v === b[i])
  }
  try {
    return JSON.stringify(got) === JSON.stringify(expected)
  } catch {
    return false
  }
}

const JS_TIMEOUT_MS = 2000

/**
 * Safely executes user JavaScript inside an isolated Blob Web Worker with a hard timeout guard.
 * Infinite loops terminate cleanly without freezing the UI thread.
 */
function runJavaScriptInWorker(
  userCode: string,
  suite: ProblemTestSuite,
  cases: PracticeTestCase[],
): Promise<ArenaExecutionResult> {
  const start = performance.now()
  const fnName = suite.functionName.JavaScript
  const serializedCases = JSON.stringify(
    cases.map(c => ({ id: c.id, args: c.args, problemId: suite.problemId })),
  )

  const workerSource = `
    "use strict";
    self.onmessage = function(ev) {
      var userCode = ev.data.userCode;
      var fnName = ev.data.fnName;
      var cases = ev.data.cases;
      var problemId = ev.data.problemId;
      var out = [];
      var err = [];
      var fmt = function(args) {
        return args.map(function(a) {
          if (typeof a === "string") return a;
          try { return JSON.stringify(a); } catch(e) { return String(a); }
        }).join(" ");
      };
      var console = {
        log: function() { out.push(fmt(Array.prototype.slice.call(arguments))); },
        info: function() { out.push(fmt(Array.prototype.slice.call(arguments))); },
        warn: function() { err.push(fmt(Array.prototype.slice.call(arguments))); },
        error: function() { err.push(fmt(Array.prototype.slice.call(arguments))); }
      };

      function buildLinkedList(arr) {
        if (!Array.isArray(arr) || arr.length === 0) return null;
        var head = { val: arr[0], next: null };
        var curr = head;
        for (var i = 1; i < arr.length; i++) {
          curr.next = { val: arr[i], next: null };
          curr = curr.next;
        }
        return head;
      }
      function linkedListToArray(node) {
        var res = [];
        var guard = 0;
        while (node && guard++ < 10000) {
          res.push(node.val);
          node = node.next;
        }
        return res;
      }
      function buildTree(arr) {
        if (!Array.isArray(arr) || arr.length === 0 || arr[0] === null) return null;
        var root = { val: arr[0], left: null, right: null };
        var q = [root];
        var i = 1;
        while (q.length && i < arr.length) {
          var node = q.shift();
          if (arr[i] !== null && arr[i] !== undefined) {
            node.left = { val: arr[i], left: null, right: null };
            q.push(node.left);
          }
          i++;
          if (i < arr.length && arr[i] !== null && arr[i] !== undefined) {
            node.right = { val: arr[i], left: null, right: null };
            q.push(node.right);
          }
          i++;
        }
        return root;
      }

      try {
        var factory = new Function(
          "console",
          "\\"use strict\\";\\n" + userCode + "\\nreturn typeof " + fnName + " === 'function' ? " + fnName + " : null;"
        );
        var userFn = factory(console);
        if (typeof userFn !== "function") {
          self.postMessage({
            exitCode: 1,
            stdout: out.join("\\n"),
            stderr: err.concat(["ReferenceError: Function '" + fnName + "' is not defined."]).join("\\n"),
            rawResults: []
          });
          return;
        }

        var rawResults = cases.map(function(tc) {
          try {
            var clonedArgs = JSON.parse(JSON.stringify(tc.args));
            var actual;
            if (problemId === "dsa-i3") {
              var head = buildLinkedList(clonedArgs[0]);
              var resHead = userFn(head);
              actual = Array.isArray(resHead) ? resHead : linkedListToArray(resHead);
            } else if (problemId === "dsa-i6") {
              var root = buildTree(clonedArgs[0]);
              actual = userFn(root);
            } else {
              actual = userFn.apply(null, clonedArgs);
            }
            return { id: tc.id, hasError: false, got: actual };
          } catch (e) {
            return { id: tc.id, hasError: true, error: (e && e.name ? e.name + ": " + e.message : String(e)) };
          }
        });

        self.postMessage({
          exitCode: 0,
          stdout: out.join("\\n"),
          stderr: err.join("\\n"),
          rawResults: rawResults
        });
      } catch (e) {
        self.postMessage({
          exitCode: 1,
          stdout: out.join("\\n"),
          stderr: err.concat([e && e.name ? e.name + ": " + e.message : String(e)]).join("\\n"),
          rawResults: []
        });
      }
    };
  `

  return new Promise<ArenaExecutionResult>(resolve => {
    const blob = new Blob([workerSource], { type: 'application/javascript' })
    const url = URL.createObjectURL(blob)
    const worker = new Worker(url)
    let settled = false

    const cleanup = () => {
      try {
        worker.terminate()
      } catch {
        // ignore
      }
      URL.revokeObjectURL(url)
    }

    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      cleanup()
      resolve({
        ok: false,
        exitCode: 124,
        durationMs: Math.round(performance.now() - start),
        stdout: '',
        stderr: `Execution timed out after ${JS_TIMEOUT_MS}ms (possible infinite loop).`,
        caseResults: [],
        engine: 'JS Sandbox Worker',
        timedOut: true,
      })
    }, JS_TIMEOUT_MS)

    worker.onmessage = ev => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      cleanup()
      const data = ev.data as {
        exitCode: number
        stdout: string
        stderr: string
        rawResults: Array<{ id: string; hasError: boolean; got?: unknown; error?: string }>
      }
      const durationMs = Math.round(performance.now() - start)
      if (data.exitCode !== 0) {
        resolve({
          ok: false,
          exitCode: data.exitCode,
          durationMs,
          stdout: data.stdout,
          stderr: data.stderr,
          caseResults: [],
          engine: 'JS Sandbox Worker',
        })
        return
      }

      const caseResults: TestCaseResult[] = cases.map(tc => {
        const raw = data.rawResults.find(r => r.id === tc.id)
        if (!raw || raw.hasError) {
          return {
            id: tc.id,
            label: tc.label,
            hidden: Boolean(tc.hidden),
            passed: false,
            inputDisplay: tc.inputDisplay,
            expectedDisplay: tc.expectedDisplay,
            gotDisplay: raw?.error || 'Runtime error',
            error: raw?.error,
          }
        }
        const passed = compareValues(raw.got, tc.expected, tc.mode)
        return {
          id: tc.id,
          label: tc.label,
          hidden: Boolean(tc.hidden),
          passed,
          inputDisplay: tc.inputDisplay,
          expectedDisplay: tc.expectedDisplay,
          gotDisplay: normalizeValue(raw.got),
        }
      })

      const allPassed = caseResults.every(c => c.passed)
      resolve({
        ok: allPassed,
        exitCode: allPassed ? 0 : 1,
        durationMs,
        stdout: data.stdout,
        stderr: data.stderr || (allPassed ? '' : 'One or more test cases failed.'),
        caseResults,
        engine: 'JS Sandbox Worker',
      })
    }

    worker.onerror = ev => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      cleanup()
      resolve({
        ok: false,
        exitCode: 1,
        durationMs: Math.round(performance.now() - start),
        stdout: '',
        stderr: ev.message || 'Sandbox runtime error.',
        caseResults: [],
        engine: 'JS Sandbox Worker',
      })
    }

    worker.postMessage({
      userCode,
      fnName,
      cases: JSON.parse(serializedCases),
      problemId: suite.problemId,
    })
  })
}

/**
 * Runs Python solution code with JSON-structured test case output via Pyodide (or Worker fallback).
 */
async function runPythonWithSuite(
  userCode: string,
  suite: ProblemTestSuite,
  cases: PracticeTestCase[],
  onStatus?: (msg: string) => void,
): Promise<ArenaExecutionResult> {
  const start = performance.now()
  const fnName = suite.functionName.Python
  const payload = JSON.stringify(cases.map(c => ({ id: c.id, args: c.args })))

  const harness = `
import json, copy, traceback

class _SalticorListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def _salticor_build_list(arr):
    if not arr:
        return None
    head = _SalticorListNode(arr[0])
    cur = head
    for v in arr[1:]:
        cur.next = _SalticorListNode(v)
        cur = cur.next
    return head

def _salticor_list_to_arr(node):
    out = []
    guard = 0
    while node is not None and guard < 10000:
        out.append(node.val)
        node = getattr(node, "next", None)
        guard += 1
    return out

class _SalticorTreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def _salticor_build_tree(arr):
    if not arr or arr[0] is None:
        return None
    root = _SalticorTreeNode(arr[0])
    q = [root]
    i = 1
    while q and i < len(arr):
        node = q.pop(0)
        if i < len(arr) and arr[i] is not None:
            node.left = _SalticorTreeNode(arr[i])
            q.append(node.left)
        i += 1
        if i < len(arr) and arr[i] is not None:
            node.right = _SalticorTreeNode(arr[i])
            q.append(node.right)
        i += 1
    return root

${userCode}

_salticor_cases = json.loads(${JSON.stringify(payload)})
_salticor_fn = globals().get(${JSON.stringify(fnName)})
if not callable(_salticor_fn):
    print("__SALTICOR_ERR__:" + json.dumps("NameError: Function '${fnName}' is not defined."))
else:
    _salticor_results = []
    for _tc in _salticor_cases:
        try:
            _args = copy.deepcopy(_tc["args"])
            if ${JSON.stringify(suite.problemId)} == "dsa-i3":
                _res = _salticor_fn(_salticor_build_list(_args[0]))
                _got = _res if isinstance(_res, list) else _salticor_list_to_arr(_res)
            elif ${JSON.stringify(suite.problemId)} == "dsa-i6":
                _got = _salticor_fn(_salticor_build_tree(_args[0]))
            else:
                _got = _salticor_fn(*_args)
            _salticor_results.append({"id": _tc["id"], "hasError": False, "got": _got})
        except Exception as _exc:
            _salticor_results.append({"id": _tc["id"], "hasError": True, "error": f"{type(_exc).__name__}: {_exc}"})
    print("__SALTICOR_RESULTS__:" + json.dumps(_salticor_results))
`

  const res = await runPythonCode(harness, onStatus)
  const durationMs = Math.round(performance.now() - start)
  const lines = res.stdout.split('\n')
  const userStdout: string[] = []
  let errLine = ''
  let rawResults: Array<{ id: string; hasError: boolean; got?: unknown; error?: string }> | null = null

  for (const line of lines) {
    if (line.startsWith('__SALTICOR_RESULTS__:')) {
      try {
        rawResults = JSON.parse(line.slice('__SALTICOR_RESULTS__:'.length))
      } catch {
        errLine = 'Failed to parse Python test results.'
      }
    } else if (line.startsWith('__SALTICOR_ERR__:')) {
      try {
        errLine = JSON.parse(line.slice('__SALTICOR_ERR__:'.length))
      } catch {
        errLine = line
      }
    } else {
      userStdout.push(line)
    }
  }

  if (res.exitCode !== 0 || errLine || !rawResults) {
    return {
      ok: false,
      exitCode: res.exitCode !== 0 ? res.exitCode : 1,
      durationMs,
      stdout: userStdout.join('\n').trim(),
      stderr: [errLine, res.stderr].filter(Boolean).join('\n') || 'Python execution failed.',
      caseResults: [],
      engine: 'Python (Pyodide)',
    }
  }

  const caseResults: TestCaseResult[] = cases.map(tc => {
    const raw = rawResults?.find(r => r.id === tc.id)
    if (!raw || raw.hasError) {
      return {
        id: tc.id,
        label: tc.label,
        hidden: Boolean(tc.hidden),
        passed: false,
        inputDisplay: tc.inputDisplay,
        expectedDisplay: tc.expectedDisplay,
        gotDisplay: raw?.error || 'Runtime error',
        error: raw?.error,
      }
    }
    const passed = compareValues(raw.got, tc.expected, tc.mode)
    return {
      id: tc.id,
      label: tc.label,
      hidden: Boolean(tc.hidden),
      passed,
      inputDisplay: tc.inputDisplay,
      expectedDisplay: tc.expectedDisplay,
      gotDisplay: normalizeValue(raw.got),
    }
  })

  const allPassed = caseResults.every(c => c.passed)
  return {
    ok: allPassed,
    exitCode: allPassed ? 0 : 1,
    durationMs,
    stdout: userStdout.join('\n').trim(),
    stderr: res.stderr || (allPassed ? '' : 'One or more test cases failed.'),
    caseResults,
    engine: 'Python (Pyodide)',
  }
}

/**
 * Runs C code via Piston public GCC API with timeout guard, falling back to Worker proxy if Piston is unreachable.
 * Never fakes a pass when compilation or network fails.
 */
async function runCWithSuite(
  userCode: string,
  suite: ProblemTestSuite,
  cases: PracticeTestCase[],
  onStatus?: (msg: string) => void,
): Promise<ArenaExecutionResult> {
  const start = performance.now()
  const program = suite.buildCHarness(userCode, cases)
  onStatus?.('Compiling C (GCC via Piston API)…')

  let stdout = ''
  let stderr = ''
  let exitCode = 1
  let engine = 'GCC (Piston)'

  try {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 12000)
    const res = await fetch('https://emkc.org/api/v2/piston/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        language: 'c',
        version: '10.2.0',
        files: [{ name: 'solution.c', content: program }],
      }),
    })
    window.clearTimeout(timer)
    if (!res.ok) throw new Error(`Piston HTTP ${res.status}`)
    const data = (await res.json()) as {
      compile?: { stdout?: string; stderr?: string; code?: number }
      run?: { stdout?: string; stderr?: string; code?: number }
    }
    if (data.compile && typeof data.compile.code === 'number' && data.compile.code !== 0) {
      return {
        ok: false,
        exitCode: data.compile.code || 1,
        durationMs: Math.round(performance.now() - start),
        stdout: data.compile.stdout ?? '',
        stderr: data.compile.stderr || 'GCC compilation failed.',
        caseResults: [],
        engine,
      }
    }
    stdout = data.run?.stdout ?? ''
    stderr = data.run?.stderr ?? ''
    exitCode = typeof data.run?.code === 'number' ? data.run.code : 0
  } catch (pistonErr) {
    console.warn('[PracticeRunner] Piston unreachable, trying Worker C proxy:', pistonErr)
    onStatus?.('Piston unavailable — trying SALTICOR GCC fallback…')
    engine = 'GCC (Cloud Fallback)'
    const fallback = await runCompiledLanguage('c', program, '')
    stdout = fallback.stdout
    stderr = fallback.stderr
    exitCode = fallback.exitCode
  }

  const durationMs = Math.round(performance.now() - start)
  const lines = stdout.split('\n')
  const userStdout: string[] = []
  const parsedMap = new Map<string, { got: string; passed: boolean }>()

  for (const line of lines) {
    if (line.startsWith('__CASE__:')) {
      const rest = line.slice('__CASE__:'.length)
      const firstColon = rest.indexOf(':')
      const lastColon = rest.lastIndexOf(':')
      if (firstColon !== -1 && lastColon > firstColon) {
        const id = rest.slice(0, firstColon)
        const got = rest.slice(firstColon + 1, lastColon)
        const status = rest.slice(lastColon + 1).trim()
        parsedMap.set(id, { got, passed: status === 'PASS' })
      }
    } else if (line.trim() !== '') {
      userStdout.push(line)
    }
  }

  if (exitCode !== 0 || parsedMap.size === 0) {
    return {
      ok: false,
      exitCode: exitCode !== 0 ? exitCode : 1,
      durationMs,
      stdout: userStdout.join('\n'),
      stderr: stderr || 'C execution did not produce test output. Check your function signature or network connectivity.',
      caseResults: [],
      engine,
    }
  }

  const caseResults: TestCaseResult[] = cases.map(tc => {
    const parsed = parsedMap.get(tc.id)
    if (!parsed) {
      return {
        id: tc.id,
        label: tc.label,
        hidden: Boolean(tc.hidden),
        passed: false,
        inputDisplay: tc.inputDisplay,
        expectedDisplay: tc.expectedDisplay,
        gotDisplay: 'No output',
      }
    }
    return {
      id: tc.id,
      label: tc.label,
      hidden: Boolean(tc.hidden),
      passed: parsed.passed,
      inputDisplay: tc.inputDisplay,
      expectedDisplay: tc.expectedDisplay,
      gotDisplay: parsed.got,
    }
  })

  const allPassed = caseResults.every(c => c.passed)
  return {
    ok: allPassed,
    exitCode: allPassed ? 0 : 1,
    durationMs,
    stdout: userStdout.join('\n'),
    stderr: stderr || (allPassed ? '' : 'One or more test cases failed.'),
    caseResults,
    engine,
  }
}

export async function executeProblemCode(params: {
  lang: CodeLang
  code: string
  suite: ProblemTestSuite
  mode: 'run' | 'submit'
  onStatus?: (msg: string) => void
}): Promise<ArenaExecutionResult> {
  const { lang, code, suite, mode, onStatus } = params
  const cases = mode === 'submit' ? suite.cases : suite.cases.filter(c => !c.hidden)

  if (!code.trim()) {
    return {
      ok: false,
      exitCode: 1,
      durationMs: 0,
      stdout: '',
      stderr: 'Editor is empty. Write your solution before running.',
      caseResults: [],
      engine: lang,
    }
  }

  if (lang === 'JavaScript') {
    return runJavaScriptInWorker(code, suite, cases)
  }
  if (lang === 'Python') {
    return runPythonWithSuite(code, suite, cases, onStatus)
  }
  return runCWithSuite(code, suite, cases, onStatus)
}

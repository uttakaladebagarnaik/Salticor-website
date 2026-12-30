import { getApiBase } from './api'

export type RunResult = {
  stdout: string
  stderr: string
  exitCode: number
}

export function runJavaScriptCode(code: string): RunResult {
  const out: string[] = []
  const err: string[] = []
  const format = (args: unknown[]) =>
    args
      .map(a => {
        if (typeof a === 'string') return a
        try {
          return JSON.stringify(a)
        } catch {
          return String(a)
        }
      })
      .join(' ')

  const fakeConsole = {
    log: (...args: unknown[]) => out.push(format(args)),
    info: (...args: unknown[]) => out.push(format(args)),
    warn: (...args: unknown[]) => err.push(format(args)),
    error: (...args: unknown[]) => err.push(format(args)),
  }

  try {
    const fn = new Function('console', `"use strict";\n${code}`)
    fn(fakeConsole)
    return { stdout: out.join('\n'), stderr: err.join('\n'), exitCode: 0 }
  } catch (e) {
    err.push(e instanceof Error ? `${e.name}: ${e.message}` : String(e))
    return { stdout: out.join('\n'), stderr: err.join('\n'), exitCode: 1 }
  }
}

type PyodideInstance = {
  setStdout: (opts: { batched: (line: string) => void }) => void
  setStderr: (opts: { batched: (line: string) => void }) => void
  runPythonAsync: (code: string) => Promise<unknown>
}

let pyodidePromise: Promise<PyodideInstance> | null = null
let pyodideCdnFailed = false

function loadPyodideFromCdn(onStatus?: (msg: string) => void): Promise<PyodideInstance> {
  if (pyodideCdnFailed) return Promise.reject(new Error('Pyodide CDN previously failed in this session.'))
  if (pyodidePromise) return pyodidePromise
  pyodidePromise = new Promise<PyodideInstance>((resolve, reject) => {
    onStatus?.('Loading Python runtime (Pyodide, cached after first run)…')
    const w = window as unknown as {
      loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideInstance>
    }
    const init = () => {
      if (!w.loadPyodide) {
        pyodideCdnFailed = true
        reject(new Error('Pyodide failed to initialize.'))
        return
      }
      w.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' })
        .then(resolve)
        .catch(err => {
          pyodideCdnFailed = true
          reject(err)
        })
    }
    if (w.loadPyodide) {
      init()
      return
    }
    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js'
    script.async = true
    script.onload = init
    script.onerror = ev => {
      pyodidePromise = null
      pyodideCdnFailed = true
      console.warn('[SALTICOR Studio] Pyodide CDN load error:', ev)
      reject(new Error('Pyodide CDN blocked or unreachable.'))
    }
    document.head.appendChild(script)
  })
  return pyodidePromise
}

export async function runPythonCode(code: string, onStatus?: (msg: string) => void): Promise<RunResult> {
  const out: string[] = []
  const err: string[] = []
  if (!pyodideCdnFailed) {
    try {
      const py = await loadPyodideFromCdn(onStatus)
      py.setStdout({ batched: line => out.push(line) })
      py.setStderr({ batched: line => err.push(line) })
      await py.runPythonAsync(code)
      return { stdout: out.join('\n'), stderr: err.join('\n'), exitCode: 0 }
    } catch (e) {
      console.warn('[SALTICOR Studio] Falling back to Worker Python runner:', e)
      onStatus?.('Using cloud Python fallback…')
    }
  }
  // Reliable fallback via Worker compiler proxy
  return runCompiledLanguage('python', code, '')
}

export async function runCompiledLanguage(
  language: 'c' | 'cpp' | 'java' | 'python',
  code: string,
  stdin = '',
): Promise<RunResult> {
  try {
    const apiBase = getApiBase().replace(/\/+$/, '')
    const res = await fetch(`${apiBase}/api/public/run-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, code, stdin }),
    })
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      stdout?: string
      stderr?: string
      exitCode?: number
      error?: string
    }
    if (!res.ok || data.ok === false) {
      return {
        stdout: data.stdout ?? '',
        stderr: data.stderr || data.error || 'Compiler service is temporarily busy. Please retry shortly.',
        exitCode: typeof data.exitCode === 'number' ? data.exitCode : 1,
      }
    }
    return {
      stdout: data.stdout ?? '',
      stderr: data.stderr ?? '',
      exitCode: typeof data.exitCode === 'number' ? data.exitCode : 0,
    }
  } catch {
    return {
      stdout: '',
      stderr: 'Could not reach compiler proxy. Check network connectivity.',
      exitCode: 1,
    }
  }
}

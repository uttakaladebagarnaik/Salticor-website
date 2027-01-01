import type { JsOutputEntry, JsRunStatus } from './jsRunner'

export type PythonRunStatus = JsRunStatus | 'loading'

export type PythonRunCallbacks = {
  onStatus: (status: PythonRunStatus, message?: string) => void
  onEntry: (entry: JsOutputEntry) => void
  onFinish: (status: Exclude<JsRunStatus, 'idle' | 'running'>, durationMs: number, summary: string) => void
}

export const DEFAULT_PY_TIMEOUT_MS = 10000
const PYODIDE_BASE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'

function nowStamp(): string {
  return new Date().toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function makeEntry(level: JsOutputEntry['level'], text: string): JsOutputEntry {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    level,
    text,
    timestamp: nowStamp(),
  }
}

/**
 * Dedicated Web Worker Python runner powered by free, open-source Pyodide (WebAssembly).
 *
 * - Keeps the main UI thread 100% responsive.
 * - Reuses the initialized Pyodide worker across normal runs so repeated executions are instant.
 * - Terminates and discards the worker on Stop or Timeout (infinite loops).
 * - Browser-side learning environment only — not a hardened server-side sandbox.
 */
export class ScratchpadPythonRunner {
  private worker: Worker | null = null
  private blobUrl: string | null = null
  private ready = false
  private running = false
  private timeoutId: number | null = null
  private startTime = 0
  private activeCallbacks: PythonRunCallbacks | null = null

  private createWorker(): Worker {
    const workerSource = `
      "use strict";
      var pyodide = null;
      var initPromise = null;

      function ensurePyodide() {
        if (pyodide) return Promise.resolve(pyodide);
        if (initPromise) return initPromise;
        self.postMessage({ type: "loading", text: "Downloading & initializing Python runtime (Pyodide WASM)…" });
        initPromise = new Promise(function(resolve, reject) {
          try {
            importScripts("${PYODIDE_BASE_URL}pyodide.js");
            if (typeof loadPyodide !== "function") {
              reject(new Error("Pyodide loader did not expose loadPyodide()."));
              return;
            }
            loadPyodide({ indexURL: "${PYODIDE_BASE_URL}" })
              .then(function(instance) {
                pyodide = instance;
                self.postMessage({ type: "ready" });
                resolve(instance);
              })
              .catch(function(err) {
                initPromise = null;
                reject(err);
              });
          } catch (err) {
            initPromise = null;
            reject(err);
          }
        });
        return initPromise;
      }

      self.onmessage = function(ev) {
        var msg = ev.data || {};
        if (msg.type !== "run") return;
        var code = String(msg.code || "");
        ensurePyodide()
          .then(function(py) {
            self.postMessage({ type: "started" });
            py.setStdout({
              batched: function(line) {
                self.postMessage({ type: "output", level: "log", text: String(line) });
              }
            });
            py.setStderr({
              batched: function(line) {
                self.postMessage({ type: "output", level: "error", text: String(line) });
              }
            });
            return py.runPythonAsync(code);
          })
          .then(function() {
            self.postMessage({ type: "done" });
          })
          .catch(function(err) {
            var text = (err && err.message) ? String(err.message) : String(err);
            self.postMessage({ type: "error", text: text });
          });
      };
    `

    const blob = new Blob([workerSource], { type: 'application/javascript' })
    const url = URL.createObjectURL(blob)
    const worker = new Worker(url)
    this.worker = worker
    this.blobUrl = url

    worker.onmessage = ev => {
      const cb = this.activeCallbacks
      const data = ev.data as { type?: string; level?: JsOutputEntry['level']; text?: string }
      if (data.type === 'loading') {
        cb?.onStatus('loading', data.text)
        cb?.onEntry(makeEntry('system', data.text ?? 'Loading Pyodide…'))
      } else if (data.type === 'ready') {
        this.ready = true
        cb?.onEntry(makeEntry('system', 'Pyodide WASM runtime initialized (cached for subsequent runs).'))
      } else if (data.type === 'started') {
        // Start execution timeout ONLY after Pyodide download/init finishes
        this.startTime = performance.now()
        cb?.onStatus('running', 'Executing Python code…')
        this.armTimeout()
      } else if (data.type === 'output') {
        cb?.onEntry(makeEntry(data.level ?? 'log', data.text ?? ''))
      } else if (data.type === 'done') {
        if (!this.running) return
        const ms = Math.max(1, Math.round(performance.now() - this.startTime))
        this.clearTimeoutOnly()
        this.running = false
        this.activeCallbacks = null
        cb?.onFinish('completed', ms, `Execution completed in ${ms} ms.`)
      } else if (data.type === 'error') {
        if (!this.running) return
        const ms = this.startTime > 0 ? Math.max(1, Math.round(performance.now() - this.startTime)) : 0
        this.clearTimeoutOnly()
        const wasReady = this.ready
        this.running = false
        this.activeCallbacks = null
        cb?.onEntry(
          makeEntry(
            'error',
            wasReady
              ? data.text ?? 'PythonRuntimeError'
              : `PyodideInitError: ${data.text ?? 'Failed to download or initialize Pyodide runtime.'}`,
          ),
        )
        cb?.onFinish('error', ms, wasReady ? `Execution failed in ${ms} ms.` : 'Python runtime initialization failed.')
        if (!wasReady) {
          this.disposeWorker()
        }
      }
    }

    worker.onerror = ev => {
      const cb = this.activeCallbacks
      const ms = this.startTime > 0 ? Math.max(1, Math.round(performance.now() - this.startTime)) : 0
      this.running = false
      this.activeCallbacks = null
      this.disposeWorker()
      cb?.onEntry(makeEntry('error', `WorkerError: ${ev.message || 'Python Web Worker crashed or CDN was blocked.'}`))
      cb?.onFinish('error', ms, 'Python worker error.')
    }

    return worker
  }

  private timeoutMs = DEFAULT_PY_TIMEOUT_MS

  private armTimeout(): void {
    this.clearTimeoutOnly()
    this.timeoutId = window.setTimeout(() => {
      if (!this.running) return
      const cb = this.activeCallbacks
      const ms = Math.max(this.timeoutMs, Math.round(performance.now() - this.startTime))
      this.running = false
      this.activeCallbacks = null
      this.disposeWorker()
      cb?.onEntry(
        makeEntry(
          'error',
          `TimeoutError: Python execution exceeded ${(this.timeoutMs / 1000).toFixed(1)}s limit and worker was terminated (possible infinite loop).`,
        ),
      )
      cb?.onFinish('timeout', ms, `Timed out after ${(this.timeoutMs / 1000).toFixed(1)}s.`)
    }, this.timeoutMs)
  }

  private clearTimeoutOnly(): void {
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId)
      this.timeoutId = null
    }
  }

  run(code: string, callbacks: PythonRunCallbacks, timeoutMs = DEFAULT_PY_TIMEOUT_MS): void {
    if (this.running) {
      this.stop()
    }
    this.timeoutMs = timeoutMs
    this.running = true
    this.activeCallbacks = callbacks
    this.startTime = performance.now()

    const worker = this.worker ?? this.createWorker()
    if (this.ready) {
      callbacks.onStatus('running', 'Running Python code…')
    } else {
      callbacks.onStatus('loading', 'Initializing Python runtime (Pyodide WASM)…')
    }
    worker.postMessage({ type: 'run', code })
  }

  /**
   * Stops active execution immediately by terminating the worker.
   * Note: terminates infinite loops cleanly; next run will re-initialize Pyodide.
   */
  stop(onStopped?: (durationMs: number) => void): void {
    if (!this.running && !this.timeoutId) return
    const ms = this.startTime > 0 ? Math.max(1, Math.round(performance.now() - this.startTime)) : 0
    this.running = false
    this.activeCallbacks = null
    this.disposeWorker()
    onStopped?.(ms)
  }

  dispose(): void {
    this.running = false
    this.activeCallbacks = null
    this.disposeWorker()
  }

  private disposeWorker(): void {
    this.clearTimeoutOnly()
    this.ready = false
    if (this.worker) {
      try {
        this.worker.terminate()
      } catch {
        // ignore
      }
      this.worker = null
    }
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl)
      this.blobUrl = null
    }
  }
}

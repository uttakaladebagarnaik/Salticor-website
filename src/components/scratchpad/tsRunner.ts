import type { JsOutputEntry, JsRunStatus } from './jsRunner'

export type TsRunStatus = JsRunStatus | 'loading'

export type TsRunCallbacks = {
  onStatus: (status: TsRunStatus, message?: string) => void
  onEntry: (entry: JsOutputEntry) => void
  onFinish: (status: Exclude<JsRunStatus, 'idle' | 'running'>, durationMs: number, summary: string) => void
}

export const DEFAULT_TS_TIMEOUT_MS = 8000
const TS_CDN_URL = 'https://cdn.jsdelivr.net/npm/typescript@5.8.3/lib/typescript.js'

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
 * Isolated Web Worker TypeScript runner.
 * Lazily loads the official open-source TypeScript compiler from jsDelivr inside the Worker,
 * reports syntax/transpile diagnostics, transpiles to ES2022 JS, and executes in the same Worker.
 * Browser-side learning environment only — not a hardened server-side sandbox.
 */
export class ScratchpadTsRunner {
  private worker: Worker | null = null
  private blobUrl: string | null = null
  private ready = false
  private running = false
  private timeoutId: number | null = null
  private startTime = 0
  private activeCallbacks: TsRunCallbacks | null = null
  private timeoutMs = DEFAULT_TS_TIMEOUT_MS

  private createWorker(): Worker {
    const workerSource = `
      "use strict";
      var tsLoaded = false;

      function formatArg(val) {
        if (typeof val === "string") return val;
        if (val instanceof Error) return (val.name || "Error") + ": " + (val.message || "");
        if (typeof val === "undefined") return "undefined";
        if (typeof val === "function") return "[Function: " + (val.name || "anonymous") + "]";
        try {
          return JSON.stringify(val, null, 2);
        } catch (e) {
          return String(val);
        }
      }

      function emit(level, args) {
        var text = Array.prototype.map.call(args, formatArg).join(" ");
        self.postMessage({ type: "output", level: level, text: text });
      }

      var console = {
        log: function() { emit("log", arguments); },
        info: function() { emit("log", arguments); },
        warn: function() { emit("warn", arguments); },
        error: function() { emit("error", arguments); }
      };

      function ensureTs() {
        if (tsLoaded && typeof ts !== "undefined") return Promise.resolve();
        self.postMessage({ type: "loading", text: "Loading TypeScript compiler (open-source CDN)…" });
        return new Promise(function(resolve, reject) {
          try {
            importScripts("${TS_CDN_URL}");
            if (typeof ts === "undefined" || typeof ts.transpileModule !== "function") {
              reject(new Error("TypeScript compiler failed to expose transpileModule()."));
              return;
            }
            tsLoaded = true;
            self.postMessage({ type: "ready" });
            resolve();
          } catch (err) {
            reject(err);
          }
        });
      }

      self.onmessage = function(ev) {
        var msg = ev.data || {};
        if (msg.type !== "run") return;
        var source = String(msg.code || "");
        ensureTs()
          .then(function() {
            self.postMessage({ type: "started" });
            var res = ts.transpileModule(source, {
              reportDiagnostics: true,
              compilerOptions: {
                target: ts.ScriptTarget.ES2022,
                module: ts.ModuleKind.None,
                strict: false,
                esModuleInterop: true
              }
            });
            var diags = res.diagnostics || [];
            if (diags.length > 0) {
              var hasErr = false;
              diags.forEach(function(d) {
                if (d.category === ts.DiagnosticCategory.Error) hasErr = true;
                var msgText = ts.flattenDiagnosticMessageText(d.messageText, "\\n");
                var lineInfo = "";
                if (d.file && typeof d.start === "number") {
                  var lc = d.file.getLineAndCharacterOfPosition(d.start);
                  lineInfo = " (line " + (lc.line + 1) + ", col " + (lc.character + 1) + ")";
                }
                self.postMessage({
                  type: "output",
                  level: d.category === ts.DiagnosticCategory.Error ? "error" : "warn",
                  text: "TS" + d.code + ": " + msgText + lineInfo
                });
              });
              if (hasErr) {
                self.postMessage({ type: "error", text: "TypeScript transpilation failed due to syntax errors." });
                return;
              }
            }
            var jsCode = res.outputText || "";
            try {
              var fn = new Function("console", "\\"use strict\\";\\n" + jsCode);
              fn(console);
              self.postMessage({ type: "done" });
            } catch (runErr) {
              var name = (runErr && runErr.name) ? runErr.name : "RuntimeError";
              var m = (runErr && runErr.message) ? runErr.message : String(runErr);
              self.postMessage({ type: "error", text: name + ": " + m });
            }
          })
          .catch(function(err) {
            self.postMessage({ type: "error", text: "TypeScriptCompilerError: " + (err && err.message ? err.message : String(err)) });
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
        cb?.onEntry(makeEntry('system', data.text ?? 'Loading TypeScript compiler…'))
      } else if (data.type === 'ready') {
        this.ready = true
        cb?.onEntry(makeEntry('system', 'TypeScript compiler loaded (cached for subsequent runs).'))
      } else if (data.type === 'started') {
        this.startTime = performance.now()
        cb?.onStatus('running', 'Transpiling & executing TypeScript…')
        this.armTimeout()
      } else if (data.type === 'output') {
        cb?.onEntry(makeEntry(data.level ?? 'log', data.text ?? ''))
      } else if (data.type === 'done') {
        if (!this.running) return
        const ms = Math.max(1, Math.round(performance.now() - this.startTime))
        this.clearTimeoutOnly()
        this.running = false
        this.activeCallbacks = null
        cb?.onFinish('completed', ms, `TypeScript executed in ${ms} ms.`)
      } else if (data.type === 'error') {
        if (!this.running) return
        const ms = this.startTime > 0 ? Math.max(1, Math.round(performance.now() - this.startTime)) : 0
        this.clearTimeoutOnly()
        this.running = false
        this.activeCallbacks = null
        cb?.onEntry(makeEntry('error', data.text ?? 'TypeScript execution error.'))
        cb?.onFinish('error', ms, `Execution failed in ${ms} ms.`)
        if (!this.ready) this.disposeWorker()
      }
    }

    worker.onerror = ev => {
      const cb = this.activeCallbacks
      const ms = this.startTime > 0 ? Math.max(1, Math.round(performance.now() - this.startTime)) : 0
      this.running = false
      this.activeCallbacks = null
      this.disposeWorker()
      cb?.onEntry(makeEntry('error', `WorkerError: ${ev.message || 'TypeScript worker failed.'}`))
      cb?.onFinish('error', ms, 'TypeScript worker error.')
    }

    return worker
  }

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
          `TimeoutError: TypeScript execution exceeded ${(this.timeoutMs / 1000).toFixed(1)}s and worker was terminated.`,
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

  run(code: string, callbacks: TsRunCallbacks, timeoutMs = DEFAULT_TS_TIMEOUT_MS): void {
    if (this.running) this.stop()
    this.timeoutMs = timeoutMs
    this.running = true
    this.activeCallbacks = callbacks
    this.startTime = performance.now()
    const worker = this.worker ?? this.createWorker()
    callbacks.onStatus(this.ready ? 'running' : 'loading', this.ready ? 'Transpiling TypeScript…' : 'Loading TypeScript compiler…')
    worker.postMessage({ type: 'run', code })
  }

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

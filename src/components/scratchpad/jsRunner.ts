export type JsLogLevel = 'log' | 'warn' | 'error' | 'system'

export type JsOutputEntry = {
  id: string
  level: JsLogLevel
  text: string
  timestamp: string
}

export type JsRunStatus = 'idle' | 'running' | 'completed' | 'error' | 'timeout' | 'stopped'

export type JsRunCallbacks = {
  onEntry: (entry: JsOutputEntry) => void
  onFinish: (status: Exclude<JsRunStatus, 'idle' | 'running'>, durationMs: number, summary: string) => void
}

export const DEFAULT_JS_TIMEOUT_MS = 5000

function nowStamp(): string {
  return new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function makeEntry(level: JsLogLevel, text: string): JsOutputEntry {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    level,
    text,
    timestamp: nowStamp(),
  }
}

/**
 * Isolated browser-side JavaScript learning runner using a dedicated Blob Web Worker.
 * Note: Browser-side runner only (not a hardened server-side sandbox).
 * Does not expose main-thread app state, Supabase credentials, or secrets.
 */
export class ScratchpadJsRunner {
  private worker: Worker | null = null
  private blobUrl: string | null = null
  private timeoutId: number | null = null
  private startTime = 0
  private settled = false

  run(code: string, callbacks: JsRunCallbacks, timeoutMs = DEFAULT_JS_TIMEOUT_MS): void {
    this.stop()
    this.settled = false
    this.startTime = performance.now()

    const workerSource = `
      "use strict";
      function formatArg(val) {
        if (typeof val === "string") return val;
        if (val instanceof Error) return (val.name || "Error") + ": " + (val.message || "");
        if (typeof val === "undefined") return "undefined";
        if (typeof val === "function") return "[Function: " + (val.name || "anonymous") + "]";
        try {
          var seen = new WeakSet();
          return JSON.stringify(val, function(k, v) {
            if (typeof v === "object" && v !== null) {
              if (seen.has(v)) return "[Circular]";
              seen.add(v);
            }
            return v;
          }, 2);
        } catch (e) {
          return String(val);
        }
      }

      function emit(level, args) {
        var text = Array.prototype.map.call(args, formatArg).join(" ");
        self.postMessage({ type: "output", level: level, text: text });
      }

      function extractLine(err) {
        var stack = (err && err.stack) ? String(err.stack) : "";
        var match = stack.match(/<anonymous>:(\\d+):(\\d+)/) || stack.match(/blob:[^:]+:(\\d+):(\\d+)/);
        if (match) {
          var rawLine = parseInt(match[1], 10);
          var userLine = Math.max(1, rawLine - 3);
          return " (line " + userLine + ", col " + match[2] + ")";
        }
        return "";
      }

      var console = {
        log: function() { emit("log", arguments); },
        info: function() { emit("log", arguments); },
        warn: function() { emit("warn", arguments); },
        error: function() { emit("error", arguments); }
      };

      self.onmessage = function(ev) {
        var userCode = String(ev.data && ev.data.code ? ev.data.code : "");
        try {
          var runner = new Function("console", "\\"use strict\\";\\n" + userCode);
          runner(console);
          self.postMessage({ type: "done" });
        } catch (err) {
          var name = (err && err.name) ? err.name : "RuntimeError";
          var msg = (err && err.message) ? err.message : String(err);
          var loc = extractLine(err);
          self.postMessage({ type: "error", text: name + ": " + msg + loc });
        }
      };
    `

    const blob = new Blob([workerSource], { type: 'application/javascript' })
    const url = URL.createObjectURL(blob)
    const worker = new Worker(url)
    this.worker = worker
    this.blobUrl = url

    worker.onmessage = ev => {
      if (this.settled) return
      const data = ev.data as { type?: string; level?: JsLogLevel; text?: string }
      if (data.type === 'output') {
        callbacks.onEntry(makeEntry(data.level ?? 'log', data.text ?? ''))
      } else if (data.type === 'done') {
        const ms = Math.max(1, Math.round(performance.now() - this.startTime))
        this.cleanup()
        callbacks.onFinish('completed', ms, `Execution completed in ${ms} ms.`)
      } else if (data.type === 'error') {
        const ms = Math.max(1, Math.round(performance.now() - this.startTime))
        callbacks.onEntry(makeEntry('error', data.text ?? 'RuntimeError'))
        this.cleanup()
        callbacks.onFinish('error', ms, `Execution failed in ${ms} ms.`)
      }
    }

    worker.onerror = ev => {
      if (this.settled) return
      const ms = Math.max(1, Math.round(performance.now() - this.startTime))
      const loc = ev.lineno ? ` (line ${Math.max(1, ev.lineno)})` : ''
      callbacks.onEntry(makeEntry('error', `${ev.message || 'Worker runtime error'}${loc}`))
      this.cleanup()
      callbacks.onFinish('error', ms, `Execution failed in ${ms} ms.`)
    }

    this.timeoutId = window.setTimeout(() => {
      if (this.settled) return
      const ms = Math.max(timeoutMs, Math.round(performance.now() - this.startTime))
      callbacks.onEntry(
        makeEntry(
          'error',
          `TimeoutError: Execution exceeded ${(timeoutMs / 1000).toFixed(1)}s limit and worker was terminated (possible infinite loop).`,
        ),
      )
      this.cleanup()
      callbacks.onFinish('timeout', ms, `Timed out after ${(timeoutMs / 1000).toFixed(1)}s.`)
    }, timeoutMs)

    worker.postMessage({ code })
  }

  stop(onStopped?: (durationMs: number) => void): void {
    if (!this.worker && !this.timeoutId) return
    const ms = this.startTime > 0 ? Math.max(1, Math.round(performance.now() - this.startTime)) : 0
    this.cleanup()
    onStopped?.(ms)
  }

  private cleanup(): void {
    this.settled = true
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId)
      this.timeoutId = null
    }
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

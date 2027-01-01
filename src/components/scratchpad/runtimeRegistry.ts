export type RuntimeCapability =
  | 'worker_exec'
  | 'sql_wasm'
  | 'live_preview'
  | 'validator'
  | 'infra_required'

export type RuntimeSpec = {
  capability: RuntimeCapability
  runtimeLabel: string
  canRun: boolean
  canPreview: boolean
  note: string
}

/**
 * Honest runtime capability registry.
 * Never claims an unsupported language executes natively in the browser.
 */
export const RUNTIME_REGISTRY: Record<string, RuntimeSpec> = {
  javascript: {
    capability: 'worker_exec',
    runtimeLabel: 'JS Web Worker',
    canRun: true,
    canPreview: false,
    note: 'Runs locally inside a dedicated Web Worker (5s timeout, Stop supported). Browser-side learning runner.',
  },
  typescript: {
    capability: 'worker_exec',
    runtimeLabel: 'TypeScript Compiler + Worker',
    canRun: true,
    canPreview: false,
    note: 'Transpiles with open-source TypeScript CDN compiler and executes inside an isolated Web Worker (8s timeout).',
  },
  python: {
    capability: 'worker_exec',
    runtimeLabel: 'Pyodide (WASM Worker)',
    canRun: true,
    canPreview: false,
    note: 'Runs Python 3 via open-source Pyodide WebAssembly inside a dedicated Web Worker (cached after first load).',
  },
  sql: {
    capability: 'sql_wasm',
    runtimeLabel: 'SQLite (sql.js WASM)',
    canRun: true,
    canPreview: false,
    note: 'Real browser-side SQLite engine (joins, CTEs, window functions). PostgreSQL/MySQL-specific syntax may differ.',
  },
  html: {
    capability: 'live_preview',
    runtimeLabel: 'Sandboxed Iframe Preview',
    canRun: false,
    canPreview: true,
    note: 'Live sandboxed HTML/CSS preview with restrictive CSP and desktop/mobile viewport toggle.',
  },
  css: {
    capability: 'live_preview',
    runtimeLabel: 'Sandboxed CSS Preview',
    canRun: false,
    canPreview: true,
    note: 'Automatically bundled into the workspace HTML preview inside a sandboxed iframe.',
  },
  scss: {
    capability: 'live_preview',
    runtimeLabel: 'Editor + CSS Preview',
    canRun: false,
    canPreview: true,
    note: 'Syntax highlighting & editing ready. Basic CSS preview available; full Sass compiler requires server/WASM bundle.',
  },
  markdown: {
    capability: 'live_preview',
    runtimeLabel: 'Markdown Live Preview',
    canRun: false,
    canPreview: true,
    note: 'Live formatted Markdown preview directly inside the Preview tab.',
  },
  json: {
    capability: 'validator',
    runtimeLabel: 'JSON Validator & Formatter',
    canRun: true,
    canPreview: false,
    note: 'Validates JSON syntax and reports exact parse errors in Output.',
  },
  csv: {
    capability: 'live_preview',
    runtimeLabel: 'CSV Table Viewer',
    canRun: false,
    canPreview: true,
    note: 'Parses and renders CSV rows as an interactive table inside the Preview tab.',
  },
  c: {
    capability: 'infra_required',
    runtimeLabel: 'GCC Runner Required',
    canRun: false,
    canPreview: false,
    note: 'Real C compilation requires a secured server-side container/sandbox (or heavy LLVM WASM image). Run is intentionally disabled until configured.',
  },
  cpp: {
    capability: 'infra_required',
    runtimeLabel: 'G++ Runner Required',
    canRun: false,
    canPreview: false,
    note: 'Real C++ compilation requires a secured isolated container runner. Run is disabled until configured.',
  },
  java: {
    capability: 'infra_required',
    runtimeLabel: 'JVM Sandbox Required',
    canRun: false,
    canPreview: false,
    note: 'Real Java execution requires a server-side JVM sandbox (too heavy for ₹0 mobile browsers). Run is disabled until configured.',
  },
  csharp: {
    capability: 'infra_required',
    runtimeLabel: '.NET Runtime Required',
    canRun: false,
    canPreview: false,
    note: 'Requires server-side .NET SDK runner. Editor syntax highlighting & drafts are active.',
  },
  go: {
    capability: 'infra_required',
    runtimeLabel: 'Go Toolchain Required',
    canRun: false,
    canPreview: false,
    note: 'Requires server-side Go toolchain sandbox. Editor syntax highlighting & drafts are active.',
  },
  rust: {
    capability: 'infra_required',
    runtimeLabel: 'Rust/Cargo Required',
    canRun: false,
    canPreview: false,
    note: 'Requires server-side rustc sandbox. Editor syntax highlighting & drafts are active.',
  },
  php: {
    capability: 'infra_required',
    runtimeLabel: 'PHP Runtime Required',
    canRun: false,
    canPreview: false,
    note: 'Requires server-side PHP sandbox. Editor syntax highlighting & drafts are active.',
  },
  ruby: {
    capability: 'infra_required',
    runtimeLabel: 'Ruby Runtime Required',
    canRun: false,
    canPreview: false,
    note: 'Requires server-side Ruby sandbox. Editor syntax highlighting & drafts are active.',
  },
  kotlin: {
    capability: 'infra_required',
    runtimeLabel: 'Kotlin/JVM Required',
    canRun: false,
    canPreview: false,
    note: 'Requires server-side Kotlin compiler/JVM sandbox. Editor syntax highlighting & drafts are active.',
  },
  swift: {
    capability: 'infra_required',
    runtimeLabel: 'Swift Toolchain Required',
    canRun: false,
    canPreview: false,
    note: 'Requires server-side Swift toolchain. Editor syntax highlighting & drafts are active.',
  },
  r: {
    capability: 'infra_required',
    runtimeLabel: 'R / WebR Required',
    canRun: false,
    canPreview: false,
    note: 'Full R execution requires WebR WASM (~100MB) or server sandbox. Editor syntax highlighting & drafts are active.',
  },
  shell: {
    capability: 'infra_required',
    runtimeLabel: 'No Unrestricted Shell',
    canRun: false,
    canPreview: false,
    note: 'Unrestricted shell execution is intentionally blocked for security. Use SALTICOR Cyber Terminal (/terminal) for safe labs.',
  },
  powershell: {
    capability: 'infra_required',
    runtimeLabel: 'PowerShell Sandbox Required',
    canRun: false,
    canPreview: false,
    note: 'Server-side shell execution is blocked for security. Editor syntax highlighting & drafts are active.',
  },
}

export function getRuntimeSpec(langId: string): RuntimeSpec {
  return (
    RUNTIME_REGISTRY[langId] ?? {
      capability: 'infra_required',
      runtimeLabel: 'Editor & Syntax Only',
      canRun: false,
      canPreview: false,
      note: 'Editing, syntax highlighting, and local auto-save are enabled.',
    }
  )
}

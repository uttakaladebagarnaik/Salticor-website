export type ScratchpadLangId =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'c'
  | 'cpp'
  | 'java'
  | 'csharp'
  | 'php'
  | 'go'
  | 'rust'
  | 'ruby'
  | 'kotlin'
  | 'swift'
  | 'r'
  | 'sql'
  | 'html'
  | 'css'
  | 'scss'
  | 'json'
  | 'xml'
  | 'csv'
  | 'shell'
  | 'powershell'
  | 'dockerfile'
  | 'yaml'
  | 'markdown'
  | 'plaintext'

export type ScratchpadLangMeta = {
  id: ScratchpadLangId
  label: string
  ext: string
  monacoId: string
  tabSize: number
  category: 'Core' | 'Web' | 'Data & DB' | 'Systems' | 'Cloud & Sec'
  template: string
}

export const SCRATCHPAD_LANGUAGES: ScratchpadLangMeta[] = [
  // Core (Executable in browser)
  { id: 'javascript', label: 'JavaScript', ext: '.js', monacoId: 'javascript', tabSize: 2, category: 'Core', template: '// SALTICOR Scratchpad — JavaScript\n\nfunction greet(name) {\n  return `Welcome to SALTICOR, ${name}!`;\n}\n\nconsole.log(greet("Developer"));\n' },
  { id: 'typescript', label: 'TypeScript', ext: '.ts', monacoId: 'typescript', tabSize: 2, category: 'Core', template: '// SALTICOR Scratchpad — TypeScript\n\ninterface Member {\n  name: string;\n  role: string;\n}\n\nfunction introduce(m: Member): string {\n  return `${m.name} — ${m.role}`;\n}\n\nconsole.log(introduce({ name: "Developer", role: "SALTICOR Builder" }));\n' },
  { id: 'python', label: 'Python', ext: '.py', monacoId: 'python', tabSize: 4, category: 'Core', template: '# SALTICOR Scratchpad — Python\n\ndef greet(name: str) -> str:\n    return f"Welcome to SALTICOR, {name}!"\n\nif __name__ == "__main__":\n    print(greet("Developer"))\n' },
  { id: 'sql', label: 'SQL (SQLite)', ext: '.sql', monacoId: 'sql', tabSize: 2, category: 'Data & DB', template: '-- SQLite (sql.js WASM) Sandbox\n-- Pre-seeded tables: departments, learners\nSELECT l.name, d.name AS department, l.score\nFROM learners l\nJOIN departments d ON l.department_id = d.id\nORDER BY l.score DESC;\n' },

  // Web & Preview
  { id: 'html', label: 'HTML', ext: '.html', monacoId: 'html', tabSize: 2, category: 'Web', template: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>SALTICOR Live Preview</title>\n</head>\n<body>\n  <main class="card">\n    <h1>Hello, SALTICOR</h1>\n    <p>Edit HTML or style.css and view live sandboxed preview.</p>\n    <button id="btn">Click Me</button>\n  </main>\n  <script>\n    document.getElementById("btn").onclick = () => {\n      alert("Sandboxed preview works!");\n    };\n  </script>\n</body>\n</html>\n' },
  { id: 'css', label: 'CSS', ext: '.css', monacoId: 'css', tabSize: 2, category: 'Web', template: '/* SALTICOR Preview Styles */\nbody {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  background: #05080f;\n  color: #f1f5f9;\n  font-family: system-ui, sans-serif;\n}\n.card {\n  padding: 28px 32px;\n  border-radius: 14px;\n  background: #0b101d;\n  border: 1px solid #223047;\n  text-align: center;\n}\nh1 { color: #00d5ff; margin-top: 0; }\nbutton {\n  margin-top: 12px;\n  padding: 9px 18px;\n  border-radius: 8px;\n  border: none;\n  background: #e63946;\n  color: #fff;\n  font-weight: 700;\n  cursor: pointer;\n}\n' },
  { id: 'scss', label: 'SCSS', ext: '.scss', monacoId: 'scss', tabSize: 2, category: 'Web', template: '$accent: #00d5ff;\n$bg: #05080f;\n\n.panel {\n  background: $bg;\n  border: 1px solid rgba($accent, 0.4);\n}\n' },
  { id: 'markdown', label: 'Markdown', ext: '.md', monacoId: 'markdown', tabSize: 2, category: 'Web', template: '# SALTICOR Workspace Notes\n\nWrite architecture specs, interview notes, or project READMEs here.\n\n- **JavaScript** — Web Worker\n- **TypeScript** — In-browser compiler + Worker\n- **Python** — Pyodide WASM\n- **SQL** — SQLite WASM (`sql.js`)\n' },
  { id: 'json', label: 'JSON', ext: '.json', monacoId: 'json', tabSize: 2, category: 'Web', template: '{\n  "workspace": "SALTICOR Scratchpad",\n  "theme": "salticor-obsidian",\n  "autosave": true\n}\n' },
  { id: 'xml', label: 'XML', ext: '.xml', monacoId: 'xml', tabSize: 2, category: 'Web', template: '<?xml version="1.0" encoding="UTF-8"?>\n<workspace name="SALTICOR">\n  <runtime id="js" enabled="true" />\n</workspace>\n' },
  { id: 'csv', label: 'CSV', ext: '.csv', monacoId: 'plaintext', tabSize: 2, category: 'Data & DB', template: 'id,name,department,score\n1,Asha,Cybersecurity,92\n2,Rohan,Software Dev,85\n3,Meera,Data Analytics,88\n4,Vikram,Cybersecurity,79\n5,Ananya,Software Dev,95\n' },

  // Systems & Other Languages (Syntax Highlighting + Drafts; server sandbox required for exec)
  { id: 'c', label: 'C', ext: '.c', monacoId: 'c', tabSize: 4, category: 'Systems', template: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, SALTICOR from C!\\n");\n    return 0;\n}\n' },
  { id: 'cpp', label: 'C++', ext: '.cpp', monacoId: 'cpp', tabSize: 4, category: 'Systems', template: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, SALTICOR from C++!" << std::endl;\n    return 0;\n}\n' },
  { id: 'java', label: 'Java', ext: '.java', monacoId: 'java', tabSize: 4, category: 'Systems', template: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, SALTICOR from Java!");\n    }\n}\n' },
  { id: 'csharp', label: 'C#', ext: '.cs', monacoId: 'csharp', tabSize: 4, category: 'Systems', template: 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello, SALTICOR from C#!");\n    }\n}\n' },
  { id: 'go', label: 'Go', ext: '.go', monacoId: 'go', tabSize: 4, category: 'Systems', template: 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, SALTICOR from Go!")\n}\n' },
  { id: 'rust', label: 'Rust', ext: '.rs', monacoId: 'rust', tabSize: 4, category: 'Systems', template: 'fn main() {\n    println!("Hello, SALTICOR from Rust!");\n}\n' },
  { id: 'php', label: 'PHP', ext: '.php', monacoId: 'php', tabSize: 4, category: 'Systems', template: '<?php\necho "Hello, SALTICOR from PHP!\\n";\n' },
  { id: 'ruby', label: 'Ruby', ext: '.rb', monacoId: 'ruby', tabSize: 2, category: 'Systems', template: 'puts "Hello, SALTICOR from Ruby!"\n' },
  { id: 'kotlin', label: 'Kotlin', ext: '.kt', monacoId: 'kotlin', tabSize: 4, category: 'Systems', template: 'fun main() {\n    println("Hello, SALTICOR from Kotlin!")\n}\n' },
  { id: 'swift', label: 'Swift', ext: '.swift', monacoId: 'swift', tabSize: 4, category: 'Systems', template: 'import Foundation\nprint("Hello, SALTICOR from Swift!")\n' },
  { id: 'r', label: 'R', ext: '.r', monacoId: 'r', tabSize: 2, category: 'Data & DB', template: 'scores <- c(92, 85, 88, 79, 95)\nprint(mean(scores))\n' },

  // Cloud & Security
  { id: 'shell', label: 'Bash / Shell', ext: '.sh', monacoId: 'shell', tabSize: 2, category: 'Cloud & Sec', template: '#!/usr/bin/env bash\ngrep -c "Failed password" /var/log/auth.log\n' },
  { id: 'powershell', label: 'PowerShell', ext: '.ps1', monacoId: 'powershell', tabSize: 2, category: 'Cloud & Sec', template: 'Get-Process | Sort-Object CPU -Descending | Select-Object -First 5\n' },
  { id: 'dockerfile', label: 'Dockerfile', ext: '.dockerfile', monacoId: 'dockerfile', tabSize: 2, category: 'Cloud & Sec', template: 'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nUSER node\nCMD ["node", "server.js"]\n' },
  { id: 'yaml', label: 'YAML / K8s / CI', ext: '.yml', monacoId: 'yaml', tabSize: 2, category: 'Cloud & Sec', template: 'name: CI\non: [push]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci && npm run build\n' },
  { id: 'plaintext', label: 'Plain Text / Regex', ext: '.txt', monacoId: 'plaintext', tabSize: 2, category: 'Cloud & Sec', template: 'Notes, regex patterns, Excel formulas, or DAX drafts.\n' },
]

export const LANG_BY_ID: Record<ScratchpadLangId, ScratchpadLangMeta> = Object.fromEntries(
  SCRATCHPAD_LANGUAGES.map(l => [l.id, l]),
) as Record<ScratchpadLangId, ScratchpadLangMeta>

export function detectLangFromFilename(name: string): ScratchpadLangId {
  const lower = name.toLowerCase()
  if (lower === 'dockerfile' || lower.endsWith('.dockerfile')) return 'dockerfile'
  if (lower.endsWith('.py')) return 'python'
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript'
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'javascript'
  if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.cxx') || lower.endsWith('.hpp')) return 'cpp'
  if (lower.endsWith('.c') || lower.endsWith('.h')) return 'c'
  if (lower.endsWith('.java')) return 'java'
  if (lower.endsWith('.cs')) return 'csharp'
  if (lower.endsWith('.go')) return 'go'
  if (lower.endsWith('.rs')) return 'rust'
  if (lower.endsWith('.php')) return 'php'
  if (lower.endsWith('.rb')) return 'ruby'
  if (lower.endsWith('.kt')) return 'kotlin'
  if (lower.endsWith('.swift')) return 'swift'
  if (lower.endsWith('.r')) return 'r'
  if (lower.endsWith('.sql')) return 'sql'
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html'
  if (lower.endsWith('.scss')) return 'scss'
  if (lower.endsWith('.css')) return 'css'
  if (lower.endsWith('.json')) return 'json'
  if (lower.endsWith('.xml')) return 'xml'
  if (lower.endsWith('.csv')) return 'csv'
  if (lower.endsWith('.ps1')) return 'powershell'
  if (lower.endsWith('.sh') || lower.endsWith('.bash')) return 'shell'
  if (lower.endsWith('.yml') || lower.endsWith('.yaml')) return 'yaml'
  if (lower.endsWith('.md')) return 'markdown'
  if (lower.endsWith('.txt')) return 'plaintext'
  return 'python'
}

export type ScratchpadFile = {
  id: string
  name: string
  language: ScratchpadLangId
  content: string
  initialContent: string
  updatedAt: number
}

export type ScratchpadWorkspaceData = {
  id: string
  name: string
  files: ScratchpadFile[]
  openTabIds: string[]
  activeFileId: string | null
  createdAt: number
  updatedAt: number
}

export type ScratchpadState = {
  version: 1
  workspaces: ScratchpadWorkspaceData[]
  activeWorkspaceId: string
  lastSavedAt: number
}

export const SCRATCHPAD_STORAGE_KEY = 'salticor_scratchpad_v2_workspaces'

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function createDefaultFile(name: string, language?: ScratchpadLangId, content?: string): ScratchpadFile {
  const lang = language ?? detectLangFromFilename(name)
  const text = content ?? LANG_BY_ID[lang].template
  const now = Date.now()
  return {
    id: makeId('file'),
    name,
    language: lang,
    content: text,
    initialContent: text,
    updatedAt: now,
  }
}

export function createDefaultWorkspace(name = 'Main Workspace'): ScratchpadWorkspaceData {
  const now = Date.now()
  const mainPy = createDefaultFile('main.py', 'python')
  const appJs = createDefaultFile('app.js', 'javascript')
  const notesMd = createDefaultFile('README.md', 'markdown')
  return {
    id: makeId('ws'),
    name,
    files: [mainPy, appJs, notesMd],
    openTabIds: [mainPy.id, appJs.id],
    activeFileId: mainPy.id,
    createdAt: now,
    updatedAt: now,
  }
}

export function createInitialState(): ScratchpadState {
  const ws = createDefaultWorkspace('Main Workspace')
  return {
    version: 1,
    workspaces: [ws],
    activeWorkspaceId: ws.id,
    lastSavedAt: Date.now(),
  }
}

export function loadScratchpadState(): { state: ScratchpadState; recovered: boolean } {
  try {
    const raw = localStorage.getItem(SCRATCHPAD_STORAGE_KEY)
    if (!raw) return { state: createInitialState(), recovered: false }
    const parsed = JSON.parse(raw) as Partial<ScratchpadState>
    if (!parsed || !Array.isArray(parsed.workspaces) || parsed.workspaces.length === 0) {
      return { state: createInitialState(), recovered: false }
    }
    const validWorkspaces = parsed.workspaces.filter(
      ws => ws && typeof ws.id === 'string' && typeof ws.name === 'string' && Array.isArray(ws.files),
    ) as ScratchpadWorkspaceData[]
    if (validWorkspaces.length === 0) {
      return { state: createInitialState(), recovered: false }
    }
    const activeWorkspaceId = validWorkspaces.some(w => w.id === parsed.activeWorkspaceId)
      ? String(parsed.activeWorkspaceId)
      : validWorkspaces[0].id
    return {
      state: {
        version: 1,
        workspaces: validWorkspaces,
        activeWorkspaceId,
        lastSavedAt: typeof parsed.lastSavedAt === 'number' ? parsed.lastSavedAt : Date.now(),
      },
      recovered: true,
    }
  } catch {
    return { state: createInitialState(), recovered: false }
  }
}

export function saveScratchpadState(state: ScratchpadState): void {
  try {
    localStorage.setItem(SCRATCHPAD_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage quota errors
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Adds or updates a challenge starter file inside the active Scratchpad workspace
 * and sets it as the active open tab so "Open in Scratchpad" bridges seamlessly.
 */
export function openChallengeInScratchpad(filename: string, content: string): void {
  const { state } = loadScratchpadState()
  const activeWs =
    state.workspaces.find(w => w.id === state.activeWorkspaceId) ?? state.workspaces[0]
  if (!activeWs) return

  const existing = activeWs.files.find(f => f.name === filename)
  const lang = detectLangFromFilename(filename)
  let targetId: string
  let nextFiles: ScratchpadFile[]

  if (existing) {
    targetId = existing.id
    nextFiles = activeWs.files.map(f =>
      f.id === existing.id ? { ...f, language: lang, updatedAt: Date.now() } : f,
    )
  } else {
    const created = createDefaultFile(filename, lang, content)
    targetId = created.id
    nextFiles = [...activeWs.files, created]
  }

  const nextTabs = activeWs.openTabIds.includes(targetId)
    ? activeWs.openTabIds
    : [...activeWs.openTabIds, targetId]

  const nextState: ScratchpadState = {
    ...state,
    lastSavedAt: Date.now(),
    workspaces: state.workspaces.map(w =>
      w.id === activeWs.id
        ? { ...w, files: nextFiles, openTabIds: nextTabs, activeFileId: targetId, updatedAt: Date.now() }
        : w,
    ),
  }
  saveScratchpadState(nextState)
}

export type ScratchpadLangId =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'c'
  | 'cpp'
  | 'java'
  | 'sql'
  | 'html'
  | 'css'
  | 'json'
  | 'shell'
  | 'yaml'
  | 'markdown'

export type ScratchpadLangMeta = {
  id: ScratchpadLangId
  label: string
  ext: string
  tabSize: number
  template: string
}

export const SCRATCHPAD_LANGUAGES: ScratchpadLangMeta[] = [
  {
    id: 'python',
    label: 'Python',
    ext: '.py',
    tabSize: 4,
    template: '# SALTICOR Scratchpad — Python\n\ndef greet(name: str) -> str:\n    return f"Welcome to SALTICOR, {name}!"\n\nif __name__ == "__main__":\n    print(greet("Developer"))\n',
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    ext: '.js',
    tabSize: 2,
    template: '// SALTICOR Scratchpad — JavaScript\n\nfunction greet(name) {\n  return `Welcome to SALTICOR, ${name}!`;\n}\n\nconsole.log(greet("Developer"));\n',
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    ext: '.ts',
    tabSize: 2,
    template: '// SALTICOR Scratchpad — TypeScript\n\ninterface User {\n  name: string;\n  role: string;\n}\n\nfunction formatUser(user: User): string {\n  return `${user.name} (${user.role})`;\n}\n\nconsole.log(formatUser({ name: "Developer", role: "Builder" }));\n',
  },
  {
    id: 'c',
    label: 'C',
    ext: '.c',
    tabSize: 4,
    template: '/* SALTICOR Scratchpad — C */\n#include <stdio.h>\n\nint main(void) {\n    printf("Welcome to SALTICOR!\\n");\n    return 0;\n}\n',
  },
  {
    id: 'cpp',
    label: 'C++',
    ext: '.cpp',
    tabSize: 4,
    template: '// SALTICOR Scratchpad — C++\n#include <iostream>\n\nint main() {\n    std::cout << "Welcome to SALTICOR!" << std::endl;\n    return 0;\n}\n',
  },
  {
    id: 'java',
    label: 'Java',
    ext: '.java',
    tabSize: 4,
    template: '// SALTICOR Scratchpad — Java\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("Welcome to SALTICOR!");\n    }\n}\n',
  },
  {
    id: 'sql',
    label: 'SQL',
    ext: '.sql',
    tabSize: 2,
    template: '-- SALTICOR Scratchpad — SQL\nSELECT id, name, role\nFROM members\nWHERE verified = TRUE\nORDER BY created_at DESC;\n',
  },
  {
    id: 'html',
    label: 'HTML',
    ext: '.html',
    tabSize: 2,
    template: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>SALTICOR Scratchpad</title>\n</head>\n<body>\n  <h1>Hello, SALTICOR</h1>\n</body>\n</html>\n',
  },
  {
    id: 'css',
    label: 'CSS',
    ext: '.css',
    tabSize: 2,
    template: '/* SALTICOR Scratchpad — CSS */\n:root {\n  --bg: #05080f;\n  --accent: #00d5ff;\n  --crimson: #e63946;\n}\n\nbody {\n  background: var(--bg);\n  color: #f4f7fb;\n}\n',
  },
  {
    id: 'json',
    label: 'JSON',
    ext: '.json',
    tabSize: 2,
    template: '{\n  "workspace": "SALTICOR Scratchpad",\n  "release": 1,\n  "editor": "monaco"\n}\n',
  },
  {
    id: 'shell',
    label: 'Bash / Shell',
    ext: '.sh',
    tabSize: 2,
    template: '#!/usr/bin/env bash\n# SALTICOR Scratchpad — Shell\n\necho "Welcome to SALTICOR!"\n',
  },
  {
    id: 'yaml',
    label: 'YAML',
    ext: '.yml',
    tabSize: 2,
    template: '# SALTICOR Scratchpad — YAML\nname: salticor-workspace\nrelease: 1\neditor:\n  theme: salticor-obsidian\n  autosave: true\n',
  },
  {
    id: 'markdown',
    label: 'Markdown',
    ext: '.md',
    tabSize: 2,
    template: '# SALTICOR Notes\n\nWrite architecture specs, pseudocode, or interview notes here.\n',
  },
]

export const LANG_BY_ID: Record<ScratchpadLangId, ScratchpadLangMeta> = Object.fromEntries(
  SCRATCHPAD_LANGUAGES.map(l => [l.id, l]),
) as Record<ScratchpadLangId, ScratchpadLangMeta>

export function detectLangFromFilename(name: string): ScratchpadLangId {
  const lower = name.toLowerCase()
  if (lower.endsWith('.py')) return 'python'
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript'
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'javascript'
  if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.cxx') || lower.endsWith('.hpp')) return 'cpp'
  if (lower.endsWith('.c') || lower.endsWith('.h')) return 'c'
  if (lower.endsWith('.java')) return 'java'
  if (lower.endsWith('.sql')) return 'sql'
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html'
  if (lower.endsWith('.css')) return 'css'
  if (lower.endsWith('.json')) return 'json'
  if (lower.endsWith('.sh') || lower.endsWith('.bash')) return 'shell'
  if (lower.endsWith('.yml') || lower.endsWith('.yaml')) return 'yaml'
  if (lower.endsWith('.md')) return 'markdown'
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

export function createDefaultWorkspace(name = 'Default Workspace'): ScratchpadWorkspaceData {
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
    // Storage quota exceeded — ignore silently without crashing editor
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

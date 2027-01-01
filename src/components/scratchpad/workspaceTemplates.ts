import { createDefaultFile, makeId, type ScratchpadWorkspaceData } from './scratchpadStore'

export type WorkspaceTemplateId =
  | 'js'
  | 'ts'
  | 'python'
  | 'web'
  | 'sql'
  | 'c'
  | 'cpp'
  | 'java'
  | 'data'

export type WorkspaceTemplateMeta = {
  id: WorkspaceTemplateId
  label: string
  build: () => ScratchpadWorkspaceData
}

function makeWs(name: string, files: ReturnType<typeof createDefaultFile>[]): ScratchpadWorkspaceData {
  const now = Date.now()
  return {
    id: makeId('ws'),
    name,
    files,
    openTabIds: files.slice(0, 2).map(f => f.id),
    activeFileId: files[0]?.id ?? null,
    createdAt: now,
    updatedAt: now,
  }
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplateMeta[] = [
  {
    id: 'js',
    label: 'JavaScript Project',
    build: () =>
      makeWs('JavaScript Project', [
        createDefaultFile('index.js', 'javascript'),
        createDefaultFile('utils.js', 'javascript', 'export function add(a, b) {\n  return a + b;\n}\n'),
        createDefaultFile('README.md', 'markdown'),
      ]),
  },
  {
    id: 'ts',
    label: 'TypeScript Project',
    build: () =>
      makeWs('TypeScript Project', [
        createDefaultFile('main.ts', 'typescript'),
        createDefaultFile('types.ts', 'typescript', 'export interface Learner {\n  id: string;\n  score: number;\n}\n'),
      ]),
  },
  {
    id: 'python',
    label: 'Python Project',
    build: () =>
      makeWs('Python Project', [
        createDefaultFile('main.py', 'python'),
        createDefaultFile('helpers.py', 'python', 'def average(values):\n    return sum(values) / len(values) if values else 0\n'),
      ]),
  },
  {
    id: 'web',
    label: 'HTML/CSS Website',
    build: () =>
      makeWs('HTML/CSS Website', [
        createDefaultFile('index.html', 'html'),
        createDefaultFile('style.css', 'css'),
        createDefaultFile('script.js', 'javascript', 'console.log("Website workspace ready!");\n'),
      ]),
  },
  {
    id: 'sql',
    label: 'SQL Practice',
    build: () =>
      makeWs('SQL Practice', [
        createDefaultFile('queries.sql', 'sql'),
        createDefaultFile(
          'schema_notes.md',
          'markdown',
          '# SQLite (WASM) Practice\n\nPre-seeded tables:\n- `departments(id, name)`\n- `learners(id, name, department_id, score)`\n',
        ),
      ]),
  },
  {
    id: 'c',
    label: 'C Project',
    build: () => makeWs('C Project', [createDefaultFile('main.c', 'c')]),
  },
  {
    id: 'cpp',
    label: 'C++ Project',
    build: () => makeWs('C++ Project', [createDefaultFile('main.cpp', 'cpp')]),
  },
  {
    id: 'java',
    label: 'Java Project',
    build: () => makeWs('Java Project', [createDefaultFile('Main.java', 'java')]),
  },
  {
    id: 'data',
    label: 'Data Analysis Project',
    build: () =>
      makeWs('Data Analysis Project', [
        createDefaultFile('dataset.csv', 'csv'),
        createDefaultFile('analysis.py', 'python', 'scores = [92, 85, 88, 79, 95]\nprint("Count:", len(scores))\nprint("Average:", sum(scores) / len(scores))\nprint("Max:", max(scores))\n'),
        createDefaultFile('kpi_query.sql', 'sql'),
      ]),
  },
]

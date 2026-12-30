import type { TerminalState, VNode } from './cyberTerminal'

export const IDE_STORAGE_KEY = 'salticor_ide_workspace_v1'
export const IDE_HOME = '/home/learner'

const STARTER_FILES: Record<string, string> = {
  [`${IDE_HOME}/projects/hello-web/index.html`]: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SALTICOR Web Preview</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="card">
    <h1>Hello, SALTICOR</h1>
    <p>Edit HTML, CSS, or JS and press Preview or Ctrl+S.</p>
    <button id="btn">Click Count: <span id="count">0</span></button>
  </main>
  <script src="script.js"></script>
</body>
</html>
`,
  [`${IDE_HOME}/projects/hello-web/style.css`]: `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #09090b;
  color: #f4f4f5;
  font-family: system-ui, -apple-system, sans-serif;
}
.card {
  padding: 28px;
  border-radius: 14px;
  background: #14171d;
  border: 1px solid rgba(255,255,255,0.1);
  text-align: center;
}
h1 { margin: 0 0 8px; }
p { color: #a1a1aa; margin: 0 0 18px; }
button {
  padding: 10px 18px;
  border-radius: 8px;
  border: none;
  background: #e11d48;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
`,
  [`${IDE_HOME}/projects/hello-web/script.js`]: `let n = 0;
const btn = document.getElementById('btn');
const out = document.getElementById('count');
if (btn && out) {
  btn.addEventListener('click', () => {
    n += 1;
    out.textContent = String(n);
    console.log('Clicked:', n);
  });
}
`,
  [`${IDE_HOME}/projects/python-basics/main.py`]: `def greet(name):
    return f"Hello from Python, {name}!"

print(greet("SALTICOR Learner"))
nums = [2, 4, 6, 8, 10]
print("Sum:", sum(nums))
`,
  [`${IDE_HOME}/projects/c-basics/main.c`]: `#include <stdio.h>

int main(void) {
    int nums[] = {3, 7, 1, 9, 4};
    int max = nums[0];
    for (int i = 1; i < 5; i++) {
        if (nums[i] > max) max = nums[i];
    }
    printf("Hello from C! Max = %d\\n", max);
    return 0;
}
`,
  [`${IDE_HOME}/projects/cpp-basics/main.cpp`]: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> v = {1, 2, 3, 4, 5};
    int sum = 0;
    for (int x : v) sum += x;
    cout << "Hello from C++! Sum = " << sum << endl;
    return 0;
}
`,
  [`${IDE_HOME}/projects/java-basics/Main.java`]: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java in SALTICOR Studio!");
    }
}
`,
}

export function seedStarterWorkspace(base: TerminalState): TerminalState {
  const fs: Record<string, VNode> = { ...base.fs }
  const dirs = [
    `${IDE_HOME}/projects`,
    `${IDE_HOME}/projects/hello-web`,
    `${IDE_HOME}/projects/python-basics`,
    `${IDE_HOME}/projects/c-basics`,
    `${IDE_HOME}/projects/cpp-basics`,
    `${IDE_HOME}/projects/java-basics`,
  ]
  for (const d of dirs) {
    if (!fs[d]) fs[d] = { type: 'dir', mode: 'drwxr-xr-x' }
  }
  for (const [p, content] of Object.entries(STARTER_FILES)) {
    if (!fs[p]) fs[p] = { type: 'file', mode: '-rw-r--r--', content }
  }
  return { ...base, fs }
}

export function loadIdeWorkspace(fallbackState: TerminalState): TerminalState {
  const seeded = seedStarterWorkspace(fallbackState)
  try {
    const raw = localStorage.getItem(IDE_STORAGE_KEY)
    if (!raw) return seeded
    const parsed = JSON.parse(raw) as Partial<TerminalState>
    if (parsed && typeof parsed.fs === 'object' && parsed.fs !== null) {
      return seedStarterWorkspace({
        cwd: typeof parsed.cwd === 'string' ? parsed.cwd : IDE_HOME,
        fs: { ...seeded.fs, ...(parsed.fs as Record<string, VNode>) },
        history: Array.isArray(parsed.history) ? parsed.history.slice(-50) : [],
      })
    }
    return seeded
  } catch {
    return seeded
  }
}

export function saveIdeWorkspace(state: TerminalState): boolean {
  try {
    localStorage.setItem(IDE_STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function resetStarterFile(fs: Record<string, VNode>, filePath: string): Record<string, VNode> {
  const content = STARTER_FILES[filePath]
  if (content === undefined) return fs
  return { ...fs, [filePath]: { type: 'file', mode: '-rw-r--r--', content } }
}

export function downloadSingleFile(filePath: string, content: string) {
  const name = filePath.split('/').pop() || 'file.txt'
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function exportWorkspaceJson(fs: Record<string, VNode>) {
  const files: Record<string, string> = {}
  for (const [k, node] of Object.entries(fs)) {
    if (node.type === 'file' && k.startsWith(`${IDE_HOME}/projects/`)) {
      files[k.slice(IDE_HOME.length + 1)] = node.content
    }
  }
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), files }, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'salticor-studio-project.json'
  a.click()
  URL.revokeObjectURL(url)
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
}

export async function openDeviceFolder(existingFs: Record<string, VNode>): Promise<{
  handle: FileSystemDirectoryHandle
  fs: Record<string, VNode>
  folderName: string
  importedCount: number
}> {
  const picker = (window as unknown as { showDirectoryPicker: (opts?: { mode?: string }) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker
  const handle = await picker({ mode: 'readwrite' })
  const nextFs: Record<string, VNode> = { ...existingFs }
  const root = `${IDE_HOME}/projects/${handle.name}`
  nextFs[root] = { type: 'dir', mode: 'drwxr-xr-x' }
  let importedCount = 0

  const walk = async (dirHandle: FileSystemDirectoryHandle, vdir: string, depth: number) => {
    if (depth > 4 || importedCount >= 80) return
    const iter = (dirHandle as unknown as { entries: () => AsyncIterable<[string, FileSystemHandle]> }).entries()
    for await (const [name, entry] of iter) {
      if (name === 'node_modules' || name.startsWith('.')) continue
      const target = `${vdir}/${name}`
      if (entry.kind === 'directory') {
        nextFs[target] = { type: 'dir', mode: 'drwxr-xr-x' }
        await walk(entry as FileSystemDirectoryHandle, target, depth + 1)
      } else {
        const file = await (entry as FileSystemFileHandle).getFile()
        if (file.size <= 100_000) {
          const text = await file.text()
          nextFs[target] = { type: 'file', mode: '-rw-r--r--', content: text }
          importedCount += 1
        }
      }
    }
  }
  await walk(handle, root, 0)
  return { handle, fs: nextFs, folderName: handle.name, importedCount }
}

export async function saveProjectToDeviceFolder(
  handle: FileSystemDirectoryHandle,
  fs: Record<string, VNode>,
  projectPrefix: string,
): Promise<number> {
  let written = 0
  for (const [fullPath, node] of Object.entries(fs)) {
    if (node.type !== 'file' || !fullPath.startsWith(`${projectPrefix}/`)) continue
    const rel = fullPath.slice(projectPrefix.length + 1)
    const parts = rel.split('/')
    let dir = handle
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i], { create: true })
    }
    const fh = await dir.getFileHandle(parts[parts.length - 1], { create: true })
    const writable = await fh.createWritable()
    await writable.write(node.content)
    await writable.close()
    written += 1
  }
  return written
}

export async function importFilesFromInput(
  fileList: FileList,
  existingFs: Record<string, VNode>,
): Promise<{ fs: Record<string, VNode>; count: number; firstPath?: string }> {
  const nextFs: Record<string, VNode> = { ...existingFs }
  let count = 0
  let firstPath: string | undefined
  for (const file of Array.from(fileList).slice(0, 60)) {
    if (file.size > 100_000) continue
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    const cleanRel = rel.replace(/^\/+/, '').replace(/\\/g, '/')
    const fullPath = `${IDE_HOME}/projects/${cleanRel}`
    const segs = fullPath.split('/')
    for (let i = 1; i < segs.length - 1; i++) {
      const dir = segs.slice(0, i + 1).join('/')
      if (dir && !nextFs[dir]) nextFs[dir] = { type: 'dir', mode: 'drwxr-xr-x' }
    }
    const content = await file.text()
    nextFs[fullPath] = { type: 'file', mode: '-rw-r--r--', content }
    if (!firstPath) firstPath = fullPath
    count += 1
  }
  return { fs: nextFs, count, firstPath }
}

export function buildBundledHtmlPreview(fs: Record<string, VNode>, htmlPath: string): string {
  const node = fs[htmlPath]
  if (!node || node.type !== 'file') {
    return '<!doctype html><html><body style="background:#09090b;color:#a1a1aa;font-family:sans-serif;padding:24px;">No index.html found in this project folder.</body></html>'
  }
  const baseDir = htmlPath.slice(0, htmlPath.lastIndexOf('/'))
  const resolveRel = (href: string) => {
    if (/^https?:|^data:|^\/\//i.test(href)) return null
    const clean = href.replace(/^\.\//, '')
    return `${baseDir}/${clean}`
  }

  let html = node.content
  html = html.replace(/<link[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, (match, href: string) => {
    const target = resolveRel(href)
    const cssNode = target ? fs[target] : undefined
    if (cssNode && cssNode.type === 'file') {
      return `<style>\n${cssNode.content}\n</style>`
    }
    return match
  })
  html = html.replace(/<script[^>]*src=["']([^"']+\.js)["'][^>]*><\/script>/gi, (match, src: string) => {
    const target = resolveRel(src)
    const jsNode = target ? fs[target] : undefined
    if (jsNode && jsNode.type === 'file') {
      return `<script>\n${jsNode.content}\n</script>`
    }
    return match
  })
  return html
}

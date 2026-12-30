import type { VNode } from './cyberTerminal'

const GIT_STORAGE_KEY = 'salticor_ide_git_v1'

export type GitCommit = {
  hash: string
  message: string
  author: string
  timestamp: string
  parent: string | null
  snapshot: Record<string, string>
}

export type GitRepo = {
  root: string
  branch: string
  branches: Record<string, string | null>
  staged: Record<string, string | null>
  commits: GitCommit[]
  remotes: Record<string, string>
}

type GitStore = Record<string, GitRepo>

function loadStore(): GitStore {
  try {
    const raw = localStorage.getItem(GIT_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as GitStore) : {}
  } catch {
    return {}
  }
}

function saveStore(store: GitStore) {
  try {
    localStorage.setItem(GIT_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota errors
  }
}

function shortHash(seed: string): string {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return (h.toString(16).padStart(7, '0') + Math.abs(Math.imul(h, 2654435761)).toString(16)).slice(0, 7)
}

function findRepoRoot(cwd: string, store: GitStore): string | null {
  let cur = cwd
  while (cur) {
    if (store[cur]) return cur
    if (cur === '/') break
    const idx = cur.lastIndexOf('/')
    cur = idx <= 0 ? '/' : cur.slice(0, idx)
  }
  return null
}

function listWorktreeFiles(fs: Record<string, VNode>, root: string): Record<string, string> {
  const out: Record<string, string> = {}
  const prefix = root === '/' ? '/' : `${root}/`
  for (const [k, node] of Object.entries(fs)) {
    if (node.type === 'file' && k.startsWith(prefix)) {
      out[k.slice(prefix.length)] = node.content
    }
  }
  return out
}

function getHeadSnapshot(repo: GitRepo): Record<string, string> {
  const headHash = repo.branches[repo.branch]
  if (!headHash) return {}
  const commit = repo.commits.find(c => c.hash === headHash)
  return commit ? { ...commit.snapshot } : {}
}

function computeDiffLines(a: string, b: string): string[] {
  const linesA = a.split('\n')
  const linesB = b.split('\n')
  const out: string[] = []
  const max = Math.max(linesA.length, linesB.length)
  for (let i = 0; i < max; i++) {
    if (linesA[i] !== linesB[i]) {
      if (linesA[i] !== undefined) out.push(`- ${linesA[i]}`)
      if (linesB[i] !== undefined) out.push(`+ ${linesB[i]}`)
    }
  }
  return out.slice(0, 30)
}

export function runGitCommand(
  args: string[],
  cwd: string,
  fs: Record<string, VNode>,
): { output: string; nextFs?: Record<string, VNode> } {
  const sub = args[0] ?? ''
  const store = loadStore()

  if (!sub || sub === '--help') {
    return {
      output: [
        'git commands:',
        '  git init | status | add . | add <file>',
        '  git commit -m "message" | log [--oneline]',
        '  git branch [name] | checkout [-b] <branch>',
        '  git diff | remote add origin <url> | remote -v | push',
      ].join('\n'),
    }
  }

  if (sub === 'init') {
    if (store[cwd]) return { output: `Reinitialized existing Git repository in ${cwd}/.git/` }
    store[cwd] = {
      root: cwd,
      branch: 'main',
      branches: { main: null },
      staged: {},
      commits: [],
      remotes: {},
    }
    saveStore(store)
    return { output: `Initialized empty Git repository in ${cwd}/.git/ (branch: main)` }
  }

  const root = findRepoRoot(cwd, store)
  if (!root) {
    return { output: 'fatal: not a git repository (run `git init` inside your project folder).' }
  }
  const repo = store[root]
  const work = listWorktreeFiles(fs, root)
  const head = getHeadSnapshot(repo)

  if (sub === 'status') {
    const stagedFiles = Object.keys(repo.staged).sort()
    const modified: string[] = []
    const untracked: string[] = []
    for (const [f, content] of Object.entries(work)) {
      if (f in repo.staged) continue
      if (!(f in head)) untracked.push(f)
      else if (head[f] !== content) modified.push(f)
    }
    const out = [`On branch ${repo.branch}`]
    if (stagedFiles.length > 0) {
      out.push('Changes to be committed:')
      for (const f of stagedFiles) out.push(`  staged:   ${f}`)
    }
    if (modified.length > 0) {
      out.push('Changes not staged for commit:')
      for (const f of modified) out.push(`  modified: ${f}`)
    }
    if (untracked.length > 0) {
      out.push('Untracked files:')
      for (const f of untracked) out.push(`  untracked: ${f}`)
    }
    if (stagedFiles.length === 0 && modified.length === 0 && untracked.length === 0) {
      out.push('nothing to commit, working tree clean')
    }
    return { output: out.join('\n') }
  }

  if (sub === 'add') {
    const target = args[1]
    if (!target) return { output: 'Nothing specified, nothing added. Try `git add .` or `git add <file>`.' }
    if (target === '.' || target === '-A') {
      let count = 0
      for (const [f, content] of Object.entries(work)) {
        if (!(f in head) || head[f] !== content) {
          repo.staged[f] = content
          count += 1
        }
      }
      store[root] = repo
      saveStore(store)
      return { output: `Staged ${count} file(s).` }
    }
    const clean = target.replace(/^\.\//, '')
    if (!(clean in work)) return { output: `fatal: pathspec '${target}' did not match any files` }
    repo.staged[clean] = work[clean]
    store[root] = repo
    saveStore(store)
    return { output: `Staged ${clean}.` }
  }

  if (sub === 'commit') {
    const mIdx = args.indexOf('-m')
    const message = mIdx !== -1 ? args[mIdx + 1] : ''
    if (!message?.trim()) return { output: 'error: commit message required (`git commit -m "your message"`).' }
    const stagedKeys = Object.keys(repo.staged)
    if (stagedKeys.length === 0) return { output: 'nothing to commit (use `git add .` first).' }
    const nextSnap = { ...head }
    for (const [f, content] of Object.entries(repo.staged)) {
      if (content === null) delete nextSnap[f]
      else nextSnap[f] = content
    }
    const parent = repo.branches[repo.branch] ?? null
    const hash = shortHash(`${Date.now()}-${message}-${repo.commits.length}`)
    repo.commits.unshift({
      hash,
      message: message.trim(),
      author: 'learner@salticor',
      timestamp: new Date().toISOString(),
      parent,
      snapshot: nextSnap,
    })
    repo.branches[repo.branch] = hash
    repo.staged = {}
    store[root] = repo
    saveStore(store)
    return { output: `[${repo.branch} ${hash}] ${message.trim()}\n ${stagedKeys.length} file(s) committed` }
  }

  if (sub === 'log') {
    if (repo.commits.length === 0) return { output: `fatal: your current branch '${repo.branch}' does not have any commits yet` }
    const oneline = args.includes('--oneline')
    if (oneline) {
      return { output: repo.commits.map(c => `${c.hash} ${c.message}`).join('\n') }
    }
    return {
      output: repo.commits
        .map(c => `commit ${c.hash}\nAuthor: ${c.author}\nDate:   ${new Date(c.timestamp).toUTCString()}\n\n    ${c.message}`)
        .join('\n\n'),
    }
  }

  if (sub === 'branch') {
    const name = args[1]
    if (!name) {
      return {
        output: Object.keys(repo.branches)
          .sort()
          .map(b => (b === repo.branch ? `* ${b}` : `  ${b}`))
          .join('\n'),
      }
    }
    if (repo.branches[name] !== undefined) return { output: `fatal: a branch named '${name}' already exists` }
    repo.branches[name] = repo.branches[repo.branch] ?? null
    store[root] = repo
    saveStore(store)
    return { output: `Created branch ${name}` }
  }

  if (sub === 'checkout') {
    const createNew = args[1] === '-b'
    const targetBranch = createNew ? args[2] : args[1]
    if (!targetBranch) return { output: 'usage: git checkout [-b] <branch>' }
    if (createNew) {
      if (repo.branches[targetBranch] !== undefined) return { output: `fatal: branch '${targetBranch}' already exists` }
      repo.branches[targetBranch] = repo.branches[repo.branch] ?? null
    } else if (!(targetBranch in repo.branches)) {
      return { output: `error: pathspec '${targetBranch}' did not match any branch` }
    }
    repo.branch = targetBranch
    repo.staged = {}
    store[root] = repo
    saveStore(store)

    const snap = getHeadSnapshot(repo)
    const nextFs: Record<string, VNode> = { ...fs }
    const prefix = root === '/' ? '/' : `${root}/`
    for (const k of Object.keys(nextFs)) {
      if (nextFs[k].type === 'file' && k.startsWith(prefix)) delete nextFs[k]
    }
    for (const [rel, content] of Object.entries(snap)) {
      nextFs[`${prefix}${rel}`] = { type: 'file', mode: '-rw-r--r--', content }
    }
    return { output: `Switched to${createNew ? ' a new' : ''} branch '${targetBranch}'`, nextFs }
  }

  if (sub === 'diff') {
    const chunks: string[] = []
    for (const [f, content] of Object.entries(work)) {
      if (f in head && head[f] !== content) {
        const diff = computeDiffLines(head[f], content)
        if (diff.length > 0) chunks.push(`diff --git a/${f} b/${f}\n${diff.join('\n')}`)
      }
    }
    return { output: chunks.length > 0 ? chunks.join('\n\n') : '(no unstaged modifications)' }
  }

  if (sub === 'remote') {
    if (args[1] === '-v') {
      const entries = Object.entries(repo.remotes)
      return { output: entries.length ? entries.map(([n, u]) => `${n}\t${u} (push)`).join('\n') : '(no remotes configured)' }
    }
    if (args[1] === 'add' && args[2] && args[3]) {
      repo.remotes[args[2]] = args[3]
      store[root] = repo
      saveStore(store)
      return { output: `Added remote ${args[2]} -> ${args[3]}` }
    }
    return { output: 'usage: git remote -v | git remote add origin <url>' }
  }

  if (sub === 'push') {
    if (!repo.remotes.origin) {
      return { output: 'fatal: No configured push destination. Try `git remote add origin <url>`.' }
    }
    if (repo.commits.length === 0) {
      return { output: 'error: no commits to push yet. Run `git add .` and `git commit -m "..."` first.' }
    }
    return {
      output: [
        `Simulated check OK for origin (${repo.remotes.origin}) on branch '${repo.branch}'.`,
        'Note: Direct browser-to-GitHub push requires a local Git client or authenticated PAT proxy.',
        'All your commits and branches are saved safely in browser storage — use Export JSON or Save to Folder to push from VS Code / Termux.',
      ].join('\n'),
    }
  }

  return { output: `git: '${sub}' is not a supported command. Run \`git --help\`.` }
}

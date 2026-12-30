import { runCompiledLanguage, runJavaScriptCode, runPythonCode } from './codeRunner'
import { runGitCommand } from './virtualGit'
import { getApiBase } from './api'

export type VFile = {
  type: 'file'
  content: string
  mode: string
}

export type VDir = {
  type: 'dir'
  mode: string
}

export type VNode = VFile | VDir

export type TerminalState = {
  cwd: string
  fs: Record<string, VNode>
  history: string[]
}

const HOME = '/home/learner'

export function createInitialTerminalState(): TerminalState {
  return {
    cwd: HOME,
    history: [],
    fs: {
      '/': { type: 'dir', mode: 'drwxr-xr-x' },
      '/home': { type: 'dir', mode: 'drwxr-xr-x' },
      [HOME]: { type: 'dir', mode: 'drwxr-xr-x' },
      [`${HOME}/notes`]: { type: 'dir', mode: 'drwxr-xr-x' },
      [`${HOME}/logs`]: { type: 'dir', mode: 'drwxr-xr-x' },
      [`${HOME}/ctf`]: { type: 'dir', mode: 'drwxr-xr-x' },
      [`${HOME}/scripts`]: { type: 'dir', mode: 'drwxr-xr-x' },
      [`${HOME}/README.txt`]: {
        type: 'file',
        mode: '-rw-r--r--',
        content: [
          'SALTICOR // Cyber Command Virtual Terminal',
          'Safe client-side sandbox (zero remote shell execution).',
          'Type `help` for commands or explore ~/logs, ~/notes, ~/ctf, ~/scripts.',
        ].join('\n'),
      },
      [`${HOME}/notes/linux-cheatsheet.txt`]: {
        type: 'file',
        mode: '-rw-r--r--',
        content: [
          'ls -la            List files with permissions',
          'cd ~/logs         Change directory',
          'cat auth.log      Display file contents',
          'grep -i fail log  Case-insensitive filter',
          'tail -n 3 log     Last 3 lines',
          'wc -l             Count lines (great with pipes!)',
          'base64 -d STR     Decode Base64 string',
          'rot13 STR         Apply ROT13 transform',
          'hex STR           Convert hex bytes to ASCII',
          'sha256 STR        Compute SHA-256 digest',
        ].join('\n'),
      },
      [`${HOME}/logs/auth.log`]: {
        type: 'file',
        mode: '-rw-r-----',
        content: [
          '2026-12-30T08:01:02Z sshd: Accepted publickey for learner from 10.0.1.5',
          '2026-12-30T08:02:14Z sshd: Failed password for invalid user test1 from 198.51.100.7',
          '2026-12-30T08:02:15Z sshd: Failed password for invalid user test2 from 198.51.100.7',
          '2026-12-30T08:02:16Z sshd: Failed password for invalid user test3 from 198.51.100.7',
          '2026-12-30T08:03:00Z audit: rate-limiter blocked 198.51.100.7',
        ].join('\n'),
      },
      [`${HOME}/logs/access.log`]: {
        type: 'file',
        mode: '-rw-r--r--',
        content: [
          '2026-12-30T08:05:01Z GET /api/public/health 200 4ms',
          '2026-12-30T08:05:04Z POST /api/admin/audit 401 3ms',
          '2026-12-30T08:05:08Z GET /practice 200 9ms',
          '2026-12-30T08:05:12Z GET /ctf 200 7ms',
        ].join('\n'),
      },
      [`${HOME}/ctf/hint.txt`]: {
        type: 'file',
        mode: '-rw-r--r--',
        content: [
          'Try decoding the Week 01 CTF packet right here:',
          '  base64 -d U0FMVElDT1J7YmFzZTY0X3dhcm11cH0=',
          'Or count auth failures with a pipe:',
          '  cat ~/logs/auth.log | grep -i failed',
        ].join('\n'),
      },
      [`${HOME}/scripts/hello.py`]: {
        type: 'file',
        mode: '-rwxr-xr-x',
        content: 'def greet(name):\n    return f"Welcome to SALTICOR, {name}!"\n\nprint(greet("Learner"))\n',
      },
    },
  }
}

export const COMMAND_LIST = [
  'help', 'clear', 'pwd', 'ls', 'cd', 'cat', 'head', 'tail', 'grep', 'wc',
  'echo', 'whoami', 'uname', 'date', 'history', 'mkdir', 'touch', 'rm',
  'chmod', 'base64', 'hex', 'rot13', 'sha256', 'node', 'python', 'python3',
  'gcc', 'g++', 'java', 'git', 'ai', 'ask',
]

function normalizePath(cwd: string, raw: string): string {
  if (!raw || raw === '~') return HOME
  let p = raw.startsWith('~/') ? `${HOME}/${raw.slice(2)}` : raw.startsWith('/') ? raw : `${cwd}/${raw}`
  const parts: string[] = []
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') parts.pop()
    else parts.push(seg)
  }
  return `/${parts.join('/')}` || '/'
}

function tokenize(line: string): string[] {
  const tokens: string[] = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(line)) !== null) {
    tokens.push(m[1] ?? m[2] ?? m[3])
  }
  return tokens
}

function rot13Transform(text: string): string {
  return text.replace(/[a-zA-Z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base)
  })
}

function hexDecode(raw: string): string {
  const clean = raw.replace(/[^0-9a-fA-F]/g, '')
  if (!clean || clean.length % 2 !== 0) return 'hex: provide an even number of hex characters'
  let out = ''
  for (let i = 0; i < clean.length; i += 2) {
    out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16))
  }
  return out
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export function getAutocompleteSuggestions(prefix: string, state: TerminalState): string[] {
  const trimmed = prefix.trimStart()
  const parts = trimmed.split(/\s+/)
  if (parts.length <= 1) {
    return COMMAND_LIST.filter(c => c.startsWith(parts[0] ?? ''))
  }
  const last = parts[parts.length - 1]
  const dirPath = state.cwd === '/' ? '' : state.cwd
  const entries = Object.keys(state.fs)
    .filter(k => k.startsWith(`${dirPath}/`) && !k.slice(dirPath.length + 1).includes('/'))
    .map(k => k.slice(dirPath.length + 1))
  return entries.filter(name => name.startsWith(last))
}

async function execSingle(
  rawCmd: string,
  state: TerminalState,
  stdin: string | null,
): Promise<{ output: string; state: TerminalState; clear?: boolean }> {
  const tokens = tokenize(rawCmd)
  if (tokens.length === 0) return { output: '', state }
  const cmd = tokens[0]
  const args = tokens.slice(1)

  if (cmd === 'clear') return { output: '', state, clear: true }

  if (cmd === 'help') {
    return {
      state,
      output: [
        'Available commands:',
        '  Navigation: pwd, ls [-a|-l], cd <dir>, mkdir, touch, rm',
        '  Files/Logs: cat, head [-n N], tail [-n N], grep [-i] <pat>, wc [-l]',
        '  System:     echo, whoami, uname [-a], date, history, chmod, clear',
        '  Crypto:     base64 [-d] <txt>, hex <bytes>, rot13 <txt>, sha256 <txt>',
        '  Run Code:   node <file.js>, python <file.py>, gcc <file.c>, g++ <file.cpp>, java <Main.java>',
        '  Git:        git init, status, add ., commit -m "msg", log, branch, checkout, diff, remote, push',
        '  AI:         ai <question or task>  (alias: ask)',
        '  Redirect:   cmd file < input.txt   |   cmd1 | cmd2',
      ].join('\n'),
    }
  }

  if (cmd === 'pwd') return { state, output: state.cwd }
  if (cmd === 'whoami') return { state, output: 'learner' }
  if (cmd === 'uname') return { state, output: args.includes('-a') ? 'SALTICOR-OS 1.0 CyberCommand-Sandbox web x86_64' : 'SALTICOR-OS' }
  if (cmd === 'date') return { state, output: new Date().toUTCString() }
  if (cmd === 'history') return { state, output: state.history.map((h, i) => `${String(i + 1).padStart(3)}  ${h}`).join('\n') }
  if (cmd === 'echo') return { state, output: args.join(' ') }

  if (cmd === 'ls') {
    const showLong = args.some(a => a.startsWith('-') && a.includes('l'))
    const targetArg = args.find(a => !a.startsWith('-'))
    const dir = targetArg ? normalizePath(state.cwd, targetArg) : state.cwd
    if (!state.fs[dir] || state.fs[dir].type !== 'dir') {
      return { state, output: `ls: cannot access '${targetArg ?? dir}': No such directory` }
    }
    const prefix = dir === '/' ? '/' : `${dir}/`
    const names = Object.keys(state.fs)
      .filter(k => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
      .sort()
      .map(k => {
        const name = k.slice(prefix.length)
        const node = state.fs[k]
        return showLong ? `${node.mode}  ${node.type === 'dir' ? 'dir ' : 'file'}  ${name}` : node.type === 'dir' ? `${name}/` : name
      })
    return { state, output: names.join(showLong ? '\n' : '  ') }
  }

  if (cmd === 'cd') {
    const target = normalizePath(state.cwd, args[0] ?? '~')
    const node = state.fs[target]
    if (!node || node.type !== 'dir') {
      return { state, output: `cd: ${args[0] ?? '~'}: No such directory` }
    }
    return { state: { ...state, cwd: target }, output: '' }
  }

  if (cmd === 'mkdir') {
    if (!args[0]) return { state, output: 'mkdir: missing operand' }
    const p = normalizePath(state.cwd, args[0])
    if (state.fs[p]) return { state, output: `mkdir: cannot create '${args[0]}': File exists` }
    return { state: { ...state, fs: { ...state.fs, [p]: { type: 'dir', mode: 'drwxr-xr-x' } } }, output: '' }
  }

  if (cmd === 'touch') {
    if (!args[0]) return { state, output: 'touch: missing file operand' }
    const p = normalizePath(state.cwd, args[0])
    if (state.fs[p]) return { state, output: '' }
    return { state: { ...state, fs: { ...state.fs, [p]: { type: 'file', mode: '-rw-r--r--', content: '' } } }, output: '' }
  }

  if (cmd === 'rm') {
    if (!args[0]) return { state, output: 'rm: missing operand' }
    const p = normalizePath(state.cwd, args[0])
    if (!state.fs[p]) return { state, output: `rm: cannot remove '${args[0]}': No such file` }
    if (p === '/' || p === HOME) return { state, output: 'rm: refusing to remove protected directory' }
    const copy = { ...state.fs }
    delete copy[p]
    return { state: { ...state, fs: copy }, output: '' }
  }

  if (cmd === 'chmod') {
    const mode = args[0]
    const target = args[1]
    if (!mode || !target) return { state, output: 'chmod: usage: chmod <octal> <file>' }
    const p = normalizePath(state.cwd, target)
    const node = state.fs[p]
    if (!node) return { state, output: `chmod: cannot access '${target}': No such file` }
    const map = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx']
    const sym = /^[0-7]{3}$/.test(mode)
      ? `${node.type === 'dir' ? 'd' : '-'}${map[Number(mode[0])]}${map[Number(mode[1])]}${map[Number(mode[2])]}`
      : node.mode
    return { state: { ...state, fs: { ...state.fs, [p]: { ...node, mode: sym } } }, output: `updated ${target} -> ${sym}` }
  }

  if (cmd === 'cat') {
    if (!args[0]) return { state, output: stdin ?? '' }
    const p = normalizePath(state.cwd, args[0])
    const node = state.fs[p]
    if (!node || node.type !== 'file') return { state, output: `cat: ${args[0]}: No such file` }
    return { state, output: node.content }
  }

  if (cmd === 'head' || cmd === 'tail') {
    let n = 10
    let fileArg: string | undefined
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-n' && args[i + 1]) {
        n = Math.max(1, Number(args[i + 1]) || 10)
        i++
      } else if (!args[i].startsWith('-')) {
        fileArg = args[i]
      }
    }
    let text = stdin ?? ''
    if (fileArg) {
      const p = normalizePath(state.cwd, fileArg)
      const node = state.fs[p]
      if (!node || node.type !== 'file') return { state, output: `${cmd}: ${fileArg}: No such file` }
      text = node.content
    }
    const lines = text.split('\n')
    return { state, output: (cmd === 'head' ? lines.slice(0, n) : lines.slice(-n)).join('\n') }
  }

  if (cmd === 'grep') {
    const insensitive = args.includes('-i')
    const rest = args.filter(a => a !== '-i')
    const pattern = rest[0]
    const fileArg = rest[1]
    if (!pattern) return { state, output: 'grep: usage: grep [-i] <pattern> [file]' }
    let text = stdin ?? ''
    if (fileArg) {
      const p = normalizePath(state.cwd, fileArg)
      const node = state.fs[p]
      if (!node || node.type !== 'file') return { state, output: `grep: ${fileArg}: No such file` }
      text = node.content
    }
    const needle = insensitive ? pattern.toLowerCase() : pattern
    const matched = text.split('\n').filter(line => (insensitive ? line.toLowerCase() : line).includes(needle))
    return { state, output: matched.join('\n') }
  }

  if (cmd === 'wc') {
    const linesOnly = args.includes('-l')
    const fileArg = args.find(a => !a.startsWith('-'))
    let text = stdin ?? ''
    if (fileArg) {
      const p = normalizePath(state.cwd, fileArg)
      const node = state.fs[p]
      if (!node || node.type !== 'file') return { state, output: `wc: ${fileArg}: No such file` }
      text = node.content
    }
    const lines = text ? text.split('\n').length : 0
    const words = text.trim() ? text.trim().split(/\s+/).length : 0
    return { state, output: linesOnly ? String(lines) : `${lines} ${words} ${text.length}` }
  }

  if (cmd === 'base64') {
    const decode = args.includes('-d')
    const val = args.filter(a => a !== '-d').join(' ') || stdin || ''
    try {
      const out = decode ? decodeURIComponent(escape(atob(val.trim()))) : btoa(unescape(encodeURIComponent(val)))
      return { state, output: out }
    } catch {
      return { state, output: 'base64: invalid input' }
    }
  }

  if (cmd === 'hex') return { state, output: hexDecode(args.join(' ') || stdin || '') }
  if (cmd === 'rot13') return { state, output: rot13Transform(args.join(' ') || stdin || '') }
  if (cmd === 'sha256') {
    try {
      return { state, output: await sha256Hex((args.join(' ') || stdin || '').trim()) }
    } catch {
      return { state, output: 'sha256: Web Crypto unavailable' }
    }
  }

  if (cmd === 'ai' || cmd === 'ask') {
    const prompt = args.join(' ').trim()
    if (!prompt) return { state, output: 'usage: ai <question or task>' }
    try {
      const apiBase = getApiBase().replace(/\/+$/, '')
      const res = await fetch(`${apiBase}/api/public/studio-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, terminalContext: `cwd=${state.cwd}` }),
      })
      const data = (await res.json().catch(() => ({}))) as { reply?: string }
      return { state, output: data.reply || 'SALTICOR AI could not respond right now.' }
    } catch {
      return { state, output: 'error: could not reach SALTICOR AI service.' }
    }
  }

  if (cmd === 'git') {
    const res = runGitCommand(args, state.cwd, state.fs)
    return { state: res.nextFs ? { ...state, fs: res.nextFs } : state, output: res.output }
  }

  if (cmd === 'node' || cmd === 'python' || cmd === 'python3' || cmd === 'gcc' || cmd === 'g++' || cmd === 'java') {
    const redirIdx = args.indexOf('<')
    let fileArg: string | undefined
    let stdinText = stdin ?? ''
    if (redirIdx !== -1) {
      fileArg = args.slice(0, redirIdx).find(a => !a.startsWith('-'))
      const inFile = args[redirIdx + 1]
      if (inFile) {
        const ip = normalizePath(state.cwd, inFile)
        const inNode = state.fs[ip]
        if (!inNode || inNode.type !== 'file') {
          return { state, output: `${cmd}: ${inFile}: No such input file` }
        }
        stdinText = inNode.content
      }
    } else {
      fileArg = args.find(a => !a.startsWith('-'))
    }
    if (!fileArg) return { state, output: `${cmd}: usage: ${cmd} <source-file> [< input.txt]` }
    const p = normalizePath(state.cwd, fileArg)
    const node = state.fs[p]
    if (!node || node.type !== 'file') return { state, output: `${cmd}: ${fileArg}: No such file` }

    const res =
      cmd === 'node'
        ? runJavaScriptCode(node.content)
        : cmd === 'python' || cmd === 'python3'
        ? await runPythonCode(node.content)
        : await runCompiledLanguage(cmd === 'gcc' ? 'c' : cmd === 'g++' ? 'cpp' : 'java', node.content, stdinText)

    const combined = [res.stdout, res.stderr].filter(Boolean).join(res.stdout && res.stderr ? '\n' : '')
    return { state, output: combined || (res.exitCode === 0 ? '(finished with no output)' : `Exited with code ${res.exitCode}`) }
  }

  return { state, output: `Command not found: ${cmd}. Type 'help' for available commands.` }
}

export async function runTerminalLine(
  rawLine: string,
  state: TerminalState,
): Promise<{ output: string; state: TerminalState; clear?: boolean }> {
  const line = rawLine.trim()
  if (!line) return { output: '', state }
  const nextState: TerminalState = { ...state, history: [...state.history.slice(-49), line] }
  const pipeIdx = line.indexOf('|')
  if (pipeIdx === -1) {
    return execSingle(line, nextState, null)
  }
  const left = line.slice(0, pipeIdx).trim()
  const right = line.slice(pipeIdx + 1).trim()
  const first = await execSingle(left, nextState, null)
  if (first.clear) return first
  return execSingle(right, first.state, first.output)
}

// Lightweight pure-TypeScript syntax highlighter & file-type badge helper (zero external deps)

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function wrap(cls: string, text: string): string {
  return `<span class="tok-${cls}">${escapeHtml(text)}</span>`
}

export type FileBadge = { label: string; color: string }

export function getFileBadge(filePath: string): FileBadge {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'html' || ext === 'htm') return { label: 'H', color: '#f97316' }
  if (ext === 'css') return { label: '#', color: '#38bdf8' }
  if (ext === 'js' || ext === 'mjs' || ext === 'cjs') return { label: 'JS', color: '#facc15' }
  if (ext === 'ts' || ext === 'tsx') return { label: 'TS', color: '#60a5fa' }
  if (ext === 'py') return { label: 'PY', color: '#34d399' }
  if (ext === 'c' || ext === 'h') return { label: 'C', color: '#22d3ee' }
  if (ext === 'cpp' || ext === 'hpp' || ext === 'cc') return { label: 'C+', color: '#06b6d4' }
  if (ext === 'java') return { label: 'J', color: '#fb7185' }
  if (ext === 'json') return { label: '{}', color: '#fbbf24' }
  return { label: '·', color: '#71717a' }
}

const JS_KW = /\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|try|catch|finally|throw|async|await|class|extends|import|export|from|default|typeof|instanceof|true|false|null|undefined)\b/
const PY_KW = /\b(def|class|return|if|elif|else|for|while|in|not|and|or|import|from|as|try|except|finally|raise|with|pass|break|continue|lambda|yield|True|False|None|global|nonlocal)\b/
const PY_BUILTIN = /\b(print|len|range|sum|min|max|int|str|float|list|dict|set|tuple|enumerate|zip|sorted|open|input|type)\b/
const CLANG_KW = /\b(if|else|for|while|do|switch|case|break|continue|return|struct|union|enum|typedef|const|static|extern|sizeof|public|private|protected|class|interface|extends|implements|new|this|super|try|catch|finally|throw|throws|using|namespace|true|false|null|nullptr)\b/
const CLANG_TYPE = /\b(int|char|short|long|float|double|void|bool|boolean|String|size_t|unsigned|signed|vector|auto|cout|cin|endl|printf|scanf|main|System)\b/

function highlightHtml(code: string): string {
  const re = /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z0-9-]+)|("[^"]*"|'[^']*')|(\b[a-zA-Z-:]+(?==))|(\/?>)/g
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code)) !== null) {
    out += escapeHtml(code.slice(last, m.index))
    if (m[1]) out += wrap('cmt', m[1])
    else if (m[2]) out += wrap('tag', m[2])
    else if (m[3]) out += wrap('str', m[3])
    else if (m[4]) out += wrap('attr', m[4])
    else if (m[5]) out += wrap('tag', m[5])
    last = re.lastIndex
  }
  return out + escapeHtml(code.slice(last))
}

function highlightCss(code: string): string {
  const re = /(\/\*[\s\S]*?\*\/)|(\b[a-z-]+(?=\s*:))|(#[0-9a-fA-F]{3,8}\b)|(\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms|fr)?\b)|("[^"]*"|'[^']*')|([.#]?[a-zA-Z][a-zA-Z0-9_-]*(?=\s*[,{]))/g
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code)) !== null) {
    out += escapeHtml(code.slice(last, m.index))
    if (m[1]) out += wrap('cmt', m[1])
    else if (m[2]) out += wrap('prop', m[2])
    else if (m[3]) out += wrap('color', m[3])
    else if (m[4]) out += wrap('num', m[4])
    else if (m[5]) out += wrap('str', m[5])
    else if (m[6]) out += wrap('sel', m[6])
    last = re.lastIndex
  }
  return out + escapeHtml(code.slice(last))
}

function highlightPython(code: string): string {
  const re = /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(@[a-zA-Z_][\w.]*)|(\b\d+(?:\.\d+)?\b)|(\b[a-zA-Z_]\w*\b)/gm
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code)) !== null) {
    out += escapeHtml(code.slice(last, m.index))
    if (m[1]) out += wrap('cmt', m[1])
    else if (m[2]) out += wrap('str', m[2])
    else if (m[3]) out += wrap('dec', m[3])
    else if (m[4]) out += wrap('num', m[4])
    else if (m[5]) {
      if (PY_KW.test(m[5])) out += wrap('kw', m[5])
      else if (PY_BUILTIN.test(m[5])) out += wrap('type', m[5])
      else out += escapeHtml(m[5])
    }
    last = re.lastIndex
  }
  return out + escapeHtml(code.slice(last))
}

function highlightJs(code: string): string {
  const re = /(\/\/.*$|\/\*[\s\S]*?\*\/)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d+(?:\.\d+)?\b)|(\b[a-zA-Z_$][\w$]*(?=\s*\())|(\b[a-zA-Z_$][\w$]*\b)/gm
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code)) !== null) {
    out += escapeHtml(code.slice(last, m.index))
    if (m[1]) out += wrap('cmt', m[1])
    else if (m[2]) out += wrap('str', m[2])
    else if (m[3]) out += wrap('num', m[3])
    else if (m[4]) out += JS_KW.test(m[4]) ? wrap('kw', m[4]) : wrap('fn', m[4])
    else if (m[5]) out += JS_KW.test(m[5]) ? wrap('kw', m[5]) : escapeHtml(m[5])
    last = re.lastIndex
  }
  return out + escapeHtml(code.slice(last))
}

function highlightCLang(code: string): string {
  const re = /(\/\/.*$|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(#[a-zA-Z]+|@[a-zA-Z]+)|(\b\d+(?:\.\d+)?\b)|(\b[a-zA-Z_]\w*\b)/gm
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(code)) !== null) {
    out += escapeHtml(code.slice(last, m.index))
    if (m[1]) out += wrap('cmt', m[1])
    else if (m[2]) out += wrap('str', m[2])
    else if (m[3]) out += wrap('dec', m[3])
    else if (m[4]) out += wrap('num', m[4])
    else if (m[5]) {
      if (CLANG_KW.test(m[5])) out += wrap('kw', m[5])
      else if (CLANG_TYPE.test(m[5])) out += wrap('type', m[5])
      else out += escapeHtml(m[5])
    }
    last = re.lastIndex
  }
  return out + escapeHtml(code.slice(last))
}

export function highlightCode(code: string, filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'html' || ext === 'htm') return highlightHtml(code)
  if (ext === 'css') return highlightCss(code)
  if (ext === 'py') return highlightPython(code)
  if (ext === 'js' || ext === 'mjs' || ext === 'cjs' || ext === 'ts' || ext === 'tsx' || ext === 'json') {
    return highlightJs(code)
  }
  if (ext === 'c' || ext === 'h' || ext === 'cpp' || ext === 'hpp' || ext === 'cc' || ext === 'java') {
    return highlightCLang(code)
  }
  return escapeHtml(code)
}

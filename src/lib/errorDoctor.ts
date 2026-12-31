export type DoctorDomain =
  | 'Auto-Detect'
  | 'Web Dev'
  | 'Cybersecurity'
  | 'C / Python / DSA'
  | 'SQL / Data'
  | 'Linux / Git / Cloud'

export type DoctorDiagnosis = {
  detectedDomain: Exclude<DoctorDomain, 'Auto-Detect'>
  category: string
  hint: string
  correctedCode: string
  explanation: string
}

export function diagnoseError(rawError: string, rawCode: string, domain: DoctorDomain = 'Auto-Detect'): DoctorDiagnosis {
  const err = rawError.trim()
  const code = rawCode.trim()
  const hay = `${err}\n${code}`.toLowerCase()

  // 1. SQL / Data
  if (
    domain === 'SQL / Data' ||
    (domain === 'Auto-Detect' && /\b(sql|syntax error at or near|having|group by|aggregate functions are not allowed in where|foreign key|column .* does not exist|ambiguous column)\b/i.test(hay))
  ) {
    if (/aggregate.*where|where.*count\s*\(|having/i.test(hay)) {
      return {
        detectedDomain: 'SQL / Data',
        category: 'SQL Grouping / HAVING Error',
        hint: 'Aggregate functions like COUNT(), SUM(), or AVG() cannot run inside WHERE because WHERE executes before GROUP BY.',
        correctedCode: `SELECT department, COUNT(*) AS total\nFROM learners\nGROUP BY department\nHAVING COUNT(*) >= 5;`,
        explanation: 'Move row-level filters into WHERE and aggregate conditions into HAVING right after GROUP BY.',
      }
    }
    return {
      detectedDomain: 'SQL / Data',
      category: 'SQL Syntax / Column Mismatch',
      hint: 'Check commas, table aliases in JOINs, single quotes around text values, and verify the column name matches the table schema.',
      correctedCode: `SELECT l.learner_id, e.score\nFROM learners l\nLEFT JOIN exams e ON l.id = e.learner_id\nWHERE l.status = 'active';`,
      explanation: 'Explicit table aliases (`l.`, `e.`) prevent ambiguous-column errors, and LEFT JOIN keeps parent rows even without matches.',
    }
  }

  // 2. Linux / Git / Cloud (check before generic chmod security note)
  if (
    domain === 'Linux / Git / Cloud' ||
    (domain === 'Auto-Detect' && /\b(permission denied|eacces|unprotected private key|merge conflict|detached head|non-fast-forward|docker|command not found|exit code|enoent|git )\b/i.test(hay))
  ) {
    if (/unprotected private key|permission denied.*ssh|chmod/i.test(hay)) {
      return {
        detectedDomain: 'Linux / Git / Cloud',
        category: 'Linux File Permissions',
        hint: 'SSH rejects private keys that are readable by group or other users. Restrict the key file to owner read/write only.',
        correctedCode: `chmod 600 ~/.ssh/id_ed25519`,
        explanation: 'Octal `600` (`-rw-------`) grants read/write strictly to your user account and satisfies OpenSSH security checks.',
      }
    }
    if (/merge conflict|non-fast-forward|detached head/i.test(hay)) {
      return {
        detectedDomain: 'Linux / Git / Cloud',
        category: 'Git Branch / Sync Conflict',
        hint: 'Your local branch diverged from remote or has unresolved `<<<<<<<` markers. Pull/rebase cleanly before pushing.',
        correctedCode: `git status\ngit pull --rebase origin main\n# Resolve conflict markers, then:\ngit add .\ngit rebase --continue`,
        explanation: 'Rebasing replays your local commits on top of the latest remote history and prevents accidental overwrites.',
      }
    }
    return {
      detectedDomain: 'Linux / Git / Cloud',
      category: 'Shell / Environment Path Error',
      hint: 'Check the exact file path (`pwd`, `ls -la`), missing executable permission (`chmod +x`), or missing `.env` binding.',
      correctedCode: `pwd && ls -la\nchmod +x script.sh\n./script.sh`,
      explanation: 'Confirming the working directory and executable bit resolves most ENOENT and permission errors.',
    }
  }

  // 3. Cybersecurity
  if (
    domain === 'Cybersecurity' ||
    (domain === 'Auto-Detect' && /\b(xss|innerhtml|sql injection|sqli|cors|csp|unsafe-inline|chmod 777|jwt|401 unauthorized|403 forbidden|phishing)\b/i.test(hay))
  ) {
    if (/innerhtml|xss/i.test(hay)) {
      return {
        detectedDomain: 'Cybersecurity',
        category: 'XSS / Unsafe DOM Sink',
        hint: 'Rendering untrusted input with innerHTML parses HTML and executes injected scripts. Use a plain-text DOM property instead.',
        correctedCode: `commentEl.textContent = userInput;`,
        explanation: '`textContent` treats input strictly as literal characters so `<script>` or event handlers can never execute.',
      }
    }
    return {
      detectedDomain: 'Cybersecurity',
      category: 'Security Header / Access Control',
      hint: 'Verify server-side auth checks, avoid wildcard `chmod 777` or `unsafe-inline`, and bind SQL inputs with `$1`/`?` placeholders.',
      correctedCode: `// Example: Parameterized query\nawait pool.query('SELECT id FROM users WHERE email = $1', [email]);`,
      explanation: 'Enforce least privilege, strict CSP, and parameterized queries on the server — never rely on client-side checks alone.',
    }
  }

  // 4. Web Dev (JS / React / CSS)
  if (
    domain === 'Web Dev' ||
    (domain === 'Auto-Detect' && /\b(cannot read properties of undefined|typeerror.*map|invalid hook call|rendered more hooks|each child in a list|unique "key"|react|useeffect|usestate|async|await|fetch|flexbox|css)\b/i.test(hay))
  ) {
    if (/cannot read properties of undefined|is not a function.*map/i.test(hay)) {
      return {
        detectedDomain: 'Web Dev',
        category: 'JS / React Undefined State',
        hint: 'A variable is `undefined` or `null` during the first render before async data arrives. Guard it with optional chaining or a default empty array.',
        correctedCode: `{(items ?? []).map(item => (\n  <div key={item.id}>{item.title}</div>\n))}`,
        explanation: 'Defaulting async lists to `[]` ensures `.map()` never crashes before the fetch resolves, and `key={item.id}` stabilizes rendering.',
      }
    }
    if (/hook/i.test(hay)) {
      return {
        detectedDomain: 'Web Dev',
        category: 'React Rules of Hooks Violation',
        hint: 'Never call `useState` / `useEffect` inside `if` blocks, loops, or after an early `return`. Move all hooks to the top of the component.',
        correctedCode: `function Profile({ user }) {\n  const [open, setOpen] = useState(false);\n  if (!user) return null;\n  return <button onClick={() => setOpen(!open)}>Toggle</button>;\n}`,
        explanation: 'React tracks hooks by call order across renders; unconditional top-level calls keep state aligned.',
      }
    }
    return {
      detectedDomain: 'Web Dev',
      category: 'React State / Async Handling',
      hint: 'Update state immutably (never `push()` directly), add `type="button"` to non-submit buttons in forms, and wrap `fetch` in `try/catch`.',
      correctedCode: `setItems(prev => [...prev, newItem]);\n// Always check res.ok inside async fetch handlers`,
      explanation: 'Creating a new array reference triggers a React re-render cleanly and prevents silent UI staleness.',
    }
  }

  // 5. C / Python / DSA (default fallback)
  if (/segmentation fault|segfault|core dumped|null pointer|free\(|malloc/i.test(hay)) {
    return {
      detectedDomain: 'C / Python / DSA',
      category: 'C Memory / Pointer Fault',
      hint: 'You likely dereferenced a `NULL`/uninitialized pointer or indexed past the end of an array. Check pointer validity and loop bounds (`< n`).',
      correctedCode: `int *buf = malloc(n * sizeof(int));\nif (!buf) return -1;\nfor (int i = 0; i < n; i++) buf[i] = i;\nfree(buf);`,
      explanation: 'Checking `malloc()` for `NULL`, stopping at `i < n`, and calling `free(buf)` eliminates segfaults and leaks.',
    }
  }
  if (/indexerror|indentationerror|keyerror|nonetype|typeerror.*python/i.test(hay)) {
    return {
      detectedDomain: 'C / Python / DSA',
      category: 'Python Runtime / Boundary Error',
      hint: 'Check 0-based list bounds (`len(arr) - 1`), consistent 4-space indentation, or use `dict.get(key, default)` when a key may be missing.',
      correctedCode: `if 0 <= idx < len(arr):\n    value = arr[idx]\nelse:\n    value = None`,
      explanation: 'Guarding indices and missing dict keys prevents sudden runtime crashes on edge-case inputs.',
    }
  }

  return {
    detectedDomain: domain === 'Auto-Detect' ? 'C / Python / DSA' : domain,
    category: 'Logic / Boundary / Syntax Check',
    hint: 'Isolate the smallest failing input, verify loop limits (`<` vs `<=`), check variable types, and log intermediate values step by step.',
    correctedCode: `// Verify base case and bounds before indexing:\nif (!arr || arr.length === 0) return null;\nfor (let i = 0; i < arr.length; i++) {\n  // process arr[i]\n}`,
    explanation: 'Most bugs collapse into three checks: empty/null input, off-by-one boundary, or unexpected data type.',
  }
}

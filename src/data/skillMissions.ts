export type MissionCategory =
  | 'SQL Lab'
  | 'Debugging Lab'
  | 'Security Lab'
  | 'Web Lab'
  | 'Logic / DSA Lab'
  | 'Project Mission'

export type MissionDifficulty = 'Beginner' | 'Intermediate' | 'Advanced'

export type SkillMission = {
  id: string
  category: MissionCategory
  domain: string
  difficulty: MissionDifficulty
  estimatedMin: number
  title: string
  goal: string
  starterCode: string
  language: string
  requiredPatterns: RegExp[]
  forbiddenPatterns?: RegExp[]
  hints: [string, string]
  hintHinglish: string
  hintOdia: string
  referenceSolution: string
}

export type EvaluationStatus = 'Correct (Verified)' | 'Partially Correct' | 'Incorrect'

export type EvaluationResult = {
  status: EvaluationStatus
  feedback: string
  passedCode: boolean
  passedExplanation: boolean
}

export const SKILL_MISSIONS: SkillMission[] = [
  // SQL Lab (3)
  {
    id: 'sql-01',
    category: 'SQL Lab',
    domain: 'Data & SQL',
    difficulty: 'Beginner',
    estimatedMin: 10,
    title: 'Fix Grouped Filter (WHERE vs HAVING)',
    goal: 'Fix this query so it filters departments with at least 5 learners.',
    starterCode: `SELECT department, COUNT(*) AS total\nFROM learners\nWHERE COUNT(*) >= 5\nGROUP BY department;`,
    language: 'sql',
    requiredPatterns: [/\bhaving\b/i, /\bgroup\s+by\b/i, /count\s*\(\s*\*\s*\)\s*>=\s*5/i],
    forbiddenPatterns: [/where\s+count\s*\(/i],
    hints: ['Aggregate functions like COUNT(*) cannot be used inside WHERE.', 'Move COUNT(*) >= 5 into a HAVING clause after GROUP BY.'],
    hintHinglish: 'WHERE ke andar COUNT(*) allowed nahi hai — GROUP BY ke baad HAVING use karo.',
    hintOdia: 'WHERE ଭିତରେ COUNT(*) କାମ କରେ ନାହିଁ — GROUP BY ପରେ HAVING ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `SELECT department, COUNT(*) AS total\nFROM learners\nGROUP BY department\nHAVING COUNT(*) >= 5;`,
  },
  {
    id: 'sql-02',
    category: 'SQL Lab',
    domain: 'Data & SQL',
    difficulty: 'Intermediate',
    estimatedMin: 15,
    title: 'Fix Parameterized SQL Injection Risk',
    goal: 'Convert the unsafe string-concatenated login query into a safe parameterized query ($1 or ?).',
    starterCode: `const sql = "SELECT id, name FROM users WHERE email = '" + email + "'";`,
    language: 'sql',
    requiredPatterns: [/\$1|\?|:\w+/i, /select\s+id/i],
    forbiddenPatterns: [/\+\s*email|\$\{\s*email\s*\}/i],
    hints: ['Never concatenate untrusted input directly inside quotes.', 'Use a bound placeholder like $1 or ? and pass [email] separately.'],
    hintHinglish: 'String concatenation hatao aur $1 ya ? placeholder lagao.',
    hintOdia: 'String concatenation ହଟାଇ $1 କିମ୍ବା ? placeholder ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `const sql = "SELECT id, name FROM users WHERE email = $1";\nconst params = [email];`,
  },
  {
    id: 'sql-03',
    category: 'SQL Lab',
    domain: 'Data & SQL',
    difficulty: 'Intermediate',
    estimatedMin: 12,
    title: 'Fix Missing Left Rows in JOIN',
    goal: 'Ensure ALL learners appear even if they have zero exam rows yet.',
    starterCode: `SELECT l.learner_id, e.score\nFROM learners l\nINNER JOIN exams e ON l.id = e.learner_id;`,
    language: 'sql',
    requiredPatterns: [/\bleft\s+(outer\s+)?join\b/i],
    forbiddenPatterns: [/\binner\s+join\b/i],
    hints: ['INNER JOIN drops learners who have no matching exam row.', 'Switch INNER JOIN to LEFT JOIN.'],
    hintHinglish: 'INNER JOIN bina exam wale learners ko hata deta hai — LEFT JOIN lagao.',
    hintOdia: 'ସବୁ learner ଦେଖିବା ପାଇଁ LEFT JOIN ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `SELECT l.learner_id, e.score\nFROM learners l\nLEFT JOIN exams e ON l.id = e.learner_id;`,
  },

  // Debugging Lab (3)
  {
    id: 'dbg-01',
    category: 'Debugging Lab',
    domain: 'Programming & DSA',
    difficulty: 'Beginner',
    estimatedMin: 10,
    title: 'Fix Off-By-One Array Loop',
    goal: 'Stop the out-of-bounds read by fixing the loop boundary.',
    starterCode: `let sum = 0;\nfor (let i = 0; i <= arr.length; i++) {\n  sum += arr[i];\n}`,
    language: 'js',
    requiredPatterns: [/i\s*<\s*arr\.length/i],
    forbiddenPatterns: [/i\s*<=\s*arr\.length/i],
    hints: ['Arrays are 0-indexed: valid indices are 0 through length - 1.', 'Replace <= with < inside the for-loop condition.'],
    hintHinglish: 'Array indices length - 1 tak hote hain, isliye `<=` ki jagah `<` lagao.',
    hintOdia: 'Loop condition ରେ `<=` ବଦଳରେ `<` ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `let sum = 0;\nfor (let i = 0; i < arr.length; i++) {\n  sum += arr[i];\n}`,
  },
  {
    id: 'dbg-02',
    category: 'Debugging Lab',
    domain: 'Programming & DSA',
    difficulty: 'Beginner',
    estimatedMin: 10,
    title: 'Fix Python Mutable Default Argument',
    goal: 'Avoid sharing the same list across function calls by defaulting to None.',
    starterCode: `def add_tag(tag, tags=[]):\n    tags.append(tag)\n    return tags`,
    language: 'python',
    requiredPatterns: [/tags\s*=\s*none/i, /if\s+tags\s+is\s+none/i],
    forbiddenPatterns: [/def\s+\w+\([^)]*tags\s*=\s*\[\s*\]/i],
    hints: ['Default lists in Python are evaluated once at function definition time.', 'Use tags=None and initialize tags = [] inside the function body.'],
    hintHinglish: 'Default parameter me `tags=None` lagao aur function ke andar `if tags is None: tags = []` karo.',
    hintOdia: '`tags=None` ବ୍ୟବହାର କରି function ଭିତରେ `tags = []` initialize କରନ୍ତୁ।',
    referenceSolution: `def add_tag(tag, tags=None):\n    if tags is None:\n        tags = []\n    tags.append(tag)\n    return tags`,
  },
  {
    id: 'dbg-03',
    category: 'Debugging Lab',
    domain: 'Programming & DSA',
    difficulty: 'Intermediate',
    estimatedMin: 12,
    title: 'Fix C Memory Leak',
    goal: 'Free dynamically allocated heap memory before returning from the function.',
    starterCode: `int *buf = malloc(10 * sizeof(int));\nif (!buf) return -1;\nprocess(buf);\nreturn 0;`,
    language: 'c',
    requiredPatterns: [/free\s*\(\s*buf\s*\)/i],
    hints: ['Every successful malloc() must be paired with free().', 'Call free(buf); right after process(buf);.'],
    hintHinglish: 'Return karne se pehle `free(buf);` call karo taaki memory leak na ho.',
    hintOdia: 'Return ପୂର୍ବରୁ `free(buf);` call କରନ୍ତୁ।',
    referenceSolution: `int *buf = malloc(10 * sizeof(int));\nif (!buf) return -1;\nprocess(buf);\nfree(buf);\nreturn 0;`,
  },

  // Security Lab (3)
  {
    id: 'sec-01',
    category: 'Security Lab',
    domain: 'Cybersecurity',
    difficulty: 'Beginner',
    estimatedMin: 12,
    title: 'Lock Down Exposed SSH Private Key',
    goal: 'Fix overly permissive SSH private key permissions so only the owner can read/write.',
    starterCode: `chmod 777 ~/.ssh/id_ed25519`,
    language: 'bash',
    requiredPatterns: [/chmod\s+600\b/i],
    forbiddenPatterns: [/chmod\s+777\b/i],
    hints: ['777 grants read/write/execute to every user on the system.', 'Use octal 600 (owner read/write only).'],
    hintHinglish: '`chmod 777` sabko access deta hai — SSH key ke liye `chmod 600` lagao.',
    hintOdia: 'SSH private key ପାଇଁ `chmod 600` ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `chmod 600 ~/.ssh/id_ed25519`,
  },
  {
    id: 'sec-02',
    category: 'Security Lab',
    domain: 'Cybersecurity',
    difficulty: 'Intermediate',
    estimatedMin: 15,
    title: 'Remove Unsafe XSS DOM Sink',
    goal: 'Replace innerHTML with textContent when rendering untrusted user comments.',
    starterCode: `commentEl.innerHTML = userInput;`,
    language: 'js',
    requiredPatterns: [/\.textContent\s*=\s*userInput/i],
    forbiddenPatterns: [/\.innerHTML\s*=/i],
    hints: ['innerHTML parses HTML and executes injected scripts.', 'Use textContent to render plain text safely.'],
    hintHinglish: '`innerHTML` se XSS hota hai — plain text ke liye `textContent` use karo.',
    hintOdia: 'XSS ରୋକିବାକୁ `innerHTML` ବଦଳରେ `textContent` ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `commentEl.textContent = userInput;`,
  },
  {
    id: 'sec-03',
    category: 'Security Lab',
    domain: 'Cybersecurity',
    difficulty: 'Advanced',
    estimatedMin: 15,
    title: 'Harden Content-Security-Policy Header',
    goal: 'Remove unsafe-inline from script-src to block inline script injection.',
    starterCode: `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'`,
    language: 'http',
    requiredPatterns: [/script-src\s+'self'/i],
    forbiddenPatterns: [/unsafe-inline/i],
    hints: ['unsafe-inline disables the primary XSS protection of CSP.', 'Delete \'unsafe-inline\' from script-src.'],
    hintHinglish: 'script-src se `\'unsafe-inline\'` hata do taaki injected scripts run na hon.',
    hintOdia: '`script-src` ରୁ `\'unsafe-inline\'` ହଟାଇ ଦିଅନ୍ତୁ।',
    referenceSolution: `Content-Security-Policy: default-src 'self'; script-src 'self'`,
  },

  // Web Lab (3)
  {
    id: 'web-01',
    category: 'Web Lab',
    domain: 'Web Development',
    difficulty: 'Beginner',
    estimatedMin: 10,
    title: 'Fix Missing Button Type Inside Form',
    goal: 'Prevent this secondary helper button from accidentally submitting the form.',
    starterCode: `<form onSubmit={handleSave}>\n  <button onClick={openHint}>Show Hint</button>\n</form>`,
    language: 'tsx',
    requiredPatterns: [/type\s*=\s*["']button["']/i],
    hints: ['Buttons inside <form> default to type="submit".', 'Add type="button" explicitly to the Show Hint button.'],
    hintHinglish: 'Form ke andar non-submit button pe hamesha `type="button"` lagao.',
    hintOdia: 'Form ଭିତରେ helper button ରେ `type="button"` ଦିଅନ୍ତୁ।',
    referenceSolution: `<form onSubmit={handleSave}>\n  <button type="button" onClick={openHint}>Show Hint</button>\n</form>`,
  },
  {
    id: 'web-02',
    category: 'Web Lab',
    domain: 'Web Development',
    difficulty: 'Intermediate',
    estimatedMin: 12,
    title: 'Fix React State Mutation Bug',
    goal: 'Append the new item immutably so React detects the state update.',
    starterCode: `items.push(newItem);\nsetItems(items);`,
    language: 'tsx',
    requiredPatterns: [/setItems\s*\(\s*(?:\(?\s*\w+\s*\)?\s*=>\s*)?\[\s*\.\.\.\w+\s*,\s*newItem\s*\]\s*\)/i],
    forbiddenPatterns: [/items\.push\s*\(/i],
    hints: ['Mutating the existing array keeps the same object reference.', 'Return a brand-new array using spread syntax: [...items, newItem].'],
    hintHinglish: '`items.push` state reference nahi badalta — `setItems(prev => [...prev, newItem])` use karo.',
    hintOdia: 'State update ପାଇଁ `[...prev, newItem]` ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `setItems(prev => [...prev, newItem]);`,
  },
  {
    id: 'web-03',
    category: 'Web Lab',
    domain: 'Web Development',
    difficulty: 'Intermediate',
    estimatedMin: 12,
    title: 'Add Accessible Image Alt & Lazy Loading',
    goal: 'Improve accessibility and mobile load speed on this portfolio image.',
    starterCode: `<img src="/assets/project.jpg" />`,
    language: 'html',
    requiredPatterns: [/alt\s*=\s*["'][^"']{3,}["']/i, /loading\s*=\s*["']lazy["']/i],
    hints: ['Every informative image needs a descriptive alt attribute.', 'Add loading="lazy" for below-the-fold performance.'],
    hintHinglish: 'Descriptive `alt="..."` aur `loading="lazy"` dono add karo.',
    hintOdia: 'Descriptive `alt` ଏବଂ `loading="lazy"` ଯୋଡନ୍ତୁ।',
    referenceSolution: `<img src="/assets/project.jpg" alt="Student project dashboard preview" loading="lazy" />`,
  },

  // Logic / DSA Lab (3)
  {
    id: 'dsa-01',
    category: 'Logic / DSA Lab',
    domain: 'Programming & DSA',
    difficulty: 'Intermediate',
    estimatedMin: 15,
    title: 'Fix Binary Search Midpoint Overflow',
    goal: 'Write the overflow-safe midpoint formula inside binary search.',
    starterCode: `int mid = (low + high) / 2;`,
    language: 'c',
    requiredPatterns: [/low\s*\+\s*\(\s*high\s*-\s*low\s*\)\s*\/\s*2/i],
    forbiddenPatterns: [/\(\s*low\s*\+\s*high\s*\)\s*\/\s*2/i],
    hints: ['(low + high) can overflow a 32-bit signed integer when both are large.', 'Compute the offset first: low + (high - low) / 2.'],
    hintHinglish: 'Overflow se bachne ke liye `low + (high - low) / 2` likho.',
    hintOdia: 'Integer overflow ରୋକିବାକୁ `low + (high - low) / 2` ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `int mid = low + (high - low) / 2;`,
  },
  {
    id: 'dsa-02',
    category: 'Logic / DSA Lab',
    domain: 'Programming & DSA',
    difficulty: 'Intermediate',
    estimatedMin: 15,
    title: 'Optimize Duplicate Check from O(n²) to O(n)',
    goal: 'Replace nested loops with a Set lookup to detect duplicates in linear time.',
    starterCode: `for (let i = 0; i < arr.length; i++) {\n  for (let j = i + 1; j < arr.length; j++) {\n    if (arr[i] === arr[j]) return true;\n  }\n}\nreturn false;`,
    language: 'js',
    requiredPatterns: [/new\s+Set\s*\(/i],
    hints: ['A JavaScript Set stores unique elements with O(1) average lookup.', 'Compare new Set(arr).size !== arr.length.'],
    hintHinglish: '`new Set(arr).size !== arr.length` se O(n) me duplicate check ho jaata hai.',
    hintOdia: 'O(n) duplicate check ପାଇଁ `new Set(arr)` ବ୍ୟବହାର କରନ୍ତୁ।',
    referenceSolution: `return new Set(arr).size !== arr.length;`,
  },
  {
    id: 'dsa-03',
    category: 'Logic / DSA Lab',
    domain: 'Programming & DSA',
    difficulty: 'Advanced',
    estimatedMin: 15,
    title: 'Fix Recursion Base Case (Stack Overflow)',
    goal: 'Add the missing base case so factorial stops cleanly at n <= 1.',
    starterCode: `function factorial(n) {\n  return n * factorial(n - 1);\n}`,
    language: 'js',
    requiredPatterns: [/if\s*\(\s*n\s*<=\s*1\s*\)\s*return\s+1/i],
    hints: ['Every recursive function needs a termination condition.', 'Return 1 when n <= 1.'],
    hintHinglish: '`if (n <= 1) return 1;` add karo warna stack overflow aa jayega.',
    hintOdia: 'Base case `if (n <= 1) return 1;` ଯୋଡନ୍ତୁ।',
    referenceSolution: `function factorial(n) {\n  if (n <= 1) return 1;\n  return n * factorial(n - 1);\n}`,
  },

  // Project Mission (3)
  {
    id: 'prj-01',
    category: 'Project Mission',
    domain: 'Projects & Deploy',
    difficulty: 'Beginner',
    estimatedMin: 20,
    title: 'Ship Safe .gitignore Rules',
    goal: 'Ensure local secrets and dependency folders are excluded from Git.',
    starterCode: `dist/\n*.log`,
    language: 'text',
    requiredPatterns: [/\.env/i, /node_modules/i],
    hints: ['Always ignore environment secret files (.env).', 'Exclude node_modules/ so your repo stays lean.'],
    hintHinglish: '`.gitignore` me `.env` aur `node_modules/` zaroor add karo.',
    hintOdia: '`.gitignore` ରେ `.env` ଏବଂ `node_modules/` ଯୋଡନ୍ତୁ।',
    referenceSolution: `dist/\n*.log\n.env\n.env.*\nnode_modules/`,
  },
  {
    id: 'prj-02',
    category: 'Project Mission',
    domain: 'Projects & Deploy',
    difficulty: 'Intermediate',
    estimatedMin: 20,
    title: 'Add HTTPS & Input Check in API Route',
    goal: 'Validate user URLs so only https:// links are accepted (block javascript: and http://).',
    starterCode: `if (!url) return false;\nreturn true;`,
    language: 'js',
    requiredPatterns: [/\^https:\\\/\\\//i, /startsWith\s*\(\s*['"]https:\/\//i],
    hints: ['Check that the trimmed string begins strictly with https://.', 'Use /^https:\\/\\//i.test(url.trim()) or url.trim().startsWith("https://").'],
    hintHinglish: 'Check lagao ki URL `https://` se hi start ho (`startsWith("https://")`).',
    hintOdia: 'URL `https://` ରେ ଆରମ୍ଭ ହେଉଛି କି ନାହିଁ ଯାଞ୍ଚ କରନ୍ତୁ।',
    referenceSolution: `return /^https:\\/\\/[^\\s]+$/i.test(url.trim());`,
  },
  {
    id: 'prj-03',
    category: 'Project Mission',
    domain: 'Projects & Deploy',
    difficulty: 'Advanced',
    estimatedMin: 25,
    title: 'Add Environment-Safe Worker Config Check',
    goal: 'Guard a Cloudflare Worker handler when an API key binding is missing without leaking it.',
    starterCode: `const res = await callAiService(env.AI_TOKEN);`,
    language: 'ts',
    requiredPatterns: [/if\s*\(\s*!\s*env\./i, /503|fallback/i],
    hints: ['Check if the binding exists before calling the upstream API.', 'Return a safe 503 or fallback message without printing the key.'],
    hintHinglish: 'API call se pehle `if (!env.KEY)` check lagao aur safe 503/fallback return karo.',
    hintOdia: 'API call ପୂର୍ବରୁ key check କରି safe fallback return କରନ୍ତୁ।',
    referenceSolution: `if (!env.AI_TOKEN?.trim()) return json({ ok: false, error: 'AI unavailable' }, 503);\nconst res = await callAiService(env.AI_TOKEN);`,
  },
]

export function evaluateSkillMission(
  mission: SkillMission,
  codeInput: string,
  explanationInput: string,
): EvaluationResult {
  const code = codeInput.trim()
  const explanation = explanationInput.trim()

  const hasForbidden = (mission.forbiddenPatterns ?? []).some(re => re.test(code))
  const matchedRequired = mission.requiredPatterns.filter(re => re.test(code)).length
  const passedCode = !hasForbidden && matchedRequired === mission.requiredPatterns.length
  const passedExplanation = explanation.length >= 20

  if (passedCode && passedExplanation) {
    return {
      status: 'Correct (Verified)',
      feedback: 'Verified! Your fix passes all pattern checks and your explanation clearly justifies why it works.',
      passedCode: true,
      passedExplanation: true,
    }
  }

  if (passedCode && !passedExplanation) {
    return {
      status: 'Partially Correct',
      feedback: 'Your code fix looks right! Add a brief explanation (at least 20 characters) describing why this fix works to earn Verified status.',
      passedCode: true,
      passedExplanation: false,
    }
  }

  if (hasForbidden) {
    return {
      status: 'Incorrect',
      feedback: 'The vulnerable or broken pattern is still present in your code. Remove it and check Hint 1 if needed.',
      passedCode: false,
      passedExplanation,
    }
  }

  if (matchedRequired > 0) {
    return {
      status: 'Partially Correct',
      feedback: `Good start (${matchedRequired}/${mission.requiredPatterns.length} checks passed). Complete the remaining fix and explain why it works.`,
      passedCode: false,
      passedExplanation,
    }
  }

  return {
    status: 'Incorrect',
    feedback: 'Your submission does not yet match the required fix. Review the goal and try Hint 1.',
    passedCode: false,
    passedExplanation,
  }
}

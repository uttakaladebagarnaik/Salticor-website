// SALTICOR — Curated Strictly On-Topic Day-1 Beginner Question Bank
// Each sub-track contains EXACTLY 10 questions: 8 MCQ + 1 Theory + 1 Terminal.
// Answers/rubrics stay strictly server-side; getSanitizedQuestionBank() returns ONLY sanitized prompts & shuffled options.

type BankItem =
  | { t: 'mcq'; q: string; opts: [string, string, string, string] }
  | { t: 'theory'; q: string }
  | { t: 'terminal'; q: string; prompt: string; kind: 'linux' | 'sql' | 'python' | 'js' }

const CURATED_BANK: Record<string, BankItem[]> = {
  python: [
    { t: 'mcq', q: 'Which function prints text to the screen in Python?', opts: ['print()', 'echo()', 'show()', 'write()'] },
    { t: 'mcq', q: 'Which symbol starts a single-line comment in Python?', opts: ['#', '//', '<!--', '--'] },
    { t: 'mcq', q: 'What does print(2 + 3) display in Python?', opts: ['5', '23', '2 + 3', 'Error'] },
    { t: 'mcq', q: 'Which keyword defines a function in Python?', opts: ['def', 'func', 'function', 'make'] },
    { t: 'mcq', q: 'What file extension do Python scripts use?', opts: ['.py', '.pt', '.python', '.ps'] },
    { t: 'mcq', q: 'Which data type stores whole numbers in Python?', opts: ['int', 'str', 'bool', 'list'] },
    { t: 'mcq', q: 'Which brackets create a list in Python?', opts: ['[]', '{}', '()', '<>'] },
    { t: 'mcq', q: 'Which keyword checks a condition in Python?', opts: ['if', 'when', 'check', 'cond'] },
    { t: 'theory', q: 'In one or two simple sentences, what is a variable in Python?' },
    { t: 'terminal', q: 'Write a single Python line to print "Hello Python".', prompt: '>>>', kind: 'python' },
  ],
  java: [
    { t: 'mcq', q: 'Which symbol ends most statements in Java?', opts: [';', ':', '.', ','] },
    { t: 'mcq', q: 'Which keyword defines a class in Java?', opts: ['class', 'def', 'struct', 'object'] },
    { t: 'mcq', q: 'Which method is the starting point of a Java program?', opts: ['main()', 'start()', 'run()', 'init()'] },
    { t: 'mcq', q: 'Which data type stores a whole number in Java?', opts: ['int', 'String', 'boolean', 'char'] },
    { t: 'mcq', q: 'What file extension do Java source files use?', opts: ['.java', '.jv', '.class', '.js'] },
    { t: 'mcq', q: 'Which type stores true or false values in Java?', opts: ['boolean', 'int', 'double', 'text'] },
    { t: 'mcq', q: 'Which symbol starts a single-line comment in Java?', opts: ['//', '#', '--', '<!--'] },
    { t: 'mcq', q: 'What does System.out.println("Hi"); print?', opts: ['Hi', 'println', 'out', 'Error'] },
    { t: 'theory', q: 'In one or two simple sentences, what is a class in Java?' },
    { t: 'terminal', q: 'Write a simple Java print statement or command to show "Hello Java".', prompt: 'salticor@exam:~$', kind: 'js' },
  ],
  c: [
    { t: 'mcq', q: 'Which function prints output to the screen in C?', opts: ['printf()', 'print()', 'console.log()', 'echo()'] },
    { t: 'mcq', q: 'Which header file is needed for printf() in C?', opts: ['stdio.h', 'math.h', 'string.h', 'time.h'] },
    { t: 'mcq', q: 'Which symbol ends statements in C?', opts: [';', ':', '.', '#'] },
    { t: 'mcq', q: 'What file extension do C source files use?', opts: ['.c', '.cpp', '.cc', '.h'] },
    { t: 'mcq', q: 'Which data type stores a single character in C?', opts: ['char', 'int', 'float', 'void'] },
    { t: 'mcq', q: 'Which function is the entry point of every C program?', opts: ['main()', 'start()', 'begin()', 'first()'] },
    { t: 'mcq', q: 'Which symbol starts a single-line comment in C?', opts: ['//', '#', '--', '%'] },
    { t: 'mcq', q: 'Which format specifier prints an integer in printf()?', opts: ['%d', '%s', '%c', '%f'] },
    { t: 'theory', q: 'In one or two simple sentences, what is a loop used for in C?' },
    { t: 'terminal', q: 'Type a single Linux command to list files in the current directory.', prompt: 'salticor@exam:~$', kind: 'linux' },
  ],
  'c++': [
    { t: 'mcq', q: 'Which object prints text to the screen in C++?', opts: ['cout', 'printf', 'print', 'display'] },
    { t: 'mcq', q: 'Which header file provides cout in C++?', opts: ['iostream', 'stdio.h', 'vector', 'string'] },
    { t: 'mcq', q: 'What file extension do C++ source files commonly use?', opts: ['.cpp', '.c', '.cs', '.java'] },
    { t: 'mcq', q: 'Which operator is used with cout to print output?', opts: ['<<', '>>', '==', '&&'] },
    { t: 'mcq', q: 'Which symbol starts a single-line comment in C++?', opts: ['//', '#', '--', '<!--'] },
    { t: 'mcq', q: 'Which data type stores decimal numbers in C++?', opts: ['double', 'int', 'char', 'bool'] },
    { t: 'mcq', q: 'Which function is the entry point of a C++ program?', opts: ['main()', 'run()', 'start()', 'app()'] },
    { t: 'mcq', q: 'Which symbol ends most statements in C++?', opts: [';', ':', '.', ','] },
    { t: 'theory', q: 'In one or two simple sentences, what is a variable in C++?' },
    { t: 'terminal', q: 'Type a single Linux command to check the current working directory.', prompt: 'salticor@exam:~$', kind: 'linux' },
  ],
  'html & css': [
    { t: 'mcq', q: 'What does HTML stand for?', opts: ['HyperText Markup Language', 'HighText Machine Language', 'Home Tool Markup List', 'Hyper Tool Main Link'] },
    { t: 'mcq', q: 'What does CSS stand for?', opts: ['Cascading Style Sheets', 'Computer Style System', 'Creative Simple Sheets', 'Color Style Script'] },
    { t: 'mcq', q: 'Which HTML tag creates the largest heading?', opts: ['<h1>', '<h6>', '<p>', '<head>'] },
    { t: 'mcq', q: 'Which HTML tag creates a paragraph?', opts: ['<p>', '<br>', '<a>', '<div>'] },
    { t: 'mcq', q: 'Which HTML tag creates a clickable link?', opts: ['<a>', '<link>', '<p>', '<img>'] },
    { t: 'mcq', q: 'Which CSS property changes text color?', opts: ['color', 'font-size', 'background', 'margin'] },
    { t: 'mcq', q: 'Which HTML tag displays an image?', opts: ['<img>', '<pic>', '<photo>', '<src>'] },
    { t: 'mcq', q: 'Which CSS property changes the size of text?', opts: ['font-size', 'color', 'border', 'padding'] },
    { t: 'theory', q: 'In one or two simple sentences, what is the difference between HTML and CSS?' },
    { t: 'terminal', q: 'Write console.log("Hello Web") in the simulated console.', prompt: 'salticor@exam:~$', kind: 'js' },
  ],
  'javascript / typescript': [
    { t: 'mcq', q: 'Which function prints a message to the browser console?', opts: ['console.log()', 'print()', 'echo()', 'show()'] },
    { t: 'mcq', q: 'Which keyword declares a constant value in JavaScript?', opts: ['const', 'var_const', 'fixed', 'static'] },
    { t: 'mcq', q: 'Which keyword declares a block-scoped variable in JavaScript?', opts: ['let', 'dim', 'def', 'val'] },
    { t: 'mcq', q: 'Which symbol starts a single-line comment in JavaScript?', opts: ['//', '#', '--', '<!--'] },
    { t: 'mcq', q: 'What file extension do TypeScript files use?', opts: ['.ts', '.js', '.txt', '.py'] },
    { t: 'mcq', q: 'What does typeof "hello" return in JavaScript?', opts: ['"string"', '"number"', '"boolean"', '"text"'] },
    { t: 'mcq', q: 'Which brackets create an array in JavaScript?', opts: ['[]', '{}', '()', '<>'] },
    { t: 'mcq', q: 'What does console.log(2 + 2) output?', opts: ['4', '22', '2 + 2', 'undefined'] },
    { t: 'theory', q: 'In one or two simple sentences, why do developers use JavaScript on websites?' },
    { t: 'terminal', q: 'Write console.log("Hello JS") inside the console.', prompt: 'salticor@exam:~$', kind: 'js' },
  ],
  sql: [
    { t: 'mcq', q: 'What does SQL stand for?', opts: ['Structured Query Language', 'Simple Question List', 'System Query Link', 'Standard Quick Logic'] },
    { t: 'mcq', q: 'Which SQL keyword reads data from a table?', opts: ['SELECT', 'INSERT', 'DELETE', 'UPDATE'] },
    { t: 'mcq', q: 'Which SQL clause filters rows based on a condition?', opts: ['WHERE', 'ORDER', 'LIMIT', 'TABLE'] },
    { t: 'mcq', q: 'Which SQL keyword adds a new row to a table?', opts: ['INSERT', 'SELECT', 'SHOW', 'DROP'] },
    { t: 'mcq', q: 'Which SQL keyword sorts query results?', opts: ['ORDER BY', 'WHERE', 'FROM', 'INTO'] },
    { t: 'mcq', q: 'Which symbol selects all columns in a SELECT query?', opts: ['*', '#', '@', '%'] },
    { t: 'mcq', q: 'Which SQL keyword modifies existing data in a table?', opts: ['UPDATE', 'SELECT', 'CREATE', 'FROM'] },
    { t: 'mcq', q: 'Which SQL clause specifies which table to read from?', opts: ['FROM', 'WHERE', 'SET', 'VALUES'] },
    { t: 'theory', q: 'In one or two simple sentences, what is a database table?' },
    { t: 'terminal', q: 'Write a SQL query to select all columns from the learners table.', prompt: 'sql>', kind: 'sql' },
  ],
  'networking basics': [
    { t: 'mcq', q: 'What does IP stand for in networking?', opts: ['Internet Protocol', 'Internal Program', 'Input Port', 'Instant Ping'] },
    { t: 'mcq', q: 'What does LAN stand for?', opts: ['Local Area Network', 'Large Access Node', 'Link Area Number', 'Long Array Net'] },
    { t: 'mcq', q: 'Which device connects different networks together?', opts: ['Router', 'Keyboard', 'Monitor', 'Speaker'] },
    { t: 'mcq', q: 'What does DNS translate domain names into?', opts: ['IP addresses', 'Passwords', 'Emails', 'Images'] },
    { t: 'mcq', q: 'Which protocol secures web traffic with encryption?', opts: ['HTTPS', 'HTTP', 'FTP', 'Telnet'] },
    { t: 'mcq', q: 'What does URL stand for?', opts: ['Uniform Resource Locator', 'Universal Read Link', 'User Request Line', 'Unique Route List'] },
    { t: 'mcq', q: 'Which tool checks if a host is reachable?', opts: ['ping', 'ls', 'pwd', 'mkdir'] },
    { t: 'mcq', q: 'What does Wi-Fi allow devices to connect to?', opts: ['A wireless network', 'A printer cable only', 'A CPU socket', 'A battery'] },
    { t: 'theory', q: 'In one or two simple sentences, what does an IP address do?' },
    { t: 'terminal', q: 'Run a single Linux command to show the current user.', prompt: 'salticor@exam:~$', kind: 'linux' },
  ],
  'linux cli': [
    { t: 'mcq', q: 'Which command lists files in the current directory?', opts: ['ls', 'pwd', 'cd', 'whoami'] },
    { t: 'mcq', q: 'Which command prints the current working directory?', opts: ['pwd', 'ls', 'cat', 'rm'] },
    { t: 'mcq', q: 'Which command shows the current logged-in username?', opts: ['whoami', 'echo', 'touch', 'cp'] },
    { t: 'mcq', q: 'Which command changes the current directory?', opts: ['cd', 'ls', 'pwd', 'mv'] },
    { t: 'mcq', q: 'Which command creates a new folder in Linux?', opts: ['mkdir', 'rmdir', 'cat', 'echo'] },
    { t: 'mcq', q: 'Which command displays text inside a small file?', opts: ['cat', 'cd', 'pwd', 'ls'] },
    { t: 'mcq', q: 'Which command clears the terminal screen?', opts: ['clear', 'clean', 'wipe', 'resetdir'] },
    { t: 'mcq', q: 'Which command prints text back to the terminal?', opts: ['echo', 'pwd', 'cd', 'who'] },
    { t: 'theory', q: 'In one or two simple sentences, what is the Linux terminal used for?' },
    { t: 'terminal', q: 'Type a single command to list all files in the current directory.', prompt: 'salticor@exam:~$', kind: 'linux' },
  ],
}

export function getSanitizedQuestionBank(subtrack: string, shuffle: <T>(arr: T[]) => T[]) {
  const key = (subtrack || '').trim().toLowerCase()
  const rows = CURATED_BANK[key]
  if (!rows) return []
  const slug = key.replace(/[^a-z0-9]/g, '')
  // Assign stable IDs from the canonical array index BEFORE shuffling so grading always maps IDs accurately!
  const withIds = rows.map((r, origIdx) => ({ r, id: `bank-${slug}-${origIdx}` }))
  return shuffle(withIds).map(({ r, id }) => {
    if (r.t === 'mcq') {
      return { id, question_type: 'mcq' as const, question_text: r.q, shuffled_options: shuffle([...r.opts]) }
    }
    if (r.t === 'terminal') {
      return { id, question_type: 'terminal' as const, question_text: r.q, terminal_prompt: r.prompt, sandbox_kind: r.kind }
    }
    return { id, question_type: 'theory' as const, question_text: r.q }
  })
}

const THEORY_KEYWORDS: Record<string, string[]> = {
  python: ['store', 'value', 'data', 'name', 'hold', 'container', 'memory', 'assign', 'number', 'text', 'variable'],
  java: ['blueprint', 'template', 'object', 'method', 'field', 'data', 'group', 'define', 'code', 'class'],
  c: ['repeat', 'multiple', 'times', 'condition', 'iterate', 'block', 'again', 'code', 'loop', 'run'],
  'c++': ['store', 'value', 'data', 'name', 'hold', 'container', 'memory', 'assign', 'variable'],
  'html & css': ['structure', 'content', 'style', 'design', 'color', 'layout', 'look', 'page', 'appearance', 'html', 'css'],
  'javascript / typescript': ['interactive', 'dynamic', 'click', 'behavior', 'logic', 'browser', 'user', 'web', 'page', 'website', 'animation'],
  sql: ['row', 'column', 'data', 'record', 'store', 'grid', 'structured', 'database', 'table'],
  'networking basics': ['identify', 'address', 'device', 'network', 'computer', 'locate', 'communicate', 'unique', 'internet', 'ip'],
  'linux cli': ['command', 'control', 'file', 'folder', 'system', 'type', 'text', 'run', 'manage', 'terminal', 'shell', 'os'],
}

const TERMINAL_PATTERNS: Record<string, string[]> = {
  python: ['print', 'hello'],
  java: ['println', 'print', 'hello'],
  c: ['ls'],
  'c++': ['pwd'],
  'html & css': ['console.log', 'hello'],
  'javascript / typescript': ['console.log', 'hello'],
  sql: ['select', 'from', 'learners'],
  'networking basics': ['whoami'],
  'linux cli': ['ls'],
}

export type QuestionReviewItem = {
  question_id: string
  question_text: string
  question_type: 'mcq' | 'theory' | 'terminal'
  your_answer: string
  is_correct: boolean
  status_label: 'CORRECT' | 'INCORRECT'
}

export type GradedQuestionBankResult = {
  score_percent: number
  correct_count: number
  total_questions: number
  passed: boolean
  review: QuestionReviewItem[]
}

export function gradeQuestionBankSubmission(
  subtrack: string,
  answers: Record<string, string>,
  questionIds: string[],
): GradedQuestionBankResult {
  const key = (subtrack || '').trim().toLowerCase()
  const rows = CURATED_BANK[key]
  if (!rows || rows.length === 0) {
    return { score_percent: 0, correct_count: 0, total_questions: 0, passed: false, review: [] }
  }

  const slug = key.replace(/[^a-z0-9]/g, '')
  const prefix = `bank-${slug}-`
  const byId = new Map<string, BankItem>()
  rows.forEach((r, i) => {
    byId.set(`${prefix}${i}`, r)
  })

  const idsToGrade = questionIds.length > 0 ? questionIds : Array.from(byId.keys())
  let correct = 0
  let total = 0
  const review: QuestionReviewItem[] = []

  for (const id of idsToGrade) {
    const item = byId.get(id)
    if (!item) continue
    total += 1
    const rawAns = String(answers[id] ?? '').trim()
    const normAns = rawAns.toLowerCase().replace(/\s+/g, ' ').replace(/;+$/, '').trim()
    let isCorrect = false

    if (rawAns) {
      if (item.t === 'mcq') {
        // In CURATED_BANK, opts[0] is strictly the server-side canonical correct answer.
        const expectedText = item.opts[0].trim().toLowerCase().replace(/\s+/g, ' ')
        isCorrect = rawAns.toLowerCase().replace(/\s+/g, ' ') === expectedText
      } else if (item.t === 'theory') {
        const kws = THEORY_KEYWORDS[key] ?? ['data', 'code', 'system', 'program']
        const matched = kws.some(kw => normAns.includes(kw))
        isCorrect = normAns.length >= 10 && matched
      } else if (item.t === 'terminal') {
        const required = TERMINAL_PATTERNS[key] ?? []
        isCorrect = required.length > 0 && required.every(p => normAns.includes(p))
      }
    }

    if (isCorrect) correct += 1
    review.push({
      question_id: id,
      question_text: item.q,
      question_type: item.t,
      your_answer: rawAns || '(No answer)',
      is_correct: isCorrect,
      status_label: isCorrect ? 'CORRECT' : 'INCORRECT',
    })
  }

  const scorePercent = total > 0 ? Math.round((correct / total) * 10000) / 100 : 0
  return {
    score_percent: scorePercent,
    correct_count: correct,
    total_questions: total,
    passed: scorePercent >= 70,
    review,
  }
}

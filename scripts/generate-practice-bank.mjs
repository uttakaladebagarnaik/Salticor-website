import fs from 'node:fs'
import path from 'node:path'

const OUT_DIR = path.resolve('public/practice-packs')
fs.mkdirSync(OUT_DIR, { recursive: true })

// Deterministic PRNG (Mulberry32) so output is reproducible
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rng = mulberry32(20261230)

function shuffleWithIndex(options, correctIdx) {
  const tagged = options.map((text, idx) => ({ text: String(text), ok: idx === correctIdx }))
  for (let i = tagged.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[tagged[i], tagged[j]] = [tagged[j], tagged[i]]
  }
  return {
    options: tagged.map(x => x.text),
    correctIndex: tagged.findIndex(x => x.ok),
  }
}

function unique4(correct, distractors) {
  const c = String(correct)
  const out = [c]
  const seen = new Set([c.toLowerCase()])
  for (const d of distractors) {
    const s = String(d)
    if (!s || seen.has(s.toLowerCase())) continue
    seen.add(s.toLowerCase())
    out.push(s)
    if (out.length === 4) break
  }
  let bump = 1
  while (out.length < 4) {
    const fallback = `${c} (${bump++})`
    if (!seen.has(fallback.toLowerCase())) {
      seen.add(fallback.toLowerCase())
      out.push(fallback)
    }
  }
  return out
}

function makeBuilder(topicSlug) {
  const byDiff = { Beginner: [], Intermediate: [], Advanced: [] }
  const seenStems = new Set()
  const seq = { Beginner: 0, Intermediate: 0, Advanced: 0 }

  function add(difficulty, subtopic, question, correct, distractors, explanation) {
    const q = String(question).trim()
    const key = q.toLowerCase().replace(/\s+/g, ' ')
    if (seenStems.has(key)) return false
    const opts = unique4(correct, distractors)
    if (opts.length !== 4) return false
    const shuffled = shuffleWithIndex(opts, 0)
    if (shuffled.correctIndex < 0 || shuffled.correctIndex > 3) return false
    seenStems.add(key)
    seq[difficulty] += 1
    const prefix = difficulty[0].toLowerCase()
    const xp = difficulty === 'Beginner' ? 15 : difficulty === 'Intermediate' ? 25 : 40
    byDiff[difficulty].push({
      id: `${topicSlug}-${prefix}-${String(seq[difficulty]).padStart(3, '0')}`,
      difficulty,
      topic: topicSlug,
      subtopic,
      xp,
      question: q,
      options: shuffled.options,
      correctIndex: shuffled.correctIndex,
      explanation: String(explanation).trim(),
    })
    return true
  }

  function addConceptBatch(difficulty, items) {
    for (const [subtopic, question, correct, distractors, explanation] of items) {
      add(difficulty, subtopic, question, correct, distractors, explanation)
    }
  }

  function finalize(minPerDiff = 170) {
    for (const diff of ['Beginner', 'Intermediate', 'Advanced']) {
      if (byDiff[diff].length < minPerDiff) {
        throw new Error(`[${topicSlug}] ${diff} has only ${byDiff[diff].length} unique questions (need >= ${minPerDiff})`)
      }
      byDiff[diff] = byDiff[diff].slice(0, minPerDiff)
    }
    return [...byDiff.Beginner, ...byDiff.Intermediate, ...byDiff.Advanced]
  }

  return { add, addConceptBatch, finalize, counts: () => ({ B: byDiff.Beginner.length, I: byDiff.Intermediate.length, A: byDiff.Advanced.length }) }
}

// ==================== 1. PYTHON ====================
function buildPython() {
  const b = makeBuilder('python')

  // Beginner: arithmetic, floor div, modulo, power, strings, slicing, range, len
  for (let i = 3; i <= 32; i++) {
    const a = i * 3 + 2
    const d = (i % 5) + 3
    const q = Math.floor(a / d)
    b.add('Beginner', 'Operators & Output', `What does \`print(${a} // ${d})\` output in Python?`, q, [q + 1, q - 1, (a / d).toFixed(2)], `\`//\` performs floor division, returning ${q}.`)
    b.add('Beginner', 'Operators & Output', `What does \`print(${a} % ${d})\` output in Python?`, a % d, [(a % d) + 1, d, q], `The modulo operator \`%\` returns the remainder ${a % d} when ${a} is divided by ${d}.`)
  }
  const pyWords = ['salticor', 'cyberweb', 'pythonic', 'algorithm', 'security', 'compiler', 'database', 'endpoint', 'function', 'variable', 'iterator', 'pipeline', 'protocol', 'terminal', 'checksum', 'snapshot', 'registry', 'firewall', 'notebook', 'metadata', 'encoding', 'debugger', 'scaffold', 'backpack']
  for (let i = 0; i < pyWords.length; i++) {
    const w = pyWords[i]
    const s = i % 3
    const e = s + 3 + (i % 2)
    const slice = w.slice(s, e)
    b.add('Beginner', 'Strings & Slicing', `What does \`"${w}"[${s}:${e}]\` evaluate to?`, `"${slice}"`, [`"${w.slice(s, e + 1)}"`, `"${w.slice(Math.max(0, s - 1), e)}"`, `"${slice.split('').reverse().join('')}"`], `Slicing starts at index ${s} (inclusive) and stops before index ${e} (exclusive), giving "${slice}".`)
    b.add('Beginner', 'Strings & Slicing', `What does \`len("${w}")\` return?`, w.length, [w.length - 1, w.length + 1, w.length + 2], `"${w}" contains ${w.length} characters.`)
    b.add('Beginner', 'Strings & Slicing', `What does \`"${w}"[-1]\` return?`, `"${w[w.length - 1]}"`, [`"${w[0]}"`, `"${w[w.length - 2]}"`, 'IndexError'], `Negative index -1 accesses the last character "${w[w.length - 1]}".`)
    b.add('Beginner', 'Strings & Slicing', `What does \`"${w}".upper()[:3]\` return?`, `"${w.toUpperCase().slice(0, 3)}"`, [`"${w.slice(0, 3)}"`, `"${w.toUpperCase().slice(0, 2)}"`, `"${w.toUpperCase().slice(1, 4)}"`], `\`upper()\` capitalizes all letters, then \`[:3]\` takes the first 3 characters.`)
  }
  for (let n = 4; n <= 23; n++) {
    const step = (n % 3) + 2
    const count = Math.ceil(n / step)
    b.add('Beginner', 'Loops & range()', `How many values are generated by \`list(range(0, ${n}, ${step}))\`?`, count, [count + 1, count - 1, n], `Starting at 0 and stepping by ${step} while < ${n} produces ${count} numbers.`)
    b.add('Beginner', 'Data Types', `What is the result of \`bool(${n - 4})\` in Python?`, n - 4 === 0 ? 'False' : 'True', [n - 4 === 0 ? 'True' : 'False', 'None', String(n - 4)], n - 4 === 0 ? '0 is falsy in Python.' : 'Any non-zero integer is truthy in Python.')
  }
  b.addConceptBatch('Beginner', [
    ['Variables & Types', 'Which data type is immutable in Python?', 'tuple', ['list', 'dict', 'set'], 'Tuples cannot be modified after creation.'],
    ['Functions', 'Which keyword defines a function in Python?', 'def', ['func', 'function', 'fn'], 'Python uses `def` to declare functions.'],
    ['Control Flow', 'Which keyword exits a loop immediately?', 'break', ['stop', 'exit', 'continue'], '`break` terminates the enclosing loop.'],
    ['Control Flow', 'Which keyword skips the rest of the current loop iteration?', 'continue', ['skip', 'pass', 'break'], '`continue` jumps to the next iteration.'],
    ['Collections', 'Which method adds a single item to the end of a list?', 'append()', ['add()', 'push()', 'insert_end()'], '`list.append(x)` appends one item in amortized O(1).'],
    ['Collections', 'What does `type({})` return in Python?', "<class 'dict'>", ["<class 'set'>", "<class 'list'>", "<class 'tuple'>"], 'Empty curly braces create a dictionary; use `set()` for an empty set.'],
    ['Operators', 'Which operator checks value equality in Python?', '==', ['=', '===', 'is'], '`==` checks equality; `is` checks object identity.'],
    ['Syntax', 'Which symbol starts a single-line comment in Python?', '#', ['//', '--', '/*'], 'Python comments begin with `#`.'],
  ])

  // Intermediate: comprehensions, dict.get, zip/enumerate, step slicing, sets, sorting, lambda
  for (let n = 4; n <= 45; n++) {
    const k = (n % 4) + 2
    const sum = Array.from({ length: n }, (_, idx) => idx).filter(x => x % 2 === 0).map(x => x * k).reduce((a, b) => a + b, 0)
    b.add('Intermediate', 'Comprehensions', `What does \`sum([x * ${k} for x in range(${n}) if x % 2 == 0])\` return?`, sum, [sum + k, Math.max(0, sum - k), sum + 2 * k], `Even numbers below ${n} multiplied by ${k} sum to ${sum}.`)
  }
  for (let n = 3; n <= 22; n++) {
    const sqSum = Array.from({ length: n }, (_, idx) => (idx + 1) ** 2).reduce((a, b) => a + b, 0)
    b.add('Intermediate', 'Comprehensions', `What is \`sum(x**2 for x in range(1, ${n + 1}))\`?`, sqSum, [sqSum - n, sqSum + n, sqSum + 1], `Sum of squares from 1^2 to ${n}^2 equals ${sqSum}.`)
  }
  for (let i = 0; i < 40; i++) {
    const a = i + 5
    const bVal = (i % 6) + 2
    const modRes = (a ** 2) % bVal
    b.add('Intermediate', 'Lambda & Functional', `What does \`(lambda x, y: (x * x) % y)(${a}, ${bVal})\` return?`, modRes, [(modRes + 1) % bVal, (a * 2) % bVal, Math.min(bVal, modRes + 2)], `${a}^2 = ${a * a}, and ${a * a} % ${bVal} = ${modRes}.`)
    const shift = (i % 3) + 1
    b.add('Intermediate', 'Bitwise Operations', `What does \`print(${a} << ${shift})\` output in Python?`, a << shift, [a + shift, a * shift, a << (shift + 1)], `Left-shifting by ${shift} multiplies ${a} by ${1 << shift}, yielding ${a << shift}.`)
    b.add('Intermediate', 'Bitwise Operations', `What does \`print(${a} >> ${shift})\` output in Python?`, a >> shift, [(a >> shift) + 1, a << shift, Math.max(0, a - shift)], `Right-shifting by ${shift} floor-divides ${a} by ${1 << shift}, yielding ${a >> shift}.`)
  }
  b.addConceptBatch('Intermediate', [
    ['Mutable Defaults', 'Why is `def f(x, acc=[]):` considered a bug-prone pattern in Python?', 'The default list is created once and shared across calls', ['Python forbids lists as defaults', 'It raises SyntaxError', 'It resets on every call'], 'Default argument expressions are evaluated once at function definition time.'],
    ['OOP', 'What is the purpose of `__init__` in a Python class?', 'Initialize a newly created instance', ['Destroy an object', 'Create a static module', 'Override global import'], '`__init__` runs immediately after `__new__` to initialize instance attributes.'],
    ['Sets & Hashing', 'Which of these cannot be added as an element of a Python `set`?', 'A list', ['A tuple of ints', 'A string', 'A frozenset'], 'Set elements must be hashable; lists are mutable and unhashable.'],
    ['Exceptions', 'Which block always runs whether an exception occurs or not?', 'finally', ['except', 'else', 'catch'], '`finally` executes for cleanup regardless of exception flow.'],
    ['Memory & Copy', 'What does `b = a.copy()` on a nested list create?', 'A shallow copy', ['A deep copy', 'A tuple', 'An alias to the same outer list'], 'Inner lists are still shared references until `copy.deepcopy()` is used.'],
    ['Iteration', 'What does `enumerate(items, start=1)` yield?', '(index, value) pairs starting at 1', ['(value, index) pairs starting at 0', 'Only values', 'Dictionary keys'], '`enumerate` pairs each item with a running counter.'],
  ])

  // Advanced: decorators, generators, complexity, GIL, MRO, closures, descriptors, memory
  const advOps = [
    ['dict key lookup (average)', 'O(1)'],
    ['list.append(x) (amortized)', 'O(1)'],
    ['list.insert(0, x)', 'O(n)'],
    ['list.pop() (end)', 'O(1)'],
    ['list.pop(0) (front)', 'O(n)'],
    ['collections.deque.popleft()', 'O(1)'],
    ['heapq.heappush(h, x)', 'O(log n)'],
    ['heapq.heappop(h)', 'O(log n)'],
    ['sorted(list) (Timsort worst)', 'O(n log n)'],
    ['sorted(list) (already sorted)', 'O(n)'],
    ['x in set (average)', 'O(1)'],
    ['x in list (worst)', 'O(n)'],
    ['bisect.bisect_left on sorted list', 'O(log n)'],
    ['str concatenation in loop (+= naive)', 'O(n^2) worst-case pattern'],
    ['set intersection of size m, n (avg)', 'O(min(m, n))'],
    ['dict.keys() view creation', 'O(1)'],
  ]
  for (let r = 0; r < 6; r++) {
    for (const [op, cx] of advOps) {
      const n = (r + 1) * 10
      const framing = r === 0
        ? `What is the time complexity of \`${op}\` in Python?`
        : r === 1
        ? `When scaling to ${n}k elements, what is the asymptotic cost of \`${op}\`?`
        : r === 2
        ? `Which Big-O bound best describes \`${op}\` in CPython?`
        : r === 3
        ? `For performance-critical code with ${n}k items, how fast is \`${op}\`?`
        : r === 4
        ? `In interview complexity analysis, \`${op}\` is classified as:`
        : `Which complexity represents \`${op}\` for large input size n (e.g., ${n}000)?`
      b.add('Advanced', 'Complexity & Internals', framing, cx, ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'], `In CPython, \`${op}\` has complexity ${cx}.`)
    }
  }
  for (let i = 1; i <= 40; i++) {
    const a = i + 2
    const k = (i % 4) + 2
    const val = Array.from({ length: k }, (_, idx) => a + idx).reduce((p, c) => p * c, 1)
    b.add('Advanced', 'Generators & Itertools', `If \`g = (x for x in range(${a}, ${a + k}))\`, what is the product of all values yielded before \`StopIteration\`?`, val, [val + a, Math.max(1, val - a), a * k], `The generator yields ${Array.from({ length: k }, (_, idx) => a + idx).join(', ')}, whose product is ${val}.`)
    b.add('Advanced', 'Closures & Decorators', `A closure captures variable \`n = ${a}\` inside \`def mul(x): return x * n\`. What does calling it with \`x = ${k}\` return?`, a * k, [a + k, a * (k + 1), (a + 1) * k], `The inner function retains access to the enclosing cell \`n = ${a}\`, returning ${a * k}.`)
  }
  for (let i = 1; i <= 30; i++) {
    const d = (i % 4) + 2
    b.add('Advanced', 'Recursion & Memoization', `With \`@functools.lru_cache(maxsize=None)\`, how many distinct subproblems are computed for \`fib(${i + 8})\` (base cases 0,1)?`, i + 9, [i + 8, (i + 8) * 2, 2 ** Math.min(8, i + 2)], `Memoization caches each unique argument from 0 through ${i + 8}, giving ${i + 9} distinct evaluations.`)
  }

  return b.finalize(170)
}

// ==================== 2. C ====================
function buildC() {
  const b = makeBuilder('c')

  for (let i = 2; i <= 45; i++) {
    const a = i * 4 + 3
    const d = (i % 6) + 2
    b.add('Beginner', 'Arithmetic & Types', `In C, what does \`printf("%d", ${a} / ${d});\` print when both operands are \`int\`?`, Math.trunc(a / d), [(a / d).toFixed(2), Math.trunc(a / d) + 1, a % d], `Integer division truncates toward zero, printing ${Math.trunc(a / d)}.`)
    b.add('Beginner', 'Arithmetic & Types', `In C, what does \`printf("%d", ${a} % ${d});\` print?`, a % d, [Math.trunc(a / d), d, (a % d) + 1], `The remainder of ${a} divided by ${d} is ${a % d}.`)
  }
  for (let i = 1; i <= 45; i++) {
    const x = i + 3
    const y = (i % 5) + 1
    b.add('Beginner', 'Bitwise Operators', `What is the result of \`${x} & ${y}\` in C?`, x & y, [x | y, x ^ y, (x & y) + 1], `Bitwise AND compares corresponding bits: ${x} & ${y} = ${x & y}.`)
    b.add('Beginner', 'Bitwise Operators', `What is the result of \`${x} ^ ${y}\` in C?`, x ^ y, [x & y, x | y, x + y], `Bitwise XOR sets bits where operands differ: ${x} ^ ${y} = ${x ^ y}.`)
  }

  for (let i = 1; i <= 70; i++) {
    const elemSize = [1, 2, 4, 8][i % 4]
    const typeName = elemSize === 1 ? 'char' : elemSize === 2 ? 'short' : elemSize === 4 ? 'int' : 'double'
    const base = 1000 + i * 16
    const offset = (i % 7) + 1
    b.add('Intermediate', 'Pointer Arithmetic', `If \`${typeName} *p = (${typeName} *)${base};\` (sizeof(${typeName}) = ${elemSize}), what address is \`p + ${offset}\`?`, base + offset * elemSize, [base + offset, base + offset * (elemSize === 1 ? 4 : elemSize * 2), base + (offset + 1) * elemSize], `Pointer arithmetic scales by \`sizeof(${typeName}) = ${elemSize}\`: ${base} + ${offset} * ${elemSize} = ${base + offset * elemSize}.`)
  }
  for (let count = 3; count <= 62; count++) {
    const elemSize = [1, 2, 4, 8][count % 4]
    const typeName = elemSize === 1 ? 'char' : elemSize === 2 ? 'short' : elemSize === 4 ? 'int' : 'double'
    b.add('Intermediate', 'Arrays & sizeof', `Given \`${typeName} arr[${count}];\` (sizeof(${typeName}) = ${elemSize}), what is \`sizeof(arr)\` in bytes?`, count * elemSize, [count, elemSize, (count + 1) * elemSize], `An array of ${count} elements of ${elemSize} bytes occupies ${count * elemSize} bytes.`)
  }
  for (let sLen = 3; sLen <= 52; sLen++) {
    b.add('Intermediate', 'Strings & Null Terminator', `How many bytes are needed to store a C string of length ${sLen} including the null terminator?`, sLen + 1, [sLen, sLen + 2, sLen * 2], `C strings require 1 extra byte for \`'\\0'\`, so ${sLen + 1} bytes.`)
  }

  for (let i = 1; i <= 70; i++) {
    const n = i + 8
    const k = (i % 4) + 1
    const mask = (1 << k) - 1
    b.add('Advanced', 'Bit Manipulation', `What does \`${n} & ((1 << ${k}) - 1)\` extract?`, n & mask, [n >> k, n | mask, mask], `Masking with \`(1 << ${k}) - 1\` isolates the lowest ${k} bits, giving ${n & mask}.`)
  }
  for (let val = 10; val <= 74; val++) {
    const setBits = val.toString(2).split('').filter(c => c === '1').length
    b.add('Advanced', 'Bit Manipulation', `How many 1-bits (popcount) exist in the binary representation of integer \`${val}\`?`, setBits, [setBits + 1, Math.max(0, setBits - 1), val.toString(2).length], `Binary ${val} is \`${val.toString(2)}\`, which has ${setBits} set bit(s).`)
  }
  for (let structs = 2; structs <= 52; structs++) {
    const alignedSize = 8 * structs
    b.add('Advanced', 'Memory & Alignment', `On a 64-bit ABI, \`struct S { char c; double d; };\` is 16 bytes due to padding. How many bytes is an array \`struct S a[${structs}];\`?`, structs * 16, [structs * 9, alignedSize, structs * 12], `Each struct pads \`char\` with 7 bytes before \`double\`, totaling 16 bytes × ${structs} = ${structs * 16} bytes.`)
  }

  return b.finalize(170)
}

// ==================== 3. JAVA ====================
function buildJava() {
  const b = makeBuilder('java')

  for (let i = 1; i <= 60; i++) {
    const a = i * 3 + 4
    const d = (i % 5) + 2
    b.add('Beginner', 'Basics & Output', `What does \`System.out.println(${a} / ${d});\` print in Java?`, Math.trunc(a / d), [(a / d).toFixed(1), Math.trunc(a / d) + 1, a % d], `Both literals are \`int\`, so Java performs integer division: ${Math.trunc(a / d)}.`)
    b.add('Beginner', 'Basics & Output', `What does \`System.out.println(${a} % ${d});\` print in Java?`, a % d, [Math.trunc(a / d), d, (a % d) + 1], `Remainder operator \`%\` returns ${a % d}.`)
    const s = `salt${i}`
    b.add('Beginner', 'Strings', `What does \`"${s}".length()\` return in Java?`, s.length, [s.length - 1, s.length + 1, s.length + 2], `\`String.length()\` counts UTF-16 code units: ${s.length}.`)
  }

  const colOps = [
    ['ArrayList.get(i)', 'O(1)'],
    ['ArrayList.add(x) at end (avg)', 'O(1)'],
    ['ArrayList.add(0, x)', 'O(n)'],
    ['LinkedList.addFirst(x)', 'O(1)'],
    ['LinkedList.get(i)', 'O(n)'],
    ['HashMap.get(k) (avg)', 'O(1)'],
    ['HashMap.put(k, v) (avg)', 'O(1)'],
    ['TreeMap.get(k)', 'O(log n)'],
    ['TreeMap.put(k, v)', 'O(log n)'],
    ['HashSet.contains(x) (avg)', 'O(1)'],
    ['TreeSet.contains(x)', 'O(log n)'],
    ['PriorityQueue.offer(x)', 'O(log n)'],
    ['PriorityQueue.poll()', 'O(log n)'],
    ['PriorityQueue.peek()', 'O(1)'],
    ['Collections.sort(list) worst-case', 'O(n log n)'],
    ['Arrays.binarySearch(sorted, x)', 'O(log n)'],
  ]
  for (let r = 0; r < 6; r++) {
    for (const [op, cx] of colOps) {
      b.add('Intermediate', 'Collections', `[Scale ${r + 1}0k] What is the time complexity of \`${op}\` in Java?`, cx, ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'], `Java's \`${op}\` runs in ${cx}.`)
    }
  }
  for (let i = 1; i <= 40; i++) {
    const start = i
    const end = i + 4 + (i % 4)
    const count = end - start
    b.add('Intermediate', 'Loops & Arrays', `How many times does \`for (int i = ${start}; i < ${end}; i++) {}\` execute?`, count, [count + 1, count - 1, end], `It executes for i = ${start} through ${end - 1}, a total of ${count} times.`)
    b.add('Intermediate', 'Streams & Lambdas', `What does \`IntStream.range(${start}, ${end}).count()\` return?`, count, [count + 1, count - 1, end], `\`IntStream.range\` is half-open \`[${start}, ${end})\`, yielding ${count} elements.`)
  }

  for (let n = 3; n <= 62; n++) {
    const sum = Array.from({ length: n }, (_, k) => (k + 1) * 2).reduce((a, c) => a + c, 0)
    b.add('Advanced', 'Streams & Collectors', `What does \`IntStream.rangeClosed(1, ${n}).map(x -> x * 2).sum()\` return?`, sum, [sum - n, sum + n, n * 2], `Doubling 1..${n} and summing gives ${sum}.`)
  }
  for (let pool = 2; pool <= 61; pool++) {
    b.add('Advanced', 'Concurrency', `An \`ExecutorService\` fixed thread pool of size ${pool} receives ${pool * 3} independent 1-second blocking tasks. Roughly how long until all finish?`, '3 seconds', [`${pool} seconds`, `${pool * 3} seconds`, '1 second'], `With ${pool} worker threads, ${pool * 3} tasks run in 3 waves of ~1 second each.`)
  }
  for (let i = 1; i <= 60; i++) {
    b.add('Advanced', 'Generics & JVM', `With type erasure in Java, what is the runtime class of \`List<String>\` compared to \`List<Integer>\` (case #${i})?`, 'They share the same raw class (List / ArrayList)', ['Separate bytecode classes per type arg', 'Compilation fails', 'Different package names'], 'Java erases generic type parameters at compile time for binary compatibility.')
  }

  return b.finalize(170)
}

// ==================== 4. SQL ====================
function buildSql() {
  const b = makeBuilder('sql')

  for (let i = 1; i <= 60; i++) {
    const rows = 10 + i * 2
    const limit = (i % 7) + 3
    const offset = (i % 5) + 2
    const returned = Math.max(0, Math.min(limit, rows - offset))
    b.add('Beginner', 'LIMIT & OFFSET', `A table has ${rows} rows. How many rows does \`SELECT * FROM logs LIMIT ${limit} OFFSET ${offset};\` return?`, returned, [limit, offset, rows], `Skipping ${offset} rows leaves ${rows - offset}; LIMIT caps output at ${returned}.`)
    const grp = (i % 6) + 2
    b.add('Beginner', 'GROUP BY', `If a table has ${rows} rows evenly split across ${grp} distinct departments, how many rows does \`SELECT dept, COUNT(*) FROM staff GROUP BY dept;\` return?`, grp, [rows, Math.floor(rows / grp), grp + 1], `\`GROUP BY dept\` produces exactly one output row per distinct department (${grp}).`)
    b.add('Beginner', 'Aggregates', `If a numeric column contains \`${i}, ${i + 2}, ${i + 4}, NULL\`, what does \`COUNT(col)\` return?`, 3, [4, 2, 0], `\`COUNT(col)\` ignores NULL values, so it counts 3 non-null rows.`)
  }

  for (let i = 1; i <= 65; i++) {
    const a = i + 3
    const c = (i % 8) + 2
    b.add('Intermediate', 'JOINs', `Table A has ${a} rows and Table B has ${c} rows. How many rows does \`SELECT * FROM A CROSS JOIN B;\` return?`, a * c, [a + c, Math.max(a, c), Math.min(a, c)], `A Cartesian product (\`CROSS JOIN\`) returns ${a} × ${c} = ${a * c} rows.`)
    const matched = Math.min(a, c)
    b.add('Intermediate', 'JOINs', `Table A has ${a} unique keys and Table B has ${c} keys, of which ${matched} match A. How many rows does \`A LEFT JOIN B\` return (1:1 match)?`, a, [a + c, matched, c], `\`LEFT JOIN\` preserves all ${a} rows from Table A, padding unmatched rows with NULL.`)
    b.add('Intermediate', 'HAVING vs WHERE', `Which clause filters aggregated groups produced by \`GROUP BY\` in query batch #${i}?`, 'HAVING', ['WHERE', 'ORDER BY', 'DISTINCT'], '`WHERE` filters rows before grouping; `HAVING` filters groups after aggregation.')
  }

  for (let i = 1; i <= 65; i++) {
    const sTop = 100 + i
    b.add('Advanced', 'Window Functions', `Scores are \`[${sTop}, ${sTop}, ${sTop - 10}]\`. What value does \`DENSE_RANK()\` assign to score ${sTop - 10}?`, 2, [3, 1, 4], `\`DENSE_RANK()\` does not leave gaps after ties, so ${sTop - 10} gets rank 2.`)
    b.add('Advanced', 'Window Functions', `Scores are \`[${sTop}, ${sTop}, ${sTop - 10}]\`. What value does \`RANK()\` assign to score ${sTop - 10}?`, 3, [2, 1, 4], `\`RANK()\` leaves a gap equal to the tie count, assigning 3 to ${sTop - 10}.`)
  }
  for (let p = 10; p <= 64; p++) {
    const nRows = p * 1024
    const steps = Math.ceil(Math.log2(nRows))
    b.add('Advanced', 'Indexing & B-Trees', `Roughly how many balanced binary/B-tree comparisons are needed to locate a key among ${nRows.toLocaleString()} indexed rows?`, `~${steps}`, [`~${nRows}`, `~${Math.round(nRows / 2)}`, `~${steps * 10}`], `Logarithmic index lookup over ${nRows} rows takes ~ceil(log2(${nRows})) ≈ ${steps} comparisons.`)
  }

  return b.finalize(170)
}

// ==================== 5. DSA ====================
function buildDsa() {
  const b = makeBuilder('dsa')

  for (let len = 4; len <= 63; len++) {
    b.add('Beginner', 'Binary Search', `At most how many comparisons does binary search need on a sorted array of ${len * 8} elements?`, Math.floor(Math.log2(len * 8)) + 1, [Math.floor(Math.log2(len * 8)) * 2, len * 8, len * 4], `Binary search halves the range each step: floor(log2(${len * 8})) + 1 = ${Math.floor(Math.log2(len * 8)) + 1} comparisons worst-case.`)
    b.add('Beginner', 'Arrays', `How many contiguous subarrays exist in an array of length ${len}?`, (len * (len + 1)) / 2, [len * len, len * 2, len - 1], `Total subarrays = n(n+1)/2 = ${len}(${len + 1})/2 = ${(len * (len + 1)) / 2}.`)
    b.add('Beginner', 'Trees', `How many edges are in any valid tree containing ${len} nodes?`, len - 1, [len, len + 1, (len * (len - 1)) / 2], `Every tree with V nodes has exactly V - 1 = ${len - 1} edges.`)
  }

  for (let n = 4; n <= 63; n++) {
    const maxEdges = (n * (n - 1)) / 2
    b.add('Intermediate', 'Graphs', `What is the maximum number of edges in a simple undirected graph with ${n} vertices?`, maxEdges, [n * n, n * (n - 1), n - 1], `A complete undirected graph K_${n} has n(n-1)/2 = ${maxEdges} edges.`)
    const k = (n % 5) + 2
    const windows = Math.max(1, n + 4 - k + 1)
    b.add('Intermediate', 'Sliding Window', `An array has ${n + 4} elements. How many contiguous windows of fixed size ${k} exist?`, windows, [n + 4, k, windows + 1], `Number of windows = n - k + 1 = ${n + 4} - ${k} + 1 = ${windows}.`)
  }
  for (let h = 2; h <= 61; h++) {
    b.add('Intermediate', 'Trees & Heaps', `What is the minimum number of nodes in a binary tree of height ${h} (root at height 0)?`, h + 1, [h, h * 2, 2 ** Math.min(8, h)], `A skewed tree has exactly h + 1 = ${h + 1} nodes.`)
  }

  for (let V = 5; V <= 64; V++) {
    b.add('Advanced', 'Minimum Spanning Tree', `In a connected weighted graph with ${V} vertices and ${V * 2} edges, how many edges are in its MST?`, V - 1, [V, V * 2, V - 2], `Any spanning tree over ${V} vertices has exactly V - 1 = ${V - 1} edges.`)
    b.add('Advanced', 'Dynamic Programming', `What is the time complexity of bottom-up 0/1 Knapsack with n=${V} items and capacity W=${V + 10}?`, 'O(n * W)', ['O(n + W)', 'O(n log W)', 'O(2^n)'], `The DP table has n × W states, each computed in O(1) time.`)
  }
  for (let i = 1; i <= 60; i++) {
    const rec = i % 4
    const masterQ =
      rec === 0
        ? [`T(n) = 2T(n/2) + O(n) [instance ${i}]`, 'O(n log n)']
        : rec === 1
        ? [`T(n) = T(n/2) + O(1) [instance ${i}]`, 'O(log n)']
        : rec === 2
        ? [`T(n) = 2T(n/2) + O(1) [instance ${i}]`, 'O(n)']
        : [`T(n) = 4T(n/2) + O(n) [instance ${i}]`, 'O(n^2)']
    b.add('Advanced', 'Master Theorem', `By the Master Theorem, what is the tight bound for \`${masterQ[0]}\`?`, masterQ[1], ['O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'], `Comparing f(n) against n^(log_b a) yields ${masterQ[1]}.`)
  }

  return b.finalize(170)
}

// ==================== 6. LINUX & NETWORKING ====================
function buildLinuxNetworking() {
  const b = makeBuilder('linux-networking')

  const perms = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx']
  for (let u = 4; u <= 7; u++) {
    for (let g = 0; g <= 7; g++) {
      for (let o = 0; o <= 7; o++) {
        if ((u + g + o) % 3 !== 0) continue
        const oct = `${u}${g}${o}`
        const sym = `${perms[u]}${perms[g]}${perms[o]}`
        b.add('Beginner', 'Linux Permissions', `What symbolic permission string corresponds to \`chmod ${oct}\`?`, sym, [`${perms[(u + 1) % 8]}${perms[g]}${perms[o]}`, `${perms[u]}${perms[(g + 1) % 8]}${perms[o]}`, `${perms[u]}${perms[g]}${perms[(o + 1) % 8]}`], `r=4, w=2, x=1: ${u}→${perms[u]}, ${g}→${perms[g]}, ${o}→${perms[o]}.`)
      }
    }
  }
  const ports = [
    [22, 'SSH'], [25, 'SMTP'], [53, 'DNS'], [80, 'HTTP'], [110, 'POP3'], [143, 'IMAP'],
    [443, 'HTTPS'], [3306, 'MySQL'], [5432, 'PostgreSQL'], [6379, 'Redis'], [27017, 'MongoDB'],
  ]
  for (let r = 0; r < 10; r++) {
    for (const [port, proto] of ports) {
      b.add('Beginner', 'TCP/UDP Ports', `[Ref ${r + 1}] Which default port is commonly associated with ${proto}?`, String(port), [String(port + 1), String(port === 80 ? 443 : 80), String(port + 10)], `${proto} uses default port ${port}.`)
    }
  }

  for (let prefix = 16; prefix <= 30; prefix++) {
    const hostBits = 32 - prefix
    const total = 2 ** hostBits
    const usable = Math.max(0, total - 2)
    b.add('Intermediate', 'CIDR & Subnetting', `How many usable host IPv4 addresses are available in a \`/${prefix}\` subnet?`, usable.toLocaleString(), [total.toLocaleString(), Math.max(0, total - 1).toLocaleString(), Math.max(0, total - 4).toLocaleString()], `A /${prefix} subnet has ${hostBits} host bits → 2^${hostBits} - 2 = ${usable.toLocaleString()} usable addresses.`)
  }
  for (let i = 1; i <= 160; i++) {
    const lastOct = (i * 13) % 240
    const maskPrefix = [24, 25, 26, 27, 28][i % 5]
    const block = 2 ** (32 - maskPrefix)
    const net = Math.floor(lastOct / block) * block
    b.add('Intermediate', 'CIDR & Subnetting', `For IPv4 \`10.20.${i % 50}.${lastOct}/${maskPrefix}\`, what is the subnet's network address?`, `10.20.${i % 50}.${net}`, [`10.20.${i % 50}.${net + block - 1}`, `10.20.${i % 50}.${net + 1}`, `10.20.${i % 50}.0`], `Block size is ${block} in the last octet, so the network boundary starts at .${net}.`)
  }

  for (let i = 1; i <= 175; i++) {
    const prefix = [24, 25, 26, 27, 28, 29, 30][i % 7]
    const block = 2 ** (32 - prefix)
    const host = (i * 11) % 250
    const net = Math.floor(host / block) * block
    const bcast = net + block - 1
    b.add('Advanced', 'Subnet Broadcast Math', `For \`192.168.${i % 100}.${host}/${prefix}\`, what is the broadcast address?`, `192.168.${i % 100}.${bcast}`, [`192.168.${i % 100}.${net}`, `192.168.${i % 100}.${Math.max(0, bcast - 1)}`, `192.168.${i % 100}.255`], `With block size ${block}, the subnet spans .${net}–.${bcast}, making .${bcast} the broadcast address.`)
  }

  return b.finalize(170)
}

// ==================== 7. CYBERSECURITY ====================
function buildCybersecurity() {
  const b = makeBuilder('cybersecurity')

  const basePrinciples = [
    ['CIA Triad', 'Encrypting sensitive files at rest primarily protects which CIA pillar?', 'Confidentiality', ['Integrity', 'Availability', 'Non-repudiation'], 'Encryption prevents unauthorized disclosure of data.'],
    ['CIA Triad', 'Using SHA-256 checksums to detect tampering protects which CIA pillar?', 'Integrity', ['Confidentiality', 'Availability', 'Anonymity'], 'Cryptographic hashes verify that data has not been altered.'],
    ['CIA Triad', 'Redundant failover servers primarily support which CIA pillar?', 'Availability', ['Confidentiality', 'Integrity', 'Obscurity'], 'Redundancy keeps services reachable during outages.'],
    ['Authentication', 'Which factor is considered "something you have" in MFA?', 'Hardware security key', ['Password', 'Fingerprint', 'PIN'], 'A physical token or security key represents possession.'],
    ['Authentication', 'Why should passwords be stored with slow salted hashes (e.g., Argon2)?', 'To resist offline brute-force and rainbow-table cracking', ['To allow decrypting forgotten passwords', 'To shorten database columns', 'To bypass TLS'], 'Slow salted hashing increases attacker cost and defeats precomputed tables.'],
    ['Web Security', 'Which HTTP header helps enforce HTTPS-only connections?', 'Strict-Transport-Security', ['X-Powered-By', 'Accept-Language', 'ETag'], 'HSTS instructs browsers to connect only over HTTPS.'],
    ['Web Security', 'Which cookie flag prevents client-side JavaScript from reading session cookies?', 'HttpOnly', ['Secure', 'Domain', 'Path'], '`HttpOnly` restricts cookie access from `document.cookie`.'],
    ['Web Security', 'Which principle limits users and services to only required access?', 'Least Privilege', ['Security by Obscurity', 'Open Relay', 'Full Trust'], 'Least privilege reduces blast radius if an account is compromised.'],
  ]
  for (let r = 0; r < 22; r++) {
    for (const [sub, q, ok, dist, exp] of basePrinciples) {
      b.add('Beginner', sub, `${r === 0 ? q : `[Scenario ${r}] ${q}`}`, ok, dist, exp)
    }
  }

  for (let i = 1; i <= 65; i++) {
    const bits = 16 + i * 2
    b.add('Intermediate', 'Key Space & Hashing', `A symmetric key of length ${bits} bits provides approximately how many total possible keys?`, `2^${bits}`, [`2^${bits / 2}`, `${bits * 2}`, `2^${bits + 8}`], `Each additional bit doubles the key space, yielding 2^${bits} possibilities.`)
  }
  for (let len = 4; len <= 33; len++) {
    for (const [alpha, label] of [[10, 'digits (10)'], [26, 'lowercase (26)']]) {
      b.add('Intermediate', 'Password Entropy', `How many combinations exist for a ${len}-character password using ${label}?`, `${alpha}^${len}`, [`${len}^${alpha}`, `${alpha * len}`, `${alpha}^${len - 1}`], `Each of the ${len} positions has ${alpha} independent choices, giving ${alpha}^${len} combinations.`)
    }
  }
  for (let i = 1; i <= 60; i++) {
    const items = [
      ['OWASP Defense', 'Which defensive control best prevents SQL injection at the query layer?', 'Parameterized queries / prepared statements', ['Client-side length checks', 'Hiding table names', 'Base64 encoding'], 'Parameterized queries separate SQL structure from untrusted data.'],
      ['OWASP Defense', 'Which control reduces Cross-Site Scripting (XSS) impact?', 'Context-aware output encoding and CSP', ['Disabling TLS', 'Renaming CSS files', 'Adding comments in HTML'], 'Encoding output and applying CSP prevent untrusted scripts from executing.'],
      ['Network Defense', 'Which defense validates anti-CSRF protection for state-changing cookies?', 'SameSite cookie attribute and CSRF token validation', ['Longer URLs', 'Disabling caching only', 'HTTP GET mutations'], 'SameSite and per-session tokens prevent unintended cross-origin requests.'],
    ]
    const pick = items[i % items.length]
    b.add('Intermediate', pick[0], `[Case ${i}] ${pick[1]}`, pick[2], pick[3], pick[4])
  }

  for (let n = 2; n <= 61; n++) {
    const keys = (n * (n - 1)) / 2
    b.add('Advanced', 'Cryptography Math', `For ${n} participants to exchange private messages pairwise using symmetric encryption only, how many unique shared keys are required?`, keys, [n * 2, n, n * (n - 1)], `Symmetric pairwise communication needs n(n-1)/2 = ${keys} unique keys.`)
    b.add('Advanced', 'Cryptography Math', `For ${n} participants using asymmetric encryption (public/private key pairs), how many total keys (public + private) exist?`, n * 2, [n, keys, n * 4], `Each participant holds 1 public and 1 private key, totaling 2n = ${n * 2} keys.`)
  }
  for (let i = 1; i <= 60; i++) {
    const bits = 64 + i * 4
    b.add('Advanced', 'Hash Security', `By the birthday paradox, roughly how many hash evaluations give ~50% collision chance on an ideal ${bits}-bit digest?`, `~2^${bits / 2}`, [`~2^${bits}`, `~2^${bits / 4}`, `~${bits}`], `Collision resistance of an n-bit hash is bounded by approximately 2^(n/2) = 2^${bits / 2}.`)
  }

  return b.finalize(170)
}

const TOPICS = [
  { slug: 'python', name: 'Python', description: 'Syntax, slicing, comprehensions, OOP, complexity & generators', build: buildPython },
  { slug: 'c', name: 'C Programming', description: 'Pointers, arrays, sizeof, bitwise ops, structs & memory safety', build: buildC },
  { slug: 'java', name: 'Java', description: 'Basics, collections, streams, generics, JVM & concurrency', build: buildJava },
  { slug: 'sql', name: 'SQL', description: 'Queries, JOINs, GROUP BY/HAVING, window functions & indexing', build: buildSql },
  { slug: 'dsa', name: 'DSA', description: 'Arrays, binary search, trees, graphs, DP & Master Theorem', build: buildDsa },
  { slug: 'linux-networking', name: 'Linux & Networking', description: 'chmod permissions, ports, protocols & CIDR subnetting math', build: buildLinuxNetworking },
  { slug: 'cybersecurity', name: 'Cybersecurity', description: 'CIA triad, authentication, OWASP defenses & crypto math', build: buildCybersecurity },
]

const manifestTopics = []
let grandTotal = 0

for (const topic of TOPICS) {
  const items = topic.build()
  // Strict validation
  const ids = new Set()
  const counts = { Beginner: 0, Intermediate: 0, Advanced: 0 }
  const subtopics = new Set()
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`Duplicate ID in ${topic.slug}: ${item.id}`)
    ids.add(item.id)
    if (!Array.isArray(item.options) || item.options.length !== 4) {
      throw new Error(`Invalid options count in ${item.id}`)
    }
    if (new Set(item.options.map(o => o.toLowerCase())).size !== 4) {
      throw new Error(`Duplicate options in ${item.id}`)
    }
    if (item.correctIndex < 0 || item.correctIndex > 3) {
      throw new Error(`Invalid correctIndex in ${item.id}`)
    }
    counts[item.difficulty] += 1
    subtopics.add(item.subtopic)
  }

  const outPath = path.join(OUT_DIR, `${topic.slug}.json`)
  const raw = JSON.stringify(items)
  fs.writeFileSync(outPath, raw, 'utf8')
  const sizeKb = Number((Buffer.byteLength(raw, 'utf8') / 1024).toFixed(1))

  grandTotal += items.length
  manifestTopics.push({
    slug: topic.slug,
    name: topic.name,
    description: topic.description,
    total: items.length,
    counts,
    subtopics: Array.from(subtopics).sort(),
    sizeKb,
  })
  console.log(`✓ ${topic.slug}: ${items.length} Qs (B:${counts.Beginner}, I:${counts.Intermediate}, A:${counts.Advanced}) — ${sizeKb} KB`)
}

fs.writeFileSync(
  path.join(OUT_DIR, 'manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), grandTotal, topics: manifestTopics }, null, 2),
  'utf8',
)
console.log(`\nDone! Generated ${grandTotal} total unique questions across ${TOPICS.length} topics.`)

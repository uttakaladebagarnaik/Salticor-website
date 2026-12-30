import fs from 'node:fs'
import path from 'node:path'

const OUT_DIR = path.resolve('public/practice-packs/dsa')
fs.mkdirSync(OUT_DIR, { recursive: true })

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

const rng = mulberry32(20261231)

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
    const alt = `${c} (alt ${bump++})`
    if (!seen.has(alt.toLowerCase())) {
      seen.add(alt.toLowerCase())
      out.push(alt)
    }
  }
  return out
}

function makeShard(shardSlug) {
  const byDiff = { Beginner: [], Intermediate: [], Advanced: [] }
  const seenStems = new Set()
  const seq = { Beginner: 0, Intermediate: 0, Advanced: 0 }

  function add(difficulty, subtopic, tag, question, correct, distractors, explanation) {
    const q = String(question).trim()
    const key = q.toLowerCase().replace(/\s+/g, ' ')
    if (seenStems.has(key)) return false
    const opts = unique4(correct, distractors)
    if (opts.length !== 4) return false
    const shuffled = shuffleWithIndex(opts, 0)
    seenStems.add(key)
    seq[difficulty] += 1
    const prefix = difficulty[0].toLowerCase()
    const xp = difficulty === 'Beginner' ? 15 : difficulty === 'Intermediate' ? 25 : 40
    byDiff[difficulty].push({
      id: `dsa5k-${shardSlug}-${prefix}-${String(seq[difficulty]).padStart(3, '0')}`,
      difficulty,
      topic: shardSlug,
      shard: shardSlug,
      subtopic,
      tag,
      xp,
      question: q,
      options: shuffled.options,
      correctIndex: shuffled.correctIndex,
      explanation: String(explanation).trim(),
    })
    return true
  }

  function finalize(target = 170) {
    for (const d of ['Beginner', 'Intermediate', 'Advanced']) {
      if (byDiff[d].length < target) {
        throw new Error(`[${shardSlug}] ${d} has only ${byDiff[d].length} unique items (need ${target})`)
      }
      byDiff[d] = byDiff[d].slice(0, target)
    }
    return [...byDiff.Beginner, ...byDiff.Intermediate, ...byDiff.Advanced]
  }

  return { add, finalize }
}

// 1. arrays-strings
function buildArraysStrings() {
  const s = makeShard('arrays-strings')
  for (let n = 4; n <= 178; n++) {
    s.add('Beginner', 'Subarrays', 'Core DSA', `How many non-empty contiguous subarrays exist in an array of length ${n}?`, (n * (n + 1)) / 2, [n * n, n * 2, (n * (n - 1)) / 2], `Total contiguous subarrays = n(n+1)/2 = ${n}(${n + 1})/2 = ${(n * (n + 1)) / 2}.`)
  }
  for (let n = 5; n <= 179; n++) {
    const k = (n * 3 + 7) % (n + 3)
    const eff = k % n
    s.add('Intermediate', 'Array Rotation', 'Core DSA', `Rotating an array of length ${n} right by ${k} positions is equivalent to rotating right by how many effective steps?`, eff, [eff + 1, Math.max(0, eff - 1), k], `Rotation wraps modulo n: ${k} % ${n} = ${eff}.`)
  }
  for (let n = 10; n <= 184; n++) {
    const l = (n % 5) + 1
    const r = l + 3 + (n % 4)
    const prefixDiff = `pref[${r + 1}] - pref[${l}]`
    s.add('Advanced', 'Prefix Sums', 'Core DSA', `For 0-indexed array of length ${n} with prefix array \`pref[i] = sum(arr[0..i-1])\`, how is \`sum(arr[${l}..${r}])\` computed in O(1)?`, prefixDiff, [`pref[${r}] - pref[${l}]`, `pref[${r + 1}] - pref[${l + 1}]`, `pref[${r}] - pref[${Math.max(0, l - 1)}]`], `Range sum [l..r] inclusive uses \`pref[r+1] - pref[l]\` = \`${prefixDiff}\`.`)
  }
  return s.finalize()
}

// 2. hashing-sliding-window
function buildHashingSlidingWindow() {
  const s = makeShard('hashing-sliding-window')
  for (let n = 8; n <= 182; n++) {
    const k = (n % 5) + 2
    s.add('Beginner', 'Fixed Window', 'Core DSA', `An array has ${n} elements. How many contiguous windows of size ${k} exist?`, n - k + 1, [n - k, n, k], `Fixed window count is n - k + 1 = ${n} - ${k} + 1 = ${n - k + 1}.`)
  }
  for (let tokens = 100; tokens <= 274; tokens++) {
    const win = 32
    const stride = 16
    const chunks = Math.max(1, Math.ceil((tokens - win) / stride) + 1)
    s.add('Intermediate', 'LLM Token Window', 'AI Systems', `A document has ${tokens} tokens. Using a sliding chunk window of ${win} tokens with stride ${stride}, how many overlapping chunks are produced?`, chunks, [chunks + 1, Math.max(1, chunks - 1), Math.ceil(tokens / win)], `With window ${win} and stride ${stride}, count = ceil((${tokens} - ${win}) / ${stride}) + 1 = ${chunks}.`)
  }
  for (let load = 1; load <= 175; load++) {
    const buckets = 100 + load * 4
    const keys = Math.round(buckets * 0.75)
    s.add('Advanced', 'Hash Load Factor', 'Complexity', `A hash table has ${buckets} buckets and a resize threshold of 0.75. At how many keys does it trigger rehashing (before exceeding)?`, keys, [buckets, Math.round(buckets * 0.5), keys + 10], `0.75 × ${buckets} = ${keys} keys reaches the load-factor threshold.`)
  }
  return s.finalize()
}

// 3. two-pointers-binary-search
function buildTwoPointersBinarySearch() {
  const s = makeShard('two-pointers-binary-search')
  for (let n = 10; n <= 184; n++) {
    const size = n * 16
    const maxC = Math.floor(Math.log2(size)) + 1
    s.add('Beginner', 'Binary Search', 'Core DSA', `What is the worst-case number of comparisons for binary search on ${size} sorted items?`, maxC, [maxC + 2, size, Math.round(size / 2)], `Binary search halves the range each step: floor(log2(${size})) + 1 = ${maxC}.`)
  }
  for (let i = 1; i <= 175; i++) {
    const lo = i * 10
    const hi = lo + 50 + (i % 7) * 5
    const safeMid = lo + Math.floor((hi - lo) / 2)
    s.add('Intermediate', 'Overflow-Safe Midpoint', 'Debug AI Code', `AI code writes \`mid = (lo + hi) / 2\`. With lo=${lo}, hi=${hi}, what exact value should \`lo + (hi - lo) / 2\` compute?`, safeMid, [safeMid + 1, Math.max(lo, safeMid - 1), hi - lo], `Overflow-safe midpoint avoids int overflow while returning ${safeMid}.`)
  }
  for (let range = 100; range <= 274; range++) {
    const steps = Math.ceil(Math.log2(range * 100))
    s.add('Advanced', 'Search on Answer', 'AI Systems', `Tuning an ML confidence threshold over range [0, ${range}] to precision 0.01 via binary search requires about how many evaluations?`, steps, [range, range * 10, Math.round(steps / 2)], `Total discrete candidates = ${range * 100}; ceil(log2(${range * 100})) = ${steps} steps.`)
  }
  return s.finalize()
}

// 4. stack-queue-lru
function buildStackQueueLru() {
  const s = makeShard('stack-queue-lru')
  for (let n = 1; n <= 175; n++) {
    const rem = n % 5
    s.add('Beginner', 'Stack LIFO', 'Core DSA', `You push ${n}, ${n + 1}, ${n + 2} onto a stack, then pop once. What value is popped?`, n + 2, [n, n + 1, rem], `A stack is LIFO (Last-In, First-Out), so ${n + 2} is popped first.`)
  }
  for (let n = 2; n <= 176; n++) {
    s.add('Intermediate', 'Queue FIFO', 'Core DSA', `A FIFO queue receives requests [R${n}, R${n + 1}, R${n + 2}, R${n + 3}] in order. After dequeuing 2 requests, which request is at the front?`, `R${n + 2}`, [`R${n}`, `R${n + 1}`, `R${n + 3}`], `FIFO removes the earliest two (R${n}, R${n + 1}), leaving R${n + 2} at the front.`)
  }
  for (let cap = 10; cap <= 184; cap++) {
    const reqs = cap + 5
    s.add('Advanced', 'LRU Prompt Cache', 'AI Systems', `An LRU prompt cache has capacity ${cap} and starts empty. It receives ${reqs} distinct prompt hashes in sequence. How many evictions occur?`, 5, [cap, reqs, 0], `The first ${cap} distinct entries fill the cache; the next 5 trigger 5 LRU evictions.`)
  }
  return s.finalize()
}

// 5. linked-lists-recursion
function buildLinkedListsRecursion() {
  const s = makeShard('linked-lists-recursion')
  for (let n = 3; n <= 177; n++) {
    s.add('Beginner', 'Linked List Links', 'Core DSA', `A singly linked list contains ${n} nodes (tail.next = null). How many non-null \`next\` pointers exist?`, n - 1, [n, n + 1, Math.max(0, n - 2)], `Every node except the tail points to a next node: ${n} - 1 = ${n - 1}.`)
  }
  for (let d = 5; d <= 179; d++) {
    s.add('Intermediate', 'Recursion Stack', 'Debug AI Code', `A naive recursive function calls \`f(n-1)\` until \`n == 0\`. For \`n = ${d}\`, what is the peak call stack depth (including base call)?`, d + 1, [d, d - 1, Math.max(1, Math.floor(Math.log2(d)))], `Frames accumulate from f(${d}) down to f(0), giving depth ${d + 1}.`)
  }
  for (let n = 4; n <= 178; n++) {
    s.add('Advanced', 'Cycle Detection', 'Core DSA', `Using Floyd's Tortoise and Hare on a linked list with ${n} nodes, what is the auxiliary space complexity?`, `O(1) for n=${n}`, [`O(${n})`, 'O(log n)', 'O(n^2)'], `Two pointers require constant extra memory O(1) regardless of list length ${n}.`)
  }
  return s.finalize()
}

// 6. trees-heaps-topk
function buildTreesHeapsTopk() {
  const s = makeShard('trees-heaps-topk')
  for (let n = 3; n <= 177; n++) {
    s.add('Beginner', 'Tree Edges', 'Core DSA', `How many edges are in any connected acyclic tree with ${n} nodes?`, n - 1, [n, n + 1, Math.floor(n / 2)], `A tree with V nodes always has V - 1 = ${n - 1} edges.`)
  }
  for (let n = 8; n <= 182; n++) {
    const h = Math.floor(Math.log2(n))
    s.add('Intermediate', 'Binary Heap Height', 'Complexity', `What is the height (edges from root to deepest leaf) of a complete binary heap with ${n} elements?`, h, [h + 1, Math.max(0, h - 1), n], `Complete binary tree height is floor(log2(${n})) = ${h}.`)
  }
  for (let n = 1000; n <= 1174; n++) {
    const k = 10 + (n % 9)
    s.add('Advanced', 'Top-K Retrieval', 'AI Systems', `To return the Top-${k} closest vectors from ${n} candidates using a min-heap of size K, how much heap memory is kept (in items)?`, k, [n, k * 2, Math.floor(n / 2)], `Maintaining a min-heap of size K=${k} runs in O(n log K) with O(K) heap space.`)
  }
  return s.finalize()
}

// 7. graphs-dag-bfs-dfs
function buildGraphsDagBfsDfs() {
  const s = makeShard('graphs-dag-bfs-dfs')
  for (let v = 4; v <= 178; v++) {
    const e = (v * (v - 1)) / 2
    s.add('Beginner', 'Complete Graph', 'Core DSA', `What is the maximum number of edges in a simple undirected graph with ${v} vertices?`, e, [v * v, v * (v - 1), v - 1], `A complete undirected graph K_${v} has V(V-1)/2 = ${e} edges.`)
  }
  for (let v = 5; v <= 179; v++) {
    const e = v * 2
    s.add('Intermediate', 'BFS / DFS Traversal', 'Complexity', `For a graph with V=${v} vertices and E=${e} edges stored as an adjacency list, what is the total BFS work (V + E)?`, v + e, [v * e, v * v, e], `Adjacency-list BFS visits each vertex and edge once: V + E = ${v + e}.`)
  }
  for (let v = 6; v <= 180; v++) {
    s.add('Advanced', 'ML Pipeline DAG', 'AI Systems', `An AI agent DAG has ${v} stages and no cycles. Which ordering guarantees every dependency runs before its consumer?`, `Topological Sort (order of ${v} nodes)`, ['Random Shuffle', 'DFS Post-Order without reverse', 'Min-Heap on node ID'], `Kahn's algorithm or reversed DFS post-order yields a valid topological order over all ${v} stages.`)
  }
  return s.finalize()
}

// 8. dp-greedy
function buildDpGreedy() {
  const s = makeShard('dp-greedy')
  for (let n = 4; n <= 178; n++) {
    s.add('Beginner', 'Fibonacci Memoization', 'Core DSA', `With memoization enabled, how many unique states are computed for \`fib(${n})\` (states 0..${n})?`, n + 1, [n, n * 2, Math.max(2, Math.floor(n / 2))], `Each integer state from 0 through ${n} is solved once: ${n + 1} states.`)
  }
  for (let n = 5; n <= 179; n++) {
    const cap = 10 + (n % 12)
    s.add('Intermediate', 'DP Table Size', 'Complexity', `A bottom-up 0/1 Knapsack DP table has ${n} items and capacity ${cap}. How many cells are in the 2D table \`dp[0..n][0..W]\`?`, (n + 1) * (cap + 1), [n * cap, n + cap, n * 2], `Including base row 0 and column 0 gives (n+1)(W+1) = ${(n + 1) * (cap + 1)} cells.`)
  }
  for (let r = 10; r <= 184; r++) {
    s.add('Advanced', 'Greedy Token Cost', 'AI Systems', `A router chooses the cheapest model meeting accuracy >= 90% per query across ${r} requests independently. Which algorithmic paradigm is this?`, `Greedy local optimum (${r} choices)`, ['Backtracking', 'Floyd-Warshall', 'Union-Find'], `Selecting the minimum-cost valid choice independently at each step is a greedy strategy.`)
  }
  return s.finalize()
}

// 9. complexity-debugging
function buildComplexityDebugging() {
  const s = makeShard('complexity-debugging')
  for (let n = 1; n <= 175; n++) {
    const iter = n * 2
    s.add('Beginner', 'Loop Count', 'Debug AI Code', `An AI-generated loop runs \`for i in range(0, ${iter}, 2)\`. How many iterations execute?`, n, [iter, n + 1, Math.max(1, n - 1)], `Stepping by 2 from 0 to ${iter - 1} executes exactly ${n} iterations.`)
  }
  for (let n = 10; n <= 184; n++) {
    s.add('Intermediate', 'Nested Loop Trap', 'Complexity', `Two nested loops each run \`n = ${n}\` times with O(1) body work. How many total inner body executions occur?`, n * n, [n * 2, n, Math.round(n * Math.log2(n))], `Nested loops execute n × n = ${n * n} times (O(n^2) TLE risk at large n).`)
  }
  for (let n = 5; n <= 179; n++) {
    s.add('Advanced', 'Off-By-One Bug', 'Debug AI Code', `AI code creates array \`arr\` of length ${n} and accesses \`arr[${n}]\` in a \`<= n\` loop. What bug occurs?`, `Off-by-one out-of-bounds access at index ${n}`, ['Integer overflow', 'Memory leak', 'Deadlock'], `Valid 0-based indices are 0..${n - 1}; index ${n} is out of bounds.`)
  }
  return s.finalize()
}

// 10. ai-era-systems
function buildAiEraSystems() {
  const s = makeShard('ai-era-systems')
  for (let batch = 2; batch <= 176; batch++) {
    const total = batch * 8
    s.add('Beginner', 'Inference Batching', 'AI Systems', `You have ${total} prompts and process them in fixed batches of ${batch}. How many batches are needed?`, 8, [batch, total, 9], `${total} / ${batch} = 8 full batches.`)
  }
  for (let dim = 64; dim <= 238; dim++) {
    const bytes = dim * 4
    s.add('Intermediate', 'Vector Storage Math', 'AI Systems', `A single float32 embedding vector (4 bytes per float) has dimension ${dim}. How many bytes does it consume?`, bytes, [dim * 2, dim, dim * 8], `Each float32 takes 4 bytes, so ${dim} × 4 = ${bytes} bytes.`)
  }
  for (let rate = 10; rate <= 184; rate++) {
    const burst = rate * 5
    s.add('Advanced', 'Token Bucket Limiter', 'AI Systems', `A token bucket refills at ${rate} req/s with burst capacity ${burst}. Starting full, how many immediate back-to-back requests pass before throttling?`, burst, [rate, rate * 2, burst + rate], `A full token bucket admits up to its burst capacity (${burst}) immediately.`)
  }
  return s.finalize()
}

const SHARDS = [
  { slug: 'arrays-strings', name: 'Arrays & Strings', description: 'Subarrays, rotations, prefix sums & edge cases', build: buildArraysStrings },
  { slug: 'hashing-sliding-window', name: 'Hashing & Window', description: 'Hash maps, load factor & LLM token sliding windows', build: buildHashingSlidingWindow },
  { slug: 'two-pointers-binary-search', name: 'Two Pointers & BS', description: 'Sorted search, overflow-safe midpoint & threshold tuning', build: buildTwoPointersBinarySearch },
  { slug: 'stack-queue-lru', name: 'Stack, Queue & LRU', description: 'LIFO/FIFO, monotonic patterns & AI prompt LRU caches', build: buildStackQueueLru },
  { slug: 'linked-lists-recursion', name: 'Linked Lists & Rec.', description: 'Pointer links, call-stack depth & cycle detection', build: buildLinkedListsRecursion },
  { slug: 'trees-heaps-topk', name: 'Trees, Heaps & Top-K', description: 'Tree bounds, binary heaps & Top-K vector retrieval', build: buildTreesHeapsTopk },
  { slug: 'graphs-dag-bfs-dfs', name: 'Graphs, DAG & BFS', description: 'Complete graphs, traversals & ML agent pipelines', build: buildGraphsDagBfsDfs },
  { slug: 'dp-greedy', name: 'DP & Greedy', description: 'Memoization, knapsack tables & greedy cost routing', build: buildDpGreedy },
  { slug: 'complexity-debugging', name: 'Complexity & Debug', description: 'Loop counts, TLE traps & AI code off-by-one bugs', build: buildComplexityDebugging },
  { slug: 'ai-era-systems', name: 'AI-Era Systems', description: 'Batching, float32 embedding memory & token buckets', build: buildAiEraSystems },
]

const manifestShards = []
let grandTotal = 0

for (const shard of SHARDS) {
  const items = shard.build()
  const ids = new Set()
  const counts = { Beginner: 0, Intermediate: 0, Advanced: 0 }
  const tags = new Set()
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`Duplicate ID: ${item.id}`)
    ids.add(item.id)
    if (item.options.length !== 4 || new Set(item.options.map(o => o.toLowerCase())).size !== 4) {
      throw new Error(`Invalid options in ${item.id}`)
    }
    if (item.correctIndex < 0 || item.correctIndex > 3) {
      throw new Error(`Invalid correctIndex in ${item.id}`)
    }
    counts[item.difficulty] += 1
    tags.add(item.tag)
  }
  const raw = JSON.stringify(items)
  fs.writeFileSync(path.join(OUT_DIR, `${shard.slug}.json`), raw, 'utf8')
  const sizeKb = Number((Buffer.byteLength(raw, 'utf8') / 1024).toFixed(1))
  grandTotal += items.length
  manifestShards.push({
    slug: shard.slug,
    name: shard.name,
    description: shard.description,
    total: items.length,
    counts,
    tags: Array.from(tags).sort(),
    sizeKb,
  })
  console.log(`✓ ${shard.slug}: ${items.length} Qs (B:${counts.Beginner}, I:${counts.Intermediate}, A:${counts.Advanced}) — ${sizeKb} KB`)
}

fs.writeFileSync(
  path.join(OUT_DIR, 'manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), grandTotal, shards: manifestShards }, null, 2),
  'utf8',
)
console.log(`\nDone! Generated ${grandTotal} total unique AI-Era DSA items across ${SHARDS.length} shards.`)

export type DuelTrack = 'Cyber' | 'DSA' | 'Python/C/SQL'

export type DuelQuestion = {
  id: string
  q: string
  options: [string, string, string, string]
  correct: number
}

export type DuelPayload = {
  id: string
  track: DuelTrack
  creator: string
  creatorScore: number | null
  creatorTimeSec: number | null
  questions: DuelQuestion[]
}

const DUEL_BANKS: Record<DuelTrack, DuelQuestion[]> = {
  Cyber: [
    { id: 'c1', q: 'Which HTTP status code indicates an unauthenticated request?', options: ['200 OK', '401 Unauthorized', '404 Not Found', '500 Server Error'], correct: 1 },
    { id: 'c2', q: 'Which permission locks down a private SSH key on Linux?', options: ['chmod 777', 'chmod 644', 'chmod 600', 'chmod 755'], correct: 2 },
    { id: 'c3', q: 'Which query style prevents SQL injection?', options: ['String concatenation', 'Parameterized queries', 'Disabling TLS', 'Base64 encoding'], correct: 1 },
    { id: 'c4', q: 'What port does DNS normally use?', options: ['22', '53', '80', '443'], correct: 1 },
    { id: 'c5', q: 'Which header stops untrusted inline script injection?', options: ['Content-Security-Policy', 'Accept-Language', 'ETag', 'Cache-Control'], correct: 0 },
    { id: 'c6', q: 'How many usable hosts are in an IPv4 /24 subnet?', options: ['256', '254', '255', '128'], correct: 1 },
  ],
  DSA: [
    { id: 'd1', q: 'Time complexity of binary search on a sorted array of n items?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], correct: 1 },
    { id: 'd2', q: 'Which data structure follows FIFO order?', options: ['Stack', 'Queue', 'Binary Heap', 'Graph'], correct: 1 },
    { id: 'd3', q: 'Best-case time complexity of quicksort / merge sort?', options: ['O(1)', 'O(n)', 'O(n log n)', 'O(n^2)'], correct: 2 },
    { id: 'd4', q: 'Which traversal of a BST outputs keys in sorted order?', options: ['Preorder', 'Inorder', 'Postorder', 'Level-order'], correct: 1 },
    { id: 'd5', q: 'Lookup time complexity of a hash table on average?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], correct: 0 },
    { id: 'd6', q: 'Which structure is ideal for BFS graph traversal?', options: ['Stack', 'Queue', 'Trie', 'Set only'], correct: 1 },
  ],
  'Python/C/SQL': [
    { id: 'p1', q: 'In Python, what does print(2 ** 3) output?', options: ['6', '8', '9', '5'], correct: 1 },
    { id: 'p2', q: 'Which SQL clause filters grouped aggregate rows?', options: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], correct: 1 },
    { id: 'p3', q: 'In C, what does the & operator return on a variable?', options: ['Value', 'Memory address', 'Size in bytes', 'Array length'], correct: 1 },
    { id: 'p4', q: 'Which Python type is immutable?', options: ['list', 'dict', 'set', 'tuple'], correct: 3 },
    { id: 'p5', q: 'Which SQL JOIN keeps all rows from the left table?', options: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'RIGHT JOIN'], correct: 1 },
    { id: 'p6', q: 'In Python, which keyword defines a generator function?', options: ['return', 'yield', 'async', 'gen'], correct: 1 },
  ],
}

export function pickDuelQuestions(track: DuelTrack): DuelQuestion[] {
  const bank = [...DUEL_BANKS[track]]
  for (let i = bank.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[bank[i], bank[j]] = [bank[j], bank[i]]
  }
  return bank.slice(0, 3)
}

export function encodeDuel(payload: DuelPayload): string {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeDuel(encoded: string): DuelPayload | null {
  if (!encoded || encoded.length > 6000) return null
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4)
    const bin = atob(padded)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<DuelPayload>
    if (!parsed || typeof parsed.id !== 'string' || !Array.isArray(parsed.questions) || parsed.questions.length !== 3) {
      return null
    }
    const validTrack: DuelTrack =
      parsed.track === 'Cyber' || parsed.track === 'DSA' || parsed.track === 'Python/C/SQL' ? parsed.track : 'Cyber'
    const cleanQ: DuelQuestion[] = []
    for (const item of parsed.questions) {
      if (
        !item ||
        typeof item.q !== 'string' ||
        !Array.isArray(item.options) ||
        item.options.length !== 4 ||
        typeof item.correct !== 'number' ||
        item.correct < 0 ||
        item.correct > 3
      ) {
        return null
      }
      cleanQ.push({
        id: String(item.id ?? 'q').slice(0, 20),
        q: item.q.slice(0, 200),
        options: [
          String(item.options[0]).slice(0, 100),
          String(item.options[1]).slice(0, 100),
          String(item.options[2]).slice(0, 100),
          String(item.options[3]).slice(0, 100),
        ],
        correct: Math.floor(item.correct),
      })
    }
    return {
      id: parsed.id.slice(0, 24),
      track: validTrack,
      creator: typeof parsed.creator === 'string' ? parsed.creator.slice(0, 48) : 'Challenger',
      creatorScore: typeof parsed.creatorScore === 'number' ? parsed.creatorScore : null,
      creatorTimeSec: typeof parsed.creatorTimeSec === 'number' ? parsed.creatorTimeSec : null,
      questions: cleanQ,
    }
  } catch {
    return null
  }
}

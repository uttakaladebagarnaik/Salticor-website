export type PracticeDifficulty = 'Beginner' | 'Intermediate' | 'Advanced'
export type CodeLang = 'Python' | 'C' | 'JavaScript'

export type DsaProblem = {
  id: string
  title: string
  difficulty: PracticeDifficulty
  topic: string
  xp: number
  statement: string
  examples: Array<{ input: string; output: string; explanation: string }>
  constraints: string[]
  starterCode: Record<CodeLang, string>
  hints: [string, string, string]
  approach: string
  timeComplexity: string
  spaceComplexity: string
}

export type ConceptQuestion = {
  id: string
  difficulty: PracticeDifficulty
  topic: string
  xp: number
  question: string
  options: [string, string, string, string]
  correctIndex: number
  explanation: string
}

export const DSA_PROBLEMS: DsaProblem[] = [
  // ================= BEGINNER (6) =================
  {
    id: 'dsa-b1',
    title: 'Find Maximum in Array',
    difficulty: 'Beginner',
    topic: 'Arrays',
    xp: 40,
    statement: 'Given a list of integers, return the largest number in the list without using built-in max helpers.',
    examples: [{ input: '[3, 9, 2, 14, 7]', output: '14', explanation: '14 is greater than all other elements.' }],
    constraints: ['1 <= n <= 10^5', '-10^9 <= arr[i] <= 10^9'],
    starterCode: {
      Python: 'def find_max(arr):\n    # Write your solution\n    pass',
      C: 'int findMax(int arr[], int n) {\n    // Write your solution\n    return 0;\n}',
      JavaScript: 'function findMax(arr) {\n  // Write your solution\n}',
    },
    hints: [
      'Start by assuming the first element is the largest.',
      'Loop through the remaining elements one by one.',
      'Whenever you see a bigger value, update your tracked maximum.',
    ],
    approach: 'Initialize `best = arr[0]`. Iterate from index `1` to `n - 1`; if `arr[i] > best`, set `best = arr[i]`. Return `best`.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
  },
  {
    id: 'dsa-b2',
    title: 'Reverse a String',
    difficulty: 'Beginner',
    topic: 'Strings',
    xp: 40,
    statement: 'Given a string `s`, return a new string with its characters in reverse order.',
    examples: [{ input: '"salticor"', output: '"rocitlas"', explanation: 'Reading characters from right to left.' }],
    constraints: ['0 <= s.length <= 10^5'],
    starterCode: {
      Python: 'def reverse_str(s):\n    # Write your solution\n    pass',
      C: 'void reverseStr(char s[]) {\n    // Write your solution\n}',
      JavaScript: 'function reverseStr(s) {\n  // Write your solution\n}',
    },
    hints: [
      'Use two pointers: one at the start and one at the end.',
      'Swap the characters at both pointers.',
      'Move left forward and right backward until they meet.',
    ],
    approach: 'Place pointers `l = 0` and `r = len - 1`. While `l < r`, swap `s[l]` and `s[r]`, then `l++` and `r--`.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n) for immutable strings / O(1) in-place',
  },
  {
    id: 'dsa-b3',
    title: 'Valid Palindrome Check',
    difficulty: 'Beginner',
    topic: 'Two Pointers',
    xp: 50,
    statement: 'Check whether a given lowercase string reads the same forward and backward.',
    examples: [{ input: '"madam"', output: 'true', explanation: 'First and last characters match moving inward.' }],
    constraints: ['1 <= s.length <= 10^5', 'Only lowercase letters'],
    starterCode: {
      Python: 'def is_palindrome(s):\n    # Write your solution\n    pass',
      C: 'int isPalindrome(char s[]) {\n    // Write your solution\n    return 0;\n}',
      JavaScript: 'function isPalindrome(s) {\n  // Write your solution\n}',
    },
    hints: [
      'Compare the first and last character.',
      'If any pair mismatches, immediately return false.',
      'If the pointers cross safely, return true.',
    ],
    approach: 'Set `l = 0`, `r = n - 1`. While `l < r`: if `s[l] !== s[r]` return `false`; otherwise move inward.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
  },
  {
    id: 'dsa-b4',
    title: 'Count Character Frequency',
    difficulty: 'Beginner',
    topic: 'Hashing',
    xp: 50,
    statement: 'Given a string, count how many times each character appears.',
    examples: [{ input: '"cyber"', output: '{c:1, y:1, b:1, e:1, r:1}', explanation: 'Each letter appears once.' }],
    constraints: ['1 <= s.length <= 10^5'],
    starterCode: {
      Python: 'def char_freq(s):\n    # Write your solution\n    pass',
      C: '// Use an int freq[256] = {0} array\nvoid charFreq(const char *s) {\n}',
      JavaScript: 'function charFreq(s) {\n  // Write your solution\n}',
    },
    hints: [
      'Create an empty dictionary/map (or 256-slot array in C).',
      'Loop over each character `ch` in the string.',
      'Increment `map[ch]` by 1 (initializing to 0 if missing).',
    ],
    approach: 'Traverse the string once, incrementing the count of each character inside a hash map.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(k) where k is unique characters',
  },
  {
    id: 'dsa-b5',
    title: 'Factorial Using Recursion',
    difficulty: 'Beginner',
    topic: 'Recursion',
    xp: 50,
    statement: 'Compute `n!` recursively for a non-negative integer `n`.',
    examples: [{ input: '5', output: '120', explanation: '5 × 4 × 3 × 2 × 1 = 120.' }],
    constraints: ['0 <= n <= 20'],
    starterCode: {
      Python: 'def factorial(n):\n    # Write your solution\n    pass',
      C: 'long long factorial(int n) {\n    // Write your solution\n    return 1;\n}',
      JavaScript: 'function factorial(n) {\n  // Write your solution\n}',
    },
    hints: [
      'Identify the base case: when `n <= 1`, return `1`.',
      'Express `n!` in terms of `(n - 1)!`.',
      'Multiply `n` by `factorial(n - 1)`.',
    ],
    approach: 'If `n <= 1`, return `1`. Otherwise return `n * factorial(n - 1)`.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n) call stack',
  },
  {
    id: 'dsa-b6',
    title: 'Two Sum (Unsorted Basics)',
    difficulty: 'Beginner',
    topic: 'Hashing',
    xp: 60,
    statement: 'Given an array of integers and a `target`, return indices of two numbers that add up to `target`.',
    examples: [{ input: 'arr = [2, 7, 11, 15], target = 9', output: '[0, 1]', explanation: 'arr[0] + arr[1] = 2 + 7 = 9.' }],
    constraints: ['2 <= n <= 10^5', 'Exactly one valid pair exists'],
    starterCode: {
      Python: 'def two_sum(arr, target):\n    # Write your solution\n    pass',
      C: '// Return indices i, j where arr[i] + arr[j] == target',
      JavaScript: 'function twoSum(arr, target) {\n  // Write your solution\n}',
    },
    hints: [
      'For each number `x`, you need `need = target - x`.',
      'Store visited numbers and their indices in a hash map.',
      'Check if `need` is already in the map before inserting `x`.',
    ],
    approach: 'Iterate with a map `seen`. Compute `need = target - arr[i]`. If `seen.has(need)` return `[seen.get(need), i]`, else store `seen.set(arr[i], i)`.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
  },

  // ================= INTERMEDIATE (6) =================
  {
    id: 'dsa-i1',
    title: 'Valid Parentheses',
    difficulty: 'Intermediate',
    topic: 'Stacks/Queues',
    xp: 90,
    statement: 'Determine if a string containing `()[]{}` has properly matched and nested brackets.',
    examples: [{ input: '"{[()]}"', output: 'true', explanation: 'Every opening bracket closes in reverse order.' }],
    constraints: ['1 <= s.length <= 10^5'],
    starterCode: {
      Python: 'def is_valid(s):\n    # Use a stack\n    pass',
      C: 'int isValid(const char *s) {\n    // Use a char stack\n    return 0;\n}',
      JavaScript: 'function isValid(s) {\n  // Use a stack\n}',
    },
    hints: [
      'Push opening brackets onto a stack.',
      'When you see a closing bracket, check the top of the stack.',
      'At the end, the stack must be completely empty.',
    ],
    approach: 'Maintain a stack and closing-to-opening map. Push openers; on closers, verify stack is non-empty and top matches. Return `stack.length === 0`.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
  },
  {
    id: 'dsa-i2',
    title: 'Binary Search Target',
    difficulty: 'Intermediate',
    topic: 'Binary Search',
    xp: 90,
    statement: 'Given a sorted ascending array and a `target`, return the index of `target` or `-1` if absent.',
    examples: [{ input: 'arr = [1, 4, 7, 10, 15], target = 10', output: '3', explanation: '10 is at index 3.' }],
    constraints: ['1 <= n <= 10^5', 'Array is strictly sorted'],
    starterCode: {
      Python: 'def binary_search(arr, target):\n    # Write your solution\n    pass',
      C: 'int binarySearch(int arr[], int n, int target) {\n    return -1;\n}',
      JavaScript: 'function binarySearch(arr, target) {\n  // Write your solution\n}',
    },
    hints: [
      'Keep `lo = 0` and `hi = n - 1`.',
      'Compute `mid = lo + Math.floor((hi - lo) / 2)` to avoid overflow.',
      'Discard half the search space based on comparing `arr[mid]` with `target`.',
    ],
    approach: 'Loop while `lo <= hi`: check `arr[mid]`. If equal return `mid`; if smaller move `lo = mid + 1`; else `hi = mid - 1`.',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
  },
  {
    id: 'dsa-i3',
    title: 'Reverse Linked List',
    difficulty: 'Intermediate',
    topic: 'Linked Lists',
    xp: 100,
    statement: 'Reverse a singly linked list iteratively and return the new head.',
    examples: [{ input: '1 -> 2 -> 3 -> null', output: '3 -> 2 -> 1 -> null', explanation: 'Each next pointer flips backward.' }],
    constraints: ['0 <= nodes <= 10^5'],
    starterCode: {
      Python: 'def reverse_list(head):\n    prev = None\n    curr = head\n    # Flip pointers\n    return prev',
      C: '// Use prev, curr, next node pointers',
      JavaScript: 'function reverseList(head) {\n  let prev = null, curr = head;\n  // Flip pointers\n  return prev;\n}',
    },
    hints: [
      'Save `curr.next` before overwriting it.',
      'Point `curr.next = prev`.',
      'Advance `prev = curr` and `curr = savedNext`.',
    ],
    approach: 'Three pointers (`prev`, `curr`, `next`). At each node save `next`, reverse `curr.next = prev`, and slide forward.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
  },
  {
    id: 'dsa-i4',
    title: 'Longest Substring Without Repeats',
    difficulty: 'Intermediate',
    topic: 'Two Pointers',
    xp: 110,
    statement: 'Return the length of the longest substring with all unique characters.',
    examples: [{ input: '"abcabcbb"', output: '3', explanation: '"abc" has length 3.' }],
    constraints: ['0 <= s.length <= 10^5'],
    starterCode: {
      Python: 'def longest_unique(s):\n    # Sliding window\n    pass',
      C: 'int longestUnique(const char *s) {\n    return 0;\n}',
      JavaScript: 'function longestUnique(s) {\n  // Sliding window\n}',
    },
    hints: [
      'Use a sliding window `[left, right]`.',
      'Track each character’s last seen index in a map.',
      'If a duplicate is inside the window, jump `left` past its previous index.',
    ],
    approach: 'Expand `right`; if `seen[ch] >= left`, move `left = seen[ch] + 1`. Update `seen[ch] = right` and `best = max(best, right - left + 1)`.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(min(n, alphabet))',
  },
  {
    id: 'dsa-i5',
    title: 'Climbing Stairs (DP Intro)',
    difficulty: 'Intermediate',
    topic: 'Dynamic Programming',
    xp: 100,
    statement: 'You can climb 1 or 2 steps at a time. Return the number of distinct ways to reach step `n`.',
    examples: [{ input: 'n = 4', output: '5', explanation: '1+1+1+1, 1+1+2, 1+2+1, 2+1+1, 2+2.' }],
    constraints: ['1 <= n <= 45'],
    starterCode: {
      Python: 'def climb_stairs(n):\n    # Write DP solution\n    pass',
      C: 'int climbStairs(int n) {\n    return 0;\n}',
      JavaScript: 'function climbStairs(n) {\n  // Write DP solution\n}',
    },
    hints: [
      'To reach step `n`, you came from step `n-1` or `n-2`.',
      'That means `ways(n) = ways(n-1) + ways(n-2)`.',
      'Only keep the last two values instead of an entire array.',
    ],
    approach: 'Use Fibonacci-style iteration with `a = 1, b = 2`. Advance up to `n` in `O(1)` space.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
  },
  {
    id: 'dsa-i6',
    title: 'Level-Order Traversal (BFS)',
    difficulty: 'Intermediate',
    topic: 'Trees/Graphs',
    xp: 110,
    statement: 'Given the root of a binary tree, return its node values grouped level by level.',
    examples: [{ input: '[3, 9, 20, null, null, 15, 7]', output: '[[3], [9, 20], [15, 7]]', explanation: 'Breadth-first level grouping.' }],
    constraints: ['0 <= nodes <= 2000'],
    starterCode: {
      Python: 'from collections import deque\ndef level_order(root):\n    pass',
      C: '// Use a queue of TreeNode pointers',
      JavaScript: 'function levelOrder(root) {\n  // Use a queue\n}',
    },
    hints: [
      'Push the root onto a FIFO queue.',
      'Process exactly `queue.length` nodes per level.',
      'Enqueue left and right children as you pop each node.',
    ],
    approach: 'Standard BFS loop tracking level size before dequeuing each wave.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
  },

  // ================= ADVANCED (6) =================
  {
    id: 'dsa-a1',
    title: '0/1 Knapsack Optimization',
    difficulty: 'Advanced',
    topic: 'Dynamic Programming',
    xp: 160,
    statement: 'Given item weights, values, and capacity `W`, maximize total value without exceeding `W` (each item used at most once).',
    examples: [{ input: 'weights=[1,3,4], vals=[15,20,30], W=4', output: '35', explanation: 'Pick weight 1 (15) + weight 3 (20).' }],
    constraints: ['1 <= n <= 200', '1 <= W <= 10^4'],
    starterCode: {
      Python: 'def knapsack(weights, values, W):\n    dp = [0] * (W + 1)\n    pass',
      C: '// Iterate capacity w from W down to weight[i]',
      JavaScript: 'function knapsack(weights, values, W) {\n  const dp = new Array(W + 1).fill(0);\n}',
    },
    hints: [
      'Define `dp[w]` as max value achievable with capacity `w`.',
      'Iterate `w` backward from `W` down to `weights[i]`.',
      'Update `dp[w] = max(dp[w], dp[w - wt] + val)`.',
    ],
    approach: '1D space-optimized DP iterating capacity in reverse so each item is counted at most once.',
    timeComplexity: 'O(n · W)',
    spaceComplexity: 'O(W)',
  },
  {
    id: 'dsa-a2',
    title: 'Number of Islands',
    difficulty: 'Advanced',
    topic: 'Trees/Graphs',
    xp: 150,
    statement: 'Given a 2D grid of `1` (land) and `0` (water), count the number of connected islands (4-directional).',
    examples: [{ input: '[[1,1,0],[0,1,0],[0,0,1]]', output: '2', explanation: 'Two separate connected land components.' }],
    constraints: ['1 <= rows, cols <= 300'],
    starterCode: {
      Python: 'def num_islands(grid):\n    # DFS/BFS flood fill\n    pass',
      C: '// DFS sinking visited land cells',
      JavaScript: 'function numIslands(grid) {\n  // DFS/BFS flood fill\n}',
    },
    hints: [
      'Scan every cell in the grid.',
      'When you hit unvisited land `1`, increment count and launch DFS/BFS.',
      'Mark connected land cells visited so they are not counted twice.',
    ],
    approach: 'Iterate grid; each fresh `1` triggers a 4-directional flood fill marking cells as `0` and increments the island counter.',
    timeComplexity: 'O(R · C)',
    spaceComplexity: 'O(R · C) worst-case recursion',
  },
  {
    id: 'dsa-a3',
    title: 'Largest Rectangle in Histogram',
    difficulty: 'Advanced',
    topic: 'Stacks/Queues',
    xp: 170,
    statement: 'Given bar heights of width 1, find the area of the largest rectangle that fits inside the histogram.',
    examples: [{ input: '[2, 1, 5, 6, 2, 3]', output: '10', explanation: 'Bars 5 and 6 form width 2 × height 5 = 10.' }],
    constraints: ['1 <= n <= 10^5'],
    starterCode: {
      Python: 'def largest_rectangle(heights):\n    # Monotonic increasing stack\n    pass',
      C: '// Maintain stack of bar indices',
      JavaScript: 'function largestRectangle(heights) {\n  // Monotonic increasing stack\n}',
    },
    hints: [
      'Use a monotonic increasing stack of indices.',
      'When a shorter bar arrives, pop taller bars and calculate their maximal width.',
      'Append a sentinel `0` at the end to flush remaining bars.',
    ],
    approach: 'Maintain increasing index stack. On drop, pop index `top`, compute `height = h[top]` and `width = stack.empty ? i : i - stack.top - 1`.',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
  },
  {
    id: 'dsa-a4',
    title: 'Search in Rotated Sorted Array',
    difficulty: 'Advanced',
    topic: 'Binary Search',
    xp: 150,
    statement: 'Find `target` in `O(log n)` time inside a sorted array that has been rotated at an unknown pivot.',
    examples: [{ input: 'arr = [4,5,6,7,0,1,2], target = 0', output: '4', explanation: '0 is at index 4.' }],
    constraints: ['1 <= n <= 10^5', 'All values distinct'],
    starterCode: {
      Python: 'def search_rotated(arr, target):\n    pass',
      C: 'int searchRotated(int arr[], int n, int target) {\n    return -1;\n}',
      JavaScript: 'function searchRotated(arr, target) {\n  // Modified binary search\n}',
    },
    hints: [
      'At least one half (`[lo..mid]` or `[mid..hi]`) is always sorted.',
      'Check if `target` lies inside the sorted half.',
      'Eliminate the other half accordingly.',
    ],
    approach: 'Standard binary search with sorted-half detection (`arr[lo] <= arr[mid]`). Narrow range to the half containing `target`.',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
  },
  {
    id: 'dsa-a5',
    title: 'Coin Change (Minimum Coins)',
    difficulty: 'Advanced',
    topic: 'Dynamic Programming',
    xp: 160,
    statement: 'Return the fewest number of coins needed to make `amount`, or `-1` if impossible.',
    examples: [{ input: 'coins = [1, 2, 5], amount = 11', output: '3', explanation: '5 + 5 + 1 = 11.' }],
    constraints: ['1 <= coins.length <= 12', '0 <= amount <= 10^4'],
    starterCode: {
      Python: 'def coin_change(coins, amount):\n    pass',
      C: 'int coinChange(int coins[], int n, int amount) {\n    return -1;\n}',
      JavaScript: 'function coinChange(coins, amount) {\n  // Bottom-up DP\n}',
    },
    hints: [
      'Initialize `dp[0] = 0` and all other slots to `Infinity`.',
      'For each `a` from `1` to `amount`, try every coin `c <= a`.',
      'Update `dp[a] = min(dp[a], dp[a - c] + 1)`.',
    ],
    approach: 'Bottom-up DP table of size `amount + 1`. Return `dp[amount]` if finite, else `-1`.',
    timeComplexity: 'O(amount · coins)',
    spaceComplexity: 'O(amount)',
  },
  {
    id: 'dsa-a6',
    title: 'Detect Cycle in Directed Graph',
    difficulty: 'Advanced',
    topic: 'Trees/Graphs',
    xp: 170,
    statement: 'Given `V` nodes and directed edges, return `true` if the graph contains a cycle.',
    examples: [{ input: 'V=3, edges=[[0,1],[1,2],[2,0]]', output: 'true', explanation: '0 -> 1 -> 2 -> 0 forms a cycle.' }],
    constraints: ['1 <= V <= 10^4'],
    starterCode: {
      Python: 'def has_cycle(V, edges):\n    # 3-color DFS or Kahn BFS\n    pass',
      C: '// 0=unvisited, 1=visiting, 2=done',
      JavaScript: 'function hasCycle(V, edges) {\n  // 3-color DFS or Kahn BFS\n}',
    },
    hints: [
      'Track three states: unvisited (0), visiting (1), done (2).',
      'A cycle exists if DFS reaches a node currently marked visiting (1).',
      'Alternatively, use Kahn’s algorithm and check if visited count < V.',
    ],
    approach: '3-color DFS across all nodes; encountering a back-edge to a `visiting` node proves a cycle exists.',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V + E)',
  },
]

export const CONCEPT_QUESTIONS: ConceptQuestion[] = [
  // Beginner (6)
  { id: 'cq-b1', difficulty: 'Beginner', topic: 'Python', xp: 20, question: 'What does `print(type(42))` output in Python?', options: ["<class 'int'>", "<class 'str'>", "<class 'float'>", '42'], correctIndex: 0, explanation: '42 is an integer literal, so Python reports `<class \'int\'>`.' },
  { id: 'cq-b2', difficulty: 'Beginner', topic: 'C/C++', xp: 20, question: 'Which header enables `printf()` in C?', options: ['stdio.h', 'stdlib.h', 'math.h', 'ctype.h'], correctIndex: 0, explanation: '`stdio.h` stands for Standard Input/Output and declares `printf()`.' },
  { id: 'cq-b3', difficulty: 'Beginner', topic: 'Java', xp: 20, question: 'Which keyword creates a new object instance in Java?', options: ['new', 'make', 'create', 'init'], correctIndex: 0, explanation: '`new` allocates memory and invokes the constructor in Java.' },
  { id: 'cq-b4', difficulty: 'Beginner', topic: 'SQL', xp: 20, question: 'Which SQL keyword fetches rows from a table?', options: ['SELECT', 'INSERT', 'UPDATE', 'DROP'], correctIndex: 0, explanation: '`SELECT` queries and retrieves rows from database tables.' },
  { id: 'cq-b5', difficulty: 'Beginner', topic: 'Linux/Networking', xp: 20, question: 'Which Linux command displays your current directory path?', options: ['pwd', 'ls', 'cd', 'cat'], correctIndex: 0, explanation: '`pwd` stands for Print Working Directory.' },
  { id: 'cq-b6', difficulty: 'Beginner', topic: 'Cybersecurity Basics', xp: 20, question: 'What does the S in HTTPS stand for?', options: ['Secure', 'Server', 'Static', 'Simple'], correctIndex: 0, explanation: 'HTTPS wraps HTTP inside TLS encryption for secure transport.' },

  // Intermediate (6)
  { id: 'cq-i1', difficulty: 'Intermediate', topic: 'Python', xp: 35, question: 'What is the output of `len({1, 2, 2, 3})`?', options: ['3', '4', '2', 'Error'], correctIndex: 0, explanation: 'Python sets store only unique items: `{1, 2, 3}` has length 3.' },
  { id: 'cq-i2', difficulty: 'Intermediate', topic: 'C/C++', xp: 35, question: 'What does the `&` operator return when placed before a variable `x`?', options: ['Memory address of x', 'Value multiplied by 2', 'Bitwise NOT of x', 'Array length'], correctIndex: 0, explanation: 'Unary `&` is the address-of operator returning a pointer to `x`.' },
  { id: 'cq-i3', difficulty: 'Intermediate', topic: 'Java', xp: 35, question: 'Which collection guarantees unique elements with O(1) average lookup?', options: ['HashSet', 'ArrayList', 'LinkedList', 'Vector'], correctIndex: 0, explanation: '`HashSet` is backed by a hash table and forbids duplicates.' },
  { id: 'cq-i4', difficulty: 'Intermediate', topic: 'SQL', xp: 35, question: 'Which clause filters aggregated groups after `GROUP BY`?', options: ['HAVING', 'WHERE', 'ORDER BY', 'DISTINCT'], correctIndex: 0, explanation: '`WHERE` filters rows before grouping; `HAVING` filters groups after.' },
  { id: 'cq-i5', difficulty: 'Intermediate', topic: 'Linux/Networking', xp: 35, question: 'What is the default port number for HTTPS?', options: ['443', '80', '22', '53'], correctIndex: 0, explanation: 'HTTPS defaults to TCP port 443 (HTTP is 80, SSH is 22, DNS is 53).' },
  { id: 'cq-i6', difficulty: 'Intermediate', topic: 'Cybersecurity Basics', xp: 35, question: 'Which defense primarily prevents SQL injection?', options: ['Parameterized queries', 'Minifying CSS', 'Longer usernames', 'Hiding view source'], correctIndex: 0, explanation: 'Parameterized queries separate SQL code from untrusted user input.' },

  // Advanced (6)
  { id: 'cq-a1', difficulty: 'Advanced', topic: 'Python', xp: 50, question: 'What is the average time complexity of checking `k in my_dict`?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], correctIndex: 0, explanation: 'Python dicts are hash tables offering O(1) average lookup time.' },
  { id: 'cq-a2', difficulty: 'Advanced', topic: 'C/C++', xp: 50, question: 'What happens if memory allocated with `malloc()` is never passed to `free()`?', options: ['Memory leak', 'Compile error', 'Automatic GC', 'Stack overflow immediately'], correctIndex: 0, explanation: 'Unfreed heap allocations stay reserved until process exit (memory leak).' },
  { id: 'cq-a3', difficulty: 'Advanced', topic: 'Java', xp: 50, question: 'Which Java concept allows a subclass to provide a specific implementation of a superclass method?', options: ['Method overriding', 'Method overloading', 'Encapsulation', 'Boxing'], correctIndex: 0, explanation: 'Overriding redefines an inherited method signature at runtime.' },
  { id: 'cq-a4', difficulty: 'Advanced', topic: 'SQL', xp: 50, question: 'Which PostgreSQL feature enforces row-level access per authenticated user?', options: ['Row Level Security (RLS)', 'Foreign Key', 'VACUUM', 'EXPLAIN'], correctIndex: 0, explanation: 'RLS attaches policy predicates evaluated on every query row.' },
  { id: 'cq-a5', difficulty: 'Advanced', topic: 'Linux/Networking', xp: 50, question: 'In TCP, what is the three-way handshake sequence?', options: ['SYN -> SYN-ACK -> ACK', 'GET -> OK -> FIN', 'ACK -> SYN -> RST', 'PING -> PONG -> ACK'], correctIndex: 0, explanation: 'TCP establishes a reliable connection via SYN, SYN-ACK, and ACK.' },
  { id: 'cq-a6', difficulty: 'Advanced', topic: 'Cybersecurity Basics', xp: 50, question: 'Why are passwords stored as salted slow hashes (e.g., bcrypt/Argon2) instead of SHA-256?', options: ['Resists rainbow tables & GPU brute force', 'Produces shorter strings', 'Allows reversing passwords', 'Removes need for HTTPS'], correctIndex: 0, explanation: 'Salts break rainbow tables; slow KDFs drastically reduce brute-force speed.' },
]

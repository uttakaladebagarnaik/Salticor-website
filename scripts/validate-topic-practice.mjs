import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve('src/data/topicPractice')
const files = [
  'dataAnalytics.ts',
  'softwareDev.ts',
  'cybersecurity.ts',
  'aiMl.ts',
  'databasesSql.ts',
  'cloudLinux.ts',
]

const ids = new Set()
const domains = new Map()
const tools = new Map()
const diffs = { Beginner: 0, Intermediate: 0, Advanced: 0 }
let executable = 0
let validator = 0
let total = 0
let errors = 0

for (const file of files) {
  const full = path.join(dir, file)
  const content = fs.readFileSync(full, 'utf8')
  const blocks = content.split(/\n  \{\n    id: '/).slice(1)
  for (const raw of blocks) {
    const idMatch = /^([^']+)'/.exec(raw)
    const id = idMatch ? idMatch[1] : '<unknown>'
    total += 1
    if (ids.has(id)) {
      console.error(`[ERROR] Duplicate id: ${id} in ${file}`)
      errors += 1
    }
    ids.add(id)

    const domainMatch = /domain:\s*'([^']+)'/.exec(raw)
    if (!domainMatch) {
      console.error(`[ERROR] Missing domain in ${id}`)
      errors += 1
    } else {
      domains.set(domainMatch[1], (domains.get(domainMatch[1]) || 0) + 1)
    }

    const toolMatch = /tool:\s*'([^']+)'/.exec(raw)
    if (!toolMatch) {
      console.error(`[ERROR] Missing tool in ${id}`)
      errors += 1
    } else {
      tools.set(toolMatch[1], (tools.get(toolMatch[1]) || 0) + 1)
    }

    const diffMatch = /difficulty:\s*'(Beginner|Intermediate|Advanced)'/.exec(raw)
    if (!diffMatch) {
      console.error(`[ERROR] Invalid difficulty in ${id}`)
      errors += 1
    } else {
      diffs[diffMatch[1]] += 1
    }

    const xpMatch = /xp:\s*(\d+)/.exec(raw)
    if (!xpMatch || Number(xpMatch[1]) <= 0) {
      console.error(`[ERROR] Invalid xp in ${id}`)
      errors += 1
    }

    const modeMatch = /mode:\s*'(executable|formula_or_query)'/.exec(raw)
    if (!modeMatch) {
      console.error(`[ERROR] Missing mode in ${id}`)
      errors += 1
    } else if (modeMatch[1] === 'executable') {
      executable += 1
      if (!raw.includes('testCases:')) {
        console.error(`[ERROR] Missing testCases in executable challenge ${id}`)
        errors += 1
      }
    } else {
      validator += 1
      if (!raw.includes('rules:')) {
        console.error(`[ERROR] Missing rules in validator challenge ${id}`)
        errors += 1
      }
    }

    for (const req of ['scenario:', 'whyItMatters:', 'deliverable:', 'examples:', 'constraints:', 'hints:', 'starterCode:']) {
      if (!raw.includes(req)) {
        console.error(`[ERROR] Missing ${req} in ${id}`)
        errors += 1
      }
    }
  }
}

console.log(`Validated ${total} Topic Practice challenges (${executable} executable, ${validator} formula/query validators):`)
console.log('  Difficulty:', diffs)
console.log('  Domains:', Object.fromEntries([...domains.entries()]))
console.log('  Tools:', Object.fromEntries([...tools.entries()].sort()))
if (errors > 0) {
  console.error(`FAILED with ${errors} error(s).`)
  process.exit(1)
}
console.log('ALL TOPIC PRACTICE CHECKS PASSED (0 errors).')

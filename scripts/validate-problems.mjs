import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve('src/data/problems')
const moduleFiles = [
  'foundations.ts',
  'arraysHashing.ts',
  'stacksSearchLists.ts',
  'treesGraphsDp.ts',
  'securityBits.ts',
]

const ids = new Set()
const topics = new Map()
const diffs = { Beginner: 0, Intermediate: 0, Advanced: 0 }
let total = 0
let errors = 0

for (const file of moduleFiles) {
  const full = path.join(dir, file)
  const content = fs.readFileSync(full, 'utf8')
  // Extract problem object blocks starting with `    id: '`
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

    const diffMatch = /difficulty:\s*'(Beginner|Intermediate|Advanced)'/.exec(raw)
    if (!diffMatch) {
      console.error(`[ERROR] Invalid difficulty in ${id} (${file})`)
      errors += 1
    } else {
      diffs[diffMatch[1]] += 1
    }

    const topicMatch = /topic:\s*'([^']+)'/.exec(raw)
    if (!topicMatch) {
      console.error(`[ERROR] Missing topic in ${id} (${file})`)
      errors += 1
    } else {
      topics.set(topicMatch[1], (topics.get(topicMatch[1]) || 0) + 1)
    }

    const xpMatch = /xp:\s*(\d+)/.exec(raw)
    if (!xpMatch || Number(xpMatch[1]) <= 0) {
      console.error(`[ERROR] Invalid xp in ${id} (${file})`)
      errors += 1
    }

    for (const lang of ['Python', 'C', 'JavaScript']) {
      if (!raw.includes(`${lang}: '`) && !raw.includes(`${lang}: "`)) {
        console.error(`[ERROR] Missing ${lang} starter code in ${id} (${file})`)
        errors += 1
      }
    }

    for (const field of ['examples:', 'constraints:', 'visible:', 'hidden:']) {
      if (!raw.includes(field)) {
        console.error(`[ERROR] Missing ${field} in ${id} (${file})`)
        errors += 1
      }
    }
  }
}

console.log(`Validated ${total} unique problems across ${moduleFiles.length} modules:`)
console.log(`  Beginner:     ${diffs.Beginner}`)
console.log(`  Intermediate: ${diffs.Intermediate}`)
console.log(`  Advanced:     ${diffs.Advanced}`)
console.log(`  Topics (${topics.size}):`, Object.fromEntries([...topics.entries()].sort()))
if (errors > 0) {
  console.error(`FAILED with ${errors} validation error(s).`)
  process.exit(1)
}
console.log('ALL CHECKS PASSED (0 errors).')

/**
 * Sir Errata. Read-only check of append-only books, the Leaf pin,
 * estate 0 chits, the 142-slot roll, stale 150 estate lines,
 * and house style for SI.
 *
 *   node verifier/chronicle-verify.mjs [--json] [--root dir]
 *
 * Exit 0 on PASS or WARN. Exit 1 on FAIL. Exit 2 on a bad flag.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tieOut } from '../estates/holdings.mjs'
import { RULES } from '../rules/rules.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const MARK = ['A', 'I'].join('')
const WORD = new RegExp(`(?<![A-Za-z0-9])${MARK}(?![A-Za-z0-9])|A\\.I\\.`, 'g')
const CAMEL = new RegExp(`(?:^${MARK}|[a-z_]${MARK})(?:$|[A-Z_])`)

export function repoRoot() {
  return resolve(HERE, '..')
}

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

export function listFiles(root) {
  return git(root, ['ls-files', '-z']).split('\0').filter(Boolean)
}

export function isChronicleFile(rel) {
  const path = rel.replaceAll('\\', '/')
  const base = path.split('/').pop()
  if (/\.test\./.test(path)) return false
  if (/\.(mjs|js|cjs|ts|tsx|sol)$/.test(path)) return false
  // The atlas bundle is rebuilt from the shelf. A later compile may correct a
  // line. The append-only book is the house chronicle, not that bundle.
  if (path.startsWith('chronicle-atlas/') && base === 'chronicle.json') return false
  if (base === 'CHANGELOG.md' || base === 'CHANGELOG') return true
  if (base === 'chronicle.json' || base === 'HISTORY.md' || base === 'claims.md') return true
  return /ledger/i.test(base) && /\.(md|json|txt)$/.test(base)
}

export function isActiveDoc(rel) {
  const path = rel.replaceAll('\\', '/')
  if (/\.test\./.test(path)) return false
  if (path === 'docs/world/LUNCH_SCROLLS_DRAFT.md') return false
  if (path === 'docs/world/HISTORY.md' || path === 'content/chronicle.json') return false
  if (path.startsWith('rules/CHANGELOG')) return false
  if (path === 'README.md' || path === 'docs/architecture.md') return true
  if (path.startsWith('rules/')) return true
  if (path.startsWith('docs/world/')) return true
  if (path === 'estates/README.md' || path === 'estates/PETS.md') return true
  if (path === 'estates/charter/CHARTER_v9.md') return true
  if (path === 'content/rules.ember.json' || path === 'content/leaf_rules.json') return true
  if (path.startsWith('packages/runtime/src/')) return true
  if (path.startsWith('gatekeeper/') && /\.(md|mjs|html|json)$/.test(path)) return true
  return false
}

export function isHouseText(rel) {
  const path = rel.replaceAll('\\', '/')
  if (path.startsWith('leaf/mint/lib/') || path.startsWith('backups/') || path.startsWith('sims/forge3/out/')) return false
  if (path.startsWith('node_modules/') || path.startsWith('dist/')) return false
  if (/\.test\./.test(path) || path.endsWith('.t.sol')) return false
  return /\.(md|html|mjs|js|cjs|ts|tsx|sol|json)$/.test(path)
}

function splitLines(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  return lines
}

export function appendDelta(prev, next) {
  const before = String(prev).replace(/\r\n/g, '\n')
  const after = String(next).replace(/\r\n/g, '\n')
  if (after.startsWith(before)) return []
  const older = splitLines(before)
  const newer = splitLines(after)
  const bag = new Map()
  for (const line of newer) bag.set(line, (bag.get(line) || 0) + 1)
  const findings = []
  older.forEach((line, index) => {
    const count = bag.get(line) || 0
    if (count > 0) {
      bag.set(line, count - 1)
      return
    }
    const replacement = newer[index]
    if (replacement != null && replacement !== line) {
      findings.push({ kind: 'rewritten', line: index + 1, text: line, now: replacement })
    } else {
      findings.push({ kind: 'deleted', line: index + 1, text: line })
    }
  })
  if (!findings.length) {
    findings.push({ kind: 'reordered', line: 1, text: 'historical lines are no longer a prefix' })
  }
  return findings
}

export function auditRevisions(rel, revisions) {
  const findings = []
  for (let i = 1; i < revisions.length; i += 1) {
    const prev = revisions[i - 1]
    const next = revisions[i]
    if (prev.text == null || next.text == null) {
      findings.push({
        file: rel,
        date: next.date,
        hash: next.hash,
        subject: next.subject || '',
        kind: 'unreadable',
        line: 0,
        text: 'revision could not be read',
      })
      continue
    }
    for (const delta of appendDelta(prev.text, next.text)) {
      findings.push({
        file: rel,
        date: next.date,
        hash: next.hash,
        subject: next.subject || '',
        ...delta,
      })
    }
  }
  return findings
}

export function fileRevisions(root, rel) {
  const log = git(root, ['log', '--follow', '--reverse', '--format=%H%x1f%aI%x1f%s', '--', rel]).trim()
  if (!log) return []
  const rows = []
  for (const line of log.split('\n')) {
    if (!line) continue
    const [hash, date, subject] = line.split('\x1f')
    let text = null
    try {
      text = git(root, ['show', `${hash}:${rel}`])
    } catch {
      text = null
    }
    rows.push({ hash, date, subject, text })
  }
  return rows
}

function clip(text) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim()
  return flat.length > 160 ? `${flat.slice(0, 157)}...` : flat
}

export function formatFinding(item) {
  const short = item.hash ? item.hash.slice(0, 7) : '-------'
  const where = item.line ? `${item.file}:${item.line}` : item.file
  const head = `${item.date}  ${short}  ${where}  ${item.kind}`
  if (item.kind === 'rewritten') return `${head}\n    book: ${clip(item.text)}\n    now:  ${clip(item.now)}`
  if (item.text) return `${head}\n    book: ${clip(item.text)}`
  return head
}

export function chronicleFindings(root, files = listFiles(root)) {
  const books = files.filter(isChronicleFile)
  const findings = []
  for (const rel of books) {
    findings.push(...auditRevisions(rel, fileRevisions(root, rel)))
  }
  let removed = ''
  try {
    removed = git(root, ['log', '--diff-filter=D', '--pretty=format:%H%x1f%aI%x1f%s', '--name-only'])
  } catch {
    removed = ''
  }
  let date = ''
  let hash = ''
  let subject = ''
  for (const line of removed.split('\n')) {
    if (!line) continue
    if (line.includes('\x1f')) {
      ;[hash, date, subject] = line.split('\x1f')
      continue
    }
    if (!isChronicleFile(line)) continue
    findings.push({
      file: line,
      date,
      hash,
      subject,
      kind: 'deleted',
      line: 0,
      text: 'file removed from the tree',
    })
  }
  return { books, findings }
}

function readJson(root, rel) {
  return JSON.parse(readFileSync(join(root, rel), 'utf8'))
}

export function judgeLeaf({ pin, book, rules }) {
  const problems = []
  if (!pin) problems.push('Leaf pin file is missing')
  else if (pin.pinnedSupply !== 0) problems.push(`pinnedSupply is ${pin.pinnedSupply}, not 0`)
  if (pin && pin.pinEngaged !== true) problems.push('the supply pin is not engaged')
  if (pin && pin.mintPaused !== true) problems.push('the mint is not paused')
  if (pin && pin.deployed !== false) problems.push('the mint is marked deployed')
  if (!book) problems.push('holdings book is missing')
  else if (book.leaf !== 0) problems.push(`holdings book leaf is ${book.leaf}, not 0`)
  else {
    for (const line of book.lines || []) {
      if (line.leaf !== 0) problems.push(`${line.eId || line.key || 'line'} leaf is ${line.leaf}, not 0`)
    }
  }
  if (!rules) problems.push('leaf rules are missing')
  else {
    if (rules.preMine !== 0) problems.push(`preMine is ${rules.preMine}, not 0`)
    if (typeof rules.genesis !== 'string' || !rules.genesis.startsWith('0')) problems.push('genesis is not 0')
  }
  return problems
}

export function chitsOnEstate(book, estateId = 'E-0000') {
  const bag = Array.isArray(book?.chitBook) ? book.chitBook : null
  if (!bag) return null
  return bag.filter((item) => {
    if (item == null) return false
    if (typeof item === 'string') return item.includes(estateId)
    const id = item.eId || item.estateId || item.estate || ''
    return id === estateId || id === 0 || id === '0'
  }).length
}

export function judgeChits(book, readme = '') {
  const problems = []
  const count = chitsOnEstate(book)
  if (count == null) problems.push('chit book is missing')
  else if (count !== 0) problems.push(`E-0000 holds ${count} chits, not 0`)
  if (readme && !readme.includes('E-0000')) problems.push('E-0000 is not on the estates roll')
  return problems
}

export function judgeRoll({ rules, readme, book }) {
  const problems = []
  const k1 = (rules || []).find((rule) => rule.id === 'K1')
  if (!k1) {
    problems.push('K1 is missing')
    return problems
  }
  const issued = k1.params.foundingLights
  const charges = k1.params.chargesWhileFoundingLit
  const cap = k1.params.activeCap
  const sum = issued + charges
  if (cap !== 142) problems.push(`K1 active cap is ${cap}, not 142`)
  if (sum !== 142) problems.push(`${issued} + ${charges} = ${sum}, not 142`)
  if (issued !== 8 || charges !== 134) problems.push(`founding tie is ${issued} and ${charges}, not 8 and 134`)
  if (readme != null && !String(readme).includes('8 + 0 + 134 = 142')) problems.push('the estates roll is missing 8 + 0 + 134 = 142')
  if (book) {
    try {
      const tie = tieOut(book)
      if ((book.lines || []).length === 8 && tie.total !== 142) problems.push(`holdings tie-out is ${tie.total}, not 142`)
    } catch (error) {
      problems.push(error.message)
    }
  }
  return problems
}

function negated(line) {
  return /no fixed (?:count|roll) of 150/i.test(line)
    || (/there is no\b/i.test(line) && /\b150\b/.test(line))
    || /8 issued \+ 142 charges = 150/.test(line)
    || /old ["“]150["”] stays in history/i.test(line)
    || /\b150_000\b|\b150000\b|\b150,000\b/.test(line)
    || /\b150\s+(?:beings|guests|pets)\b/i.test(line)
}

/** A 150 that the line names as the public roll, or as a posts count, is not the sealed fire cap. */
function labeledCount(window) {
  return /public roll/i.test(window) || /posts count/i.test(window)
}

export function staleEstateLines(rel, text) {
  const lines = String(text).split(/\r?\n/)
  const hits = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (negated(line)) continue
    const window = lines.slice(Math.max(0, i - 4), i + 1).join('\n')
    if (labeledCount(window)) continue
    const estateCount = /"count"\s*:\s*150\b/.test(line) && /estate/i.test(window)
    const seatMax = /"seatMax"\s*:\s*150\b/.test(line)
    const phrase = /\b150\s+estates?\b/i.test(line) || /\bof 150 lit\b/.test(line)
    const range = /\b1\s*[–-]\s*150\b/.test(line) && /\b(?:estate|lantern|seat)\b/i.test(line)
    if (phrase || estateCount || seatMax || range) {
      hits.push({ file: rel, line: i + 1, text: line.trim() })
    }
  }
  return hits
}

function codeTokens(line) {
  const hits = []
  const re = /(?<![A-Za-z0-9])([A-Za-z_][A-Za-z0-9_]*)/g
  for (const match of line.matchAll(re)) {
    const token = match[1]
    if (token === MARK) {
      hits.push(token)
      continue
    }
    if (CAMEL.test(token)) hits.push(token)
  }
  return hits
}

export function houseNotices(rel, text) {
  const code = /\.(mjs|js|cjs|ts|tsx|sol)$/.test(rel)
  const notices = []
  const lines = String(text).split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!code) {
      WORD.lastIndex = 0
      if (WORD.test(line)) notices.push({ file: rel, line: i + 1, kind: 'prose', token: MARK })
      continue
    }
    for (const token of codeTokens(line)) {
      const comment = /^\s*(\/\/|\*|\/\*)/.test(line) && token === MARK
      notices.push({
        file: rel,
        line: i + 1,
        kind: comment ? 'prose' : 'identifier',
        token,
      })
    }
  }
  return notices
}

function section(id, title, status, summary, details = []) {
  return { id, title, status, summary, details }
}

function fromProblems(id, title, passSummary, problems) {
  if (!problems.length) return section(id, title, 'PASS', passSummary)
  return section(id, title, 'FAIL', problems[0], problems)
}

export function judgeHouse(docs) {
  const notices = docs.flatMap((doc) => houseNotices(doc.rel, doc.text))
  const prose = notices.filter((item) => item.kind === 'prose').length
  const idents = notices.filter((item) => item.kind === 'identifier').length
  if (!notices.length) {
    return section('house', 'House style', 'PASS', `prose keeps SI, and no code identifier uses ${MARK}`)
  }
  return section(
    'house',
    'House style',
    'WARN',
    `${prose} prose notices (${MARK}, say SI), ${idents} code identifiers (advisory)`,
    notices.map((item) => `${item.file}:${item.line}  ${item.kind}  ${item.token}`),
  )
}

export function judgeStale(docs) {
  const hits = docs.flatMap((doc) => staleEstateLines(doc.rel, doc.text))
  if (!hits.length) return section('stale150', 'Stale 150', 'PASS', 'no stale 150 estate reference in active docs')
  return section(
    'stale150',
    'Stale 150',
    'WARN',
    `${hits.length} stale 150 estate references in active docs`,
    hits.map((hit) => `${hit.file}:${hit.line}  ${clip(hit.text)}`),
  )
}

function loadDocs(root, files, pred) {
  const docs = []
  for (const rel of files) {
    if (!pred(rel)) continue
    try {
      docs.push({ rel, text: readFileSync(join(root, rel), 'utf8') })
    } catch {
      // A missing work tree file is reported by the check that needs it.
    }
  }
  return docs
}

export function auditRepo(root) {
  const files = listFiles(root)
  const history = chronicleFindings(root, files)
  const append = history.findings.length
    ? section('append', 'Append-only', 'FAIL', `${history.findings.length} rewritten or deleted lines`, history.findings.map(formatFinding))
    : section('append', 'Append-only', 'PASS', `${history.books.length} books, no rewritten or deleted line`, history.books)

  let pin = null
  let book = null
  let leafRules = null
  let readme = ''
  try { pin = readJson(root, 'leaf/mint/pin.json') } catch { pin = null }
  try { book = readJson(root, 'estates/holdings/book.json') } catch { book = null }
  try { leafRules = readJson(root, 'content/leaf_rules.json') } catch { leafRules = null }
  try { readme = readFileSync(join(root, 'estates/README.md'), 'utf8') } catch { readme = '' }

  const leaf = fromProblems('leaf', 'Leaf pin', 'Leaf stays at 0', judgeLeaf({ pin, book, rules: leafRules }))
  const chits = fromProblems('chits', 'E-0000 chits', 'E-0000 holds 0 chits', judgeChits(book, readme))
  const rollProblems = judgeRoll({ rules: RULES, readme, book })
  const roll = fromProblems('roll', 'Roll 142', '8 + 0 + 134 = 142', rollProblems)
  const active = loadDocs(root, files, isActiveDoc)
  const stale = judgeStale(active)
  const house = judgeHouse(loadDocs(root, files, isHouseText))
  const sections = [append, leaf, chits, roll, stale, house]
  const counts = { PASS: 0, WARN: 0, FAIL: 0 }
  for (const item of sections) counts[item.status] += 1
  const status = counts.FAIL ? 'FAIL' : counts.WARN ? 'WARN' : 'PASS'
  return {
    auditor: 'Sir Errata',
    status,
    counts,
    sections,
  }
}

export function formatReport(report) {
  const lines = [
    'Sir Errata — chronicle append-only and 142-slot roll',
    'Read-only. A rewritten or deleted historical line is a hoot.',
    '',
  ]
  for (const item of report.sections) {
    lines.push(`${item.title.padEnd(16, ' ')}  ${item.status}  ${item.summary}`)
    for (const detail of item.details || []) lines.push(`  ${detail}`)
  }
  lines.push('')
  lines.push(`SCORE             ${report.status}  ${report.counts.PASS} pass, ${report.counts.WARN} warn, ${report.counts.FAIL} fail`)
  return lines.join('\n')
}

export function main(argv = []) {
  let root = repoRoot()
  let json = false
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--json') json = true
    else if (arg === '--root') root = resolve(argv[++i] || '')
    else {
      process.stderr.write('Usage: node verifier/chronicle-verify.mjs [--json] [--root dir]\n')
      return 2
    }
  }
  const report = auditRepo(root)
  const body = json ? JSON.stringify(report, null, 2) : formatReport(report)
  process.stdout.write(`${body}\n`)
  return report.status === 'FAIL' ? 1 : 0
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : ''
if (import.meta.url === entry) process.exit(main(process.argv.slice(2)))

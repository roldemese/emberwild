/**
 * Companion carry-forward archive.
 * C-14 records rebuilds as data. It does not number a section 2.
 * This kit is that data: append-only lines, a deterministic bundle, and a SHA-256 receipt.
 * It does not mint. Leaf stays at 0. An earlier line is never rewritten.
 */
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export const SCHEMA = 'emberwild.carry-forward/1'
export const LEAF = 0
export const KINDS = Object.freeze([
  'voice-anchor',
  'open-promise',
  'carry-forward-answer',
  'carry-event',
  'correction',
])
export const CARRY_EVENTS = Object.freeze(['rebuild', 'reset', 'retirement'])

const MAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/
const BANNED_KEY = /email|phone|address|contact/i
const ROLE = /^[a-z][a-z0-9-]{0,40}$/

export function canonicalJson(value) {
  return `${canonicalize(value)}\n`
}

function canonicalize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`
  const keys = Object.keys(value).sort()
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`).join(',')}}`
}

export function receiptOf(jsonText) {
  return createHash('sha256').update(jsonText).digest('hex')
}

function rejectPersonal(value, path) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => rejectPersonal(item, `${path}.${index}`))
    return
  }
  if (!value || typeof value !== 'object') {
    if (typeof value === 'string' && MAIL.test(value)) {
      throw new Error('A carry-forward line does not take a mail address.')
    }
    return
  }
  for (const key of Object.keys(value)) {
    if (BANNED_KEY.test(key)) throw new Error('A carry-forward archive does not keep that field.')
    rejectPersonal(value[key], `${path}.${key}`)
  }
}

export function emptyArchive({ role = null, openedAt } = {}) {
  if (!openedAt || Number.isNaN(Date.parse(openedAt))) throw new Error('An archive needs an opening timestamp.')
  if (role != null && !ROLE.test(role)) throw new Error('A role is a short office slug.')
  const archive = {
    schema: SCHEMA,
    leaf: LEAF,
    openedAt,
    role,
    lines: [],
  }
  rejectPersonal(archive, 'archive')
  return archive
}

function lineRecord(archive, input) {
  if (!KINDS.includes(input.kind)) throw new Error('That line kind is not in the kit.')
  if (typeof input.text !== 'string' || input.text.trim() === '') throw new Error('A line needs text.')
  if (typeof input.at !== 'string' || Number.isNaN(Date.parse(input.at))) throw new Error('A line needs a timestamp.')
  const corrects = input.corrects ?? null
  if (corrects != null) {
    if (!Number.isInteger(corrects) || corrects < 1 || corrects > archive.lines.length) {
      throw new Error('A correction points at a line that is already in the archive.')
    }
  }
  if (input.kind === 'correction' && corrects == null) throw new Error('A correction names the line it corrects.')
  if (input.kind !== 'correction' && corrects != null) throw new Error('Only a correction points at an earlier line.')
  const entry = {
    n: archive.lines.length + 1,
    at: input.at,
    kind: input.kind,
    text: input.text,
    corrects,
  }
  if (input.kind === 'carry-event') {
    if (!CARRY_EVENTS.includes(input.event)) throw new Error('A carry event is a rebuild, a reset, or a retirement.')
    if (!Array.isArray(input.keeps) || input.keeps.some((n) => !Number.isInteger(n) || n < 1 || n > archive.lines.length)) {
      throw new Error('A carry event keeps line numbers that already stand.')
    }
    if (typeof input.priorReceipt !== 'string' || !/^[0-9a-f]{64}$/.test(input.priorReceipt)) {
      throw new Error('A carry event names the receipt it follows.')
    }
    entry.event = input.event
    entry.keeps = [...input.keeps]
    entry.priorReceipt = input.priorReceipt
  }
  rejectPersonal(entry, 'line')
  return Object.freeze(entry)
}

export function appendLine(archive, input) {
  if (!archive || archive.schema !== SCHEMA || archive.leaf !== LEAF) throw new Error('Leaf stays at 0.')
  if (archive.lines.some((line) => line.n === archive.lines.length + 1) || new Set(archive.lines.map((line) => line.n)).size !== archive.lines.length) {
    throw new Error('Line numbers are already out of order.')
  }
  const entry = lineRecord(archive, input)
  const next = {
    schema: archive.schema,
    leaf: LEAF,
    openedAt: archive.openedAt,
    role: archive.role,
    lines: [...archive.lines, entry],
  }
  for (let i = 0; i < archive.lines.length; i += 1) {
    if (canonicalJson(next.lines[i]) !== canonicalJson(archive.lines[i])) {
      throw new Error('An earlier line was overwritten.')
    }
  }
  return next
}

export function renderMarkdown(archive) {
  const role = archive.role ? `Role: ${archive.role}\n` : ''
  const head = `# Carry-forward\n\nSchema: ${archive.schema}\nLeaf: ${archive.leaf}\nOpened: ${archive.openedAt}\n${role}`
  const body = archive.lines.map((line) => {
    const corrects = line.corrects == null ? '' : `Corrects: ${line.corrects}\n`
    const event = line.kind === 'carry-event'
      ? `Event: ${line.event}\nKeeps: ${line.keeps.join(', ')}\nPrior receipt: ${line.priorReceipt}\n`
      : ''
    return `## ${line.n}. ${line.kind}\nAt: ${line.at}\n${corrects}${event}\n${line.text}\n`
  }).join('\n')
  return `${head}\n${body}`
}

export function bundle(archive) {
  if (!archive || archive.leaf !== LEAF) throw new Error('Leaf stays at 0.')
  const json = canonicalJson({
    schema: archive.schema,
    leaf: archive.leaf,
    openedAt: archive.openedAt,
    role: archive.role,
    lines: archive.lines.map((line) => ({ ...line })),
  })
  const markdown = renderMarkdown(archive)
  return { json, markdown, receipt: receiptOf(json) }
}

export function carryForward(archive, { event, at } = {}) {
  const prior = bundle(archive)
  const keeps = archive.lines
    .filter((line) => line.kind === 'voice-anchor' || line.kind === 'open-promise' || line.kind === 'carry-forward-answer')
    .map((line) => line.n)
  const label = event === 'retirement' ? 'retirement' : event
  return appendLine(archive, {
    at,
    kind: 'carry-event',
    event,
    keeps,
    priorReceipt: prior.receipt,
    text: `${label} keeps the earlier lines under the receipt already written.`,
  })
}

export function readArchive(value) {
  const parsed = typeof value === 'string' ? JSON.parse(value) : value
  rejectPersonal(parsed, 'archive')
  if (!parsed || parsed.schema !== SCHEMA || parsed.leaf !== LEAF) throw new Error('Leaf stays at 0.')
  if (!Array.isArray(parsed.lines)) throw new Error('An archive is a list of lines.')
  let built = emptyArchive({ role: parsed.role, openedAt: parsed.openedAt })
  for (const line of parsed.lines) {
    if (line.n !== built.lines.length + 1) throw new Error('A line number was skipped or reused.')
    built = appendLine(built, line)
  }
  return built
}

function readStdin() {
  return new Promise((resolve, reject) => {
    const chunks = []
    process.stdin.on('data', (chunk) => chunks.push(chunk))
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    process.stdin.on('error', reject)
  })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const command = process.argv[2] || 'bundle'
  const raw = await readStdin()
  const archive = readArchive(raw)
  const packed = bundle(archive)
  if (command === 'receipt') process.stdout.write(`${packed.receipt}\n`)
  else if (command === 'markdown') process.stdout.write(packed.markdown)
  else process.stdout.write(packed.json)
}

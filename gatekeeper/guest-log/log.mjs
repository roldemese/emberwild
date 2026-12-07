/**
 * Black-hole guest log. Separate from the door register.
 * A session mark is random and local. The raw log is append-only.
 * A shown line is opt-in and keeps only a name or mark, a date, and an optional line.
 */
import { createHash, randomBytes } from 'node:crypto'

export const LINE_MAX = 200
export const NAME_MAX = 80
const GENESIS = '0'.repeat(64)
const MARK = /^[0-9a-f]{32}$/
const CONTROL = /[\u0000-\u001f\u007f]/
const MARKUP = /[<>]/
const DANGEROUS = /(?:^|[^a-z0-9])(?:javascript|data)\s*:/i
const MAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/
const PHONE = /(?:\(\d{3}\)[\s.-]*\d{3}|\b\d{3}[\s.-]\d{3})[\s.-]\d{4}\b|\+\d[\d\s()-]{8,}\d/
const NETWORK = /\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:[0-9a-f]{0,4}:){2,}[0-9a-f:]+\b/i
const HANDLE = /\b[a-z0-9][a-z0-9._-]*:[a-z0-9][a-z0-9._-]*\b/i
const DROPPED = /^(?:ip|ips|useragent|user-agent|cookie|cookies|handle|handles|email|e-mail|phone|telephone|address|legalname|legal-name|payment|payments|password|credential|credentials|tracking|tracker|token|secret)$/i

export function openLog() {
  return { entries: [], shown: [] }
}

export function issueMark() {
  return { mark: randomBytes(16).toString('hex') }
}

function chainHash(prev, body) {
  return createHash('sha256').update(`${prev}\n${body}`).digest('hex')
}

function previous(log) {
  return log.entries.length === 0 ? GENESIS : log.entries.at(-1).hash
}

function textOf(value) {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function stripFormat(text) {
  let out = ''
  for (const ch of text) {
    if (/\p{Cf}/u.test(ch)) continue
    out += ch
  }
  return out
}

function unsafe(value) {
  const text = stripFormat(textOf(value))
  if (!text) return false
  return CONTROL.test(text) || MARKUP.test(text) || DANGEROUS.test(text) || MAIL.test(text) || PHONE.test(text) || NETWORK.test(text) || HANDLE.test(text)
}

function dirtyKey(key) {
  return DROPPED.test(String(key).replace(/[_\s]/g, ''))
}

function payloadDirty(extra) {
  if (!extra || typeof extra !== 'object') return false
  for (const [key, value] of Object.entries(extra)) {
    if (dirtyKey(key)) return true
    if (key === 'at') continue
    if (unsafe(value)) return true
  }
  return false
}

function usableMark(mark) {
  return typeof mark === 'string' && MARK.test(mark) ? mark : issueMark().mark
}

function append(log, mark, step, at) {
  const body = JSON.stringify({ mark: usableMark(mark), step, at: typeof at === 'string' ? at : '' })
  const entry = Object.freeze({ body, hash: chainHash(previous(log), body) })
  log.entries.push(entry)
  return entry
}

export function record(log, mark, step, extra = {}) {
  const at = typeof extra.at === 'string' ? extra.at : ''
  if (payloadDirty(extra) || unsafe(step) || unsafe(mark)) {
    return { ok: false, entry: append(log, usableMark(mark), 'rejected', at) }
  }
  return { ok: true, entry: append(log, mark, String(step ?? ''), at) }
}

function clipped(value, max) {
  const text = textOf(value).trim()
  if (!text || text.length > max || unsafe(text)) return null
  return text
}

export function show(log, input = {}) {
  const at = typeof input.at === 'string' ? input.at : ''
  const mark = usableMark(input.mark)
  if (payloadDirty(input)) {
    return { ok: false, entry: append(log, mark, 'rejected', at) }
  }
  const name = clipped(input.name, NAME_MAX)
  const line = input.line == null || textOf(input.line).trim() === '' ? '' : clipped(input.line, LINE_MAX)
  const lineRefused = textOf(input.line).trim() !== '' && line == null
  if (!name || !at || lineRefused) {
    return { ok: false, entry: append(log, mark, 'rejected', at) }
  }
  const row = Object.freeze({ name, at, line })
  log.shown.push(row)
  return { ok: true, row, entry: append(log, mark, 'shown', at) }
}

export function correct(log, input = {}) {
  return show(log, input)
}

export function rewrite() {
  throw new Error('The log is append-only. A correction is a new line.')
}

export function replay(entries) {
  let prev = GENESIS
  for (const entry of entries) {
    const next = chainHash(prev, entry.body)
    if (next !== entry.hash) return { ok: false }
    prev = next
  }
  return { ok: true, chain: prev }
}

export function publicShown(log) {
  return log.shown.map((row) => ({ name: row.name, at: row.at, line: row.line }))
}

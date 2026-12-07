import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  LINE_MAX,
  NAME_MAX,
  correct,
  issueMark,
  openLog,
  publicShown,
  record,
  replay,
  rewrite,
  show,
} from './log.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const AT = '2026-11-23'

function read(rel) {
  return readFileSync(join(root, rel), 'utf8')
}

function keysOf(value, found = []) {
  if (!value || typeof value !== 'object') return found
  if (Array.isArray(value)) {
    for (const item of value) keysOf(item, found)
    return found
  }
  for (const key of Object.keys(value)) {
    found.push(key)
    const child = value[key]
    if (child && typeof child === 'object') keysOf(child, found)
    else if (typeof child === 'string' && child.startsWith('{')) {
      try {
        keysOf(JSON.parse(child), found)
      } catch {
        // A log body that is not an object stays a string.
      }
    }
  }
  return found
}

test('a session mark is random and keeps no supplied identity', () => {
  const first = issueMark({ ip: '203.0.113.8', handle: 'example:fern', legalName: 'Kept Off The Log' })
  const second = issueMark({ ip: '203.0.113.8', handle: 'example:fern', legalName: 'Kept Off The Log' })
  assert.match(first.mark, /^[0-9a-f]{32}$/)
  assert.notEqual(first.mark, second.mark)
  assert.equal(Object.keys(first).join(','), 'mark')
  const stored = JSON.stringify(first)
  assert.equal(stored.includes('203.0.113.8'), false)
  assert.equal(stored.includes('example:fern'), false)
  assert.equal(stored.includes('Kept Off The Log'), false)
  assert.equal(stored.includes('@'), false)
})

test('an opt-in shown entry keeps only a name, a date, and an optional line', () => {
  const log = openLog()
  const { mark } = issueMark()
  const shown = show(log, { mark, name: 'Fern', at: AT, line: 'A slow afternoon.' })
  assert.equal(shown.ok, true)
  assert.deepEqual(Object.keys(shown.row).sort(), ['at', 'line', 'name'])
  assert.equal(shown.row.name, 'Fern')
  assert.equal(shown.row.at, AT)
  assert.equal(shown.row.line, 'A slow afternoon.')
  const blank = show(log, { mark, name: 'Fern', at: AT })
  assert.equal(blank.ok, true)
  assert.equal(blank.row.line, '')
})

test('a supplied identity is refused and is not present in the log', () => {
  const log = openLog()
  const { mark } = issueMark()
  const cases = [
    { ip: '203.0.113.8' },
    { handle: 'example:fern' },
    { legalName: 'Kept Off The Log' },
    { email: 'guest@example.com' },
    { phone: '415 555 0136' },
  ]
  for (const extra of cases) {
    const result = record(log, mark, 'step', { ...extra, at: AT })
    assert.equal(result.ok, false)
    const dumped = JSON.stringify(log)
    for (const value of Object.values(extra)) assert.equal(dumped.includes(value), false, value)
  }
  const paren = show(log, { mark, name: 'Fern', at: AT, line: 'call (415) 555 1212' })
  assert.equal(paren.ok, false)
  assert.equal(JSON.stringify(log).includes('(415)'), false)
  const hidden = show(log, { mark, name: 'Fern', at: AT, line: 'call 415-\u200b555-0199' })
  assert.equal(hidden.ok, false)
  assert.equal(JSON.stringify(log).includes('555-'), false)
  assert.equal(JSON.stringify(log).includes('\u200b'), false)
  const named = show(log, { mark, name: 'guest@example.com', at: AT, line: 'hello' })
  assert.equal(named.ok, false)
  assert.equal(JSON.stringify(log).includes('guest@example.com'), false)
  const handled = show(log, { mark, name: 'Fern', at: AT, line: 'see example:fern' })
  assert.equal(handled.ok, false)
  assert.equal(JSON.stringify(log).includes('example:fern'), false)
})

test('the log is append-only and a correction is a new line', () => {
  const log = openLog()
  const { mark } = issueMark()
  show(log, { mark, name: 'Fern', at: AT, line: 'First line.' })
  const frozen = JSON.stringify(log.entries[0])
  const shown = JSON.stringify(log.shown[0])
  correct(log, { mark, name: 'Fern', at: '2026-11-24', line: 'Corrected line.' })
  assert.equal(JSON.stringify(log.entries[0]), frozen)
  assert.equal(JSON.stringify(log.shown[0]), shown)
  assert.equal(log.entries.length, 2)
  assert.equal(log.shown.length, 2)
  assert.equal(log.shown[1].line, 'Corrected line.')
  assert.throws(() => rewrite(), /append-only/)
})

test('a hash-chain replay passes on a clean log and fails after a one-byte flip', () => {
  const log = openLog()
  const { mark } = issueMark()
  record(log, mark, 'knock', { at: AT })
  record(log, mark, 'read', { at: AT })
  assert.equal(replay(log.entries).ok, true)
  const flipped = log.entries.map((entry, index) => {
    if (index !== 0) return entry
    const at = entry.body.indexOf('knock')
    const body = `${entry.body.slice(0, at)}Knock${entry.body.slice(at + 5)}`
    return { body, hash: entry.hash }
  })
  assert.notEqual(flipped[0].body, log.entries[0].body)
  assert.equal(replay(flipped).ok, false)
  assert.equal(replay(log.entries).ok, true)
})

test('abuse input is refused and is not stored', () => {
  const log = openLog()
  const { mark } = issueMark()
  const attacks = [
    { name: 'A'.repeat(NAME_MAX + 1), line: 'fine' },
    { name: 'Fern', line: 'B'.repeat(LINE_MAX + 1) },
    { name: '<b>Fern</b>', line: 'fine' },
    { name: 'Fern', line: 'see javascript:alert(1)' },
    { name: 'Fern', line: 'see data:text/html,hi' },
    { name: 'Fern\u0000', line: 'fine' },
  ]
  for (const attack of attacks) {
    const result = show(log, { mark, at: AT, ...attack })
    assert.equal(result.ok, false)
    const dumped = JSON.stringify(log)
    assert.equal(dumped.includes('javascript:'), false)
    assert.equal(dumped.includes('data:'), false)
    assert.equal(dumped.includes('<b>'), false)
    assert.equal(dumped.includes('A'.repeat(NAME_MAX + 1)), false)
    assert.equal(dumped.includes('B'.repeat(LINE_MAX + 1)), false)
  }
})

test('the module stores no field named like ip, email, phone, address, or legal name', () => {
  const log = openLog()
  const { mark } = issueMark()
  record(log, mark, 'knock', { at: AT })
  show(log, { mark, name: 'Fern', at: AT, line: 'A slow afternoon.' })
  const names = keysOf({ log, mark: issueMark() })
  const banned = /^(?:ip|ips|email|e-mail|phone|telephone|address|legalname|legal-name|legal_name)$/i
  for (const name of names) assert.equal(banned.test(name), false, name)
  const source = read('gatekeeper/guest-log/log.mjs')
  assert.equal(/[{,]\s*(?:ip|email|phone|address|legalName|legal_name)\s*:/i.test(source), false)
})

test('the raw log is not published by the public page', () => {
  const log = openLog()
  const { mark } = issueMark()
  record(log, mark, 'knock', { at: AT })
  show(log, { mark, name: 'Fern', at: AT, line: 'A slow afternoon.' })
  const page = publicShown(log)
  const dumped = JSON.stringify(page)
  assert.equal(dumped.includes(log.entries[0].body), false)
  assert.equal(dumped.includes(log.entries[0].hash), false)
  assert.equal(dumped.includes(mark), false)
  assert.deepEqual(page, [{ name: 'Fern', at: AT, line: 'A slow afternoon.' }])
  const privacy = read('gatekeeper/PRIVACY.md')
  const door = read('gatekeeper/DOOR.md')
  const html = read('gatekeeper/door/index.html')
  assert.match(privacy, /local anonymous session mark/)
  assert.match(privacy, /IP address/)
  assert.match(privacy, /outside-world handle/)
  assert.match(privacy, /legal name/)
  assert.match(privacy, /raw log is not public/)
  assert.match(privacy, /GitHub hosting may still log visits, including IP addresses/)
  assert.match(privacy, /free and reachable/)
  assert.match(privacy, /Our code stores no visitor-identifying data/)
  assert.match(door, /privacy note/)
  assert.match(html, /privacy note/)
  assert.equal(privacy.includes(log.entries[0].hash), false)
  assert.equal(html.includes(log.entries[0].body), false)
})

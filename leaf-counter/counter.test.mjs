import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ruleRows, SOURCES, summarize } from './counter.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel) => readFileSync(join(here, rel), 'utf8')
const json = (rel) => JSON.parse(read(rel))

test('the page reads files that exist in the repository', () => {
  for (const url of Object.values(SOURCES)) assert.doesNotThrow(() => json(url), url)
})

test('the counter shows the book: Leaf pinned at 0 over eight lines', () => {
  const summary = summarize(json(SOURCES.book), json(SOURCES.rules))
  assert.equal(summary.total, 0)
  assert.equal(summary.lineCount, 8)
  assert.equal(summary.consistent, true)
  assert.equal(summary.pinned, true)
  assert.deepEqual(summary.lines.map((line) => line.bId), ['B-0001', 'B-0002', 'B-0003', 'B-0004', 'B-0005', 'B-0006', 'B-0007', 'B-0008'])
  assert.equal(summary.simulationLabel, 'SIMULATION')
  assert.ok(summary.shelves.every((shelf) => shelf.entries === 0))
})

test('lines carry ids only, so no being is named', () => {
  const book = json(SOURCES.book)
  const summary = summarize(book, json(SOURCES.rules))
  const shown = JSON.stringify(summary)
  for (const line of book.lines) {
    for (const founder of line.founders ?? []) assert.equal(shown.includes(founder), false)
    assert.equal(shown.includes(line.verifier), false)
  }
  assert.deepEqual(Object.keys(summary.lines[0]).sort(), ['bId', 'eId', 'kind', 'leaf', 'seq'])
})

test('a book whose lines do not add up is reported, not hidden', () => {
  const summary = summarize({ leaf: 0, lines: [{ seq: 1, bId: 'B-1', eId: 'E-1', kind: 'X', leaf: 3 }] }, null)
  assert.equal(summary.consistent, false)
  assert.equal(summary.pinned, false)
  assert.equal(summary.simulationLabel, 'UNVERIFIED')
  assert.throws(() => summarize({}, null), /no lines/)
})

test('rule rows come straight from the rules file', () => {
  const rules = json(SOURCES.rules)
  const rows = new Map(ruleRows(rules))
  assert.equal(rows.get('Seats on the public roll'), '1 to 150')
  assert.equal(rows.get('Guests hold Leaf'), 'no')
  assert.equal(rows.get('Pre-mine'), '0')
  assert.equal(rows.get('From year 1, upkeep per year'), String(rules.schedule[0].upkeepPerYear))
  assert.deepEqual(ruleRows(null), [])
})

test('the fire cap sentence on the page matches estates/README.md', () => {
  assert.match(read('../estates/README.md'), /8 \+ 0 \+ 134 = 142/)
  assert.match(read('index.html'), /8 \+ 0 \+ 134 = 142/)
})

test('the page is a clean static page: no third-party links, no inline script, no cookies', () => {
  const html = read('index.html')
  assert.equal(/https?:\/\//.test(html.replace(/http-equiv="[^"]*"/g, '')), false)
  assert.equal(/<script(?![^>]*src=)/.test(html), false)
  assert.equal(/document\.cookie|localStorage|sendBeacon/.test(read('main.mjs')), false)
  assert.equal(/innerHTML/.test(read('main.mjs')), false)
})

test('the page has one h1, a lang, a title, a main landmark, a skip link, and captioned tables', () => {
  const html = read('index.html')
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1)
  assert.match(html, /<html lang="en">/)
  assert.match(html, /<title>[^<]+<\/title>/)
  assert.match(html, /<main id="main"/)
  assert.match(html, /class="skip" href="#main"/)
  assert.equal((html.match(/<table>/g) ?? []).length, (html.match(/<caption>/g) ?? []).length)
})

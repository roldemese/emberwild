import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { build, day, parseArgs, renderChangelog } from './changelog.mjs'

const sample = [
  { number: 2, title: 'Second', mergedAt: '2026-11-24T10:00:00Z' },
  { number: 1, title: 'First', mergedAt: '2026-11-23T23:59:59Z' },
  { number: 3, title: 'Third', mergedAt: '2026-11-24T11:00:00Z' },
  { number: 4, title: 'Never merged', mergedAt: null },
  { number: 5, title: 'Bad date', mergedAt: 'not a date' },
]

test('groups merged pull requests by UTC day, newest first', () => {
  const text = renderChangelog(sample, { asOf: '2026-12-04' })
  assert.match(text, / 3 merged\./)
  assert.ok(text.indexOf('## 2026-11-24') < text.indexOf('## 2026-11-23'))
  assert.ok(text.indexOf('- Third (#3)') < text.indexOf('- Second (#2)'))
  assert.match(text, /as of 2026-12-04/)
})

test('skips pull requests that are not merged', () => {
  const text = renderChangelog(sample)
  assert.doesNotMatch(text, /Never merged/)
  assert.doesNotMatch(text, /Bad date/)
})

test('a title override replaces the title and nothing else', () => {
  const text = renderChangelog(sample, { titles: { 2: 'Renamed' } })
  assert.match(text, /- Renamed \(#2\)/)
  assert.doesNotMatch(text, /- Second \(#2\)/)
})

test('the UTC day is used, not the local day', () => {
  assert.equal(day('2026-11-23T23:59:59Z'), '2026-11-23')
  assert.equal(day('2026-11-24T00:00:00Z'), '2026-11-24')
})

test('notes are appended after the list', () => {
  const text = renderChangelog(sample, { notes: '## Notes\n\nA note.' })
  assert.ok(text.indexOf('(#1)') < text.indexOf('## Notes'))
  assert.ok(text.endsWith('A note.\n'))
})

test('arguments: a file, an as-of date, and nothing else', () => {
  assert.deepEqual(parseArgs(['list.json', '--as-of', '2026-12-04']), { file: 'list.json', asOf: '2026-12-04' })
  assert.deepEqual(parseArgs([]), { file: null, asOf: undefined })
  assert.throws(() => parseArgs(['--nope']), /unknown option/)
})

test('input that is not a list is refused', () => {
  assert.throws(() => build('{}'), /JSON list/)
})

test('the committed CHANGELOG lists each pull request once', () => {
  const text = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
  const listed = [...text.matchAll(/^- .* \(#(\d+)\)$/gm)].map((match) => match[1])
  assert.equal(new Set(listed).size, listed.length)
  assert.ok(listed.length > 0)
})

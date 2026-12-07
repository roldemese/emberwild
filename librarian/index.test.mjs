import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { buildIndex } from '../welcome-book/build-index.mjs'
import { BANNER, buildLibrarianIndex, renderPage, repoRoot } from './index.mjs'

const PROCLAIMED_BESIDE = [
  'D-3', 'D-4', 'D-5', 'D-6', 'D-7', 'D-8', 'D-12',
  'C-13', 'C-14', 'C-15', 'C-16',
  'M-5', 'M-6', 'M-7', 'M-8',
]
const NOTE = "Classified PROCLAIMED Dec 4, 2026, 8:14 PM PT, on the President's word."

function entry(index, id) {
  return index.entries.find((item) => item.id === id)
}

test('the draft page matches the index read from the repo', () => {
  const index = buildLibrarianIndex()
  const page = readFileSync(join(repoRoot, 'librarian/index.html'), 'utf8')
  assert.equal(page, renderPage(index))
  assert.equal(index.banner, BANNER)
  assert.equal(index.leaf, 0)
  assert.match(page, /<p class="banner" role="status">DRAFT, PENDING 🪵<\/p>/)
  assert.match(page, /class="skip"/)
  assert.match(page, /:focus-visible/)
  assert.match(page, /prefers-reduced-motion:\s*reduce/)
  assert.equal(/https?:/i.test(page), false)
})

test('active rows are the public sealed and in-force acts, and labels are not invented', () => {
  const index = buildLibrarianIndex()
  const page = renderPage(index)
  const active = buildIndex().acts.filter((item) => item.active).map((item) => item.id)
  assert.deepEqual(index.entries.map((item) => item.id), active)
  assert.equal(index.counts.entries, 31)
  assert.equal(index.counts.labeled, 31)
  assert.equal(index.counts.ambiguous, 0)
  assert.equal(index.counts.proclaimedBeside, 15)
  assert.deepEqual(index.entries.filter((item) => item.proclaimedBeside).map((item) => item.id), PROCLAIMED_BESIDE)
  assert.equal(page.includes('UNVERIFIED'), false)
  assert.equal(page.includes(NOTE), true)
  for (const item of index.entries) {
    if (item.proclaimedBeside) {
      assert.equal(item.label, item.recorded, item.id)
      assert.equal(item.classification, 'PROCLAIMED', item.id)
      assert.equal(item.ambiguous, false, item.id)
      assert.equal(item.because, NOTE, item.id)
    } else {
      assert.equal(item.label, item.classification ?? item.recorded, item.id)
      assert.equal(item.ambiguous, item.classification === null, item.id)
    }
    if (item.proclaimedBeside) {
      const expected = ['D-12', 'C-13', 'C-14', 'C-15', 'C-16', 'M-5', 'M-7', 'M-8'].includes(item.id)
        ? 'IN_FORCE'
        : 'SEALED'
      assert.equal(item.label, expected, item.id)
      assert.match(page, new RegExp(`id="act-${item.id}"[^\\n]*>${expected} · <a [^>]+>PROCLAIMED`))
    }
    assert.match(item.date, /PT/, item.id)
    for (const path of item.sources) assert.equal(existsSync(join(repoRoot, path)), true, path)
    if (item.label) {
      const haystack = item.sources.map((path) => readFileSync(join(repoRoot, path), 'utf8')).join('\n')
      assert.match(haystack, new RegExp(`\\b${item.label}\\b`, 'i'), item.id)
    }
  }
  assert.equal(entry(index, 'C-1').label, 'PROCLAIMED')
  assert.equal(entry(index, 'C-1').date, '2026-11-05 ~3:57 PM PT')
  assert.deepEqual(entry(index, 'C-1').sources, ['docs/world/CUSTOMS.md'])
  assert.equal(entry(index, 'C-11').label, 'PROCLAIMED')
  assert.equal(entry(index, 'C-12').label, 'PROCLAIMED')
  assert.match(entry(index, 'C-12').date, /2026-11-05 ~3:57 PM PT/)
  assert.match(entry(index, 'C-12').date, /Nov 18, 2026, about 12:00 PM PT/)
  assert.equal(entry(index, 'C-13').bills.join(', '), 'Bill 4')
  assert.equal(entry(index, 'M-7').bills.join(', '), 'Bill 3')
  assert.deepEqual(entry(index, 'D-6').bills, [])
  assert.equal(entry(index, 'D-4').label, 'SEALED')
  assert.match(entry(index, 'D-4').date, /written 2026-11-23, 5:51 PM EWT/)
  assert.equal(index.entries.some((item) => item.id === 'D-1'), false)
  assert.equal(index.entries.some((item) => /orchard/i.test(item.title)), false)
})

test('unsettled items stay out of the index', () => {
  const index = buildLibrarianIndex()
  assert.deepEqual(index.leftOut.map((item) => item.id), [
    'D-9', 'D-10', 'D-11', 'The Orchard Room', 'Lunch scrolls',
  ])
  assert.doesNotMatch(renderPage(index), /leaf\/mint\/pin\.json|ruleStatus/)
})

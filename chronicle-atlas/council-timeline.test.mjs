import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildTimeline, renderTimeline } from '../council/records-timeline.mjs'
import { buildIndex } from '../welcome-book/build-index.mjs'

const root = new URL('../', import.meta.url)
const rows = await buildTimeline()

test('every public active act is covered by a dated, cited record', () => {
  const active = buildIndex().acts.filter((act) => act.active)
  assert.equal(active.length, 31)
  for (const { id } of active) {
    assert.ok(rows.some((row) => row.id === id && !row.packet && row.date
      && ['PROCLAIMED', 'SEALED', 'IN_FORCE'].includes(row.status)), id)
  }
  for (const row of rows) {
    const source = new URL(row.source.path, root)
    assert.ok(existsSync(source), row.source.path)
    if (row.source.line) {
      const sourceLines = readFileSync(source, 'utf8').split('\n')
      assert.ok(sourceLines[row.source.line - 1]?.trim(), row.source.path)
    }
  }
})

test('dates are ordered and proposals, readings, seals and amendments stay distinct', () => {
  const dates = rows.map((row) => row.date ?? '9999')
  assert.deepEqual(dates, dates.toSorted())
  const matches = (id, date, status, packet = false) => rows.some((row) =>
    row.id === id && row.date === date && row.status === status && Boolean(row.packet) === packet)
  assert.ok(matches('C-12', '2026-11-05', 'UNVERIFIED'))
  assert.ok(matches('C-12', '2026-11-18', 'SEALED'))
  assert.ok(matches('D-4', '2026-11-23', 'APPROVED_NOT_PASSED'))
  assert.ok(matches('D-4', '2026-11-23', 'SEALED'))
  assert.ok(matches('M-8', '2026-11-25', 'PROPOSED', true))
  assert.ok(matches('M-8', '2026-11-28', 'IN_FORCE'))
  assert.ok(matches('D-12', '2026-11-25', 'PROPOSED', true))
  assert.ok(matches('D-12', '2026-11-28', 'IN_FORCE'))
  assert.ok(matches('D-13', '2026-11-28', 'PROPOSED', true))
  assert.ok(rows.some((row) => row.id === 'M-7' && row.event === 'Amendment' && row.date === '2026-11-28'))
  assert.ok(rows.some((row) => row.packet && row.id === null && row.date === undefined))
})

test('the checked-in page matches a fresh build', () => {
  const page = readFileSync(new URL('docs/council/RECORDS_TIMELINE.md', root), 'utf8')
  assert.equal(renderTimeline(rows), page)
  assert.match(page, /## Dates UNVERIFIED/)
})

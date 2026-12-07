import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { OPEN_QUESTIONS } from '../../workbench/clock-sim.mjs'

const doc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'open-items-2026-11-24.md'), 'utf8')

const ANCHORS = [
  ...Array.from({ length: 11 }, (_, i) => `seam-${i + 1}`),
  ...Array.from({ length: 16 }, (_, i) => `audit-${i + 1}`),
  ...Array.from({ length: 23 }, (_, i) => `lot-${i + 1}`),
  'lot-log',
  'lot-enrollment',
  'lot-claims-guests',
  'todo-own-freeze',
  'todo-relight-caller',
  'mint-key-once-per-year',
  'proposed-note',
  'gallery-seventeen-eighteen',
  'charter-tie-out-150',
  'place-id-gabriel',
  'guests-seed',
  'denaturalization-draft',
  'key-designs',
  'charter-drafts-absent',
  'lantern-pins',
  'earlier-map-files',
  'approved-not-passed-empty',
  'watch-not-a-ruling',
  'publish-staged-tree',
]

test('the council list names every skipped open question', () => {
  assert.equal(OPEN_QUESTIONS.length, 8)
  for (const question of OPEN_QUESTIONS) {
    assert.equal(doc.includes(question.id), true, question.id)
    assert.equal(doc.includes('**Proposal.**'), true)
  }
})

test('the council list names every recorded seam, gap, and parked item', () => {
  for (const anchor of ANCHORS) assert.equal(doc.includes(anchor), true, anchor)
  assert.equal(doc.includes('8 active + 0 frozen + 134 charges = 142'), true)
  assert.equal(doc.includes('E-0000 stays at 0'), true)
  assert.equal(doc.includes('Leaf stays at 0'), true)
})

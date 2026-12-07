import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ruleById } from '../rules/rules.mjs'
import { renderSteps, STEPS } from './walk.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('seven steps quote the sealed hearing and door text', () => {
  assert.equal(STEPS.length, 7)
  const ids = STEPS.map((item) => item.id)
  assert.deepEqual(ids, [
    'notice-posted',
    'notice-window',
    'evidence',
    'ruling',
    'stand-in',
    'dated-answer',
    'review',
  ])
  for (const item of STEPS) {
    assert.equal(item.quotes.length > 0, true, item.id)
    for (const line of item.quotes) {
      assert.equal(ruleById(line.ruleId).text.includes(line.text), true, line.text)
      assert.equal(ruleById(line.ruleId).status, 'SEALED', line.ruleId)
    }
  }
  const answer = STEPS.find((item) => item.id === 'dated-answer')
  assert.equal(answer.open, null)
  assert.equal(answer.guest.text, 'The guest may add a dated answer.')
  const html = renderSteps()
  assert.match(html, /The guest may add a dated answer\./)
  assert.match(html, /Notice is posted in the room with its date/)
  assert.match(html, /The stand-in vote comes 7 days after the written ruling\./)
  assert.match(html, /A review is queued for the next sitting\./)
  assert.equal((html.match(/Open question\./g) || []).length, 6)
  assert.equal(html.includes('30 days'), false)
  assert.equal(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(html), false)
})

test('the porch links to the plain hearing page', () => {
  const page = readFileSync(join(root, 'hearing/index.html'), 'utf8')
  const porch = readFileSync(join(root, 'packages/runtime/porch.html'), 'utf8')
  assert.match(page, /renderSteps/)
  assert.match(page, /prefers-reduced-motion:\s*reduce/)
  assert.match(page, /Leaf stays at 0/)
  assert.match(page, /\/workbench\/index\.html/)
  assert.match(porch, /\/hearing\/index\.html/)
  assert.equal(/google-analytics|sendBeacon|document\.cookie/i.test(page), false)
})

for (const item of STEPS) {
  if (!item.open) continue
  test(`open: ${item.open.id}`, { skip: item.open.skip }, () => {})
}

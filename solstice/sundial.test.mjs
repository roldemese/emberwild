import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { stamp, YEAR_ONE_START } from '../gatekeeper/clock.mjs'
import { skyBand } from '../packages/shared/daylight.mjs'
import { readSundial, shadowAngle } from './sundial.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const MINUS = '\u2212'

test('the sundial stamps from the sealed clock and never shows D0', () => {
  const morning = readSundial('2026-12-21T16:00:00.000Z')
  assert.equal(morning.stamp, stamp('2026-12-21T16:00:00.000Z'))
  assert.equal(morning.stamp, `D${MINUS}1 · 8:00 AM EWT`)
  assert.equal(morning.clock.day, -1)
  assert.equal(morning.phase, 'day')
  assert.equal(morning.state, 'day')
  assert.equal(morning.quiet, false)
  assert.equal(morning.opening, false)
  assert.equal(morning.leaf, 0)
  const before = readSundial('2026-12-21T20:49:59.000Z')
  assert.equal(before.stamp, `D${MINUS}1 · 12:49 PM EWT`)
  assert.equal(before.clock.day, -1)
  assert.equal(before.state, 'day')
  const open = readSundial(YEAR_ONE_START)
  assert.equal(open.stamp, 'Y1 S1 D1 · 12:50 PM EWT')
  assert.equal(open.clock.day, 1)
  assert.equal(open.phase, 'day')
  assert.equal(open.state, 'opening')
  assert.equal(open.quiet, true)
  assert.equal(open.opening, true)
  for (const reading of [morning, before, open]) {
    assert.equal(reading.stamp.includes('D0'), false)
    assert.equal(/D-\d/.test(reading.stamp), false)
  }
})

test('the day and night hands follow the sealed EWT hour', () => {
  const hands = [
    ['2026-12-20T12:59:00.000Z', 'night'],
    ['2026-12-20T13:00:00.000Z', 'dawn'],
    ['2026-12-20T15:29:00.000Z', 'dawn'],
    ['2026-12-20T15:30:00.000Z', 'day'],
    ['2026-12-21T00:29:00.000Z', 'day'],
    ['2026-12-21T00:30:00.000Z', 'dusk'],
    ['2026-12-21T03:59:00.000Z', 'dusk'],
    ['2026-12-21T04:00:00.000Z', 'night'],
  ]
  for (const [at, phase] of hands) {
    const reading = readSundial(at)
    assert.equal(reading.phase, phase, at)
    assert.equal(reading.phase, skyBand(reading.hour).name, at)
    assert.equal(reading.state, phase, at)
    assert.equal(reading.quiet, false, at)
    assert.equal(reading.clock.day < 0, true, at)
  }
  const edges = [
    ['2026-12-20T12:59:00.000Z', '2026-12-20T13:00:00.000Z'],
    ['2026-12-20T15:29:00.000Z', '2026-12-20T15:30:00.000Z'],
    ['2026-12-21T00:29:00.000Z', '2026-12-21T00:30:00.000Z'],
    ['2026-12-21T03:59:00.000Z', '2026-12-21T04:00:00.000Z'],
  ]
  for (const [left, right] of edges) {
    assert.notEqual(readSundial(left).phase, readSundial(right).phase, right)
  }
  const nextMorning = readSundial('2026-12-22T08:00:00.000Z')
  assert.equal(nextMorning.stamp, 'Y1 S1 D2 · 12:00 AM EWT')
  assert.equal(nextMorning.phase, 'night')
  assert.equal(nextMorning.state, 'night')
  assert.equal(nextMorning.quiet, false)
})

test('the opening day stays quiet while the hour still names the sky', () => {
  const dusk = readSundial('2026-12-22T00:30:00.000Z')
  assert.equal(dusk.stamp.startsWith('Y1 S1 D1'), true)
  assert.equal(dusk.phase, 'dusk')
  assert.equal(dusk.state, 'opening')
  assert.equal(dusk.quiet, true)
  assert.equal(shadowAngle(12), 0)
  assert.equal(shadowAngle(8) < 0, true)
  assert.equal(shadowAngle(17) > 0, true)
  assert.equal(shadowAngle(22), 0)
})

test('the view drives the sky from this sundial and the sealed clock', () => {
  const source = readFileSync(join(root, 'solstice/sundial.mjs'), 'utf8')
  const view = readFileSync(join(root, 'packages/runtime/src/main.ts'), 'utf8')
  const readme = readFileSync(join(root, 'README.md'), 'utf8')
  assert.match(source, /from '\.\.\/gatekeeper\/clock\.mjs'/)
  assert.equal(/SEASON_TABLE/.test(source), false)
  assert.equal(/YEAR_ONE_START\s*=/.test(source), false)
  assert.match(view, /readSundial/)
  assert.match(view, /solstice\/sundial\.mjs/)
  assert.match(view, /mountCeremony/)
  assert.match(view, /hearth-sundial|sundial\?\.paint/)
  assert.match(readme, /hearth sundial/)
  assert.equal(readme.includes('Calm sky holds the light still.'), false)
})

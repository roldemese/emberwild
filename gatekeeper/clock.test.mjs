import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { emberwildClock, FOUNDERS_START, stamp, YEAR_ONE_START } from './clock.mjs'

const MINUS = '\u2212'

test('23 November 2026 at 17:43 UTC is countdown day −28', () => {
  const clock = emberwildClock('2026-11-23T17:43:00Z')
  assert.equal(clock.era, 'countdown')
  assert.equal(clock.day, -28)
  assert.equal(clock.year, null)
  assert.equal(clock.season, null)
})

test('21 December stays D−1 until the solstice instant', () => {
  for (const at of ['2026-12-21T07:00:00Z', '2026-12-21T08:30:00Z', '2026-12-21T20:49:59Z']) {
    const clock = emberwildClock(at)
    assert.equal(clock.era, 'countdown', at)
    assert.equal(clock.day, -1, at)
  }
})

test('Year 1 opens at the solstice and the next Pacific date is day 2', () => {
  const open = emberwildClock('2026-12-21T20:50:00Z')
  assert.equal(open.era, 'year')
  assert.equal(open.year, 1)
  assert.equal(open.season, 1)
  assert.equal(open.seasonName, 'winter')
  assert.equal(open.day, 1)
  const next = emberwildClock('2026-12-22T08:30:00Z')
  assert.equal(next.era, 'year')
  assert.equal(next.year, 1)
  assert.equal(next.day, 2)
  assert.equal(YEAR_ONE_START, '2026-12-21T20:50:00.000Z')
})

test('the countdown keeps going before the old founders mark', () => {
  const before = emberwildClock('2026-11-10T08:00:00.000Z')
  assert.equal(Date.parse('2026-11-10T08:00:00.000Z') < Date.parse(FOUNDERS_START), true)
  assert.equal(before.era, 'countdown')
  assert.equal(before.day, -41)
  assert.notEqual(before.day, 0)
})

test('a 15-minute sweep from 1 November through 22 December never hits 0 or skips a day', () => {
  const start = Date.parse('2026-11-01T07:00:00.000Z')
  const end = Date.parse('2026-12-23T07:45:00.000Z')
  const step = 15 * 60 * 1000
  const yearOne = Date.parse(YEAR_ONE_START)
  const seen = []
  let previous = null
  for (let ms = start; ms <= end; ms += step) {
    const clock = emberwildClock(ms)
    assert.equal(clock.day === 0, false, new Date(ms).toISOString())
    assert.equal(Number.isInteger(clock.day), true)
    if (ms < yearOne) {
      assert.equal(clock.era, 'countdown')
      assert.equal(clock.day < 0, true)
    } else {
      assert.equal(clock.era, 'year')
      assert.equal(clock.day > 0, true)
    }
    if (!previous || clock.day !== previous.day) {
      if (previous) {
        const jump = clock.day - previous.day
        const solsticeStep = previous.day === -1 && clock.day === 1
        assert.equal(solsticeStep || jump === 1, true, `${previous.day} -> ${clock.day}`)
      }
      seen.push(clock.day)
    }
    previous = clock
  }
  assert.equal(seen[0], -50)
  assert.equal(seen.at(-1), 2)
  assert.equal(seen.includes(0), false)
  assert.equal(seen.includes(-1), true)
  assert.equal(seen.includes(1), true)
  const negatives = seen.filter((day) => day < 0)
  assert.deepEqual(negatives, Array.from({ length: negatives.length }, (_, i) => negatives[0] + i))
})

test('the 1 November 2026 fall-back drops the countdown by one per Pacific date', () => {
  const samples = [
    ['2026-11-01T07:30:00Z', -50],
    ['2026-11-01T08:30:00Z', -50],
    ['2026-11-01T09:30:00Z', -50],
    ['2026-11-02T07:59:00Z', -50],
    ['2026-11-02T08:00:00Z', -49],
  ]
  for (const [at, day] of samples) {
    assert.equal(emberwildClock(at).day, day, at)
    assert.equal(emberwildClock(at).era, 'countdown', at)
  }
  assert.equal(emberwildClock('2026-11-02T08:00:00Z').day - emberwildClock('2026-11-01T09:30:00Z').day, 1)
})

test('D−1 runs from midnight Pacific on 20 December until the solstice', () => {
  assert.equal(emberwildClock('2026-12-20T07:59:00Z').day, -2)
  assert.equal(emberwildClock('2026-12-20T08:00:00Z').day, -1)
  assert.equal(emberwildClock('2026-12-21T20:49:59Z').day, -1)
  assert.equal(emberwildClock(YEAR_ONE_START).day, 1)
})

test('CLOCK.md marks the countdown as sealed, and names the D−1 span', () => {
  const clock = readFileSync(new URL('./CLOCK.md', import.meta.url), 'utf8')
  assert.match(clock, /D-4, Founding Structure Decree §6, sealed 2026-11-23, 5:51 PM EWT/)
  assert.match(clock, new RegExp(`Each negative day is a Pacific calendar day except D${MINUS}1`))
  assert.match(clock, /midnight Pacific on 20 December 2026 until the solstice moment/)
  assert.match(clock, /EWT \(Emberwild Time\) is Pacific time for now/)
  assert.equal(clock.includes("founders' story is the 40 days"), false)
})

test('the stamp uses the real minus sign and Pacific time as EWT', () => {
  assert.equal(stamp('2026-11-23T17:43:00Z'), `D${MINUS}28 · 9:43 AM EWT`)
  assert.equal(stamp('2026-11-23T17:43:00Z').includes('-28'), false)
  assert.equal(stamp(YEAR_ONE_START), 'Y1 S1 D1 · 12:50 PM EWT')
  assert.equal(stamp('2026-12-22T08:30:00Z'), 'Y1 S1 D2 · 12:30 AM EWT')
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { emberwildClock, SEASON_TABLE, stamp, YEAR_ONE_START } from '../gatekeeper/clock.mjs'
import { createClock, DAY_MS, ewtDateKey, ewtFieldValue, ewtIso, ewtOffsetMinutes, ewtParts, fromEwt, HOUR_MS, MINUTE_MS, parseEwtField } from './clock.mjs'
import { HERE } from './test-helpers.mjs'

const bundle = JSON.parse(readFileSync(join(HERE, 'data/chronicle.json'), 'utf8'))
const clock = createClock(bundle.clock)

test('the bundle carries the same opening instant and season table as the house clock', () => {
  assert.equal(bundle.clock.opening, YEAR_ONE_START)
  assert.equal(clock.openingMs, Date.parse(YEAR_ONE_START))
  assert.deepEqual(bundle.clock.seasons, SEASON_TABLE.map((row) => ({ at: row.at, season: row.season })))
  assert.equal(bundle.clock.decree, 'D-4')
})

test('the atlas clock agrees with the house clock at every sampled instant, with no zone database', () => {
  const from = Date.parse('2026-01-01T00:00:00Z')
  const to = Date.parse('2029-02-01T00:00:00Z')
  let checked = 0
  for (let ms = from; ms <= to; ms += 53 * MINUTE_MS) {
    assert.equal(clock.stamp(ms), stamp(ms), new Date(ms).toISOString())
    const house = emberwildClock(ms)
    const own = clock.clockAt(ms)
    for (const key of ['era', 'year', 'season', 'seasonName', 'day', 'nextBoundary']) {
      assert.equal(own[key], house[key], `${key} at ${new Date(ms).toISOString()}`)
    }
    checked += 1
  }
  assert.ok(checked > 30000)
})

test('across the scrubber, from the naming to the opening, the atlas stamps the same as the house clock', () => {
  const begins = Date.parse(bundle.record.begins)
  const opening = Date.parse(bundle.record.opening)
  for (let ms = begins; ms <= opening; ms += 7 * MINUTE_MS) {
    assert.equal(clock.stamp(ms), stamp(ms))
  }
  for (const edge of [begins, Date.parse(bundle.record.ends), opening]) {
    for (let ms = edge - 26 * HOUR_MS; ms <= edge + 26 * HOUR_MS; ms += MINUTE_MS) {
      assert.equal(clock.stamp(ms), stamp(ms))
    }
  }
  assert.equal((opening - begins) % MINUTE_MS, 0)
})

test('the days the atlas names are the days the record names', () => {
  assert.equal(clock.dayMark(bundle.record.begins), 'D\u221249')
  assert.equal(clock.dayMark(bundle.record.ends), 'D\u221223')
  assert.equal(clock.stamp(bundle.record.ends), 'D\u221223 \u00B7 1:04 AM EWT')
  assert.equal(clock.stamp(bundle.record.opening), 'Y1 S1 D1 \u00B7 12:50 PM EWT')
  assert.equal(clock.stamp(Date.parse(bundle.record.opening) - 1), 'D\u22121 \u00B7 12:49 PM EWT')
  assert.equal(clock.dayMark('2026-12-20T08:00:00Z'), 'D\u22121')
  assert.equal(clock.dayMark('2026-12-20T07:59:59Z'), 'D\u22122')
  for (let n = 2; n <= 49; n += 1) {
    const noon = fromEwt(2026, 12, 21, 12, 0) - n * DAY_MS
    assert.equal(clock.dayMark(noon), `D\u2212${n}`)
  }
})

test('there is no zero day, and the count runs out exactly at the opening', () => {
  const opening = clock.openingMs
  for (let ms = opening - 3 * DAY_MS; ms < opening; ms += HOUR_MS) {
    const at = clock.clockAt(ms)
    assert.equal(at.era, 'countdown')
    assert.ok(at.day <= -1)
  }
  assert.deepEqual(clock.countdown(opening - 1000), { opened: false, totalMs: 1000, days: 0, hours: 0, minutes: 0, seconds: 1 })
  assert.equal(clock.countdown(opening).opened, true)
  assert.equal(clock.countdown(opening + DAY_MS).totalMs, 0)
  const left = clock.countdown(fromEwt(2026, 11, 23, 12, 50))
  assert.deepEqual([left.days, left.hours, left.minutes, left.seconds], [28, 0, 0, 0])
})

test('EWT is eight hours behind Universal Time through the whole scrubber, and seven in daylight time', () => {
  for (let ms = Date.parse(bundle.record.begins); ms <= clock.openingMs; ms += 6 * HOUR_MS) {
    assert.equal(ewtOffsetMinutes(ms), -480)
  }
  assert.equal(ewtOffsetMinutes('2026-11-01T08:59:59Z'), -420)
  assert.equal(ewtOffsetMinutes('2026-11-01T09:00:00Z'), -480)
  assert.equal(ewtOffsetMinutes('2027-03-14T09:59:59Z'), -480)
  assert.equal(ewtOffsetMinutes('2027-03-14T10:00:00Z'), -420)
  assert.equal(ewtIso('2026-12-21T20:50:00Z'), '2026-12-21T12:50:00-08:00')
  assert.equal(ewtIso('2027-07-04T19:00:00Z'), '2027-07-04T12:00:00-07:00')
})

test('an EWT reading and its instant turn into each other', () => {
  const twiceFrom = Date.parse('2026-11-01T08:00:00Z')
  const twiceTo = Date.parse('2026-11-01T09:00:00Z')
  for (let ms = Date.parse('2026-10-25T00:00:00Z'); ms <= Date.parse('2027-04-01T00:00:00Z'); ms += 97 * MINUTE_MS) {
    const p = ewtParts(ms)
    const back = fromEwt(p.year, p.month, p.day, p.hour, p.minute)
    // The hour the clocks fall back is read twice. A reading in it is taken as standard time.
    if (ms >= twiceFrom && ms < twiceTo) assert.equal(back, ms + HOUR_MS)
    else assert.equal(back, ms)
  }
  const sealed = fromEwt(2026, 11, 23, 19, 3)
  assert.equal(new Date(sealed).toISOString(), '2026-11-24T03:03:00.000Z')
  assert.equal(ewtFieldValue(sealed), '2026-11-23T19:03')
  assert.equal(parseEwtField('2026-11-23T19:03'), sealed)
  assert.equal(parseEwtField('soon'), null)
  assert.equal(ewtDateKey(sealed), '2026-11-23')
})

test('a wall clock that spring-forward skips is not read as a different hour', () => {
  assert.throws(() => fromEwt(2027, 3, 14, 2, 30), /does not exist/)
  assert.equal(parseEwtField('2027-03-14T02:30'), null)
  const firstDaylight = fromEwt(2027, 3, 14, 3, 0)
  assert.equal(ewtIso(firstDaylight), '2027-03-14T03:00:00-07:00')
  const overlap = fromEwt(2026, 11, 1, 1, 30)
  assert.equal(ewtIso(overlap), '2026-11-01T01:30:00-08:00')
})

test('the clock module reads no host clock, no host zone, and no formatter', () => {
  const source = readFileSync(join(HERE, 'clock.mjs'), 'utf8')
  assert.equal(/Date\.now\s*\(/.test(source), false)
  assert.equal(/new Date\(\s*\)/.test(source), false)
  assert.equal(/Intl\./.test(source), false)
  assert.equal(/toLocale/.test(source), false)
  assert.equal(/getTimezoneOffset|getHours\(|getDate\(|getMonth\(|getFullYear\(/.test(source), false)
  assert.equal(/^import /m.test(source), false)
})

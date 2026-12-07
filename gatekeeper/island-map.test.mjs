import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { emberwildClock, YEAR_ONE_START } from './clock.mjs'
import { growIssuedEstate, plotPoint, renderIslandSvg, tideFor } from './island-map.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const mapPath = join(root, 'content/island/mont-saint-michel.ember.json')
const map = JSON.parse(readFileSync(mapPath, 'utf8'))

const DAY_7 = '2026-12-27T20:00:00.000Z'
const DAY_8 = '2026-12-28T20:00:00.000Z'
const DAY_15 = '2027-01-04T20:00:00.000Z'
const SPRING_DAY_1 = '2027-03-20T20:25:00.000Z'
const SPRING_DAY_8 = '2027-03-27T20:00:00.000Z'
const FOUNDERS_DAY_1 = '2026-11-11T08:00:00.000Z'
const BEFORE = '2026-11-10T08:00:00.000Z'
const MINUTE_BEFORE_YEAR = '2026-12-21T20:49:00.000Z'
const YEAR_THREE_DAY_1 = '2028-12-21T08:19:00.000Z'
const YEAR_THREE_DAY_11 = '2029-01-01T00:00:00.000Z'
const YEAR_THREE_DAY_15 = '2029-01-04T18:00:00.000Z'

function radial(point) {
  return Math.hypot(point.x, point.y)
}

test('the backup renders the issued estates, currently 0 through 8', () => {
  assert.equal(map.status, 'PROPOSED')
  assert.equal(map.plots.length, 9)
  const ids = map.plots.map((plot) => plot.id)
  assert.deepEqual([...ids].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(new Set(ids).size, 9)
  assert.equal(ids.includes(150), false)
  for (const plot of map.plots) {
    assert.equal(plot.status, 'PROPOSED')
    assert.equal(Number.isInteger(plot.id), true)
  }
  const seen = new Set()
  for (const ring of map.rings) {
    assert.equal(ring.status, 'PROPOSED')
    for (const id of ring.plotIds) {
      assert.equal(seen.has(id), false)
      seen.add(id)
    }
    const onRing = map.plots.filter((plot) => plot.ring === ring.id)
    assert.deepEqual(onRing.map((plot) => plot.id).sort((a, b) => a - b), [...ring.plotIds].sort((a, b) => a - b))
    const indexes = onRing.map((plot) => plot.index).sort((a, b) => a - b)
    assert.deepEqual(indexes, Array.from({ length: ring.plotIds.length }, (_, i) => i))
  }
  assert.equal(seen.size, 9)
})

test('the backup grows when another estate is issued, and an estate can be held without a fire', () => {
  const fold = { issued: [0, 1, 2, 3, 4, 5, 6, 7, 8], estates: {}, seats: {} }
  const grown = growIssuedEstate(map, fold, 9, { fire: false })
  assert.equal(grown.map.plots.length, map.plots.length + 1)
  assert.equal(grown.fold.issued.includes(9), true)
  assert.equal(grown.fold.estates['estate-009'], 9)
  const plot = grown.map.plots.find((item) => item.id === 9)
  assert.equal(plot.seat, map.marks.common)
  assert.equal(map.plots.length, 9)
  assert.throws(() => growIssuedEstate(map, fold, -1), /estate number/)
})

test('plot 0 is the state estate and plot 2 is the household estate', () => {
  const plot = map.plots.find((item) => item.id === 0)
  const household = map.plots.find((item) => item.id === 2)
  const top = map.rings.reduce((a, b) => (a.radius < b.radius ? a : b))
  assert.equal(plot.label, "the state's estate")
  assert.equal(plot.seat, map.marks.common)
  assert.equal(household.label, "the Keeper's household estate")
  assert.equal(household.seat, map.marks.fireSeat)
  assert.equal(plot.ring, top.id)
  assert.equal(top.order, 0)
  assert.equal(map.plots.filter((item) => item.label === plot.label).length, 1)
  assert.equal(map.plots.filter((item) => item.label === household.label).length, 1)
  assert.equal(map.hearth.site, 'spire')
  assert.equal(map.hearth.status, 'PROPOSED')
  assert.deepEqual([map.hearth.x, map.hearth.y], [0, 0])
  const point = plotPoint(top.radius, plot.index, top.plotIds.length)
  assert.equal(point.x, 0)
  assert.ok(point.y > 0)
  assert.ok(Math.abs(radial(point) - top.radius) < 0.02)
  assert.ok(radial(point) < radial(map.gate))
  const svg = renderIslandSvg(map, YEAR_ONE_START)
  assert.match(svg, /the state&apos;s estate/)
  assert.match(svg, /the Keeper&apos;s household estate/)
  assert.match(svg, /data-plot="0"/)
  assert.match(svg, /data-plot="2"/)
})

test('fire seats stay inside the hard cap of 142, and reserve and common are marked', () => {
  assert.equal(map.fireSeatCap, 142)
  assert.equal(map.marks.status, 'PROPOSED')
  assert.equal(map.marks.fireSeat, '🔥')
  assert.equal(map.marks.reserve, 'reserve')
  assert.equal(map.marks.common, 'common')
  const allowed = new Set([map.marks.fireSeat, map.marks.reserve, map.marks.common])
  for (const plot of map.plots) assert.equal(allowed.has(plot.seat), true)
  const fire = map.plots.filter((plot) => plot.seat === map.marks.fireSeat)
  const reserve = map.plots.filter((plot) => plot.seat === map.marks.reserve)
  const common = map.plots.filter((plot) => plot.seat === map.marks.common)
  assert.ok(fire.length <= 142)
  assert.equal(fire.length, 8)
  assert.ok(common.length > 0)
  assert.equal(fire.length + reserve.length + common.length, map.plots.length)
  const svg = renderIslandSvg(map, YEAR_ONE_START)
  assert.match(svg, new RegExp(`data-fire-seats="${fire.length}"`))
  assert.match(svg, new RegExp(`data-fire-cap="${map.fireSeatCap}"`))
})

test('the White House and the gate sit at the foot, with one causeway to the gate', () => {
  assert.equal(map.gate.status, 'PROPOSED')
  assert.equal(map.whiteHouse.status, 'PROPOSED')
  assert.equal(map.wall.status, 'PROPOSED')
  assert.equal(map.causeway.status, 'PROPOSED')
  assert.equal(map.gate.site, 'foot')
  assert.equal(map.whiteHouse.site, 'foot')
  assert.equal(map.causeway.to, map.gate.id)
  assert.equal(Array.isArray(map.causeway), false)
  const outer = Math.max(...map.rings.map((ring) => ring.radius))
  assert.ok(radial(map.gate) >= map.wall.radius)
  assert.ok(radial(map.whiteHouse) > map.wall.radius)
  assert.ok(radial(map.gate) > outer)
  assert.ok(radial(map.whiteHouse) > outer)
  assert.ok(map.gate.y > 0)
  assert.ok(map.whiteHouse.y > map.gate.y)
  assert.ok(Math.hypot(map.whiteHouse.x - map.gate.x, map.whiteHouse.y - map.gate.y) < map.wall.radius * 0.5)
  const svg = renderIslandSvg(map, YEAR_ONE_START)
  assert.match(svg, /data-place="white-house"[^>]*data-site="foot"|data-site="foot"[^>]*data-place="white-house"/)
  assert.match(svg, /data-place="gate"[^>]*data-site="foot"|data-site="foot"[^>]*data-place="gate"/)
  assert.match(svg, /data-causeway="open"/)
})

test('the causeway opens and closes with the tide clock, and the season math stays the clock’s', () => {
  const rule = map.causeway.tide
  assert.equal(rule.status, 'PROPOSED')
  assert.equal(rule.clock, 'emberwild')
  assert.equal(rule.spanDays, 14)
  assert.equal(rule.openDays, 7)
  assert.equal(rule.whenNoYear, 'in')
  assert.equal(rule.states.out.causeway, 'open')
  assert.equal(rule.states.out.passage, 'walk')
  assert.equal(rule.states.out.flatsOpen, true)
  assert.match(rule.states.out.line, /flats are open/)
  assert.match(rule.states.out.line, /Gateway/)
  assert.equal(rule.states.in.causeway, 'closed')
  assert.equal(rule.states.in.passage, 'holds')
  assert.equal(rule.states.in.flatsOpen, false)
  assert.match(rule.states.in.line, /tide is in/)
  assert.match(rule.states.in.line, /holds/)

  const samples = [
    [YEAR_ONE_START, 'year', 'winter', 1, 'open'],
    [DAY_7, 'year', 'winter', 7, 'open'],
    [DAY_8, 'year', 'winter', 8, 'closed'],
    [DAY_15, 'year', 'winter', 15, 'open'],
    [SPRING_DAY_1, 'year', 'spring', 1, 'open'],
    [SPRING_DAY_8, 'year', 'spring', 8, 'closed'],
    [FOUNDERS_DAY_1, 'countdown', null, -40, 'closed'],
    [BEFORE, 'countdown', null, -41, 'closed'],
    [MINUTE_BEFORE_YEAR, 'countdown', null, -1, 'closed'],
    [YEAR_THREE_DAY_1, 'year', 'winter', 1, 'open'],
    [YEAR_THREE_DAY_11, 'year', 'winter', 11, 'closed'],
    [YEAR_THREE_DAY_15, 'year', 'winter', 15, 'open'],
  ]
  for (const [at, era, seasonName, day, causeway] of samples) {
    const clock = emberwildClock(at)
    const tide = tideFor(map, at)
    assert.deepEqual(tide.clock, clock)
    assert.equal(clock.era, era)
    assert.equal(clock.seasonName, seasonName)
    assert.equal(clock.day, day)
    assert.equal(tide.causeway, causeway, at)
    const svg = renderIslandSvg(map, at)
    assert.match(svg, new RegExp(`data-causeway="${causeway}"`))
    assert.match(svg, new RegExp(`data-era="${era}"`))
    if (causeway === 'open') {
      assert.match(svg, /data-passage="walk"/)
      assert.match(svg, /data-flats-open="true"/)
      assert.match(svg, /The flats are open/)
      assert.equal(svg.includes('The tide is in'), false)
    } else {
      assert.match(svg, /data-passage="holds"/)
      assert.match(svg, /data-flats-open="false"/)
      assert.match(svg, /The tide is in/)
      assert.equal(svg.includes('The flats are open'), false)
    }
  }
})

test('the lift under the rock is a flavor note, and the page is only a proposal', () => {
  assert.equal(map.lift.status, 'PROPOSED')
  assert.equal(map.lift.flavor, true)
  assert.equal(map.lift.rocket.id, 'rocket')
  assert.equal(map.lift.magnetCore.id, 'magnet-core')
  const svg = renderIslandSvg(map, YEAR_ONE_START)
  assert.match(svg, /data-flavor="true"/)
  assert.match(svg, /data-lift="rocket"/)
  assert.match(svg, /data-lift="magnet-core"/)
  assert.match(svg, /PROPOSED/)
  const src = readFileSync(join(root, 'gatekeeper/island-map.mjs'), 'utf8')
  assert.match(src, /from '\.\/clock\.mjs'/)
  assert.equal(src.includes('SEASON_TABLE'), false)
  assert.equal(src.includes('Keeper'), false)
  assert.equal(src.includes('142'), false)
  const clock = readFileSync(join(root, 'gatekeeper/clock.mjs'), 'utf8')
  assert.equal(clock.includes('causeway'), false)
  assert.equal(clock.includes('tide'), false)
  const page = readFileSync(join(root, 'packages/runtime/island.html'), 'utf8')
  const plain = readFileSync(join(root, 'packages/runtime/plain.html'), 'utf8')
  const view = readFileSync(join(root, 'packages/runtime/index.html'), 'utf8')
  const assemble = readFileSync(join(root, 'tools/assemble-dist.mjs'), 'utf8')
  const generate = readFileSync(join(root, 'tools/generate.mjs'), 'utf8')
  assert.match(page, /\/island\/island-map\.mjs/)
  assert.match(page, /PROPOSED/)
  assert.match(plain, /href="\/island\.html"/)
  assert.match(view, /href="\/island\.html"/)
  assert.match(assemble, /island\.html/)
  assert.match(generate, /island\.html/)
})

test('the map file carries no personal names, towns, or addresses', () => {
  const seats = JSON.parse(readFileSync(join(root, 'content/seats.json'), 'utf8'))
  const files = [
    mapPath,
    join(root, 'content/island/fold.ember.json'),
    join(root, 'gatekeeper/island-map.mjs'),
    join(root, 'packages/runtime/island.html'),
  ]
  const blob = files.map((path) => readFileSync(path, 'utf8')).join('\n')
  for (const seat of seats.seats) {
    if (!seat.townName) continue
    assert.equal(blob.includes(seat.townName), false)
  }
  assert.equal(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(blob), false)
  assert.equal(/\b\d{1,5}\s+[A-Z][a-z]+\s+(Street|Avenue|Road|Boulevard|Lane|Drive)\b/.test(blob), false)
})

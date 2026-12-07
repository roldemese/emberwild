import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { YEAR_ONE_START } from './clock.mjs'
import { foldGaps, growIssuedEstate, liveShopIds, renderIslandSvg } from './island-map.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function readJson(rel) {
  return JSON.parse(readFileSync(join(root, rel), 'utf8'))
}

const world = readJson('content/world.ember.json')
const register = readJson('content/register.ember.json')
const seats = readJson('content/seats.json')
const liveMap = readJson('content/map.ember.json')
const island = readJson('content/island/mont-saint-michel.ember.json')
const fold = readJson('content/island/fold.ember.json')
const places = world.places.map((id) => readJson(`content/places/${id}.ember.json`))

function mapTargets() {
  const ids = new Set()
  for (const gate of liveMap.gateways || []) {
    if (gate.target?.place) ids.add(gate.target.place)
  }
  return [...ids]
}

test('the island is the backup fold-down map, and the live map stays the default', () => {
  assert.equal(island.status, 'PROPOSED')
  assert.equal(island.role, 'backup')
  assert.equal(island.kind, 'fold-down')
  assert.equal(fold.status, 'PROPOSED')
  assert.equal(fold.role, 'backup')
  assert.equal(fold.kind, 'fold-down')
  const page = readFileSync(join(root, 'packages/runtime/island.html'), 'utf8')
  const view = readFileSync(join(root, 'packages/runtime/index.html'), 'utf8')
  const plain = readFileSync(join(root, 'packages/runtime/plain.html'), 'utf8')
  assert.match(page, /<title>Backup map/)
  assert.match(page, /PROPOSED/)
  assert.match(page, /fold-down/)
  assert.match(view, /<title>Emberwild<\/title>/)
  assert.match(view, /href="\/island\.html"/)
  assert.match(view, /Backup map/)
  assert.equal(view.includes("location.href = '/island.html'"), false)
  assert.match(plain, /href="\/island\.html"/)
  assert.match(plain, /Backup map/)
  const svg = renderIslandSvg(island, YEAR_ONE_START)
  assert.match(svg, /data-role="backup"/)
  assert.match(svg, /data-kind="fold-down"/)
  assert.match(svg, /Backup map/)
  assert.match(svg, /Fold-down/)
})

test('every live estate maps to exactly one island plot, plot 0 is the state, and plot 2 is the household', () => {
  const gaps = foldGaps(fold, { estates: register, seats: seats.seats, places, mapTargets: mapTargets() }, island.plots)
  assert.deepEqual(gaps.filter((gap) => gap.kind === 'estate' || gap.kind === 'plot'), [])
  assert.deepEqual(fold.issued, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  const issuedRows = register.filter((row) => fold.issued.includes(Number(row.id.split('-')[1])))
  const plots = issuedRows.map((row) => fold.estates[row.id])
  assert.equal(plots.length, 8)
  assert.equal(new Set(plots).size, 8)
  assert.equal(plots.includes(0), false)
  assert.equal(fold.estates['estate-150'], undefined)
  assert.deepEqual([...plots].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(fold.stateEstate.plot, 0)
  assert.equal(fold.stateEstate.label, "the state's estate")
  assert.equal(fold.stateEstate.fire, false)
  assert.equal(fold.stateEstate.vote, false)
  const issuance = readFileSync(join(root, 'estates/issuance/ISSUANCE_2026-11-15.md'), 'utf8')
  const row = issuance.split('\n').find((line) => line.includes("the Keeper's household estate") && /E-\d+/.test(line))
  const number = String(Number(row.match(/E-(\d+)/)[1])).padStart(3, '0')
  const householdId = `estate-${number}`
  assert.equal(fold.estates[householdId], 2)
  assert.equal(island.plots.find((plot) => plot.id === 0).label, "the state's estate")
  assert.equal(island.plots.find((plot) => plot.id === 0).seat, island.marks.common)
  assert.equal(island.plots.find((plot) => plot.id === 2).label, "the Keeper's household estate")
  const svg = renderIslandSvg(island, YEAR_ONE_START, {
    switchLive: true,
    fold,
    live: { estates: register, seats: seats.seats, places, mapTargets: mapTargets() },
  })
  assert.match(svg, new RegExp(`data-plot="2"[^>]*data-live-estate="${householdId}"|data-live-estate="${householdId}"[^>]*data-plot="2"`))
  assert.equal(svg.includes(`data-live-estate="${fold.stateEstate.id}"`), false)
})

test('every live place and seat is on the backup, and the seat cap stays at 142', () => {
  const gaps = foldGaps(fold, { estates: register, seats: seats.seats, places, mapTargets: mapTargets() }, island.plots)
  assert.deepEqual(gaps, [])
  const landmarks = new Set([island.hearth.id, island.gate.id, island.whiteHouse.id, island.lagoon.id, island.marketHall.id])
  for (const id of world.places) {
    const entry = fold.places[id]
    assert.ok(entry, id)
    if (entry.folded === true) assert.equal(entry.placeholder, 'folded')
    else assert.equal(landmarks.has(entry.landmark), true, id)
  }
  for (const row of register) {
    const number = Number(row.id.split('-')[1])
    if (!fold.issued.includes(number)) continue
    assert.equal(fold.seats[String(row.slot)], fold.estates[row.id])
  }
  assert.equal(fold.fireSeatCap, 142)
  assert.equal(island.fireSeatCap, 142)
  const fire = new Set(island.plots.filter((plot) => plot.seat === island.marks.fireSeat).map((plot) => plot.id))
  assert.ok(fire.size <= 142)
  let seated = 0
  for (const plot of Object.values(fold.seats)) if (fire.has(plot)) seated += 1
  assert.ok(seated <= 142)
})

test('stores, the House, the workshop, and the forge share one backup building', () => {
  const shops = liveShopIds(places, fold.shopKind)
  assert.ok(shops.includes('pet-store'))
  assert.ok(shops.includes('forge-workspace'))
  assert.ok(shops.some((id) => id.startsWith('village/')))
  assert.deepEqual([...shops].sort(), Object.keys(fold.shops).sort())
  for (const id of shops) assert.equal(fold.shops[id], fold.combined.id, id)
  assert.equal(new Set(Object.values(fold.shops)).size, 1)
  assert.equal(fold.combined.id, island.marketHall.id)
  const village = places.find((place) => place.id === 'village')
  const signs = village.nodes.filter((node) => node.kind === 'sign').map((node) => node.text.split('\n')[0])
  for (const name of ['Bakery', 'Coffeehouse', 'Workshop', 'Strongbox']) {
    assert.equal(signs.includes(name), true, name)
  }
  assert.equal(world.places.includes('pet-store'), true)
  assert.equal(world.places.includes('forge-workspace'), true)
  assert.equal(world.places.includes('village'), true)
  const svg = renderIslandSvg(island, YEAR_ONE_START)
  assert.match(svg, /data-landmark="market-hall"/)
  assert.match(svg, new RegExp(island.marketHall.label))
})

test('a live switch renders the backup from the live ids with no hand list', () => {
  const live = { estates: register, seats: seats.seats, places, mapTargets: mapTargets() }
  const svg = renderIslandSvg(island, YEAR_ONE_START, { switchLive: true, fold, live })
  assert.match(svg, /data-switch="live"/)
  assert.match(svg, /data-fold-gaps="0"/)
  assert.match(svg, /data-role="backup"/)
  for (const row of register) {
    const number = Number(row.id.split('-')[1])
    if (fold.issued.includes(number)) assert.match(svg, new RegExp(`data-live-estate="${row.id}"`))
    else assert.equal(svg.includes(`data-live-estate="${row.id}"`), false)
  }
  const grown = growIssuedEstate(island, fold, 9, { fire: false })
  assert.equal(grown.map.plots.length, 10)
  assert.equal(grown.fold.estates['estate-009'], 9)
  assert.equal(grown.map.plots.find((plot) => plot.id === 9).seat, island.marks.common)
  for (const id of world.places) assert.match(svg, new RegExp(`data-live-place="${id}"`))
  const page = readFileSync(join(root, 'packages/runtime/island.html'), 'utf8')
  assert.match(page, /switch=live/)
  assert.match(page, /content\/world\.ember\.json/)
  assert.match(page, /content\/register\.ember\.json/)
  assert.match(page, /content\/seats\.json/)
})

test('the fold file carries no personal names, towns, or addresses', () => {
  const roll = seats.seats.map((seat) => seat.townName).filter(Boolean)
  const blob = [
    readFileSync(join(root, 'content/island/fold.ember.json'), 'utf8'),
    readFileSync(join(root, 'gatekeeper/island-map.mjs'), 'utf8'),
    readFileSync(join(root, 'packages/runtime/island.html'), 'utf8'),
  ].join('\n')
  for (const name of roll) assert.equal(blob.includes(name), false)
  assert.equal(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(blob), false)
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { digestOf, WITHHELD_DIGESTS } from '../chronicle-atlas/redact.mjs'
import { contrast, MIN_CONTRAST } from '../packages/shared/a11y.mjs'
import { fleetWorld } from '../world/fleet-walk.mjs'
import {
  COLORS,
  CUBIT_METERS,
  SOURCE,
  buildLandmarks,
  distanceFromHearth,
  extentPoints,
  facingText,
  fitView,
  formatCoordinates,
  groundShapes,
  lagoonToHearth,
  plainOffset,
  round2,
  scaleBar,
  screenToWorld,
  shiftToHearth,
  walkHref,
  worldToScreen,
  zoomAt,
} from './atlas.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'))
const place = (id) => read(`content/places/${id}.ember.json`)
const nodeOf = (doc, id) => doc.nodes.find((node) => node.id === id)

const ROLL_NAMES = read('content/seats.json').seats.map((seat) => seat.townName).filter(Boolean)
const NAMES = new RegExp(`\\b(${[...ROLL_NAMES, 'Rosen', 'Dean', 'Gabriel'].join('|')})\\b`)
const withheldWord = (text) => (text.match(/\p{Lu}[\p{L}'’-]*/gu) || []).some((word) => WITHHELD_DIGESTS.includes(digestOf(word)))
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const PHONE = /\b\d{3}[-.]\d{3}[-.]\d{4}\b/
const STREET = /\b\d{1,6}\s+\p{L}+(?:\s+\p{L}+)?\s+(?:Street|Avenue|Ave|Road|Boulevard|Blvd|Lane|Drive)\b/u
const SEALED = /sealed[\s-]shelf|sealed-chest|sealed book|taken down/i
const HOUSEHOLD = "the Keeper's household estate"

const landmarks = buildLandmarks(SOURCE)
const byId = new Map(landmarks.map((mark) => [mark.id, mark]))
const keep = place('keep')
const lagoon = place('lagoon')
const wilds = place('wilds')
const world = read('content/world.ember.json')

function pos(doc, id) {
  const node = nodeOf(doc, id)
  assert.ok(node, id)
  const [x, y, z] = node.transform.position
  return { x, y, z, node }
}

test('the atlas lists the public landmarks and nothing from a sealed shelf', () => {
  assert.deepEqual(landmarks.map((mark) => mark.id), [
    'hearth',
    'keep',
    'doorway',
    'town-hall',
    'library',
    'forge',
    'estate-grounds',
    'lagoon',
    'ship-sailing',
    'ship-long',
    'ship-wide',
  ])
  assert.equal(landmarks.some((mark) => mark.sealed || /sealed/i.test(mark.id)), false)
  assert.equal(SEALED.test(facingText(landmarks)), false)
})

test('keep, hearth, and doorway sit on the keep ground', () => {
  const hearth = pos(keep, 'keep-hearth')
  const house = pos(keep, 'keep-house')
  const door = pos(keep, 'keep-private-door')
  const court = nodeOf(keep, 'keep-court')
  assert.deepEqual([hearth.x, hearth.z], [SOURCE.keep.hearth.x, SOURCE.keep.hearth.z])
  assert.deepEqual([house.x, house.y, house.z], [SOURCE.keep.house.x, SOURCE.keep.house.y, SOURCE.keep.house.z])
  assert.deepEqual(house.node.size, [SOURCE.keep.house.sx, SOURCE.keep.house.sy, SOURCE.keep.house.sz])
  assert.deepEqual([door.x, door.y, door.z], [SOURCE.keep.door.x, SOURCE.keep.door.y, SOURCE.keep.door.z])
  assert.equal(court.radius, SOURCE.courtRadius)
  assert.equal(byId.get('hearth').x, hearth.x)
  assert.equal(byId.get('hearth').z, hearth.z)
  assert.equal(byId.get('keep').x, house.x)
  assert.equal(byId.get('keep').z, house.z)
  assert.equal(byId.get('doorway').x, door.x)
  assert.equal(byId.get('doorway').z, door.z)
  assert.equal(SOURCE.keep.house.sx, round2(60 * CUBIT_METERS))
  assert.equal(SOURCE.keep.house.sz, round2(20 * CUBIT_METERS))
  assert.equal(SOURCE.keep.house.sy, round2(30 * CUBIT_METERS))
  assert.equal(world.units.cubitMeters, CUBIT_METERS)
})

test('town hall, library, forge, and the estate grounds use the wilds ring', () => {
  const hearthGate = pos(wilds, 'wilds-to-keep')
  assert.deepEqual([hearthGate.x, hearthGate.z], [SOURCE.wilds.keep.x, SOURCE.wilds.keep.z])
  assert.equal(SOURCE.ringRadius, 24)
  const expectGate = (id, nodeId) => {
    const gate = pos(wilds, nodeId)
    const shifted = shiftToHearth(gate, hearthGate)
    const mark = byId.get(id)
    assert.equal(mark.x, shifted.x, id)
    assert.equal(mark.z, shifted.z, id)
    assert.deepEqual([gate.x, gate.z], [SOURCE.wilds[mark.place].x, SOURCE.wilds[mark.place].z])
  }
  expectGate('town-hall', 'wilds-to-town-hall')
  expectGate('library', 'wilds-to-library')
  expectGate('forge', 'wilds-to-forge-workspace')
  expectGate('estate-grounds', 'wilds-to-estate-grove')
})

test('the lagoon dock and the three hulls keep the lagoon meters', () => {
  const dock = pos(lagoon, 'dock')
  assert.deepEqual([dock.x, dock.y, dock.z], [SOURCE.dock.x, SOURCE.dock.y, SOURCE.dock.z])
  assert.deepEqual(dock.node.size, [SOURCE.dock.sx, dock.node.size[1], SOURCE.dock.sz])
  const lagoonMark = byId.get('lagoon')
  const dockOnMap = lagoonToHearth(dock.x, dock.z)
  assert.equal(lagoonMark.x, dockOnMap.x)
  assert.equal(lagoonMark.z, dockOnMap.z)
  for (const [id, nodeId, key] of [
    ['ship-sailing', 'ship-rosen', 'rosen'],
    ['ship-long', 'ship-navy', 'navy'],
    ['ship-wide', 'ship-starfleet', 'starfleet'],
  ]) {
    const ship = pos(lagoon, nodeId)
    assert.equal(ship.node.kind, 'walkable-ship')
    assert.equal(ship.node.ship, key)
    assert.deepEqual([ship.x, ship.z], [SOURCE.ships[key].x, SOURCE.ships[key].z])
    const onMap = lagoonToHearth(ship.x, ship.z)
    assert.equal(byId.get(id).x, onMap.x)
    assert.equal(byId.get(id).z, onMap.z)
    assert.deepEqual(byId.get(id).footprint, { sx: SOURCE.ships[key].sx, sz: SOURCE.ships[key].sz })
  }
})

test('walkable hull boxes match the fleet record', () => {
  const { parts } = fleetWorld()
  const hull = (ship, sx, sz) => parts.find((part) => part.ship === ship && part.lod === 'hull' && part.sx === sx && part.sz === sz)
  assert.ok(hull('rosen', SOURCE.ships.rosen.sx, SOURCE.ships.rosen.sz))
  assert.ok(hull('navy', SOURCE.ships.navy.sx, SOURCE.ships.navy.sz))
  const wide = parts.filter((part) => part.ship === 'starfleet' && part.sx > 0 && part.sz > 0)
  const minX = Math.min(...wide.map((part) => part.x - part.sx / 2))
  const maxX = Math.max(...wide.map((part) => part.x + part.sx / 2))
  const minZ = Math.min(...wide.map((part) => part.z - part.sz / 2))
  const maxZ = Math.max(...wide.map((part) => part.z + part.sz / 2))
  assert.ok(Math.abs(maxX - minX - SOURCE.ships.starfleet.sx) < 0.05)
  assert.ok(Math.abs(maxZ - minZ - SOURCE.ships.starfleet.sz) < 0.05)
})

test('distance is the horizontal ground distance from the Hearth', () => {
  for (const mark of landmarks) {
    assert.equal(mark.distance, distanceFromHearth(mark.x, mark.z))
    assert.equal(mark.distanceText, `${round2(mark.distance).toFixed(2)} m from the Hearth.`)
    assert.equal(mark.offsetText, plainOffset(mark.x, mark.z))
    assert.equal(mark.coordinateText, formatCoordinates(mark.x, mark.z))
  }
  const hearth = byId.get('hearth')
  assert.equal(hearth.distance, 0)
  assert.equal(hearth.offsetText, 'At the Hearth.')
  const keepMark = byId.get('keep')
  assert.equal(keepMark.distance, Math.hypot(SOURCE.keep.house.x, SOURCE.keep.house.z))
  assert.match(keepMark.offsetText, /west/)
  assert.match(byId.get('library').offsetText, /north/)
})

test('each landmark can open in the main view', () => {
  for (const mark of landmarks) {
    assert.equal(mark.href, walkHref(mark.place))
    assert.equal(mark.href, `/?place=${mark.place}`)
    assert.equal(world.places.includes(mark.place), true, mark.place)
    assert.equal(mark.leaf, 0)
    assert.match(mark.description, /Leaf stays at 0\./)
    assert.doesNotMatch(mark.description, /Leaf stays at [1-9]/)
  }
})

test('the privacy guard keeps names, mail, and sealed shelves off the atlas', () => {
  const page = readFileSync(join(root, 'atlas/index.html'), 'utf8')
  const module = readFileSync(join(root, 'atlas/atlas.mjs'), 'utf8')
  const shown = `${facingText(landmarks)}\n${page}`
  assert.equal(NAMES.test(shown), false)
  assert.equal(withheldWord(shown), false)
  assert.equal(EMAIL.test(shown), false)
  assert.equal(PHONE.test(shown), false)
  assert.equal(STREET.test(shown), false)
  assert.equal(SEALED.test(shown), false)
  assert.equal(NAMES.test(module), false)
  assert.equal(withheldWord(module), false)
  assert.match(byId.get('estate-grounds').description, new RegExp(HOUSEHOLD.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.match(shown, /Estate 2 is the Keeper's household estate/)
  assert.equal(page.includes('http://') || page.includes('https://'), false)
  assert.doesNotMatch(page, /fonts\.google|@import|url\(/)
})

test('pan, zoom, and the scale bar stay on the ground math', () => {
  const view = { k: 2, cx: 0, cz: 0, width: 200, height: 100, panX: 0, panY: 0, minK: 0.2, maxK: 40 }
  assert.deepEqual(worldToScreen({ x: 0, z: 0 }, view), { x: 100, y: 50 })
  assert.deepEqual(worldToScreen({ x: 10, z: -5 }, view), { x: 120, y: 40 })
  assert.deepEqual(screenToWorld({ x: 120, y: 40 }, view), { x: 10, z: -5 })
  const zoomed = zoomAt(view, 120, 40, 2)
  assert.equal(zoomed.k, 4)
  assert.deepEqual(worldToScreen(screenToWorld({ x: 120, y: 40 }, view), zoomed), { x: 120, y: 40 })
  const fitted = fitView([{ x: 0, z: 0 }, { x: 100, z: 0 }], 200, 100, 0)
  assert.equal(fitted.k, 2)
  assert.equal(fitted.cx, 50)
  const points = extentPoints(landmarks, groundShapes())
  assert.ok(points.length > landmarks.length)
  const bar = scaleBar(2, 100)
  assert.equal(bar.meters, 50)
  assert.equal(bar.px, 100)
})

test('the page is keyboard reachable and the ink clears the parchment', () => {
  const page = readFileSync(join(root, 'atlas/index.html'), 'utf8')
  assert.match(page, /href="#landmarks"/)
  assert.match(page, /role="listbox"/)
  assert.match(page, /aria-live="polite"/)
  assert.match(page, /:focus-visible/)
  assert.match(page, /prefers-reduced-motion:\s*reduce/)
  assert.match(page, /min-height:\s*44px/)
  assert.match(page, /Arrow keys pan/)
  for (const [name, fg, bg] of [
    ['ink on parchment', COLORS.ink, COLORS.parchment],
    ['ink on card', COLORS.ink, COLORS.card],
    ['ember on card', COLORS.ember, COLORS.card],
    ['card on ember', COLORS.card, COLORS.ember],
    ['water ink on water', COLORS.waterInk, COLORS.water],
  ]) {
    const ratio = contrast(fg, bg)
    assert.ok(ratio >= MIN_CONTRAST, `${name} is ${ratio.toFixed(2)}`)
  }
})

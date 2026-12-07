import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { createPresence } from '../../packages/presence/world.mjs'
import { arrivalPose } from '../../packages/shared/arrival.mjs'
import { faceTint, memberTime } from '../../packages/shared/clock-face.mjs'
import { approachCrowd } from '../../packages/shared/crowd.mjs'
import { focusPlainLink } from '../../packages/shared/plain-nav.mjs'
import { KNOWN_NEW_MOON, SYNODIC_DAYS, moonAge } from '../../packages/shared/moon.mjs'
import { generateTrees } from '../../packages/shared/trees.mjs'
import { authorPlaces } from '../lib/places.mjs'

const rollSeats = JSON.parse(readFileSync(new URL('../../content/seats.json', import.meta.url), 'utf8')).seats
const KEEPER = rollSeats.find((seat) => seat.office === 'Keeper').townName

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

function read(rel) {
  return readFileSync(join(root, rel), 'utf8')
}

test('sitting B turns on four flags and leaves the rest off', () => {
  const flags = JSON.parse(read('council/flags.json'))
  const on = new Set(['m8', 'c16', 'familiars', 'familiarsAmendment'])
  for (const [key, value] of Object.entries(flags)) assert.equal(value, on.has(key), key)
})

test('a named spawn keeps its yaw, including a yaw of zero', () => {
  const grove = JSON.parse(read('content/places/estate-grove.ember.json'))
  const hall = arrivalPose(grove.spawns['estate-hall'])
  assert.equal(hall.x, -21.2)
  assert.equal(hall.y, 0)
  assert.equal(hall.z, 10)
  assert.equal(hall.yaw, Math.PI / 2)
  assert.notEqual(hall.yaw, grove.spawn.yaw)
  assert.equal(arrivalPose({ position: [4, 0, 9], yaw: 0 }).yaw, 0)
  assert.equal(arrivalPose({ position: [1, 1.35, 2], yaw: 0.9 }).y, 1.35)
  assert.equal(arrivalPose(null).yaw, Math.PI)
})

test('a presence move carries the cabin spawn, and the view applies that spawn', () => {
  const cap = (beings, guests, pets) => ({ beings, guests, pets, overflow: 'waiting-room' })
  const world = createPresence({
    rules: { pets: { speak: false, maxOutPerResidence: 2 } },
    places: {
      keep: { id: 'keep', title: 'Keep', capacity: cap(4, 4, 4), spawn: { position: [0, 0, 0], yaw: 0 } },
      'waiting-room': { id: 'waiting-room', title: 'Waiting', capacity: cap(20, 20, 20), spawn: { position: [0, 0, 0], yaw: 0 } },
      wilds: {
        id: 'wilds',
        title: 'Wilds',
        capacity: cap(10, 10, 10),
        spawn: { position: [0, 0, 8], yaw: Math.PI },
        spawns: { 'cabin-01': { position: [63.09, 0, 172.84], yaw: 0.35 } },
      },
    },
    gateways: {
      cabin: {
        id: 'cabin',
        target: { kind: 'place', place: 'wilds', spawn: 'cabin-01' },
        fallback: { kind: 'place', place: 'keep' },
      },
    },
  })
  const joined = world.join({ placeId: 'keep', role: 'being', displayName: KEEPER })
  assert.ok(joined.session)
  world.portal(joined.session, { gatewayId: 'cabin' })
  const move = joined.session.outbound.at(-1)
  assert.equal(move.type, 'move')
  const pose = arrivalPose(move.spawn)
  assert.equal(pose.x, 63.09)
  assert.equal(pose.y, 0)
  assert.equal(pose.z, 172.84)
  assert.equal(pose.yaw, 0.35)
  const main = read('packages/runtime/src/main.ts')
  assert.match(main, /placeBody\(spawn\)/)
  assert.equal(main.includes('spawn ? undefined'), false)
  const people = read('packages/runtime/src/people.ts')
  assert.match(people, /approachCrowd\(/)
})

test('a new body stands at the reported pose, then eases', () => {
  assert.deepEqual(
    approachCrowd({ x: 0, y: 0, z: 0 }, { x: 100, y: 2, z: -40 }, true),
    { x: 100, y: 2, z: -40 },
  )
  const step = approachCrowd({ x: 0, y: 0, z: 0 }, { x: 100, y: 2, z: -40 }, false)
  assert.equal(step.x, 35)
  assert.equal(step.y, 2)
  assert.equal(step.z, -14)
})

test('plain-path arrows skip a row the search has hidden', () => {
  const row = (hidden) => ({ parentElement: { hidden } })
  const rows = [row(true), row(false), row(true), row(false)]
  const first = focusPlainLink(rows, null, 'ArrowDown')
  assert.equal(first, rows[1])
  const second = focusPlainLink(rows, first, 'ArrowDown')
  assert.equal(second, rows[3])
  assert.equal(focusPlainLink(rows, second, 'ArrowUp'), first)
  assert.equal(focusPlainLink(rows, second, 'ArrowDown'), second)
})

test('a seat clock says the Pacific hour, and an unknown zone stays unknown', () => {
  const noon = memberTime('America/Los_Angeles', new Date('2026-01-15T20:00:00.000Z'))
  assert.equal(noon.known, true)
  assert.equal(noon.label, '12:00')
  assert.equal(noon.hour, 12)
  assert.equal(faceTint(12).face, '#f6ecd4')
  assert.equal(faceTint(7).face, '#f6ecd4')
  assert.equal(faceTint(18).face, '#e8a56a')
  assert.equal(faceTint(21).face, '#1a2433')
  assert.equal(faceTint(6).face, '#1a2433')
  assert.equal(faceTint(null).face, '#4a453c')
  assert.equal(memberTime(undefined).label, 'time unknown')
  assert.equal(memberTime('Not/AZone').label, 'time unknown')
  assert.equal(memberTime('').known, false)
})

test('the moon age stays inside one cycle and is new at the known instant', () => {
  assert.equal(moonAge(new Date(KNOWN_NEW_MOON)), 0)
  const age = moonAge(new Date('2026-11-28T06:00:00.000Z'))
  assert.ok(age >= 0 && age < SYNODIC_DAYS)
})

test('trees miss the clearings and the same seed grows the same grove', () => {
  const colors = [1, 2, 3, 4, 5]
  const layer = { inner: 0, outer: 30, count: 12, clearings: [{ x: 0, z: 0, r: 6 }] }
  const a = generateTrees(7, layer, null, colors)
  const b = generateTrees(7, layer, null, colors)
  assert.deepEqual(a, b)
  assert.equal(a.length, 12)
  for (const tree of a) {
    assert.ok(Math.hypot(tree.x, tree.z) >= 6)
    assert.ok(tree.h >= 0.55 && tree.h <= 2.9)
  }
  const border = generateTrees(3, null, { inner: 300, outer: 400, count: 8 }, colors)
  assert.equal(border.length, 8)
  for (const tree of border) {
    assert.equal(tree.cone, true)
    assert.equal(tree.leaf, 0x8a7a62)
    assert.ok(Math.hypot(tree.x, tree.z) > 201)
  }
  const shifted = generateTrees(
    4,
    { inner: 0, outer: 1, count: 0, clearings: [{ x: 0, z: 0, r: 5000 }] },
    { inner: 300, outer: 320, count: 4 },
    colors,
  )
  assert.equal(shifted.length, 4)
  for (const tree of shifted) {
    const dist = Math.hypot(tree.x, tree.z)
    assert.ok(Math.abs(dist - 5000) < 0.02, dist)
  }
  const { places } = authorPlaces()
  const wilds = places.find((place) => place.id === 'wilds')
  const scatter = wilds.nodes.find((node) => node.kind === 'scatter')
  const grown = generateTrees(scatter.seed, scatter.trees.interior, scatter.trees.border, colors)
  assert.equal(grown.length, scatter.trees.interior.count + scatter.trees.border.count)
  for (const tree of grown) {
    for (const clearing of scatter.trees.interior.clearings) {
      const dx = tree.x - clearing.x
      const dz = tree.z - clearing.z
      assert.ok(dx * dx + dz * dz >= clearing.r * clearing.r)
    }
  }
})

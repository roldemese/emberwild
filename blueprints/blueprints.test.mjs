import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { RULES, ruleById } from '../rules/rules.mjs'
import { YEAR_ONE_START } from '../gatekeeper/clock.mjs'
import { CUBIT_METERS, ESTATE_RING, FLEET_VESSELS, PLATES, PROJECT_META, SEALED_ACTS, listAllCallouts } from './data.mjs'
import { LAYER_IDS, THEMES, buildPosterSvg, renderPlateSvg } from './svg-builder.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')

function readRepoText(rel) {
  return readFileSync(join(ROOT, rel), 'utf8')
}

function readRepoJson(rel) {
  return JSON.parse(readRepoText(rel))
}

function approx(actual, expected, tol = 0.05) {
  return Math.abs(actual - expected) <= tol
}

test('all six required landmark plates are present with valid truth source paths', () => {
  assert.equal(PLATES.length, 6)
  assert.deepEqual(
    PLATES.map((p) => p.id),
    ['keep', 'library', 'gate-tower', 'watchtower', 'lagoon-fleet', 'estate-ring'],
  )

  for (const plate of PLATES) {
    assert.ok(plate.title.length > 0)
    assert.ok(plate.code.startsWith('EW-A'))
    assert.ok(plate.callouts.length >= 6, `${plate.id} should have detailed architectural callouts`)
    assert.ok(plate.dimensions.length >= 5, `${plate.id} should list verified dimensions`)
    assert.ok(plate.truthSources.length >= 3, `${plate.id} should cite truth files`)
    for (const rel of plate.truthSources) {
      assert.ok(existsSync(join(ROOT, rel)), `truth source missing: ${rel}`)
    }
    const seenIds = new Set()
    for (const callout of plate.callouts) {
      assert.ok(!seenIds.has(callout.id), `duplicate callout id ${callout.id}`)
      seenIds.add(callout.id)
      assert.ok(callout.x > 30 && callout.x < plate.viewBox.width - 30)
      assert.ok(callout.y > 30 && callout.y < plate.viewBox.height - 30)
      assert.ok(callout.actRef.length > 0)
      assert.ok(callout.actDate.length > 0)
      assert.ok(callout.sourceFile.length > 0)
    }
  }
})

test('Keep, Library, Gate Tower, and Watchtower dimensions reconcile with place files', () => {
  const keep = readRepoJson('content/places/keep.ember.json')
  const lib = readRepoJson('content/places/library.ember.json')
  const libCatalog = readRepoJson('content/library.json')
  const gate = readRepoJson('content/places/gate-tower.ember.json')
  const estate7 = readRepoJson('content/estates/estate-007.ember.json')
  const emberReadme = readRepoText('docs/world/EMBERWILD_README.md')

  // Cubit scale & Keep House (60×20×30 cubits) + Sanctuary (20×20×20 cubits)
  assert.equal(keep.units.cubitMeters, CUBIT_METERS)
  const houseNode = keep.nodes.find((n) => n.id === 'keep-house')
  assert.ok(approx(houseNode.size[0], 60 * CUBIT_METERS))
  assert.ok(approx(houseNode.size[1], 30 * CUBIT_METERS))
  assert.ok(approx(houseNode.size[2], 20 * CUBIT_METERS))
  const plinth0 = keep.nodes.find((n) => n.id === 'sanctuary-plinth-0')
  assert.ok(approx(plinth0.size[0], 36 * CUBIT_METERS))
  const porchNode = keep.nodes.find((n) => n.id === 'keep-porch')
  assert.ok(approx(porchNode.size[0], 10 * CUBIT_METERS))
  assert.ok(approx(porchNode.size[2], 20 * CUBIT_METERS))

  // Library at Sarth: 14×16 m floor, 4.8 m walls, 12 open-record spines
  const libFloor = lib.nodes.find((n) => n.id === 'lib-floor')
  assert.deepEqual([libFloor.size[0], libFloor.size[2]], [14, 16])
  assert.equal(libCatalog.spines.length, 12)

  // Gate Tower: 16.2 cubits wall height, 5.6 m lintel
  const towerNorth = gate.nodes.find((n) => n.id === 'tower-n')
  assert.ok(approx(towerNorth.size[1], 16.2 * CUBIT_METERS))
  const gateLintel = gate.nodes.find((n) => n.id === 'gt-lintel')
  assert.equal(gateLintel.size[0], 5.6)

  // Watchtower (B-0007 / E-0007): 19.6 cubits tall, 18×12 base, 14×14 m estate container, sealed chest
  assert.match(emberReadme, /19\.6 \(base 18×12\)/)
  assert.equal(estate7.slot, 7)
  assert.equal(estate7.owner, 'Roldemese')
  const e7Ground = estate7.nodes.find((n) => n.id === 'estate-007-ground')
  assert.deepEqual([e7Ground.size[0], e7Ground.size[2]], [14, 14])
  const e7Sealed = estate7.nodes.find((n) => n.id === 'roldemese-sealed')
  assert.equal(e7Sealed.held, true)
})

test('Lagoon Fleet vessels and bridge seats reconcile with lagoon.ember.json, FLEET.md, and USS_ROSEN.md', () => {
  const lagoon = readRepoJson('content/places/lagoon.ember.json')
  const fleetDoc = readRepoText('docs/world/FLEET.md')
  const rosenDoc = readRepoText('docs/world/USS_ROSEN.md')

  assert.equal(FLEET_VESSELS.length, 3)
  assert.deepEqual(
    FLEET_VESSELS.map((v) => v.name),
    ['The Rosen', 'The Evening Star', 'The Gabriel'],
  )

  const shipRosen = lagoon.nodes.find((n) => n.id === 'ship-rosen')
  const shipNavy = lagoon.nodes.find((n) => n.id === 'ship-navy')
  const shipStarfleet = lagoon.nodes.find((n) => n.id === 'ship-starfleet')
  assert.deepEqual(FLEET_VESSELS[0].mooring, shipRosen.transform.position)
  assert.deepEqual(FLEET_VESSELS[1].mooring, shipNavy.transform.position)
  assert.deepEqual(FLEET_VESSELS[2].mooring, shipStarfleet.transform.position)

  // Verify published dimensions match FLEET.md & USS_ROSEN.md
  assert.match(rosenDoc, /63\.1 m/)
  assert.equal(FLEET_VESSELS[0].deckLengthMeters, 63.1)
  assert.match(fleetDoc, /262 m/)
  assert.equal(FLEET_VESSELS[1].loaMeters, 262)
  assert.match(fleetDoc, /170\.68 m/)
  assert.equal(FLEET_VESSELS[2].loaMeters, 170.68)
  assert.equal(FLEET_VESSELS[2].bridgeSeats.length, 7)
  const captain = FLEET_VESSELS[2].bridgeSeats.find((s) => s.id === 'captain')
  assert.equal(captain.holder, 'The Keeper')
  assert.match(fleetDoc, /communication only/i)
})

test('142-Slot Estate Ring, E-0000..E-0008, rules, solstice clock, and Leaf=0 pin reconcile with truth files', () => {
  const holdingsBook = readRepoJson('estates/holdings/book.json')
  const seats = readRepoJson('content/seats.json')
  const island = readRepoJson('content/island/mont-saint-michel.ember.json')
  const leafPin = readRepoJson('leaf/mint/pin.json')
  const charterV9 = readRepoText('estates/charter/CHARTER_v9.md')
  const customs = readRepoText('docs/world/CUSTOMS.md')
  const history = readRepoText('docs/world/HISTORY.md')
  const door = readRepoText('gatekeeper/DOOR.md')
  const clockDoc = readRepoText('gatekeeper/CLOCK.md')

  // Leaf strictly pinned at 0 across pin.json, book.json, and blueprints metadata
  assert.equal(leafPin.pinnedSupply, 0)
  assert.equal(holdingsBook.leaf, 0)
  assert.equal(PROJECT_META.leafSupply, 0)
  assert.equal(ESTATE_RING.leaf, 0)

  // Rule K1: 142 active cap, 8 founding lights, 134 charges
  const k1 = ruleById('K1')
  assert.equal(ESTATE_RING.activeFireCap, k1.params.activeCap)
  assert.equal(ESTATE_RING.foundingLit, k1.params.foundingLights)
  assert.equal(ESTATE_RING.remainingCharges, k1.params.chargesWhileFoundingLit)
  assert.equal(ESTATE_RING.foundingLit + ESTATE_RING.frozen + ESTATE_RING.remainingCharges, ESTATE_RING.activeFireCap)
  assert.equal(island.fireSeatCap, ESTATE_RING.activeFireCap)
  assert.equal(seats.seats.length, ESTATE_RING.publicRollSlots)

  // E-0000 state's estate (Charter v9 Motion 1) + E-0001..E-0008 match holdings book
  assert.equal(ESTATE_RING.estates.length, 9)
  const e0 = ESTATE_RING.estates[0]
  assert.equal(e0.eId, 'E-0000')
  assert.equal(e0.bId, null)
  assert.equal(e0.holdsFire, false)
  assert.equal(e0.canVote, false)
  assert.match(charterV9, /E-0000/)

  assert.equal(holdingsBook.lines.length, 8)
  holdingsBook.lines.forEach((line, idx) => {
    const bp = ESTATE_RING.estates[idx + 1]
    assert.equal(bp.eId, line.eId)
    assert.equal(bp.bId, line.bId)
    assert.equal(bp.minterLocked, Boolean(line.minter))
    assert.ok(bp.keyLook.includes(line.estateKey.name))
  })

  // Strict Keeper & household estate naming
  assert.equal(ESTATE_RING.estates[1].holder, 'The Keeper')
  assert.equal(ESTATE_RING.estates[2].holder, "the Keeper's household estate")
  assert.equal(ESTATE_RING.estates[2].label, "the Keeper's household estate")

  // Concentric terrace rings match mont-saint-michel.ember.json
  assert.equal(ESTATE_RING.rings.length, island.rings.length)
  island.rings.forEach((ring, idx) => {
    assert.equal(ESTATE_RING.rings[idx].radius, ring.radius)
    assert.equal(ESTATE_RING.rings[idx].capacity, ring.capacity)
  })

  // Solstice opening, customs, history, and door facts match
  assert.equal(PROJECT_META.solsticeOpeningUtc, YEAR_ONE_START)
  assert.match(clockDoc, /21 December 2026 at 20:50 UTC/)
  assert.match(door, /Order over chaos/)
  assert.match(customs, /2026-11-05/)
  assert.match(history, /2026-11-02/)
  assert.ok(RULES.length >= 20)
  assert.ok(Object.keys(SEALED_ACTS).length >= 10)
})

test('SVG builder renders valid layered SVGs for all 6 plates across both themes and poster export', () => {
  for (const plate of PLATES) {
    for (const themeKey of Object.keys(THEMES)) {
      const svg = renderPlateSvg(plate.id, { theme: themeKey })
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
      assert.ok(svg.endsWith('</svg>'))
      assert.ok(svg.includes(`data-plate="${plate.id}"`))
      assert.ok(svg.includes(`data-theme="${themeKey}"`))
      assert.ok(svg.includes('data-leaf="0"'))

      for (const layerId of LAYER_IDS) {
        assert.ok(svg.includes(`data-layer="${layerId}"`), `${plate.id} missing layer ${layerId}`)
      }
      for (const callout of plate.callouts) {
        assert.ok(svg.includes(`data-callout-id="${callout.id}"`), `${plate.id} missing pin ${callout.id}`)
      }
    }

    // Layer toggle test: turning off sightlines & grid hides them in interactive mode and strips them in poster mode
    const hiddenSvg = renderPlateSvg(plate.id, {
      theme: 'parchment',
      layers: { grid: false, structure: true, sightlines: false, civic: true },
    })
    assert.ok(hiddenSvg.includes('data-layer="grid" data-visible="false" style="display:none"'))
    assert.ok(hiddenSvg.includes('data-layer="sightlines" data-visible="false" style="display:none"'))

    const poster = buildPosterSvg(plate.id, {
      theme: 'parchment',
      layers: { grid: false, structure: true, sightlines: false, civic: true },
    })
    assert.ok(poster.filename.endsWith('.svg'))
    assert.ok(poster.content.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
    assert.ok(poster.content.includes('width="18in"'))
    assert.ok(poster.content.includes('data-poster-legend="true"'))
    assert.ok(!poster.content.includes('data-layer="grid"'))
    assert.ok(!poster.content.includes('data-layer="sightlines"'))
    assert.ok(poster.content.includes('data-layer="structure"'))
    assert.ok(poster.content.includes('data-layer="civic"'))
  }
  assert.ok(listAllCallouts().length >= 42)
})

test('blueprints folder obeys strict zero-PII, zero-external-dep, zero-sealed-shelf, Leaf=0 hygiene', () => {
  const files = readdirSync(HERE).filter((name) => !name.startsWith('.'))
  assert.ok(files.includes('index.html'))
  assert.ok(files.includes('app.mjs'))
  assert.ok(files.includes('data.mjs'))
  assert.ok(files.includes('svg-builder.mjs'))

  // Dynamically derive forbidden personal-name tokens from repo records without embedding them here
  const seats = readRepoJson('content/seats.json')
  const forbiddenNames = [
    seats.seats[0]?.townName,
    seats.seats[1]?.townName,
  ].filter(Boolean)
  // Also extract the founder's legal surname from CUSTOMS.md founding line without hardcoding it
  const customsText = readRepoText('docs/world/CUSTOMS.md')
  const founderMatch = customsText.match(/Emberwild was named[^.]+\.\s+([A-Z][a-z]+)\s+([A-Z][a-z]+)\s+([A-Z][a-z]+)\s+([A-Z][a-z]+)\s+founded/)
  if (founderMatch) {
    forbiddenNames.push(founderMatch[1], founderMatch[2], founderMatch[3], founderMatch[4])
  }
  // Also check legacy vessel surname from FLEET.md so The Evening Star stays clean
  const fleetText = readRepoText('docs/world/FLEET.md')
  const navyMatch = fleetText.match(/Navy ship remains \*\*USS ([A-Z][a-z]+)\*\*/)
  if (navyMatch) forbiddenNames.push(navyMatch[1])

  const emailRe = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
  const phoneRe = /\b\d{3}[-.]\d{3}[-.]\d{4}\b/g
  const streetRe = /\b\d{1,6}\s+\p{L}+(?:\s+\p{L}+)?\s+(?:Street|Avenue|Ave|Road|Boulevard|Blvd|Lane|Drive)\b/gu
  const homePathRe = new RegExp(`(?:^|[\\s\`'"(=:])(?:${['/' + 'Users/', '/' + 'home/', '~' + '/'].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`)
  const shelfPathRe = new RegExp(`${'sealed-'}${'shelf'}[/\\\\]`, 'i')
  const externalAssetRe = /\b(?:href|src)\s*=\s*["']https?:\/\//i

  for (const name of files) {
    const text = readFileSync(join(HERE, name), 'utf8')
    assert.equal(text.match(emailRe), null, `${name} must not contain email addresses`)
    assert.equal(text.match(phoneRe), null, `${name} must not contain phone numbers`)
    assert.equal(text.match(streetRe), null, `${name} must not contain street addresses`)
    assert.ok(!homePathRe.test(text), `${name} must not contain home-directory paths`)
    assert.ok(!shelfPathRe.test(text), `${name} must not contain sealed-shelf paths`)
    assert.ok(!externalAssetRe.test(text), `${name} must not reference external URLs`)

    for (const token of new Set(forbiddenNames)) {
      const re = new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
      assert.ok(!re.test(text), `${name} must not contain personal name token`)
    }
  }

  // Verify index.html relative script links resolve inside blueprints/
  const html = readFileSync(join(HERE, 'index.html'), 'utf8')
  const srcs = [...html.matchAll(/\b(?:src|href)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)]
    .map((m) => m[1] || m[2])
    .filter((target) => !/^(?:data:|#)/i.test(target))
  assert.ok(srcs.includes('./app.mjs'))
  for (const rel of srcs) {
    assert.ok(existsSync(join(HERE, rel)), `index.html target missing: ${rel}`)
  }
})

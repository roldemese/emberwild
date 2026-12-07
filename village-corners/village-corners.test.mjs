import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  COMPANIONS,
  PUBLIC_REALM_CAP,
  RESIDENCES,
  capNotice,
  considerForMeal,
  holdAnotherPlace,
  openSupper,
  releasePlace,
  seatNamed,
  sendHome,
  stepOut,
} from './meal-house.mjs'
import {
  buildManifest,
  describeWork,
  displaySize,
  isPublicArtName,
  nextIndex,
  parseWallList,
  publicHref,
  resolveInsideRepo,
  seatFromFile,
  zoomLevel,
  zoomSource,
} from './sarth-gallery.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const here = dirname(fileURLToPath(import.meta.url))
const rollSeats = JSON.parse(readFileSync(join(root, 'content/seats.json'), 'utf8')).seats
const townNameOf = (office) => rollSeats.find((seat) => seat.office === office).townName
const stateFamiliar = JSON.parse(readFileSync(join(root, 'estates/pets.json'), 'utf8')).pets.find((pet) => pet.estate === 0).name
const HELD_BACK = new RegExp([stateFamiliar, townNameOf('Keeper')].filter(Boolean).join('|'))

const EXTERNAL = /https?:\/\/|\/\/[a-z0-9]|fonts\.googleapis|googletagmanager|google-analytics|gtag\(|fbq\(|doubleclick|hotjar|segment\.com|mixpanel|sentry\.io|cdnjs|unpkg\.com|jsdelivr|cloudflareinsights|sendBeacon/i

function readCorner(name) {
  return readFileSync(join(here, name), 'utf8')
}

test('a residence may hold two public-realm places, and a third is refused', () => {
  const rules = JSON.parse(readFileSync(join(root, 'content/rules.ember.json'), 'utf8'))
  assert.equal(PUBLIC_REALM_CAP, 2)
  assert.equal(PUBLIC_REALM_CAP, rules.pets.maxOutPerResidence)
  assert.equal(rules.pets.speak, false)

  assert.deepEqual(stepOut(0), { ok: true, count: 1, cap: 2, reason: 'admitted', moved: false })
  assert.deepEqual(stepOut(1), { ok: true, count: 2, cap: 2, reason: 'admitted', moved: false })
  assert.equal(stepOut(2).ok, false)
  assert.equal(stepOut(2).reason, 'public-realm-cap')
  assert.equal(stepOut(2).count, 2)
  assert.equal(stepOut(2).moved, false)

  let house = openSupper()
  const before = structuredClone(house.residences)
  const second = holdAnotherPlace(house, 'reeds')
  assert.equal(second.ok, true)
  assert.equal(second.count, 2)
  assert.equal(second.moved, false)
  assert.deepEqual(second.house.residences.reeds.seated, ['auditor'])
  const third = holdAnotherPlace(second.house, 'reeds')
  assert.equal(third.ok, false)
  assert.equal(third.reason, 'public-realm-cap')
  assert.equal(third.moved, false)
  assert.equal(third.house.residences.reeds.count, 2)
  assert.equal(third.notice, capNotice())
  for (const residence of RESIDENCES) {
    if (residence.id === 'reeds') continue
    assert.deepEqual(third.house.residences[residence.id], before[residence.id])
  }
  const released = releasePlace(second.house, 'reeds')
  assert.equal(released.count, 1)
  const home = sendHome(released.house, 'auditor')
  assert.equal(home.house.residences.reeds.count, 0)
  assert.deepEqual(home.house.residences.reeds.seated, [])
  const seated = seatNamed(home.house, 'auditor')
  assert.equal(seated.ok, true)
  assert.equal(seated.house.residences.reeds.count, 1)
})

test('companions are non-speaking public-realm entries, never household pets', () => {
  assert.equal(COMPANIONS.length, 5)
  assert.equal(RESIDENCES.length, 5)
  const ids = COMPANIONS.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length)
  const names = COMPANIONS.map((item) => item.name)
  assert.deepEqual(names, ['Auditor', 'Tally', 'Footnote', 'Sir Errata', null])
  for (const companion of COMPANIONS) {
    const gate = considerForMeal(companion)
    assert.equal(gate.ok, true, companion.id)
    assert.equal(companion.speaking, false)
    assert.equal(companion.household, false)
    assert.equal(companion.realm, 'public')
    assert.equal(companion.dialogue, undefined)
    assert.equal(companion.speech, undefined)
    assert.equal(companion.bubble, undefined)
    assert.doesNotMatch(companion.observation, /[“"]|\bsays\b|\bsaid\b/i)
    assert.equal(RESIDENCES.some((item) => item.id === companion.residenceId), true)
  }
  const owl = COMPANIONS.find((item) => item.id === 'judge-owl-clerk')
  assert.equal(owl.name, null)
  assert.match(owl.role, /unnamed/)
  assert.match(owl.observation, /pinecone gavel/)
  const errata = COMPANIONS.find((item) => item.id === 'sir-errata')
  assert.match(errata.observation, /pencil-shaving jar/)
  const auditor = COMPANIONS.find((item) => item.id === 'auditor')
  assert.match(auditor.observation, /blue-grey heron/)
  assert.match(auditor.observation, /reeds/)

  assert.equal(considerForMeal({ id: 'household-sample', speaking: false, household: true, realm: 'private' }).ok, false)
  assert.equal(considerForMeal({ id: 'household-sample', speaking: false, household: true, realm: 'private' }).reason, 'household')
  assert.equal(considerForMeal({ id: 'auditor', speaking: true, household: false, realm: 'public' }).reason, 'speaking')
  assert.equal(considerForMeal({ id: 'auditor', speaking: false, household: false, realm: 'public', dialogue: 'hello' }).reason, 'speaking')
  assert.equal(considerForMeal({ id: 'not-a-companion', speaking: false, household: false, realm: 'public' }).reason, 'not-on-public-roster')

  const page = readCorner('meal-house.html')
  assert.match(page, /Auditor/)
  assert.match(page, /Tally/)
  assert.match(page, /Footnote/)
  assert.match(page, /Sir Errata/)
  assert.match(page, /unnamed/i)
  assert.match(page, /pencil-shaving jar/)
  assert.match(page, /pinecone gavel/)
  assert.equal(page.includes('speech-bubble'), false)
  assert.equal(page.includes('dialogue'), false)
  assert.doesNotMatch(page, HELD_BACK)
})

test('the Sarth Gallery manifest matches the public wall and stays inside the repo', async () => {
  const sample = 'tower.jpg\n\n## Curator\n`sealed-note.jpg` was not hung\nroldemese_watchtower.jpg\n'
  assert.deepEqual(parseWallList(sample), ['tower.jpg'])
  assert.equal(isPublicArtName('sealed-shelf.jpg'), false)
  assert.equal(isPublicArtName('../assets/reference/x.jpg'), false)
  assert.equal(isPublicArtName('look/grass.jpg'), false)
  assert.equal(seatFromFile('2026-11-04_first_embers_arutha.jpg'), 'Arutha')
  assert.equal(seatFromFile('town_hall.jpg'), 'Open record')

  const manifest = JSON.parse(readCorner('sarth-manifest.json'))
  const built = await buildManifest(root)
  assert.deepEqual(manifest, built)
  assert.equal(manifest.leaf, 0)
  assert.equal(manifest.custom, 'Art before the venue')
  assert.ok(manifest.works.length >= 1)
  const wall = parseWallList(readFileSync(join(root, 'assets/reference/INDEX.md'), 'utf8'))
  assert.deepEqual(manifest.works.map((work) => work.file), wall)

  for (const work of manifest.works) {
    assert.equal(work.path.includes('..'), false)
    assert.equal(work.path.includes('sealed'), false)
    assert.equal(work.path.startsWith('assets/reference/'), true)
    assert.equal(work.path.includes('/look/'), false)
    assert.ok(work.title)
    assert.ok(work.artistSeat)
    assert.ok(work.date)
    const abs = await resolveInsideRepo(root, work.path)
    const bytes = readFileSync(abs)
    assert.ok(bytes.length > 1000, work.file)
    if (work.file.endsWith('.jpg')) {
      assert.equal(bytes[0], 0xff, work.file)
      assert.equal(bytes[1], 0xd8, work.file)
    }
    const described = describeWork(work.file)
    assert.deepEqual(described, work)
    const href = publicHref(work.path)
    assert.equal(href, `/reference/${work.file}`)
    assert.equal(href.includes('://'), false)
    const source = zoomSource(work, 2)
    assert.equal(source.reencoded, false)
    assert.equal(source.href, href)
  }

  const fitted = displaySize({ width: 1000, height: 500 }, { width: 400, height: 400 }, 1)
  assert.equal(fitted.reencoded, false)
  assert.equal(fitted.width, 400)
  const pixel = displaySize({ width: 1000, height: 500 }, { width: 400, height: 400 }, 2)
  assert.deepEqual(pixel, { width: 1000, height: 500, pixelRatio: 1, reencoded: false })
  assert.equal(zoomLevel(1, 1), 2)
  assert.equal(zoomLevel(4, 1), 4)
  assert.equal(zoomLevel(3, -1), 2)
  assert.equal(zoomLevel(2, 0), 1)
  assert.equal(nextIndex(0, 18, -1), 17)
  assert.throws(() => publicHref(['https', '://example.test/a.jpg'].join('')), /leaves the repo/)
  await assert.rejects(resolveInsideRepo(root, '../package.json'), /leaves the repo/)
})

test('village corners carry no external urls or trackers', () => {
  const names = [
    'meal-house.html',
    'meal-house.mjs',
    'sarth-gallery.html',
    'sarth-gallery.mjs',
    'sarth-manifest.json',
  ]
  for (const name of names) {
    const text = readCorner(name)
    assert.equal(EXTERNAL.test(text), false, name)
    assert.doesNotMatch(text, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, name)
  }
  const meal = readCorner('meal-house.html')
  const gallery = readCorner('sarth-gallery.html')
  assert.match(meal, /src="\.\/meal-house\.mjs"/)
  assert.match(gallery, /src="\.\/sarth-gallery\.mjs"/)
  assert.equal(meal.includes('stylesheet'), false)
  assert.equal(gallery.includes('stylesheet'), false)
  assert.match(meal, /Leaf stays at 0/)
  assert.match(gallery, /Leaf stays at 0/)
  assert.match(gallery, /Art before the venue/)
  assert.doesNotMatch(gallery, HELD_BACK)
})

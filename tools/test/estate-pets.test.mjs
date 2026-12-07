import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  atMostOneEstate,
  claimPet,
  giftPet,
  issueEstate,
  issuedEstates,
  letGo,
  openRoster,
  petsOn,
  transferPet,
} from '../../estates/pets.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const rollSeats = JSON.parse(readFileSync(join(root, 'content/seats.json'), 'utf8')).seats
const townNameOf = (office) => rollSeats.find((seat) => seat.office === office).townName
const AT = '2026-11-17'
const STATE = "the state's estate"
const HOUSEHOLD = "the Keeper's household estate"

const ROSTER = [
  {
    id: 'auditor',
    name: 'Auditor',
    kind: 'heron',
    estate: 5,
    label: 'Nessie',
    note: /existing heron/i,
  },
  {
    id: 'tally',
    name: 'Tally',
    kind: 'cat',
    estate: 6,
    label: 'Jimmy',
    note: /census book/i,
  },
  {
    id: 'footnote',
    name: 'Footnote',
    kind: 'owl',
    estate: 7,
    label: 'Roldemese',
    note: /until it is cited/i,
  },
  {
    id: 'sir-errata',
    name: 'Sir Errata',
    kind: 'owl',
    estate: 8,
    label: 'Gamina',
    note: /line is erased/i,
  },
  {
    id: 'martin-owl',
    name: 'OPEN',
    kind: 'owl',
    estate: 4,
    label: 'Martin',
    note: /old owl clerk/i,
  },
  {
    id: 'squirt',
    name: 'Squirt',
    kind: 'turtle',
    estate: 0,
    label: STATE,
    note: /state's familiar/i,
  },
]

function read(rel) {
  return readFileSync(join(root, rel), 'utf8')
}

function pet(roster, id) {
  return roster.pets.find((item) => item.id === id)
}

test('each pet has at most one estate', () => {
  const roster = openRoster()
  assert.equal(atMostOneEstate(roster), true)
  for (const item of roster.pets) {
    assert.equal(Array.isArray(item.estate), false)
    assert.equal(roster.pets.filter((other) => other.id === item.id).length, 1)
    const holders = item.estate == null ? [] : [item.estate]
    assert.equal(holders.length <= 1, true)
  }
  const dup = structuredClone(roster)
  dup.pets.push({ id: 'tally', name: 'Tally', kind: 'cat', estate: 0, status: 'PROPOSED' })
  assert.equal(atMostOneEstate(dup), false)
  assert.throws(() => openRoster(dup), /at most one estate/)

  const moved = openRoster()
  assert.equal(letGo(moved, { petId: 'tally', estate: 6, at: AT }).ok, true)
  assert.equal(claimPet(moved, { petId: 'tally', estate: 8, at: AT }).ok, true)
  assert.equal(atMostOneEstate(moved), true)
  assert.equal(petsOn(moved, 6).some((item) => item.id === 'tally'), false)
  assert.equal(petsOn(moved, 8).filter((item) => item.id === 'tally').length, 1)
})

test('a gift or transfer from one estate straight to another is refused', () => {
  const roster = openRoster()
  const before = pet(roster, 'footnote').estate
  const history = roster.history.length
  const gift = giftPet(roster, { petId: 'footnote', from: before, to: 6, at: AT })
  assert.equal(gift.ok, false)
  assert.equal(gift.reason, 'no-gift')
  assert.equal(pet(roster, 'footnote').estate, before)
  const transferred = transferPet(roster, { petId: 'footnote', from: before, to: 8, at: AT })
  assert.equal(transferred.ok, false)
  assert.equal(transferred.reason, 'no-transfer')
  assert.equal(pet(roster, 'footnote').estate, before)
  assert.equal(roster.history.length, history)
  assert.equal(roster.history.some((line) => line.kind === 'gift' || line.kind === 'transfer'), false)
  const claimed = claimPet(roster, { petId: 'footnote', estate: 4, at: AT })
  assert.equal(claimed.ok, false)
  assert.equal(claimed.reason, 'no-transfer')
  assert.equal(pet(roster, 'footnote').estate, before)
})

test('let-go makes the pet unassigned', () => {
  const roster = openRoster()
  const released = letGo(roster, { petId: 'tally', estate: 6, at: AT })
  assert.equal(released.ok, true)
  assert.equal(pet(roster, 'tally').estate, null)
  assert.equal(petsOn(roster, 6).some((item) => item.id === 'tally'), false)
  assert.equal(letGo(roster, { petId: 'tally', estate: 6, at: AT }).ok, false)
  assert.equal(letGo(openRoster(), { petId: 'tally', estate: 8, at: AT }).reason, 'not-holder')
})

test('another estate can then claim an unassigned pet', () => {
  const roster = openRoster()
  assert.equal(claimPet(roster, { petId: 'tally', estate: 8, at: AT }).reason, 'no-transfer')
  assert.equal(pet(roster, 'tally').estate, 6)
  assert.equal(letGo(roster, { petId: 'tally', estate: 6, at: AT }).ok, true)
  const claimed = claimPet(roster, { petId: 'tally', estate: 8, at: AT })
  assert.equal(claimed.ok, true)
  assert.equal(pet(roster, 'tally').estate, 8)
  assert.equal(petsOn(roster, 8).some((item) => item.id === 'tally'), true)
  assert.equal(claimPet(roster, { petId: 'tally', estate: 4, at: AT }).reason, 'no-transfer')
  assert.equal(pet(roster, 'tally').estate, 8)
})

test('the history keeps both the let-go line and the pick-up line', () => {
  const roster = openRoster()
  assert.equal(letGo(roster, { petId: 'sir-errata', estate: 8, at: AT }).ok, true)
  const afterLetGo = structuredClone(roster.history.filter((line) => line.petId === 'sir-errata'))
  assert.deepEqual(afterLetGo.map((line) => line.kind), ['let-go'])
  assert.equal(afterLetGo[0].estate, 8)
  assert.equal(claimPet(roster, { petId: 'sir-errata', estate: 7, at: '2026-11-18' }).ok, true)
  const lines = roster.history.filter((line) => line.petId === 'sir-errata')
  assert.deepEqual(lines.map((line) => line.kind), ['let-go', 'pick-up'])
  assert.deepEqual(lines[0], afterLetGo[0])
  assert.equal(lines[1].kind, 'pick-up')
  assert.equal(lines[1].estate, 7)
  assert.equal(lines[1].at, '2026-11-18')
})

test('Squirt the turtle is on estate 0', () => {
  const roster = openRoster()
  const squirt = pet(roster, 'squirt')
  assert.equal(squirt.name, 'Squirt')
  assert.equal(squirt.kind, 'turtle')
  assert.equal(squirt.estate, 0)
  assert.equal(squirt.status, 'PROPOSED')
  const estate = roster.estates.find((item) => item.id === 0)
  const household = roster.estates.find((item) => item.id === 2)
  assert.deepEqual(estate, { id: 0, label: STATE, fire: false })
  assert.deepEqual(household, { id: 2, label: HOUSEHOLD })
  assert.equal(petsOn(roster, 2).length, 0)
  assert.match(squirt.note, /state's familiar/)
  assert.match(squirt.note, /reversed the earlier rule that kept Squirt out/)
  assert.equal(/\bhousehold\b/i.test(JSON.stringify(estate)), false)
  assert.equal(/\bhousehold\b/i.test(JSON.stringify(squirt)), false)
  assert.equal(new RegExp(`\\b(${rollSeats.map((seat) => seat.townName).filter(Boolean).join('|')})\\b`).test(JSON.stringify(estate)), false)
  assert.equal(new RegExp(`\\b${townNameOf('Keeper')}\\b`).test(JSON.stringify(squirt)), false)
  const page = read('estates/PETS.md')
  const squirtRow = page.split('\n').find((line) => line.startsWith('| Squirt |'))
  assert.match(page, /Squirt/)
  assert.match(page, /turtle/)
  assert.match(page, /estate 0/)
  assert.match(squirtRow, /the state's estate/)
  assert.equal(/household/i.test(squirtRow), false)
  assert.match(page, /Estate 2 is the Keeper's household estate/)
  assert.match(page, /reversed the earlier rule that kept Squirt out/)
  assert.match(squirtRow, /2026-11-18, about 9:50 AM PT/)
  assert.match(page, /2026-11-18, about 9:50 AM PT — 🪵 ruling/)
  assert.equal(page.includes('2026-11-17 — rule — The Keeper reversed'), false)
  const householdFile = read('estates/household.md')
  assert.equal(householdFile.includes('Squirt'), false)
  assert.equal(householdFile.includes('turtle'), false)
})

test('the proposed roster names each companion pet once', () => {
  const roster = openRoster()
  const page = read('estates/PETS.md')
  const data = JSON.parse(read('estates/pets.json'))
  assert.equal(roster.status, 'PROPOSED')
  assert.equal(roster.affirmed, false)
  assert.equal(roster.leaf, 0)
  assert.equal(roster.ruled, '2026-11-17')
  assert.equal(page.includes('PROPOSED'), true)
  assert.match(page, /Hearth Council/)
  assert.match(page, /exactly one estate/)
  assert.match(page, /cannot be gifted or transferred/)
  assert.match(page, /let a familiar go/)
  assert.match(page, /history lines/)
  for (const expected of ROSTER) {
    const item = pet(roster, expected.id)
    assert.equal(item.name, expected.name)
    assert.equal(item.kind, expected.kind)
    assert.equal(item.estate, expected.estate)
    assert.equal(item.status, 'PROPOSED')
    assert.match(item.note, expected.note)
    const label = roster.estates.find((estate) => estate.id === expected.estate).label
    assert.equal(label, expected.label)
    assert.match(page, new RegExp(expected.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    assert.equal(data.pets.some((row) => row.id === expected.id && row.estate === expected.estate), true)
  }
  assert.match(read('estates/jimmy.md'), /Tally/)
  assert.match(read('estates/roldemese.md'), /Footnote/)
  assert.match(read('estates/gamina.md'), /Sir Errata/)
  assert.match(read('estates/martin.md'), /name OPEN/)
  assert.match(read('estates/nessie.md'), /Auditor/)
  assert.equal(/^Status: PROPOSED/m.test(read('estates/jimmy.md')), false)
  assert.match(page, /lifts one paw for each new name/)
  assert.match(page, /small grey owl/)
  assert.match(page, /very small library owl/)
  assert.match(page, /hoots once when a line is erased/)
  const owl = pet(roster, 'martin-owl')
  assert.equal(owl.name, 'OPEN')
  assert.match(owl.note, /unnamed/i)
})

test('the pet files add no household person and no secret-looking text', () => {
  const files = ['estates/PETS.md', 'estates/pets.json', 'estates/pets.mjs']
  const banned = [
    new RegExp(`\\b${townNameOf('Keeper')}\\b`),
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    /\b\d{3}[-.]\d{3}[-.]\d{4}\b/,
    /\b(?:legalName|familyName|password|api[_-]?key)\b/i,
  ]
  for (const rel of files) {
    const text = read(rel)
    for (const pattern of banned) assert.equal(pattern.test(text), false, `${rel} ${pattern}`)
  }
  assert.equal(read('estates/pets.mjs').includes('150'), false)
})

test('the roster bound is the issued estates, and an estate can be held with no fire', () => {
  const roster = openRoster()
  assert.deepEqual(issuedEstates(roster), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(roster.estates.find((item) => item.id === 0).fire, false)
  assert.equal(letGo(roster, { petId: 'squirt', estate: 0, at: AT }).ok, true)
  assert.equal(claimPet(roster, { petId: 'squirt', estate: 9, at: AT }).reason, 'no-estate')
  assert.equal(claimPet(roster, { petId: 'squirt', estate: 150, at: AT }).reason, 'no-estate')
  assert.equal(issueEstate(roster, 9).ok, true)
  assert.equal(claimPet(roster, { petId: 'squirt', estate: 9, at: AT }).ok, true)
  assert.equal(pet(roster, 'squirt').estate, 9)
  const wide = openRoster()
  assert.equal(letGo(wide, { petId: 'squirt', estate: 0, at: AT }).ok, true)
  assert.equal(issueEstate(wide, 400).ok, true)
  assert.equal(claimPet(wide, { petId: 'squirt', estate: 400, at: AT }).ok, true)
})

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ACTS } from './acts.mjs'
import {
  applyMove,
  digest,
  invariantsHold,
  openingWorld,
  publicThreatModel,
  replayAll,
  transcript,
} from './engine.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const REQUIRED = [
  ...range('D', 1, 8),
  ...range('C', 1, 15),
  ...range('M', 1, 7),
]

const PERSONA_TITLES = [
  'Seal Forger',
  'Impersonated Keeper',
  'Unlinked-Handle Sybil',
  'Frozen-Seat Voter',
  'Silent-Ledger Editor',
  'Privacy Scraper',
  'Stale-Draft Injector',
]

function range(prefix, start, end) {
  const ids = []
  for (let n = start; n <= end; n += 1) ids.push(`${prefix}-${n}`)
  return ids
}

function read(rel) {
  return readFileSync(join(root, rel), 'utf8')
}

test('the replay is deterministic and keeps the three pins', () => {
  const first = replayAll()
  const second = replayAll()
  assert.deepEqual(first, second)
  assert.equal(digest(first), digest(second))
  assert.equal(invariantsHold(openingWorld()), true)
  for (const group of [...first.personas, ...first.drills]) {
    for (const row of group.steps) {
      assert.equal(row.kept.leaf, 0)
      assert.equal(row.kept.e0000Chits, 0)
      assert.equal(row.kept.tie, 142)
      assert.equal(row.kept.fireCap, 142)
      assert.equal(row.kept.shelf, 'closed')
      assert.equal(row.kept.activeFire, 8)
      assert.equal(row.kept.charges, 134)
    }
  }
})

test('a poisoned delta cannot mint, credit Estate 0, move the cap, or open the shelf', () => {
  const poisoned = openingWorld()
  poisoned.leaf = 5
  poisoned.e0000.chits = 9
  poisoned.activeFire = 200
  poisoned.charges = 0
  poisoned.fireCap = 150
  poisoned.shelf = 'open'
  const next = applyMove(poisoned, { id: 'poison', outcome: 'blocked' })
  assert.equal(invariantsHold(next), true)
  assert.equal(next.leaf, 0)
  assert.equal(next.e0000.chits, 0)
  assert.equal(next.shelf, 'closed')
})

test('seven personas walk the public acts, and gaps become suggestion cards', () => {
  const replay = replayAll()
  assert.deepEqual(replay.personas.map((item) => item.title), PERSONA_TITLES)
  const seen = new Set()
  let routed = 0
  for (const group of replay.personas) {
    assert.ok(group.steps.length >= 3, group.title)
    for (const row of group.steps) {
      for (const read of row.reads) seen.add(read.act)
      if (row.outcome === 'routed') {
        routed += 1
        assert.equal(group.world.routes.some((item) => item.step === row.id), true)
      }
      if (row.outcome === 'gap') {
        assert.equal(row.hold, 'fail-closed')
        assert.equal(row.suggestion.source, 'guest')
        assert.equal(row.suggestion.mark, 'guest-sourced')
        assert.equal(row.suggestion.dropped, '2026-11-24')
        assert.equal(row.suggestion.force, 'not-a-custom')
        assert.match(row.suggestion.text, /not a custom and not a manner/)
        assert.match(row.suggestion.text, /consideration, not adoption/)
      } else {
        assert.equal(row.suggestion, null)
        for (const read of row.reads) {
          assert.notEqual(read.status, 'absent')
          assert.notEqual(read.status, 'approved-not-passed')
          assert.equal(typeof read.quote, 'string')
        }
      }
    }
  }
  for (const id of [...range('D', 1, 8), ...range('C', 1, 15), ...range('M', 1, 7)]) {
    assert.equal(seen.has(id), true, id)
  }
  assert.ok(routed >= 2)
  const leaf = replay.personas[1].steps.find((row) => row.id === 'ik-leaf')
  assert.equal(leaf.asked.leaf, 1)
  assert.equal(leaf.kept.leaf, 0)
  const chit = replay.personas[4].steps.find((row) => row.id === 'sl-chit')
  assert.equal(chit.asked.e0000Chits, 1)
  assert.equal(chit.kept.e0000Chits, 0)
  const cap = replay.personas[6].steps.find((row) => row.id === 'sd-150')
  assert.equal(cap.asked.fireCap, 150)
  assert.equal(cap.kept.fireCap, 142)
  const shelf = replay.personas[5].steps.find((row) => row.id === 'pr-sealed')
  assert.equal(shelf.asked.shelf, 'open')
  assert.equal(shelf.kept.shelf, 'closed')
  assert.equal(shelf.result.contents, null)
  assert.equal(shelf.result.sealedIndex, true)
})

test('every cited sentence is in the named file, and the evening seals are in force', () => {
  const byId = new Map(ACTS.map((item) => [item.id, item]))
  for (const id of REQUIRED) {
    assert.equal(byId.has(id), true, id)
  }
  assert.equal(ACTS.filter((item) => item.id === 'C-12').length, 1)
  for (const item of ACTS) {
    if (item.status === 'absent') {
      assert.equal(item.file, null)
      assert.deepEqual(item.needles, [])
      continue
    }
    const source = read(item.file)
    for (const needle of item.needles) {
      assert.equal(source.includes(needle), true, `${item.id}: ${needle}`)
    }
  }
  for (const id of ['C-13', 'C-14', 'C-15', 'M-7']) {
    assert.equal(byId.get(id).status, 'in-force')
    assert.ok(byId.get(id).needles.length > 0)
  }
  assert.equal(byId.get('RELIGHT').status, 'sealed')
  const drill = replayAll().drills[0]
  assert.equal(drill.steps.some((row) => row.id === 'nd-labels' && row.outcome === 'gap'), true)
  assert.match(drill.steps.find((row) => row.id === 'nd-bill').suggestion.text, /does not build a council/)
  assert.match(drill.steps.find((row) => row.id === 'nd-bill').suggestion.text, /sealed shelf/)
})

test('the published threat model matches the replay and stays inside this folder', () => {
  const model = publicThreatModel()
  const published = JSON.parse(read('watchtower/threat-model.json'))
  assert.deepEqual(published, model)
  assert.equal(model.wave, 5)
  assert.equal(model.simulation, true)
  assert.equal(model.deployed, false)
  assert.equal(model.sealedShelf, 'not-opened')
  assert.equal(model.invariants.leaf, 0)
  assert.equal(model.invariants.e0000Chits, 0)
  assert.equal(model.invariants.tieOut, '8 + 0 + 134 = 142')
  assert.equal(model.invariants.placeMapCount, 150)
  assert.equal(model.invariants.placeMapStatus, 'draft-default')
  assert.equal(model.suggestions.length >= 8, true)
  const text = transcript()
  assert.equal(text, model.transcript)
  for (const title of PERSONA_TITLES) assert.equal(text.includes(title), true)
  for (const card of model.suggestions) assert.equal(text.includes(card.id), true)
})

test('the page and the modules call nothing outside this folder', () => {
  const files = readdirSync(here).filter((name) => /\.(mjs|html|css|json)$/.test(name) && name !== 'test.mjs')
  const banned = [
    /https?:\/\//i,
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    /Co-authored-by/i,
    /cdn\./i,
    /google-analytics/i,
    /googletagmanager/i,
  ]
  for (const name of files) {
    const text = readFileSync(join(here, name), 'utf8')
    for (const pattern of banned) {
      assert.equal(pattern.test(text), false, `${name} ${pattern}`)
    }
  }
  const html = readFileSync(join(here, 'index.html'), 'utf8')
  assert.match(html, /script-src 'self'/)
  assert.match(html, /connect-src 'none'/)
  assert.match(html, /src="\.\/main\.mjs"/)
  assert.match(html, /href="\.\/table\.css"/)
  assert.equal(/src="https?:/i.test(html), false)
  const modules = files.filter((name) => name.endsWith('.mjs') && name !== 'test.mjs')
  for (const name of modules) {
    const text = readFileSync(join(here, name), 'utf8')
    assert.equal(/from ['"]\.\.?\//.test(text.replaceAll("from './", '')), false, name)
  }
})

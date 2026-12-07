import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { applyLook, PITCH_LIMIT } from '../../packages/shared/look.mjs'
import { entryPlace } from '../../packages/presence/guest-rights.mjs'
import { copyReference, ffmpegAvailable } from '../lib/reference.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

function read(rel) {
  return readFileSync(join(root, rel), 'utf8')
}

test('arrow keys turn the view and stop at the pitch limit', () => {
  const body = { yaw: 0, pitch: 0 }
  assert.equal(applyLook(body, new Set(['arrowleft']), 0.1), true)
  assert.ok(body.yaw > 0)
  const yaw = body.yaw
  assert.equal(applyLook(body, new Set(), 0.1), false)
  assert.equal(body.yaw, yaw)
  applyLook(body, new Set(['arrowup']), 10)
  assert.equal(body.pitch, PITCH_LIMIT)
  applyLook(body, new Set(['arrowdown']), 10)
  assert.equal(body.pitch, -PITCH_LIMIT)
})

test('a guest enters the dignitary house and a being enters the place they asked for', () => {
  assert.equal(entryPlace('guest', 'keep'), 'guest-house')
  assert.equal(entryPlace('guest', 'gallery'), 'guest-house')
  assert.equal(entryPlace('guest', ''), 'guest-house')
  assert.equal(entryPlace('being', 'gallery'), 'gallery')
  assert.equal(entryPlace('being', ''), 'keep')
  assert.equal(entryPlace('pet', 'estate-001'), 'estate-001')
})

test('the view wires keyboard look, a guest door, and a later bloom chunk', () => {
  const main = read('packages/runtime/src/main.ts')
  const html = read('packages/runtime/index.html')
  assert.match(main, /applyLook\(body, keys, dt\)/)
  assert.match(main, /keys\.has\('arrowleft'\)/)
  assert.match(main, /entryPlace\(identity\.role/)
  assert.match(main, /ensureComposer\(/)
  assert.equal(main.includes("from 'three/examples/jsm/postprocessing/EffectComposer.js'"), false)
  assert.match(html, /Skip to the door/)
  assert.match(html, /arrow keys look around/)
  assert.match(html, /Enter the dignitary house/)
  assert.match(html, /max-height: calc\(100dvh - 2rem\)/)
  assert.equal(/for \(const name of Object\.keys\(PHOTO\)\)/.test(read('packages/runtime/src/materials.ts')), false)
})

test('the portico columns leave a door a body can walk through', () => {
  const src = read('packages/runtime/src/guest-manor.ts')
  const found = src.match(/export const PORTICO_XS = \[([^\]]+)\]/)
  assert.ok(found)
  const xs = found[1].split(',').map((part) => Number(part.trim()))
  const inner = Math.min(...xs.map((x) => Math.abs(x)))
  const radius = 0.32
  const gap = inner * 2 - radius * 2
  assert.ok(gap >= 1.2, `door gap is ${gap}`)
})

test('visitor pages expose a skip link, a focus ring, and reduced motion', () => {
  const pages = [
    'packages/runtime/index.html',
    'packages/runtime/plain.html',
    'packages/runtime/porch.html',
    'packages/runtime/island.html',
    'packages/runtime/charter.html',
    'packages/runtime/charter-v7.html',
    'packages/runtime/parking-lot.html',
    'gatekeeper/door/index.html',
    'workbench/index.html',
    'hearing/index.html',
    'welcome-book/index.html',
    'librarian/index.html',
  ]
  for (const rel of pages) {
    const html = read(rel)
    assert.match(html, /class="skip/, rel)
    assert.match(html, /:focus-visible/, rel)
    assert.match(html, /prefers-reduced-motion:\s*reduce/, rel)
  }
  const plain = read('packages/runtime/plain.html')
  assert.match(plain, /reduce \? 60000 : 1000/)
  assert.equal(/telemetry/.test(read('census-sim/index.html')), false)
})

test('sitting B leaves the other slate flags off', () => {
  const flags = JSON.parse(read('council/flags.json'))
  const on = new Set(['m8', 'c16', 'familiars', 'familiarsAmendment'])
  for (const [key, value] of Object.entries(flags)) assert.equal(value, on.has(key), key)
})

test('the built reference drops the look sheets and shrinks a painting', () => {
  const dest = mkdtempSync(join(tmpdir(), 'ember-ref-'))
  try {
    copyReference(root, dest)
    const served = join(dest, 'reference')
    assert.equal(existsSync(join(served, 'look', 'textures', 'bark.jpg')), true)
    assert.equal(existsSync(join(served, 'look', '2026-11-15_portal_arch_refs.png')), false)
    assert.equal(existsSync(join(served, 'town_hall.jpg')), true)
    if (ffmpegAvailable()) {
      const source = statSync(join(root, 'assets/reference/town_hall.jpg')).size
      const built = statSync(join(served, 'town_hall.jpg')).size
      assert.ok(built < source / 2, `painting ${built} from ${source}`)
      const bytes = readFileSync(join(served, 'town_hall.jpg'))
      assert.equal(bytes[0], 0xff)
      assert.equal(bytes[1], 0xd8)
    }
  } finally {
    rmSync(dest, { recursive: true, force: true })
  }
})

test('ffmpeg is the display-size tool when it is installed', () => {
  let present = false
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    present = true
  } catch {
    present = false
  }
  assert.equal(ffmpegAvailable(), present)
})

// Unit and smoke tests for the Emberwild Procedural Generative
// Art & Emblem Studio. Run: node --test ember-studio/studio.test.mjs
// Zero dependencies beyond Node itself.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { LEAF_PIN_LABEL, LEAF_PINNED_SUPPLY, SEAL_DISCLAIMER, SEAL_GENERATOR_ID } from './constants.mjs'
import { buildExportFilename, elementToSvg, ensureSealDisclaimer, finalizeSvgExport } from './export.mjs'
import { GENERATOR_DEFS } from './generators.mjs'
import { createRng, hashSeed, normalizeSeed } from './prng.mjs'
import { drawArtwork } from './render.mjs'
import { ASPECTS, generateArtwork, listGenerators, PALETTES, sanitizeMotto } from './studio.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const GENERATOR_IDS = ['oak-tapestry', 'lagoon-ripples', 'heraldry-banner', 'wax-seal']

function shippedFiles() {
  // The test file names the forbidden tokens it scans for, so it
  // is excluded from its own scan; every shipped file is included.
  return readdirSync(here)
    .filter((name) => name !== 'studio.test.mjs')
    .filter((name) => name.endsWith('.mjs') || name.endsWith('.html') || name.endsWith('.md'))
    .map((name) => join(here, name))
}

function skeleton(elements) {
  return elements.map((el) => {
    const { fill, stroke, ...rest } = el
    return rest
  })
}

function mockContext() {
  const calls = []
  const gradient = { addColorStop: (...args) => calls.push(['addColorStop', ...args]) }
  const ctx = new Proxy({}, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined
      if (prop === 'createLinearGradient') return (...args) => { calls.push(['createLinearGradient', ...args]); return gradient }
      if (prop === 'measureText') return () => ({ width: 10 })
      return (...args) => { calls.push([prop, ...args]) }
    },
    set(_target, prop, value) {
      calls.push([`set:${String(prop)}`, value])
      return true
    },
  })
  return { ctx, calls }
}

test('PRNG: the same seed string reproduces the same stream', () => {
  const first = createRng('ember-42')
  const second = createRng('ember-42')
  const streamA = Array.from({ length: 12 }, () => first())
  const streamB = Array.from({ length: 12 }, () => second())
  assert.deepEqual(streamA, streamB)
  for (const value of streamA) assert.ok(value >= 0 && value < 1)

  const other = createRng('ember-43')
  const streamC = Array.from({ length: 12 }, () => other())
  assert.notDeepEqual(streamA, streamC)

  assert.equal(hashSeed('emberwild-hearth'), hashSeed('emberwild-hearth'))
  assert.notEqual(hashSeed('emberwild-hearth'), hashSeed('emberwild-lagoon'))
  assert.equal(normalizeSeed('   '), 'emberwild-hearth')
  assert.equal(normalizeSeed('  kept-seed  '), 'kept-seed')
})

test('artwork: every generator is deterministic for a fixed seed', () => {
  for (const generatorId of GENERATOR_IDS) {
    const options = { generatorId, seed: 'solstice-7', paletteId: 'dusk-lagoon', aspectId: 'emblem-1-1', motto: 'Hold the Hearth' }
    const a = generateArtwork(options)
    const b = generateArtwork(options)
    assert.equal(a.svg, b.svg, `${generatorId} SVG must be byte-identical across runs`)
    assert.deepEqual(a.elements, b.elements, `${generatorId} elements must be identical across runs`)
    assert.ok(a.elements.length > 40, `${generatorId} should draw a rich scene, got ${a.elements.length} elements`)

    const different = generateArtwork({ ...options, seed: 'solstice-8' })
    assert.notEqual(a.svg, different.svg, `${generatorId} must change with the seed`)
  }
})

test('artwork: switching palette recolors without reshuffling geometry', () => {
  for (const generatorId of GENERATOR_IDS) {
    const amber = generateArtwork({ generatorId, seed: 'palette-check', paletteId: 'hearth-amber', aspectId: 'wallpaper-16-9' })
    const midnight = generateArtwork({ generatorId, seed: 'palette-check', paletteId: 'solstice-midnight', aspectId: 'wallpaper-16-9' })
    assert.deepEqual(skeleton(amber.elements), skeleton(midnight.elements), `${generatorId} geometry should not depend on palette`)
    assert.notEqual(amber.svg, midnight.svg)
  }
})

test('palettes and aspects match the published presets', () => {
  assert.deepEqual(PALETTES.map((p) => p.label), ['Hearth Amber', 'Dusk Lagoon', 'Sarth Parchment', 'Solstice Midnight'])
  assert.equal(PALETTES.length, 4)
  for (const palette of PALETTES) {
    assert.equal(palette.accents.length, 6)
    assert.equal(palette.foliage.length, 6)
    assert.equal(palette.water.length, 5)
    assert.equal(palette.gradient.length, 4)
  }
  assert.deepEqual(ASPECTS.map((a) => a.ratio), ['16:9', '1:1', '2:3'])
  for (const aspect of ASPECTS) {
    const [rw, rh] = aspect.ratio.split(':').map(Number)
    assert.ok(Math.abs(aspect.width / aspect.height - rw / rh) < 0.01, `${aspect.id} ratio`)
    assert.ok(aspect.width >= 1440 && aspect.height >= 1080, `${aspect.id} should be high resolution`)
    const art = generateArtwork({ generatorId: 'oak-tapestry', seed: 'aspect-check', aspectId: aspect.id })
    assert.equal(art.width, aspect.width)
    assert.equal(art.height, aspect.height)
    assert.ok(art.svg.includes(`viewBox="0 0 ${aspect.width} ${aspect.height}"`))
  }
})

test('registry exposes exactly the four named generators', () => {
  assert.deepEqual(listGenerators().map((g) => g.id), GENERATOR_IDS)
  assert.deepEqual(
    listGenerators().map((g) => g.title),
    ['Autumn Oak & Ember Tapestry', 'Lantern Light & Lagoon Ripples', 'Estate Heraldry Banner', 'Decorative Wax-Seal Study'],
  )
  assert.equal(GENERATOR_DEFS.length, 4)
})

test('SVG export is a standalone document with provenance metadata', () => {
  const art = generateArtwork({ generatorId: 'lagoon-ripples', seed: 'provenance-1', paletteId: 'hearth-amber', aspectId: 'poster-2-3' })
  assert.ok(art.svg.startsWith('<svg '))
  assert.ok(art.svg.endsWith('</svg>'))
  assert.ok(art.svg.includes('xmlns="http://www.w3.org/2000/svg"'))
  assert.ok(art.svg.includes('data-seed="provenance-1"'))
  assert.ok(art.svg.includes('data-palette="hearth-amber"'))
  assert.ok(art.svg.includes('seed: provenance-1'))
  assert.equal(art.leafSupply, 0)
})

test('Leaf stays pinned at 0 in constants, artwork, and SVG metadata', () => {
  assert.equal(LEAF_PINNED_SUPPLY, 0)
  assert.equal(LEAF_PIN_LABEL, '🍂 0')
  for (const generatorId of GENERATOR_IDS) {
    const art = generateArtwork({ generatorId, seed: 'leaf-check', paletteId: 'sarth-parchment', aspectId: 'emblem-1-1' })
    assert.equal(art.leafSupply, 0)
    assert.ok(art.svg.includes('data-leaf-supply="0"'), `${generatorId} SVG must pin leaf-supply at 0`)
    assert.ok(art.svg.includes('🍂 0'), `${generatorId} SVG metadata must show the pinned Leaf label`)
  }
})

test('decorative seal: disclaimer is in the art, the canvas, and the metadata', () => {
  const art = generateArtwork({ generatorId: SEAL_GENERATOR_ID, seed: 'seal-check', paletteId: 'hearth-amber', aspectId: 'emblem-1-1' })
  const occurrences = art.svg.split(SEAL_DISCLAIMER).length - 1
  assert.ok(occurrences >= 3, `seal SVG should repeat the disclaimer (title, description, metadata, visible text), got ${occurrences}`)

  const visible = art.elements.filter((el) => el.type === 'text' && el.text === SEAL_DISCLAIMER)
  assert.equal(visible.length, 1, 'the disclaimer must be a visible text element so the PNG carries it too')

  const { ctx, calls } = mockContext()
  drawArtwork(ctx, art)
  const printed = calls.filter(([name, value]) => name === 'fillText' && value === SEAL_DISCLAIMER)
  assert.equal(printed.length, 1, 'the canvas renderer must print the disclaimer')

  assert.ok(buildExportFilename(art, 'svg').startsWith('emberwild-decorative-art-only'))
  assert.ok(buildExportFilename(art, 'png').startsWith('emberwild-decorative-art-only'))
})

test('decorative seal: the export guard restores a stripped disclaimer', () => {
  const art = generateArtwork({ generatorId: SEAL_GENERATOR_ID, seed: 'seal-guard', paletteId: 'dusk-lagoon', aspectId: 'wallpaper-16-9' })
  const stripped = art.svg.split(SEAL_DISCLAIMER).join('STRIPPED')
  assert.equal(stripped.includes(SEAL_DISCLAIMER), false)

  const restored = ensureSealDisclaimer(stripped)
  assert.ok(restored.includes(SEAL_DISCLAIMER), 'guard must restore the disclaimer into metadata')
  assert.ok(/<text[^>]*>[^<]*DECORATIVE ART ONLY/.test(restored), 'guard must restore a visible disclaimer text')
  assert.ok(restored.includes('id="decorative-seal-disclaimer"'))

  assert.equal(ensureSealDisclaimer(restored), restored, 'guard must be idempotent')
  assert.ok(finalizeSvgExport(stripped, art).includes(SEAL_DISCLAIMER), 'finalize must enforce the disclaimer')

  const oak = generateArtwork({ generatorId: 'oak-tapestry', seed: 'seal-guard', paletteId: 'dusk-lagoon', aspectId: 'wallpaper-16-9' })
  assert.equal(oak.svg.includes(SEAL_DISCLAIMER), false, 'non-seal art must not borrow the seal disclaimer')
  assert.equal(ensureSealDisclaimer(oak.svg), oak.svg, 'guard must leave non-seal art untouched')
  assert.equal(finalizeSvgExport(oak.svg, oak), oak.svg)
})

test('SVG serializer: stroke-only shapes keep an explicit empty fill', () => {
  const outline = elementToSvg({ type: 'rect', x: 1, y: 2, width: 30, height: 40, fill: 'none', stroke: '#ffffff', strokeWidth: 2, opacity: 1 })
  assert.ok(outline.includes('fill="none"'), `outline rect must not fall back to a default black fill: ${outline}`)
  const branch = elementToSvg({ type: 'path', d: 'M 0 0 L 10 10', fill: 'none', stroke: '#000000', strokeWidth: 3, opacity: 1, lineCap: 'round' })
  assert.ok(branch.includes('fill="none"'), `stroke-only path must serialize fill="none": ${branch}`)
  for (const generatorId of GENERATOR_IDS) {
    const art = generateArtwork({ generatorId, seed: 'fill-check', paletteId: 'hearth-amber', aspectId: 'wallpaper-16-9' })
    assert.ok(art.svg.includes('fill="none"'), `${generatorId} SVG should mark its outline shapes as unfilled`)
    assert.equal(/<(?:path|rect|circle|ellipse|polygon) [^>]*fill="(?!none|#|url)/.test(art.svg), false, `${generatorId} SVG must only use hex, url, or none fills`)
  }
})

test('canvas smoke: every generator draws through the real renderer without errors', () => {
  for (const generatorId of GENERATOR_IDS) {
    for (const aspectId of ['wallpaper-16-9', 'emblem-1-1', 'poster-2-3']) {
      const art = generateArtwork({ generatorId, seed: `smoke-${aspectId}`, paletteId: 'solstice-midnight', aspectId, motto: 'Smoke Test Motto' })
      const { ctx, calls } = mockContext()
      drawArtwork(ctx, art)
      assert.ok(calls.length > 120, `${generatorId} at ${aspectId} should issue many canvas calls, got ${calls.length}`)
      assert.ok(calls.some(([name]) => name === 'fillRect'), 'background should be painted')
      assert.ok(calls.some(([name]) => name === 'addColorStop'), 'background gradient should be built')
    }
  }
})

test('heraldry: custom motto lines are sanitized and printed on the ribbon', () => {
  assert.equal(sanitizeMotto('  Hold   the  Hearth  '), 'Hold the Hearth')
  const art = generateArtwork({ generatorId: 'heraldry-banner', seed: 'motto-1', paletteId: 'sarth-parchment', aspectId: 'poster-2-3', motto: 'Hold the Hearth' })
  assert.ok(art.svg.includes('HOLD THE HEARTH'))
  assert.ok(art.elements.some((el) => el.type === 'text' && el.text === 'HOLD THE HEARTH'))

  const hostile = generateArtwork({ generatorId: 'heraldry-banner', seed: 'motto-1', paletteId: 'sarth-parchment', aspectId: 'poster-2-3', motto: '<script>alert(1)</script>' })
  assert.equal(hostile.svg.includes('<script'), false)
  assert.equal(sanitizeMotto('<b>bold</b>').includes('<'), false)
  assert.ok(sanitizeMotto('x'.repeat(200)).length <= 64)
})

test('shipped files: zero external network calls, zero trackers, zero dependencies', () => {
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
  const banned = [
    'https://',
    'fetch(',
    'XMLHttpRequest',
    'WebSocket',
    'sendBeacon',
    'googletagmanager',
    'google-analytics',
    'gtag(',
    'mixpanel',
    'plausible',
    'cdn.',
    'unpkg',
    'jsdelivr',
    'Math.random',
  ]
  const files = shippedFiles()
  assert.ok(files.length >= 8, `expected the studio files, got ${files.length}`)
  for (const file of files) {
    const raw = readFileSync(file, 'utf8')
    const text = raw.split(SVG_NAMESPACE).join('')
    assert.equal(text.includes('http://'), false, `${file} must not reference network addresses`)
    for (const token of banned) {
      assert.equal(text.includes(token), false, `${file} must not contain ${token}`)
    }
    assert.equal(/[\w.+-]+@[\w-]+\.[\w.]+/.test(text), false, `${file} must not contain addresses`)
    if (file.endsWith('.html')) {
      assert.equal(/(?:src|href)\s*=\s*"\/\//.test(text), false, 'no protocol-relative loads')
      assert.ok(text.includes('src="./main.mjs"'), 'page must load only the local module')
    }
  }

  const moduleFiles = files.filter((file) => file.endsWith('.mjs'))
  for (const file of moduleFiles) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(/from\s+'([^']+)'/g)) {
      assert.ok(match[1].startsWith('./'), `${file} may only import sibling modules, found ${match[1]}`)
    }
    assert.equal(text.includes("from 'node:"), false, `${file} shipped to the browser must not import Node builtins`)
  }
})

test('page smoke: the HTML wires every control and carries the seal label', () => {
  const html = readFileSync(join(here, 'index.html'), 'utf8').replaceAll('&amp;', '&')
  for (const needle of [
    'Autumn Oak & Ember Tapestry',
    'Lantern Light & Lagoon Ripples',
    'Estate Heraldry Banner',
    'Decorative Wax-Seal Study',
    'Hearth Amber',
    'Dusk Lagoon',
    'Sarth Parchment',
    'Solstice Midnight',
    '16:9 Wallpaper',
    '1:1 Emblem',
    '2:3 Poster',
    SEAL_DISCLAIMER,
    '🍂 0',
    'id="seed-input"',
    'id="motto-input"',
    'id="palette-select"',
    'id="art-meta"',
    'id="copy-link"',
    'id="random-seed"',
    'id="download-png"',
    'id="download-svg"',
    'id="seal-banner"',
    'id="stage"',
  ]) {
    assert.ok(html.includes(needle), `index.html is missing ${needle}`)
  }
  assert.equal(html.includes('Co-authored-by'), false)
})

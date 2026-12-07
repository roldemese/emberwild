import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  emberwildClock,
  ewtStamp,
  MINUS,
  YEAR_ONE_START,
} from './clock.mjs'

const directory = fileURLToPath(new URL('.', import.meta.url))
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')
const browserFileNames = [
  'index.html',
  'styles.css',
  'clock.mjs',
  'shaders.mjs',
  'environment.mjs',
  'ships.mjs',
  'camera.mjs',
  'main.mjs',
]
const browserSources = Object.fromEntries(browserFileNames.map((name) => [name, read(name)]))
const combinedBrowserSource = Object.values(browserSources).join('\n')

test('Bill 1 §6 flips from D−1 directly to Y1 S1 D1 at the solstice instant', () => {
  assert.equal(YEAR_ONE_START, '2026-12-21T20:50:00.000Z')
  assert.deepEqual(
    emberwildClock('2026-12-21T20:49:59.999Z'),
    {
      era: 'countdown',
      year: null,
      season: null,
      seasonName: null,
      day: -1,
      nextBoundary: YEAR_ONE_START,
    },
  )
  const yearOne = emberwildClock(YEAR_ONE_START)
  assert.equal(yearOne.era, 'year')
  assert.equal(yearOne.year, 1)
  assert.equal(yearOne.season, 1)
  assert.equal(yearOne.day, 1)
  assert.equal(ewtStamp(YEAR_ONE_START), 'Y1 S1 D1 · 12:50 PM EWT')
})

test('the Pacific-date countdown has no D0, including the fall-back hour', () => {
  const start = Date.parse('2026-11-01T07:00:00.000Z')
  const end = Date.parse('2026-12-22T09:00:00.000Z')
  const step = 15 * 60 * 1_000
  const transition = Date.parse(YEAR_ONE_START)

  for (let milliseconds = start; milliseconds <= end; milliseconds += step) {
    const clock = emberwildClock(milliseconds)
    assert.notEqual(clock.day, 0, new Date(milliseconds).toISOString())
    assert.equal(Number.isInteger(clock.day), true)
    assert.equal(clock.era, milliseconds < transition ? 'countdown' : 'year')
  }

  assert.equal(emberwildClock('2026-11-01T07:30:00.000Z').day, -50)
  assert.equal(emberwildClock('2026-11-01T08:30:00.000Z').day, -50)
  assert.equal(emberwildClock('2026-11-01T09:30:00.000Z').day, -50)
  assert.equal(emberwildClock('2026-11-02T08:00:00.000Z').day, -49)
  assert.equal(ewtStamp('2026-11-23T17:43:00.000Z'), `D${MINUS}28 · 9:43 AM EWT`)
})

test('D−1 begins at midnight on Dec 20 and lasts through the pre-solstice Dec 21 span', () => {
  assert.equal(emberwildClock('2026-12-20T07:59:59.999Z').day, -2)
  assert.equal(emberwildClock('2026-12-20T08:00:00.000Z').day, -1)
  assert.equal(emberwildClock('2026-12-21T08:00:00.000Z').day, -1)
  assert.equal(emberwildClock('2026-12-21T20:49:59.999Z').day, -1)
  assert.equal(emberwildClock('2026-12-22T08:30:00.000Z').day, 2)
})

test('the browser graph is entirely local and declares a network-denying policy', () => {
  const html = browserSources['index.html']
  assert.match(html, /connect-src 'none'/)
  assert.doesNotMatch(html, /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i)
  assert.doesNotMatch(html, /rel\s*=\s*["'](?:preconnect|dns-prefetch)/i)

  for (const [name, source] of Object.entries(browserSources)) {
    assert.doesNotMatch(source, /https?:\/\/|wss?:\/\//i, `${name} contains an external URL`)
  }

  const imports = [...combinedBrowserSource.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)]
    .map((match) => match[1])
  for (const specifier of imports) {
    assert.equal(
      specifier.startsWith('./')
        || specifier === 'three'
        || specifier.startsWith('three/addons/'),
      true,
      `Non-local module specifier: ${specifier}`,
    )
  }

  assert.match(html, /"three": "\.\/node_modules\/three\/build\/three\.module\.js"/)
  assert.match(html, /"three\/addons\/": "\.\/node_modules\/three\/examples\/jsm\/"/)
  assert.equal(
    existsSync(new URL('./node_modules/three/build/three.module.js', import.meta.url)),
    true,
    'Run npm install in harbor-showcase before verification.',
  )
})

test('the showcase contains no trackers, outbound browser calls, or identity collection', () => {
  const forbidden = [
    /\bfetch\s*\(/i,
    /\bXMLHttpRequest\b/i,
    /\bWebSocket\b/i,
    /\bEventSource\b/i,
    /\bnavigator\.sendBeacon\b/i,
    /\bdocument\.cookie\b/i,
    /\b(?:local|session)Storage\b/i,
    /\bgoogle-analytics\b/i,
    /\bgtag\s*\(/i,
    /\b(?:mixpanel|posthog|hotjar|amplitude|fullstory)\b/i,
    /\bmailto:/i,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    /\bCo-authored-by:/i,
  ]
  for (const pattern of forbidden) {
    assert.doesNotMatch(combinedBrowserSource, pattern, `Forbidden browser capability: ${pattern}`)
  }
  assert.doesNotMatch(combinedBrowserSource, /\b(?:pet|pets|dog|cat)\b/i)
  assert.doesNotMatch(combinedBrowserSource, /\bsealed\s+shelf\b/i)
})

test('world pins remain display-only at their required values', () => {
  const html = browserSources['index.html']
  assert.match(html, /<span>🍂 0<\/span>/)
  assert.match(html, /<span>E-0000 · 0🎫<\/span>/)
  assert.match(html, /<span>ROLL · 142<\/span>/)
  assert.doesNotMatch(combinedBrowserSource, /\b(?:mint|issue|transfer)(?:Leaf|Ticket|Estate)\s*\(/)
})

test('the procedural scene exposes every requested landmark and visual system', () => {
  assert.match(browserSources['environment.mjs'], /Keep silhouette on the ridge/)
  assert.match(browserSources['environment.mjs'], /Beacon Lantern/)
  assert.match(browserSources['environment.mjs'], /Weathered dock and pilings/)
  assert.match(browserSources['environment.mjs'], /Autumn oak canopy/)
  assert.match(browserSources['environment.mjs'], /Silent heron/)
  assert.match(browserSources['environment.mjs'], /drifting embers/)
  assert.match(browserSources['ships.mjs'], /The Evening Star/)
  assert.match(browserSources['ships.mjs'], /The Rosen/)
  assert.match(browserSources['ships.mjs'], /The Gabriel/)
  assert.match(browserSources['shaders.mjs'], /rayleigh/i)
  assert.match(browserSources['shaders.mjs'], /miePhase/)
  assert.match(browserSources['shaders.mjs'], /lanternPath/)
  assert.match(browserSources['shaders.mjs'], /shoreline/)
  assert.match(browserSources['camera.mjs'], /Skipper's Helm/)
  assert.match(browserSources['camera.mjs'], /Lantern Tower/)
  assert.match(browserSources['camera.mjs'], /Lagoon Heron/)
  assert.match(browserSources['camera.mjs'], /Wide Harbor/)
  assert.match(browserSources['main.mjs'], /\.toBlob\(/)
})

function launchServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['serve.mjs'], {
      cwd: directory,
      env: { ...process.env, PORT: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let diagnostics = ''
    const timeout = setTimeout(() => {
      child.kill()
      reject(new Error(`Local server did not start.\n${diagnostics}`))
    }, 8_000)
    child.stderr.on('data', (chunk) => {
      diagnostics += chunk
    })
    child.stdout.on('data', (chunk) => {
      diagnostics += chunk
      const match = diagnostics.match(/127\.0\.0\.1:(\d+)/)
      if (!match) return
      clearTimeout(timeout)
      resolve({ child, port: Number(match[1]) })
    })
    child.once('exit', (code) => {
      clearTimeout(timeout)
      if (!diagnostics.includes('127.0.0.1:')) {
        reject(new Error(`Local server exited with ${code}.\n${diagnostics}`))
      }
    })
  })
}

test('the standalone server delivers the page, modules, and local Three.js dependency', async (context) => {
  const { child, port } = await launchServer()
  context.after(() => child.kill())
  const base = `http://127.0.0.1:${port}`

  for (const path of ['/', '/main.mjs', '/node_modules/three/build/three.module.js']) {
    const response = await fetch(`${base}${path}`)
    assert.equal(response.status, 200, path)
    assert.match(response.headers.get('content-type') || '', /(?:html|javascript)/, path)
    const body = await response.text()
    assert.equal(body.length > 100, true, path)
  }
})

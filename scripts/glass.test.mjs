import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { assessGlass, GLASS_SENTENCE, sealGlass } from './solstice/glass.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function tree() {
  return mkdtempSync(join(tmpdir(), 'glass-'))
}

test('a clear tree writes the Glass Pockets badge', () => {
  const dir = tree()
  try {
    writeFileSync(join(dir, 'index.html'), '<p>The porch</p>\n<script type="module">fetch(\'/clock.mjs\')</script>\n')
    writeFileSync(join(dir, 'note.txt'), 'https://aa.usno.navy.mil/data/Earth_Seasons\n')
    const report = sealGlass(dir)
    assert.equal(report.pass, true)
    assert.equal(report.trackers, 0)
    assert.equal(report.beacons, 0)
    assert.equal(report.thirdPartyFetches, 0)
    assert.equal(report.cookies, 0)
    const badge = JSON.parse(readFileSync(join(dir, 'glass-pockets.json'), 'utf8'))
    assert.equal(badge.pass, true)
    assert.equal(badge.sentence, GLASS_SENTENCE)
    const lantern = readFileSync(join(root, 'verifier/lantern-glass.html'), 'utf8')
    assert.equal(lantern.includes(GLASS_SENTENCE), true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('analytics, a beacon, a third-party fetch, or a cookie leaves no badge', () => {
  const cases = [
    ['track.html', '<script>gtag(\'config\', \'G-0\')</script>\n'],
    ['beacon.html', '<script>navigator.sendBeacon(\'https://example.invalid/p\')</script>\n'],
    ['fetch.html', '<script>fetch(\'https://example.invalid/pixel\')</script>\n'],
    ['src.html', '<script src="https://example.invalid/a.js"></script>\n'],
    ['cookie.html', '<script>document.cookie</script>\n'],
  ]
  for (const [name, body] of cases) {
    const dir = tree()
    try {
      writeFileSync(join(dir, 'glass-pockets.json'), '{}\n')
      writeFileSync(join(dir, name), body)
      const report = sealGlass(dir)
      assert.equal(report.pass, false, name)
      assert.equal(existsSync(join(dir, 'glass-pockets.json')), false, name)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

test('a local fetch is not a third party', () => {
  const dir = tree()
  try {
    mkdirSync(join(dir, 'nested'), { recursive: true })
    writeFileSync(join(dir, 'nested/page.html'), [
      "fetch('/content/seats.json')",
      "fetch('http://127.0.0.1:4317/porch.html')",
      'win.navigator.sendBeacon = () => false',
    ].join('\n'))
    const report = assessGlass(dir)
    assert.equal(report.pass, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  bareUrls,
  checkExternal,
  checkRecords,
  githubSlug,
  headingIds,
  isRecord,
  lineSpan,
  parseArgs,
} from './link-check.mjs'

const script = join(dirname(fileURLToPath(import.meta.url)), 'link-check.mjs')

function tree() {
  return mkdtempSync(join(tmpdir(), 'links-'))
}

function writeDocs(dir) {
  mkdirSync(join(dir, 'docs'), { recursive: true })
  writeFileSync(join(dir, 'docs/gate.md'), [
    '# The gate',
    '',
    'See [the note](./note.md).',
    'See [the gate](#the-gate).',
    'See [missing](#not-a-heading).',
    'See [gone](./missing.md).',
    '',
    'A fenced address stays out:',
    '',
    '```',
    'https://example.invalid/fenced',
    '```',
    '',
    'https://example.invalid/bare.',
  ].join('\n'))
  writeFileSync(join(dir, 'docs/note.md'), '# Twice\n\n# Twice\n\nSee [the second](./note.md#twice-1).\n')
  writeFileSync(join(dir, 'docs/page.html'), '<h2 id="porch">Porch</h2>\n<a href="./gate.md#the-gate">gate</a>\n')
  writeFileSync(join(dir, 'README.md'), 'See [docs](docs/gate.md).\n')
  writeFileSync(join(dir, 'pkg.mjs'), 'export const leaf = 0\n')
}

test('record files are the docs, the readme, and not a script', () => {
  assert.equal(isRecord('docs/gate.md'), true)
  assert.equal(isRecord('README.md'), true)
  assert.equal(isRecord('estates/README.md'), true)
  assert.equal(isRecord('pkg.mjs'), false)
  assert.equal(isRecord('leaf/mint/lib/README.md'), false)
  assert.equal(githubSlug('The Gate!'), 'the-gate')
})

test('a missing file and a missing anchor are broken, and a fenced address is not', () => {
  const dir = tree()
  try {
    writeDocs(dir)
    const report = checkRecords(dir)
    assert.equal(report.files, 4)
    assert.deepEqual(report.broken, ['docs/gate.md: ./missing.md'])
    assert.deepEqual(report.anchors, ['docs/gate.md: #not-a-heading'])
    assert.equal(report.anchorOk >= 3, true)
    assert.equal(report.external.length, 1)
    assert.equal(report.external[0].url, 'https://example.invalid/bare')
    assert.deepEqual(bareUrls('See https://example.invalid/a.\n'), ['https://example.invalid/a'])
    const ids = headingIds('# Twice\n\n# Twice\n', '.md')
    assert.equal(ids.has('twice'), true)
    assert.equal(ids.has('twice-1'), true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a line anchor is checked against the file length', () => {
  const dir = tree()
  try {
    mkdirSync(join(dir, 'docs'), { recursive: true })
    writeFileSync(join(dir, 'docs/note.md'), 'one\ntwo\nthree\n')
    writeFileSync(join(dir, 'docs/gate.md'), [
      'See [line](./note.md#L2).',
      'See [range](./note.md#L2-L3).',
      'See [past](./note.md#L9).',
      'See [back](./note.md#L3-L2).',
      'See [here](#L1).',
    ].join('\n'))
    const report = checkRecords(dir)
    assert.equal(report.broken.length, 0)
    assert.equal(report.anchorOk, 3)
    assert.deepEqual(report.anchors, ['docs/gate.md: ./note.md#L9', 'docs/gate.md: ./note.md#L3-L2'])
    assert.deepEqual(lineSpan('L2-L3'), { start: 2, end: 3 })
    assert.equal(lineSpan('the-gate'), null)
    assert.equal(lineSpan('L0'), null)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('external results keep a broken address apart from one that cannot be reached', async () => {
  const fetchImpl = async (url) => {
    if (url.endsWith('/missing')) return { status: 404, body: { cancel() {} } }
    if (url.endsWith('/quiet')) throw new Error('network')
    return { status: 200, body: { cancel() {} } }
  }
  const results = await checkExternal([
    { file: 'docs/gate.md', url: 'https://example.invalid/ok' },
    { file: 'docs/note.md', url: 'https://example.invalid/ok' },
    { file: 'docs/gate.md', url: 'https://example.invalid/missing' },
    { file: 'docs/gate.md', url: 'https://example.invalid/quiet' },
  ], { fetch: fetchImpl, limit: 2 })
  const byUrl = Object.fromEntries(results.map((item) => [item.url, item.state]))
  assert.equal(byUrl['https://example.invalid/ok'], 'ok')
  assert.equal(byUrl['https://example.invalid/missing'], 'broken')
  assert.equal(byUrl['https://example.invalid/quiet'], 'inconclusive')
  assert.deepEqual(results.find((item) => item.url.endsWith('/ok')).files.sort(), ['docs/gate.md', 'docs/note.md'])
})

test('the command reports the fixture and rejects an unknown argument', () => {
  const dir = tree()
  try {
    writeDocs(dir)
    const pass = spawnSync(process.execPath, [script, '--root', dir, '--json'], { encoding: 'utf8' })
    assert.equal(pass.status, 1)
    const body = JSON.parse(pass.stdout)
    assert.equal(body.broken.length, 1)
    assert.equal(body.externalResults, null)
    const usage = spawnSync(process.execPath, [script, '--nope'], { encoding: 'utf8' })
    assert.equal(usage.status, 2)
    assert.equal(parseArgs(['--external', '--root=docs']).external, true)
    assert.throws(() => parseArgs(['--root']), /missing value/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

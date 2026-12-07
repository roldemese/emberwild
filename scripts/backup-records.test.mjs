import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import {
  archiveName,
  backup,
  buildZip,
  crc32,
  isRecord,
  MANIFEST_NAME,
  pacificDate,
  parseArgs,
  readZip,
  RECORD_FILES,
  selectRecords,
  verify,
} from './backup-records.mjs'

function fakeTree() {
  const root = mkdtempSync(join(tmpdir(), 'ember-backup-'))
  const put = (rel, text) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true })
    writeFileSync(join(root, rel), text)
  }
  for (const rel of RECORD_FILES) put(rel, `record ${rel}\n`)
  put('docs/world/HISTORY.md', '# Chronicle\n')
  put('estates/books/E-0001/open.md', '# Open book\n')
  put('docs/screenshots/map.png', 'not a record')
  put('docs/screenshots/notes.md', 'skipped with the screenshots')
  put('gatekeeper/register/guests.json', '{"guests":[]}')
  put('estates/holdings.mjs', 'export const code = true')
  put('docs/node_modules/x/readme.md', 'dependency')
  put('tools/serve.mjs', 'code')
  return root
}

test('crc32 matches the standard check value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926)
  assert.equal(crc32(Buffer.alloc(0)), 0)
})

test('a zip reads back what was written, including UTF-8 names and stored entries', () => {
  const entries = [
    { name: 'a.md', data: Buffer.from('hello '.repeat(200)), mtime: new Date('2026-11-15T12:00:00') },
    { name: 'dir/é.txt', data: Buffer.from('tiny'), mtime: new Date('2026-11-15T12:00:00') },
    { name: 'empty.json', data: Buffer.alloc(0) },
  ]
  const back = readZip(buildZip(entries))
  assert.deepEqual(back.map((entry) => entry.name), ['a.md', 'dir/é.txt', 'empty.json'])
  assert.equal(back[0].data.toString(), 'hello '.repeat(200))
  assert.equal(back[1].data.toString(), 'tiny')
  assert.equal(back[2].data.length, 0)
})

test('a damaged zip is refused', () => {
  const zip = buildZip([{ name: 'a.md', data: Buffer.from('x'.repeat(50)) }])
  const bent = Buffer.from(zip)
  bent[40] ^= 0xff
  assert.throws(() => readZip(bent))
  assert.throws(() => readZip(Buffer.from('not a zip at all, but long enough to scan for an end record')), /not a zip/)
})

test('only records are selected: no guest register, screenshots, code, or dependencies', () => {
  const root = fakeTree()
  try {
    const { backup: run } = { backup }
    const result = run({ root, outDir: 'out', date: '2026-12-04', now: new Date('2026-12-04T10:00:00Z'), dryRun: true })
    assert.ok(result.files.includes('docs/world/HISTORY.md'))
    assert.ok(result.files.includes('estates/books/E-0001/open.md'))
    for (const rel of RECORD_FILES) assert.ok(result.files.includes(rel), rel)
    for (const left of ['gatekeeper/register/guests.json', 'docs/screenshots/map.png', 'docs/screenshots/notes.md', 'estates/holdings.mjs', 'docs/node_modules/x/readme.md', 'tools/serve.mjs']) {
      assert.equal(result.files.includes(left), false, left)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('isRecord and selectRecords report a missing fixed record', () => {
  assert.equal(isRecord('docs/world/CUSTOMS.md'), true)
  assert.equal(isRecord('docs/screenshots/a.md'), false)
  assert.equal(isRecord('estates/issuance/x.mjs'), false)
  assert.equal(isRecord('gatekeeper/register/guests.json'), false)
  const { files, missing } = selectRecords(['README.md', 'docs/a.md'])
  assert.deepEqual(files, ['README.md', 'docs/a.md'])
  assert.ok(missing.includes('SEAMS.md'))
})

test('one command writes a dated zip, a sha256 file, and a manifest that verifies', () => {
  const root = fakeTree()
  try {
    const result = backup({ root, outDir: 'out', date: '2026-12-04', now: new Date('2026-12-04T10:00:00Z') })
    assert.match(result.zipPath, /emberwild-records-2026-12-04\.zip$/)
    const entries = readZip(readFileSync(result.zipPath))
    assert.equal(entries[0].name, MANIFEST_NAME)
    const manifest = JSON.parse(entries[0].data.toString())
    assert.equal(manifest.count, entries.length - 1)
    assert.equal(manifest.date, '2026-12-04')
    assert.deepEqual(verify(result.zipPath), { ok: true, problems: [], count: manifest.count })
    const second = backup({ root, outDir: 'out', date: '2026-12-04' })
    assert.match(second.zipPath, /2026-12-04-2\.zip$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verify finds a changed file, a missing file, and a bad checksum file', () => {
  const root = fakeTree()
  try {
    const { zipPath } = backup({ root, outDir: 'out', date: '2026-12-04' })
    const entries = readZip(readFileSync(zipPath))
    const altered = entries.map((entry) => (entry.name === 'README.md' ? { ...entry, data: Buffer.from('rewritten') } : entry))
    const changedPath = join(root, 'changed.zip')
    writeFileSync(changedPath, buildZip(altered))
    const changed = verify(changedPath)
    assert.equal(changed.ok, false)
    assert.ok(changed.problems.includes('changed: README.md'))
    const shortPath = join(root, 'short.zip')
    writeFileSync(shortPath, buildZip(entries.filter((entry) => entry.name !== 'SEAMS.md')))
    assert.ok(verify(shortPath).problems.includes('missing: SEAMS.md'))
    writeFileSync(`${zipPath}.sha256`, `${'0'.repeat(64)}  x.zip\n`)
    assert.ok(verify(zipPath).problems.includes('the zip does not match its .sha256 file'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the archive name carries the date, and a bad date is refused', () => {
  assert.equal(archiveName('2026-12-04'), 'emberwild-records-2026-12-04.zip')
  assert.equal(archiveName('2026-12-04', (name) => name.endsWith('04.zip')), 'emberwild-records-2026-12-04-2.zip')
  assert.throws(() => archiveName('12/04/2026'), /YYYY-MM-DD/)
})

test('the default date is the Pacific date', () => {
  assert.equal(pacificDate(new Date('2026-12-04T02:00:00Z')), '2026-12-03')
  assert.equal(pacificDate(new Date('2026-12-04T09:00:00Z')), '2026-12-04')
})

test('arguments', () => {
  assert.deepEqual(parseArgs(['--dry-run', '--date', '2026-12-04', '--out', 'x']), { date: '2026-12-04', outDir: 'x', dryRun: true, verify: null })
  assert.equal(parseArgs(['--verify', 'a.zip']).verify, 'a.zip')
  assert.throws(() => parseArgs(['--date']), /needs a value/)
  assert.throws(() => parseArgs(['--zip']), /unknown option/)
})

test('on this repository the fixed records exist and no guest register is selected', () => {
  const result = backup({ outDir: 'backups/archives', date: '2026-12-04', dryRun: true })
  assert.ok(result.count > 100)
  assert.equal(result.files.some((rel) => rel.startsWith('gatekeeper/register/')), false)
})

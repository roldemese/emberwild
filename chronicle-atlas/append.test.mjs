import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { createClock } from './clock.mjs'
import { buildChronicle, compareBundles } from './compile.mjs'
import { renderFolioMarkdown } from './folio.mjs'
import { lineageOf } from './lineage.mjs'
import { indexBundle, stateAt } from './state.mjs'
import { fixtureShelf, HERE, tempDir } from './test-helpers.mjs'
import { separateBookWords } from './views.mjs'

const BUILD = join(HERE, 'build-folio.mjs')

function edit(root, rel, change) {
  const path = join(root, ...rel.split('/'))
  writeFileSync(path, change(readFileSync(path, 'utf8')))
}

test('a new stone is a new line, and every earlier line stands as it was', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    const before = (await buildChronicle(root)).bundle
    appendFileSync(join(root, 'docs/world/HISTORY.md'), '| 2026-12-01 | PROCLAIMED | The gate lamp was trimmed for the long night. |\n')
    const after = (await buildChronicle(root)).bundle
    assert.deepEqual(compareBundles(before, after), { added: ['stone-2026-12-01-1'], recarved: [], moved: [], removed: [] })
    assert.equal(after.lines.length, before.lines.length + 1)
    const fresh = after.lines[after.lines.length - 1]
    assert.equal(fresh.id, 'stone-2026-12-01-1')
    assert.equal(fresh.at, '2026-12-01T00:00:00-08:00')
    assert.equal(fresh.text, 'The gate lamp was trimmed for the long night.')
    for (const line of before.lines) {
      const now = after.lines.find((item) => item.id === line.id)
      assert.deepEqual({ ...now, seq: 0 }, { ...line, seq: 0 }, line.id)
    }
    assert.equal(after.record.ends, fresh.at)
    assert.equal(createClock(after.clock).dayMark(after.record.ends), 'D\u221220')
    const index = indexBundle(after)
    assert.equal(stateAt(index, Date.parse(before.record.ends)).linesSoFar, before.lines.length)
    assert.equal(stateAt(index, Date.parse(fresh.at)).linesSoFar, after.lines.length)
    assert.deepEqual(stateAt(index, Date.parse(fresh.at)).counts, stateAt(indexBundle(before), Date.parse(before.record.ends)).counts)
  } finally {
    cleanup()
  }
})

test('a second correction is a new dated line that points back, and the first one still stands', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    const before = (await buildChronicle(root)).bundle
    edit(root, 'docs/world/CUSTOMS.md', (text) => text.replace(
      '\n## 0. Founding history',
      '\n**Correction (2026-11-26 ~9:15 AM PT):** A comma was restored in the header. No custom or manner changed.\n\n## 0. Founding history',
    ))
    const after = (await buildChronicle(root)).bundle
    const moves = compareBundles(before, after)
    assert.deepEqual(moves.added, ['customs-correction-2'])
    assert.deepEqual(moves.recarved, [])
    assert.deepEqual(moves.removed, [])
    const second = after.lines.find((line) => line.id === 'customs-correction-2')
    assert.equal(second.kind, 'correction')
    assert.equal(second.at, '2026-11-26T09:15:00-08:00')
    assert.deepEqual(second.pointsTo, ['customs-seal'])
    assert.equal(second.text, 'Correction (2026-11-26 ~9:15 AM PT): A comma was restored in the header. […]')
    const first = after.lines.find((line) => line.id === 'customs-correction')
    assert.equal(first.source.sha256, before.lines.find((line) => line.id === 'customs-correction').source.sha256)
    assert.equal(first.text, before.lines.find((line) => line.id === 'customs-correction').text)
    const lineage = lineageOf(indexBundle(after), 'C-1')
    assert.deepEqual(lineage.corrections.map((line) => line.id), ['customs-correction', 'customs-correction-2'])
    assert.deepEqual(lineage.pointers.filter((pointer) => pointer.to === 'customs-seal').map((pointer) => pointer.from), ['customs-correction', 'customs-correction-2'])
  } finally {
    cleanup()
  }
})

test('a stone recarved in place shows as a changed digest, and --check names it', async () => {
  const { root, cleanup } = fixtureShelf()
  const out = tempDir()
  try {
    assert.equal(spawnSync(process.execPath, [BUILD, '--root', root, '--out', out.dir], { encoding: 'utf8' }).status, 0)
    const before = (await buildChronicle(root)).bundle
    edit(root, 'docs/world/HISTORY.md', (text) => text.replace('The public gallery hangs seventeen paintings.', 'The public gallery hangs eighteen paintings.'))
    const after = (await buildChronicle(root)).bundle
    assert.deepEqual(compareBundles(before, after), { added: [], recarved: ['stone-2026-11-09-3'], moved: [], removed: [] })
    const check = spawnSync(process.execPath, [BUILD, '--check', '--root', root, '--out', out.dir], { encoding: 'utf8' })
    assert.equal(check.status, 1)
    assert.match(check.stdout, /stale: data\/chronicle\.json/)
    assert.match(check.stdout, /lines whose cited text changed in place: stone-2026-11-09-3/)
    assert.equal(/lines added/.test(check.stdout), false)
  } finally {
    cleanup()
    out.cleanup()
  }
})

test('a line taken off the shelf shows as removed', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    const before = (await buildChronicle(root)).bundle
    edit(root, 'docs/world/HISTORY.md', (text) => text.split('\n').filter((line) => !line.includes('The Orchard Room')).join('\n'))
    const after = (await buildChronicle(root)).bundle
    const moves = compareBundles(before, after)
    assert.deepEqual(moves.removed, ['stone-2026-11-06-1'])
    assert.deepEqual(moves.added, [])
    assert.deepEqual(moves.recarved, [])
  } finally {
    cleanup()
  }
})

test('a customs list that has outgrown the carved stone stops the build', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    edit(root, 'docs/world/CUSTOMS.md', (text) => text.replace('\n\n## Manners', '\n13. **The gate lamp.** The gate lamp is trimmed at dusk.\n\n## Manners'))
    await assert.rejects(buildChronicle(root), /the stone carries 12 lines and the customs record lists 13 customs/)
  } finally {
    cleanup()
  }
})

test('an act with two seals stops the build', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    edit(root, 'docs/world/CUSTOMS.md', (text) => text.replace(
      '\n## Pending fold, not part of the numbered lists',
      '\n5. **The sitting manner.** A meeting passes at most five.\n\n## Pending fold, not part of the numbered lists',
    ))
    await assert.rejects(buildChronicle(root), /M-5 carries 2 seals on this shelf \(customs-seal, v9-item-7\)/)
  } finally {
    cleanup()
  }
})

test('a named record that lands on the shelf is said to be there and unread, and nothing is taken from it', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    const before = (await buildChronicle(root)).bundle
    writeFileSync(join(root, 'docs/world/CHIT_LEDGER.md'), '# Chit ledger\n\nA line this build has no reader for.\n')
    const after = (await buildChronicle(root)).bundle
    const named = after.sources.named.find((item) => item.name === 'CHIT_LEDGER.md')
    assert.equal(named.status, 'present-unread')
    assert.equal(named.path, 'docs/world/CHIT_LEDGER.md')
    const gap = after.gaps.find((item) => item.name === 'CHIT_LEDGER.md')
    assert.equal(gap.note, 'On this shelf at docs/world/CHIT_LEDGER.md. This build has no reader for it yet, so nothing is taken from it.')
    assert.equal(after.ledger.chit.separateBook.status, 'present-unread')
    assert.equal(after.sources.files.some((file) => file.path === 'docs/world/CHIT_LEDGER.md'), false)
    assert.deepEqual(after.lines, before.lines)
    assert.equal(JSON.stringify(after).includes('A line this build has no reader for.'), false)
    const end = stateAt(indexBundle(after), Date.parse(after.record.ends))
    assert.equal(end.chit.entries, 0)
    assert.match(separateBookWords(end.chit.separateBook), /is on the shelf, and this build has no reader for it yet, so no standing chit count is attested here\.$/)
    assert.match(renderFolioMarkdown(after), /`CHIT_LEDGER\.md` · on the shelf, not read\. On this shelf at docs\/world\/CHIT_LEDGER\.md\./)
    assert.equal(separateBookWords({ named: 'CHIT_LEDGER.md', status: 'read' }), null)
  } finally {
    cleanup()
  }
})

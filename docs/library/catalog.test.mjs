import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => readFileSync(join(root, rel), 'utf8')
const catalog = read('docs/library/CATALOG.md')

test('every spine on the shelf is in the catalog, with its record', () => {
  const library = JSON.parse(read('content/library.json'))
  assert.equal(library.spines.length, 12)
  for (const spine of library.spines) {
    assert.ok(catalog.includes(spine.id), `spine id ${spine.id} is listed`)
    assert.ok(catalog.includes(spine.file), `record ${spine.file} is linked`)
    assert.ok(existsSync(join(root, spine.file)), `record ${spine.file} exists`)
  }
})

test('every relative link in the catalog resolves', () => {
  for (const match of catalog.matchAll(/\]\((?!https?:)([^)#]+)(?:#[^)]*)?\)/g)) {
    const target = join(root, 'docs', 'library', match[1])
    assert.ok(existsSync(target), `${match[1]} resolves`)
  }
})

test('the estate book counts match estates/books', () => {
  for (let n = 1; n <= 8; n += 1) {
    const eId = `E-000${n}`
    const bId = `B-000${n}`
    const open = read(`estates/books/${eId}/open.md`)
    const ticket = read(`estates/books/${eId}/ticket.md`)
    const count = (text) => (text.match(/^\d+\.\s/gm) || []).length
    const status = (text) => text.match(/^- Status: (\w+)/m)?.[1]
    const row = catalog.split('\n').find((line) => line.startsWith(`| ${eId} |`))
    assert.ok(row, `${eId} has a row`)
    const cells = row.split('|').map((cell) => cell.trim())
    assert.equal(cells[2], bId)
    assert.equal(cells[4], status(open))
    assert.equal(cells[6], status(ticket))
    assert.equal(Number(cells[5].match(/^\d+/)[0]), count(open), `${eId} open entries`)
    assert.equal(Number(cells[7]), count(ticket), `${eId} ticket entries`)
  }
})

test('the catalog carries no real-world contact data and no entry text', () => {
  assert.doesNotMatch(catalog, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)
  assert.doesNotMatch(catalog, /\b\d{3}[-.]\d{3}[-.]\d{4}\b/)
  assert.doesNotMatch(catalog, /Entries: none/)
})

/**
 * The open shelf: the only door this build reads through.
 *
 * Every file the chronicle is compiled from is named on the list below. A read
 * of anything else throws. Nothing is written here. Each file that is read is
 * recorded with its SHA-256, so the bundle can say exactly what it was made from.
 */
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

/** The five records the chronicle is asked to read, and where each may stand. */
export const NAMED_SOURCES = Object.freeze([
  { name: 'HISTORY.md', holds: 'the Chronicle wall', places: ['HISTORY.md', 'docs/world/HISTORY.md'] },
  { name: 'CUSTOMS.md', holds: 'proclaimed customs and manners', places: ['CUSTOMS.md', 'docs/world/CUSTOMS.md'] },
  { name: 'CUSTOMS_CHANGELOG.md', holds: 'customs and manners replaced or removed', places: ['CUSTOMS_CHANGELOG.md', 'docs/world/CUSTOMS_CHANGELOG.md'] },
  { name: 'NUMBERING.md', holds: 'the numbers of decrees, customs, and manners', places: ['NUMBERING.md', 'docs/world/NUMBERING.md'] },
  { name: 'CHIT_LEDGER.md', holds: 'the standing chit ledger', places: ['CHIT_LEDGER.md', 'docs/world/CHIT_LEDGER.md'] },
])

/** Open-shelf records that carry what the named records would, read line by line. */
export const SUPPORTING_SOURCES = Object.freeze([
  { path: 'content/customs-stone.json', use: 'the carved one-line customs' },
  { path: 'rules/rules.mjs', use: 'rules as data, with the number each one cites' },
  { path: 'rules/README.md', use: 'the number Charter v9 is cited by' },
  { path: 'rules/CHANGELOG.md', use: 'dated changes to the rules list' },
  { path: 'gatekeeper/CLOCK.md', use: 'the solstice instant, the countdown rule, and the season table' },
  { path: 'estates/charter/CHARTER_v8.md', use: 'the sealed decree of 15 November 2026' },
  { path: 'estates/charter/CHARTER_v9.md', use: 'the dated lines sealed 18 November 2026' },
  { path: 'estates/README.md', use: 'the issued estates and the tie-out' },
  { path: 'estates/PETS.md', use: 'one line that cites a custom by number' },
  { path: 'estates/issuance/RULING_KEY_PENDING_2026-11-16.md', use: 'a dated ruling' },
  { path: 'estates/issuance/RULING_SEALS_AND_BOOKS_2026-11-16.md', use: 'a dated ruling' },
  { path: 'estates/holdings/book.json', use: 'the holdings book totals' },
  { path: 'leaf/mint/pin.json', use: 'the Leaf pin' },
  { path: 'content/island/mont-saint-michel.ember.json', use: 'the rings and plots of the backup map' },
  { path: 'docs/world/ESTATES_README.md', use: 'the first proposed estates structure' },
  { path: 'docs/world/citizen_ember_lantern.md', use: 'one dated line on the Codes' },
  { path: 'docs/world/LUNCH_SCROLLS_DRAFT.md', use: 'one line that mentions a first decree' },
])

/** Read for the names to withhold. Only counts and seat titles are carried from these. */
export const WITHHOLD_SOURCES = Object.freeze([
  { path: 'content/seats.json', use: 'seat titles to stand in for names, and the count of held and open seats' },
  { path: 'estates/pets.json', use: 'familiar names to withhold' },
])

/** One 🎫 book for each issued estate. */
export const BOOK_FAMILY = Object.freeze({
  dir: 'estates/books',
  entry: /^E-\d{4}$/,
  file: 'ticket.md',
  use: 'the 🎫 book of one estate',
})

const SEALED_SEGMENT = /^(?:sealed|private|secret|secrets|shelf)(?:$|[-_.])/i

export class ShelfError extends Error {}

export function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function splitLines(text) {
  const lines = text.split('\n')
  if (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines.map((line) => line.replace(/\r$/, ''))
}

function allowedPaths() {
  const map = new Map()
  for (const named of NAMED_SOURCES) {
    for (const place of named.places) map.set(place, { use: named.holds, named: named.name })
  }
  for (const item of SUPPORTING_SOURCES) map.set(item.path, { use: item.use })
  for (const item of WITHHOLD_SOURCES) map.set(item.path, { use: item.use, withholdOnly: true })
  return map
}

const ALLOWED = allowedPaths()

/** The list entry for a path, or the reason it may not be read. */
export function listing(rel) {
  if (typeof rel !== 'string' || rel === '' || rel.startsWith('/') || rel.includes('\\')) {
    return { entry: null, reason: 'This build reads repository-relative paths only.' }
  }
  const parts = rel.split('/')
  if (parts.some((part) => part === '' || part === '.' || part === '..' || part.startsWith('.'))) {
    return { entry: null, reason: `${rel}: this path is not on the open shelf.` }
  }
  if (parts.some((part) => SEALED_SEGMENT.test(part))) {
    return { entry: null, reason: `${rel}: a sealed or private path is never read.` }
  }
  const family = parts.length === 4
    && parts.slice(0, 2).join('/') === BOOK_FAMILY.dir
    && BOOK_FAMILY.entry.test(parts[2])
    && parts[3] === BOOK_FAMILY.file
  const entry = ALLOWED.get(rel) || (family ? { use: BOOK_FAMILY.use } : null)
  if (!entry) return { entry: null, reason: `${rel}: this file is not on the list this build may read.` }
  return { entry, reason: null }
}

/** True when a path is on the list this build may read. */
export function isListed(rel) {
  return listing(rel).entry !== null
}

export function openShelf(root) {
  const base = resolve(root)
  const realBase = existsSync(base) ? realpathSync(base) : base
  const read = new Map()

  function check(rel) {
    const { entry, reason } = listing(rel)
    if (!entry) throw new ShelfError(reason)
    return entry
  }

  function locate(rel) {
    const full = join(base, ...rel.split('/'))
    if (!existsSync(full)) return null
    const real = realpathSync(full)
    if (real !== realBase && !real.startsWith(realBase + sep)) {
      throw new ShelfError(`${rel}: this path leaves the repository.`)
    }
    if (!lstatSync(real).isFile()) throw new ShelfError(`${rel}: this is not a file.`)
    return real
  }

  function has(rel) {
    check(rel)
    return locate(rel) !== null
  }

  function text(rel) {
    const entry = check(rel)
    if (read.has(rel)) return read.get(rel).text
    const full = locate(rel)
    if (!full) throw new ShelfError(`${rel}: expected on the open shelf, and not found.`)
    const body = readFileSync(full, 'utf8').replace(/^\uFEFF/, '')
    read.set(rel, {
      text: body,
      lines: splitLines(body),
      use: entry.use,
      named: entry.named || null,
      withholdOnly: entry.withholdOnly === true,
      sha256: sha256(body),
      bytes: Buffer.byteLength(body, 'utf8'),
    })
    return body
  }

  function lines(rel) {
    text(rel)
    return read.get(rel).lines
  }

  function json(rel) {
    try {
      return JSON.parse(text(rel))
    } catch (error) {
      if (error instanceof ShelfError) throw error
      throw new ShelfError(`${rel}: this file does not parse as JSON.`)
    }
  }

  /** Issued estate ids that keep a 🎫 book, in order. */
  function bookIds() {
    const dir = join(base, ...BOOK_FAMILY.dir.split('/'))
    if (!existsSync(dir)) return []
    return readdirSync(dir)
      .filter((name) => BOOK_FAMILY.entry.test(name))
      .filter((name) => locate(`${BOOK_FAMILY.dir}/${name}/${BOOK_FAMILY.file}`) !== null)
      .sort()
  }

  /** A pointer to one line, or a run of lines, with the digest of exactly that text. */
  function cite(rel, line, lineEnd = line) {
    const all = lines(rel)
    if (!Number.isInteger(line) || !Number.isInteger(lineEnd) || line < 1 || lineEnd < line || lineEnd > all.length) {
      throw new ShelfError(`${rel}: line ${line} is not in this file.`)
    }
    const cited = { path: rel, line }
    if (lineEnd !== line) cited.lineEnd = lineEnd
    cited.sha256 = sha256(all.slice(line - 1, lineEnd).join('\n'))
    return cited
  }

  /** The 1-based number of the one line that matches. Throws when none or several do. */
  function findLine(rel, test, what, { from = 1, first = false } = {}) {
    const all = lines(rel)
    const hits = []
    for (let i = from - 1; i < all.length; i += 1) {
      const ok = typeof test === 'function' ? test(all[i]) : test.test(all[i])
      if (ok) {
        hits.push(i + 1)
        if (first) break
      }
    }
    if (hits.length === 0) throw new ShelfError(`${rel}: ${what} was not found where this build reads it.`)
    if (hits.length > 1) throw new ShelfError(`${rel}: ${what} appears ${hits.length} times, and this build expects one.`)
    return hits[0]
  }

  /** What was read, in path order, and where each named record stands. */
  function manifest() {
    const files = [...read.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([path, item]) => {
        const row = { path, use: item.use, sha256: item.sha256, bytes: item.bytes, lines: item.lines.length }
        if (item.named) row.named = item.named
        if (item.withholdOnly) row.withholdOnly = true
        return row
      })
    const named = NAMED_SOURCES.map((item) => {
      const found = item.places.find((place) => locate(place) !== null) || null
      const row = { name: item.name, holds: item.holds, status: 'absent', path: null, looked: [...item.places] }
      if (found) {
        row.status = read.has(found) ? 'read' : 'present-unread'
        row.path = found
      }
      return row
    })
    return { named, files }
  }

  return { root: base, has, text, lines, json, bookIds, cite, findLine, manifest }
}

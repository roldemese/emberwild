/**
 * Shared by the tests in this folder. Not a test file.
 *
 * A fixture shelf is a copy of exactly the files the build may read, made in a
 * temporary folder, so a test can change a record without touching the repo.
 * Every canary is put together from pieces, so this file carries no real
 * address, number, name, or key.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOOK_FAMILY, NAMED_SOURCES, SUPPORTING_SOURCES, WITHHOLD_SOURCES } from './shelf.mjs'

export const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = join(HERE, '..')
export const FOLDER = 'chronicle-atlas'

const TEXT = new Set(['.html', '.css', '.mjs', '.json', '.md'])

/** Every path the build may read that stands in the repository today. */
export function listedPaths(root = REPO) {
  const paths = []
  for (const named of NAMED_SOURCES) for (const place of named.places) paths.push(place)
  for (const item of [...SUPPORTING_SOURCES, ...WITHHOLD_SOURCES]) paths.push(item.path)
  const books = join(root, ...BOOK_FAMILY.dir.split('/'))
  if (existsSync(books)) {
    for (const name of readdirSync(books).sort()) {
      if (BOOK_FAMILY.entry.test(name)) paths.push(`${BOOK_FAMILY.dir}/${name}/${BOOK_FAMILY.file}`)
    }
  }
  return paths.filter((rel) => existsSync(join(root, ...rel.split('/'))))
}

/** A temporary copy of the open shelf. Call cleanup() when done. */
export function fixtureShelf() {
  const root = mkdtempSync(join(tmpdir(), 'chronicle-shelf-'))
  for (const rel of listedPaths()) {
    const to = join(root, ...rel.split('/'))
    mkdirSync(dirname(to), { recursive: true })
    cpSync(join(REPO, ...rel.split('/')), to)
  }
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

export function tempDir(prefix = 'chronicle-out-') {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

/** Every text file in this folder, as { rel, text }, with rel from the repository root. */
export function folderFiles() {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) {
        walk(full)
        continue
      }
      const dot = name.lastIndexOf('.')
      if (dot < 0 || !TEXT.has(name.slice(dot))) continue
      out.push({ rel: relative(REPO, full).split(sep).join('/'), name, text: readFileSync(full, 'utf8') })
    }
  }
  walk(HERE)
  return out
}

export function read(rel) {
  return readFileSync(join(REPO, ...rel.split('/')), 'utf8')
}

export const CANARY = Object.freeze({
  mail: `${'keeper.canary'}@${'audit.invalid'}`,
  phone: ['555', '010', '0199'].join('-'),
  street: `${'9'} ${'Canary'} ${'Lane'}`,
  accessKey: `${'AKIA'}${'CANARYKEY000001X'}`,
  privateKey: `${'-----BEGIN '}${'OPENSSH PRIVATE KEY-----'}`,
  homePath: ` ${'/'}${'Users'}${'/'}${'keeper/shelf'}`,
  shelfPath: `${'sealed-'}${'shelf/'}${'note.md'}`,
  trailer: `${['Co', 'authored', 'by'].join('-')}: a seat`,
  zone: ['Pacific', 'Emberwild'].join('/'),
  address: `${'https:'}${'//'}${'cdn.canary.invalid/lib.js'}`,
})

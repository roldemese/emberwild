/**
 * Backup and export of the written records, in one command.
 *
 *   npm run backup:records
 *   npm run backup:records -- --dry-run
 *   npm run backup:records -- --verify backups/archives/emberwild-records-2026-12-04.zip
 *
 * It zips the records into backups/archives/emberwild-records-YYYY-MM-DD.zip
 * (the Pacific date, as EWT is Pacific for now) and writes a .sha256 file beside it.
 * A MANIFEST.json inside the zip lists every file with its size and SHA-256.
 *
 * It reads the records and writes only inside the output folder. It does not
 * deploy, upload, or send anything. It does not touch the existing split
 * archive in backups/. It does not include the guest register, keys, build
 * output, screenshots, or code.
 *
 * Options: --date YYYY-MM-DD, --out DIR, --dry-run, --verify FILE.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { gitTop, listFiles } from './solstice/common.mjs'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const DEFAULT_OUT = 'backups/archives'
export const MANIFEST_NAME = 'MANIFEST.json'

export const RECORD_DIRS = Object.freeze(['docs', 'estates', 'council', 'rules', 'welcome-book'])
export const RECORD_EXT = Object.freeze(new Set(['.md', '.json', '.txt', '.csv']))
export const SKIP_PREFIXES = Object.freeze(['docs/screenshots/'])
export const RECORD_FILES = Object.freeze([
  'README.md',
  'CONTRIBUTING.md',
  'CHANGELOG.md',
  'SEAMS.md',
  'gatekeeper/CLOCK.md',
  'gatekeeper/DOOR.md',
  'gatekeeper/PRIVACY.md',
  'rules/rules.mjs',
  'content/chronicle.json',
  'content/customs-stone.json',
  'content/leaf_rules.json',
  'content/leaf_sim_report.json',
  'content/lessons_rules.json',
  'content/library.json',
  'content/register.ember.json',
  'content/rules.ember.json',
  'content/seats.json',
])

/** Tracked and untracked-but-not-ignored files that exist on disk, so an unsaved new record is not left out. */
export function candidateFiles(root) {
  if (gitTop(root)) {
    const out = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    return out.split('\0').filter((rel) => rel && existsSync(join(root, rel)))
  }
  return listFiles(root)
}

export function isRecord(rel) {
  if (rel.split('/').includes('node_modules')) return false
  if (SKIP_PREFIXES.some((prefix) => rel.startsWith(prefix))) return false
  if (RECORD_FILES.includes(rel)) return true
  const top = rel.split('/')[0]
  return RECORD_DIRS.includes(top) && RECORD_EXT.has(extname(rel).toLowerCase())
}

/** The records among the given repo-relative paths, sorted, with the fixed list checked. */
export function selectRecords(all) {
  const present = new Set(all)
  const missing = RECORD_FILES.filter((rel) => !present.has(rel))
  const files = [...present].filter(isRecord).sort()
  return { files, missing }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(buffer) {
  let c = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function dosStamp(date) {
  const d = date.getFullYear() < 1980 ? new Date(Date.UTC(1980, 0, 1)) : date
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  }
}

/** A zip with UTF-8 names and deflate. Entries are {name, data, mtime}. Under 4 GiB, no zip64. */
export function buildZip(entries) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const raw = Buffer.from(entry.data)
    const packed = deflateRawSync(raw, { level: 9 })
    const stored = packed.length >= raw.length
    const body = stored ? raw : packed
    const method = stored ? 0 : 8
    const stamp = dosStamp(entry.mtime ?? new Date(Date.UTC(1980, 0, 1)))
    const crc = crc32(raw)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(stamp.time, 10)
    local.writeUInt16LE(stamp.date, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(method, 10)
    central.writeUInt16LE(stamp.time, 12)
    central.writeUInt16LE(stamp.date, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(body.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, name, body)
    centrals.push(central, name)
    offset += local.length + name.length + body.length
  }
  const centralBytes = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralBytes.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, centralBytes, end])
}

/** Read the entries back, checking each CRC. Throws on a damaged archive. */
export function readZip(buffer) {
  let end = -1
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 22 - 65535); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end < 0) throw new Error('not a zip: no end record')
  const count = buffer.readUInt16LE(end + 10)
  let at = buffer.readUInt32LE(end + 16)
  const entries = []
  for (let n = 0; n < count; n += 1) {
    if (buffer.readUInt32LE(at) !== 0x02014b50) throw new Error('bad central directory')
    const method = buffer.readUInt16LE(at + 10)
    const crc = buffer.readUInt32LE(at + 16)
    const packedSize = buffer.readUInt32LE(at + 20)
    const size = buffer.readUInt32LE(at + 24)
    const nameLength = buffer.readUInt16LE(at + 28)
    const extraLength = buffer.readUInt16LE(at + 30)
    const commentLength = buffer.readUInt16LE(at + 32)
    const localAt = buffer.readUInt32LE(at + 42)
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLength)
    if (buffer.readUInt32LE(localAt) !== 0x04034b50) throw new Error(`bad local header for ${name}`)
    const start = localAt + 30 + buffer.readUInt16LE(localAt + 26) + buffer.readUInt16LE(localAt + 28)
    const body = buffer.subarray(start, start + packedSize)
    const data = method === 0 ? Buffer.from(body) : inflateRawSync(body)
    if (data.length !== size) throw new Error(`size mismatch for ${name}`)
    if (crc32(data) !== crc) throw new Error(`crc mismatch for ${name}`)
    entries.push({ name, data })
    at += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

export function pacificDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function archiveName(date, exists = () => false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`date must be YYYY-MM-DD, got ${date}`)
  let name = `emberwild-records-${date}.zip`
  for (let n = 2; exists(name); n += 1) name = `emberwild-records-${date}-${n}.zip`
  return name
}

const sha256 = (data) => createHash('sha256').update(data).digest('hex')

export function backup({ root = ROOT, outDir = DEFAULT_OUT, date = pacificDate(), now = new Date(), dryRun = false } = {}) {
  const { files, missing } = selectRecords(candidateFiles(root))
  if (missing.length) throw new Error(`records missing from the tree: ${missing.join(', ')}`)
  const entries = files.map((rel) => {
    const full = join(root, rel)
    return { name: rel, data: readFileSync(full), mtime: statSync(full).mtime }
  })
  const manifest = {
    formatVersion: 1,
    kind: 'emberwild-records-backup',
    date,
    createdAt: now.toISOString(),
    note: 'Written records only. Not a deployment. No guest register, keys, build output, screenshots, or code.',
    count: entries.length,
    files: entries.map((entry) => ({ path: entry.name, bytes: entry.data.length, sha256: sha256(entry.data) })),
  }
  const all = [{ name: MANIFEST_NAME, data: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`), mtime: now }, ...entries]
  const outAbs = resolve(root, outDir)
  const name = archiveName(date, (candidate) => existsSync(join(outAbs, candidate)))
  const zipPath = join(outAbs, name)
  if (dryRun) return { dryRun: true, zipPath, count: entries.length, files, bytes: entries.reduce((sum, e) => sum + e.data.length, 0) }
  const zip = buildZip(all)
  mkdirSync(outAbs, { recursive: true })
  const temp = `${zipPath}.partial`
  writeFileSync(temp, zip)
  renameSync(temp, zipPath)
  const digest = sha256(zip)
  writeFileSync(`${zipPath}.sha256`, `${digest}  ${name}\n`)
  return { dryRun: false, zipPath, count: entries.length, bytes: zip.length, sha256: digest }
}

/** Check an archive against its own manifest, and against the .sha256 beside it when there is one. */
export function verify(zipPath) {
  const problems = []
  const zip = readFileSync(zipPath)
  const sums = `${zipPath}.sha256`
  if (existsSync(sums)) {
    const expected = readFileSync(sums, 'utf8').split(/\s+/)[0]
    if (expected !== sha256(zip)) problems.push('the zip does not match its .sha256 file')
  }
  let entries
  try {
    entries = readZip(zip)
  } catch (error) {
    return { ok: false, problems: [...problems, error.message], count: 0 }
  }
  const manifestEntry = entries.find((entry) => entry.name === MANIFEST_NAME)
  if (!manifestEntry) return { ok: false, problems: [...problems, `${MANIFEST_NAME} is missing`], count: 0 }
  const manifest = JSON.parse(manifestEntry.data.toString('utf8'))
  const byName = new Map(entries.filter((entry) => entry.name !== MANIFEST_NAME).map((entry) => [entry.name, entry.data]))
  for (const file of manifest.files) {
    const data = byName.get(file.path)
    if (!data) problems.push(`missing: ${file.path}`)
    else if (sha256(data) !== file.sha256 || data.length !== file.bytes) problems.push(`changed: ${file.path}`)
    byName.delete(file.path)
  }
  for (const extra of byName.keys()) problems.push(`not in the manifest: ${extra}`)
  return { ok: problems.length === 0, problems, count: manifest.files.length }
}

export function parseArgs(argv) {
  const out = { date: undefined, outDir: DEFAULT_OUT, dryRun: false, verify: null }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const value = () => {
      i += 1
      if (argv[i] === undefined) throw new Error(`${arg} needs a value`)
      return argv[i]
    }
    if (arg === '--date') out.date = value()
    else if (arg === '--out') out.outDir = value()
    else if (arg === '--verify') out.verify = value()
    else if (arg === '--dry-run') out.dryRun = true
    else throw new Error(`unknown option ${arg}`)
  }
  return out
}

function main(argv) {
  const args = parseArgs(argv)
  if (args.verify) {
    const result = verify(resolve(args.verify))
    for (const problem of result.problems) console.error(problem)
    console.log(result.ok ? `verified: ${result.count} files match the manifest` : 'verify failed')
    return result.ok ? 0 : 1
  }
  const result = backup({ outDir: args.outDir, date: args.date, dryRun: args.dryRun })
  if (result.dryRun) {
    for (const file of result.files) console.log(file)
    console.log(`dry run: ${result.count} records, ${result.bytes} bytes, would write ${result.zipPath}`)
  } else {
    console.log(`wrote ${result.zipPath}`)
    console.log(`${result.count} records, ${result.bytes} bytes, sha256 ${result.sha256}`)
  }
  return 0
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  try {
    process.exit(main(process.argv.slice(2)))
  } catch (error) {
    console.error(`backup: ${error.message}`)
    process.exit(2)
  }
}

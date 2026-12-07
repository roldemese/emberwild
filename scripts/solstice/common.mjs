/**
 * Shared file list for the solstice pre-flight.
 * Read-only. Vendored library trees and lockfiles are not house text.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, resolve, sep } from 'node:path'

export const CLEAN_ROOM_SINCE = '2026-11-18T00:00:00.000Z'
export const VENDOR_PREFIX = 'leaf/mint/lib/'
export const LOCKFILES = new Set(['package-lock.json', 'npm-shrinkwrap.json'])

const SKIP_DIR = new Set(['node_modules', 'dist', '.git', 'cache', 'out'])

export const TEXT_EXT = new Set([
  '.md', '.mjs', '.js', '.cjs', '.ts', '.tsx', '.json', '.html',
  '.sol', '.txt', '.toml', '.yml', '.yaml', '.css', '.svg', '.xml',
])

export function toPosix(rel) {
  return rel.split(sep).join('/')
}

export function isVendor(rel) {
  return toPosix(rel).startsWith(VENDOR_PREFIX)
}

/**
 * Captures of public official sources in the 🇺🇸 heart, kept as captured, most
 * with checksums or diffs recorded beside them. The house-text checks do not
 * read them; the privacy scan still does.
 */
export const PUBLIC_RECORD_PREFIXES = Object.freeze([
  'us_heart/constitution/raw/',
  'us_heart/evidence/',
  'us_heart/federal_tree/evidence/',
  'us_heart/oak_slate/sources/',
  'us_heart/us_code/resources/',
  'us_heart/us_code/sources/',
])

export function isPublicRecord(rel) {
  const posix = toPosix(rel)
  return PUBLIC_RECORD_PREFIXES.some((prefix) => posix.startsWith(prefix))
}

export function check(id, status, summary, details = []) {
  return { id, status, summary, details }
}

export function rollup(checks) {
  const counts = { pass: 0, warn: 0, fail: 0 }
  for (const item of checks) counts[item.status] += 1
  const status = counts.fail ? 'fail' : counts.warn ? 'warn' : 'pass'
  return { status, counts }
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
}

export function gitTop(root) {
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    return resolve(top) === resolve(root) ? resolve(top) : null
  } catch {
    return null
  }
}

export function listFiles(root) {
  const top = gitTop(root)
  if (top) {
    const out = execFileSync('git', ['ls-files', '-z'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    })
    return out.split('\0').filter(Boolean).map(toPosix)
  }
  const acc = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (SKIP_DIR.has(name)) continue
      const full = join(dir, name)
      const rel = toPosix(relative(root, full))
      if (isVendor(rel) || rel.split('/').includes('node_modules')) continue
      const st = statSync(full)
      if (st.isDirectory()) walk(full)
      else acc.push(rel)
    }
  }
  if (existsSync(root)) walk(root)
  return acc.sort()
}

export function loadTexts(root, files) {
  const docs = []
  for (const rel of files) {
    if (isVendor(rel) || isPublicRecord(rel) || LOCKFILES.has(rel.split('/').pop())) continue
    if (!TEXT_EXT.has(extname(rel).toLowerCase())) continue
    const full = join(root, rel)
    if (!existsSync(full)) continue
    const st = statSync(full)
    if (!st.isFile() || st.size > 2 * 1024 * 1024) continue
    docs.push({ rel, text: readFileSync(full, 'utf8') })
  }
  return docs
}

export function harmlessEmail(address) {
  const at = address.lastIndexOf('@')
  if (at < 1) return false
  const local = address.slice(0, at).toLowerCase()
  const domain = address.slice(at + 1).toLowerCase().replace(/\.+$/, '')
  if (local.includes('noreply') || local.includes('no-reply')) return true
  if (domain === 'cursor.com' && (local === 'cursoragent' || local === 'noreply')) return true
  if (domain === 'example.com' || domain === 'example.org' || domain === 'example.net' || domain === 'example.test') return true
  if (domain.endsWith('.example') || domain === 'localhost') return true
  if (domain === 'users.noreply.github.com' || domain === 'users.noreply.cursor.com') return true
  if (domain === 'mail.grokbot.com') return true
  // A U.S. Code release-point archive, named for its format and title at a public law number.
  if (/^(?:xml|htm|pdf|pcc)_usc[0-9a-z]+$/.test(local) && /^\d{1,3}-\d{1,4}\.zip$/.test(domain)) return true
  return false
}

export function houseSlug(root) {
  const fallback = { owner: 'roldemese', repo: 'emberwild' }
  if (!gitTop(root)) return fallback
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    const match = url.match(/[/:]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/)
    if (!match) return fallback
    return { owner: match[1], repo: match[2] }
  } catch {
    return fallback
  }
}

export function readJson(root, rel) {
  const text = readFileSync(join(root, rel), 'utf8').replace(/^\uFEFF/, '')
  return JSON.parse(text)
}

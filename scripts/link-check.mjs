/**
 * Link check for docs and records.
 * Local targets, heading anchors, and line anchors (#L12, #L12-L34) are checked on this machine.
 * External addresses are checked only with --external.
 *
 *   npm run links
 *   node scripts/link-check.mjs --json
 *   node scripts/link-check.mjs --external
 *   node scripts/link-check.mjs --root <fixture>
 *
 * Exit 0 when nothing is broken. Exit 1 when a target is broken. Exit 2 on a bad argument.
 * An external address that cannot be reached is reported and does not fail the run.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isVendor, listFiles, loadTexts, toPosix } from './solstice/common.mjs'
import { linkTargetOk, linksIn } from './solstice/integrity.mjs'

const RECORD_PREFIX = [
  'docs/',
  'estates/',
  'chronicle-atlas/',
  'council/',
  'rules/',
  'welcome-book/',
  'gatekeeper/',
  'white-house/',
  'hearing/',
]

const TEXT = new Set(['.md', '.html', '.txt'])
const RESOLVE_EXT = ['.md', '.html', '.txt', '.mjs', '.js', '.cjs', '.json']
const MACHINE = /^\/(?:agent|opt|Users|home|tmp|var|usr|private)\//

export function isRecord(rel) {
  const posix = toPosix(rel)
  if (isVendor(posix) || posix.split('/').includes('node_modules')) return false
  const ext = extname(posix).toLowerCase()
  if (!TEXT.has(ext)) return false
  if (posix === 'README.md' || posix.endsWith('/README.md')) return true
  return RECORD_PREFIX.some((prefix) => posix.startsWith(prefix))
}

function stripFenced(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')
}

/** Addresses written on their own, outside a markdown link. */
export function bareUrls(text) {
  const stripped = stripFenced(text).replace(/\[[^\]]*\]\([^)]*\)/g, '')
  const found = []
  for (const match of stripped.matchAll(/https?:\/\/[^\s<>)\]]+/g)) {
    const url = match[0].replace(/[.,;:]+$/, '')
    if (url) found.push(url)
  }
  return found
}

export function githubSlug(raw) {
  const text = String(raw)
    .replace(/\{#[^{}]+\}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
  return text.replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-')
}

const LINE_ANCHOR = /^L(\d+)(?:-L(\d+))?$/

/** A GitHub line anchor, `#L12` or `#L12-L34`, or null when the fragment is not one. */
export function lineSpan(fragment) {
  const match = LINE_ANCHOR.exec(String(fragment))
  if (!match) return null
  const start = Number(match[1])
  const end = match[2] === undefined ? start : Number(match[2])
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start) return null
  return { start, end }
}

export function headingIds(text, ext) {
  const ids = new Set()
  for (const match of text.matchAll(/\b(?:id|name)\s*=\s*["']([^"']+)["']/gi)) ids.add(match[1])
  for (const match of text.matchAll(/\{#([A-Za-z0-9_.:-]+)\}/g)) ids.add(match[1])
  if (ext !== '.md') return ids
  const counts = new Map()
  const body = text.replace(/```[\s\S]*?```/g, '')
  for (const match of body.matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const slug = githubSlug(match[1])
    if (!slug) continue
    const seen = counts.get(slug) || 0
    counts.set(slug, seen + 1)
    ids.add(seen === 0 ? slug : `${slug}-${seen}`)
  }
  return ids
}

function decodeFragment(raw) {
  const hash = raw.indexOf('#')
  if (hash < 0) return { path: raw, fragment: '' }
  let fragment = raw.slice(hash + 1)
  try {
    fragment = decodeURIComponent(fragment)
  } catch {
    fragment = ''
  }
  return { path: raw.slice(0, hash), fragment }
}

function inside(root, full) {
  const base = resolve(root)
  const target = resolve(full)
  return target === base || target.startsWith(base + sep)
}

function fileExists(full) {
  if (!existsSync(full)) return false
  try {
    return statSync(full).isFile()
  } catch {
    return false
  }
}

/** The file a relative link names, when one is on disk. */
export function localFile(root, fromRel, raw) {
  const pathOnly = raw.split('?')[0]
  if (!pathOnly || pathOnly.startsWith('/')) return null
  const base = normalize(join(root, dirname(fromRel), pathOnly))
  if (!inside(root, base)) return null
  const candidates = [base]
  for (const ext of RESOLVE_EXT) candidates.push(base + ext, join(base, `index${ext}`))
  for (const full of candidates) {
    if (!fileExists(full)) continue
    return toPosix(resolve(full).slice(resolve(root).length).replace(/^[/\\]/, ''))
  }
  return null
}

function collect(text) {
  return [...linksIn(text), ...bareUrls(text)]
}

function fileRecord(cache, root, rel) {
  if (cache.has(rel)) return cache.get(rel)
  let text = null
  try {
    text = readFileSync(join(root, rel), 'utf8')
  } catch {
    text = null
  }
  let lines = 0
  if (text !== null) {
    const rows = text.split(/\r\n|\n|\r/)
    if (rows.length && rows[rows.length - 1] === '') rows.pop()
    lines = rows.length
  }
  const record = {
    ids: text === null ? new Set() : headingIds(text, extname(rel).toLowerCase()),
    lines,
    readable: text !== null,
  }
  cache.set(rel, record)
  return record
}

function fragmentOk(cache, root, rel, fragment) {
  const record = fileRecord(cache, root, rel)
  if (record.ids.has(fragment)) return true
  const span = lineSpan(fragment)
  if (!span || !record.readable) return false
  return span.end <= record.lines
}

export function checkRecords(root, options = {}) {
  const files = (options.files || listFiles(root)).filter(isRecord)
  const docs = options.docs || loadTexts(root, files)
  const ids = new Map()
  const broken = []
  const anchors = []
  const outside = []
  const external = []
  let localOk = 0
  let anchorOk = 0
  for (const doc of docs) {
    for (const raw of collect(doc.text)) {
      if (/^(mailto:|data:|javascript:|ember:)/i.test(raw)) continue
      const { path, fragment } = decodeFragment(raw)
      if (/^https?:/i.test(path || raw)) {
        external.push({ file: doc.rel, url: path || raw })
        continue
      }
      if (MACHINE.test(path)) {
        outside.push(`${doc.rel}: ${path}`)
        continue
      }
      if (!path || path === '/') {
        if (!fragment) continue
        if (fragmentOk(ids, root, doc.rel, fragment)) anchorOk += 1
        else anchors.push(`${doc.rel}: #${fragment}`)
        continue
      }
      let result
      try {
        result = linkTargetOk(root, doc.rel, path)
      } catch {
        broken.push(`${doc.rel}: unreadable link`)
        continue
      }
      if (result.skip || !result.ok) {
        if (!result.skip) broken.push(`${doc.rel}: ${path}`)
        continue
      }
      localOk += 1
      if (!fragment) continue
      const target = localFile(root, doc.rel, path)
      if (!target) continue
      if (fragmentOk(ids, root, target, fragment)) anchorOk += 1
      else anchors.push(`${doc.rel}: ${path}#${fragment}`)
    }
  }
  return {
    files: docs.length,
    localOk,
    anchorOk,
    broken: unique(broken),
    anchors: unique(anchors),
    outside: unique(outside),
    external: dedupeExternal(external),
  }
}

function unique(items) {
  return [...new Set(items)]
}

function dedupeExternal(items) {
  const seen = new Set()
  const out = []
  for (const item of items) {
    const key = `${item.file}\n${item.url}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

export async function checkExternal(items, options = {}) {
  const fetchImpl = options.fetch || globalThis.fetch
  const timeoutMs = options.timeoutMs || 12000
  const limit = options.limit || 8
  const byUrl = new Map()
  for (const item of items) {
    if (!byUrl.has(item.url)) byUrl.set(item.url, [])
    byUrl.get(item.url).push(item.file)
  }
  const urls = [...byUrl.keys()]
  const results = []
  let cursor = 0
  async function worker() {
    while (cursor < urls.length) {
      const current = cursor
      cursor += 1
      const url = urls[current]
      results.push(await oneExternal(fetchImpl, url, byUrl.get(url), timeoutMs))
    }
  }
  const workers = Math.min(limit, urls.length)
  await Promise.all(Array.from({ length: workers }, () => worker()))
  results.sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0))
  return results
}

async function oneExternal(fetchImpl, url, files, timeoutMs) {
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'user-agent': 'emberwild-link-check' },
    })
    await response.body?.cancel?.()
    const status = response.status
    if (status >= 200 && status < 400) return { url, files, status, state: 'ok' }
    if (status === 404 || status === 410) return { url, files, status, state: 'broken' }
    return { url, files, status, state: 'inconclusive' }
  } catch {
    return { url, files, status: 0, state: 'inconclusive' }
  }
}

export function formatText(report, externalResults = null) {
  const lines = [
    'Docs and records link check',
    `files: ${report.files}`,
    `local targets: ${report.localOk} ok, ${report.broken.length} broken`,
    `anchors: ${report.anchorOk} ok, ${report.anchors.length} broken`,
  ]
  if (!externalResults) lines.push(`external: ${report.external.length} not checked`)
  else {
    const broken = externalResults.filter((item) => item.state === 'broken')
    const inconclusive = externalResults.filter((item) => item.state === 'inconclusive')
    const ok = externalResults.filter((item) => item.state === 'ok')
    lines.push(`external: ${ok.length} ok, ${broken.length} broken, ${inconclusive.length} unreachable`)
  }
  const sections = [
    ['Broken local targets', report.broken],
    ['Broken anchors', report.anchors],
    ['Machine paths', report.outside],
  ]
  for (const [title, rows] of sections) {
    if (!rows.length) continue
    lines.push('', title)
    for (const line of rows) lines.push(`  ${line}`)
  }
  if (externalResults) {
    const broken = externalResults.filter((item) => item.state === 'broken')
    const inconclusive = externalResults.filter((item) => item.state === 'inconclusive')
    if (broken.length) {
      lines.push('', 'Broken external addresses')
      for (const item of broken) lines.push(`  ${item.status}  ${item.url}`)
    }
    if (inconclusive.length) {
      lines.push('', 'Unreachable external addresses')
      for (const item of inconclusive) lines.push(`  ${item.status || 'network'}  ${item.url}`)
    }
  }
  return `${lines.join('\n')}\n`
}

export function parseArgs(argv) {
  const args = { json: false, external: false, root: null }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--json') args.json = true
    else if (token === '--external') args.external = true
    else if (token === '--root') {
      const value = argv[i + 1]
      if (!value) throw new Error('missing value for --root')
      args.root = value
      i += 1
    } else if (token.startsWith('--root=')) args.root = token.slice('--root='.length)
    else throw new Error(`unknown argument ${token}`)
  }
  return args
}

export function repoRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

async function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  const report = checkRecords(args.root || repoRoot())
  const externalResults = args.external ? await checkExternal(report.external) : null
  if (args.json) {
    const brokenExternal = (externalResults || []).filter((item) => item.state === 'broken')
    process.stdout.write(`${JSON.stringify({ ...report, externalResults, brokenExternal }, null, 2)}\n`)
  } else {
    process.stdout.write(formatText(report, externalResults))
  }
  const externalBroken = (externalResults || []).some((item) => item.state === 'broken')
  process.exit(report.broken.length + report.anchors.length > 0 || externalBroken ? 1 : 0)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) main()

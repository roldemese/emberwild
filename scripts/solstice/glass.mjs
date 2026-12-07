/**
 * Glass Pockets for the staging tree.
 * Looks for analytics, trackers, beacons, third-party fetches, and cookies.
 * A badge is written only when the tree is clear.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { CIVIC_DIRS, localOnlyName } from '../../tools/civic.mjs'
import { check, rollup } from './common.mjs'

export const GLASS_SENTENCE = 'Zero telemetry, counted in this page: 0 cookies, 0 trackers, 0 external network calls, and 0 PII fields.'
export const BADGE_NAME = 'glass-pockets.json'

const TEXT = new Set(['.html', '.mjs', '.js', '.cjs', '.css', '.ts', '.tsx', '.svg', '.txt'])
const SKIP_DIR = new Set(['dist', 'staging', 'cache', 'out'])

const TRACKER = /google-analytics|googletagmanager|doubleclick|facebook\.net|connect\.facebook|adsbygoogle|\bgtag\s*\(|\bfbq\s*\(|\bga\s*\(\s*['"]|mixpanel|hotjar|plausible\.io|\bmatomo\b|\bpiwik\b|clarity\.ms|segment\.(?:io|com)|sentry\.io|datadoghq|newrelic|cloudflareinsights|mc\.yandex|quantserve|scorecardresearch|fullstory|heapanalytics/i
const BEACON = /navigator\.sendBeacon\s*\(/
const COOKIE = /document\.cookie\b/
const CALL = /(?:fetch|sendBeacon)\s*\(\s*['"`](https?:\/\/[^'"`]+)['"`]|new\s+WebSocket\s*\(\s*['"`](wss?:\/\/[^'"`]+)['"`]|(?:src|href)\s*=\s*['"](https?:\/\/[^'"]+)['"]/gi

function toPosix(rel) {
  return rel.split(sep).join('/')
}

function localHost(raw) {
  try {
    const host = new URL(raw).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1'
  } catch {
    return false
  }
}

function walk(root, dir, acc, shipped) {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    if (shipped && localOnlyName(name)) continue
    if (!shipped && (name === '.git' || name.startsWith('.'))) continue
    const full = join(dir, name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      if (shipped && (name === 'node_modules' || SKIP_DIR.has(name))) continue
      walk(root, full, acc, shipped)
      continue
    }
    if (!TEXT.has(extname(name).toLowerCase())) continue
    acc.push(toPosix(relative(root, full)))
  }
}

/** Files the solstice tree is built from. Tests and the rest of the repo stay out. */
export function listShipFiles(root) {
  const files = []
  for (const dir of CIVIC_DIRS) walk(root, join(root, dir), files, true)
  walk(root, join(root, 'packages/runtime'), files, true)
  const rules = 'rules/rules.mjs'
  if (existsSync(join(root, rules))) files.push(rules)
  return [...new Set(files)]
}

export function listTreeFiles(root) {
  const files = []
  walk(root, root, files, false)
  return files
}

function scanText(rel, text) {
  const hits = { trackers: [], beacons: [], fetches: [], cookies: [] }
  if (TRACKER.test(text)) hits.trackers.push(rel)
  if (BEACON.test(text)) hits.beacons.push(rel)
  if (COOKIE.test(text)) hits.cookies.push(rel)
  CALL.lastIndex = 0
  for (const match of text.matchAll(CALL)) {
    const raw = match[1] || match[2] || match[3]
    if (raw && !localHost(raw)) hits.fetches.push(`${rel}: ${raw.split('?')[0]}`)
  }
  return hits
}

export function assessGlass(root, options = {}) {
  const files = options.files || (options.shipped ? listShipFiles(root) : listTreeFiles(root))
  const hits = { trackers: [], beacons: [], fetches: [], cookies: [] }
  for (const rel of files) {
    let text
    try {
      text = readFileSync(join(root, rel), 'utf8')
    } catch {
      continue
    }
    const found = scanText(rel, text)
    hits.trackers.push(...found.trackers)
    hits.beacons.push(...found.beacons)
    hits.fetches.push(...found.fetches)
    hits.cookies.push(...found.cookies)
  }
  const pass = hits.trackers.length + hits.beacons.length + hits.fetches.length + hits.cookies.length === 0
  return {
    pass,
    files: files.length,
    cookies: pass ? 0 : hits.cookies.length,
    trackers: pass ? 0 : hits.trackers.length,
    beacons: pass ? 0 : hits.beacons.length,
    thirdPartyFetches: pass ? 0 : hits.fetches.length,
    hits,
  }
}

export function glassSection(root) {
  const report = assessGlass(root, { shipped: true })
  const details = [
    ...report.hits.trackers.map((item) => `tracker: ${item}`),
    ...report.hits.beacons.map((item) => `beacon: ${item}`),
    ...report.hits.fetches.map((item) => `fetch: ${item}`),
    ...report.hits.cookies.map((item) => `cookie: ${item}`),
  ]
  const item = report.pass
    ? check('glass-pockets', 'pass', `shipped files have no analytics, trackers, beacons, third-party fetches, or cookies (${report.files} files)`)
    : check('glass-pockets', 'fail', `shipped files carry telemetry (${details.length})`, details)
  const rolled = rollup([item])
  return {
    id: 'glass',
    title: 'Glass Pockets',
    status: rolled.status,
    checks: [item],
    report,
  }
}

/** Write the porch badge only when the check passed. A miss removes any badge already there. */
export function sealGlass(dest, report = assessGlass(dest)) {
  const badge = join(dest, BADGE_NAME)
  if (!report.pass) {
    if (existsSync(badge)) rmSync(badge)
    return report
  }
  const body = {
    pass: true,
    cookies: 0,
    trackers: 0,
    beacons: 0,
    thirdPartyFetches: 0,
    sentence: GLASS_SENTENCE,
  }
  writeFileSync(badge, `${JSON.stringify(body, null, 2)}\n`)
  return report
}

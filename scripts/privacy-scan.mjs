/**
 * Privacy scan for the public tree, before the Dec 21 publish.
 *
 * One command reads tracked text and, when the build exists, dist/.
 * It prints file:line and the rule. It does not print the matched text.
 *
 *   npm run privacy
 *   node scripts/privacy-scan.mjs
 *   node scripts/privacy-scan.mjs --root <fixture> --allow <file>
 *
 * Exit 0 when nothing matches. Exit 1 when a hit remains. Exit 2 on a bad argument.
 *
 * Redaction entries are the literals the chronicle redactor already withholds:
 * familiar names from estates/pets.json, further legal-name parts read from the
 * founding history, words whose SHA-256 is in WITHHELD_DIGESTS, and every line
 * of a REDACTIONS file (or an `export const REDACTIONS` list) when the tree has one.
 * There is no constant by that name in this tree; the withhold set is that list.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { digestOf, namePartsAfter, stripFormat, WITHHELD_DIGESTS } from '../chronicle-atlas/redact.mjs'
import { harmlessEmail, isVendor, listFiles, LOCKFILES, TEXT_EXT, toPosix } from './solstice/common.mjs'

export const RULES = Object.freeze(['email', 'social-handle', 'ip', 'personal-name', 'redaction'])
export const BUILD_DIR = 'dist'
const MAX_BYTES = 2 * 1024 * 1024

const REDACTION_FILES = Object.freeze(['REDACTIONS', 'REDACTIONS.txt', 'docs/REDACTIONS', 'docs/REDACTIONS.txt'])

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g
const IPV6_CANDIDATE = /(?<![0-9A-Za-z:])[0-9A-Fa-f:]{2,}(?![0-9A-Za-z:])/g
const CAP_WORD = /\p{Lu}[\p{L}'’-]*/gu

const SOCIAL_HOST = '(?:twitter\\.com|x\\.com|instagram\\.com|facebook\\.com|fb\\.com|tiktok\\.com|youtube\\.com|youtu\\.be|discord\\.com|discordapp\\.com|reddit\\.com|linkedin\\.com|bsky\\.app|threads\\.net|github\\.com|mastodon\\.social)'
const SOCIAL_URL = new RegExp(`(?:^|[^A-Za-z0-9.-])(?:https?:\\/\\/)?(?:www\\.)?${SOCIAL_HOST}\\/(@?[A-Za-z0-9_]{1,39})`, 'gi')
const SOCIAL_AT = /(?<![\w.])@([A-Za-z][A-Za-z0-9_]{1,30})(?![\w/.-])/g
const SOCIAL_PLATFORM = /(?<![\w])(?:twitter|instagram|facebook|tiktok|youtube|discord|reddit|linkedin|github|mastodon|bsky|threads):[A-Za-z0-9_][A-Za-z0-9_.-]{0,40}/gi

/** Site sections and code tags. A social handle is what is left. */
const NOT_PROFILE = new Set('hc docs doc share intent home login signup search settings explore about privacy help tos blog api jobs download watch features topics pricing security enterprise marketplace apps orgs sponsors collections events status i compose hashtag policies sitemap favicon issues pulls wiki actions releases tags commits blob tree raw assets notifications new organizations account session sessions auth oauth robots'.split(' '))
const AT_TAGS = new Set('media import font-face keyframes charset supports page namespace layer container scope starting-style property counter-style font bottom top left right viewport document host notice dev title author param returns return type typedef example deprecated see throws async private public readonly override template inheritdoc custom internal external license version since todo this class member callback event fires listens mixin interface implements augments extends hides enum constant kind summary description default ignore virtual abstract static constructor arg argument yields yield error exception tutorial requires exports module alias borrows lends mixes function'.split(/\s+/))

function escapeRe(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function unique(items) {
  const seen = new Set()
  const out = []
  for (const item of items) {
    if (seen.has(item)) continue
    seen.add(item)
    out.push(item)
  }
  return out
}

function wordPattern(words, flags) {
  const sorted = unique(words.map((word) => String(word).trim()).filter(Boolean)).sort((a, b) => b.length - a.length)
  if (!sorted.length) return null
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${sorted.map(escapeRe).join('|')})(?![\\p{L}\\p{N}_])`, flags)
}

/** The founding-history section, the only place a further legal-name part is read from. */
export function foundingText(customs) {
  const start = String(customs).search(/^## 0\. Founding history$/m)
  if (start < 0) return ''
  const rest = String(customs).slice(start)
  const next = rest.slice(1).search(/\n## /)
  return next < 0 ? rest : rest.slice(0, next + 1)
}

function readJson(root, rel) {
  return JSON.parse(readFileSync(join(root, rel), 'utf8').replace(/^\uFEFF/, ''))
}

function parseRedactionFile(text) {
  const entries = []
  for (const raw of String(text).split('\n')) {
    const line = raw.replace(/\r$/, '').trim()
    if (!line || line.startsWith('#')) continue
    entries.push(line)
  }
  return entries
}

function parseExportedRedactions(source) {
  const match = String(source).match(/^export const REDACTIONS = (?:Object\.freeze\()?\s*\[([\s\S]*?)\]/m)
  if (!match) return []
  const entries = []
  for (const found of match[1].matchAll(/'([^'\\]*)'|"([^"\\]*)"/g)) entries.push(found[1] ?? found[2])
  return entries.filter(Boolean)
}

function sourceList(root) {
  return listFiles(root).filter((rel) => {
    if (isVendor(rel) || LOCKFILES.has(rel.split('/').pop())) return false
    if (!TEXT_EXT.has(extname(rel).toLowerCase())) return false
    const full = join(root, rel)
    if (!existsSync(full)) return false
    const st = statSync(full)
    return st.isFile() && st.size <= MAX_BYTES
  })
}

/**
 * Personal names from the roll, and every redaction entry this tree withholds.
 * Familiar names stay case-sensitive, as the chronicle redactor matches them.
 * Further legal-name parts, a REDACTIONS file, and an exported REDACTIONS list
 * are matched without regard to case.
 */
export function loadRedactions(root) {
  const personalNames = []
  const sensitive = []
  const insensitive = []
  if (existsSync(join(root, 'content/seats.json'))) {
    const roll = readJson(root, 'content/seats.json')
    for (const seat of roll.seats || []) {
      if (typeof seat.townName === 'string' && seat.townName.trim()) personalNames.push(seat.townName.trim())
    }
  }
  if (existsSync(join(root, 'estates/pets.json'))) {
    const roster = readJson(root, 'estates/pets.json')
    for (const pet of roster.familiars || roster.pets || []) {
      const name = typeof pet?.name === 'string' ? pet.name.trim() : ''
      if (!name || name === name.toUpperCase()) continue
      sensitive.push(name)
    }
  }
  const names = unique(personalNames)
  if (names.length && existsSync(join(root, 'docs/world/CUSTOMS.md'))) {
    insensitive.push(...namePartsAfter(foundingText(readFileSync(join(root, 'docs/world/CUSTOMS.md'), 'utf8')), names))
  }
  for (const rel of REDACTION_FILES) {
    if (existsSync(join(root, rel))) insensitive.push(...parseRedactionFile(readFileSync(join(root, rel), 'utf8')))
  }
  for (const rel of sourceList(root)) {
    if (!rel.endsWith('.mjs') && !rel.endsWith('.js')) continue
    const text = readFileSync(join(root, rel), 'utf8')
    if (!text.includes('export const REDACTIONS')) continue
    insensitive.push(...parseExportedRedactions(text))
  }
  return {
    personalNames: names,
    sensitive: unique(sensitive),
    insensitive: unique(insensitive),
    digests: new Set(WITHHELD_DIGESTS),
  }
}

export function compileLists(lists) {
  return {
    ...lists,
    personalRe: wordPattern(lists.personalNames, 'iu'),
    sensitiveRe: wordPattern(lists.sensitive, 'u'),
    insensitiveRe: wordPattern(lists.insensitive, 'iu'),
  }
}

/** One exception per line: `path rule` or `path:line rule`. A rule of `*` allows every rule. */
export function parseAllowlist(text) {
  const known = new Set([...RULES, '*'])
  const entries = []
  for (const raw of String(text).split('\n')) {
    const line = raw.replace(/\r$/, '').trim()
    if (!line || line.startsWith('#')) continue
    const parts = line.split(/\s+/)
    if (parts.length !== 2) throw new Error(`allowlist: expected "path rule" on ${line}`)
    const [where, rule] = parts
    if (!known.has(rule)) throw new Error(`allowlist: unknown rule ${rule}`)
    let file = where
    let lineNo = null
    const marked = where.match(/^(.*):(\d+)$/)
    if (marked) {
      file = marked[1]
      lineNo = Number(marked[2])
    }
    file = toPosix(file)
    if (!file || file.startsWith('/') || file.split('/').includes('..')) throw new Error(`allowlist: ${line}`)
    entries.push({ file, line: lineNo, rule })
  }
  return entries
}

function allowed(hit, allow) {
  return allow.some((entry) => {
    const fileOk = entry.file === hit.file || (entry.file.endsWith('/') && hit.file.startsWith(entry.file))
    const lineOk = entry.line == null || entry.line === hit.line
    const ruleOk = entry.rule === '*' || entry.rule === hit.rule
    return fileOk && lineOk && ruleOk
  })
}

function anyMatch(re, text, accept) {
  const copy = new RegExp(re.source, re.flags)
  for (const match of text.matchAll(copy)) {
    if (accept(match)) return true
  }
  return false
}

function socialHit(text) {
  if (anyMatch(SOCIAL_URL, text, (match) => !NOT_PROFILE.has(match[1].replace(/^@/, '').toLowerCase()))) return true
  if (anyMatch(SOCIAL_AT, text, (match) => !AT_TAGS.has(match[1].toLowerCase()))) return true
  return anyMatch(SOCIAL_PLATFORM, text, () => true)
}

function ipv4Hit(token) {
  const parts = token.split('.')
  if (parts.some((part) => part.length > 1 && part.startsWith('0'))) return false
  if (parts.some((part) => Number(part) > 255)) return false
  const [a, b, c, d] = parts.map(Number)
  if (a === 127) return false
  if (a === 0 && b === 0 && c === 0 && d === 0) return false
  return true
}

function isIpv6(token) {
  if (!token.includes(':') || token.includes(':::') || !/\d/.test(token)) return false
  const lower = token.toLowerCase()
  if (lower === '::1' || lower === '::') return false
  const sides = token.split('::')
  if (sides.length > 2) return false
  const group = /^[0-9a-f]{1,4}$/i
  if (sides.length === 2) {
    const left = sides[0] === '' ? [] : sides[0].split(':')
    const right = sides[1] === '' ? [] : sides[1].split(':')
    const groups = left.concat(right)
    return groups.length > 0 && groups.length < 8 && groups.every((part) => group.test(part))
  }
  const groups = token.split(':')
  return groups.length === 8 && groups.every((part) => group.test(part))
}

function ipHit(text) {
  if (anyMatch(IPV4, text, (match) => ipv4Hit(match[0]))) return true
  return anyMatch(IPV6_CANDIDATE, text, (match) => isIpv6(match[0]))
}

function emailHit(text) {
  return anyMatch(EMAIL, text, (match) => !harmlessEmail(match[0]))
}

function digestHit(text, digests) {
  if (!digests.size) return false
  return anyMatch(CAP_WORD, text, (match) => digests.has(digestOf(match[0])))
}

/** Rules that match this one line. The matched text is not returned. */
export function rulesOnLine(line, lists) {
  const text = stripFormat(line)
  const found = []
  if (emailHit(text)) found.push('email')
  if (socialHit(text)) found.push('social-handle')
  if (ipHit(text)) found.push('ip')
  if (lists.personalRe && lists.personalRe.test(text)) found.push('personal-name')
  const entry = (lists.sensitiveRe && lists.sensitiveRe.test(text)) || (lists.insensitiveRe && lists.insensitiveRe.test(text))
  if (entry || digestHit(text, lists.digests)) found.push('redaction')
  return found
}

export function scanText(file, text, lists) {
  const hits = []
  const lines = String(text).split('\n')
  if (lines.length && lines[lines.length - 1] === '') lines.pop()
  for (let i = 0; i < lines.length; i += 1) {
    for (const rule of rulesOnLine(lines[i], lists)) hits.push({ file, line: i + 1, rule })
  }
  return hits
}

function walkBuild(root, dir) {
  const base = join(root, dir)
  if (!existsSync(base) || !statSync(base).isDirectory()) return []
  const acc = []
  const stack = [base]
  while (stack.length) {
    const current = stack.pop()
    for (const name of readdirSync(current)) {
      if (name === 'node_modules' || name === '.git') continue
      const full = join(current, name)
      const st = statSync(full)
      if (st.isDirectory()) stack.push(full)
      else if (st.isFile() && st.size <= MAX_BYTES && TEXT_EXT.has(extname(name).toLowerCase())) {
        acc.push(toPosix(relative(root, full).split(sep).join('/')))
      }
    }
  }
  return acc.sort()
}

function readAllow(root, allowPath) {
  const path = allowPath === undefined ? join(root, 'scripts/privacy.allow') : allowPath
  if (!path) return []
  if (!existsSync(path)) {
    if (allowPath) throw new Error(`allowlist not found: ${allowPath}`)
    return []
  }
  return parseAllowlist(readFileSync(path, 'utf8'))
}

export function scanPublicTree(root, options = {}) {
  const lists = compileLists(options.lists || loadRedactions(root))
  const allow = options.allow || readAllow(root, options.allowPath)
  const buildDir = options.buildDir || BUILD_DIR
  const buildPresent = existsSync(join(root, buildDir))
  const rels = [...sourceList(root)]
  if (buildPresent && !options.skipBuild) rels.push(...walkBuild(root, buildDir))
  const hits = []
  for (const rel of rels) {
    const full = join(root, rel)
    if (!existsSync(full)) continue
    hits.push(...scanText(rel, readFileSync(full, 'utf8'), lists))
  }
  const kept = hits.filter((hit) => !allowed(hit, allow))
  kept.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line || RULES.indexOf(a.rule) - RULES.indexOf(b.rule)))
  return { hits: kept, buildPresent, buildDir }
}

export function formatReport(hits) {
  const lines = hits.map((hit) => `${hit.file}:${hit.line} ${hit.rule}`)
  lines.push(hits.length ? `privacy scan: ${hits.length} ${hits.length === 1 ? 'hit' : 'hits'}` : 'privacy scan: no hits')
  return `${lines.join('\n')}\n`
}

export function parseArgs(argv) {
  const args = { root: null, allow: undefined, buildDir: null }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--root' || token === '--allow' || token === '--build') {
      const value = argv[i + 1]
      if (!value) throw new Error(`missing value for ${token}`)
      if (token === '--root') args.root = value
      else if (token === '--allow') args.allow = value
      else args.buildDir = value
      i += 1
    } else if (token.startsWith('--root=')) args.root = token.slice('--root='.length)
    else if (token.startsWith('--allow=')) args.allow = token.slice('--allow='.length)
    else if (token.startsWith('--build=')) args.buildDir = token.slice('--build='.length)
    else throw new Error(`unknown argument ${token}`)
  }
  return args
}

export function defaultRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  let result
  try {
    result = scanPublicTree(args.root || defaultRoot(), {
      allowPath: args.allow,
      buildDir: args.buildDir || BUILD_DIR,
    })
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  process.stdout.write(formatReport(result.hits))
  if (!result.buildPresent) process.stderr.write(`privacy scan: ${result.buildDir}/ is not in this tree\n`)
  process.exit(result.hits.length ? 1 : 0)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) main()

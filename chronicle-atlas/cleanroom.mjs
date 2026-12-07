/**
 * The clean-room gate.
 *
 * It answers one question before anything is written: did private matter get
 * into this build. It checks what was read (only listed, tracked, open-shelf
 * files) and what is about to be written (no name, no contact detail, no
 * secret, no private path, no outside address).
 *
 * A finding names a check and a file. It never repeats the text that matched.
 * No name is written in this file. The lists are read from the shelf each run.
 */
import { execFileSync } from 'node:child_process'
import { digestOf, stripFormat, WITHHELD_DIGESTS } from './redact.mjs'
import { isListed } from './shelf.mjs'

const EDGE_BEFORE = '(?<![\\p{L}\\p{N}_])'
const EDGE_AFTER = '(?![\\p{L}\\p{N}_])'

const MAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const PHONE = /(?:\(\d{3}\)[\s.-]*\d{3}|\b\d{3}[\s.-]\d{3})[\s.-]\d{4}\b|\+\d[\d\s()-]{8,}\d/
const STREET = /\b\d{1,6}\s+\p{L}+(?:\s+\p{L}+)?\s+(?:Street|Avenue|Ave|Road|Boulevard|Blvd|Lane|Drive)\b/u
const ZONE_CITY = /\b(?:Africa|America|Antarctica|Asia|Atlantic|Australia|Europe|Indian|Pacific)\/[A-Z][A-Za-z_]+/
const OUTSIDE_ADDRESS = /\bhttps?:\/\/|\b(?:src|href|action|poster)\s*=\s*["']\/\/|\burl\(\s*["']?\/\//i
const LEGAL_FIELD = new RegExp(`\\b(?:${[`legal${'Name'}`, `family${'Name'}`, `family ${'name'}`].join('|')})\\b`)

const SECRETS = [
  /\bAKIA(?![A-Z0-9]*EXAMPLE)[0-9A-Z]{16}\b/,
  /-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----/,
  /\bghp_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /\bsk_live_[A-Za-z0-9]{8,}\b/,
]

function escapeRe(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function homePathPattern() {
  const roots = [`${'/'}${'Users'}${'/'}`, `${'/'}${'home'}${'/'}`, `${'~'}${'/'}`, `${'[A-Za-z]:'}${'\\\\Users\\\\'}`]
  const escaped = [escapeRe(roots[0]), escapeRe(roots[1]), escapeRe(roots[2]), roots[3]]
  return new RegExp(`(?:^|[\\s\`'"(=:])(?:${escaped.join('|')})`, 'm')
}

function sealedPathPattern() {
  const shelf = `${'sealed-'}${'shelf'}`
  return new RegExp(`${escapeRe(shelf)}[/\\\\]`, 'i')
}

function trailerPattern() {
  return new RegExp(`^[ \\t]*${['co', 'authored', 'by'].join('-')}\\s*:`, 'im')
}

function wordPattern(words, flags) {
  if (!words.length) return null
  const sorted = [...words].sort((a, b) => b.length - a.length)
  return new RegExp(`${EDGE_BEFORE}(?:${sorted.map(escapeRe).join('|')})${EDGE_AFTER}`, flags)
}

/** The names this build must never carry, as the gate holds them. */
export function denyList({ beingNames = [], nameParts = [], petNames = [], withheldDigests = WITHHELD_DIGESTS } = {}) {
  return {
    beings: wordPattern(beingNames, 'iu'),
    parts: wordPattern(nameParts, 'iu'),
    pets: wordPattern(petNames, 'u'),
    familiars: wordPattern(petNames, 'u'),
    digests: new Set(withheldDigests),
    counts: { beings: beingNames.length, parts: nameParts.length, pets: petNames.length, familiars: petNames.length, withheld: withheldDigests.length },
  }
}

function carriesWithheld(text, digests) {
  if (!digests.size) return false
  for (const match of text.matchAll(/\p{Lu}[\p{L}'’-]*/gu)) {
    if (digests.has(digestOf(match[0]))) return true
  }
  return false
}

export const OUTPUT_CHECKS = Object.freeze([
  { id: 'no-being-name', says: 'no being on the roll is named', test: (text, deny) => Boolean(deny.beings && deny.beings.test(text)) },
  { id: 'no-legal-name', says: 'no part of a legal name is carried', test: (text, deny) => Boolean(deny.parts && deny.parts.test(text)) || LEGAL_FIELD.test(text) },
  { id: 'no-pet-name', says: 'no pet or familiar is named', test: (text, deny) => Boolean((deny.pets && deny.pets.test(text)) || (deny.familiars && deny.familiars.test(text))) },
  { id: 'no-withheld-name', says: 'no other withheld name is carried', test: (text, deny) => carriesWithheld(text, deny.digests) },
  { id: 'no-mail', says: 'no mail address', test: (text) => MAIL.test(text) },
  { id: 'no-phone', says: 'no phone pattern', test: (text) => PHONE.test(text) },
  { id: 'no-street', says: 'no street pattern', test: (text) => STREET.test(text) },
  { id: 'no-zone-city', says: 'no place name from a zone database', test: (text) => ZONE_CITY.test(text) },
  { id: 'no-secret', says: 'no secret pattern', test: (text) => SECRETS.some((re) => re.test(text)) },
  { id: 'no-home-path', says: 'no home-directory path', test: (text) => homePathPattern().test(text) },
  { id: 'no-sealed-path', says: 'no sealed-shelf path', test: (text) => sealedPathPattern().test(text) },
  { id: 'no-trailer', says: 'no co-author trailer', test: (text) => trailerPattern().test(text) },
  { id: 'no-outside-address', says: 'no address outside this folder', test: (text) => OUTSIDE_ADDRESS.test(text) },
])

/** Which output checks a text fails. Check ids only. */
export function scanOutput(text, deny) {
  const folded = stripFormat(text)
  return OUTPUT_CHECKS.filter((check) => check.test(folded, deny)).map((check) => check.id)
}

function trackedFiles(root) {
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const real = execFileSync('git', ['rev-parse', '--show-prefix'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (!top || real !== '') return null
    const out = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })
    return new Set(out.split('\0').filter(Boolean))
  } catch {
    return null
  }
}

function row(id, says, problems) {
  return { id, status: problems.length ? 'fail' : 'pass', says, details: problems }
}

/**
 * The gate.
 *   root      the repository root that was read
 *   manifest  what the shelf says it read
 *   outputs   [{ path, text }] about to be written
 *   deny      from denyList()
 *   withheldPassages  source passages that must not be carried, such as the founding history
 */
export function gate({ root, manifest, outputs, deny, withheldPassages = [] }) {
  const checks = []

  const unlisted = manifest.files.filter((file) => !isListed(file.path))
  checks.push(row('inputs-listed', 'every file read is on the list this build may read', unlisted.map((file) => `${file.path}: not on the list`)))

  const tracked = root ? trackedFiles(root) : null
  const untracked = tracked ? manifest.files.filter((file) => !tracked.has(file.path)) : []
  checks.push(row('inputs-tracked', 'every file read is tracked in the repository, when the shelf is a git checkout', untracked.map((file) => `${file.path}: not tracked`)))

  const carried = []
  for (const output of outputs) {
    for (const passage of withheldPassages) {
      if (passage.length >= 24 && output.text.includes(passage)) {
        carried.push(`${output.path}: a withheld passage`)
        break
      }
    }
  }
  checks.push(row('no-withheld-passage', 'the founding history is not carried', carried))

  for (const check of OUTPUT_CHECKS) {
    const problems = outputs.filter((output) => check.test(stripFormat(output.text), deny)).map((output) => `${output.path}: ${check.id}`)
    checks.push(row(check.id, check.says, problems))
  }

  const failed = checks.filter((check) => check.status === 'fail')
  return { status: failed.length ? 'FAIL' : 'PASS', exitCode: failed.length ? 1 : 0, checks }
}

/** The part of a report that is the same on every machine, for printing in the folio. */
export function attest(report) {
  return {
    status: report.status,
    checks: report.checks.map((check) => ({ id: check.id, status: check.status, says: check.says })),
  }
}

export function formatReport(report) {
  const lines = ['Chronicle clean-room gate', `status: ${report.status}`, '']
  for (const check of report.checks) {
    lines.push(`  ${check.status.toUpperCase()}  ${check.says}`)
    for (const detail of check.details.slice(0, 12)) lines.push(`        ${detail}`)
    if (check.details.length > 12) lines.push(`        … ${check.details.length - 12} more`)
  }
  lines.push('', `exit ${report.exitCode}`)
  return lines.join('\n')
}

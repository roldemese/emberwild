/**
 * The public-tree privacy scan, carried on the pre-flight scorecard.
 *
 * Enforced on new hits only. A hit fails the preflight when it sits on a line
 * added since the merge base of HEAD with PRIVACY_BASE (the pull request's base
 * commit in CI), or else with origin/main or main. Hits already on the base are
 * counted and do not fail. A tree outside git has no base, so every hit counts.
 * Setting PRIVACY_ENFORCED to false turns a new hit back into a warning.
 */
import { execFileSync } from 'node:child_process'
import { RULES, scanPublicTree } from '../privacy-scan.mjs'
import { check, gitTop, rollup } from './common.mjs'

export const PRIVACY_ENFORCED = true
export const BASE_REFS = Object.freeze(['origin/main', 'main'])

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}

/** The commit new hits are measured from, or null when the tree is not a git checkout. */
export function resolveBase(root, options = {}) {
  if (!gitTop(root)) return null
  const asked = options.privacyBase ?? process.env.PRIVACY_BASE
  if (asked) return { ref: asked, commit: git(root, ['merge-base', 'HEAD', asked]).trim() }
  for (const ref of BASE_REFS) {
    try {
      return { ref, commit: git(root, ['merge-base', 'HEAD', ref]).trim() }
    } catch {
      // try the next ref
    }
  }
  return { ref: 'HEAD', commit: git(root, ['rev-parse', '--verify', 'HEAD^{commit}']).trim() }
}

function unquote(path) {
  if (!path.startsWith('"')) return path
  return JSON.parse(path)
}

/** file -> set of line numbers added in the working tree since the base commit. */
export function parseAddedLines(diff) {
  const added = new Map()
  let file = null
  for (const line of String(diff).split('\n')) {
    if (line.startsWith('+++ ')) {
      const target = unquote(line.slice(4))
      file = target === '/dev/null' ? null : target.replace(/^b\//, '')
      continue
    }
    const hunk = file && line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/)
    if (!hunk) continue
    const start = Number(hunk[1])
    const count = hunk[2] === undefined ? 1 : Number(hunk[2])
    if (!added.has(file)) added.set(file, new Set())
    for (let n = start; n < start + count; n += 1) added.get(file).add(n)
  }
  return added
}

export function addedLines(root, commit) {
  return parseAddedLines(git(root, ['-c', 'core.quotePath=false', 'diff', '-U0', '--no-color', '--no-ext-diff', '--relative', commit, '--']))
}

/** Split scan hits into those on added lines and those already on the base. */
export function splitHits(hits, added) {
  if (!added) return { fresh: hits, existing: [] }
  const fresh = []
  const existing = []
  for (const hit of hits) (added.get(hit.file)?.has(hit.line) ? fresh : existing).push(hit)
  return { fresh, existing }
}

function byRule(hits) {
  const counts = Object.fromEntries(RULES.map((rule) => [rule, 0]))
  for (const hit of hits) counts[hit.rule] += 1
  return counts
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function privacySection(root, options = {}) {
  const enforced = options.privacyEnforced ?? PRIVACY_ENFORCED
  const mode = enforced ? 'enforced on new hits' : 'report only'
  const miss = enforced ? 'fail' : 'warn'
  let item
  try {
    const base = resolveBase(root, options)
    const added = base ? addedLines(root, base.commit) : null
    const result = scanPublicTree(root, options.privacy || {})
    const { fresh, existing } = splitHits(result.hits, added)
    const counts = byRule(fresh)
    const where = result.buildPresent ? `tracked text and ${result.buildDir}/` : `tracked text; ${result.buildDir}/ not built`
    const since = base ? `lines added since ${base.ref} (${base.commit.slice(0, 7)})` : 'every line, no git base'
    const kept = base ? `; ${plural(existing.length, 'existing hit')} not enforced` : ''
    item = fresh.length
      ? check(
          'privacy-scan',
          miss,
          `${plural(fresh.length, 'new privacy hit')} on ${since} (${RULES.map((rule) => `${rule} ${counts[rule]}`).join(', ')}${kept}; ${where}; ${mode})`,
          fresh.map((hit) => `${hit.file}:${hit.line} ${hit.rule}`),
        )
      : check('privacy-scan', 'pass', `no new privacy hit on ${since}${kept}; ${where}; ${mode}`)
  } catch (error) {
    item = check('privacy-scan', miss, `privacy scan did not run (${mode})`, [error.message])
  }
  const rolled = rollup([item])
  return {
    id: 'privacy',
    title: 'Public-tree privacy scan',
    status: rolled.status,
    checks: [item],
  }
}

/**
 * Checks that used to live only as agent-facing prose.
 * A fixture tree that does not carry these files passes.
 * This does not relax the privacy scan or the draft-only rule.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { check, rollup } from './common.mjs'

/** cursor/<descriptive-name>-<suffix>, lowercase, at least one hyphen. */
export const CURSOR_BRANCH = /^cursor\/[a-z0-9]+(?:-[a-z0-9]+)+$/

const POLICY = Object.freeze([
  ['draft-only', /Draft pull requests only/],
  ['owner-authorized', /owner-authorized/],
  ['standing-permission', /Arutha standing permission/],
  ['not-free-merge', /not a license for bots to merge freely/],
  ['privacy-categories', /job, union, SSA, family, bank, health, vault, private glyphs, and sealed D-1/],
])

export function testScriptGlobs(packageJson) {
  const script = packageJson?.scripts?.test
  if (typeof script !== 'string') return []
  const match = script.match(/node --test\s+([^&]+)/)
  if (!match) return []
  return match[1].trim().split(/\s+/).filter(Boolean)
}

export function globCovers(pattern, file) {
  if (!pattern.includes('*')) return pattern === file
  const body = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')
  return new RegExp(`^${body}$`).test(file)
}

export function uncoveredTests(files, globs) {
  return files.filter((file) => {
    if (!file.endsWith('.test.mjs')) return false
    if (file.startsWith('leaf/mint/lib/')) return false
    return !globs.some((pattern) => globCovers(pattern, file))
  })
}

export function checkTestManifest(files, packageText) {
  if (packageText == null) return check('test-manifest', 'pass', 'no package.json in this tree')
  let pkg
  try {
    pkg = JSON.parse(packageText)
  } catch {
    return check('test-manifest', 'fail', 'package.json is not JSON')
  }
  const globs = testScriptGlobs(pkg)
  if (!globs.length) return check('test-manifest', 'pass', 'no node --test list in this tree')
  const missing = uncoveredTests(files, globs)
  if (missing.length) {
    return check('test-manifest', 'fail', `tracked tests are missing from npm test (${missing.length})`, missing)
  }
  const counted = files.filter((file) => file.endsWith('.test.mjs') && !file.startsWith('leaf/mint/lib/')).length
  return check('test-manifest', 'pass', `every tracked test file is on the npm test list (${counted})`)
}

export function checkCursorBranch(ref) {
  if (!ref) return check('cursor-branch', 'pass', 'no pull-request branch in the environment')
  if (!ref.startsWith('cursor/')) {
    return check('cursor-branch', 'pass', 'branch is not a cursor/ name, so the bot pattern is not applied')
  }
  if (!CURSOR_BRANCH.test(ref)) {
    return check('cursor-branch', 'fail', 'a cursor/ branch must be lowercase cursor/<descriptive-name>-<suffix>', [ref])
  }
  return check('cursor-branch', 'pass', 'cursor/ branch name matches the bot pattern')
}

export function checkPolicyText(text) {
  if (text == null) return check('draft-and-privacy', 'pass', 'contributor guide not in this tree')
  const missing = POLICY.filter(([, re]) => !re.test(text)).map(([id]) => id)
  if (missing.length) {
    return check('draft-and-privacy', 'fail', 'the contributor guide dropped a rule the check holds', missing)
  }
  return check('draft-and-privacy', 'pass', 'draft-only, owner-authorized merge, and the privacy categories are still in the contributor guide')
}

export function checkArchitectureFlags(text) {
  if (text == null) return check('architecture-flags', 'pass', 'architecture.md not in this tree')
  if (/familiars` switch[\s\S]{0,80}is off/.test(text)) {
    return check('architecture-flags', 'fail', 'architecture.md restates the familiars switch as off', ['docs/architecture.md'])
  }
  return check('architecture-flags', 'pass', 'architecture.md does not restate the familiars switch as off')
}

function readRel(root, files, rel) {
  if (Array.isArray(files) && !files.includes(rel)) return null
  const full = join(root, rel)
  if (!existsSync(full)) return null
  return readFileSync(full, 'utf8')
}

export function checkAgentSurface(root, files, options = {}) {
  const ref = options.branchRef === undefined ? process.env.GITHUB_HEAD_REF : options.branchRef
  const checks = [
    checkTestManifest(files || [], readRel(root, files, 'package.json')),
    checkCursorBranch(ref || ''),
    checkPolicyText(readRel(root, files, 'CONTRIBUTING.md')),
    checkArchitectureFlags(readRel(root, files, 'docs/architecture.md')),
  ]
  const rolled = rollup(checks)
  return {
    id: 'agent-surface',
    title: 'Agent-facing checks',
    status: rolled.status,
    checks,
  }
}

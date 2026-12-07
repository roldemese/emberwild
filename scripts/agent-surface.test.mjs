import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  checkAgentSurface,
  checkArchitectureFlags,
  checkCursorBranch,
  checkPolicyText,
  checkTestManifest,
  uncoveredTests,
} from './solstice/agent-surface.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('a test file left off npm test fails, and a vendored test does not', () => {
  const pkg = JSON.stringify({ scripts: { test: 'node --test tools/test/*.test.mjs' } })
  const files = ['tools/test/a11y.test.mjs', 'council/ballot-diff.test.mjs', 'leaf/mint/lib/forge-std/test/x.test.mjs']
  const failed = checkTestManifest(files, pkg)
  assert.equal(failed.status, 'fail')
  assert.deepEqual(failed.details, ['council/ballot-diff.test.mjs'])
  assert.deepEqual(uncoveredTests(['leaf/mint/lib/forge-std/test/x.test.mjs'], ['tools/test/*.test.mjs']), [])
  assert.equal(checkTestManifest([], null).status, 'pass')
  assert.equal(checkTestManifest(files, '{').status, 'fail')
})

test('cursor branch names are checked only when they use that prefix', () => {
  assert.equal(checkCursorBranch('').status, 'pass')
  assert.equal(checkCursorBranch('main').status, 'pass')
  assert.equal(checkCursorBranch('cursor/agent-prose-checks-9c11').status, 'pass')
  assert.equal(checkCursorBranch('cursor/NoCaps').status, 'fail')
  assert.equal(checkCursorBranch('cursor/one').status, 'fail')
})

test('the contributor guide cannot drop draft-only, the owner-authorized merge, or the privacy categories', () => {
  const guide = readFileSync(join(root, 'CONTRIBUTING.md'), 'utf8')
  assert.equal(checkPolicyText(guide).status, 'pass')
  assert.equal(checkPolicyText(null).status, 'pass')
  const dropped = checkPolicyText(guide.replace('Draft pull requests only', 'Pull requests are welcome'))
  assert.equal(dropped.status, 'fail')
  assert.deepEqual(dropped.details, ['draft-only'])
})

test('architecture.md may not claim the familiars switch is off', () => {
  const page = readFileSync(join(root, 'docs/architecture.md'), 'utf8')
  assert.equal(checkArchitectureFlags(page).status, 'pass')
  assert.equal(page.includes('PUBLIC_CAPACITY'), true)
  const stale = 'The `familiars` switch in `council/flags.json` is off, with every other switch.'
  assert.equal(checkArchitectureFlags(stale).status, 'fail')
})

test('a fixture tree with none of these files passes the section', () => {
  const section = checkAgentSurface(root, [], { branchRef: '' })
  assert.equal(section.status, 'pass')
  assert.equal(section.checks.every((item) => item.status === 'pass'), true)
})

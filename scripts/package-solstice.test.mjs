import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { copyCivic, copyStaging, localOnlyName } from '../tools/civic.mjs'
import { GATES, scoreClean, stageSolstice } from './package-solstice.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('a local-only name is left out of the civic copy', () => {
  assert.equal(localOnlyName('index.html'), false)
  assert.equal(localOnlyName('notes.bak'), true)
  assert.equal(localOnlyName('draft~'), true)
  assert.equal(localOnlyName('.DS_Store'), true)
  assert.equal(localOnlyName('run.log'), true)
  assert.equal(localOnlyName('page.test.mjs'), true)
  assert.equal(localOnlyName('test.mjs'), true)
  assert.equal(localOnlyName('node_modules'), true)
  const dir = mkdtempSync(join(tmpdir(), 'ember-civic-'))
  const dest = join(dir, 'out')
  try {
    mkdirSync(join(dir, 'welcome-book'), { recursive: true })
    writeFileSync(join(dir, 'welcome-book/index.html'), '<p>Welcome</p>\n')
    writeFileSync(join(dir, 'welcome-book/index.html.bak'), 'old\n')
    writeFileSync(join(dir, 'welcome-book/scratch.log'), 'log\n')
    mkdirSync(join(dir, 'rules'), { recursive: true })
    writeFileSync(join(dir, 'rules/rules.mjs'), 'export const RULES = []\n')
    copyCivic(dir, dest)
    assert.equal(readFileSync(join(dest, 'welcome-book/index.html'), 'utf8').includes('Welcome'), true)
    assert.equal(exists(join(dest, 'welcome-book/index.html.bak')), false)
    assert.equal(exists(join(dest, 'welcome-book/scratch.log')), false)
    assert.equal(readFileSync(join(dest, 'rules/rules.mjs'), 'utf8').includes('RULES'), true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the packager runs the gates in order and does not rewrite a commit', () => {
  const source = readFileSync(join(root, 'scripts/package-solstice.mjs'), 'utf8')
  const labels = GATES.map((gate) => gate.label)
  assert.deepEqual(labels, ['preflight', 'verify:chronicle', 'drill', 'stress', 'test', 'build'])
  assert.equal(/\bgit\s+(commit|rebase|filter-branch|reset)\b/.test(source), false)
  assert.equal(source.includes('not published'), true)
  assert.deepEqual(scoreClean('preflight', '0 fail, 0 warn, 13 pass\n'), [])
  assert.deepEqual(scoreClean('preflight', '0 fail, 2 warn, 11 pass\n'), ['preflight: 0 fail, 2 warn, 11 pass'])
  assert.deepEqual(scoreClean('verify', 'SCORE             PASS  6 pass, 0 warn, 0 fail\n'), [])
  assert.equal(scoreClean('verify', 'SCORE             WARN  4 pass, 2 warn, 0 fail\n').length, 1)
})

test('a built world stages without a backup file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ember-stage-'))
  const dist = join(dir, 'dist')
  const staged = join(dir, 'staging')
  try {
    mkdirSync(join(dist, 'welcome-book'), { recursive: true })
    writeFileSync(join(dist, 'index.html'), '<title>Emberwild</title>\n')
    writeFileSync(join(dist, 'porch.html'), '<h1>The porch</h1>\n')
    writeFileSync(join(dist, 'welcome-book/index.html'), '<p>book</p>\n')
    writeFileSync(join(dist, 'welcome-book/old.html.bak'), 'nope\n')
    stageSolstice(dist, staged)
    const note = readFileSync(join(staged, 'PACKAGE.txt'), 'utf8')
    assert.match(note, /Not published/)
    assert.match(note, /Leaf stays at 0/)
    assert.equal(readFileSync(join(staged, 'porch.html'), 'utf8').includes('The porch'), true)
    assert.equal(exists(join(staged, 'welcome-book/old.html.bak')), false)
    const again = mkdtempSync(join(tmpdir(), 'ember-stage-copy-'))
    try {
      copyStaging(dist, again)
      assert.equal(exists(join(again, 'welcome-book/old.html.bak')), false)
    } finally {
      rmSync(again, { recursive: true, force: true })
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the porch, the view, and the plain path name the same door', () => {
  const porch = readFileSync(join(root, 'packages/runtime/porch.html'), 'utf8')
  const view = readFileSync(join(root, 'packages/runtime/index.html'), 'utf8')
  const plain = readFileSync(join(root, 'packages/runtime/plain.html'), 'utf8')
  const assemble = readFileSync(join(root, 'tools/assemble-dist.mjs'), 'utf8')
  for (const href of [
    '/welcome-book/index.html',
    '/welcome-book/index.html#acts',
    '/verifier/lantern-glass.html',
    '/atlas/index.html',
  ]) {
    assert.equal(porch.includes(href), true, href)
    assert.equal(view.includes(href), true, href)
    assert.equal(plain.includes(href), true, href)
  }
  assert.match(porch, /id="ewt"/)
  assert.match(porch, /\/gatekeeper\/clock\.mjs/)
  assert.match(assemble, /porch\.html/)
  assert.match(assemble, /copyCivic/)
  assert.equal(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(porch), false)
})

function exists(path) {
  try {
    readFileSync(path)
    return true
  } catch {
    return false
  }
}

test('open: whether the staged tree may be published', {
  skip: 'The Keeper has not ruled whether a staged solstice tree may be published. The packager writes staging/solstice and does not publish it.',
}, () => {})

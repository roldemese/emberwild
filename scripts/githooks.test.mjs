import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { parseArgs } from './solstice-preflight.mjs'
import { parseBaselineShas, readCommits, scanCommitHygiene } from './solstice/hygiene.mjs'
import { newHistoryFindings, stripCoAuthoredBy } from './push-gate.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const commitMsg = join(repoRoot, '.githooks/commit-msg')
const prePush = join(repoRoot, '.githooks/pre-push')

function git(dir, args) {
  const run = spawnSync('git', [
    '-c', 'user.name=Fixture Keeper',
    '-c', 'user.email=fixture@example.com',
    '-c', 'commit.gpgsign=false',
    '-c', 'core.hooksPath=/dev/null',
    ...args,
  ], { cwd: dir, encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  return run.stdout.trim()
}

test('a Co-authored-by trailer is stripped and other trailers stay', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hook-msg-'))
  const file = join(dir, 'COMMIT_EDITMSG')
  const message = [
    'Land the gate',
    '',
    'Co-authored-by: Someone <someone@example.com>',
    'co-authored-by: Other <other@users.noreply.github.com>',
    'Signed-off-by: Fixture Keeper <fixture@example.com>',
    '',
  ].join('\n')
  writeFileSync(file, message)
  const run = spawnSync(commitMsg, [file], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  const saved = readFileSync(file, 'utf8')
  assert.equal(/co-authored-by/i.test(saved), false)
  assert.match(saved, /^Land the gate/)
  assert.match(saved, /Signed-off-by: Fixture Keeper <fixture@example.com>/)
  assert.equal(stripCoAuthoredBy(message), saved)
  rmSync(dir, { recursive: true, force: true })
})

test('history in the push range ignores the recorded baseline and flags a new trailer', () => {
  const baseline = readFileSync(join(repoRoot, '.githooks/MAIN_PUSH_BASELINE.md'), 'utf8')
  const shas = parseBaselineShas(baseline)
  assert.equal(shas.length, 4)
  assert.match(baseline, /Dec 5, 2026/)
  assert.match(baseline, /Dec 21, 2026 publish/)
  const known = shas[0]
  const fresh = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
  const commits = [
    { hash: known, date: '2026-12-05T00:00:00Z', authorEmail: 'fixture@example.com', committerEmail: 'fixture@example.com', body: 'Co-authored-by: A <a@example.com>' },
    { hash: fresh, date: '2026-12-05T00:00:00Z', authorEmail: 'fixture@example.com', committerEmail: 'fixture@example.com', body: 'Co-authored-by: B <b@example.com>' },
  ]
  const allowed = scanCommitHygiene(commits, new Set(shas))
  assert.equal(allowed.trailers.length, 1)
  assert.match(allowed.trailers[0], /^aaaaaaa:/)
  const findings = [
    { hash: known, file: 'CHANGELOG.md', kind: 'rewritten' },
    { hash: fresh, file: 'CHANGELOG.md', kind: 'rewritten' },
  ]
  const range = new Set([known, fresh])
  assert.deepEqual(newHistoryFindings(findings, range, new Set(shas)).map((item) => item.hash), [fresh])
  assert.equal(parseArgs(['--commits', 'abc..def', '--accept-baseline', '.githooks/MAIN_PUSH_BASELINE.md']).commitRange, 'abc..def')
})

function repoWithHook() {
  const dir = mkdtempSync(join(tmpdir(), 'hook-push-'))
  const bin = join(dir, 'bin')
  const hooks = join(dir, '.githooks')
  mkdirSync(bin)
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  mkdirSync(hooks)
  writeFileSync(join(bin, 'npm'), '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$NPM_LOG"\nexit "${NPM_EXIT:-0}"\n')
  chmodSync(join(bin, 'npm'), 0o755)
  writeFileSync(join(dir, 'scripts/push-gate.mjs'), 'process.exit(0)\n')
  writeFileSync(join(hooks, 'pre-push'), readFileSync(prePush))
  chmodSync(join(hooks, 'pre-push'), 0o755)
  git(dir, ['init', '-q', '-b', 'main'])
  writeFileSync(join(dir, 'note.txt'), 'A clean note.\n')
  git(dir, ['add', 'note.txt'])
  git(dir, ['commit', '-q', '-m', 'Open the gate'])
  git(dir, ['config', 'core.hooksPath', '.githooks'])
  const bare = join(dir, 'remote.git')
  git(dir, ['init', '-q', '--bare', bare])
  git(dir, ['remote', 'add', 'origin', bare])
  return { dir, bare }
}

function push(dir, ref, env) {
  return spawnSync('git', [
    '-c', 'commit.gpgsign=false',
    'push', 'origin', `HEAD:${ref}`,
  ], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, ...env, NPM_LOG: join(dir, 'npm.log') },
  })
}

test('a push to main with a new failing commit is refused, and a clean push passes', () => {
  const failing = repoWithHook()
  try {
    const refused = push(failing.dir, 'main', { NPM_EXIT: '1', PATH: `${join(failing.dir, 'bin')}:${process.env.PATH}` })
    assert.notEqual(refused.status, 0)
    assert.match(refused.stderr, /pre-push: preflight failed/)
    const log = readFileSync(join(failing.dir, 'npm.log'), 'utf8')
    assert.match(log, /preflight -- --commits [0-9a-f]{40} --accept-baseline /)
  } finally {
    rmSync(failing.dir, { recursive: true, force: true })
  }

  const clean = repoWithHook()
  try {
    const path = `${join(clean.dir, 'bin')}:${process.env.PATH}`
    const passed = push(clean.dir, 'main', { NPM_EXIT: '0', PATH: path })
    assert.equal(passed.status, 0, passed.stderr)
    const other = push(clean.dir, 'topic', { NPM_EXIT: '1', PATH: path })
    assert.equal(other.status, 0, other.stderr)
    const calls = readFileSync(join(clean.dir, 'npm.log'), 'utf8').trim().split('\n')
    assert.equal(calls.length, 2)
    assert.match(calls[0], /^run preflight -- --commits /)
    assert.equal(calls[1], 'run privacy')
  } finally {
    rmSync(clean.dir, { recursive: true, force: true })
  }
})

test('a commit range reads only the commits being pushed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hook-range-'))
  try {
    git(dir, ['init', '-q', '-b', 'main'])
    writeFileSync(join(dir, 'note.txt'), 'One.\n')
    git(dir, ['add', 'note.txt'])
    git(dir, ['commit', '-q', '-m', 'First'])
    const first = git(dir, ['rev-parse', 'HEAD'])
    writeFileSync(join(dir, 'note.txt'), 'Two.\n')
    git(dir, ['add', 'note.txt'])
    git(dir, ['commit', '-q', '-m', 'Second\n\nCo-authored-by: B <b@example.com>'])
    const second = git(dir, ['rev-parse', 'HEAD'])
    const pushed = readCommits(dir, `${first}..${second}`)
    assert.deepEqual(pushed.map((commit) => commit.hash), [second])
    assert.equal(scanCommitHygiene(pushed, new Set()).trailers.length, 1)
    assert.equal(scanCommitHygiene(pushed, new Set([second])).trailers.length, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

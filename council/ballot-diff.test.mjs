import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { readDraft, renderDiff } from './ballot-diff.mjs'

const cli = fileURLToPath(new URL('./ballot-diff.mjs', import.meta.url))
const slate = 'council/proposals/2026-11-25/SLATE.md'
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#13': '\r' }

function render(before, after) {
  return renderDiff(
    { text: before, line: 12, label: 'Before <&>' },
    { text: after, line: 32, label: 'After <&>' },
  )
}

function selectedText(html) {
  const columns = ['', '']
  for (const [, row] of html.matchAll(/<tr>(<td[\s\S]*?)<\/tr>/g)) {
    let side = 0
    for (const [, cell] of row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)) {
      const content = /<div class="draft">([\s\S]*)<\/div>$/.exec(cell)?.[1] ?? ''
      columns[side++] += content.replace(/<[^>]+>/g, '').replace(/&([#\w]+);/g, (_, key) => entities[key])
    }
    assert.equal(side, 2)
  }
  return columns
}

test('marks replaced words, punctuation and an inserted line on the appropriate side', () => {
  const before = 'alpha\nbravo red.\ncharlie\n'
  const after = 'alpha\nbravo blue!\ncharlie\ndelta\n'
  const html = render(before, after)
  assert.match(html, /bravo <mark class="removed">red\.<\/mark>/)
  assert.match(html, /bravo <mark class="added">blue!<\/mark>/)
  assert.match(html, /<td class="empty"[^>]*><\/td><td><div class="line">35<\/div><div class="draft"><mark class="added">delta/)
  assert.match(html, /UNVERIFIED/)
  assert.deepEqual(selectedText(html), [before, after])
})

test('preserves both strings exactly, including awkward newline and whitespace changes', () => {
  const samples = ['', 'alpha', '\nalpha', 'alpha\r\n', 'alpha\n\n', 'alpha\r', 'alpha\nbeta\nalpha', ' α\t β\u00a0  ', 'e\u0301\u{1d11e}']
  for (const before of samples) {
    for (const after of samples) {
      assert.deepEqual(selectedText(render(before, after)), [before, after])
    }
  }
  const html = render('alpha\t\r\n', 'alpha \n')
  assert.match(html, /data-mark="TAB"/)
  assert.match(html, /data-mark="CRLF"/)
  assert.match(html, /data-mark="SP"/)
  assert.match(html, /data-mark="LF"/)
  assert.match(render('alpha bravo', 'alpha\u00a0bravo'), /data-mark="U\+00A0"/)
  assert.match(render('alpha\n', 'alpha\n'), /No differences in the selected text/)
})

test('escapes both source labels and literal markup; the report loads no resources', () => {
  const before = '# alpha\n<b title="&quot;">bravo</b>\n'
  const after = '# alpha\n[bravo](https://example.test/)\n'
  const html = render(before, after)
  assert.match(html, /Before &lt;&amp;&gt;/)
  assert.match(html, /default-src 'none'/)
  assert.doesNotMatch(html, /<b title=|<a href=|<script/)
  assert.deepEqual(selectedText(html), [before, after])
})

test('large changed blocks retain both excerpts and report the alignment limit', () => {
  const lines = color => Array.from({ length: 1100 }, (_, i) => `${color}-${i}\n`).join('')
  const before = `alpha\n${lines('red')}omega\n`
  const after = `alpha\n${lines('blue')}omega\n`
  const html = render(before, after)
  assert.match(html, /Fine alignment by line and word was skipped/)
  assert.deepEqual(selectedText(html), [before, after])
})

test('reads exact committed text from either revision and decodes only explicit string fields', t => {
  const repo = mkdtempSync(join(tmpdir(), 'ballot-diff-'))
  t.after(() => rmSync(repo, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
  git('init', '--quiet')
  const write = (path, text) => writeFileSync(join(repo, path), text)
  const commit = () => {
    git('add', '.')
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.test', 'commit', '--quiet', '-m', 'Fixture')
    return git('rev-parse', 'HEAD')
  }
  write('draft.md', Buffer.from('alpha\r\n\r\nbravo'))
  write('draft.mjs', `throw new Error('module should not run')
    text: 'alpha\\'s "bravo" \\\\ charlie\\n',
    text: "delta" + "echo",
    text: \`foxtrot\`,
    text: 'golf\\u0020hotel',
`)
  write('binary', Buffer.from([0, 0x61]))
  write('invalid', Buffer.from([0xff]))
  write('large', Buffer.alloc(256 * 1024 + 1, 'a'))
  const old = commit()
  write('draft.md', 'charlie\n')
  const next = commit()
  write('draft.md', 'working tree only')
  write('untracked.md', 'untracked')

  assert.deepEqual(readDraft(`${old}:draft.md`, '2:3', undefined, repo), {
    text: '\r\nbravo', label: `${old}:draft.md (source lines 2–3)`, line: 2, literal: false,
  })
  assert.equal(readDraft('draft.md', undefined, undefined, repo).text, 'charlie\n')
  assert.equal(readDraft(`${next}:draft.md`, undefined, undefined, repo).text, 'charlie\n')
  assert.equal(readDraft('draft.mjs', undefined, '2', repo).text, 'alpha\'s "bravo" \\ charlie\n')
  for (const line of ['1', '3', '4', '5']) {
    assert.throws(() => readDraft('draft.mjs', undefined, line, repo), /text: field/)
  }
  assert.throws(() => readDraft('draft.mjs', '1', '2', repo), /not both/)
  assert.throws(() => readDraft('draft.md', '3:2', undefined, repo), /out-of-range/)
  assert.throws(() => readDraft('draft.md', undefined, '2', repo), /out of range/)
  assert.throws(() => readDraft('../other.md', undefined, undefined, repo), /repository-relative/)
  assert.throws(() => readDraft('untracked.md', undefined, undefined, repo), /no committed blob/)
  assert.throws(() => readDraft('HEAD~10:draft.md', undefined, undefined, repo), /not a local commit/)
  assert.throws(() => readDraft('--version:draft.md', undefined, undefined, repo), /not a local commit/)
  assert.throws(() => readDraft('binary', undefined, undefined, repo), /unsupported control/)
  assert.throws(() => readDraft('invalid', undefined, undefined, repo), /not valid UTF-8/)
  assert.throws(() => readDraft('large', undefined, undefined, repo), /exceeds 256 KiB/)
})

test('CLI emits only HTML on success and labels missing sources UNVERIFIED on stderr', () => {
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: tmpdir(), encoding: 'utf8' })
  const result = run('--before-lines', '1', '--after-lines', '1', slate, `HEAD:${slate}`)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  assert.match(result.stdout, /^<!doctype html>/)
  assert.match(result.stdout, /No differences in the selected text/)
  assert.deepEqual(selectedText(result.stdout)[0], selectedText(result.stdout)[1])

  const missing = run(slate, 'HEAD:absent.md')
  assert.equal(missing.status, 1)
  assert.equal(missing.stdout, '')
  assert.match(missing.stderr, /^UNVERIFIED: after: no committed blob/)
  assert.match(run('--help').stdout, /^Usage:/)
})

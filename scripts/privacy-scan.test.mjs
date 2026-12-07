import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { digestOf, namePartsAfter } from '../chronicle-atlas/redact.mjs'
import { readFileSync } from 'node:fs'
import {
  compileLists,
  defaultRoot,
  formatReport,
  foundingText,
  loadRedactions,
  parseAllowlist,
  parseArgs,
  rulesOnLine,
  scanPublicTree,
  scanText,
} from './privacy-scan.mjs'

const repoRoot = dirname(fileURLToPath(import.meta.url)) === join(defaultRoot(), 'scripts')
  ? defaultRoot()
  : join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(repoRoot, 'scripts/privacy-scan.mjs')

const mail = ['keeper.canary', 'audit.invalid'].join('@')
const handle = `@${'canaryhandle'}`
const profile = ['https://x.com', 'canaryhandle'].join('/')
const platform = ['github', 'canaryhandle'].join(':')
const ip = ['203', '0', '113', '50'].join('.')
const v6 = ['2001', 'db8', '', '1'].join(':')
const token = 'Canarytoken'

function fixture() {
  return mkdtempSync(join(tmpdir(), 'privacy-scan-'))
}

function listsFor(personalNames = [], sensitive = [], insensitive = []) {
  return compileLists({ personalNames, sensitive, insensitive, digests: new Set() })
}

test('the chronicle withhold set is the redaction list', () => {
  const lists = loadRedactions(repoRoot)
  const roll = JSON.parse(readFileSync(join(repoRoot, 'content/seats.json'), 'utf8'))
  const expectedNames = roll.seats.map((seat) => seat.townName).filter((name) => typeof name === 'string' && name.trim())
  assert.deepEqual(lists.personalNames, expectedNames)
  assert.equal(lists.personalNames.length, 8)
  const pets = JSON.parse(readFileSync(join(repoRoot, 'estates/pets.json'), 'utf8')).pets
    .map((pet) => pet.name)
    .filter((name) => name && name !== name.toUpperCase())
  for (const name of pets) assert.equal(lists.sensitive.includes(name), true)
  const parts = namePartsAfter(foundingText(readFileSync(join(repoRoot, 'docs/world/CUSTOMS.md'), 'utf8')), lists.personalNames)
  assert.deepEqual(parts, [], 'the founding history gives no further part of a legal name')
  for (const part of parts) assert.equal(lists.insensitive.includes(part), true)
  assert.equal(lists.digests.size, 1)
})

test('a line is reported by rule, and the matched text is not part of the report', () => {
  const lists = listsFor(['Canarytown'], ['Squirtle'], [token])
  const text = [
    `Write ${mail} here.`,
    `See ${handle} and ${profile} and ${platform}.`,
    `From ${ip} and ${v6}.`,
    'Canarytown keeps a note.',
    `${token} stays off the page.`,
    'Loopback 127.0.0.1 and 0.0.0.0 and a reserved keeper@example.test stay quiet.',
    '.facts li::before { content: ""; } scale=512:512:force_original_aspect_ratio=decrease',
    '/// @notice Floors the audit.',
    'import { leaf } from "@emberwild/runtime"',
    'https://en.help.roblox.com/hc/en-us/articles/1',
  ].join('\n')
  const hits = scanText('notes/slip.md', text, lists)
  assert.deepEqual(hits, [
    { file: 'notes/slip.md', line: 1, rule: 'email' },
    { file: 'notes/slip.md', line: 2, rule: 'social-handle' },
    { file: 'notes/slip.md', line: 3, rule: 'ip' },
    { file: 'notes/slip.md', line: 4, rule: 'personal-name' },
    { file: 'notes/slip.md', line: 5, rule: 'redaction' },
  ])
  const report = formatReport(hits)
  for (const secret of [mail, handle, profile, platform, ip, v6, 'Canarytown', token]) {
    assert.equal(report.includes(secret), false, secret)
  }
  assert.match(report, /notes\/slip\.md:1 email/)
  assert.match(report, /privacy scan: 5 hits/)
})

test('a format character does not hide a roll name, and a lower-case familiar does not match', () => {
  const lists = loadRedactions(repoRoot)
  const compiled = compileLists(lists)
  const name = lists.personalNames[0]
  const hidden = `${name.slice(0, 1)}\u200b${name.slice(1)} walked in.`
  assert.deepEqual(rulesOnLine(hidden, compiled), ['personal-name'])
  assert.deepEqual(rulesOnLine('The tally was read. An auditor may ask.', compiled), [])
  const stone = readFileSync(join(repoRoot, 'docs/world/HISTORY.md'), 'utf8').split('\n').find((line) => line.includes('Orchard Room'))
  const hits = scanText('docs/world/HISTORY.md', stone, compiled)
  assert.equal(hits.some((hit) => hit.rule === 'redaction'), true)
  const report = formatReport(hits)
  for (const word of stone.match(/\p{Lu}[\p{L}'’-]*/gu) || []) {
    if (lists.digests.has(digestOf(word))) assert.equal(report.includes(word), false)
  }
})

test('an allowlist drops a path, a line, or one rule', () => {
  const dir = fixture()
  try {
    mkdirSync(join(dir, 'notes'))
    writeFileSync(join(dir, 'notes/slip.md'), `Canarytown\n${mail}\n`)
    writeFileSync(join(dir, 'notes/other.md'), 'Canarytown\n')
    const lists = { personalNames: ['Canarytown'], sensitive: [], insensitive: [], digests: new Set() }
    const open = scanPublicTree(dir, { lists, allowPath: null, skipBuild: true })
    assert.equal(open.hits.filter((hit) => hit.rule === 'personal-name').length, 2)
    assert.equal(open.hits.filter((hit) => hit.rule === 'email').length, 1)
    const line = scanPublicTree(dir, {
      lists,
      allow: parseAllowlist('notes/slip.md:1 personal-name\n'),
      allowPath: null,
      skipBuild: true,
    })
    assert.deepEqual(line.hits.map((hit) => `${hit.file}:${hit.line} ${hit.rule}`), [
      'notes/other.md:1 personal-name',
      'notes/slip.md:2 email',
    ])
    const whole = scanPublicTree(dir, {
      lists,
      allow: parseAllowlist('notes/ *\n'),
      allowPath: null,
      skipBuild: true,
    })
    assert.deepEqual(whole.hits, [])
    assert.throws(() => parseAllowlist('notes/slip.md carrier-pigeon'), /unknown rule/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a fixture tree exits 1 until the allowlist covers the hit, and dist/ is part of the scan', () => {
  const dir = fixture()
  try {
    mkdirSync(join(dir, 'notes'))
    mkdirSync(join(dir, 'dist'), { recursive: true })
    writeFileSync(join(dir, 'notes/readme.md'), 'The gate is shut.\n')
    writeFileSync(join(dir, 'notes/slip.md'), `${mail}\nCanarytown keeps ${token}.\n`)
    writeFileSync(join(dir, 'REDACTIONS.txt'), `# withheld\n${token}\n`)
    writeFileSync(join(dir, 'lists.mjs'), `export const REDACTIONS = ['Secondtoken']\n`)
    writeFileSync(join(dir, 'notes/second.md'), 'Secondtoken is here.\n')
    writeFileSync(join(dir, 'dist/index.html'), `<p>${ip}</p>\n`)
    const open = scanPublicTree(dir, { allowPath: null })
    const rules = open.hits.map((hit) => hit.rule).sort()
    assert.equal(open.buildPresent, true)
    assert.ok(open.hits.some((hit) => hit.file === 'dist/index.html' && hit.rule === 'ip'))
    assert.ok(open.hits.some((hit) => hit.file === 'REDACTIONS.txt' && hit.rule === 'redaction'))
    assert.ok(open.hits.some((hit) => hit.file === 'notes/second.md' && hit.rule === 'redaction'))
    assert.ok(open.hits.some((hit) => hit.rule === 'email'))
    assert.equal(formatReport(open.hits).includes(mail), false)
    assert.equal(formatReport(open.hits).includes(ip), false)
    assert.equal(formatReport(open.hits).includes(token), false)
    const allow = join(dir, 'allow.txt')
    writeFileSync(allow, 'notes/slip.md *\nREDACTIONS.txt redaction\nnotes/second.md redaction\nlists.mjs redaction\ndist/index.html ip\n')
    const closed = scanPublicTree(dir, { allowPath: allow })
    assert.deepEqual(closed.hits, [])
    assert.match(formatReport(closed.hits), /privacy scan: no hits/)
    assert.ok(rules.includes('email'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the tracked tree is clear once the allowlist is applied, and the allowlist parses', () => {
  const allow = readFileSync(join(repoRoot, 'scripts/privacy.allow'), 'utf8')
  const entries = parseAllowlist(allow)
  assert.ok(entries.length > 0)
  assert.equal(entries.some((entry) => entry.file === 'dist/' && entry.rule === 'email'), false)
  assert.equal(entries.some((entry) => entry.file === 'dist/' && entry.rule === 'personal-name'), true)
  const tracked = scanPublicTree(repoRoot, { skipBuild: true })
  assert.deepEqual(tracked.hits, [])
  if (existsSync(join(repoRoot, 'dist'))) {
    const built = scanPublicTree(repoRoot)
    assert.equal(built.buildPresent, true)
    assert.deepEqual(built.hits, [])
  }
})

test('the command exits 1 on a hit, 0 when the tree is clear, and 2 on a bad argument', () => {
  const dir = fixture()
  try {
    mkdirSync(join(dir, 'notes'))
    writeFileSync(join(dir, 'notes/slip.md'), `${mail}\n`)
    const hit = spawnSync(process.execPath, [script, '--root', dir, '--allow', join(dir, 'missing-allow.txt')], { encoding: 'utf8' })
    assert.equal(hit.status, 2)
    const open = spawnSync(process.execPath, [script, '--root', dir], { encoding: 'utf8' })
    assert.equal(open.status, 1)
    assert.match(open.stdout, /notes\/slip\.md:1 email/)
    assert.equal(open.stdout.includes(mail), false)
    assert.match(open.stderr, /dist\/ is not in this tree/)
    writeFileSync(join(dir, 'notes/slip.md'), 'The gate is shut.\n')
    const clear = spawnSync(process.execPath, [script, '--root', dir], { encoding: 'utf8' })
    assert.equal(clear.status, 0)
    assert.match(clear.stdout, /privacy scan: no hits/)
    const bad = spawnSync(process.execPath, [script, '--nope'], { encoding: 'utf8' })
    assert.equal(bad.status, 2)
    assert.equal(parseArgs(['--root', dir]).root, dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

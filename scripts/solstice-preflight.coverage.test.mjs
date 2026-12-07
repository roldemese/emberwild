import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkLeafPin, checkMintIdle, scanSealedPaths, scanSisterRepos } from './solstice/charter.mjs'
import { formatBytes, gitTop, harmlessEmail, houseSlug, isPublicRecord, listFiles, loadTexts } from './solstice/common.mjs'
import { readDraftActs } from './solstice/draft-data.mjs'
import { assessGlass, listTreeFiles } from './solstice/glass.mjs'
import { isNewCommit, loadTrailerBaseline, parseCommitLog, readCommits } from './solstice/hygiene.mjs'
import { checkFootprint, checkJson, importSpecifiers } from './solstice/integrity.mjs'
import { parseAddedLines, privacySection, resolveBase } from './solstice/privacy.mjs'
import { audit, defaultRoot, parseArgs } from './solstice-preflight.mjs'
import { formatJson, formatText } from './solstice/report.mjs'
import { scanPublicTree } from './privacy-scan.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(repoRoot, 'scripts/solstice-preflight.mjs')
const host = 'audit.invalid'
const canaryMail = `${'keeper.canary'}@${host}`
const accessKey = `${'AKIA'}${'CANARYKEY000001X'}`
const token = `${'ghp_'}${'A'.repeat(24)}`
const pat = `${'github_pat_'}${'A'.repeat(22)}`
const slack = `${'xoxb-'}${'1'.repeat(12)}`
const liveSecret = `${'sk_live_'}${'A'.repeat(10)}`
const shelfPath = `${'sealed-'}${'shelf/'}${'note.md'}`
const winShelf = `${'sealed-'}${'shelf\\'}${'note.md'}`
const homePath = `${'/'}${'home'}${'/'}${'keeper/shelf'}`
const tildePath = `${'~'}${'/'}${'keeper/shelf'}`
const bs = '\\'
const winHome = `C:${bs}Users${bs}keeper`
const sister = `${'north-'}${'orchard'}`

function writeClean(dir) {
  mkdirSync(join(dir, 'leaf/mint/src'), { recursive: true })
  mkdirSync(join(dir, 'leaf/mint/script'), { recursive: true })
  mkdirSync(join(dir, 'notes'), { recursive: true })
  mkdirSync(join(dir, 'pkg'), { recursive: true })
  writeFileSync(join(dir, 'leaf/mint/pin.json'), JSON.stringify({
    label: 'SIMULATION / NOT DEPLOYED',
    keeperPlansToMint: false,
    pinnedSupply: 0,
    mintPaused: true,
    pinEngaged: true,
    deployed: false,
  }))
  writeFileSync(join(dir, 'leaf/mint/src/LeafToken.sol'), [
    '// SIMULATION / NOT DEPLOYED',
    'uint256 public constant PINNED_SUPPLY = 0;',
    'bool public pinEngaged = true;',
    'bool public mintPaused = true;',
  ].join('\n'))
  writeFileSync(join(dir, 'leaf/mint/script/RefuseBroadcast.sol'), [
    '// SIMULATION / NOT DEPLOYED',
    'function run() external pure { revert NotDeployed(); }',
  ].join('\n'))
  writeFileSync(join(dir, 'notes/present.md'), 'The gate is shut.\n')
  writeFileSync(join(dir, 'notes/readme.md'), 'See [the note](./present.md).\n')
  writeFileSync(join(dir, 'pkg/other.mjs'), 'export const leaf = 0\n')
  writeFileSync(join(dir, 'pkg/main.mjs'), "import { leaf } from './other.mjs'\nexport { leaf }\n")
  writeFileSync(join(dir, 'data.json'), '{ "leaf": 0 }\n')
  writeFileSync(join(dir, 'package.json'), '{ "name": "fixture", "private": true }\n')
}

function houseCommit(body = 'Open the gate.\n') {
  return {
    hash: 'abc1234def5678',
    date: '2026-11-20T00:00:00.000Z',
    authorEmail: 'cursoragent@cursor.com',
    committerEmail: 'cursoragent@cursor.com',
    body,
  }
}

function runAudit(dir, options = {}) {
  return audit(dir, { commits: options.commits || [houseCommit()], ...options })
}

function checkById(report, sectionId, id) {
  const section = report.sections.find((item) => item.id === sectionId)
  return section.checks.find((item) => item.id === id)
}

function cli(args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
}

function remote(site, owner, name) {
  return ['https://', site, '/', owner, '/', name].join('')
}

test('the default root is this repository', () => {
  assert.equal(defaultRoot(), repoRoot)
  const usage = cli(['--root'])
  assert.equal(usage.status, 2)
  assert.match(usage.stderr, /missing value for --root/)
  assert.throws(() => parseArgs(['--root']), /missing value for --root/)
  assert.equal(parseArgs(['--root=']).root, '')
})

test('harmless mail accepts the documented house forms and rejects a bare address', () => {
  assert.equal(harmlessEmail('keeper@example.org'), true)
  assert.equal(harmlessEmail('keeper@example.net'), true)
  assert.equal(harmlessEmail('keeper@localhost'), true)
  assert.equal(harmlessEmail('door@shop.example'), true)
  assert.equal(harmlessEmail('bot@users.noreply.github.com'), true)
  assert.equal(harmlessEmail('no-reply@cursor.com'), true)
  assert.equal(harmlessEmail('cursoragent@cursor.com.'), true)
  assert.equal(harmlessEmail('not-an-address'), false)
  assert.equal(harmlessEmail('@example.com'), false)
  assert.equal(harmlessEmail(['xml_usc03', '119-73.zip'].join('@')), true)
  assert.equal(harmlessEmail(['htm_uscAll', '119-149.zip'].join('@')), true)
  assert.equal(harmlessEmail(['usc03', '119-73.zip'].join('@')), false)
  assert.equal(harmlessEmail(['xml_usc03', 'mail.invalid'].join('@')), false)
  assert.equal(harmlessEmail(['keeper', '119-73.zip'].join('@')), false)
  assert.equal(formatBytes(12), '12 B')
  assert.equal(formatBytes(2048), '2.0 KiB')
  assert.equal(formatBytes(3 * 1024 * 1024), '3.0 MiB')
})

test('the US heart captures are not house text, but its notes are and the privacy scan reads both', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-public-record-'))
  try {
    mkdirSync(join(dir, 'us_heart/evidence/fema'), { recursive: true })
    writeFileSync(join(dir, 'us_heart/evidence/fema/directive.txt'), `Write to ${canaryMail}.\n`)
    writeFileSync(join(dir, 'us_heart/README.md'), 'The heart.\n')
    assert.equal(isPublicRecord('us_heart/evidence/fema/directive.txt'), true)
    assert.equal(isPublicRecord('us_heart/oak_slate/sources/usc/3usc19.md'), true)
    assert.equal(isPublicRecord('us_heart/oak_slate/README.md'), false)
    assert.equal(isPublicRecord('us_heart/README.md'), false)
    assert.equal(isPublicRecord('us_heart/succession/SUCCESSION_LINE.md'), false)
    assert.deepEqual(loadTexts(dir, listFiles(dir)).map((doc) => doc.rel), ['us_heart/README.md'])
    const scan = scanPublicTree(dir, { buildDir: '__no_dist__' })
    assert.deepEqual(scan.hits.map((hit) => `${hit.file}:${hit.line} ${hit.rule}`), ['us_heart/evidence/fema/directive.txt:1 email'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a scorecard hides a long detail list and a JSON report keeps the window', () => {
  const details = Array.from({ length: 13 }, (_, index) => `line ${index}`)
  const report = {
    status: 'FAIL',
    exitCode: 1,
    counts: { pass: 0, warn: 0, fail: 1 },
    sections: [{
      title: 'Notes',
      status: 'fail',
      checks: [{ status: 'fail', summary: 'many', details }],
    }],
  }
  const text = formatText(report)
  assert.match(text, /line 0/)
  assert.match(text, /… 1 more/)
  assert.equal(text.includes('line 12'), false)
  const json = JSON.parse(formatJson({ suite: 'solstice-preflight', ...report, sections: [] }))
  assert.match(json.window, /2026-11-18/)
})

test('commit parsing drops short records and a date that is not a time', () => {
  assert.equal(isNewCommit({ date: 'not-a-time' }), false)
  const raw = ['\nshort\n', 'only\x1fthree\x1ffields', ''].join('\x1e')
  assert.deepEqual(parseCommitLog(raw), [])
  const body = `Open.\n\nextra\x1fpiece`
  const good = ['abc1234', '2026-11-20T00:00:00.000Z', 'cursoragent@cursor.com', 'cursoragent@cursor.com', body].join('\x1f')
  const parsed = parseCommitLog(`\n${good}\n\x1e`)
  assert.equal(parsed.length, 1)
  assert.match(parsed[0].body, /extra/)
})

test('a repository without the integration tip yields an empty trailer baseline', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-git-'))
  try {
    assert.equal(spawnSync('git', ['init', '-q', dir]).status, 0)
    const child = join(dir, 'notes')
    mkdirSync(child)
    assert.equal(gitTop(child), null)
    assert.equal(readCommits(child).length, 0)
    assert.equal(loadTrailerBaseline(dir).size, 0)
    const fallback = houseSlug(join(dir, 'absent'))
    assert.deepEqual(houseSlug(child), fallback)
    assert.deepEqual(houseSlug(dir), fallback)
    assert.equal(spawnSync('git', ['remote', 'add', 'origin', 'not-a-url'], { cwd: dir }).status, 0)
    assert.deepEqual(houseSlug(dir), fallback)
    const listed = listFiles(child)
    assert.equal(listed.includes('.git'), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('vendor trees, lockfiles, dependency folders, and oversized text are not house text', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-skip-'))
  try {
    writeClean(dir)
    mkdirSync(join(dir, 'leaf/mint/lib'), { recursive: true })
    mkdirSync(join(dir, 'node_modules/pkg'), { recursive: true })
    writeFileSync(join(dir, 'leaf/mint/lib/note.md'), `${canaryMail}\n`)
    writeFileSync(join(dir, 'leaf/mint/lib/broken.json'), '{')
    writeFileSync(join(dir, 'node_modules/pkg/note.md'), `${canaryMail}\n`)
    writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ name: canaryMail }))
    writeFileSync(join(dir, 'notes/wide.md'), `${'a'.repeat((2 * 1024 * 1024) + 1)}\n${canaryMail}\n`)
    const files = listFiles(dir)
    assert.equal(files.some((rel) => rel.startsWith('node_modules/')), false)
    const docs = loadTexts(dir, files)
    assert.equal(docs.some((doc) => doc.rel.endsWith('wide.md')), false)
    assert.equal(docs.some((doc) => doc.rel.includes('package-lock.json')), false)
    const report = runAudit(dir)
    assert.equal(checkById(report, 'hygiene', 'file-mail').status, 'pass')
    assert.equal(checkById(report, 'integrity', 'json').status, 'pass')
    const skipped = checkJson(dir, ['leaf/mint/lib/broken.json', 'data.json'])
    assert.equal(skipped.status, 'pass')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('each secret shape fails, and a repeated address is listed once', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-secrets-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/slip.md'), [canaryMail, canaryMail, token, pat, slack, liveSecret].join('\n'))
    const report = runAudit(dir)
    const secrets = checkById(report, 'hygiene', 'file-secrets')
    const mail = checkById(report, 'hygiene', 'file-mail')
    assert.equal(secrets.status, 'fail')
    assert.equal(secrets.details.length, 4)
    assert.equal(mail.details.length, 1)
    assert.equal(formatText(report).includes(token), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('only the committer address, or mail in a new message, fails commit hygiene', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-identity-'))
  try {
    writeClean(dir)
    const report = runAudit(dir, {
      commits: [{
        hash: 'def5678abc1234',
        date: '2026-11-20T00:00:00.000Z',
        authorEmail: 'cursoragent@cursor.com',
        committerEmail: canaryMail,
        body: `Open the gate.\n\n${canaryMail}\n`,
      }],
    })
    const mail = checkById(report, 'hygiene', 'commit-mail')
    assert.equal(mail.status, 'fail')
    assert.equal(mail.details.length, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a pin file that is missing or unreadable fails before the mint fields are read', () => {
  const missing = mkdtempSync(join(tmpdir(), 'solstice-pin-missing-'))
  const broken = mkdtempSync(join(tmpdir(), 'solstice-pin-broken-'))
  try {
    writeClean(missing)
    rmSync(join(missing, 'leaf/mint/pin.json'))
    const missingCheck = checkLeafPin(missing)
    assert.equal(missingCheck.status, 'fail')
    assert.match(missingCheck.summary, /missing/)
    writeClean(broken)
    writeFileSync(join(broken, 'leaf/mint/pin.json'), '{')
    const brokenCheck = checkLeafPin(broken)
    assert.equal(brokenCheck.status, 'fail')
    assert.match(brokenCheck.summary, /does not parse/)
  } finally {
    rmSync(missing, { recursive: true, force: true })
    rmSync(broken, { recursive: true, force: true })
  }
})

test('a missing token or a script that does not refuse deployment fails the idle check', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-mint-'))
  try {
    writeClean(dir)
    rmSync(join(dir, 'leaf/mint/src/LeafToken.sol'))
    rmSync(join(dir, 'leaf/mint/script'), { recursive: true })
    const bare = checkMintIdle(dir)
    assert.equal(bare.status, 'fail')
    assert.match(bare.details.join('\n'), /token source is missing/)
    assert.match(bare.details.join('\n'), /no idle refusal script/)
    mkdirSync(join(dir, 'leaf/mint/script'))
    writeFileSync(join(dir, 'leaf/mint/src/LeafToken.sol'), '// idle\n')
    writeFileSync(join(dir, 'leaf/mint/script/Open.sol'), 'function run() external {}\n')
    const open = checkMintIdle(dir)
    assert.match(open.details.join('\n'), /PINNED_SUPPLY is not 0/)
    assert.match(open.details.join('\n'), /does not refuse deployment/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('home, tilde, and windows shelf paths are sealed, and the house repository is not a sister', () => {
  const hits = scanSealedPaths([
    { rel: 'notes/home.md', text: homePath },
    { rel: 'notes/tilde.md', text: tildePath },
    { rel: 'notes/win.md', text: winHome },
    { rel: 'notes/shelf.md', text: shelfPath },
    { rel: 'notes/shelf-win.md', text: winShelf },
    { rel: 'notes/clear.md', text: 'The gate is shut.\n' },
  ])
  assert.equal(hits.length, 5, hits.join(' | '))
  assert.equal(hits.filter((line) => line.includes('home-directory')).length, 3)
  assert.equal(hits.filter((line) => line.includes('sealed-shelf')).length, 2)
  const house = { owner: 'keeper-house', repo: 'emberwild' }
  const docs = [{
    rel: 'notes/a.md',
    text: [
      remote('github.com', 'keeper-house', 'emberwild'),
      `${remote('github.com', 'keeper-house', 'emberwild')}.git`,
      `${remote('gitlab.com', 'keeper-house', sister)}.git`,
      remote('bitbucket.org', 'other-house', sister),
      `keeper-house/${sister}`,
      sister,
    ].join('\n'),
  }]
  const found = scanSisterRepos(docs, house, ['', sister, 'emberwild'])
  assert.equal(found.length, 3)
  assert.match(found.join('\n'), new RegExp(sister))
  assert.equal(found.join('\n').includes('emberwild'), false)
})

test('a built bundle is counted, and a listed file that is already gone is skipped', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-dist-'))
  try {
    writeClean(dir)
    mkdirSync(join(dir, 'dist/nested'), { recursive: true })
    mkdirSync(join(dir, 'content'), { recursive: true })
    writeFileSync(join(dir, 'dist/nested/page.html'), '<p>porch</p>\n')
    writeFileSync(join(dir, 'content/seats.json'), '{ "leaf": 0 }\n')
    const report = runAudit(dir)
    const footprint = checkById(report, 'integrity', 'footprint')
    assert.match(footprint.summary, /bundle/)
    assert.equal(footprint.summary.includes('not built'), false)
    const direct = checkFootprint(dir, ['missing.bin', 'content/seats.json'])
    assert.match(direct.summary, /content/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('imports resolve through an index, a bare extension, a package, and a builtin', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-resolve-'))
  try {
    writeClean(dir)
    mkdirSync(join(dir, 'pkg/lib'), { recursive: true })
    writeFileSync(join(dir, 'pkg/lib/index.mjs'), 'export const leaf = 0\n')
    const load = `${'imp' + 'ort'}('./other.mjs')`
    writeFileSync(join(dir, 'pkg/main.mjs'), [
      "import { leaf } from './lib'",
      "import { leaf as other } from './other'",
      "import fs from 'node:fs'",
      "import path from 'path'",
      "export { leaf } from './lib'",
      `export const loaded = ${load}`,
    ].join('\n'))
    writeFileSync(join(dir, 'package.json'), JSON.stringify({
      name: 'fixture',
      private: true,
      dependencies: { 'left-pad': '1.0.0' },
    }))
    writeFileSync(join(dir, 'pkg/side.mjs'), "import pad from 'left-pad'\nexport { pad }\n")
    const specs = importSpecifiers([
      '/* import "hidden" */',
      '// import "also-hidden"',
      "import type { Leaf } from './other.mjs'",
    ].join('\n'))
    assert.deepEqual(specs, ['./other.mjs'])
    const report = runAudit(dir)
    assert.equal(checkById(report, 'integrity', 'imports').status, 'pass')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a package that is not declared, a drive path, and a broken encoding leave the tree', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-import-edges-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'package.json'), '{')
    const drive = `${'C:'}${'/missing.mjs'}`
    writeFileSync(join(dir, 'pkg/main.mjs'), `import pad from 'left-pad'\nimport disk from '${drive}'\nimport broken from '/%'\n`)
    writeFileSync(join(dir, 'pkg/out.mjs'), "import leaf from '../../missing.mjs'\n")
    const report = runAudit(dir)
    const imports = checkById(report, 'integrity', 'imports')
    assert.equal(imports.status, 'fail')
    assert.match(imports.details.join('\n'), /left-pad/)
    assert.match(imports.details.join('\n'), /missing\.mjs/)
    assert.equal(checkById(report, 'integrity', 'json').status, 'fail')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('site maps, skipped schemes, and an unreadable link are classified', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-links-'))
  try {
    writeClean(dir)
    mkdirSync(join(dir, 'assets/reference/look'), { recursive: true })
    mkdirSync(join(dir, 'gatekeeper'), { recursive: true })
    mkdirSync(join(dir, 'packages/shared'), { recursive: true })
    writeFileSync(join(dir, 'assets/reference/look/note.md'), 'A look.\n')
    writeFileSync(join(dir, 'gatekeeper/map.html'), '<p>map</p>\n')
    writeFileSync(join(dir, 'packages/shared/plain-nav.mjs'), 'export const focusPlainLink = () => null\n')
    const machine = '/usr/bin/env'
    writeFileSync(join(dir, 'notes/readme.md'), [
      'See [look](/reference/look/note.md).',
      'See [map](/island/map.html).',
      'See [nav](/shared/plain-nav.mjs).',
      'See [here](./present.md?leaf=0#top).',
      'See [pic](./present.md).',
      'See [angle](<./present.md>).',
      '[note]: ./present.md',
      '<a href="./present.md">note</a>',
      'See [web](https://example.invalid/porch).',
      'See [mail](mailto:keeper@example.com).',
      'See [top](#top).',
      'See [root](/).',
      `See [bin](${machine}).`,
      'See [bad](./bad%ZZ.md).',
    ].join('\n'))
    writeFileSync(join(dir, 'notes/page.html'), '<img src="./present.md" alt="">\n')
    const report = runAudit(dir)
    const links = checkById(report, 'integrity', 'links')
    assert.equal(links.status, 'fail')
    assert.match(links.details.join('\n'), /unreadable link/)
    assert.equal(links.details.some((line) => line.includes('example.invalid')), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a shipped tracker fails the glass section, and a looping name is skipped', () => {
  const tracked = mkdtempSync(join(tmpdir(), 'solstice-glass-'))
  const looped = mkdtempSync(join(tmpdir(), 'solstice-loop-'))
  try {
    writeClean(tracked)
    mkdirSync(join(tracked, 'verifier'), { recursive: true })
    writeFileSync(join(tracked, 'verifier/page.html'), "fetch('https://example.com:99999')\n")
    const failed = runAudit(tracked)
    const glass = checkById(failed, 'glass', 'glass-pockets')
    assert.equal(glass.status, 'fail')
    assert.equal(failed.exitCode, 1)
    writeFileSync(join(looped, 'note.txt'), 'porch\n')
    symlinkSync('loop', join(looped, 'loop'))
    const report = assessGlass(looped)
    assert.equal(report.pass, true)
    assert.equal(report.files, 1)
    writeFileSync(join(looped, '.hidden.txt'), 'kept out of the tree walk\n')
    assert.equal(listTreeFiles(looped).some((rel) => rel.startsWith('.')), false)
  } finally {
    rmSync(tracked, { recursive: true, force: true })
    rmSync(looped, { recursive: true, force: true })
  }
})

test('the privacy scan runs in preflight on every pull request and a new hit fails', () => {
  const workflow = readFileSync(join(repoRoot, '.github/workflows/preflight.yml'), 'utf8')
  assert.match(workflow, /on:\n  pull_request:\n/)
  assert.match(workflow, /fetch-depth: 0/)
  assert.match(workflow, /npm run build/)
  assert.match(workflow, /npm run preflight/)
  assert.match(workflow, /PRIVACY_BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/)
  const privacy = readFileSync(join(repoRoot, 'scripts/solstice/privacy.mjs'), 'utf8')
  assert.match(privacy, /export const PRIVACY_ENFORCED = true/)
  const header = readFileSync(script, 'utf8').split('\n').slice(0, 14).join('\n')
  assert.doesNotMatch(header, /as a report and does not fail/)
  assert.match(header, /enforced on lines the change adds/)
})

test('every telemetry kind is named when the shipped tree fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-glass-kinds-'))
  try {
    writeClean(dir)
    mkdirSync(join(dir, 'verifier'), { recursive: true })
    writeFileSync(join(dir, 'verifier/page.html'), [
      "gtag('config', 'G-0')",
      "navigator.sendBeacon('https://example.invalid/p')",
      "document.cookie",
      "fetch('https://example.invalid/pixel')",
    ].join('\n'))
    const glass = checkById(runAudit(dir), 'glass', 'glass-pockets')
    assert.equal(glass.status, 'fail')
    const details = glass.details.join('\n')
    assert.match(details, /tracker:/)
    assert.match(details, /beacon:/)
    assert.match(details, /cookie:/)
    assert.match(details, /fetch:/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a pin label that is not the idle sentence fails the charter check', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-pin-label-'))
  try {
    writeClean(dir)
    const pin = JSON.parse(readFileSync(join(dir, 'leaf/mint/pin.json'), 'utf8'))
    pin.label = 0
    writeFileSync(join(dir, 'leaf/mint/pin.json'), JSON.stringify(pin))
    const check = checkLeafPin(dir)
    assert.equal(check.status, 'fail')
    assert.match(check.details.join('\n'), /idle label/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('house mail on cursor.com and a missing listed file stay quiet', () => {
  assert.equal(harmlessEmail('noreply@cursor.com'), true)
  const dir = mkdtempSync(join(tmpdir(), 'solstice-missing-text-'))
  try {
    writeClean(dir)
    assert.equal(loadTexts(dir, ['notes/absent.md']).length, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('skipping git still scores a fixture, and the command defaults to this repository', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-skip-git-'))
  try {
    writeClean(dir)
    const report = audit(dir, { skipGit: true })
    assert.equal(report.exitCode, 0)
    assert.equal(report.sections.find((section) => section.id === 'hygiene').checks.some((item) => item.id === 'commit-mail'), true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  const run = cli([])
  assert.equal(run.status, 0)
  assert.match(run.stdout, /0 fail, 0 warn, 20 pass/)
})

test('a quoted diff path and a deleted file are read, and a missing base is reported', () => {
  const quoted = ['"', 'b/notes/odd name.md', '"'].join('')
  const diff = [
    '+++ /dev/null',
    '@@ -1 +1 @@',
    '+gone',
    `+++ ${quoted}`,
    '@@ -1 +1 @@',
    '+kept',
    '+++ b/notes/plain.md',
    '@@ -0,0 +1,2 @@',
    '+one',
    '+two',
  ].join('\n')
  const added = parseAddedLines(diff)
  assert.equal(added.has('dev/null'), false)
  assert.equal(added.get('notes/odd name.md')?.has(1), true)
  assert.equal(added.get('notes/plain.md')?.has(2), true)
  const section = privacySection(repoRoot, { privacyBase: 'refs/not-a-base' })
  assert.match(section.checks[0].summary, /privacy scan did not run/)
  assert.equal(section.checks[0].details.length, 1)
})

test('without origin or main the privacy base is HEAD', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-privacy-head-'))
  try {
    writeFileSync(join(dir, 'note.md'), 'The gate is shut.\n')
    const git = (...args) => {
      const run = spawnSync('git', [
        '-c', 'user.name=Fixture Keeper',
        '-c', `user.email=fixture@${'example'}.com`,
        '-c', 'commit.gpgsign=false',
        '-c', 'core.hooksPath=/dev/null',
        ...args,
      ], { cwd: dir, encoding: 'utf8' })
      assert.equal(run.status, 0, run.stderr)
    }
    git('init', '-q', '-b', 'other')
    git('add', 'note.md')
    git('commit', '-q', '-m', 'Open the gate')
    const base = resolveBase(dir)
    assert.equal(base.ref, 'HEAD')
    assert.match(base.commit, /^[0-9a-f]{40}$/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the draft parser keeps a following declaration and rejects the edges', () => {
  const followed = readDraftActs('export const ACTS = { a: 1 }\nexport const NEXT = 2\n')
  assert.equal(followed.acts.a, 1)
  assert.equal(readDraftActs('export const ACTS = { a: 1 } export const NEXT = 2\n').errorLine > 0, true)
  assert.equal(readDraftActs('').errorLine, 1)
  assert.equal(readDraftActs('export const ACTS = {}\nexport const ACTS = {}\n').errorLine, 1)
  const key = ['a', "'", 'b"'].join('')
  const quoted = readDraftActs(`export const ACTS = { '${['a', "\\'", 'b"'].join('')}' : 'c"d' }\n`)
  assert.equal(quoted.acts[key], 'c"d')
  assert.equal(readDraftActs('export const ACTS = { a: 1, a: 2 }\n').errorLine > 0, true)
  let nest = '1'
  for (let depth = 0; depth < 51; depth += 1) nest = `{ a: ${nest} }`
  assert.equal(readDraftActs(`export const ACTS = ${nest}\n`).errorLine > 0, true)
  const frozen = readDraftActs('export const ACTS = Object.freeze({ a: [1, 2,] })\n')
  assert.deepEqual(frozen.acts.a, [1, 2])
})

test('index and record shape checks name the remaining malformed forms', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-record-edges-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/blank.md'), '   \nsecond\n')
    mkdirSync(join(dir, 'welcome-book'), { recursive: true })
    writeFileSync(join(dir, 'welcome-book/acts.json'), JSON.stringify({
      acts: [{
        id: 'C-101',
        series: 'decree',
        number: 99,
        status: 'IN_FORCE',
        active: true,
        title: 'sample',
        text: 'sample',
        ewt: '',
        source: 'notes/present.md',
        clauses: [],
      }, {
        id: 'C-102',
        series: 'custom',
        number: 102,
        status: 'PROPOSED',
        active: false,
        title: 'sample',
        text: 'sample',
        ewt: null,
        source: 'notes/present.md',
        clauses: [],
      }, {
        id: 'X',
        series: 'custom',
        number: 1,
        status: 'NOT_RECORDED',
        active: true,
        title: null,
        text: null,
        source: null,
        ewt: 'later',
        clauses: [{ id: '1' }],
      }],
      notInForce: [
        { id: '', title: '', status: 'SEALED', active: true, source: 'notes/absent.md' },
        { id: 'R-1', title: 'rule', status: 'APPROVED_NOT_PASSED', active: false, source: 'notes/absent.md' },
        { id: 'R-1', title: 'rule', status: 'APPROVED_NOT_PASSED', active: false, source: 'notes/present.md' },
      ],
    }))
    const first = checkById(runAudit(dir), 'council-records', 'record-shape')
    const details = first.details.join('\n')
    assert.match(details, /expected a nonempty source list/)
    assert.match(details, /expected ID, series, and number to agree/)
    assert.match(details, /expected a nonempty array/)
    assert.match(details, /unexpected act-index status/)
    assert.match(details, /expected inactive placeholder/)
    assert.match(details, /expected nonblank text/)
    assert.match(details, /expected an inactive rule/)
    assert.match(details, /duplicate ID/)

    writeFileSync(join(dir, 'welcome-book/acts.json'), JSON.stringify({
      compiledFrom: ['notes/present.md'],
      acts: 'nope',
      notInForce: 'nope',
    }))
    assert.match(checkById(runAudit(dir), 'council-records', 'record-shape').details.join('\n'), /notInForce: expected an array/)
    mkdirSync(join(dir, 'council/records'), { recursive: true })
    writeFileSync(join(dir, 'council/records/blank.json'), JSON.stringify({
      schemaVersion: 1,
      recordType: 'act',
      id: 'C-101',
      kind: 'custom',
      status: 'SEALED',
      title: 'sample',
      source: { file: 'notes/blank.md', line: 1 },
      sections: [{
        id: '1',
        title: 'sample',
        text: 'sample',
        source: { file: 'notes/blank.md', line: 1 },
      }],
    }))
    writeFileSync(join(dir, 'council/records/array.json'), '[]\n')
    writeFileSync(join(dir, 'welcome-book/acts.json'), JSON.stringify({
      compiledFrom: ['welcome-book/acts.json', 'notes/present.md'],
      acts: [{
        id: 'C-101',
        series: 'custom',
        number: 101,
        status: 'IN_FORCE',
        active: true,
        title: '',
        text: 'sample',
        ewt: null,
        source: 'notes/present.md',
        clauses: [{ id: '1', title: 'sample', text: 'sample' }],
      }],
      notInForce: [],
    }))
    const indexEdges = checkById(runAudit(dir), 'council-records', 'record-shape')
    assert.match(indexEdges.details.join('\n'), /expected a readable repository source file/)
    assert.match(indexEdges.details.join('\n'), /expected nonblank text/)
    writeFileSync(join(dir, 'welcome-book/acts.json'), '[]\n')
    assert.match(checkById(runAudit(dir), 'council-records', 'record-shape').details.join('\n'), /expected an index object/)
    writeFileSync(join(dir, 'welcome-book/acts.json'), JSON.stringify({ compiledFrom: ['notes/present.md'], acts: [], notInForce: [] }))

    writeFileSync(join(dir, 'council/records/open.json'), JSON.stringify({
      schemaVersion: 2,
      recordType: 'note',
      id: 'Bill 0',
      kind: 'poem',
      status: 'OPEN',
      title: '',
      source: 'notes/present.md',
      sections: [{ id: '', title: '', text: '', source: { file: 'notes/present.md', line: 1, extra: true } }],
    }))
    const second = checkById(runAudit(dir), 'council-records', 'record-shape')
    const more = second.details.join('\n')
    assert.match(more, /expected a source object/)
    assert.match(more, /expected nonblank source lines/)
    assert.match(more, /expected a record object/)
    assert.match(more, /expected schema version 1/)
    assert.match(more, /expected an act or bill/)
    assert.match(more, /unexpected kind/)
    assert.match(more, /unexpected record status/)
    assert.match(more, /unexpected field/)

    const draft = join(dir, 'council/proposed/language.mjs')
    mkdirSync(join(dir, 'council/proposed'), { recursive: true })
    writeFileSync(draft, [
      'export const ACTS = {',
      '  bad: null,',
      '  kind: { id: "NOPE", flag: "other", kind: "poem", place: "", status: "MAYBE",',
      '    title: "", cites: 1, amends: [""], sections: [] },',
      '  named: { id: "LEAF_PIN", flag: "named", kind: "decree", place: "porch",',
      '    status: "IN_FORCE", title: "sample", cites: null, amends: [], source: "",',
      '    sections: [{ id: "1", title: "sample", text: "sample" }] },',
      '}',
    ].join('\n'))
    const third = checkById(runAudit(dir), 'council-records', 'record-shape')
    const drafts = third.details.join('\n')
    assert.match(drafts, /expected an object/)
    assert.match(drafts, /unexpected kind/)
    assert.match(drafts, /expected flag to match the record key/)
    assert.match(drafts, /expected nonblank text/)
    assert.match(drafts, /unexpected proposal status/)
    assert.match(drafts, /expected a citation label or null/)
    assert.match(drafts, /expected a list of amendment labels/)
    assert.match(drafts, /expected a source label for an active entry/)
    writeFileSync(draft, 'export const ACTS = []\n')
    assert.match(checkById(runAudit(dir), 'council-records', 'record-shape').details.join('\n'), /expected a nonempty record map/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a scoped package name is the name the import check looks up', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-scope-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'package.json'), JSON.stringify({
      name: 'fixture',
      private: true,
      dependencies: { '@scope/kept': '1.0.0' },
    }))
    writeFileSync(join(dir, 'pkg/main.mjs'), "import kept from '@scope/kept/sub'\nimport missing from '@scope/missing/sub'\n")
    const imports = checkById(runAudit(dir), 'integrity', 'imports')
    assert.equal(imports.status, 'fail')
    assert.match(imports.details.join('\n'), /@scope\/missing/)
    assert.equal(imports.details.some((line) => line.includes('@scope/kept')), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { harmlessEmail } from './solstice/common.mjs'
import { isNewCommit, loadTrailerBaseline, parseBaselineShas, scanCommitHygiene, TRAILER_ALLOWLIST } from './solstice/hygiene.mjs'
import { audit, parseArgs } from './solstice-preflight.mjs'
import { PRIVACY_ENFORCED } from './solstice/privacy.mjs'
import { formatJson, formatText } from './solstice/report.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(repoRoot, 'scripts/solstice-preflight.mjs')
const host = 'audit.invalid'
const canaryMail = `${'keeper.canary'}@${host}`
const phone = ['555', '010', '0199'].join('-')
const street = `${'9'} ${'Canary'} ${'Lane'}`
const accessKey = `${'AKIA'}${'CANARYKEY000001X'}`
const privateKey = `${'-----BEGIN '}${'OPENSSH PRIVATE KEY-----'}`
const sister = `${'north-'}${'orchard'}`
const shelfPath = `${'sealed-'}${'shelf/'}${'note.md'}`
const homePath = `${'/'}${'Users'}${'/'}${'keeper/shelf'}`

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
  writeFileSync(join(dir, 'notes/readme.md'), ['See ', '[the note', ']', '(./', 'present.md).\n'].join(''))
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

function cli(args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
}

function writeRecordFixture(dir, name, value) {
  const file = join(dir, 'council/records', name)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value))
}

function recordSummary(report) {
  return report.sections.find((section) => section.id === 'council-records').checks[0]
}

function fixtureRecord(recordType = 'act') {
  return {
    schemaVersion: 1,
    recordType,
    id: recordType === 'act' ? 'C-101' : 'Bill 2A',
    kind: 'custom',
    status: 'PROPOSED',
    title: 'sample',
    source: { file: 'notes/source.md', line: 1 },
    sections: [{
      id: '1',
      title: 'sample',
      text: 'sample\nsecond',
      source: { file: 'notes/source.md', line: 1, endLine: 2 },
    }],
  }
}

test('harmless mail covers noreply, example, and the house bot', () => {
  assert.equal(harmlessEmail('keeper@example.test'), true)
  assert.equal(harmlessEmail('door@mail.grokbot.com'), true)
  assert.equal(harmlessEmail('bot@users.noreply.cursor.com'), true)
  assert.equal(harmlessEmail('cursoragent@cursor.com'), true)
  assert.equal(harmlessEmail(canaryMail), false)
})

test('a clean fixture passes and exits 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-clean-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/readme.md'), ['Keeper <keeper@example.test>\nSee ', '[the note', ']', '(./', 'present.md).\n'].join(''))
    const report = runAudit(dir)
    assert.equal(report.status, 'PASS')
    assert.equal(report.exitCode, 0)
    assert.equal(report.counts.fail, 0)
    assert.equal(report.counts.warn, 0)
    const text = formatText(report)
    assert.match(text, /status: PASS/)
    assert.match(text, /exit 0/)
    assert.equal(text.includes(canaryMail), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('tracked files catch synthetic mail, phone, street, and secret patterns', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-pii-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/slip.md'), `${canaryMail}\n${phone}\n${street}\n${accessKey}\n${privateKey}\n`)
    const report = runAudit(dir)
    assert.equal(report.status, 'FAIL')
    assert.equal(report.exitCode, 1)
    const hygiene = report.sections.find((section) => section.id === 'hygiene')
    const byId = Object.fromEntries(hygiene.checks.map((item) => [item.id, item]))
    assert.equal(byId['file-mail'].status, 'fail')
    assert.match(byId['file-mail'].details.join('\n'), new RegExp(host))
    assert.equal(byId['file-contact'].status, 'fail')
    assert.match(byId['file-contact'].details.join('\n'), /phone pattern/)
    assert.match(byId['file-contact'].details.join('\n'), /street pattern/)
    assert.equal(byId['file-secrets'].status, 'fail')
    assert.match(byId['file-secrets'].details.join('\n'), /access-key/)
    assert.match(byId['file-secrets'].details.join('\n'), /private-key/)
    assert.equal(formatText(report).includes(accessKey), false)
    assert.equal(formatText(report).includes(canaryMail), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the published example access key is not a secret', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-example-key-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/slip.md'), 'AKIAIOSFODNN7EXAMPLE\n')
    const report = runAudit(dir)
    const secrets = report.sections[0].checks.find((item) => item.id === 'file-secrets')
    assert.equal(secrets.status, 'pass')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('new commits catch identity mail and a Co-authored-by trailer', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-commit-'))
  try {
    writeClean(dir)
    const trailer = `${'Co-authored-by'}: The Keeper <${canaryMail}>`
    const report = runAudit(dir, {
      commits: [houseCommit(`Open the gate.\n\n${trailer}\n`)],
    })
    const trailers = report.sections[0].checks.find((item) => item.id === 'commit-trailers')
    const mail = report.sections[0].checks.find((item) => item.id === 'commit-mail')
    assert.equal(trailers.status, 'fail')
    assert.equal(mail.status, 'fail')
    assert.match(mail.details.join('\n'), new RegExp(host))
    assert.equal(formatText(report).includes(canaryMail), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the published integration commit is inside the trailer baseline', () => {
  const baseline = loadTrailerBaseline(repoRoot)
  assert.equal(baseline.has('651fd44314be82c1cc3ba3a8cc6bf488ec1ac231'), true)
  assert.equal(baseline.has('8a60bf220f16361f5a5ff95e56c7875d9808cbd7'), true)
  const allowlist = readFileSync(join(repoRoot, TRAILER_ALLOWLIST), 'utf8')
  const published = [
    '02d39e628338a1c9272e7cd805bb6ce4ec0d0b34',
    '9deac07ae2ab36d7547818cf036205d4df787c2e',
    'd7d29b210a667b30dee6479ab73d75db36240bfc',
  ]
  assert.match(allowlist, /pre-existing on main as of Dec 5, 2026; publish uses a fresh repo/)
  assert.deepEqual(parseBaselineShas(allowlist), published)
  for (const sha of published) assert.equal(baseline.has(sha), true)
  const trailer = `${'Co-authored-by'}: The Keeper <keeper@example.com>`
  const later = scanCommitHygiene([{
    hash: 'c0ffee1234567890',
    date: '2026-11-24T12:00:00.000Z',
    authorEmail: 'cursoragent@cursor.com',
    committerEmail: 'cursoragent@cursor.com',
    body: `Seal the seams.\n\n${trailer}\n`,
  }], baseline)
  assert.equal(later.trailers.length, 1)
})

test('a trailer already inside the integration baseline is not a new trailer', () => {
  const prior = '8a60bf220f16361f5a5ff95e56c7875d9808cbd7'
  const trailer = `${'Co-authored-by'}: The Keeper <keeper@example.com>`
  const row = (hash) => ({
    hash,
    date: '2026-11-24T00:00:00.000Z',
    authorEmail: 'cursoragent@cursor.com',
    committerEmail: 'cursoragent@cursor.com',
    body: `Elevate the dusk world.\n\n${trailer}\n`,
  })
  const kept = scanCommitHygiene([row(prior)], new Set([prior]))
  assert.equal(kept.trailers.length, 0)
  const later = scanCommitHygiene([row('c0ffee1234567890')], new Set([prior]))
  assert.equal(later.trailers.length, 1)
})

test('a trailer older than the clean-room window is not a new commit', () => {
  assert.equal(isNewCommit({ date: '2026-11-17T23:00:00.000Z' }), false)
  assert.equal(isNewCommit({ date: '2026-11-18T00:00:00.000Z' }), true)
  const dir = mkdtempSync(join(tmpdir(), 'solstice-old-trailer-'))
  try {
    writeClean(dir)
    const trailer = `${'Co-authored-by'}: The Keeper <${canaryMail}>`
    const report = runAudit(dir, {
      commits: [{
        hash: 'old1234',
        date: '2026-11-17T12:00:00.000Z',
        authorEmail: 'cursoragent@cursor.com',
        committerEmail: 'cursoragent@cursor.com',
        body: trailer,
      }],
    })
    const trailers = report.sections[0].checks.find((item) => item.id === 'commit-trailers')
    const mail = report.sections[0].checks.find((item) => item.id === 'commit-mail')
    assert.equal(trailers.status, 'pass')
    assert.equal(mail.status, 'pass')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('charter checks catch an unpinned Leaf, a broadcast script, a shelf path, and a sister name', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-charter-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'leaf/mint/pin.json'), JSON.stringify({
      label: 'SIMULATION / NOT DEPLOYED',
      keeperPlansToMint: true,
      pinnedSupply: 1,
      mintPaused: false,
      pinEngaged: false,
      deployed: true,
    }))
    writeFileSync(join(dir, 'leaf/mint/script/RefuseBroadcast.sol'), 'vm.startBroadcast();\n')
    writeFileSync(join(dir, 'notes/leak.md'), `${shelfPath}\n${homePath}\nhttps://github.com/keeper-house/${sister}\n`)
    const report = runAudit(dir, { sisterNames: [sister] })
    const charter = report.sections.find((section) => section.id === 'charter')
    const byId = Object.fromEntries(charter.checks.map((item) => [item.id, item]))
    assert.equal(byId['leaf-pin'].status, 'fail')
    assert.equal(byId['mint-idle'].status, 'fail')
    assert.equal(byId['sealed-paths'].status, 'fail')
    assert.equal(byId['sister-repos'].status, 'fail')
    assert.match(byId['sister-repos'].details.join('\n'), new RegExp(sister))
    assert.equal(report.exitCode, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('broken JSON, a dead relative link, and a missing import fail the integrity checks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-structure-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'data.json'), '{')
    writeFileSync(join(dir, 'notes/readme.md'), ['See ', '[gone', ']', '(./', 'missing.md).\n'].join(''))
    writeFileSync(join(dir, 'pkg/main.mjs'), ["import { leaf } from './", "missing.mjs'\n"].join(''))
    const report = runAudit(dir)
    const integrity = report.sections.find((section) => section.id === 'integrity')
    const byId = Object.fromEntries(integrity.checks.map((item) => [item.id, item]))
    assert.equal(byId.json.status, 'fail')
    assert.equal(byId.links.status, 'fail')
    assert.equal(byId.imports.status, 'fail')
    assert.equal(report.exitCode, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a link that points at a missing machine path warns and still exits 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-link-'))
  try {
    writeClean(dir)
    const outside = `${'/'}${'tmp'}${'/'}${'missing-note.md'}`
    writeFileSync(join(dir, 'notes/readme.md'), ['See ', '[the note', ']', '(', outside, ').\n'].join(''))
    const report = runAudit(dir)
    const links = report.sections[2].checks.find((item) => item.id === 'links')
    assert.equal(links.status, 'warn')
    assert.equal(report.exitCode, 0)
    assert.match(links.details.join('\n'), /missing-note/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('an import that leaves the tree warns and still exits 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-outside-'))
  try {
    writeClean(dir)
    const outside = `${'/'}${'tmp'}${'/'}${'missing-module.mjs'}`
    writeFileSync(join(dir, 'pkg/main.mjs'), `import leaf from '${outside}'\n`)
    const report = runAudit(dir)
    const imports = report.sections[2].checks.find((item) => item.id === 'imports')
    assert.equal(imports.status, 'warn')
    assert.equal(report.status, 'WARN')
    assert.equal(report.exitCode, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a site-root import resolves when the mapped file is in the tree', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-site-import-'))
  try {
    writeClean(dir)
    mkdirSync(join(dir, 'packages/shared'), { recursive: true })
    writeFileSync(join(dir, 'packages/shared/plain-nav.mjs'), 'export const focusPlainLink = () => null\n')
    writeFileSync(join(dir, 'pkg/page.mjs'), "import { focusPlainLink } from '/shared/plain-nav.mjs'\n")
    const report = runAudit(dir)
    const imports = report.sections[2].checks.find((item) => item.id === 'imports')
    assert.equal(imports.status, 'pass')
    assert.equal(report.counts.warn, 0)
    assert.equal(report.exitCode, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a site-root import with no file in the tree still warns', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-site-missing-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'pkg/page.mjs'), "import { focusPlainLink } from '/shared/missing.mjs'\n")
    const report = runAudit(dir)
    const imports = report.sections[2].checks.find((item) => item.id === 'imports')
    assert.equal(imports.status, 'warn')
    assert.match(imports.details.join('\n'), /\/shared\/missing\.mjs/)
    assert.equal(report.exitCode, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the command prints JSON and returns the scorecard exit code', () => {
  const clean = mkdtempSync(join(tmpdir(), 'solstice-cli-clean-'))
  const dirty = mkdtempSync(join(tmpdir(), 'solstice-cli-dirty-'))
  try {
    writeClean(clean)
    writeClean(dirty)
    writeFileSync(join(dirty, 'data.json'), '{')
    const pass = cli(['--root', clean, '--json'])
    assert.equal(pass.status, 0)
    const passBody = JSON.parse(pass.stdout)
    assert.equal(passBody.status, 'PASS')
    assert.equal(passBody.exitCode, 0)
    assert.equal(passBody.suite, 'solstice-preflight')
    assert.equal(pass.stdout.includes('@'), false)
    const fail = cli(['--root', dirty])
    assert.equal(fail.status, 1)
    assert.match(fail.stdout, /status: FAIL/)
    assert.match(fail.stdout, /exit 1/)
    const usage = cli(['--nope'])
    assert.equal(usage.status, 2)
    assert.equal(parseArgs(['--json', '--root', clean]).json, true)
    assert.equal(parseArgs(['--root=some/path']).root, 'some/path')
  } finally {
    rmSync(clean, { recursive: true, force: true })
    rmSync(dirty, { recursive: true, force: true })
  }
})

test('outside git every privacy hit counts as new: it fails when enforced and warns when not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-privacy-'))
  const address = ['203', '0', '113', '9'].join('.')
  try {
    writeClean(dir)
    const quiet = runAudit(dir).sections.find((section) => section.id === 'privacy')
    assert.equal(quiet.status, 'pass')
    writeFileSync(join(dir, 'notes/visit.md'), `A visit from ${address}.\n`)
    const report = runAudit(dir)
    const privacy = report.sections.find((section) => section.id === 'privacy')
    assert.equal(PRIVACY_ENFORCED, true)
    assert.equal(privacy.status, 'fail')
    assert.deepEqual(privacy.checks[0].details, ['notes/visit.md:1 ip'])
    assert.match(privacy.checks[0].summary, /1 new privacy hit on every line, no git base/)
    assert.match(privacy.checks[0].summary, /ip 1/)
    assert.match(privacy.checks[0].summary, /enforced on new hits/)
    assert.equal(report.exitCode, 1)
    const text = formatText(report)
    assert.match(text, /Public-tree privacy scan {2}FAIL/)
    assert.equal(text.includes(address), false)
    assert.equal(formatJson(report).includes(address), false)
    const relaxed = runAudit(dir, { privacyEnforced: false })
    const warned = relaxed.sections.find((section) => section.id === 'privacy')
    assert.equal(warned.status, 'warn')
    assert.match(warned.checks[0].summary, /report only/)
    assert.equal(relaxed.exitCode, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

function fixtureGit(dir, ...args) {
  const run = spawnSync('git', [
    '-c', 'user.name=Fixture Keeper',
    '-c', `user.email=fixture@${'example'}.com`,
    '-c', 'commit.gpgsign=false',
    '-c', 'core.hooksPath=/dev/null',
    ...args,
  ], { cwd: dir, encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  return run.stdout.trim()
}

test('enforcement fails a new personal-email hit in the diff and passes hits already on the base', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-privacy-diff-'))
  const address = ['203', '0', '113', '9'].join('.')
  const mail = [`${'wren'}.${'hollow'}`, `${'gmail'}.${'com'}`].join('@')
  const saved = process.env.PRIVACY_BASE
  delete process.env.PRIVACY_BASE
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/visit.md'), `A visit from ${address}.\n`)
    fixtureGit(dir, 'init', '-q', '-b', 'main')
    fixtureGit(dir, 'add', '-A')
    fixtureGit(dir, 'commit', '-q', '-m', 'Base with an existing hit')
    const base = fixtureGit(dir, 'rev-parse', 'HEAD')

    const existing = runAudit(dir, { privacyBase: base })
    const kept = existing.sections.find((section) => section.id === 'privacy')
    assert.equal(PRIVACY_ENFORCED, true)
    assert.equal(kept.status, 'pass')
    assert.match(kept.checks[0].summary, /no new privacy hit on lines added since/)
    assert.match(kept.checks[0].summary, /1 existing hit not enforced/)
    assert.equal(existing.exitCode, 0)

    fixtureGit(dir, 'checkout', '-q', '-b', 'visit')
    writeFileSync(join(dir, 'notes/visit.md'), `A visit from ${address}.\nWrite to ${mail} for the key.\n`)
    fixtureGit(dir, 'commit', '-q', '-am', 'Add a contact line')
    for (const options of [{ privacyBase: base }, {}]) {
      const fresh = runAudit(dir, options)
      const privacy = fresh.sections.find((section) => section.id === 'privacy')
      assert.equal(privacy.status, 'fail')
      assert.deepEqual(privacy.checks[0].details, ['notes/visit.md:2 email'])
      assert.match(privacy.checks[0].summary, /1 new privacy hit on lines added since/)
      assert.match(privacy.checks[0].summary, /email 1/)
      assert.match(privacy.checks[0].summary, /1 existing hit not enforced/)
      assert.equal(fresh.exitCode, 1)
      assert.equal(formatText(fresh).includes(mail), false)
      assert.equal(formatJson(fresh).includes(mail), false)
    }
    assert.match(runAudit(dir).sections.find((section) => section.id === 'privacy').checks[0].summary, /since main \(/)
  } finally {
    if (saved === undefined) delete process.env.PRIVACY_BASE
    else process.env.PRIVACY_BASE = saved
    rmSync(dir, { recursive: true, force: true })
  }
})

test('preflight accepts sourced act and bill files and an UNVERIFIED placeholder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-records-'))
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/source.md'), 'sample\r\nsecond\r\n')
    writeRecordFixture(dir, 'act.json', fixtureRecord())
    writeRecordFixture(dir, 'drafts/bill.json', fixtureRecord('bill'))
    writeRecordFixture(dir, 'unknown.json', {
      ...fixtureRecord(),
      id: 'C-102',
      status: 'UNVERIFIED',
      title: null,
      sections: [],
    })
    const report = runAudit(dir)
    assert.equal(report.status, 'PASS')
    assert.equal(recordSummary(report).status, 'pass')
    assert.match(recordSummary(report).summary, /\(3 files\)/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('malformed act or bill files fail preflight without revealing record values', () => {
  const area = mkdtempSync(join(tmpdir(), 'solstice-record-warn-'))
  const dir = join(area, 'root')
  const hidden = 'not_for_report'
  try {
    writeClean(dir)
    writeFileSync(join(dir, 'notes/source.md'), 'sample\nsecond\n')
    writeFileSync(join(area, 'source.md'), 'sample\nsecond\n')
    symlinkSync(join(area, 'source.md'), join(dir, 'notes/alias.md'))
    const bad = fixtureRecord('bill')
    bad.source = { file: `notes/${hidden}.md`, line: 1 }
    bad.sections[0].text = hidden
    bad.sections.push({ ...bad.sections[0], source: { file: `../${hidden}.md`, line: 1 } })
    bad.sections.push({ ...bad.sections[0], id: '2', source: { file: 'notes/source.md', line: 3, endLine: 2 } })
    bad[hidden] = true
    writeRecordFixture(dir, 'bad.json', bad)
    writeRecordFixture(dir, 'duplicate.json', { ...fixtureRecord('bill'), source: { file: 'notes/alias.md', line: 1 } })
    writeRecordFixture(dir, 'syntax.json', `{"title": ${hidden}`)

    const json = cli(['--root', dir, '--json'])
    assert.equal(json.status, 1)
    assert.equal(json.stdout.includes(hidden), false)
    const report = JSON.parse(json.stdout)
    assert.equal(report.status, 'FAIL')
    assert.equal(report.exitCode, 1)
    assert.equal(report.counts.fail, 1)
    assert.equal(report.reportOnlyWarnings, 0)
    const records = recordSummary(report)
    assert.equal(records.status, 'fail')
    assert.equal(records.reportOnly, undefined)
    const details = records.details.join('\n')
    assert.match(details, /council\/records\/bad\.json#: unexpected field/)
    assert.match(details, /bad\.json#\/source\/file: expected a readable repository source file/)
    assert.match(details, /bad\.json#\/sections\/0\/text: does not match the cited source lines/)
    assert.match(details, /bad\.json#\/sections\/1\/id: duplicate ID/)
    assert.match(details, /bad\.json#\/sections\/1\/source\/file: expected a repository-relative path/)
    assert.match(details, /bad\.json#\/sections\/2\/source: expected an in-bounds source line/)
    assert.match(details, /duplicate\.json#\/id: duplicate ID/)
    assert.match(details, /duplicate\.json#\/source\/file: expected a readable repository source file/)
    assert.match(details, /syntax\.json#: expected readable JSON/)
    const plain = cli(['--root', dir])
    assert.equal(plain.status, 1)
    assert.match(plain.stdout, /status: FAIL/)
    assert.match(plain.stdout, /FAIL  Malformed act or bill records/)
    assert.doesNotMatch(plain.stdout, /WARN \(report only\)/)
    assert.match(plain.stdout, /1 fail, 0 warn,/)
    assert.match(plain.stdout, /council\/records\/syntax\.json#: expected readable JSON/)
    assert.equal(plain.stdout.includes(hidden), false)
  } finally {
    rmSync(area, { recursive: true, force: true })
  }
})

test('preflight validates the existing index and proposal formats at the supplied root', () => {
  const dir = mkdtempSync(join(tmpdir(), 'solstice-legacy-records-'))
  const hidden = 'not_for_report'
  try {
    writeClean(dir)
    mkdirSync(join(dir, 'welcome-book'), { recursive: true })
    mkdirSync(join(dir, 'council/proposed'), { recursive: true })
    writeFileSync(join(dir, 'welcome-book/acts.json'), JSON.stringify({
      compiledFrom: ['notes/present.md'],
      acts: [{
        id: 'C-101', series: 'custom', number: 101, title: 'sample',
        status: 'IN_FORCE', active: false, ewt: null, text: 'sample',
        source: `notes/${hidden}.md`, clauses: [{ id: '1', title: 'sample', text: '' }],
      }],
      notInForce: [],
    }))
    const draft = join(dir, 'council/proposed/language.mjs')
    writeFileSync(draft, [
      'export const ACTS = Object.freeze({',
      '  c101: { id: "C-101", flag: "c101", kind: "custom", place: "sample",',
      '    status: "PROPOSED", title: "sample", cites: null, amends: [],',
      '    sections: [{ id: "1", title: null, text: "sample" }],',
      '  },',
      '});',
      `throw new Error("${hidden}")`,
    ].join('\n'))
    // Code elsewhere in the module must not execute.
    const output = runAudit(dir)
    const details = recordSummary(output).details.join('\n')
    assert.match(details, /acts\.json#\/acts\/0\/active:/)
    assert.match(details, /acts\.json#\/acts\/0\/source:/)
    assert.match(details, /acts\.json#\/acts\/0\/clauses\/0\/text:/)
    assert.match(details, /language\.mjs#\/ACTS\[0\]\/sections\/0\/title:/)
    assert.equal(formatJson(output).includes(hidden), false)
    assert.equal(output.exitCode, 1)
    assert.equal(recordSummary(output).status, 'fail')

    writeFileSync(draft, `export const ACTS =\n  ${hidden}()\n`)
    const invalid = runAudit(dir)
    assert.match(recordSummary(invalid).details.join('\n'), /language\.mjs:2: expected a static ACTS record map/)
    assert.equal(formatJson(invalid).includes(hidden), false)
    assert.equal(invalid.exitCode, 1)
    assert.equal(recordSummary(invalid).status, 'fail')
    writeFileSync(join(dir, 'welcome-book/acts.json'), `{"title": ${hidden}`)
    const brokenIndex = runAudit(dir)
    assert.equal(brokenIndex.exitCode, 1)
    assert.equal(formatJson(brokenIndex).includes(hidden), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the live tree fails no preflight check', () => {
  const report = audit(repoRoot)
  const text = formatText(report)
  const json = JSON.parse(formatJson(report))
  const warned = report.sections.flatMap((section) => section.checks).filter((item) => item.status === 'warn')
  const reportOnly = PRIVACY_ENFORCED ? [] : warned.filter((item) => item.id === 'privacy-scan')
  assert.equal(report.counts.fail, 0)
  assert.deepEqual(warned.filter((item) => !reportOnly.includes(item)).map((item) => item.id), [])
  const privacy = report.sections.find((section) => section.id === 'privacy').checks[0]
  if (PRIVACY_ENFORCED) assert.match(privacy.summary, /^no new privacy hit on /)
  assert.equal(report.exitCode, 0)
  assert.equal(json.exitCode, 0)
  assert.equal(json.counts.fail, 0)
  assert.equal(json.counts.warn, reportOnly.length)
  assert.ok(Number(/\((\d+) files\)/.exec(recordSummary(report).summary)?.[1]) >= 2)
  assert.match(text, new RegExp(`0 fail, ${reportOnly.length} warn`))
  assert.equal(text.includes('@'), false)
  assert.match(text, /Leaf supply is pinned at 0/)
  assert.match(text, /mint path stays idle/)
})

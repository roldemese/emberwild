import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  collectReports,
  formatRoll,
  loadRoster,
  main,
  parseArgs,
  reportingCount,
  sortGuards,
} from './ember-guard-rollcall.mjs'
import { audit } from './solstice-preflight.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(repoRoot, 'scripts/ember-guard-rollcall.mjs')
const roster = loadRoster(repoRoot)
const markdown = readFileSync(join(repoRoot, 'docs/ember-guard/ROSTER.md'), 'utf8')

const RANK_WEIGHT = {
  'Master Sergeant': 7,
  'Technical Sergeant': 6,
  Sergeant: 5,
  'Specialist 4': 4,
  'Specialist 3': 3,
  'Specialist 2': 2,
  'Specialist 1': 1,
}

function bySeniority(a, b) {
  const catches = (b.catches || 0) - (a.catches || 0)
  if (catches) return catches
  const aTime = a.firstAt || a.firstOnWall
  const bTime = b.firstAt || b.firstOnWall
  if (aTime !== bTime) return aTime < bTime ? -1 : 1
  if (a.id !== b.id) return a.id < b.id ? -1 : 1
  return 0
}

function tableRows(text) {
  return text.split('\n').flatMap((line) => {
    if (!line.startsWith('|')) return []
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
    if (!cells.length || cells[0] === 'Rank' || cells[0].startsWith('---')) return []
    return [cells]
  })
}

function passed(ids) {
  return new Map(ids.map((id) => [id, { status: 'pass', summary: 'clear' }]))
}

test('the roster is the flight of 22, and the table matches it', () => {
  assert.equal(roster.flight, 'Ember Guard')
  assert.equal(roster.commander.rank, 'Captain')
  assert.equal(roster.commander.abbr, 'Capt')
  assert.equal(roster.commander.post, 'flight commander')
  assert.equal(roster.guards.length, 22)
  assert.equal(new Set(roster.guards.map((guard) => guard.id)).size, 22)
  assert.match(markdown, /https:\/\/www\.spaceforce\.mil\/News\/Article\/2487814\/space-force-releases-service-specific-rank-names\//)
  assert.match(roster.rankSource, /spaceforce\.mil\/News\/Article\/2487814\//)
  const rows = tableRows(markdown)
  assert.equal(rows.length, roster.guards.length)
  for (const guard of roster.guards) {
    const row = rows.find((cells) => cells[2] === guard.id)
    assert.ok(row, guard.id)
    assert.equal(row[0], guard.rank)
    assert.equal(row[1], guard.abbr)
    assert.equal(row[3], guard.duty)
    assert.equal(row[4], `${guard.firstOnWall} ${guard.firstCommit}`)
    assert.equal(row[5], guard.catches == null ? 'none found' : String(guard.catches))
    assert.equal(row[6], guard.post)
  }
})

test('lead guards are the senior member of each section, and the rest are specialists', () => {
  const sections = ['privacy', 'history', 'structure', 'records']
  assert.deepEqual([...new Set(roster.guards.map((guard) => guard.section))].sort(), [...sections].sort())
  const leads = []
  for (const section of sections) {
    const members = roster.guards.filter((guard) => guard.section === section)
    const senior = [...members].sort(bySeniority)[0]
    const lead = members.find((guard) => guard.post.startsWith('lead guard'))
    assert.equal(lead.id, senior.id)
    assert.ok(['Sergeant', 'Technical Sergeant', 'Master Sergeant'].includes(lead.rank))
    leads.push(lead)
    for (const member of members.filter((guard) => guard !== lead)) {
      assert.equal(member.post, 'member')
      assert.match(member.rank, /^Specialist [1-4]$/)
    }
  }
  const rankedLeads = [...leads].sort(bySeniority)
  for (let i = 1; i < rankedLeads.length; i += 1) {
    assert.ok(RANK_WEIGHT[rankedLeads[i - 1].rank] >= RANK_WEIGHT[rankedLeads[i].rank])
  }
  const specialists = roster.guards.filter((guard) => guard.post === 'member').sort(bySeniority)
  for (let i = 1; i < specialists.length; i += 1) {
    assert.ok(RANK_WEIGHT[specialists[i - 1].rank] >= RANK_WEIGHT[specialists[i].rank])
  }
})

test('a clear roll is rank order and a warning reports', () => {
  const order = sortGuards(roster.guards).map((guard) => guard.id)
  const text = formatRoll(roster, passed(order))
  assert.match(text, /^Ember Guard roll call\n\nCapt {2}rollcall {2}flight commander {2}present, at the desk\n/)
  assert.match(text, /Captain: all clear\n$/)
  const lines = text.trim().split('\n').filter((line) => line && !line.startsWith('Ember') && !line.startsWith('Captain'))
  assert.deepEqual(lines.slice(1).map((line) => line.split('  ')[1]), order)
  assert.ok(lines.findIndex((line) => line.startsWith('MSgt')) < lines.findIndex((line) => line.startsWith('TSgt')))
  assert.ok(lines.findIndex((line) => line.startsWith('TSgt')) < lines.findIndex((line) => line.startsWith('Sgt')))
  const reports = passed(order)
  reports.set('file-contact', { status: 'warn', summary: 'tracked files carry a phone or street pattern (1)' })
  const warned = formatRoll(roster, reports)
  assert.match(warned, /Spc4 {2}file-contact {2}member {2}tracked files carry a phone or street pattern \(1\)/)
  assert.match(warned, /Captain: 1 reporting/)
  assert.equal(reportingCount(roster, reports), 1)
})

test('the roll runs the preflight checks and both privacy scans', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ember-guard-'))
  try {
    mkdirSync(join(dir, 'estates'))
    const mail = ['keeper.canary', 'audit.invalid'].join('@')
    writeFileSync(join(dir, 'estates/note.md'), `Write ${mail} here.\n`)
    const reports = collectReports(dir)
    const preflightIds = audit(dir).sections.flatMap((section) => section.checks.map((item) => item.id))
    assert.equal(preflightIds.length, 20)
    assert.deepEqual(
      [...reports.keys()].sort(),
      [...preflightIds, 'privacy', 'privacy-check'].sort(),
    )
    assert.deepEqual([...reports.keys()].sort(), roster.guards.map((guard) => guard.id).sort())
    assert.equal(reports.get('privacy').status, 'fail')
    assert.match(reports.get('privacy').summary, /privacy scan: 1 hit/)
    assert.equal(reports.get('privacy-check').status, 'fail')
    assert.match(reports.get('privacy-check').summary, /email/)
    const text = formatRoll(roster, reports)
    assert.match(text, /Captain: \d+ reporting/)
    assert.equal(reportingCount(roster, reports) > 0, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the command writes the roll only when asked, and rejects a bad argument', () => {
  assert.equal(parseArgs(['--root=']).root, '')
  assert.throws(() => parseArgs(['--root']), /missing value for --root/)
  assert.throws(() => parseArgs(['--nope']), /unknown argument --nope/)
  const dir = mkdtempSync(join(tmpdir(), 'ember-guard-cli-'))
  const out = join(dir, 'out.txt')
  const err = join(dir, 'err.txt')
  const written = join(dir, 'LAST_ROLLCALL.md')
  try {
    const code = main(['--root', dir, '--write'], {
      stdout: { write: (text) => writeFileSync(out, text) },
      stderr: { write: (text) => writeFileSync(err, text) },
      exit: (status) => status,
      writePath: written,
    })
    assert.equal(code, 1)
    const text = readFileSync(out, 'utf8')
    assert.equal(readFileSync(written, 'utf8'), text)
    assert.match(text, /no estate files to check/)
    assert.match(text, /Captain: \d+ reporting/)
    rmSync(written)
    const quiet = main(['--root', dir], {
      stdout: { write: () => {} },
      stderr: { write: () => {} },
      exit: (status) => status,
      writePath: written,
    })
    assert.equal(quiet, 1)
    assert.equal(existsSync(written), false)
    const bad = main(['--roll'], {
      stdout: { write: () => {} },
      stderr: { write: (chunk) => writeFileSync(err, chunk) },
      exit: (status) => status,
    })
    assert.equal(bad, 2)
    assert.match(readFileSync(err, 'utf8'), /unknown argument --roll/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  const refused = spawnSync(process.execPath, [script, '--roll'], { encoding: 'utf8' })
  assert.equal(refused.status, 2)
  assert.match(refused.stderr, /unknown argument --roll/)
})

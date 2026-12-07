import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { check } from './solstice/common.mjs'
import {
  GUEST_CLEAN,
  GUEST_HOSTILE,
  assemble,
  formatJson,
  formatText,
  parseArgs,
  runStress,
  stressClock,
  stressGuestLog,
  stressMint,
  stressRules,
} from './solstice-stress.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(repoRoot, 'scripts/solstice-stress.mjs')

function cli(args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
}

test('arguments accept json and refuse anything else', () => {
  assert.equal(parseArgs(['--json']).json, true)
  assert.equal(parseArgs([]).json, false)
  assert.throws(() => parseArgs(['--nope']), /unknown argument/)
})

test('the scorecard names a failure and exits 1', () => {
  const report = assemble([
    {
      id: 'clock',
      title: 'Countdown clock',
      status: 'fail',
      checks: [check('solstice', 'fail', 'the solstice instant drifted', ['one millisecond early'])],
    },
  ])
  assert.equal(report.status, 'FAIL')
  assert.equal(report.exitCode, 1)
  assert.equal(report.counts.fail, 1)
  const text = formatText(report)
  assert.match(text, /status: FAIL/)
  assert.match(text, /1 fail, 0 warn, 0 pass/)
  assert.match(text, /exit 1/)
  const body = JSON.parse(formatJson(report))
  assert.equal(body.suite, 'solstice-stress')
  assert.equal(body.exitCode, 1)
})

test('the countdown clock holds the solstice, Year 2, and the Year 8 anniversary', () => {
  const clock = stressClock()
  assert.equal(clock.status, 'pass')
  const text = clock.checks.map((item) => item.summary).join('\n')
  assert.match(text, /12:50 PM EWT/)
  assert.match(text, /Year 2/)
  assert.match(text, /Year 8/)
  assert.match(text, /malformed timestamp is refused/)
})

test('every sealed and in-force rule survives boundary and malformed input', () => {
  const rules = stressRules()
  assert.equal(rules.status, 'pass', rules.checks.flatMap((item) => item.details || []).join('\n'))
  assert.match(rules.checks[0].summary, /sealed and in-force rules held/)
  assert.match(rules.checks[1].summary, /142/)
})

test('a small guest log refuses identifying payloads and detects bit flips', () => {
  const guests = stressGuestLog({ clean: 12, hostile: 20 })
  assert.equal(guests.status, 'pass', guests.checks.flatMap((item) => item.details || []).join('\n'))
  assert.match(guests.checks.map((item) => item.summary).join('\n'), /SHA-256 chain replay holds/)
  assert.match(guests.checks.map((item) => item.summary).join('\n'), /single-bit flips detected/)
})

test('the default guest-log lane is at least 5000 entries', () => {
  assert.equal(GUEST_CLEAN + (GUEST_HOSTILE * 2) >= 5000, true)
})

test('Leaf stays pinned at 0 and a round-replay yes does not count', () => {
  const mint = stressMint(repoRoot)
  assert.equal(mint.status, 'pass', mint.checks.flatMap((item) => item.details || []).join('\n'))
  const text = mint.checks.map((item) => item.summary).join('\n')
  assert.match(text, /pinned at 0/)
  assert.match(text, /mint path stays idle/)
  assert.match(text, /round-replay yeses fail cleanly/)
})

test('the harness passes with zero failures', { timeout: 120000 }, () => {
  const report = runStress()
  const text = formatText(report)
  assert.equal(report.status, 'PASS', text)
  assert.equal(report.counts.fail, 0)
  assert.equal(report.counts.warn, 0)
  assert.equal(report.exitCode, 0)
  assert.match(text, /0 fail, 0 warn/)
  assert.match(text, /5\d{3} synthetic entries/)
  assert.equal(text.includes('@'), false)
  const body = JSON.parse(formatJson(report))
  assert.equal(body.suite, 'solstice-stress')
  assert.equal(body.counts.fail, 0)
  assert.equal(body.counts.warn, 0)
})

test('the command prints the scorecard', { timeout: 120000 }, () => {
  const pass = cli(['--json'])
  assert.equal(pass.status, 0, pass.stdout + pass.stderr)
  const body = JSON.parse(pass.stdout)
  assert.equal(body.status, 'PASS')
  assert.equal(body.exitCode, 0)
  assert.equal(body.counts.fail, 0)
  assert.equal(body.counts.warn, 0)
  assert.equal(pass.stdout.includes('@'), false)
  const usage = cli(['--nope'])
  assert.equal(usage.status, 2)
  assert.match(usage.stderr, /unknown argument/)
})

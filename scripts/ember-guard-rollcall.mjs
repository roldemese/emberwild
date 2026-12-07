/**
 * Ember Guard roll call.
 * The captain runs the preflight checks and the two privacy scans, then reads
 * the flight back in rank order from docs/ember-guard/roster.json.
 *
 *   npm run guard:rollcall
 *   node scripts/ember-guard-rollcall.mjs --write
 *   node scripts/ember-guard-rollcall.mjs --root <fixture>
 *
 * Exit 0 when every guard is clear. Exit 1 when any guard reports. Exit 2 on a bad argument.
 * The report is written to docs/ember-guard/LAST_ROLLCALL.md only with --write.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkPrivacy } from './privacy_check.mjs'
import { scanPublicTree } from './privacy-scan.mjs'
import { audit, defaultRoot } from './solstice-preflight.mjs'

const RANK = [
  'Captain',
  'Master Sergeant',
  'Technical Sergeant',
  'Sergeant',
  'Specialist 4',
  'Specialist 3',
  'Specialist 2',
  'Specialist 1',
]

export function rosterPath(root) {
  return join(root, 'docs/ember-guard/roster.json')
}

export function loadRoster(root) {
  return JSON.parse(readFileSync(rosterPath(root), 'utf8'))
}

export function sortGuards(guards) {
  return [...guards].sort((a, b) => {
    const byRank = RANK.indexOf(a.rank) - RANK.indexOf(b.rank)
    if (byRank) return byRank
    const aTime = a.firstAt || a.firstOnWall
    const bTime = b.firstAt || b.firstOnWall
    if (aTime !== bTime) return aTime < bTime ? -1 : 1
    if (a.id !== b.id) return a.id < b.id ? -1 : 1
    return 0
  })
}

function oneLine(summary) {
  return String(summary || 'did not run').split('\n')[0]
}

export function collectReports(root) {
  const reports = new Map()
  const scorecard = audit(root)
  for (const section of scorecard.sections) {
    for (const item of section.checks) {
      reports.set(item.id, { status: item.status, summary: oneLine(item.summary) })
    }
  }
  try {
    const scan = scanPublicTree(root)
    const count = scan.hits.length
    reports.set('privacy', count
      ? { status: 'fail', summary: `privacy scan: ${count} ${count === 1 ? 'hit' : 'hits'}` }
      : { status: 'pass', summary: 'privacy scan: no hits' })
  } catch (error) {
    reports.set('privacy', { status: 'fail', summary: oneLine(`privacy scan did not run (${error.message})`) })
  }
  try {
    const estate = checkPrivacy(root)
    reports.set('privacy-check', estate.ok
      ? { status: 'pass', summary: `privacy check: pass (${estate.files} files)` }
      : {
        status: 'fail',
        summary: estate.findings.length === 1
          ? oneLine(estate.findings[0])
          : `privacy check: ${estate.findings.length} findings`,
      })
  } catch (error) {
    reports.set('privacy-check', { status: 'fail', summary: oneLine(`privacy check did not run (${error.message})`) })
  }
  return reports
}

export function formatRoll(roster, reports) {
  const lines = ['Ember Guard roll call', '']
  const commander = roster.commander
  lines.push(`${commander.abbr}  ${commander.id}  ${commander.post}  present, at the desk`)
  let reporting = 0
  for (const guard of sortGuards(roster.guards)) {
    const report = reports.get(guard.id)
    if (!report || report.status !== 'pass') {
      reporting += 1
      lines.push(`${guard.abbr}  ${guard.id}  ${guard.post}  ${oneLine(report?.summary)}`)
    } else {
      lines.push(`${guard.abbr}  ${guard.id}  ${guard.post}  present, clear`)
    }
  }
  lines.push('')
  lines.push(reporting ? `Captain: ${reporting} reporting` : 'Captain: all clear')
  return `${lines.join('\n')}\n`
}

export function reportingCount(roster, reports) {
  return roster.guards.filter((guard) => reports.get(guard.id)?.status !== 'pass').length
}

export function parseArgs(argv) {
  const args = { write: false, root: null }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--write') args.write = true
    else if (token === '--root') {
      const value = argv[i + 1]
      if (!value) throw new Error('missing value for --root')
      args.root = value
      i += 1
    } else if (token.startsWith('--root=')) args.root = token.slice('--root='.length)
    else throw new Error(`unknown argument ${token}`)
  }
  return args
}

function scriptRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

export function main(argv = process.argv.slice(2), io = {}) {
  const stdout = io.stdout || process.stdout
  const stderr = io.stderr || process.stderr
  const exit = io.exit || ((code) => process.exit(code))
  let args
  try {
    args = parseArgs(argv)
  } catch (error) {
    stderr.write(`${error.message}\n`)
    return exit(2)
  }
  const root = args.root || defaultRoot()
  const home = io.home || scriptRoot()
  const roster = loadRoster(home)
  const reports = collectReports(root)
  const text = formatRoll(roster, reports)
  stdout.write(text)
  if (args.write) {
    const dest = io.writePath || join(home, 'docs/ember-guard/LAST_ROLLCALL.md')
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, text)
  }
  return exit(reportingCount(roster, reports) ? 1 : 0)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) main()

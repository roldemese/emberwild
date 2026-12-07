/**
 * Solstice clean-room pre-flight.
 * Read-only. One command checks privacy, charter invariants, and structure.
 * The public-tree privacy scan is enforced on lines the change adds.
 * Hits already on the base are counted and do not fail the run.
 * PRIVACY_ENFORCED in scripts/solstice/privacy.mjs stays true.
 *
 *   npm run preflight
 *   npm run preflight -- --json
 *   node scripts/solstice-preflight.mjs --root <fixture>
 *   node scripts/solstice-preflight.mjs --commits <rev-range> --accept-baseline <file>
 *
 * Exit 0 when nothing fails. Exit 1 when a check fails. Exit 2 on a bad argument.
 * Warnings stay on the scorecard and do not change the exit code.
 */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CLEAN_ROOM_SINCE, listFiles, loadTexts } from './solstice/common.mjs'
import { checkCharter } from './solstice/charter.mjs'
import { checkHygiene, loadTrailerBaseline, parseBaselineShas, readCommits } from './solstice/hygiene.mjs'
import { checkIntegrity } from './solstice/integrity.mjs'
import { glassSection } from './solstice/glass.mjs'
import { checkAgentSurface } from './solstice/agent-surface.mjs'
import { privacySection } from './solstice/privacy.mjs'
import { checkCouncilRecords } from './solstice/records.mjs'
import { formatJson, formatText, overall } from './solstice/report.mjs'

export function audit(root, options = {}) {
  const resolved = resolve(root)
  const files = options.files || listFiles(resolved)
  const docs = options.docs || loadTexts(resolved, files)
  const commits = options.commits
    || (options.skipGit ? [] : readCommits(resolved, options.commitRange))
  const trailerBaseline = options.trailerBaseline
    || (options.commits || options.skipGit ? new Set() : loadTrailerBaseline(resolved))
  if (!options.trailerBaseline && options.acceptBaseline) {
    for (const sha of parseBaselineShas(readFileSync(options.acceptBaseline, 'utf8'))) trailerBaseline.add(sha)
  }
  const sections = [
    checkHygiene(docs, commits, trailerBaseline),
    checkCharter(resolved, docs, options),
    checkIntegrity(resolved, files, docs),
    glassSection(resolved),
    checkCouncilRecords(resolved, files),
    checkAgentSurface(resolved, files, options),
    privacySection(resolved, options),
  ]
  const summary = overall(sections)
  return {
    suite: 'solstice-preflight',
    window: CLEAN_ROOM_SINCE,
    ...summary,
    sections,
  }
}

export function parseArgs(argv) {
  const args = { json: false, root: null, commitRange: null, acceptBaseline: null }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--json') args.json = true
    else if (token === '--root' || token === '--commits' || token === '--accept-baseline') {
      const value = argv[i + 1]
      if (!value) throw new Error(`missing value for ${token}`)
      if (token === '--root') args.root = value
      else if (token === '--commits') args.commitRange = value
      else args.acceptBaseline = value
      i += 1
    } else if (token.startsWith('--root=')) args.root = token.slice('--root='.length)
    else if (token.startsWith('--commits=')) args.commitRange = token.slice('--commits='.length)
    else if (token.startsWith('--accept-baseline=')) args.acceptBaseline = token.slice('--accept-baseline='.length)
    else throw new Error(`unknown argument ${token}`)
  }
  return args
}

export function defaultRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  const report = audit(args.root || defaultRoot(), {
    commitRange: args.commitRange,
    acceptBaseline: args.acceptBaseline,
  })
  process.stdout.write(`${args.json ? formatJson(report) : formatText(report)}\n`)
  process.exit(report.exitCode)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) main()

/**
 * Helpers for the versioned git hooks.
 * commit-msg strips Co-authored-by trailers.
 * pre-push asks this file whether a new append-only finding is in the push.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseBaselineShas } from './solstice/hygiene.mjs'
import { chronicleFindings } from '../verifier/chronicle-verify.mjs'

const TRAILER = /^[ \t]*co-authored-by[ \t]*:/i

export function stripCoAuthoredBy(text) {
  const source = String(text)
  const ended = source.endsWith('\n')
  const kept = source.split('\n').filter((line) => !TRAILER.test(line))
  const body = kept.join('\n')
  if (ended && body !== '' && !body.endsWith('\n')) return `${body}\n`
  return body
}

export function newHistoryFindings(findings, rangeHashes, baseline) {
  const allowed = baseline instanceof Set ? baseline : new Set(baseline)
  const range = rangeHashes instanceof Set ? rangeHashes : new Set(rangeHashes)
  return findings.filter((item) => item.hash && range.has(item.hash) && !allowed.has(item.hash))
}

export function commitsInRange(root, range) {
  const out = execFileSync('git', ['rev-list', range], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return new Set(out.split('\n').filter(Boolean))
}

export function appendCheck(root, range, baselineText) {
  const baseline = new Set(parseBaselineShas(baselineText))
  const rangeHashes = commitsInRange(root, range)
  const findings = chronicleFindings(root).findings
  return newHistoryFindings(findings, rangeHashes, baseline)
}

function ownRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

function parseCli(argv) {
  const args = { strip: null, appendCheck: false, range: null, baseline: null, root: ownRoot() }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--strip') {
      const value = argv[i + 1]
      if (!value) throw new Error('missing value for --strip')
      args.strip = value
      i += 1
    } else if (token === '--append-check') args.appendCheck = true
    else if (token === '--range' || token === '--baseline' || token === '--root') {
      const value = argv[i + 1]
      if (!value) throw new Error(`missing value for ${token}`)
      if (token === '--range') args.range = value
      else if (token === '--baseline') args.baseline = value
      else args.root = value
      i += 1
    } else throw new Error(`unknown argument ${token}`)
  }
  return args
}

function main() {
  let args
  try {
    args = parseCli(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  if (args.strip) {
    writeFileSync(args.strip, stripCoAuthoredBy(readFileSync(args.strip, 'utf8')))
    return
  }
  if (args.appendCheck) {
    if (!args.range || !args.baseline) {
      console.error('append check needs --range and --baseline')
      process.exit(2)
    }
    const fresh = appendCheck(args.root, args.range, readFileSync(args.baseline, 'utf8'))
    if (fresh.length) {
      for (const item of fresh) console.error(`${item.hash.slice(0, 7)} ${item.file} ${item.kind}`)
      process.exit(1)
    }
    return
  }
  console.error('nothing to do')
  process.exit(2)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) main()

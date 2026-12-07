/**
 * Shared by the two build commands.
 *
 * A build writes only inside its own out folder. With --check it writes
 * nothing and says whether the files on disk still match the shelf.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { formatReport } from './cleanroom.mjs'
import { BUNDLE_PATH, compareBundles, gateOutputs } from './compile.mjs'

export const HERE = dirname(fileURLToPath(import.meta.url))

/** Say which lines were added, recarved, moved, or removed since the bundle on disk was built. */
function reportMoves(before, after, log) {
  let moves
  try {
    moves = compareBundles(JSON.parse(before), JSON.parse(after))
  } catch {
    return
  }
  const say = (word, ids) => {
    if (ids.length) log(`  ${word}: ${ids.join(', ')}`)
  }
  say('lines added', moves.added)
  say('lines whose cited text changed in place', moves.recarved)
  say('lines that moved in their file or in time', moves.moved)
  say('lines removed', moves.removed)
}

export function parseArgs(argv) {
  const args = { check: false, root: null, out: null, quiet: false }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--check') args.check = true
    else if (token === '--quiet') args.quiet = true
    else if (token === '--root' || token === '--out') {
      const value = argv[i + 1]
      if (!value) throw new Error(`missing value for ${token}`)
      args[token.slice(2)] = value
      i += 1
    } else if (token.startsWith('--root=')) args.root = token.slice('--root='.length)
    else if (token.startsWith('--out=')) args.out = token.slice('--out='.length)
    else throw new Error(`unknown argument ${token}`)
  }
  return args
}

export function defaultRoot() {
  return join(HERE, '..')
}

/**
 * Gate the outputs, then write them or check them.
 * Returns 0 when all is well, and 1 when the gate fails or a checked file is stale.
 */
export function deliver({ built, outputs, outDir, check, log = console.log }) {
  const report = gateOutputs(built, outputs)
  if (report.status !== 'PASS') {
    log(formatReport(report))
    log('Nothing was written.')
    return 1
  }
  const base = resolve(outDir)
  let stale = 0
  for (const output of outputs) {
    const full = join(base, ...output.path.split('/'))
    const current = existsSync(full) ? readFileSync(full, 'utf8') : null
    if (check) {
      if (current !== output.text) {
        stale += 1
        log(`stale: ${output.path}`)
        if (output.path === BUNDLE_PATH && current !== null) reportMoves(current, output.text, log)
      }
      continue
    }
    if (current === output.text) {
      log(`unchanged: ${output.path}`)
      continue
    }
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, output.text)
    log(`wrote: ${output.path}`)
  }
  if (check && stale) {
    log('The shelf has moved since these files were built. Run: node chronicle-atlas/build-folio.mjs')
    return 1
  }
  log(`clean-room gate: ${report.status} (${report.checks.length} checks)`)
  return 0
}

/**
 * Solstice packager.
 * Runs the clean-room gates, builds the world, and writes staging/solstice.
 * It does not publish that tree. It does not rewrite a published commit.
 *
 *   npm run package:solstice
 */
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { flag } from '../council/flags.mjs'
import { copyStaging } from '../tools/civic.mjs'
import { sealGlass } from './solstice/glass.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
export const STAGING = join(root, 'staging/solstice')

export const GATES = Object.freeze([
  Object.freeze({ label: 'preflight', cmd: 'npm', args: ['run', 'preflight'], clean: true }),
  Object.freeze({ label: 'verify:chronicle', cmd: 'npm', args: ['run', 'verify:chronicle'], clean: true }),
  Object.freeze({ label: 'drill', cmd: 'npm', args: ['run', 'drill'], clean: false }),
  Object.freeze({ label: 'stress', cmd: 'npm', args: ['run', 'stress'], clean: true }),
  Object.freeze({ label: 'test', cmd: 'npm', args: ['test'], clean: false }),
  Object.freeze({ label: 'build', cmd: 'npm', args: ['run', 'build'], clean: false }),
])

export function scoreClean(label, text) {
  const problems = []
  for (const match of String(text).matchAll(/(\d+) fail, (\d+) warn, (\d+) pass/g)) {
    if (match[1] !== '0' || match[2] !== '0') problems.push(`${label}: ${match[0]}`)
  }
  for (const match of String(text).matchAll(/SCORE\s+(\S+)\s+(\d+) pass, (\d+) warn, (\d+) fail/g)) {
    if (match[1] !== 'PASS' || match[3] !== '0' || match[4] !== '0') problems.push(`${label}: ${match[0]}`)
  }
  return problems
}

function runGate(gate) {
  const result = spawnSync(gate.cmd, gate.args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  })
  process.stdout.write(result.stdout || '')
  process.stderr.write(result.stderr || '')
  if (result.status !== 0) {
    console.error(`${gate.label} exited ${result.status}`)
    return result.status || 1
  }
  if (gate.clean) {
    const problems = scoreClean(gate.label, `${result.stdout || ''}\n${result.stderr || ''}`)
    if (problems.length) {
      console.error(problems.join('\n'))
      return 1
    }
  }
  return 0
}

export function stageSolstice(dist, dest) {
  if (!existsSync(join(dist, 'index.html'))) {
    throw new Error('dist/index.html is missing. The build did not produce a world.')
  }
  if (!existsSync(join(dist, 'porch.html'))) {
    throw new Error('dist/porch.html is missing. The build did not carry the porch.')
  }
  rmSync(dest, { recursive: true, force: true })
  copyStaging(dist, dest)
  const lines = [
    'Solstice staging tree',
    'Not published. This packager does not publish.',
    'This tree is the built world plus the civic pages.',
    'Leaf stays at 0. E-0000 stays at 0 chits. The roll stays 8 + 0 + 134 = 142.',
    'The packager does not rewrite a published commit.',
  ]
  if (flag('d11') || flag('q7HoldUntilYear1') || flag('q7KeeperCopy') || flag('q7DoNotCopy')) {
    lines.push('Publish ruling recorded. This packager still does not copy the tree.')
  }
  lines.push('')
  writeFileSync(join(dest, 'PACKAGE.txt'), lines.join('\n'))
}

function main() {
  for (const gate of GATES) {
    const code = runGate(gate)
    if (code !== 0) process.exit(code)
  }
  stageSolstice(join(root, 'dist'), STAGING)
  const glass = sealGlass(STAGING)
  if (!glass.pass) {
    const lines = [
      ...glass.hits.trackers.map((item) => `tracker: ${item}`),
      ...glass.hits.beacons.map((item) => `beacon: ${item}`),
      ...glass.hits.fetches.map((item) => `fetch: ${item}`),
      ...glass.hits.cookies.map((item) => `cookie: ${item}`),
    ]
    console.error(lines.join('\n') || 'Glass Pockets failed')
    process.exit(1)
  }
  console.log(`staged ${STAGING}`)
  console.log('glass pockets clear')
  console.log('not published')
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) main()

/**
 * SIMULATION / NOT DEPLOYED
 * Run the governance fuzzer and the Foundry audit campaign.
 * Does not write a shelf, mint a leaf, or broadcast a transaction.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const forgeHome = join(homedir(), '.foundry', 'bin')
const forge = [process.env.FORGE, 'forge', join(forgeHome, 'forge')].filter(Boolean).find((path) => path === 'forge' || existsSync(path))

const fuzz = spawnSync(process.execPath, [join(here, 'fuzz-governance.mjs')], { cwd: root, stdio: 'inherit' })
if ((fuzz.status ?? 1) !== 0) process.exit(fuzz.status ?? 1)

if (!forge) {
  console.error('Forge is not installed.')
  process.exit(1)
}
const foundry = spawnSync(forge, ['test', '--root', join(here, 'foundry'), '--no-dynamic-test-linking'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, PATH: `${process.env.PATH}:${forgeHome}` },
})
process.exit(foundry.status ?? 1)

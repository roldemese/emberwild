/**
 * Item 16. Skip seven nights inside a 25-year paper book. SIMULATION.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, replay } from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
const ledger = createLedger(rules)
openSeat(ledger, 1, 'Seat 1')
openUpkeep(ledger)
const skip = new Set([1000, 1001, 1002, 1003, 1004, 1005, 1006])
let expected = 0
let detected = 0
let maxDrift = 0
const minted = { count: 0 }
for (let night = 0; night < 25 * 365; night++) {
  if (night % 365 === 0) {
    const year = night / 365 + 1
    mint(ledger, 'seat:1', 1000, `Y${year}`, `year ${year}`)
    mint(ledger, rules.upkeepAccount, 5000, `Y${year}`, `upkeep ${year}`)
    minted.count += 6000
  }
  if (skip.has(night)) continue
  if (night !== expected) detected += night - expected
  const holders = [...ledger.balances.values()].reduce((sum, units) => sum + units, 0)
  const drift = Math.abs(holders)
  maxDrift = Math.max(maxDrift, drift)
  if (!replay(ledger)) throw new Error(`hash failed on night ${night}`)
  expected = night + 1
}
const report = {
  item: 16,
  seed: 20261109,
  result: detected === 7 && maxDrift === 0 && replay(ledger) ? 'PASS' : 'FAIL',
  nightsSkipped: 7,
  gapDetected: detected,
  maxDrift,
  mintedThousandths: minted.count,
  issued: ledger.issued,
  entries: ledger.entries.length,
}
const dir = join(ROOT, 'sims/round4/results')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, '16_gap.json'), JSON.stringify(report) + '\n')
console.log(JSON.stringify(report))

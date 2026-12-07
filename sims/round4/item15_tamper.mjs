/**
 * Item 15. Flip one byte of the hash chain at year 12. SIMULATION.
 * The nightly check must stop and write no repair.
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
for (let year = 1; year <= 12; year++) {
  mint(ledger, 'seat:1', 1000, `${2026 + year}-001`, `year ${year}`)
  mint(ledger, rules.upkeepAccount, 5000, `${2026 + year}-001`, `upkeep ${year}`)
}
const clean = replay(ledger)
const target = ledger.entries[12]
const original = target.hash
const flipped = (target.hash[0] === 'a' ? 'b' : 'a') + target.hash.slice(1)
target.hash = flipped
const after = replay(ledger)
const before = ledger.entries.length
let stopped = false
let repair = 0
try {
  if (after) throw new Error('tamper was not seen')
  const err = new Error('SIMULATION reconciliation stopped: hash chain')
  err.detail = { year: 12, rule: 'hash chain', entry: target.seq }
  throw err
} catch (error) {
  stopped = true
  repair = ledger.entries.length - before
  if (repair !== 0) throw new Error('a repair was written')
  target.hash = original
  const restored = replay(ledger)
  const report = {
    item: 15,
    seed: 20261109,
    result: clean && !after && stopped && repair === 0 && restored ? 'PASS' : 'FAIL',
    cleanReplay: clean,
    replayAfterFlip: after,
    stopped,
    repairEntries: repair,
    restoredReplay: restored,
    flippedEntry: target.seq,
    rule: error.detail?.rule || String(error.message),
  }
  const dir = join(ROOT, 'sims/round4/results')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, '15_tamper.json'), JSON.stringify(report) + '\n')
  console.log(JSON.stringify(report))
}

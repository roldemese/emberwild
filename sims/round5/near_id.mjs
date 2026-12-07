/**
 * Item (e). A request id that is one character off still passes the smallest guard.
 * SIMULATION. Engine not edited.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, stewardSpend } from '../../leaf/ledger.mjs'

const rules = loadRules(join(dirname(fileURLToPath(import.meta.url)), '../../content/leaf_rules.json'))
const ledger = createLedger(rules)
openSeat(ledger, 1, 'Seat 1')
openUpkeep(ledger)
mint(ledger, 'seat:1', 5000, '2027-01-01', 'year')
const seen = new Set()
function guard(id, units) {
  if (seen.has(id)) throw new Error('seen')
  stewardSpend(ledger, { seat: 1, townName: 'Seat 1', units, date: '2027-02-01', requestId: id, stewardRole: 'steward' })
  seen.add(id)
}
guard('req-same', 1000)
let exact = 'posted'
try { guard('req-same', 1000) } catch (error) { exact = String(error.message) }
guard('req-same-2', 1000)
guard('Req-same', 1000)
const report = {
  item: 'e',
  seed: 20261109,
  result: exact === 'seen' && (ledger.balances.get('border:steward-spend') || 0) === 3000 ? 'PASS' : 'FAIL',
  exactRepeat: exact,
  thousandthsMoved: ledger.balances.get('border:steward-spend') || 0,
  reading: 'The set stops req-same. It does not stop req-same-2 or Req-same. Those two extra posts move 2 more Leaf.',
}
writeFileSync(new URL('./results/e_near_id.json', import.meta.url), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report))

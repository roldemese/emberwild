/**
 * Item (b). What a duplicate request id allows, and the smallest paper guard.
 * The engine is not edited. SIMULATION.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, stewardSpend } from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))

function scratch() {
  const ledger = createLedger(rules)
  openSeat(ledger, 1, 'Seat 1')
  openSeat(ledger, 2, 'Seat 2')
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 5000, '2027-01-01', 'year')
  mint(ledger, 'seat:2', 5000, '2027-01-01', 'year')
  return ledger
}

const openDoor = scratch()
stewardSpend(openDoor, { seat: 1, townName: 'Seat 1', units: 1000, date: '2027-02-01', requestId: 'req-same', stewardRole: 'steward' })
stewardSpend(openDoor, { seat: 1, townName: 'Seat 1', units: 1000, date: '2027-02-02', requestId: 'req-same', stewardRole: 'steward' })
stewardSpend(openDoor, { seat: 2, townName: 'Seat 2', units: 1000, date: '2027-02-03', requestId: 'req-same', stewardRole: 'steward' })
const posts = openDoor.entries.filter((entry) => entry.requestId === 'req-same').length
const spent = (openDoor.balances.get('border:steward-spend') || 0)

const seen = new Set()
function guard(ledger, args) {
  if (seen.has(args.requestId)) throw new Error('paper guard: that request id was already posted')
  const entry = stewardSpend(ledger, args)
  seen.add(args.requestId)
  return entry
}
const closed = scratch()
guard(closed, { seat: 1, townName: 'Seat 1', units: 1000, date: '2027-02-01', requestId: 'req-same', stewardRole: 'steward' })
let second = 'posted'
let third = 'posted'
try {
  guard(closed, { seat: 1, townName: 'Seat 1', units: 1000, date: '2027-02-02', requestId: 'req-same', stewardRole: 'steward' })
} catch (error) {
  second = String(error.message)
}
try {
  guard(closed, { seat: 2, townName: 'Seat 2', units: 1000, date: '2027-02-03', requestId: 'req-same', stewardRole: 'steward' })
} catch (error) {
  third = String(error.message)
}
const report = {
  item: 'b',
  seed: 20261109,
  result: posts === 3 && spent === 3000 && second.startsWith('paper guard') && third.startsWith('paper guard') && (closed.balances.get('border:steward-spend') || 0) === 1000 ? 'PASS' : 'FAIL',
  engineAllows: {
    postsWithSameId: posts,
    seatsDebited: [1, 1, 2],
    thousandthsMoved: spent,
    reading: 'One written request debits seat 1 twice and seat 2 once. The border receives 3 Leaf.',
  },
  smallestGuard: 'Remember the request id. Reject any later post that repeats it. No other check is required.',
  withGuard: {
    second: second,
    third: third,
    thousandthsMoved: closed.balances.get('border:steward-spend') || 0,
  },
}
const dir = join(ROOT, 'sims/round5/results')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'b_request_id.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report))

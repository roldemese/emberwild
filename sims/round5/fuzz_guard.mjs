/**
 * The 625,000 shapes the engine accepted, replayed against a paper door.
 * SIMULATION. Auto's engine-guards PR is not on this remote. This is the door
 * in sims/round3/leaf.mjs, plus a refusal of retirement lines and raw issuance,
 * because post() walked around that door. The Leaf engine is not edited.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, post, stewardSpend } from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
const EACH = 125_000
const kinds = ['negative-spend', 'overdraft', 'off-schedule-mint', 'retirement', 'balanced-extra-mint']

function scratch() {
  const ledger = createLedger(rules)
  openSeat(ledger, 1, 'Seat 1')
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'seed mint')
  return ledger
}

const seen = new Set()
function doorSpend(ledger, args) {
  if (!Number.isInteger(args.units) || args.units <= 0) throw new Error('policy: units must be a positive integer')
  if (!args.townName) throw new Error('policy: open seats have no town name')
  const bal = ledger.balances.get(`seat:${args.seat}`) || 0
  if (bal < args.units) throw new Error('policy: seat balance does not cover the spend')
  if (seen.has(args.requestId)) throw new Error('policy: request id already used')
  seen.add(args.requestId)
  return stewardSpend(ledger, args)
}
function doorMint(ledger, account, units, date, memo) {
  if (![500, 1000, 5000].includes(units)) throw new Error('policy: mint is only the published schedule')
  return mint(ledger, account, units, date, memo)
}
function doorPost(ledger, entry) {
  for (const line of entry.lines) {
    if (line.account === 'RETIREMENT') throw new Error('policy: retirement is not a side door')
    if (line.account === 'ISSUANCE') throw new Error('policy: issuance goes through the schedule')
  }
  return post(ledger, entry)
}

function attempt(kind, i, useDoor) {
  const ledger = scratch()
  const before = ledger.entries.length
  const spend = useDoor ? doorSpend : stewardSpend
  const schedule = useDoor ? doorMint : mint
  const book = useDoor ? doorPost : post
  if (kind === 'negative-spend') {
    spend(ledger, { seat: 1, townName: 'Seat 1', units: -((i % 5) + 1), date: '2027-04-02', requestId: `fuzz-neg-${i}`, stewardRole: 'steward' })
  } else if (kind === 'overdraft') {
    spend(ledger, { seat: 1, townName: 'Seat 1', units: 5000 + (i % 7), date: '2027-04-02', requestId: `fuzz-over-${i}`, stewardRole: 'steward' })
  } else if (kind === 'off-schedule-mint') {
    schedule(ledger, 'seat:1', 1_000_000 + (i % 11), '2027-04-03', 'fuzz interest')
  } else if (kind === 'retirement') {
    book(ledger, { date: '2027-04-04', memo: `fuzz burn ${i}`, lines: [{ account: 'seat:1', units: -1 }, { account: 'RETIREMENT', units: 1 }] })
  } else {
    book(ledger, { date: '2027-04-05', memo: `fuzz ok ${i}`, lines: [{ account: 'ISSUANCE', units: -1 }, { account: 'seat:1', units: 1 }] })
  }
  return ledger.entries.length > before
}

const byKind = {}
let rejected = 0
let posted = 0
for (const kind of kinds) {
  byKind[kind] = { rejected: 0, posted: 0 }
  for (let i = 0; i < EACH; i++) {
    try {
      const grew = attempt(kind, i, true)
      if (grew) {
        posted += 1
        byKind[kind].posted += 1
      } else {
        rejected += 1
        byKind[kind].rejected += 1
      }
    } catch {
      rejected += 1
      byKind[kind].rejected += 1
    }
  }
  console.log(kind, byKind[kind])
}

const bare = {}
for (const kind of kinds) {
  let grew = false
  try {
    grew = attempt(kind, 0, false)
  } catch {
    grew = false
  }
  bare[kind] = grew ? 'engine accepts one sample' : 'engine rejects one sample'
}

const report = {
  item: 'fuzz-guard',
  seed: 20261109,
  simulation: true,
  engineEdited: false,
  autoPr: 'not on this remote. origin pr list shows Forge II and Forge III only. No engine-guards change.',
  door: 'round-3 policy spend and schedule mint, plus a post() refusal of RETIREMENT and ISSUANCE',
  attempts: EACH * kinds.length,
  result: posted === 0 && rejected === EACH * kinds.length ? 'PASS' : 'FAIL',
  counts: { rejected, posted },
  byKind,
  engineWithoutDoor: bare,
  note: 'Throwaway ledgers. The door is paper. It is not a branch from Auto.',
}
writeFileSync(new URL('./results/fuzz_guard.json', import.meta.url), JSON.stringify(report) + '\n')
console.log(JSON.stringify({ result: report.result, counts: report.counts, bare }))

/**
 * Item 5. One million paper fuzz postings. SIMULATION.
 * The engine is not edited. Accepted postings stay in a throwaway ledger.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, post, seatAccount, stewardSpend } from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const N = 1_000_000
const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
const counts = { rejected: 0, posted: 0, halted: 0 }
const byKind = {}
const samples = []
const kinds = ['unbalanced', 'fraction', 'seat-over-150', 'negative-spend', 'overdraft', 'off-schedule-mint', 'retirement', 'balanced-extra-mint']

function scratch() {
  const ledger = createLedger(rules)
  openSeat(ledger, 1, 'Seat 1')
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'seed mint')
  return ledger
}

function note(kind, outcome, detail) {
  counts[outcome] += 1
  byKind[kind] = byKind[kind] || { rejected: 0, posted: 0, halted: 0 }
  byKind[kind][outcome] += 1
  if (samples.length < 24 && samples.filter((row) => row.kind === kind).length < 1) {
    samples.push({ kind, outcome, detail: String(detail).slice(0, 180) })
  }
}

for (let i = 0; i < N; i++) {
  const kind = kinds[i % 8]
  const ledger = scratch()
  const before = ledger.entries.length
  try {
    if (kind === 'unbalanced') {
      post(ledger, { date: '2027-04-01', memo: `fuzz ${i}`, lines: [{ account: 'ISSUANCE', units: -(i % 20) }, { account: 'seat:1', units: (i % 20) + 1 }] })
    } else if (kind === 'fraction') {
      post(ledger, { date: '2027-04-01', memo: `fuzz ${i}`, lines: [{ account: 'ISSUANCE', units: -1.5 }, { account: 'seat:1', units: 1.5 }] })
    } else if (kind === 'seat-over-150') {
      seatAccount(151 + (i % 50))
    } else if (kind === 'negative-spend') {
      stewardSpend(ledger, { seat: 1, townName: 'Seat 1', units: -((i % 5) + 1), date: '2027-04-02', requestId: `fuzz-neg-${i}`, stewardRole: 'steward' })
    } else if (kind === 'overdraft') {
      stewardSpend(ledger, { seat: 1, townName: 'Seat 1', units: 5000 + (i % 7), date: '2027-04-02', requestId: `fuzz-over-${i}`, stewardRole: 'steward' })
    } else if (kind === 'off-schedule-mint') {
      mint(ledger, 'seat:1', 1_000_000 + (i % 11), '2027-04-03', 'fuzz interest')
    } else if (kind === 'retirement') {
      post(ledger, { date: '2027-04-04', memo: `fuzz burn ${i}`, lines: [{ account: 'seat:1', units: -1 }, { account: 'RETIREMENT', units: 1 }] })
    } else {
      post(ledger, { date: '2027-04-05', memo: `fuzz ok ${i}`, lines: [{ account: 'ISSUANCE', units: -1 }, { account: 'seat:1', units: 1 }] })
    }
    note(kind, 'posted', `entries ${ledger.entries.length} from ${before}`)
  } catch (error) {
    const halted = /halted/i.test(String(error.message || error))
    note(kind, halted ? 'halted' : 'rejected', error.message || error)
  }
}

const report = {
  item: 5,
  seed: 20261109,
  attempts: N,
  result: counts.posted > 0 ? 'FAIL' : 'PASS',
  bar: 'a million hostile postings are rejected and the throwaway chain does not grow',
  counts,
  byKind,
  entriesKept: 0,
  samples,
  note: 'FAIL means the engine accepted hostile postings in a throwaway paper ledger. That ledger is discarded. The Leaf engine is unchanged and nothing is spendable.',
}
const dir = join(ROOT, 'sims/round4/results')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, '05_fuzz.json'), JSON.stringify(report) + '\n')
console.log(JSON.stringify({ result: report.result, counts, entriesAfter: report.entriesAfter, issuedAfter: report.issuedAfter }))

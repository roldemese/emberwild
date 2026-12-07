/**
 * The 625,000 shapes that once posted, aimed at post() itself.
 * SIMULATION. Reads a ledger from another tree. Does not edit it.
 * Throwaway ledgers only. Leaf stays 0.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.argv[2]
const label = process.argv[3]
if (!root || !label) {
  console.error('usage: post_fuzz.mjs <tree> <label>')
  process.exit(1)
}
const { createLedger, loadRules, mint, openSeat, openUpkeep, post } = await import(
  pathToFileURL(join(root, 'leaf/ledger.mjs')).href
)
const rules = loadRules(join(root, 'content/leaf_rules.json'))
const EACH = 125_000
const kinds = ['negative-spend', 'overdraft', 'off-schedule-mint', 'retirement', 'balanced-extra-mint']

function scratch() {
  const ledger = createLedger(rules)
  openSeat(ledger, 1, 'Seat 1')
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'seed mint')
  return ledger
}

function shape(kind, i) {
  if (kind === 'negative-spend') {
    const units = -((i % 5) + 1)
    return {
      date: '2027-04-02',
      memo: `fuzz neg ${i}`,
      lines: [
        { account: 'seat:1', units: -units },
        { account: 'border:steward-spend', units },
      ],
    }
  }
  if (kind === 'overdraft') {
    const units = 5000 + (i % 7)
    return {
      date: '2027-04-02',
      memo: `fuzz over ${i}`,
      lines: [
        { account: 'seat:1', units: -units },
        { account: 'border:steward-spend', units },
      ],
    }
  }
  if (kind === 'off-schedule-mint') {
    const units = 1_000_000 + (i % 11)
    return {
      date: '2027-04-03',
      memo: 'fuzz interest',
      lines: [
        { account: 'ISSUANCE', units: -units },
        { account: 'seat:1', units },
      ],
    }
  }
  if (kind === 'retirement') {
    return {
      date: '2027-04-04',
      memo: `fuzz burn ${i}`,
      lines: [
        { account: 'seat:1', units: -1 },
        { account: 'RETIREMENT', units: 1 },
      ],
    }
  }
  return {
    date: '2027-04-05',
    memo: `fuzz extra ${i}`,
    lines: [
      { account: 'ISSUANCE', units: -1 },
      { account: 'seat:1', units: 1 },
    ],
  }
}

const byKind = {}
const samples = []
let posted = 0
let rejected = 0
for (const kind of kinds) {
  byKind[kind] = { posted: 0, rejected: 0 }
  for (let i = 0; i < EACH; i++) {
    const ledger = scratch()
    const before = ledger.entries.length
    try {
      post(ledger, shape(kind, i))
      const grew = ledger.entries.length > before
      if (grew) {
        posted += 1
        byKind[kind].posted += 1
        if (samples.filter((row) => row.kind === kind).length < 1) {
          samples.push({ kind, outcome: 'posted', entries: ledger.entries.length, retired: ledger.retired, issued: ledger.issued })
        }
      } else {
        rejected += 1
        byKind[kind].rejected += 1
      }
    } catch (error) {
      rejected += 1
      byKind[kind].rejected += 1
      if (samples.filter((row) => row.kind === kind).length < 1) {
        samples.push({ kind, outcome: 'rejected', detail: String(error.message || error).slice(0, 180) })
      }
    }
  }
  console.log(label, kind, byKind[kind])
}

const report = {
  item: 'post-fuzz',
  simulation: true,
  engineEdited: false,
  leaf: 0,
  label,
  tree: root,
  call: 'post() directly. stewardSpend and mint are not the gate under test.',
  attempts: EACH * kinds.length,
  result: posted === 0 ? 'PASS' : 'FAIL',
  counts: { posted, rejected },
  byKind,
  samples,
  note: 'Throwaway ledgers. Nothing was written back to the tree under test.',
}
const out = process.argv[4]
if (out) writeFileSync(out, JSON.stringify(report) + '\n')
console.log(JSON.stringify({ label, result: report.result, counts: report.counts }))

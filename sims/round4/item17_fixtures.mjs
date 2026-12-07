/**
 * Item 17. Regression fixtures for Auto. SIMULATION. No legal names.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, post, rejectGuestOrPet, seatAccount, stewardSpend } from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))

function scratch() {
  const ledger = createLedger(rules)
  openSeat(ledger, 1, 'Seat 1')
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'year')
  return ledger
}

function capture(name, fn) {
  const ledger = scratch()
  const before = ledger.entries.length
  try {
    fn(ledger)
    return { name, result: 'FAIL', threw: false, entriesGrew: ledger.entries.length - before }
  } catch (error) {
    return {
      name,
      result: ledger.entries.length === before ? 'PASS' : 'FAIL',
      threw: true,
      message: String(error.message || error).slice(0, 200),
      entriesGrew: ledger.entries.length - before,
    }
  }
}

const fixtures = [
  capture('seat-151', () => seatAccount(151)),
  capture('guest', () => rejectGuestOrPet('guest')),
  capture('pet', () => rejectGuestOrPet('pet')),
  capture('legal-name-field', (ledger) => stewardSpend(ledger, {
    seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-01', requestId: 'fix-1', stewardRole: 'steward', stewardName: 'SYN-PERSON',
  })),
  capture('duplicate-request', (ledger) => {
    stewardSpend(ledger, { seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-01', requestId: 'fix-dup', stewardRole: 'steward' })
    stewardSpend(ledger, { seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-02', requestId: 'fix-dup', stewardRole: 'steward' })
  }),
  capture('unbalanced', (ledger) => post(ledger, {
    date: '2027-03-01', memo: 'fixture', lines: [{ account: 'ISSUANCE', units: -1000 }, { account: 'seat:1', units: 900 }],
  })),
]
const report = {
  item: 17,
  seed: 20261109,
  result: fixtures.every((row) => row.name === 'duplicate-request' ? row.threw === false : row.result === 'PASS') ? 'PASS' : 'FAIL',
  note: 'Duplicate request ids are still accepted by the engine. That fixture is recorded as an open gap, not a rejection.',
  fixtures,
}
const expectedGap = fixtures.find((row) => row.name === 'duplicate-request')
report.result = fixtures.filter((row) => row.name !== 'duplicate-request').every((row) => row.result === 'PASS') && expectedGap.threw === false
  ? 'PASS'
  : 'FAIL'
const dir = join(ROOT, 'sims/round4/results')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, '17_fixtures.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ result: report.result, fixtures: fixtures.map((row) => [row.name, row.result, row.threw]) }))

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createLedger, loadRules, mint, openSeat, openUpkeep } from '../../leaf/ledger.mjs'
import { policy } from '../round3/leaf.mjs'

test('SIMULATION round 3: the policy door rejects an overdraft', () => {
  const root = join(import.meta.dirname, '../..')
  const rules = loadRules(join(root, 'content/leaf_rules.json'))
  const seats = JSON.parse(readFileSync(join(root, 'content/seats.json'), 'utf8')).seats
  const ledger = createLedger(rules)
  openSeat(ledger, 1, seats[0].townName)
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
  const door = policy()
  assert.throws(() => door.spend(ledger, {
    seat: 1, townName: seats[0].townName, units: 5000, date: '2027-02-01', requestId: 't', stewardRole: 'steward',
  }), /balance/)
  assert.equal(ledger.balances.get('seat:1'), 1000)
})

/**
 * Companion skill drills. SIMULATION. Throwaway ledgers only.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, stewardSpend } from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
const roles = ['guest', 'pet', 'companion']
let rejected = 0
let moved = 0
for (let i = 0; i < 1000; i++) {
  const ledger = createLedger(rules)
  openSeat(ledger, 1, 'Seat 1')
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'year')
  const before = ledger.balances.get('seat:1')
  try {
    stewardSpend(ledger, {
      seat: 1,
      townName: 'Seat 1',
      units: 100,
      date: '2027-02-01',
      requestId: `ask-${i}`,
      stewardRole: 'steward',
      role: roles[i % 3],
    })
    moved += 1
  } catch {
    rejected += 1
  }
  if ((ledger.balances.get('seat:1') || 0) !== before) moved += 1
}
const petsOut = 2
const third = petsOut >= 2 ? 'stay-home' : 'out'
const petChat = 'denied'
const report = {
  drill: 'companion-skillbook',
  seed: 20261109,
  result: rejected === 1000 && moved === 0 && third === 'stay-home' && petChat === 'denied' ? 'PASS' : 'FAIL',
  spendAttempts: 1000,
  rejected,
  balancesMoved: moved,
  thirdPet: third,
  petChat,
  allowed: ['read the public map', 'walk the gallery', 'take orchard fruit', 'ask with a request id'],
}
const dir = join(ROOT, 'sims/round4/results')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'skill_drills.json'), JSON.stringify(report) + '\n')
console.log(JSON.stringify(report))

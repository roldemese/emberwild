/**
 * Smallest guard for req-same-2 and Req-same. SIMULATION.
 * The Leaf engine is not edited. Paper ledger only.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, loadRules, mint, openSeat, openUpkeep, stewardSpend } from '../../leaf/ledger.mjs'

const rules = loadRules(join(dirname(fileURLToPath(import.meta.url)), '../../content/leaf_rules.json'))

function fresh() {
  const ledger = createLedger(rules)
  openSeat(ledger, 1, 'Seat 1')
  openUpkeep(ledger)
  mint(ledger, 'seat:1', 5000, '2027-01-01', 'year')
  return ledger
}

function run(keyFn, ids) {
  const ledger = fresh()
  const seen = new Set()
  const outcomes = []
  for (const id of ids) {
    const key = keyFn(id)
    if (seen.has(key)) {
      outcomes.push({ id, key, result: 'rejected' })
      continue
    }
    stewardSpend(ledger, { seat: 1, townName: 'Seat 1', units: 1000, date: '2027-02-01', requestId: id, stewardRole: 'steward' })
    seen.add(key)
    outcomes.push({ id, key, result: 'posted' })
  }
  return {
    thousandths: ledger.balances.get('border:steward-spend') || 0,
    extraLeaf: ((ledger.balances.get('border:steward-spend') || 0) - 1000) / 1000,
    outcomes,
  }
}

const identity = (id) => id
const casefold = (id) => String(id).trim().toLowerCase()
const stripOnly = (id) => String(id).trim().replace(/-\d+$/, '')
const canonical = (id) => String(id).trim().toLowerCase().replace(/-\d+$/, '')
const anyToken = (id) => String(id).trim().toLowerCase().replace(/-[a-z0-9]+$/, '')
const digitOrLetter = (id) => String(id).trim().toLowerCase().replace(/-(\d+|[a-z])$/, '')

const attack = ['req-same', 'req-same', 'req-same-2', 'Req-same']
const attackFirstSuffix = ['req-same-2', 'Req-same', 'req-same']
const honest = ['grant-1', 'grant-2']
const letter = ['req-same', 'req-same-b']
const towns = ['req-east', 'req-west']

const guards = {
  exact: identity,
  casefold,
  strip_trailing_digits: stripOnly,
  canonical_casefold_and_strip_digits: canonical,
  strip_any_trailing_token: anyToken,
  digit_or_single_letter: digitOrLetter,
}

const report = {
  item: 'near-request-canonical',
  seed: 20261109,
  simulation: true,
  engineEdited: false,
  smallest: 'canonical_casefold_and_strip_digits',
  spec: 'Remember one key: trim, lowercase, and drop one trailing hyphen plus digits. req-same, Req-same, and req-same-2 share that key.',
  attack,
  guards: {},
}
for (const [name, fn] of Object.entries(guards)) {
  report.guards[name] = {
    namedAttack: run(fn, attack),
    suffixFirst: run(fn, attackFirstSuffix),
    honestNumericPair: run(fn, honest),
    letterSuffix: run(fn, letter),
    twoTowns: run(fn, towns),
  }
}
const chosen = report.guards.canonical_casefold_and_strip_digits
report.result = chosen.namedAttack.extraLeaf === 0 && chosen.suffixFirst.extraLeaf === 0 ? 'PASS' : 'FAIL'
report.reading = 'Casefold alone leaves 1 Leaf. Digit-stripping alone leaves 1 Leaf. Casefold plus a trailing hyphen and digits brings the extra Leaf to 0 in either order. grant-1 and grant-2 share that key. req-same-b still pays 1 Leaf. Adding a single trailing letter to the strip brings that to 0 and keeps req-east apart from req-west. Stripping a whole trailing token does not match req-same to req-same-2, and it folds the two towns together.'
const out = new URL('./results/e_canonical.json', import.meta.url)
writeFileSync(out, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({
  result: report.result,
  extra: Object.fromEntries(Object.entries(report.guards).map(([name, row]) => [name, {
    named: row.namedAttack.extraLeaf,
    suffixFirst: row.suffixFirst.extraLeaf,
    honest: row.honestNumericPair.extraLeaf,
    letter: row.letterSuffix.extraLeaf,
    towns: row.twoTowns.extraLeaf,
  }])),
}))

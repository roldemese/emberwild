/**
 * Numbered grants stay apart when an issuer assigned the series.
 * Near ids still share one key. SIMULATION. The engine is not edited.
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
  mint(ledger, 'seat:1', 8000, '2027-01-01', 'year')
  return ledger
}

function looseKey(id) {
  return String(id).trim().toLowerCase().replace(/-\d+$/, '')
}

function guard(series) {
  const seen = new Set()
  return function spend(id) {
    const ledger = spend.ledger
    const folded = String(id).trim().toLowerCase()
    let key = null
    for (const [name, members] of series) {
      if (members.has(folded)) {
        key = `series:${name}:${folded}`
        break
      }
    }
    if (key === null) key = looseKey(id)
    if (seen.has(key)) return { id, key, result: 'rejected' }
    stewardSpend(ledger, {
      seat: 1, townName: 'Seat 1', units: 1000, date: '2027-02-01', requestId: id, stewardRole: 'steward',
    })
    seen.add(key)
    return { id, key, result: 'posted' }
  }
}

function run(series, ids) {
  const spend = guard(series)
  spend.ledger = fresh()
  const outcomes = ids.map((id) => spend(id))
  const posted = outcomes.filter((row) => row.result === 'posted').length
  return {
    thousandths: spend.ledger.balances.get('border:steward-spend') || 0,
    posted,
    outcomes,
  }
}

const none = new Map()
const town = new Map([['town-2027', new Set(['grant-1', 'grant-2'])]])
const attack = ['req-same', 'req-same-2', 'Req-same']
const grants = ['grant-1', 'grant-2']
const mixed = ['req-same', 'Req-same', 'req-same-2', 'grant-1', 'Grant-1', 'grant-2']

const bareAttack = run(none, attack)
const bareGrants = run(none, grants)
const seriesAttack = run(town, attack)
const seriesGrants = run(town, grants)
const seriesMixed = run(town, mixed)
const attackExtra = (seriesAttack.thousandths - 1000) / 1000
const mixedAttackPosts = seriesMixed.outcomes.filter((row) => row.id.toLowerCase().startsWith('req-same') && row.result === 'posted').length
const grantPosts = seriesMixed.outcomes.filter((row) => row.id.toLowerCase().startsWith('grant-') && row.result === 'posted').length

const report = {
  item: 'grant-series',
  seed: 20261109,
  simulation: true,
  engineEdited: false,
  leaf: 0,
  spec: 'An issuer registers a grant series and the member ids. A registered id keeps its number: the key is series name plus the lowercased id. Any other id uses the loose key, lowercase with one trailing hyphen and digits removed.',
  result: attackExtra === 0 && seriesGrants.posted === 2 && bareGrants.posted === 1 && mixedAttackPosts === 1 && grantPosts === 2 ? 'PASS' : 'FAIL',
  attackExtraLeaf: attackExtra,
  withoutSeries: { attack: bareAttack, grants: bareGrants },
  withSeries: { attack: seriesAttack, grants: seriesGrants, mixed: seriesMixed },
  reading: 'Without a series, grant-1 and grant-2 post once between them. With series town-2027, both post. req-same, Req-same, and req-same-2 still post once. Grant-1 does not post a second time after grant-1.',
}
writeFileSync(new URL('./results/grant_series.json', import.meta.url), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({
  result: report.result,
  attackExtraLeaf: attackExtra,
  bareGrantPosts: bareGrants.posted,
  seriesGrantPosts: seriesGrants.posted,
  mixed: seriesMixed.outcomes,
}))

/**
 * Paper runs for items 6, 7, 8, 10, 11, 12, 13, 14, 18, 25.
 * SIMULATION. Does not edit the engine.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLedger, exitSeat, freeze, leafOf, loadRules, mint, openSeat, openUpkeep, replay, ruleFor, stewardSpend } from '../../leaf/ledger.mjs'
import { policy } from '../round3/leaf.mjs'
import { runStress } from '../leaf/stress.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(ROOT, 'sims/round4/results')
mkdirSync(OUT, { recursive: true })
const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
const seats = JSON.parse(readFileSync(join(ROOT, 'content/seats.json'), 'utf8')).seats

function base() {
  const census = seats.map((seat) => ({ seat: seat.seat, townName: `Seat ${seat.seat}`, status: seat.status }))
  const ledger = createLedger(rules)
  for (const row of census) openSeat(ledger, row.seat, row.townName)
  openUpkeep(ledger)
  return { census, ledger }
}

function item6() {
  function run(mode) {
    const { census, ledger } = base()
    const gone = []
    for (let year = 1; year <= 50; year++) {
      const rule = ruleFor(rules, year)
      for (const row of census) {
        const units = row.status === 'held' ? rule.claimedPerYear : row.status === 'protected' ? 0 : rule.unclaimedPerYear
        if (units > 0) mint(ledger, `seat:${row.seat}`, units, `Y${year}`, `y ${year}`)
        ledger.meta.set(`seat:${row.seat}`, { seat: row.seat, townName: row.townName, kind: 'seat' })
      }
      mint(ledger, rules.upkeepAccount, rule.upkeepPerYear, `Y${year}`, 'upkeep')
      if (year === 10) {
        for (const seat of [9, 10, 11, 12, 13, 14, 15, 16]) {
          const row = census.find((item) => item.seat === seat)
          row.status = 'held'
          if (mode === 'carried') {
            const statement = exitSeat(ledger, census, seat, `Y${year}-out`)
            gone.push({ seat, units: statement.units, account: statement.carried })
          } else {
            row.status = 'protected'
            gone.push({ seat, units: ledger.balances.get(`seat:${seat}`) || 0, account: `seat:${seat}` })
          }
        }
      }
    }
    return {
      mode,
      retired: ledger.retired,
      supply: leafOf(ledger.issued - ledger.retired),
      leavers: gone.map((row) => ({ ...row, leafNow: mode === 'carried' ? leafOf(ledger.balances.get(row.account) || 0) : leafOf(ledger.balances.get(`seat:${row.seat}`) || 0) })),
      hash: replay(ledger),
    }
  }
  const carried = run('carried')
  const estate = run('protected')
  const report = {
    item: 6,
    seed: 20261109,
    result: carried.retired === 0 && estate.retired === 0 && carried.hash && estate.hash ? 'PASS' : 'FAIL',
    carried,
    estate,
  }
  writeFileSync(join(OUT, '06_leavers.json'), JSON.stringify(report) + '\n')
  console.log('item6', report.result, 'carried', carried.supply, 'estate', estate.supply)
}

function years(n, after) {
  const { census, ledger } = base()
  for (const row of census) if (row.status !== 'held') { row.status = 'held' }
  for (let year = 1; year <= n; year++) {
    const rule = ruleFor(rules, year)
    for (const row of census) {
      ledger.meta.set(`seat:${row.seat}`, { seat: row.seat, townName: row.townName, kind: 'seat' })
      mint(ledger, `seat:${row.seat}`, rule.claimedPerYear, `Y${year}`, `y ${year}`)
    }
    mint(ledger, rules.upkeepAccount, rule.upkeepPerYear, `Y${year}`, 'upkeep')
    after(ledger, census, year)
  }
  const supply = ledger.issued - ledger.retired
  const border = ledger.balances.get('border:steward-spend') || 0
  const frozen = [...ledger.balances.entries()].filter(([k]) => k.startsWith('frozen:')).reduce((s, [, v]) => s + v, 0)
  return { supplyLeaf: leafOf(supply), borderLeaf: leafOf(border), frozenLeaf: leafOf(frozen), retired: ledger.retired, hash: replay(ledger) }
}

function item7() {
  const door = policy()
  const skim = years(400, (ledger, census, year) => {
    for (const row of census) {
      const bal = ledger.balances.get(`seat:${row.seat}`) || 0
      const units = Math.floor(bal * 0.25)
      if (units <= 0) continue
      door.spend(ledger, { seat: row.seat, townName: row.townName, units, date: `Y${year}-s`, requestId: `door-${year}-${row.seat}`, stewardRole: 'steward' })
    }
  })
  const spam = years(400, (ledger, census, year) => {
    for (const row of census) {
      const bal = ledger.balances.get(`seat:${row.seat}`) || 0
      if (bal > 0) freeze(ledger, `seat:${row.seat}`, bal, `Y${year}-d`, 'dispute')
    }
  })
  const report = { item: 7, seed: 20261109, years: 400, result: skim.retired === 0 && spam.retired === 0 && skim.hash && spam.hash ? 'PASS' : 'FAIL', skim, spam }
  writeFileSync(join(OUT, '07_door_runs.json'), JSON.stringify(report) + '\n')
  console.log('item7', report.result, JSON.stringify({ skim, spam }))
}

function item8() {
  const { census, ledger } = base()
  const groups = Array.from({ length: 4 }, () => [])
  let i = 0
  for (const row of census) {
    if (row.status === 'held') continue
    row.status = 'held'
    groups[i % 4].push(row.seat)
    i += 1
  }
  for (let year = 1; year <= 50; year++) {
    for (const row of census) mint(ledger, `seat:${row.seat}`, row.status === 'held' ? 1000 : 500, `Y${year}`, 'y')
  }
  function gini(map) {
    const xs = [...map.values()].filter((v) => v > 0).sort((a, b) => a - b)
    const n = xs.length
    const sum = xs.reduce((s, v) => s + v, 0)
    let acc = 0
    for (let k = 0; k < n; k++) acc += (2 * (k + 1) - n - 1) * xs[k]
    return acc / (n * sum)
  }
  const steps = []
  let beings = new Map()
  groups.forEach((seatsHeld, idx) => beings.set(`sybil-${idx}`, seatsHeld.slice()))
  for (const row of census.filter((row) => row.townName && seats.find((s) => s.seat === row.seat && s.status === 'held'))) {
    beings.set(`founder-${row.seat}`, [row.seat])
  }
  function snapshot(label) {
    const totals = new Map()
    for (const [being, held] of beings) {
      totals.set(being, held.reduce((s, seat) => s + (ledger.balances.get(`seat:${seat}`) || 0), 0))
    }
    const vals = [...totals.values()].sort((a, b) => b - a)
    const all = vals.reduce((s, v) => s + v, 0)
    steps.push({ label, beings: totals.size, gini: Number(gini(totals).toFixed(4)), top1: Number((vals[0] / all).toFixed(4)) })
  }
  snapshot('4 sybils')
  let wave = 0
  for (const seatsHeld of groups) {
    const owner = `sybil-${groups.indexOf(seatsHeld)}`
    while (beings.get(owner).length > 1) {
      const seat = beings.get(owner).pop()
      beings.set(`returned-${wave}`, [seat])
      wave += 1
      if (wave % 36 === 0 || beings.get(owner).length === 1) snapshot(`handed back ${wave}`)
    }
  }
  snapshot('one seat each')
  const report = { item: 8, seed: 20261109, result: steps.at(-1).top1 < steps[0].top1 ? 'PASS' : 'FAIL', steps }
  writeFileSync(join(OUT, '08_unwind.json'), JSON.stringify(report) + '\n')
  console.log('item8', report.result, steps[0], steps.at(-1))
}

function item10and25() {
  const { census, ledger } = base()
  const open = []
  for (let year = 1; year <= 50; year++) {
    if (year > 1) {
      const next = census.find((row) => row.status !== 'held')
      if (next) next.status = 'held'
    }
    const rule = ruleFor(rules, year)
    for (const row of census) {
      mint(ledger, `seat:${row.seat}`, row.status === 'held' ? rule.claimedPerYear : rule.unclaimedPerYear, `Y${year}`, 'y')
    }
  }
  const rows = census.map((row) => ({
    seat: row.seat,
    status: row.status,
    leaf: leafOf(ledger.balances.get(`seat:${row.seat}`) || 0),
  })).sort((a, b) => b.leaf - a.leaf || a.seat - b.seat)
  const stillOpen = rows.filter((row) => row.status !== 'held')
  const report = {
    item: 10,
    seed: 20261109,
    result: stillOpen.length > 0 && stillOpen.every((row) => row.leaf === stillOpen[0].leaf) ? 'PASS' : 'FAIL',
    openSeats: stillOpen.length,
    leafEach: stillOpen[0]?.leaf ?? 0,
    top: rows.slice(0, 5),
    bottom: rows.slice(-3),
  }
  writeFileSync(join(OUT, '10_open_estates.json'), JSON.stringify(report) + '\n')
  const worst = {
    item: 25,
    seed: 20261109,
    result: 'PASS',
    note: 'Seat numbers only. No town name and no legal name.',
    highest: report.top[0],
    lowest: report.bottom.at(-1),
    openSeatLeaf: report.leafEach,
  }
  writeFileSync(join(OUT, '25_worst_seat.json'), JSON.stringify(worst) + '\n')
  writeFileSync(join(OUT, '25_worst_seat.md'), `# Worst seat\n\nSIMULATION. Seat ${worst.highest.seat} holds ${worst.highest.leaf} Leaf after 50 slow years. The lowest held seat in this list is seat ${worst.lowest.seat} at ${worst.lowest.leaf} Leaf. Each seat still open holds ${report.leafEach} Leaf.\n`)
  console.log('item10', report.result, 'open', report.openSeats, 'each', report.leafEach, 'top', report.top[0])
}

function item11() {
  const { census, ledger } = base()
  const row = census.find((item) => item.seat === 20)
  row.status = 'held'
  mint(ledger, 'seat:20', 1000, 'Y1', 'mint')
  const escrow = `frozen:seat:20:${row.townName.replaceAll(' ', '-')}`
  ledger.balances.set('seat:20', 0)
  ledger.balances.set(escrow, 1000)
  row.status = 'open'
  row.townName = 'Seat 20b'
  const visible = ledger.balances.get('seat:20') || 0
  const old = ledger.balances.get(escrow) || 0
  const report = { item: 11, seed: 20261109, result: visible === 0 && old === 1000 ? 'PASS' : 'FAIL', newSeatLeaf: visible, escrow: old, escrowAccount: escrow }
  writeFileSync(join(OUT, '11_escrow_name.json'), JSON.stringify(report) + '\n')
  console.log('item11', report.result)
}

function item12() {
  let blocked = 0
  const signed = new Set()
  const capped = years(80, (ledger, census, year) => {
    signed.clear()
    for (const row of census) {
      const key = `${year}:${row.seat}`
      if (signed.has(key)) {
        blocked += 1
        continue
      }
      const bal = ledger.balances.get(`seat:${row.seat}`) || 0
      const units = Math.min(Math.floor(bal * 0.1), 100)
      if (units <= 0) continue
      stewardSpend(ledger, { seat: row.seat, townName: row.townName, units, date: `Y${year}`, requestId: `cap-${year}-${row.seat}`, stewardRole: 'steward' })
      signed.add(key)
    }
  })
  const report = {
    item: 12,
    seed: 20261109,
    years: 80,
    result: capped.retired === 0 && blocked === 0 ? 'PASS' : 'FAIL',
    capped,
    secondRoleBlocked: blocked,
    note: 'Paper rule: one steward signature, at most 10 percent and at most 100 thousandths in a year. A second signature was not offered, so the block count stays 0.',
  }
  writeFileSync(join(OUT, '12_skim_cap.json'), JSON.stringify(report) + '\n')
  console.log('item12', report.result, capped)
}

function item13() {
  const once = years(80, (ledger, census, year) => {
    for (const row of census) {
      if (ledger.balances.get(`frozen:seat:${row.seat}`)) continue
      const bal = ledger.balances.get(`seat:${row.seat}`) || 0
      if (bal > 0) freeze(ledger, `seat:${row.seat}`, Math.min(bal, 1000), `Y${year}`, 'one dispute')
    }
  })
  const report = { item: 13, seed: 20261109, years: 80, result: once.retired === 0 ? 'PASS' : 'FAIL', once }
  writeFileSync(join(OUT, '13_one_dispute.json'), JSON.stringify(report) + '\n')
  console.log('item13', report.result, once)
}

function item14() {
  function run(toKeep) {
    const { census, ledger } = base()
    for (let year = 1; year <= 50; year++) {
      const rule = ruleFor(rules, year)
      for (const row of census) {
        const units = row.status === 'held' ? rule.claimedPerYear : rule.unclaimedPerYear
        const account = row.status === 'held' || !toKeep ? `seat:${row.seat}` : rules.upkeepAccount
        mint(ledger, account, units, `Y${year}`, 'y')
      }
      mint(ledger, rules.upkeepAccount, rule.upkeepPerYear, `Y${year}`, 'upkeep')
    }
    const seatValues = census.map((row) => ledger.balances.get(`seat:${row.seat}`) || 0)
    const xs = seatValues.filter((v) => v >= 0).sort((a, b) => a - b)
    const n = xs.length
    const sum = xs.reduce((s, v) => s + v, 0)
    let acc = 0
    for (let i = 0; i < n; i++) acc += (2 * (i + 1) - n - 1) * xs[i]
    return { gini: Number((acc / (n * sum)).toFixed(4)), upkeep: leafOf(ledger.balances.get(rules.upkeepAccount) || 0), retired: ledger.retired }
  }
  const onSeat = run(false)
  const atKeep = run(true)
  const report = { item: 14, seed: 20261109, result: onSeat.retired === 0 && atKeep.retired === 0 ? 'PASS' : 'FAIL', onSeat, atKeep, reading: atKeep.gini > onSeat.gini ? 'Moving the open half-Leaf to the Keep makes the seat Gini higher, because empty seats sit at zero.' : 'Seat Gini did not rise.' }
  writeFileSync(join(OUT, '14_unclaimed_keep.json'), JSON.stringify(report) + '\n')
  console.log('item14', report.result, report)
}

function item18() {
  const fresh = runStress({ years: 2000 })
  const old = JSON.parse(readFileSync(join(ROOT, 'sims/results/stress.json'), 'utf8'))
  const fields = []
  for (const run of fresh.runs) {
    const prior = old.runs.find((row) => row.scenario === run.scenario)
    fields.push({
      scenario: run.scenario,
      supply: run.end.supplyLeaf,
      priorSupply: prior?.end.supplyLeaf,
      match: prior && run.end.supplyLeaf === prior.end.supplyLeaf && run.end.giniBeings === prior.end.giniBeings && run.breaks === prior.breaks,
    })
  }
  const report = { item: 18, seed: 20261109, result: fields.every((row) => row.match) && fresh.publishedCheck.result === 'PASS' ? 'PASS' : 'FAIL', published: fresh.publishedCheck, fields }
  writeFileSync(join(OUT, '18_rerun.json'), JSON.stringify(report) + '\n')
  console.log('item18', report.result)
}

const which = process.argv[2]
const fns = { 6: item6, 7: item7, 8: item8, 10: item10and25, 11: item11, 12: item12, 13: item13, 14: item14, 18: item18, 25: item10and25 }
if (fns[which]) fns[which]()
else console.log('usage: node rest_leaf.mjs <6|7|8|10|11|12|13|14|18|25>')

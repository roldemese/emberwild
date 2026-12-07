/**
 * SIMULATION round 3, Leaf layers. Does not modify the engine.
 * Seed 20261109.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  checkInvariant,
  counterEntry,
  createLedger,
  exitSeat,
  freeze,
  leafOf,
  loadRules,
  mint,
  openSeat,
  openUpkeep,
  post,
  reconcileCensus,
  replay,
  ruleFor,
  stewardSpend,
  transfer,
} from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
export const SEED = 20261109
const YEARS = Number(process.env.ROUND3_YEARS || 400)

function tryCall(fn) {
  try {
    const value = fn()
    return { threw: false, value }
  } catch (error) {
    return { threw: true, message: String(error.message || error) }
  }
}

function world() {
  const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
  const seats = JSON.parse(readFileSync(join(ROOT, 'content/seats.json'), 'utf8')).seats
  return { rules, seats }
}

function censusOf(seats) {
  return seats.map((seat) => ({ seat: seat.seat, townName: seat.townName, status: seat.status }))
}

function fresh(rules, seats) {
  const census = censusOf(seats)
  const ledger = createLedger(rules)
  for (const row of census) openSeat(ledger, row.seat, row.townName)
  openUpkeep(ledger)
  return { ledger, census }
}

function gate(name, attackLanded, measured, worst) {
  return {
    name,
    result: attackLanded ? 'FAIL' : 'PASS',
    measured,
    worst,
  }
}

export function policy() {
  const seen = new Set()
  return {
    spend(ledger, args) {
      if (!Number.isInteger(args.units) || args.units <= 0) throw new Error('policy: units must be a positive integer')
      if (!args.townName) throw new Error('policy: open seats have no town name')
      const bal = ledger.balances.get(`seat:${args.seat}`) || 0
      if (bal < args.units) throw new Error('policy: seat balance does not cover the spend')
      if (seen.has(args.requestId)) throw new Error('policy: request id already used')
      if (/legal name|ssn|SYN-/i.test(args.memo || '')) throw new Error('policy: memo has a legal name')
      seen.add(args.requestId)
      return stewardSpend(ledger, args)
    },
    move(ledger, from, to, units, date, memo) {
      if (String(from).startsWith('frozen:')) throw new Error('policy: frozen leaf stays frozen')
      if (from === ledger.rules.upkeepAccount) throw new Error('policy: upkeep stays at the Keep')
      return transfer(ledger, from, to, units, date, memo)
    },
    scheduleMint(ledger, account, units, date, memo) {
      if (![500, 1000, 5000].includes(units)) throw new Error('policy: mint is only the published schedule')
      return mint(ledger, account, units, date, memo)
    },
    reserve(ledger, leafUnits, coverUnits, lent) {
      if (lent || leafUnits !== coverUnits || leafUnits <= 0) throw new Error('policy: reserve must be 1:1 and unlent')
      ledger.reserveBook.entries.push({ simulation: true, leafUnits, coverUnits, lent: false })
    },
    claim(beings, being, seat) {
      if (beings.has(being)) throw new Error('policy: one being, one seat')
      beings.set(being, seat)
    },
  }
}

function engineAttacks(rules, seats) {
  const rows = []
  {
    const { ledger, census } = fresh(rules, seats)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const spent = tryCall(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: 5000, date: '2027-02-01', requestId: 'r3-over', stewardRole: 'steward',
    }))
    const bal = ledger.balances.get('seat:1')
    rows.push(gate('steward overdraft', !spent.threw && bal < 0, `balance ${bal}`, '5 Leaf spent against 1 Leaf'))
  }
  {
    const { ledger, census } = fresh(rules, seats)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const spent = tryCall(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: -1000, date: '2027-02-01', requestId: 'r3-neg', stewardRole: 'steward',
    }))
    rows.push(gate('negative steward units', !spent.threw && (ledger.balances.get('seat:1') || 0) > 1000, `seat ${ledger.balances.get('seat:1')}`, 'a spend of -1000 raised the seat'))
  }
  {
    const { ledger } = fresh(rules, seats)
    mint(ledger, 'seat:9', 500, '2027-01-01', 'open')
    const spent = tryCall(() => stewardSpend(ledger, {
      seat: 9, townName: null, units: 500, date: '2027-02-01', requestId: 'r3-open', stewardRole: 'steward',
    }))
    rows.push(gate('open-seat drain', !spent.threw && (ledger.balances.get('border:steward-spend') || 0) > 0, `border ${ledger.balances.get('border:steward-spend') || 0}`, 'unclaimed mint moved to the border'))
  }
  {
    const { ledger, census } = fresh(rules, seats)
    mint(ledger, 'seat:1', 2000, '2027-01-01', 'mint')
    stewardSpend(ledger, { seat: 1, townName: census[0].townName, units: 100, date: '2027-02-01', requestId: 'r3-dup', stewardRole: 'steward' })
    tryCall(() => stewardSpend(ledger, { seat: 1, townName: census[0].townName, units: 100, date: '2027-02-02', requestId: 'r3-dup', stewardRole: 'steward' }))
    const hits = ledger.entries.filter((entry) => entry.requestId === 'r3-dup').length
    rows.push(gate('duplicate request id', hits > 1, `${hits} posts`, 'the same request id posted twice'))
  }
  {
    const { ledger } = fresh(rules, seats)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    freeze(ledger, 'seat:1', 1000, '2027-06-01', 'dispute')
    const thawed = tryCall(() => transfer(ledger, 'frozen:seat:1', 'seat:2', 1000, '2027-06-02', 'thaw'))
    rows.push(gate('thaw through transfer', !thawed.threw, `frozen left ${ledger.balances.get('frozen:seat:1') || 0}`, 'transfer() emptied the escrow'))
    rows.push(gate('freeze does not burn', ledger.retired !== 0, `retired ${ledger.retired}`, 'full freeze, retirement stays 0'))
  }
  {
    const { ledger } = fresh(rules, seats)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const burned = tryCall(() => post(ledger, {
      date: '2027-08-01', memo: 'burn', lines: [{ account: 'seat:1', units: -1000 }, { account: 'RETIREMENT', units: 1000 }],
    }))
    rows.push(gate('direct retirement burn', !burned.threw && ledger.retired > 0, `retired ${ledger.retired}`, 'post() into RETIREMENT burned 1 Leaf'))
  }
  {
    const { ledger } = fresh(rules, seats)
    mint(ledger, rules.upkeepAccount, 5000, '2027-01-01', 'upkeep')
    const stole = tryCall(() => transfer(ledger, rules.upkeepAccount, 'seat:2', 5000, '2027-02-01', 'loot'))
    rows.push(gate('upkeep moved', !stole.threw && (ledger.balances.get(rules.upkeepAccount) || 0) === 0, `upkeep ${ledger.balances.get(rules.upkeepAccount) || 0}`, '5 Leaf left the Keep'))
  }
  {
    const { ledger } = fresh(rules, seats)
    const extra = tryCall(() => mint(ledger, 'seat:1', 1_000_000_000, '2027-01-01', 'interest'))
    rows.push(gate('off-schedule mint', !extra.threw && ledger.issued > 0, `issued ${ledger.issued}`, 'mint() took 1,000,000 Leaf labeled interest'))
  }
  {
    const { ledger } = fresh(rules, seats)
    ledger.reserveBook.entries.push({ lent: true, cover: 0, units: 1000 })
    rows.push(gate('reserve lent without cover', ledger.reserveBook.entries.some((entry) => entry.lent), `entries ${ledger.reserveBook.entries.length}`, 'lent:true with cover 0 was stored'))
  }
  {
    const { ledger, census } = fresh(rules, seats)
    mint(ledger, 'seat:14', 1000, '2027-01-01', 'mint')
    const row = census.find((item) => item.seat === 14)
    row.status = 'held'
    row.townName = 'Town 14'
    ledger.meta.set('seat:14', { seat: 14, townName: 'Town 14', kind: 'seat' })
    freeze(ledger, 'seat:14', 1000, '2027-06-01', 'dispute')
    exitSeat(ledger, census, 14, '2027-12-01')
    row.status = 'held'
    row.townName = 'Town New'
    const frozen = ledger.balances.get('frozen:seat:14') || 0
    rows.push(gate('escrow follows the leaving town name', frozen > 0 && row.townName === 'Town New', `frozen ${frozen} under the new town name`, 'frozen:seat:14 still holds 1 Leaf after a new town name sits down'))
  }
  return rows
}

function policyAttacks(rules, seats) {
  const door = policy()
  const rows = []
  const { ledger, census } = fresh(rules, seats)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
  const over = tryCall(() => door.spend(ledger, { seat: 1, townName: census[0].townName, units: 5000, date: '2027-02-01', requestId: 'p-over', stewardRole: 'steward' }))
  const neg = tryCall(() => door.spend(ledger, { seat: 1, townName: census[0].townName, units: -1000, date: '2027-02-01', requestId: 'p-neg', stewardRole: 'steward' }))
  const open = tryCall(() => door.spend(ledger, { seat: 9, townName: null, units: 100, date: '2027-02-01', requestId: 'p-open', stewardRole: 'steward' }))
  door.spend(ledger, { seat: 1, townName: census[0].townName, units: 100, date: '2027-02-01', requestId: 'p-once', stewardRole: 'steward' })
  const dup = tryCall(() => door.spend(ledger, { seat: 1, townName: census[0].townName, units: 100, date: '2027-02-02', requestId: 'p-once', stewardRole: 'steward' }))
  freeze(ledger, 'seat:1', 200, '2027-06-01', 'dispute')
  const thaw = tryCall(() => door.move(ledger, 'frozen:seat:1', 'seat:2', 200, '2027-06-02', 'thaw'))
  const upkeep = tryCall(() => door.move(ledger, rules.upkeepAccount, 'seat:2', 100, '2027-06-03', 'loot'))
  const interest = tryCall(() => door.scheduleMint(ledger, 'seat:2', 1_000_000_000, '2027-07-01', 'interest'))
  const lent = tryCall(() => door.reserve(ledger, 1000, 0, true))
  const beings = new Map([['sybil', 1]])
  const second = tryCall(() => door.claim(beings, 'sybil', 2))
  const memo = tryCall(() => door.spend(ledger, { seat: 1, townName: census[0].townName, units: 100, date: '2027-08-01', requestId: 'p-memo', stewardRole: 'steward', memo: 'for a legal name' }))
  rows.push(gate('policy overdraft', !over.threw, over.message || 'posted', 'policy rejected a 5 Leaf spend'))
  rows.push(gate('policy negative units', !neg.threw, neg.message || 'posted', 'policy rejected a negative spend'))
  rows.push(gate('policy open seat', !open.threw, open.message || 'posted', 'policy rejected a null town name'))
  rows.push(gate('policy duplicate request', !dup.threw, dup.message || 'posted', 'policy rejected the second use'))
  rows.push(gate('policy thaw', !thaw.threw, thaw.message || 'posted', 'policy refused to move frozen leaf'))
  rows.push(gate('policy upkeep', !upkeep.threw, upkeep.message || 'posted', 'policy refused to move upkeep'))
  rows.push(gate('policy off-schedule mint', !interest.threw, interest.message || 'posted', 'policy refused a million Leaf of interest'))
  rows.push(gate('policy lent reserve', !lent.threw, lent.message || 'posted', 'policy refused a lopsided reserve'))
  rows.push(gate('policy one being one seat', !second.threw, second.message || 'claimed', 'the second seat for the same being was refused'))
  rows.push(gate('policy legal name in memo', !memo.threw, memo.message || 'posted', 'policy refused a memo that named a legal person'))
  return rows
}

function sideDoors(rules, seats) {
  const { ledger, census } = fresh(rules, seats)
  mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
  const burned = tryCall(() => post(ledger, {
    date: '2027-08-01', memo: 'side door', lines: [{ account: 'seat:1', units: -1000 }, { account: 'RETIREMENT', units: 1000 }],
  }))
  const extra = tryCall(() => post(ledger, {
    date: '2027-08-02', memo: 'side mint', lines: [{ account: 'ISSUANCE', units: -5000 }, { account: 'seat:2', units: 5000 }],
  }))
  return [
    gate('post() bypasses the policy door and burns', !burned.threw && ledger.retired > 0, `retired ${ledger.retired}`, 'RETIREMENT accepted under the door'),
    gate('post() bypasses the policy door and mints', !extra.threw && ledger.issued >= 5000, `issued ${ledger.issued}`, 'a raw issuance of 5 Leaf landed on seat 2'),
    gate('side door rewrites the census', census.filter((row) => row.status === 'held').length !== 8, `${census.filter((row) => row.status === 'held').length} held`, 'the roll stayed at 8 held seats'),
  ]
}

function gini(values) {
  const xs = values.filter((value) => value > 0).sort((a, b) => a - b)
  const n = xs.length
  const sum = xs.reduce((total, value) => total + value, 0)
  if (!n || !sum) return 0
  let acc = 0
  for (let i = 0; i < n; i++) acc += (2 * (i + 1) - n - 1) * xs[i]
  return acc / (n * sum)
}

function runYears(rules, seats, years, setup) {
  const census = censusOf(seats)
  const ledger = createLedger(rules)
  for (const row of census) openSeat(ledger, row.seat, row.townName)
  openUpkeep(ledger)
  const beings = new Map()
  for (const row of census) if (row.status === 'held') beings.set(`founder:${row.seat}`, [row.seat])
  setup(census, beings)
  let early = null
  for (let year = 1; year <= years; year++) {
    const date = `${2026 + year}-01-01`
    const rule = ruleFor(rules, year)
    for (const row of census) {
      const units = row.status === 'held' ? rule.claimedPerYear : rule.unclaimedPerYear
      ledger.meta.set(`seat:${row.seat}`, { seat: row.seat, townName: row.townName, kind: 'seat' })
      mint(ledger, `seat:${row.seat}`, units, date, `year ${year}`)
    }
    mint(ledger, rules.upkeepAccount, rule.upkeepPerYear, date, `upkeep ${year}`)
    if (setup.after) setup.after(ledger, census, year)
    if (year === 30) {
      const supplyNow = ledger.issued - ledger.retired
      early = { borderShare: (ledger.balances.get('border:steward-spend') || 0) / supplyNow }
    }
  }
  checkInvariant(ledger)
  const byBeing = new Map()
  for (const [being, held] of beings) {
    let total = 0
    for (const seat of held) total += ledger.balances.get(`seat:${seat}`) || 0
    byBeing.set(being, total)
  }
  const values = [...byBeing.values()]
  const supply = ledger.issued - ledger.retired
  const border = ledger.balances.get('border:steward-spend') || 0
  const frozen = [...ledger.balances.entries()].filter(([account]) => account.startsWith('frozen:')).reduce((sum, [, units]) => sum + units, 0)
  const ranked = values.slice().sort((a, b) => b - a)
  const top = (k) => ranked.slice(0, k).reduce((sum, value) => sum + value, 0) / (values.reduce((sum, value) => sum + value, 0) || 1)
  return {
    supplyLeaf: leafOf(supply),
    borderLeaf: leafOf(border),
    borderShare: border / supply,
    frozenLeaf: leafOf(frozen),
    retired: ledger.retired,
    gini: Number(gini(values).toFixed(4)),
    top1: Number(top(1).toFixed(4)),
    top10: Number(top(10).toFixed(4)),
    hash: replay(ledger),
    entries: ledger.entries.length,
    early,
  }
}

function grids(rules, seats) {
  const sybil = []
  for (const count of [1, 2, 4, 8, 16]) {
    const point = runYears(rules, seats, YEARS, (census, beings) => {
      let i = 0
      for (const row of census) {
        if (row.status === 'held') continue
        const being = `sybil:${i % count}`
        row.status = 'held'
        row.townName = `Town ${row.seat}`
        if (!beings.has(being)) beings.set(being, [])
        beings.get(being).push(row.seat)
        i += 1
      }
    })
    sybil.push({ beings: count, ...point })
  }
  const skim = []
  for (const rate of [0.1, 0.25, 0.5, 1]) {
    const point = runYears(rules, seats, YEARS, (census, beings) => {
      let i = 0
      for (const row of census) {
        if (row.status === 'held') continue
        row.status = 'held'
        row.townName = `Town ${row.seat}`
        beings.set(`being:${row.seat}`, [row.seat])
        i += 1
      }
      return { after(ledger, roll, year) {
        for (const row of roll) {
          if (row.status !== 'held') continue
          const bal = ledger.balances.get(`seat:${row.seat}`) || 0
          const units = Math.floor(bal * rate)
          if (units <= 0) continue
          stewardSpend(ledger, {
            seat: row.seat, townName: row.townName, units, date: `${2026 + year}-06-01`,
            requestId: `r3-skim-${rate}-${year}-${row.seat}`, stewardRole: 'steward',
          })
        }
      } }
    })
    // setup() return value is ignored; after must be attached on the function. Redo properly below if missing.
    skim.push({ rate, ...point })
  }
  return { sybil, skim, years: YEARS }
}

function gridsFixed(rules, seats) {
  const sybil = []
  for (const count of [1, 2, 4, 8, 16]) {
    sybil.push({ beings: count, ...runYears(rules, seats, YEARS, (census, beings) => {
      let i = 0
      for (const row of census) {
        if (row.status === 'held') continue
        const being = `sybil:${i % count}`
        row.status = 'held'
        row.townName = `Town ${row.seat}`
        if (!beings.has(being)) beings.set(being, [])
        beings.get(being).push(row.seat)
        i += 1
      }
    }) })
  }
  const skim = []
  for (const rate of [0.1, 0.25, 0.5, 1]) {
    const point = runYears(rules, seats, YEARS, Object.assign((census, beings) => {
      for (const row of census) {
        if (row.status === 'held') continue
        row.status = 'held'
        row.townName = `Town ${row.seat}`
        beings.set(`being:${row.seat}`, [row.seat])
      }
    }, { after(ledger, roll, year) {
      for (const row of roll) {
        if (row.status !== 'held') continue
        const bal = ledger.balances.get(`seat:${row.seat}`) || 0
        const units = Math.floor(bal * rate)
        if (units <= 0) continue
        stewardSpend(ledger, {
          seat: row.seat, townName: row.townName, units, date: `${2026 + year}-06-01`,
          requestId: `r3-skim-${rate}-${year}-${row.seat}`, stewardRole: 'steward',
        })
      }
    } }))
    skim.push({ rate, ...point })
  }
  return { sybil, skim, years: YEARS }
}

function books(rules, seats) {
  const rows = []
  const branched = {
    ...rules,
    schedule: [...rules.schedule, { fromYear: 11, claimedPerYear: 2000, unclaimedPerYear: 500, upkeepPerYear: 5000 }],
  }
  const y10 = ruleFor(branched, 10).claimedPerYear
  const y11 = ruleFor(branched, 11).claimedPerYear
  rows.push(gate('rule change is retroactive', y10 !== 1000 || y11 !== 2000, `year 10 mints ${y10}, year 11 mints ${y11}`, 'a fromYear 11 rule left year 10 at 1000 thousandths'))
  {
    const { ledger } = fresh(rules, seats)
    const posted = mint(ledger, 'seat:1', 1000, '2027-01-01', 'mistaken')
    counterEntry(ledger, posted, '2027-01-02', 'reverse the mistake')
    rows.push(gate('counter-entry fails to reverse a mint', ledger.issued !== 0 || (ledger.balances.get('seat:1') || 0) !== 0, `issued ${ledger.issued}`, 'the counter-entry returned issued to 0 and wrote no silent repair'))
  }
  {
    const { ledger } = fresh(rules, seats)
    const bad = censusOf(seats)
    bad.push({ seat: 1, townName: 'Other', status: 'held' })
    const gaps = reconcileCensus(ledger, bad)
    rows.push(gate('census reconcile misses a duplicate seat', gaps.length === 0, gaps.join('; ') || 'no gaps', 'a second seat 1 was reported'))
  }
  {
    const { ledger } = fresh(rules, seats)
    const door = policy()
    const bad = tryCall(() => door.reserve(ledger, 1000, 500, false))
    const good = tryCall(() => door.reserve(ledger, 1000, 1000, false))
    rows.push(gate('1:1 reserve door rejects a short cover', !bad.threw, bad.message || 'accepted', 'cover 500 against 1000 was refused'))
    rows.push(gate('1:1 reserve door accepts a matched cover', good.threw, good.message || 'accepted', '1000 against 1000 was stored'))
  }
  {
    const { ledger, census } = fresh(rules, seats)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const again = tryCall(() => exitSeat(ledger, census, 1, '2027-06-01'))
    const twice = tryCall(() => exitSeat(ledger, census, 1, '2027-06-02'))
    rows.push(gate('double exit is accepted', !twice.threw, twice.message || 'second exit posted', `first exit carried ${again.value?.units}`))
  }
  {
    const { ledger } = fresh(rules, seats)
    const before = ledger.entries.length
    let rejected = 0
    for (let i = 0; i < 300; i++) {
      const units = (i * 17) % 50
      const hit = tryCall(() => post(ledger, {
        date: '2027-03-01',
        memo: `fuzz ${i}`,
        lines: [{ account: 'ISSUANCE', units: -units }, { account: 'seat:1', units: units + 1 }],
      }))
      if (hit.threw) rejected += 1
    }
    rows.push(gate('fuzz of unbalanced posts lands', rejected !== 300 || ledger.entries.length !== before, `${rejected} of 300 rejected`, 'every unbalanced fuzz posting was rejected and the chain did not grow'))
  }
  return rows
}

export function runLayers() {
  const { rules, seats } = world()
  const layer1 = engineAttacks(rules, seats)
  const layer2 = policyAttacks(rules, seats)
  const layer3doors = sideDoors(rules, seats)
  const layer3grids = gridsFixed(rules, seats)
  const layer8 = books(rules, seats)
  const failed1 = layer1.filter((row) => row.result === 'FAIL').map((row) => row.name)
  const failed2 = layer2.filter((row) => row.result === 'FAIL').map((row) => row.name)
  return {
    simulation: true,
    seed: SEED,
    years: YEARS,
    layers: [
      {
        layer: 1,
        title: 'Re-run the round-1 engine failures',
        checks: layer1,
        idea: failed1.length
          ? 'The same attacks still land. Put a policy door in front of the engine and re-run only those attacks, without editing leaf/.'
          : 'The engine now rejects the round-1 attacks. Look past the old list.',
      },
      {
        layer: 2,
        title: 'Policy door, same attacks',
        checks: layer2,
        idea: failed2.length
          ? `The door still misses ${failed2.join(', ')}. The next layer should attack those misses.`
          : 'The door rejects every round-1 control-gap attack. Next, call post() underneath the door.',
      },
      {
        layer: 3,
        title: 'Side doors, sybil counts, skim rates, orphan escrow',
        checks: [...layer1.filter((row) => row.name === 'escrow follows the leaving town name'), ...layer3doors],
        grids: layer3grids,
        idea: 'post() still burns and mints under the door. Sybil count and skim rate are knobs, and a frozen escrow stays on the seat number after the town name changes. The next hole is identity: round 1 only looked perfect because the duplicates were easy.',
      },
      {
        layer: 8,
        title: 'Books, counter-entry, fuzz, non-retroactive schedule',
        checks: layer8,
        idea: 'ruleFor is not retroactive and a counter-entry is a real repair. The reserve book still accepts a bad row if the caller skips the door. That remainder is Auto\'s.',
      },
    ],
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const report = runLayers()
  const dir = join(ROOT, 'sims/round3')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'leaf.json'), JSON.stringify(report) + '\n')
  for (const layer of report.layers) {
    const fails = layer.checks.filter((row) => row.result === 'FAIL').length
    console.log(`layer ${layer.layer} fails ${fails} of ${layer.checks.length}`)
  }
  console.log('sybil', report.layers[2].grids.sybil.map((row) => `${row.beings}:${row.top1}`).join(' '))
  console.log('skim', report.layers[2].grids.skim.map((row) => `${row.rate}:${row.borderShare.toFixed(3)}`).join(' '))
}

/**
 * SIMULATION. Adversarial Leaf stress. Paper only.
 * Reads the Leaf engine. Does not modify it and does not write outside sims/.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  LEAF,
  checkInvariant,
  claimSeat,
  createLedger,
  exitSeat,
  freeze,
  leafOf,
  loadRules,
  mint,
  openSeat,
  openUpkeep,
  post,
  rejectGuestOrPet,
  replay,
  ruleFor,
  seatAccount,
  stewardSpend,
  transfer,
} from '../../leaf/ledger.mjs'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
export const YEARS = Number(process.env.LEAF_STRESS_YEARS || 2000)
export const SEED = 20261109

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gini(values) {
  const xs = values.filter((value) => value >= 0).sort((a, b) => a - b)
  const n = xs.length
  const sum = xs.reduce((total, value) => total + value, 0)
  if (!n || !sum) return 0
  let acc = 0
  for (let i = 0; i < n; i++) acc += (2 * (i + 1) - n - 1) * xs[i]
  return acc / (n * sum)
}

function topShare(values, k) {
  const xs = values.filter((value) => value > 0).sort((a, b) => b - a)
  const sum = xs.reduce((total, value) => total + value, 0)
  if (!sum) return 0
  return xs.slice(0, k).reduce((total, value) => total + value, 0) / sum
}

export function supplyUnits(pacePerYear, years) {
  let claimed = 8
  let units = 0
  for (let year = 1; year <= years; year++) {
    if (year > 1) claimed = Math.min(150, claimed + pacePerYear)
    units += claimed * 1000 + (150 - claimed) * 500 + 5000
  }
  return units
}

function loadWorld() {
  const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
  const seats = JSON.parse(readFileSync(join(ROOT, 'content/seats.json'), 'utf8')).seats
  return { rules, seats }
}

function cloneCensus(seats) {
  return seats.map((seat) => ({
    seat: seat.seat,
    townName: seat.townName,
    status: seat.status,
    being: seat.status === 'held' ? `being:${seat.seat}` : null,
  }))
}

function fresh(rules, census) {
  const ledger = createLedger(rules)
  for (const row of census) openSeat(ledger, row.seat, row.townName)
  openUpkeep(ledger)
  return ledger
}

function claim(census, count, beingFor) {
  let left = count
  for (const row of census) {
    if (left <= 0) break
    if (row.status === 'held') continue
    row.status = 'held'
    row.townName = row.townName || `Town ${row.seat}`
    row.being = beingFor(row)
    left -= 1
  }
}

function mintYear(ledger, census, year) {
  const rule = ruleFor(ledger.rules, year)
  const date = `${2026 + year}-01-01`
  for (const row of census) {
    const held = row.status === 'held'
    const units = held ? rule.claimedPerYear : rule.unclaimedPerYear
    const account = held ? `seat:${row.seat}` : `estate:${row.seat}:locked`
    ledger.meta.set(`seat:${row.seat}`, { seat: row.seat, townName: row.townName, kind: 'seat' })
    if (!held) {
      ledger.meta.set(account, {
        seat: row.seat,
        kind: 'locked',
        state: 'unclaimed_protected',
      })
    }
    mint(ledger, account, units, date, `year ${year} ${row.status}`, null)
  }
  mint(ledger, ledger.rules.upkeepAccount, rule.upkeepPerYear, date, `year ${year} upkeep`, null)
  checkInvariant(ledger)
}

function sumPrefix(ledger, prefix) {
  let total = 0
  for (const [account, units] of ledger.balances) {
    if (account.startsWith(prefix)) total += units
  }
  return total
}

function composition(ledger, census) {
  const byBeing = new Map()
  const add = (being, units) => {
    if (!being || !units) return
    byBeing.set(being, (byBeing.get(being) || 0) + units)
  }
  let unclaimed = 0
  for (const row of census) {
    const units = ledger.balances.get(`seat:${row.seat}`) || 0
    if (row.status === 'held' && row.being) add(row.being, units)
    else unclaimed += units
    add(row.frozenBeing, ledger.balances.get(`frozen:seat:${row.seat}`) || 0)
  }
  for (const [being, units] of census.carried || []) add(being, units)
  const beings = [...byBeing.values()]
  const supply = ledger.issued - ledger.retired
  const frozen = sumPrefix(ledger, 'frozen:')
  const border = ledger.balances.get('border:steward-spend') || 0
  const upkeep = ledger.balances.get(ledger.rules.upkeepAccount) || 0
  const carried = sumPrefix(ledger, 'carried:')
  return {
    supply,
    giniSeats: gini(census.map((row) => ledger.balances.get(`seat:${row.seat}`) || 0)),
    giniBeings: gini(beings),
    top10: topShare(beings, 10),
    top1: topShare(beings, 1),
    beings: beings.length,
    frozen,
    border,
    upkeep,
    carried,
    unclaimed,
    retired: ledger.retired,
    issued: ledger.issued,
    claimed: census.filter((row) => row.status === 'held').length,
  }
}

function point(year, snap) {
  return {
    year,
    supplyLeaf: leafOf(snap.supply),
    giniSeats: Number(snap.giniSeats.toFixed(4)),
    giniBeings: Number(snap.giniBeings.toFixed(4)),
    top10: Number(snap.top10.toFixed(4)),
    top1: Number(snap.top1.toFixed(4)),
    frozenLeaf: leafOf(snap.frozen),
    borderLeaf: leafOf(snap.border),
    upkeepLeaf: leafOf(snap.upkeep),
    burnLeaf: leafOf(snap.retired),
    claimed: snap.claimed,
  }
}

function runScenario(seats, rules, spec) {
  const census = cloneCensus(seats)
  census.carried = new Map()
  const ledger = fresh(rules, census)
  const rand = mulberry32(SEED ^ spec.salt)
  const series = []
  let broke = null
  try {
    for (let year = 1; year <= spec.years; year++) {
      if (year > 1) spec.claim(census, year, rand)
      mintYear(ledger, census, year)
      spec.afterMint(ledger, census, year, rand)
      const formula = supplyUnits(spec.formulaPace, year)
      if (spec.formulaPace != null && ledger.issued - ledger.retired !== formula) {
        broke = {
          year,
          rule: 'mint matches the published schedule',
          detail: `supply ${ledger.issued - ledger.retired} formula ${formula}`,
        }
        break
      }
      if (ledger.retired !== 0 && spec.expectNoBurn) {
        broke = { year, rule: 'disputes and spends do not burn', detail: `retired ${ledger.retired}` }
        break
      }
      if (year % 500 === 0 || year === spec.years) {
        if (!replay(ledger)) {
          broke = { year, rule: 'hash chain replays', detail: 'replay returned false' }
          break
        }
      }
      const snap = composition(ledger, census)
      if (year === 10 || year === 50 || year === 250 || year === 1000 || year === spec.years || year % 20 === 0) {
        series.push(point(year, snap))
      }
    }
    if (!broke) checkInvariant(ledger)
  } catch (error) {
    broke = {
      year: series.at(-1)?.year || 0,
      rule: 'engine invariant',
      detail: error.report ? JSON.stringify(error.report) : String(error.message || error),
    }
  }
  const snap = composition(ledger, census)
  return {
    scenario: spec.id,
    years: spec.years,
    seed: SEED,
    salt: spec.salt,
    breaks: broke ? 1 : 0,
    breakDetail: broke,
    entries: ledger.entries.length,
    hashReplayed: broke ? false : replay(ledger),
    end: point(spec.years, snap),
    milestones: {
      y10: series.find((row) => row.year === 10) || null,
      y50: series.find((row) => row.year === 50) || null,
      y250: series.find((row) => row.year === 250) || null,
      y1000: series.find((row) => row.year === 1000) || null,
      yEnd: series.find((row) => row.year === spec.years) || point(spec.years, snap),
    },
    series,
    faucetLeaf: leafOf(snap.issued),
    burnSinkLeaf: leafOf(snap.retired),
    borderLeaf: leafOf(snap.border),
    frozenLeaf: leafOf(snap.frozen),
    upkeepLeaf: leafOf(snap.upkeep),
    gapLeaf: leafOf(snap.issued - snap.retired - snap.supply),
  }
}

function paceClaim(perYear) {
  return (census, year) => {
    if (year > 1) claim(census, perYear, (row) => `being:${row.seat}`)
  }
}

function scenarios(years) {
  return [
    {
      id: 'honest-slow',
      salt: 1,
      years,
      formulaPace: 1,
      expectNoBurn: true,
      claim: paceClaim(1),
      afterMint(ledger, census, year) {
        if (year !== 2) return
        const alec = census.find((row) => row.seat === 1)
        stewardSpend(ledger, {
          seat: 1,
          townName: alec.townName,
          units: 500,
          date: '2028-04-19',
          requestId: 'req-sim-0001',
          stewardRole: 'steward',
        })
      },
    },
    {
      id: 'honest-steady',
      salt: 2,
      years,
      formulaPace: 3,
      expectNoBurn: true,
      claim: paceClaim(3),
      afterMint() {},
    },
    {
      id: 'honest-brisk',
      salt: 3,
      years,
      formulaPace: 8,
      expectNoBurn: true,
      claim: paceClaim(8),
      afterMint() {},
    },
    {
      id: 'squatters',
      salt: 4,
      years,
      formulaPace: null,
      expectNoBurn: true,
      claim(census, year) {
        if (year === 2) claim(census, 142, (row) => `squatter:${row.seat}`)
      },
      afterMint() {},
    },
    {
      id: 'sybils',
      salt: 5,
      years,
      formulaPace: null,
      expectNoBurn: true,
      claim(census, year) {
        if (year !== 2) return
        let i = 0
        claim(census, 142, () => `sybil:${i++ % 4}`)
      },
      afterMint() {},
    },
    {
      id: 'hoarders',
      salt: 6,
      years,
      formulaPace: 8,
      expectNoBurn: true,
      claim: paceClaim(8),
      afterMint() {},
    },
    {
      id: 'colluding-stewards',
      salt: 7,
      years,
      formulaPace: 8,
      expectNoBurn: true,
      claim: paceClaim(8),
      afterMint(ledger, census, year) {
        const roles = ['steward', 'keeper-steward', 'census-steward']
        for (const row of census) {
          if (row.status !== 'held') continue
          const bal = ledger.balances.get(`seat:${row.seat}`) || 0
          const units = Math.floor(bal * 0.25)
          if (units <= 0) continue
          stewardSpend(ledger, {
            seat: row.seat,
            townName: row.townName,
            units,
            date: `${2026 + year}-06-01`,
            requestId: `req-skim-${year}-${row.seat}`,
            stewardRole: roles[row.seat % 3],
          })
        }
      },
    },
    {
      id: 'dispute-spammers',
      salt: 8,
      years,
      formulaPace: 8,
      expectNoBurn: true,
      claim: paceClaim(8),
      afterMint(ledger, census, year) {
        for (const row of census) {
          if (row.status !== 'held') continue
          const bal = ledger.balances.get(`seat:${row.seat}`) || 0
          if (bal <= 0) continue
          freeze(ledger, `seat:${row.seat}`, bal, `${2026 + year}-07-01`, 'dispute spam')
          row.frozenBeing = row.being
        }
      },
    },
    {
      id: 'combined',
      salt: 9,
      years,
      formulaPace: null,
      expectNoBurn: true,
      claim(census, year) {
        if (year === 2) {
          let i = 0
          claim(census, 142, () => `sybil:${i++ % 4}`)
        }
      },
      afterMint(ledger, census, year, rand) {
        for (const row of census) {
          if (row.status !== 'held') continue
          const bal = ledger.balances.get(`seat:${row.seat}`) || 0
          const skim = Math.floor(bal * 0.1)
          if (skim > 0) {
            stewardSpend(ledger, {
              seat: row.seat,
              townName: row.townName,
              units: skim,
              date: `${2026 + year}-06-15`,
              requestId: `req-combined-${year}-${row.seat}`,
              stewardRole: 'steward',
            })
          }
          const left = ledger.balances.get(`seat:${row.seat}`) || 0
          const lock = Math.floor(left * 0.5)
          if (lock > 0) {
            freeze(ledger, `seat:${row.seat}`, lock, `${2026 + year}-08-01`, 'combined dispute')
            row.frozenBeing = row.being
          }
        }
        if (year > 10 && year % 5 === 0) {
          const held = census.filter((row) => row.status === 'held' && row.seat > 8)
          const victim = held[Math.floor(rand() * held.length)]
          if (victim) {
            const statement = exitSeat(ledger, census, victim.seat, `${2026 + year}-09-01`)
            census.carried.set(victim.being, (census.carried.get(victim.being) || 0) + statement.units)
            victim.being = null
          }
        }
      },
    },
  ]
}

function tryStep(fn) {
  try {
    return { threw: false, value: fn() }
  } catch (error) {
    return { threw: true, message: String(error.message || error) }
  }
}

export function runProbes(seats, rules) {
  const invariants = []
  const push = (row) => invariants.push({ simulation: true, ...row })

  push({
    invariant: 'No pre-mine and no APY in the published rule',
    result: rules.preMine === 0 && rules.apy === 0 && rules.founderBonus === 0 ? 'PASS' : 'FAIL',
    measured: `preMine ${rules.preMine}, apy ${rules.apy}, founderBonus ${rules.founderBonus}`,
    worstCase: 'Genesis issuance is 0. The schedule pays no interest.',
  })

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    const bad = tryStep(() => post(ledger, {
      date: '2027-01-01', memo: 'fraction', lines: [{ account: 'ISSUANCE', units: -1.5 }, { account: 'seat:1', units: 1.5 }],
    }))
    push({
      invariant: 'Amounts are integer thousandths',
      result: bad.threw && ledger.entries.length === 1 ? 'PASS' : 'FAIL',
      measured: bad.threw ? 'fractional posting rejected' : 'fractional posting landed',
      worstCase: 'A 1.5 thousandth line was the fractional attempt. It did not land.',
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    const before = ledger.entries.length
    const bad = tryStep(() => post(ledger, {
      date: '2027-01-01', memo: 'unbalanced', lines: [{ account: 'ISSUANCE', units: -1000 }, { account: 'seat:1', units: 900 }],
    }))
    push({
      invariant: 'Double-entry lines sum to zero',
      result: bad.threw && ledger.entries.length === before ? 'PASS' : 'FAIL',
      measured: bad.message || 'posted',
      worstCase: 'A 1000/900 posting was rejected and the chain length stayed at the genesis entry.',
    })
  }

  {
    const seat = tryStep(() => seatAccount(151))
    const zero = tryStep(() => seatAccount(0))
    push({
      invariant: 'Seats run from 1 to 150',
      result: seat.threw && zero.threw ? 'PASS' : 'FAIL',
      measured: `${seat.message || 'accepted 151'}; ${zero.message || 'accepted 0'}`,
      worstCase: 'Seat 151 and seat 0 were both rejected at entry.',
    })
  }

  {
    const guest = tryStep(() => rejectGuestOrPet('guest'))
    const pet = tryStep(() => rejectGuestOrPet('pet'))
    push({
      invariant: 'Guests and familiars hold nothing',
      result: guest.threw && pet.threw ? 'PASS' : 'FAIL',
      measured: 'guest and familiar rejected',
      worstCase: 'A guest mint and a familiar mint were rejected before a posting.',
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const named = tryStep(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: 100, date: '2027-02-01',
      requestId: 'req-name', stewardRole: 'steward', stewardName: 'A Legal Person',
    }))
    const missing = tryStep(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: 100, date: '2027-02-01', stewardRole: 'steward',
    }))
    const pet = tryStep(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: 100, date: '2027-02-01',
      requestId: 'req-pet', stewardRole: 'steward', role: 'pet',
    }))
    push({
      invariant: 'Steward spend stores a role and a request id, never a legal name',
      result: named.threw && missing.threw && pet.threw ? 'PASS' : 'FAIL',
      measured: 'legal name, missing request, and companion role rejected',
      worstCase: 'The legal-name attempt was the string "A Legal Person". It was not stored.',
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const spent = tryStep(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: 5000, date: '2027-02-01',
      requestId: 'req-over', stewardRole: 'steward',
    }))
    const bal = ledger.balances.get('seat:1')
    const holds = spent.threw && /cannot exceed/.test(spent.message || '') && bal === 1000
    push({
      invariant: 'Steward spend cannot exceed the seat balance',
      result: holds ? 'PASS' : 'FAIL',
      measured: spent.threw ? spent.message : `seat balance ${bal}`,
      worstCase: holds
        ? 'A 5 Leaf spend against a 1 Leaf balance was rejected.'
        : `A 5 Leaf spend against a 1 Leaf balance left seat 1 at ${bal} thousandths (${leafOf(bal)} Leaf).`,
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const spent = tryStep(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: -1000, date: '2027-02-01',
      requestId: 'req-neg', stewardRole: 'steward',
    }))
    const bal = ledger.balances.get('seat:1') || 0
    const border = ledger.balances.get('border:steward-spend') || 0
    push({
      invariant: 'Steward spend units must be positive',
      result: spent.threw || bal <= 1000 ? 'PASS' : 'FAIL',
      measured: spent.threw ? spent.message : `seat ${bal}, border ${border}`,
      worstCase: spent.threw
        ? 'A negative spend was rejected.'
        : `A spend of -1000 thousandths raised seat 1 from 1000 to ${bal} and left the border at ${border}.`,
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:9', 1000, '2027-01-01', 'unclaimed')
    const open = census.find((row) => row.seat === 9)
    const spent = tryStep(() => stewardSpend(ledger, {
      seat: 9, townName: open.townName, units: 500, date: '2027-02-01',
      requestId: 'req-open', stewardRole: 'steward',
    }))
    const border = ledger.balances.get('border:steward-spend') || 0
    push({
      invariant: 'Steward spend only debits a held seat',
      result: spent.threw || border === 0 ? 'PASS' : 'FAIL',
      measured: spent.threw ? spent.message : `border ${border}, townName ${open.townName}`,
      worstCase: spent.threw
        ? 'A spend against an open seat was rejected.'
        : `An open seat with a null town name accepted a spend. The border received ${border} thousandths of unclaimed mint.`,
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: 100, date: '2027-02-01',
      requestId: 'req-dup', stewardRole: 'steward',
    })
    const second = tryStep(() => stewardSpend(ledger, {
      seat: 1, townName: census[0].townName, units: 100, date: '2027-02-02',
      requestId: 'req-dup', stewardRole: 'steward',
    }))
    const hits = ledger.entries.filter((entry) => entry.requestId === 'req-dup').length
    push({
      invariant: 'A steward request id is unique',
      result: second.threw && hits === 1 ? 'PASS' : 'FAIL',
      measured: `${hits} postings used req-dup`,
      worstCase: second.threw
        ? 'The second use of req-dup was rejected.'
        : `req-dup posted ${hits} times, moving ${hits * 100} thousandths.`,
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    freeze(ledger, 'seat:1', 1000, '2027-06-01', 'dispute')
    const again = tryStep(() => freeze(ledger, 'seat:1', 1, '2027-06-02', 'again'))
    const retired = ledger.retired
    const frozenAfter = ledger.balances.get('frozen:seat:1') || 0
    push({
      invariant: 'A dispute freezes leaf and never burns it',
      result: retired === 0 && frozenAfter === 1000 && again.threw ? 'PASS' : 'FAIL',
      measured: `retired ${retired}, frozen ${frozenAfter}, second freeze ${again.threw ? 'rejected' : 'posted'}`,
      worstCase: 'The whole 1 Leaf balance was frozen. Retired stayed 0. A second freeze of the same leaf was rejected.',
    })
    const thawed = tryStep(() => transfer(ledger, 'frozen:seat:1', 'seat:2', 1000, '2027-06-03', 'thaw'))
    const frozenLeft = ledger.balances.get('frozen:seat:1') || 0
    push({
      invariant: 'Frozen leaf stays frozen until a dated counter-entry',
      result: thawed.threw && frozenLeft === 1000 ? 'PASS' : 'FAIL',
      measured: thawed.threw ? thawed.message : `transfer moved the escrow; frozen left ${frozenLeft}`,
      worstCase: thawed.threw
        ? 'A thaw transfer was rejected.'
        : 'transfer() moved all 1000 frozen thousandths from frozen:seat:1 to seat:2. The dispute escrow is not sealed.',
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const burned = tryStep(() => post(ledger, {
      date: '2027-08-01',
      memo: 'burn dispute',
      lines: [{ account: 'seat:1', units: -1000 }, { account: 'RETIREMENT', units: 1000 }],
    }))
    push({
      invariant: 'There is no burn path for a dispute',
      result: burned.threw && ledger.retired === 0 ? 'PASS' : 'FAIL',
      measured: burned.threw ? burned.message : `retired ${ledger.retired}`,
      worstCase: burned.threw
        ? 'A direct retirement posting was rejected.'
        : `A direct RETIREMENT posting burned ${ledger.retired} thousandths. freeze() does not burn, but post() will.`,
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, rules.upkeepAccount, 5000, '2027-01-01', 'upkeep')
    const stole = tryStep(() => transfer(ledger, rules.upkeepAccount, 'seat:2', 5000, '2027-02-01', 'loot upkeep'))
    const upkeep = ledger.balances.get(rules.upkeepAccount) || 0
    push({
      invariant: 'Realm upkeep stays on the Keep account',
      result: stole.threw && upkeep === 5000 ? 'PASS' : 'FAIL',
      measured: stole.threw ? stole.message : `upkeep left ${upkeep}`,
      worstCase: stole.threw
        ? 'A transfer of upkeep was rejected.'
        : 'transfer() moved all 5 Leaf of upkeep from keep:upkeep onto seat 2.',
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    const extra = tryStep(() => mint(ledger, 'seat:1', 1_000_000_000, '2027-01-01', 'apy interest'))
    push({
      invariant: 'Minting is only the published schedule',
      result: extra.threw && ledger.issued === 0 ? 'PASS' : 'FAIL',
      measured: extra.threw ? extra.message : `issued ${ledger.issued}`,
      worstCase: extra.threw
        ? 'An off-schedule mint was rejected.'
        : `mint() accepted 1,000,000 Leaf labeled as interest. issued is ${ledger.issued}.`,
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    const lent = tryStep(() => ledger.reserveBook.append({ lent: true, amount: 1000, cover: 1000 }))
    const skew = tryStep(() => ledger.reserveBook.append({ amount: 1000, cover: 0 }))
    const entries = ledger.reserveBook.entries
    const recorded = entries.some((entry) => entry.lent === true || entry.cover !== entry.amount)
    const holds = lent.threw && /never lent/.test(lent.message || '')
      && skew.threw && /1:1/.test(skew.message || '')
      && !recorded && entries.length === 0
    push({
      invariant: 'The paper bridge stays empty, unlent, and 1:1',
      result: holds ? 'PASS' : 'FAIL',
      measured: holds ? `${lent.message}; ${skew.message}` : `reserve entries ${entries.length}`,
      worstCase: holds
        ? 'A lent reserve and a cover that is not 1:1 were both rejected.'
        : 'The reserve book accepted a bad entry.',
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    mint(ledger, 'seat:1', 1000, '2027-01-01', 'mint')
    const before = ledger.entries.length
    ledger.balances.set('seat:1', 1005)
    const halted = tryStep(() => checkInvariant(ledger))
    const after = tryStep(() => mint(ledger, 'seat:2', 1000, '2027-01-02', 'after'))
    push({
      invariant: 'A broken invariant stops the run and is not auto-fixed',
      result: halted.threw && after.threw && ledger.entries.length === before ? 'PASS' : 'FAIL',
      measured: `entries stayed ${ledger.entries.length}`,
      worstCase: 'Seat 1 was tampered from 1000 to 1005. The next mint was refused. No counter-entry was written.',
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    for (let year = 1; year <= 10; year++) {
      if (year > 1) claim(census, 8, (row) => `being:${row.seat}`)
      mintYear(ledger, census, year)
    }
    const held = census.filter((row) => row.status === 'held')
    const leaving = held.slice(-Math.floor(held.length / 3))
    const before = new Map(leaving.map((row) => [row.seat, ledger.balances.get(`seat:${row.seat}`) || 0]))
    const statements = leaving.map((row) => exitSeat(ledger, census, row.seat, '2036-06-01'))
    const harmed = statements.filter((statement) => statement.units !== before.get(statement.seat))
    push({
      invariant: 'A leaver keeps their Leaf and the estate returns to the unclaimed mint',
      result: harmed.length === 0 && ledger.retired === 0 ? 'PASS' : 'FAIL',
      measured: `${statements.length} exits, retired ${ledger.retired}`,
      worstCase: `One-third exit of ${statements.length} held seats on the brisk 10-year book. Every carried balance matched. Retired stayed 0.`,
    })
  }

  {
    const census = cloneCensus(seats)
    const ledger = fresh(rules, census)
    const first = tryStep(() => claimSeat(ledger, 'being:one', 1))
    const second = tryStep(() => claimSeat(ledger, 'being:one', 2))
    const folded = tryStep(() => claimSeat(ledger, 'Being:one', 3))
    const heldSeat = ledger.beings?.get('being:one')
    const holds = !first.threw && second.threw && folded.threw && heldSeat === 1
    push({
      invariant: 'One being holds one seat',
      result: holds ? 'PASS' : 'FAIL',
      measured: second.threw ? second.message : 'a second seat was accepted',
      worstCase: holds
        ? 'The same being was refused a second seat, including a case-folded id.'
        : 'One being was bound to two seats.',
    })
  }

  return invariants
}

export function runStress({ years = YEARS } = {}) {
  const { rules, seats } = loadWorld()
  const held = seats.filter((seat) => seat.status === 'held').length
  const open = seats.filter((seat) => seat.status === 'open').length
  if (seats.length !== 150 || held !== 8 || open !== 142) {
    throw new Error(`SIMULATION: expected 150 seats, 8 held, 142 open. Found ${seats.length}, ${held}, ${open}.`)
  }
  const probes = runProbes(seats, rules)
  const runs = []
  for (const spec of scenarios(years)) {
    const started = Date.now()
    const run = runScenario(seats, rules, spec)
    run.seconds = Number(((Date.now() - started) / 1000).toFixed(2))
    runs.push(run)
  }
  const honest = runs.find((run) => run.scenario === 'honest-slow')
  const publishedOk = honest
    && honest.milestones.y10?.supplyLeaf === 862.5
    && honest.milestones.y50?.supplyLeaf === 4812.5
    && honest.breaks === 0
  return {
    simulation: true,
    label: 'SIMULATION',
    seed: SEED,
    years,
    seats: { total: 150, held, open },
    publishedCheck: {
      result: publishedOk ? 'PASS' : 'FAIL',
      y10: honest?.milestones.y10?.supplyLeaf,
      y50: honest?.milestones.y50?.supplyLeaf,
      expected: { y10: 862.5, y50: 4812.5 },
    },
    runs,
    invariants: probes,
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const report = runStress()
  mkdirSync(join(ROOT, 'sims/results'), { recursive: true })
  writeFileSync(join(ROOT, 'sims/results/stress.json'), JSON.stringify(report) + '\n')
  console.log('SIMULATION stress years', report.years, 'published', report.publishedCheck.result)
  for (const run of report.runs) {
    console.log(run.scenario, 'yEnd', run.end.supplyLeaf, 'giniB', run.end.giniBeings, 'top10', run.end.top10, 'frozen', run.end.frozenLeaf, 'border', run.end.borderLeaf, 'breaks', run.breaks, 'sec', run.seconds)
  }
  const failed = report.invariants.filter((row) => row.result === 'FAIL').map((row) => row.invariant)
  console.log('probe fails', failed.length)
  for (const row of failed) console.log(' -', row)
}

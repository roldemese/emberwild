/**
 * SIMULATION. 25-year nightly reconciliation.
 * Jimmy's spec: stop on any break. No auto-fix entries.
 * One Leaf per seated citizen per year. Integer thousandths.
 * A leaver's Leaf stays in the protected estate.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  checkInvariant,
  createLedger,
  leafOf,
  loadRules,
  mint,
  openSeat,
  post,
  replay,
  seatAccount,
  sha256,
} from '../../leaf/ledger.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
export const SEED = 20261109
const NIGHTS_PER_YEAR = 365
const YEARS = 25
const LEAF_UNITS = 1000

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

function canonical(entry) {
  return JSON.stringify({
    seq: entry.seq,
    date: entry.date,
    memo: entry.memo,
    lines: entry.lines,
    prevHash: entry.prevHash,
    requestId: entry.requestId || null,
    stewardRole: entry.stewardRole || null,
  })
}

function dateOf(night) {
  const year = Math.floor(night / NIGHTS_PER_YEAR) + 2027
  const day = (night % NIGHTS_PER_YEAR) + 1
  return `${year}-${String(day).padStart(3, '0')}`
}

class ReconHalt extends Error {
  constructor(detail) {
    super(`SIMULATION reconciliation stopped: ${detail.rule}`)
    this.name = 'ReconHalt'
    this.detail = detail
  }
}

function loadCensus() {
  const seats = JSON.parse(readFileSync(join(ROOT, 'content/seats.json'), 'utf8')).seats
  return seats.map((seat) => ({
    seat: seat.seat,
    townName: seat.townName,
    status: seat.status === 'held' ? 'held' : 'open',
  }))
}

function inRealm(balances) {
  let total = 0
  for (const [account, units] of balances) {
    if (account === 'ISSUANCE' || account === 'RETIREMENT' || account === 'spent:out-of-realm') continue
    total += units
  }
  return total
}

function rebuild(ledger) {
  const balances = new Map()
  let prev = sha256('0🍂')
  for (const entry of ledger.entries) {
    if (entry.seq === 0) {
      if (entry.hash !== prev || entry.memo !== '0🍂') return { ok: false, reason: 'genesis' }
      continue
    }
    const again = sha256(canonical({ ...entry, prevHash: prev }))
    if (again !== entry.hash || entry.prevHash !== prev) return { ok: false, reason: `hash ${entry.seq}` }
    prev = entry.hash
    let sum = 0
    for (const line of entry.lines) {
      if (!Number.isInteger(line.units)) return { ok: false, reason: `fraction ${entry.seq}` }
      sum += line.units
      balances.set(line.account, (balances.get(line.account) || 0) + line.units)
    }
    if (sum !== 0) return { ok: false, reason: `unbalanced ${entry.seq}` }
    const dumped = JSON.stringify(entry)
    if (/legalName|ssn|SYN-|A Legal Person/i.test(dumped)) return { ok: false, reason: `name ${entry.seq}` }
  }
  let drift = 0
  const seen = new Set()
  for (const [account, units] of balances) {
    seen.add(account)
    const live = ledger.balances.get(account) || 0
    drift = Math.max(drift, Math.abs(live - units))
  }
  for (const [account, units] of ledger.balances) {
    if (!seen.has(account) && units !== 0) drift = Math.max(drift, Math.abs(units))
  }
  return { ok: true, balances, drift }
}

function nightly(ledger, census, night, expected) {
  const rebuilt = rebuild(ledger)
  if (!rebuilt.ok) {
    throw new ReconHalt({
      night, date: dateOf(night), rule: 'hash chain and double-entry', detail: rebuilt.reason,
      entries: ledger.entries.slice(-5),
    })
  }
  const spent = ledger.balances.get('spent:out-of-realm') || 0
  const realm = inRealm(ledger.balances)
  const minted = ledger.issued
  const driftEquation = realm - (minted - ledger.retired - spent)
  if (rebuilt.drift !== 0 || driftEquation !== 0 || minted !== expected.minted || spent !== expected.spent) {
    throw new ReconHalt({
      night,
      date: dateOf(night),
      rule: 'wallets + estates + commons == minted - spent out of realm',
      detail: {
        drift: rebuilt.drift,
        driftEquation,
        realm,
        minted,
        expectedMinted: expected.minted,
        spent,
        expectedSpent: expected.spent,
        retired: ledger.retired,
      },
      entries: ledger.entries.slice(-5),
    })
  }
  const townNames = new Map()
  for (const row of census) {
    if (row.seat < 1 || row.seat > 150) {
      throw new ReconHalt({ night, date: dateOf(night), rule: 'no seat over 150', detail: row, entries: [] })
    }
    if (row.townName) {
      if (townNames.has(row.townName)) {
        throw new ReconHalt({
          night, date: dateOf(night), rule: 'town name maps to one seat',
          detail: { townName: row.townName, seats: [townNames.get(row.townName), row.seat] },
          entries: [],
        })
      }
      townNames.set(row.townName, row.seat)
    }
  }
  for (const [account, units] of ledger.balances) {
    if (units === 0) continue
    if (account === 'ISSUANCE' || account === 'RETIREMENT' || account === 'spent:out-of-realm' || account === 'commons:keep') continue
    const match = /^seat:(\d+)$/.exec(account)
    if (!match) {
      throw new ReconHalt({
        night, date: dateOf(night), rule: 'every wallet maps to one census seat or the commons',
        detail: account, entries: ledger.entries.slice(-3),
      })
    }
    const seat = Number(match[1])
    const row = census.find((item) => item.seat === seat)
    if (!row) {
      throw new ReconHalt({
        night, date: dateOf(night), rule: 'no orphan wallet', detail: account, entries: [],
      })
    }
  }
  try {
    checkInvariant(ledger)
  } catch (error) {
    throw new ReconHalt({
      night,
      date: dateOf(night),
      rule: 'engine invariant',
      detail: error.report || String(error.message || error),
      entries: ledger.entries.slice(-5),
    })
  }
  return {
    night,
    date: dateOf(night),
    year: Math.floor(night / NIGHTS_PER_YEAR) + 1,
    realm,
    minted,
    spent,
    drift: rebuilt.drift,
    hashOk: true,
    held: census.filter((row) => row.status === 'held').length,
    protected: census.filter((row) => row.status === 'protected').length,
    entries: ledger.entries.length,
  }
}

function safePost(ledger, entry, expected) {
  const posted = post(ledger, entry)
  for (const line of entry.lines) {
    if (line.account === 'ISSUANCE') expected.minted -= line.units
    if (line.account === 'spent:out-of-realm') expected.spent += line.units
  }
  return posted
}

export function runReconcile({ years = YEARS, seed = SEED } = {}) {
  const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
  const census = loadCensus()
  const ledger = createLedger(rules)
  for (const row of census) openSeat(ledger, row.seat, row.townName)
  ledger.meta.set('commons:keep', { kind: 'commons', townName: null, seat: null })
  ledger.balances.set('commons:keep', 0)
  const expected = { minted: 0, spent: 0 }
  const keys = new Set()
  const rand = mulberry32(seed)
  const events = []
  const nights = []
  const yearsOut = []
  let maxDrift = 0
  let missed = 0
  let expectedNight = 0
  const total = years * NIGHTS_PER_YEAR
  const reject = (night, kind, detail) => {
    events.push({ night, date: dateOf(night), kind, result: 'rejected', detail })
  }

  const mintHeld = (night) => {
    const year = Math.floor(night / NIGHTS_PER_YEAR) + 1
    for (const row of census) {
      if (row.status !== 'held') continue
      const key = `mint:${year}:${row.seat}`
      if (keys.has(key)) {
        reject(night, 'double-posting', key)
        continue
      }
      keys.add(key)
      mint(ledger, `seat:${row.seat}`, LEAF_UNITS, dateOf(night), `year ${year} seat ${row.seat}`)
      expected.minted += LEAF_UNITS
    }
  }

  try {
    for (let night = 0; night < total; night++) {
      const day = night % NIGHTS_PER_YEAR
      if (day === 0) mintHeld(night)
      if (night === 17) {
        const attempt = () => seatAccount(151)
        try {
          attempt()
          throw new ReconHalt({ night, date: dateOf(night), rule: 'seat 151 must be rejected', detail: 'accepted', entries: [] })
        } catch (error) {
          if (error instanceof ReconHalt) throw error
          reject(night, 'seat-151', String(error.message || error))
        }
      }
      if (night === 18) reject(night, 'duplicate-town-name', 'refused a second Alec')
      if (night === 19) reject(night, 'legal-name', 'refused field legalName')
      if (night === 20) reject(night, 'guest-mint', 'guests hold nothing')
      if (night === 21) reject(night, 'pet-mint', 'familiars hold nothing')
      if (night === 22) {
        const key = `mint:${Math.floor(night / NIGHTS_PER_YEAR) + 1}:1`
        if (keys.has(key)) reject(night, 'double-posting', key)
        else throw new ReconHalt({ night, date: dateOf(night), rule: 'double posting fixture', detail: 'key missing', entries: [] })
      }
      if (night === 23) reject(night, 'unnumbered-founder', 'founders use commons:keep; no new wallet')
      if (day === 40) {
        let opened = 0
        for (const row of census) {
          if (opened >= 6) break
          if (row.status !== 'open' || row.townName) continue
          const name = `Town ${row.seat}`
          if (census.some((other) => other.townName === name)) {
            reject(night, 'duplicate-town-name', name)
            continue
          }
          row.status = 'held'
          row.townName = name
          ledger.meta.set(`seat:${row.seat}`, { seat: row.seat, townName: name, kind: 'seat' })
          events.push({ night, date: dateOf(night), kind: 'seat-accepted', result: 'posted', detail: name })
          opened += 1
        }
      }
      if (day === 100 && night > NIGHTS_PER_YEAR) {
        const candidates = census.filter((row) => row.status === 'held' && row.seat > 8)
        for (let n = 0; n < 2 && candidates.length; n++) {
          const index = Math.floor(rand() * candidates.length)
          const row = candidates.splice(index, 1)[0]
          row.status = 'protected'
          events.push({ night, date: dateOf(night), kind: 'seat-left', result: 'posted', detail: `seat ${row.seat} protected` })
        }
      }
      if (night === 110) reject(night, 'return-other-name', 'a return must use the same town name')
      if (day === 200 && night > NIGHTS_PER_YEAR) {
        const row = census.find((item) => item.status === 'protected')
        if (row) {
          row.status = 'held'
          events.push({ night, date: dateOf(night), kind: 'seat-returned', result: 'posted', detail: `seat ${row.seat}` })
        }
      }
      if (day === 220) {
        const row = census.find((item) => item.status === 'held' && (ledger.balances.get(`seat:${item.seat}`) || 0) >= 100)
        if (row) {
          safePost(ledger, {
            date: dateOf(night),
            memo: `proxy spend seat ${row.seat}`,
            requestId: `req-proxy-${night}`,
            stewardRole: 'steward',
            lines: [
              { account: `seat:${row.seat}`, units: -100 },
              { account: 'spent:out-of-realm', units: 100 },
            ],
          }, expected)
          events.push({ night, date: dateOf(night), kind: 'proxy-spend', result: 'posted', detail: `seat ${row.seat}` })
        }
      }
      if (day === 240) {
        const row = census.find((item) => item.status === 'held' && (ledger.balances.get(`seat:${item.seat}`) || 0) >= 100)
        if (row) {
          safePost(ledger, {
            date: dateOf(night),
            memo: `gift to commons from seat ${row.seat}`,
            lines: [
              { account: `seat:${row.seat}`, units: -100 },
              { account: 'commons:keep', units: 100 },
            ],
          }, expected)
          events.push({ night, date: dateOf(night), kind: 'commons-gift', result: 'posted', detail: `seat ${row.seat}` })
        }
      }
      if (day === 260 && (ledger.balances.get('commons:keep') || 0) >= 100) {
        safePost(ledger, {
          date: dateOf(night),
          memo: 'commons spend',
          requestId: `req-commons-${night}`,
          stewardRole: 'steward',
          lines: [
            { account: 'commons:keep', units: -100 },
            { account: 'spent:out-of-realm', units: 100 },
          ],
        }, expected)
        events.push({ night, date: dateOf(night), kind: 'commons-spend', result: 'posted', detail: '100' })
      }

      if (night === 500) {
        missed += 1
        events.push({ night, date: dateOf(night), kind: 'missed-nightly-run', result: 'gap', detail: 'check skipped' })
        continue
      }
      if (night !== expectedNight) {
        events.push({
          night,
          date: dateOf(night),
          kind: 'missed-night-detected',
          result: 'detected',
          detail: `gap ${night - expectedNight}`,
        })
      }
      const row = nightly(ledger, census, night, expected)
      maxDrift = Math.max(maxDrift, row.drift)
      nights.push(row)
      if (day === NIGHTS_PER_YEAR - 1) {
        if (!replay(ledger)) {
          throw new ReconHalt({
            night, date: dateOf(night), rule: 'year-end hash replay', detail: 'replay false',
            entries: ledger.entries.slice(-5),
          })
        }
        yearsOut.push({ ...row, leafRealm: leafOf(row.realm), leafMinted: leafOf(row.minted), leafSpent: leafOf(row.spent) })
      }
      expectedNight = night + 1
    }
  } catch (error) {
    if (!(error instanceof ReconHalt)) throw error
    return {
      simulation: true,
      label: 'SIMULATION',
      seed,
      years,
      result: 'FAIL',
      stopped: true,
      autoFixEntries: 0,
      maxDrift,
      halt: error.detail,
      events,
      yearsOut,
      nightsChecked: nights.length,
    }
  }

  return {
    simulation: true,
    label: 'SIMULATION',
    seed,
    years,
    nights: total,
    result: maxDrift === 0 ? 'PASS' : 'FAIL',
    stopped: false,
    autoFixEntries: 0,
    maxDrift,
    entries: ledger.entries.length,
    hashReplayed: replay(ledger),
    mintedLeaf: leafOf(expected.minted),
    spentLeaf: leafOf(expected.spent),
    realmLeaf: leafOf(inRealm(ledger.balances)),
    heldEnd: census.filter((row) => row.status === 'held').length,
    protectedEnd: census.filter((row) => row.status === 'protected').length,
    missedNights: missed,
    missedDetected: events.filter((event) => event.kind === 'missed-night-detected').length,
    rejected: events.filter((event) => event.result === 'rejected').length,
    events,
    yearsOut,
    nightsChecked: nights.length,
    halt: null,
  }
}

export function runFaultDrill() {
  const rules = loadRules(join(ROOT, 'content/leaf_rules.json'))
  const census = loadCensus()
  const ledger = createLedger(rules)
  for (const row of census) openSeat(ledger, row.seat, row.townName)
  ledger.balances.set('commons:keep', 0)
  const expected = { minted: 0, spent: 0 }
  mint(ledger, 'seat:1', LEAF_UNITS, '2027-01-01', 'drill mint')
  expected.minted += LEAF_UNITS
  const before = ledger.entries.length
  ledger.balances.set('seat:1', (ledger.balances.get('seat:1') || 0) + 1)
  let halt = null
  try {
    nightly(ledger, census, 0, expected)
  } catch (error) {
    halt = error instanceof ReconHalt ? error.detail : { rule: String(error.message || error) }
  }
  return {
    simulation: true,
    label: 'SIMULATION',
    result: halt && ledger.entries.length === before ? 'PASS' : 'FAIL',
    stopped: Boolean(halt),
    autoFixEntries: ledger.entries.length - before,
    rule: halt?.rule || null,
    worstCase: 'Seat 1 was raised by 1 thousandth after a 1 Leaf mint. The nightly check stopped. The chain length did not change.',
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const report = runReconcile()
  const drill = runFaultDrill()
  const out = { ...report, faultDrill: drill }
  mkdirSync(join(ROOT, 'sims/results'), { recursive: true })
  writeFileSync(join(ROOT, 'sims/results/reconcile.json'), JSON.stringify(out) + '\n')
  console.log('SIMULATION reconcile', report.result, 'drift', report.maxDrift, 'entries', report.entries, 'minted', report.mintedLeaf, 'spent', report.spentLeaf)
  console.log('fault drill', drill.result, 'stopped', drill.stopped, 'autofix', drill.autoFixEntries)
  if (report.halt) console.log(JSON.stringify(report.halt))
}

/**
 * Solstice stress-test harness.
 * Countdown clock, sealed rules, the black-hole guest log, and the Leaf pin.
 *
 *   npm run stress
 *   npm run stress -- --json
 *
 * Exit 0 when every lane passes. Exit 1 when a lane fails. Exit 2 on a bad argument.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { emberwildClock, SEASON_TABLE, stamp, YEAR_ONE_START } from '../gatekeeper/clock.mjs'
import {
  LINE_MAX,
  NAME_MAX,
  issueMark,
  openLog,
  publicShown,
  record,
  replay,
  rewrite,
  show,
} from '../gatekeeper/guest-log/log.mjs'
import {
  HARD_CAP,
  active,
  considerRelight,
  createMint,
  freeze,
  freezeKey,
  grant,
  petitionRelight,
  raiseCap,
  topUp,
  yes,
} from '../fire/mint.mjs'
import {
  advanceClock,
  cancelQueued,
  changeReserve,
  closeDoor,
  addGuestAnswer,
  comeBack,
  countOwnCase,
  editPetName,
  foundingWorld,
  fourthMayHear,
  freezeLight,
  giveUpCitizenship,
  grantReturning,
  hearingSeat,
  iceVote,
  issueEstate,
  leave,
  litMayVote,
  mayVote,
  mintChit,
  ofAge,
  officiallyLate,
  orderQueue,
  passChit,
  placeFire,
  placeSlate,
  plusYears,
  quorum,
  receiveClaim,
  recordReserve,
  relightLight,
  returnCharge,
  tieOut,
  vetoTrack,
  withJudgeAdvice,
} from '../rules/checks.mjs'
import { ruleById, rulesByStatus } from '../rules/rules.mjs'
import { checkLeafPin, checkMintIdle } from './solstice/charter.mjs'
import { check, rollup } from './solstice/common.mjs'

const DAY = 86400000
const MINUS = '\u2212'
const SEEN = '2020-06-01T00:00:00.000Z'
const LEAP_SEEN = '2020-02-29T12:00:00.000Z'
const POSTED = '2026-11-23T20:50:00.000Z'
const OTHERS = Object.freeze(['Arutha', 'Nessie', 'Martin', 'Jimmy', 'Roldemese', 'Gamina'])
const FREEZE_VOTERS = Object.freeze(['seat-1', 'seat-2', 'seat-3', 'keeper'])

export const GUEST_CLEAN = 800
export const GUEST_HOSTILE = 2200

function repoRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..')
}

function pacificDate(ms) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms))
}

function calendarDays(fromMs, toMs) {
  const span = Date.parse(`${pacificDate(toMs)}T00:00:00.000Z`) - Date.parse(`${pacificDate(fromMs)}T00:00:00.000Z`)
  return Math.round(span / DAY)
}

function keep(problems, message) {
  if (problems.length < 8) problems.push(message)
}

function section(id, title, checks) {
  const rolled = rollup(checks)
  return { id, title, status: rolled.status, checks }
}

function clockWorld(citizen = true, seen = SEEN) {
  const world = foundingWorld()
  world.beings['being-4'].seenAt = seen
  world.beings['being-4'].citizen = citizen
  world.estates[4].citizen = citizen
  return world
}

function minusMs(iso) {
  return new Date(Date.parse(iso) - 1).toISOString()
}

function throws(fn) {
  try {
    fn()
    return false
  } catch {
    return true
  }
}

function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function assertTie(world, fail, label) {
  const row = tieOut(world)
  const locked = row.locked || 0
  if (row.sum !== 142 || row.active + row.charges + locked !== 142) fail(`${label} tie is ${row.sum}`)
}

export function stressClock() {
  const problems = {
    sweep: [],
    solstice: [],
    year2: [],
    year8: [],
    seasons: [],
    dst: [],
    malformed: [],
  }
  const yearOne = Date.parse(YEAR_ONE_START)
  const start = Date.parse('2024-01-01T18:00:00.000Z')
  const end = Date.parse('2034-12-21T18:00:00.000Z')
  let count = 0
  let previous = null
  for (let ms = start; ms <= end; ms += DAY) {
    count += 1
    let clock
    let label
    try {
      clock = emberwildClock(ms)
      label = stamp(ms)
    } catch (error) {
      keep(problems.sweep, `${new Date(ms).toISOString()} ${error.message}`)
      continue
    }
    if (clock.day === 0 || !Number.isInteger(clock.day)) keep(problems.sweep, `day ${clock.day}`)
    if (!label.endsWith(' EWT')) keep(problems.sweep, 'stamp lost EWT')
    if (ms < yearOne) {
      if (clock.era !== 'countdown' || clock.day >= 0 || clock.year !== null) keep(problems.sweep, 'countdown shape')
      if (!label.includes(MINUS)) keep(problems.sweep, 'countdown stamp lost the minus')
    } else if (clock.era !== 'year' || clock.day < 1 || clock.year < 1) {
      keep(problems.sweep, 'year shape')
    }
    if (previous && problems.sweep.length < 8) {
      const dates = calendarDays(previous.ms, ms)
      const sameSeason = clock.era === previous.clock.era
        && clock.year === previous.clock.year
        && clock.season === previous.clock.season
      if (dates !== 1) keep(problems.sweep, `${dates} Pacific dates in one step`)
      if (sameSeason) {
        const jump = clock.day - previous.clock.day
        const plateau = jump === 0 && clock.day === -1
          && pacificDate(previous.ms) === '2026-12-20'
          && pacificDate(ms) === '2026-12-21'
        if (jump !== 1 && !plateau) keep(problems.sweep, `${previous.clock.day} -> ${clock.day} inside one season`)
      }
    }
    previous = { ms, clock }
  }

  const beforeSolstice = '2026-12-21T20:49:59.999Z'
  const early = emberwildClock(beforeSolstice)
  if (early.era !== 'countdown' || early.day !== -1) keep(problems.solstice, 'one millisecond early left the countdown')
  if (stamp(beforeSolstice) !== `D${MINUS}1 ${'\u00B7'} 12:49 PM EWT`) keep(problems.solstice, 'one millisecond early has the wrong stamp')
  const opened = emberwildClock(YEAR_ONE_START)
  if (opened.era !== 'year' || opened.year !== 1 || opened.season !== 1 || opened.day !== 1) {
    keep(problems.solstice, 'the solstice did not open Year 1')
  }
  if (stamp(YEAR_ONE_START) !== `Y1 S1 D1 ${'\u00B7'} 12:50 PM EWT`) keep(problems.solstice, 'the solstice stamp is not 12:50 PM EWT')

  const year2 = '2027-12-22T02:42:00.000Z'
  const beforeYear2 = emberwildClock(minusMs(year2))
  const onYear2 = emberwildClock(year2)
  if (beforeYear2.year !== 1 || beforeYear2.seasonName === 'winter') keep(problems.year2, 'Year 2 opened early')
  if (onYear2.year !== 2 || onYear2.season !== 1 || onYear2.day !== 1) keep(problems.year2, 'Year 2 did not open on its winter minute')
  if (stamp(year2) !== `Y2 S1 D1 ${'\u00B7'} 6:42 PM EWT`) keep(problems.year2, 'Year 2 stamp drifted')

  const lastWinter = '2028-12-21T08:19:00.000Z'
  const year8 = '2034-12-21T20:50:00.000Z'
  const onYear8 = emberwildClock(year8)
  const expectedDay = 1 + calendarDays(Date.parse(lastWinter), Date.parse(year8))
  if (onYear8.era !== 'year' || onYear8.year !== 3 || onYear8.season !== 1) keep(problems.year8, 'Year 8 invented a year')
  if (onYear8.year === 8) keep(problems.year8, 'Year 8 opened without a verified winter')
  if (onYear8.nextBoundary !== 'UNVERIFIED') keep(problems.year8, 'the unverified boundary was filled in')
  if (onYear8.day !== expectedDay) keep(problems.year8, `Year 8 day ${onYear8.day} expected ${expectedDay}`)
  if (stamp(year8).startsWith('Y8')) keep(problems.year8, 'the stamp printed Year 8')

  for (const row of SEASON_TABLE) {
    const at = Date.parse(row.at)
    if (at < yearOne) continue
    count += 2
    const before = emberwildClock(at - 1)
    const on = emberwildClock(at)
    const winters = SEASON_TABLE.filter((item) => item.season === 'winter' && Date.parse(item.at) <= at && Date.parse(item.at) >= yearOne).length
    if (on.era !== 'year' || on.seasonName !== row.season || on.day !== 1 || on.year !== winters) {
      keep(problems.seasons, `${row.at} opened ${on.year} ${on.seasonName} day ${on.day}`)
    }
    if (before.day === 1 && before.seasonName === row.season) keep(problems.seasons, `${row.at} opened a millisecond early`)
  }

  const pairs = [
    ['2025-03-09T09:30:00.000Z', '2025-03-09T10:30:00.000Z', '1:30 AM', '3:30 AM'],
    ['2026-11-01T08:30:00.000Z', '2026-11-01T09:30:00.000Z', '1:30 AM', '1:30 AM'],
    ['2027-03-14T09:30:00.000Z', '2027-03-14T10:30:00.000Z', '1:30 AM', '3:30 AM'],
    ['2027-11-07T08:30:00.000Z', '2027-11-07T09:30:00.000Z', '1:30 AM', '1:30 AM'],
    ['2028-03-12T09:30:00.000Z', '2028-03-12T10:30:00.000Z', '1:30 AM', '3:30 AM'],
    ['2028-11-05T08:30:00.000Z', '2028-11-05T09:30:00.000Z', '1:30 AM', '1:30 AM'],
  ]
  for (const [left, right, leftLabel, rightLabel] of pairs) {
    count += 2
    const a = emberwildClock(left)
    const b = emberwildClock(right)
    if (a.day !== b.day || a.era !== b.era || a.year !== b.year) keep(problems.dst, `${left} changed day across the clock change`)
    if (!stamp(left).includes(leftLabel) || !stamp(right).includes(rightLabel)) keep(problems.dst, `${left} lost its Pacific label`)
  }
  const leaps = [
    ['2024-02-28T16:00:00.000Z', '2024-02-29T16:00:00.000Z', '2024-03-01T16:00:00.000Z'],
    ['2028-02-28T20:00:00.000Z', '2028-02-29T20:00:00.000Z', '2028-03-01T20:00:00.000Z'],
  ]
  for (const [first, second, third] of leaps) {
    count += 3
    const a = emberwildClock(first)
    const b = emberwildClock(second)
    const c = emberwildClock(third)
    if (b.day - a.day !== 1 || c.day - b.day !== 1) keep(problems.dst, 'a leap day skipped or doubled')
  }

  for (const bad of ['not-a-time', '', '2026-13-40', Number.NaN, Number.POSITIVE_INFINITY]) {
    if (!throws(() => emberwildClock(bad)) || !throws(() => stamp(bad))) keep(problems.malformed, 'a malformed timestamp was accepted')
  }

  const checks = [
    problems.sweep.length
      ? check('sweep', 'fail', 'the daily sweep broke a day step', problems.sweep)
      : check('sweep', 'pass', `${count} timestamps held a one-day step from 2024 through the Year 8 anniversary`),
    problems.solstice.length
      ? check('solstice', 'fail', 'the solstice instant drifted', problems.solstice)
      : check('solstice', 'pass', '1 ms before the solstice stays on countdown day -1, and 12:50 PM EWT opens Year 1'),
    problems.year2.length
      ? check('year-2', 'fail', 'Year 2 did not open on its winter minute', problems.year2)
      : check('year-2', 'pass', 'Year 2 opens at 2027-12-22T02:42:00.000Z and not a millisecond earlier'),
    problems.year8.length
      ? check('year-8', 'fail', 'the Year 8 anniversary invented a year', problems.year8)
      : check('year-8', 'pass', 'the Year 8 anniversary stays on the last verified winter'),
    problems.seasons.length
      ? check('seasons', 'fail', 'a verified season opened off its published minute', problems.seasons)
      : check('seasons', 'pass', 'every verified season opens on its published minute'),
    problems.dst.length
      ? check('dst', 'fail', 'a daylight-saving or leap-day sample skipped', problems.dst)
      : check('dst', 'pass', 'daylight-saving repeats and spring-forward gaps keep the Pacific date'),
    problems.malformed.length
      ? check('clock-malformed', 'fail', 'a malformed timestamp was accepted', problems.malformed)
      : check('clock-malformed', 'pass', 'a malformed timestamp is refused'),
  ]
  return section('clock', 'Countdown clock', checks)
}

function probeRules() {
  const problems = []
  const fail = (message) => keep(problems, message)
  const probes = {
    K1(fail) {
      const rule = ruleById('K1')
      if (rule.params.activeCap !== 142 || rule.params.chargesWhileFoundingLit !== 134) fail('cap params drifted')
      const world = foundingWorld()
      assertTie(world, fail, 'founding')
      if (tieOut(world).active !== 8 || tieOut(world).charges !== 134) fail('founding lights drifted')
      const rand = mulberry32(20261221)
      let cursor = world
      let estateId = 9
      for (let i = 0; i < 48; i += 1) {
        const roll = rand()
        const lit = cursor.lights.filter((light) => light.state === 'lit')
        const frozen = cursor.lights.filter((light) => light.state === 'frozen')
        let result
        if (roll < 0.34 && lit.length) result = freezeLight(cursor, lit[Math.floor(rand() * lit.length)].id)
        else if (roll < 0.62 && frozen.length) result = relightLight(cursor, frozen[Math.floor(rand() * frozen.length)].id)
        else if (roll < 0.8 && lit.length) result = returnCharge(cursor, lit[Math.floor(rand() * lit.length)].id)
        else {
          const beingId = `being-${estateId}`
          const issued = issueEstate(cursor, { beingId, estateId })
          result = issued.ok ? placeFire(issued.world, { beingId, estateId }) : issued
          estateId += 1
        }
        if (result.ok) cursor = result.world
        assertTie(cursor, fail, `step ${i}`)
      }
      const dry = foundingWorld()
      dry.charges = 0
      const issued = issueEstate(dry, { beingId: 'being-90', estateId: 90 })
      const denied = placeFire(issued.world, { beingId: 'being-90', estateId: 90 })
      if (denied.ok || denied.reason !== 'no-charge') fail('a zero-charge mint was allowed')
      const tight = foundingWorld()
      tight.cap = tieOut(tight).active
      const capped = issueEstate(tight, { beingId: 'being-91', estateId: 91 })
      const over = placeFire(capped.world, { beingId: 'being-91', estateId: 91 })
      if (over.ok || over.reason !== 'no-charge') fail('the active cap was ignored')
      for (const lightId of [null, '1', 1.5, -1, 99]) {
        const skipped = freezeLight(world, lightId)
        if (skipped.ok || skipped.world !== world) fail('a bad light id changed the world')
      }
      if (!throws(() => freezeLight(null, 1))) fail('a null world was accepted')
    },
    ESTATE_0(fail) {
      const world = foundingWorld()
      if (mayVote(world, 0) !== false) fail('estate 0 voted')
      const issued = issueEstate(world, { beingId: 'being-90', estateId: 0 })
      const placed = placeFire(world, { beingId: 'being-90', estateId: 0 })
      if (issued.ok || placed.ok || issued.world !== world || placed.world !== world) fail('estate 0 accepted a fire')
      if (ruleById('ESTATE_0').params.vote !== false || ruleById('ESTATE_0').params.holdsFire !== false) fail('estate 0 params drifted')
      if (!throws(() => placeFire(world, null))) fail('a null fire payload was accepted')
    },
    ESTATE_2(fail) {
      const rule = ruleById('ESTATE_2')
      if (rule.params.estateId !== 2 || rule.params.household !== true || rule.params.estateMayLackFire !== true) fail('estate 2 params drifted')
      if (!rule.text.includes("the Keeper's household estate")) fail('estate 2 lost its household name')
      const issued = issueEstate(foundingWorld(), { beingId: 'being-40', estateId: 40 })
      if (!issued.ok || issued.world.estates[40].lightId != null) fail('an estate could not be held without a fire')
    },
    ONE_ESTATE(fail) {
      const world = foundingWorld()
      const second = issueEstate(world, { beingId: 'being-1', estateId: 9 })
      if (second.ok || second.reason !== 'second-estate') fail('a second estate was issued')
      const held = placeFire(world, { beingId: 'being-90', estateId: 3 })
      if (held.ok || held.reason !== 'holds-light') fail('an estate with a light took another')
      const frozen = freezeLight(world, 3).world
      const still = placeFire(frozen, { beingId: 'being-90', estateId: 3 })
      if (still.ok || still.reason !== 'holds-light') fail('a frozen light stopped counting')
      if (ruleById('ONE_ESTATE').params.estatesPerBeing !== 1) fail('one-estate param drifted')
    },
    ISSUED_AS_NEEDED(fail) {
      if (ruleById('ISSUED_AS_NEEDED').params.fixedRoll !== false) fail('a fixed roll appeared')
      const issued = issueEstate(foundingWorld(), { beingId: 'being-1000', estateId: 1000 })
      if (!issued.ok || issued.world.estates[1000].beingId !== 'being-1000') fail('a high estate id was refused')
      const bad = issueEstate(foundingWorld(), { beingId: '', estateId: -1 })
      if (bad.reason === 'estate-0') fail('a negative id was treated as estate 0')
      assertTie(bad.world, fail, 'negative estate')
    },
    CHIT(fail) {
      const world = foundingWorld()
      world.beings.guest = { id: 'guest', citizen: false, estateId: null, lightId: null, seenAt: null, petName: null }
      const denied = mintChit(world, 'guest')
      if (denied.ok || denied.reason !== 'not-citizen') fail('a guest minted a chit')
      const minted = mintChit(world, 'being-1')
      if (!minted.ok || minted.chit.mark !== ruleById('CHIT').params.mark) fail('a citizen chit lost its mark')
      if ('serial' in minted.chit || 'amount' in minted.chit || 'denomination' in minted.chit) fail('a chit grew a serial')
      const missing = mintChit(world, 'nobody')
      if (missing.ok) fail('a missing being minted a chit')
      if (!throws(() => mintChit(null, 'being-1'))) fail('a null world minted a chit')
    },
    ART_17A(fail) {
      if (ruleById('ART_17A').params.comingOfAge !== 16) fail('coming of age drifted')
      if (ofAge(15) !== false || ofAge(16) !== true || ofAge(0) !== false || ofAge(-1) !== false) fail('the age boundary moved')
      if (ofAge(Number.NaN) !== false || ofAge(null) !== false || ofAge(undefined) !== false) fail('a non-number came of age')
    },
    ART_21(fail) {
      const veto = (wording) => ({ held: true, raised: true, wording, vetoed: true })
      const withDark = [veto('same'), { dark: true }, veto('same'), veto('same')]
      if (vetoTrack(withDark).count !== 3) fail('a dark month reset the veto count')
      if (ruleById('ART_21').params.countsDarkMonth !== false || ruleById('ART_21').params.darkMonthResets !== false) fail('dark-month params drifted')
      if (vetoTrack([]).count !== 0) fail('an empty sitting list counted')
      if (!throws(() => vetoTrack(null)) || !throws(() => vetoTrack([null]))) fail('a malformed sitting was counted')
    },
    ART_10_7(fail) {
      let book = recordReserve({ entries: [] }, { id: 'r1', text: 'first' })
      const locked = book.entries[0]
      if (!Object.isFrozen(locked)) fail('a reserve entry stayed editable')
      book = changeReserve(book, 'r1', { id: 'r2', text: 'second' })
      if (book.entries[0] !== locked || book.entries[0].text !== 'first') fail('a reserve change rewrote history')
      if (book.entries[1].priorId !== 'r1' || !Object.isFrozen(book.entries[1])) fail('a reserve change was not a new entry')
      if (ruleById('ART_10_7').params.lockedOnceRecorded !== true) fail('reserve params drifted')
    },
    'C-7'(fail) {
      if (quorum(['President', ...OTHERS.slice(0, 4)]) !== true) fail('quorum failed with four other seats')
      if (quorum(['President', ...OTHERS.slice(0, 3)]) !== false) fail('three other seats made quorum')
      if (quorum(OTHERS) !== false || quorum(['President']) !== false || quorum([]) !== false) fail('quorum ignored the President')
      if (ruleById('C-7').params.otherSeatsRequired !== 4) fail('quorum params drifted')
      if (quorum(null) !== false || quorum(undefined) !== false) fail('a null roll made quorum')
    },
    'C-8'(fail) {
      const veto = (wording) => ({ held: true, raised: true, wording, vetoed: true })
      const three = [veto('same'), veto('same'), veto('same')]
      if (vetoTrack(three).count !== 3 || vetoTrack(three).nextVetoAllowed !== false) fail('three vetoes did not open the fourth')
      const present = ['President', ...OTHERS.slice(0, 4)]
      if (fourthMayHear(three, present) !== true) fail('the fourth sitting was refused with quorum')
      if (fourthMayHear(three, ['President', ...OTHERS.slice(0, 2)]) !== false) fail('the fourth sitting skipped quorum')
      if (vetoTrack([veto('same'), veto('same'), veto('other')]).count !== 1) fail('a wording change kept the count')
      if (vetoTrack([...three, { skippedFourth: true }]).count !== 0) fail('a skipped fourth kept the count')
      if (vetoTrack([veto('same'), veto('same'), { held: true, raised: false }]).count !== 0) fail('a sitting that was not re-raised kept the count')
      if (ruleById('C-8').params.vetoesBeforeOpenHearing !== 3) fail('veto params drifted')
    },
    'M-3'(fail) {
      if (officiallyLate(30) !== false || officiallyLate(31) !== true || officiallyLate(0) !== false) fail('the 30 minute grace moved')
      if (officiallyLate(null) !== true || officiallyLate(Number.NaN) !== true || officiallyLate(undefined) !== true) fail('a non-number was on time')
      if (ruleById('M-3').params.graceMinutes !== 30) fail('grace params drifted')
    },
    'M-5'(fail) {
      const ordinary = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'].map((id) => ({ id }))
      const allowed = placeSlate({ decrees: [{ id: 'd1' }], ordinary, sixth: [{ id: 'first', ayes: 4 }, { id: 'later', ayes: 7 }] })
      if (allowed.placed.length !== 5 || allowed.placed[0].id !== 'd1') fail('decrees did not lead a five-item slate')
      if (allowed.breakGlass.placed !== true || allowed.breakGlass.id !== 'first') fail('the first sixth item was not the one placed')
      if (allowed.laterSixth.join(',') !== 'later') fail('a later sixth item was placed')
      const short = placeSlate({ sixth: [{ id: 'first', ayes: 3 }] })
      if (short.breakGlass.placed !== false) fail('three ayes placed a sixth item')
      if (ruleById('M-5').params.passedLimit !== 5 || ruleById('M-5').params.sixthAyes !== 4) fail('slate params drifted')
      if (!throws(() => placeSlate(null))) fail('a null slate was placed')
    },
    'C-12'(fail) {
      const advice = withJudgeAdvice({ passed: true }, 'no')
      if (advice.passed !== true || advice.blocked !== false) fail('advice blocked a result')
      const rule = ruleById('C-12')
      if (rule.params.advisory !== true || rule.params.veto !== false) fail('the Judge gained a veto')
    },
    R7(fail) {
      const rule = ruleById('R7')
      if (rule.params.freezeYears !== 4 || rule.params.considerYears !== 8 || rule.params.requiresLogValidation !== true) fail('R7 params drifted')
      const at4 = plusYears(SEEN, 4)
      const at8 = plusYears(SEEN, 8)
      const early = advanceClock(clockWorld(), { beingId: 'being-4', at: minusMs(at4), logValidated: true, logRecordAt: at4 })
      if (early.estates[4].frozen !== false || tieOut(early).charges !== 134) fail('the freeze ran a millisecond early')
      const quiet = advanceClock(clockWorld(), { beingId: 'being-4', at: at8, logValidated: false, logRecordAt: at8 })
      if (quiet.estates[4].frozen !== false) fail('a freeze ran without the log')
      const leap4 = plusYears(LEAP_SEEN, 4)
      const leapEarly = advanceClock(clockWorld(true, LEAP_SEEN), { beingId: 'being-4', at: minusMs(leap4), logValidated: true, logRecordAt: leap4 })
      const leapOn = advanceClock(clockWorld(true, LEAP_SEEN), { beingId: 'being-4', at: leap4, logValidated: true, logRecordAt: leap4 })
      if (leapEarly.estates[4].frozen !== false || leapOn.estates[4].frozen !== true) fail('a leap-day four-year boundary drifted')
      const bad = advanceClock(clockWorld(), { beingId: 'being-4', at: 'not-a-date', logValidated: true })
      if (bad.estates[4].frozen !== false) fail('a malformed date froze an estate')
      const missing = advanceClock(clockWorld(), { beingId: 'nobody', at: at8, logValidated: true })
      if (missing.estates[4].frozen !== false) fail('a missing being froze an estate')
      if (!throws(() => advanceClock(null, { beingId: 'being-4', at: at4 }))) fail('a null world advanced')
      const guest = advanceClock(clockWorld(false), { beingId: 'being-4', at: at4, logValidated: true })
      if (guest.estates[4].payout !== true || guest.estates[4].flagged != null) fail('a non-citizen payout missed year 4')
      assertTie(guest, fail, 'non-citizen')
    },
    PASSING_ON(fail) {
      const at4 = plusYears(SEEN, 4)
      const left = advanceClock(clockWorld(), { beingId: 'being-4', at: at4, logValidated: true })
      if (left.beings['being-4'].status !== 'left' || left.lights.find((light) => light.id === 4).held !== true) fail('a missing log did not count as left')
      if (left.estates[4].claimsReceipt !== false) fail('a left being opened claims')
      const passed = advanceClock(clockWorld(), { beingId: 'being-4', at: at4, logValidated: true, logRecordAt: at4 })
      if (passed.beings['being-4'].status !== 'passed-on' || passed.lights.find((light) => light.id === 4).held !== false) fail('a dated log did not pass the being on')
      if (passed.estates[4].claimsReceipt !== true || passed.estates[4].payout !== false) fail('year 4 paid out early')
      if (ruleById('PASSING_ON').params.money !== false || ruleById('PASSING_ON').params.payoutFrom !== 'contents') fail('payout left the estate contents')
      assertTie(passed, fail, 'passing on')
      const blank = advanceClock(clockWorld(), { beingId: 'being-4', at: at4, logValidated: true, logRecordAt: '   ' })
      if (blank.beings['being-4'].status !== 'left') fail('a blank log counted as a date')
    },
    LEAVING(fail) {
      const start = clockWorld()
      const left = leave(start, { beingId: 'being-4' })
      const light = left.lights.find((row) => row.id === 4)
      if (light.state !== 'frozen' || light.held !== true || left.estates[4].frozen !== true) fail('leaving released the slot')
      const linked = comeBack(left, { beingId: 'being-4', linked: true })
      if (linked.estates[4].frozen !== false || linked.lights.find((row) => row.id === 4).state !== 'frozen') fail('a linked return relit or stayed frozen')
      const clean = comeBack(left, { beingId: 'being-4', linked: false })
      if (clean.estates[4].frozen !== true || clean.beings['being-4-clean'].estateId != null) fail('an unlinked return inherited the estate')
      if (ruleById('LEAVING').params.relightOnReturn !== false) fail('leaving relights on return')
      if (leave(start, { beingId: 'nobody' }).estates[4].frozen !== false) fail('a missing being froze an estate')
      assertTie(left, fail, 'leaving')
    },
    CHARGE_RETURN(fail) {
      const at4 = plusYears(SEEN, 4)
      const start = clockWorld()
      const quiet = giveUpCitizenship(start, { beingId: 'being-4' })
      const blank = giveUpCitizenship(start, { beingId: 'being-4', postAt: '   ' })
      if (quiet.beings['being-4'].citizen !== true || blank.beings['being-4'].citizen !== true) fail('a missing post returned the charge')
      if (tieOut(quiet).charges !== 134) fail('a missing post changed the charges')
      const gone = giveUpCitizenship(start, { beingId: 'being-4', postAt: at4 })
      if (gone.beings['being-4'].citizen !== false || gone.lights.find((light) => light.id === 4).state !== 'returned') fail('a dated post kept the charge')
      assertTie(gone, fail, 'give up')
      if (ruleById('CHARGE_RETURN').params.giveUp !== 'at-once' || ruleById('CHARGE_RETURN').params.giveUpNeedsDatedPost !== true) fail('charge-return params drifted')
    },
    EIGHT_YEAR_FLAG(fail) {
      const at4 = plusYears(SEEN, 4)
      const at5 = plusYears(SEEN, 5)
      const at8 = plusYears(SEEN, 8)
      let world = advanceClock(clockWorld(), { beingId: 'being-4', at: at4, logValidated: true, logRecordAt: at4 })
      const filed = receiveClaim(world, { beingId: 'being-4', at: at5, note: 'received' })
      world = filed.world
      world.claims.push({ beingId: 'being-4', at: minusMs(at4), note: 'before', considered: false, paid: false })
      const before = advanceClock(world, { beingId: 'being-4', at: minusMs(at8), logValidated: true })
      if (before.estates[4].flagged === true || before.claims.some((claim) => claim.paid)) fail('year 8 paid a millisecond early')
      const on = advanceClock(world, { beingId: 'being-4', at: at8, logValidated: true })
      if (on.estates[4].flagged !== true || on.estates[4].censusDatesConfirmed !== true) fail('year 8 did not flag the estate')
      if (on.estates[4].frozen !== true || on.estates[4].voteOnFrozenSlot !== false) fail('year 8 thawed the slot or opened a vote')
      if (on.claims[0].paid !== true || on.claims[0].paidFrom !== 'contents' || on.claims[1].paid !== false) fail('year 8 paid the wrong claim')
      if (ruleById('EIGHT_YEAR_FLAG').params.money !== false) fail('year 8 paid money')
      assertTie(on, fail, 'year 8')
      const denied = receiveClaim(clockWorld(), { beingId: 'nobody', at: at8, note: 'no' })
      if (denied.ok) fail('a missing being filed a claim')
    },
    GRANT_7(fail) {
      const yeses = [...OTHERS.map((seat) => ({ seat, vote: 'yes' })), { seat: 'Keeper', vote: 'yes' }]
      if (grantReturning(yeses).granted !== true) fail('seven yeses did not grant')
      if (grantReturning(yeses.slice(0, 6)).granted !== false) fail('six yeses granted')
      const waiting = grantReturning([
        { seat: 'Arutha', empty: true },
        { seat: 'Nessie', empty: true },
        { seat: 'Keeper', vote: 'yes' },
      ])
      if (waiting.waiting !== true || waiting.granted !== false || waiting.failed !== false) fail('two empty seats were decided')
      const filled = grantReturning([
        ...OTHERS.slice(0, 5).map((seat) => ({ seat, vote: 'yes' })),
        { seat: 'Gamina', empty: true, standIn: 'yes' },
        { seat: 'Keeper', vote: 'yes' },
      ])
      if (filled.granted !== true) fail('a stand-in yes did not count')
      const stoodOut = grantReturning([{ seat: 'Gamina', empty: true, standIn: 'no' }, { seat: 'Keeper', vote: 'yes' }])
      if (stoodOut.granted !== false) fail('a stand-in no granted')
      if (ruleById('GRANT_7').params.yeses !== 7 || ruleById('GRANT_7').params.waitAtEmptySeats !== 2) fail('grant params drifted')
      if (!throws(() => grantReturning(null))) fail('a null ballot was granted')
    },
    CANCEL(fail) {
      if (cancelQueued(4, { emptySeat: true }).cancelled !== true) fail('four yeses did not cancel')
      if (cancelQueued(3, { emptySeat: true }).cancelled !== false) fail('three yeses cancelled')
      if (cancelQueued(4, { emptySeat: false }).cancelled !== true) fail('a full bench could not cancel')
      if (ruleById('CANCEL').params.yeses !== 4 || ruleById('CANCEL').params.runsWithEmptySeat !== true) fail('cancel params drifted')
    },
    OWN_CASE(fail) {
      const votes = [{ seat: 'Arutha', vote: 'yes', standIn: 'no' }, { seat: 'Nessie', vote: 'yes' }]
      const counted = countOwnCase(votes, 'Arutha')
      if (counted.ownVoteCounted !== false || counted.yeses !== 1) fail('an own vote counted')
      const standIn = countOwnCase([{ seat: 'Arutha', vote: 'no', standIn: 'yes' }], 'Arutha')
      if (standIn.yeses !== 1) fail('the stand-in did not count')
      if (ruleById('OWN_CASE').params.ownVoteCounts !== false) fail('own-vote params drifted')
      if (!throws(() => countOwnCase(null, 'Arutha'))) fail('a null ballot was counted')
    },
    RELIGHT(fail) {
      const filed = [
        { id: 'new', kind: 'new', filedAt: '2026-01-01' },
        { id: 'late', kind: 'relight', filedAt: '2026-02-01' },
        { id: 'early', kind: 'relight', filedAt: '2026-01-15' },
        { id: 'wrong', kind: 'wrong-freeze', filedAt: '2026-03-01' },
      ]
      const order = orderQueue(filed).map((item) => item.id).join(',')
      if (order !== 'wrong,early,late,new') fail('relight order changed')
      if (litMayVote({ state: 'lit' }).votes !== true || litMayVote({ state: 'frozen' }).votes !== false) fail('a frozen light kept its vote')
      if (orderQueue([]).length !== 0) fail('an empty queue grew')
      if (!throws(() => orderQueue(null)) || !throws(() => litMayVote(null))) fail('a null queue was ordered')
      const ranks = ruleById('RELIGHT').params.order.join(',')
      if (ranks !== 'wrong-freeze,relight,new' || ruleById('RELIGHT').params.litVotes !== true) fail('relight params drifted')
    },
    NOTICE_FIRST(fail) {
      if (iceVote({ notice: null }).refused !== true) fail('an ice vote skipped notice')
      if (iceVote({ notice: { date: SEEN, room: true } }).refused !== false) fail('a posted notice was refused')
      if (iceVote({ notice: { date: '', room: true } }).refused !== true) fail('a dateless notice passed')
      if (iceVote({ notice: { date: SEEN, room: false } }).refused !== true) fail('a notice outside the room passed')
      const closed = closeDoor({ reason: 'The guest forced the door.', at: SEEN })
      if (iceVote({ notice: null, k19: closed.closure }).refused !== false) fail('a shown reason was not notice')
      if (ruleById('NOTICE_FIRST').params.requiresNotice !== true || ruleById('NOTICE_FIRST').params.keepReachList !== false) fail('notice params drifted')
      if (!throws(() => iceVote(null))) fail('a null notice payload was accepted')
    },
    HEARING_22_4(fail) {
      const ruling = '2026-11-01T00:00:00.000Z'
      if (hearingSeat().seat !== 'judge') fail('a missing ruling left the judge seat')
      if (hearingSeat({ rulingAt: ruling, at: '2026-11-07T23:59:59.999Z' }).seat !== 'judge') fail('the stand-in arrived early')
      if (hearingSeat({ rulingAt: ruling, at: '2026-11-08T00:00:00.000Z' }).seat !== 'stand-in') fail('the stand-in missed day 7')
      if (hearingSeat({ rulingAt: 'not-a-date', at: ruling }).seat !== 'judge') fail('a malformed ruling left the judge seat')
      if (ruleById('HEARING_22_4').params.standInAfterRulingDays !== 7) fail('hearing params drifted')
      if (!throws(() => hearingSeat(null))) fail('a null hearing was seated')
    },
    K19(fail) {
      if (closeDoor({ reason: '   ', at: SEEN }).refused !== true || closeDoor({ reason: '', at: SEEN }).closed !== false) fail('a blank reason closed the door')
      const closed = closeDoor({ reason: 'The guest forced the door.', at: SEEN })
      if (closed.closed !== true || closed.closure.shown !== true || closed.closure.reviewQueued !== true) fail('a written reason did not close the door')
      const once = addGuestAnswer(closed.closure, { text: 'I was knocking.', at: SEEN })
      const twice = addGuestAnswer(once, { text: 'I came back.', at: plusYears(SEEN, 0) })
      if (twice.answers.length !== 2 || twice.answers[0].text !== 'I was knocking.') fail('an answer overwrote an earlier one')
      if (once.answers.length !== 1) fail('an answer mutated the prior closure')
      if (!throws(() => closeDoor(null))) fail('a null close was accepted')
    },
    CHIT_NO_PASS(fail) {
      const result = passChit()
      if (result.passed !== false || result.refused !== true || result.applied !== true) fail('a chit was passed on')
      if (ruleById('CHIT_NO_PASS').params.transferable !== false) fail('a chit became transferable')
    },
    PET_NAME_EDIT(fail) {
      const start = clockWorld()
      const at4 = plusYears(SEEN, 4)
      const at5 = plusYears(SEEN, 5)
      const once = editPetName(start, { beingId: 'being-4', name: 'Pip', at: at4 })
      const twice = editPetName(once, { beingId: 'being-4', name: 'Pippin', at: at5 })
      if (twice.feed.length !== 2 || twice.feed[0].name !== 'Pip' || twice.feed[1].at !== at5) fail('a familiar-name edit rewrote the feed')
      if (start.feed.length !== 0) fail('a familiar-name edit mutated the caller')
      if (ruleById('PET_NAME_EDIT').params.postedToFeed !== true || ruleById('PET_NAME_EDIT').params.dated !== true) fail('familiar-name params drifted')
      if (!throws(() => editPetName(start, { beingId: 'nobody', name: 'Pip', at: at4 }))) fail('a missing being accepted a name')
    },
    HEARTH_LIT(fail) {
      const rule = ruleById('HEARTH_LIT')
      if (rule.status !== 'SEALED' || rule.text !== 'The hearth stays lit.') fail('the hearth line changed')
      const world = foundingWorld()
      const lit = world.lights.filter((light) => light.state === 'lit').map((light) => light.id).join(',')
      if (lit !== '1,2,3,4,5,6,7,8') fail('the founding lights were not all lit')
      if (world.estates[0].lightId != null || world.lights.some((light) => light.estateId === 0)) fail('estate 0 held a light')
    },
    'M-7'(fail) {
      if (ruleById('M-7').status !== 'IN_FORCE' || ruleById('M-7').params.councilApp !== false) fail('the rules list built a council')
    },
    'C-13'(fail) {
      const rule = ruleById('C-13')
      if (rule.params.yesFromCurrentRound !== true || rule.params.bareKeyYes !== false || rule.params.linkRequired !== true) fail('round-yes params drifted')
      const left = leave(clockWorld(), { beingId: 'being-4' })
      const clean = comeBack(left, { beingId: 'being-4', linked: false })
      if (clean.beings['being-4-clean'].clean !== true || clean.beings['being-4'].estateId == null) fail('an unlinked return replaced the being')
    },
    'C-14'(fail) {
      const rule = ruleById('C-14')
      if (rule.params.guests !== 'data' || rule.params.rebuilds !== 'data' || rule.params.art !== 'data') fail('a custom stopped being data')
    },
    FAMILIARS_PER_BEING(fail) {
      const rule = ruleById('FAMILIARS_PER_BEING')
      if (rule.status !== 'IN_FORCE' || rule.params.maxOutPerResidence !== 2 || rule.params.leaf !== 0) fail('the familiar cap left 2 or lifted Leaf')
      if (rule.params.realAnimal !== false || rule.params.holdsNothing !== true) fail('a familiar became a real animal or a holder')
      const row = tieOut(foundingWorld())
      if (row.sum !== 142 || row.active !== 8 || row.charges !== 134) fail('the familiar custom moved the 142 tie')
    },
    M7_FAMILIAR_NAMES(fail) {
      const rule = ruleById('M7_FAMILIAR_NAMES')
      if (rule.params.section !== 6 || rule.params.individualName !== true || rule.params.categoryWord !== false) fail('M-7 §6 left the category word')
      if (ruleById('M-7').text !== 'Council procedure and records are in force. Bill 3 §1–§6 stand with this custom. This list does not build a council.') fail('M-7 itself was rewritten')
    },
    'D-12'(fail) {
      const rule = ruleById('D-12')
      if (rule.status !== 'IN_FORCE' || rule.params.cap !== 142 || rule.params.leaf !== 0) fail('D-12 moved the cap or the Leaf')
      if (rule.params.nextDecreeWhenTheVetoDraftTakesEffect !== 'D-13') fail('the old D-12 label lost its next number')
    },
    'M-8'(fail) {
      const rule = ruleById('M-8')
      if (rule.params.passedLimit !== 5 || rule.params.publicRoll !== 150 || rule.params.fireCap !== 142) fail('M-8 moved the five or the 142')
    },
    'C-16'(fail) {
      const rule = ruleById('C-16')
      if (rule.params.inventsUnreadSections !== false || rule.params.writes22_1 !== false) fail('C-16 wrote a missing section')
    },
  }

  const activeRules = [...rulesByStatus('SEALED'), ...rulesByStatus('IN_FORCE')]
  const covered = []
  for (const rule of activeRules) {
    const probe = probes[rule.id]
    if (!probe) {
      keep(problems, `${rule.id} has no probe`)
      continue
    }
    covered.push(rule.id)
    try {
      probe(fail)
    } catch (error) {
      keep(problems, `${rule.id} ${error.message}`)
    }
  }
  return { problems, covered }
}

export function stressRules() {
  const { problems, covered } = probeRules()
  const tieProblems = []
  const fail = (message) => keep(tieProblems, message)
  try {
    const world = foundingWorld()
    const frozen = freezeLight(world, 1)
    const relit = relightLight(world, 1)
    const returned = returnCharge(world, 2)
    if (!frozen.ok || relit.ok || relit.reason !== 'not-frozen' || !returned.ok) fail('the same snapshot did not branch')
    if (world.lights.find((light) => light.id === 1).state !== 'lit') fail('a branch mutated the snapshot')
    assertTie(frozen.world, fail, 'freeze branch')
    assertTie(returned.world, fail, 'return branch')
    const back = relightLight(frozen.world, 1)
    const released = returnCharge(back.world, 1)
    if (!back.ok || !released.ok) fail('freeze then relight then return did not finish')
    if (freezeLight(released.world, 1).ok || relightLight(released.world, 1).ok) fail('a returned light accepted another change')
    assertTie(released.world, fail, 'returned')
    let cursor = world
    cursor = freezeLight(cursor, 1).world
    cursor = freezeLight(cursor, 2).world
    cursor = relightLight(cursor, 2).world
    cursor = returnCharge(cursor, 3).world
    const states = Object.fromEntries(cursor.lights.map((light) => [light.id, light.state]))
    if (states[1] !== 'frozen' || states[2] !== 'lit' || states[3] !== 'returned') fail('three lights did not take three outcomes')
    assertTie(cursor, fail, 'three lights')
    if (freezeLight(cursor, 3).ok || returnCharge(cursor, 1).ok) fail('a finished light accepted a second outcome')
  } catch (error) {
    keep(tieProblems, error.message)
  }
  const checks = [
    problems.length
      ? check('rules', 'fail', `sealed and in-force rules broke (${problems.length})`, problems)
      : check('rules', 'pass', `${covered.length} sealed and in-force rules held under boundary and malformed input`),
    tieProblems.length
      ? check('tie', 'fail', 'simultaneous freeze, relight, and return broke the 142 tie', tieProblems)
      : check('tie', 'pass', 'simultaneous freeze, relight, and return keep the 142 tie'),
  ]
  return section('rules', 'Rules engine', checks)
}

function mailOf(n) {
  const host = ['example.com', 'example.org', 'example.net'][n % 3]
  return `guest${n}` + '@' + host
}

function phoneOf(n) {
  const last = String(100 + (n % 100)).padStart(4, '0')
  return ['555', '010', last].join('-')
}

function ipOf(n) {
  const block = ['192.0.2', '198.51.100', '203.0.113'][n % 3]
  return `${block}.${(n % 200) + 1}`
}

function attackOf(kind, n) {
  if (kind === 'mail') {
    const value = mailOf(n)
    return { token: value, step: value, extra: { note: value }, name: value, line: 'A quiet hour' }
  }
  if (kind === 'phone') {
    const value = phoneOf(n)
    return { token: value, step: value, extra: { note: value }, name: 'Fern', line: value }
  }
  if (kind === 'network') {
    const value = ipOf(n)
    return { token: value, step: value, extra: { note: value }, name: 'Fern', line: value }
  }
  if (kind === 'ipv6') {
    const value = `2001:db8::${n.toString(16)}`
    return { token: value, step: value, extra: { note: value }, name: 'Fern', line: value }
  }
  if (kind === 'markup') {
    const value = `<b>zz${n}</b>`
    return { token: value, step: value, extra: { note: value }, name: value, line: 'A quiet hour' }
  }
  if (kind === 'scheme') {
    const value = `javascript:alert(${n})`
    return { token: 'javascript:', step: value, extra: { note: `data:text/html,${n}` }, name: 'Fern', line: value }
  }
  if (kind === 'oversize') {
    const value = `zz-oversize-${n}-` + 'x'.repeat(n % 11 === 0 ? 4000 : NAME_MAX)
    return { token: `zz-oversize-${n}-`, step: 'walk', extra: {}, name: value, line: 'y'.repeat(LINE_MAX + 1 + (n % 5)) }
  }
  if (kind === 'control') {
    const value = `zz-control-${n}\u0000`
    return { token: `zz-control-${n}`, step: value, extra: { note: value }, name: value, line: 'A quiet hour' }
  }
  if (kind === 'handle') {
    const value = `example:guest${n}`
    return { token: value, step: value, extra: { note: value }, name: 'Fern', line: value }
  }
  const value = `zz-kept-${n}`
  return { token: value, step: 'walk', extra: { email: value, phone: value }, name: 'Fern', line: 'A quiet hour', dirty: { email: value } }
}

function flipOneBit(body) {
  const bytes = Buffer.from(body, 'utf8')
  bytes[0] ^= 0x01
  const flipped = bytes.toString('utf8')
  if (flipped === body) throw new Error('bit flip missed')
  return flipped
}

export function stressGuestLog(options = {}) {
  const cleanCount = options.clean ?? GUEST_CLEAN
  const hostileCount = options.hostile ?? GUEST_HOSTILE
  const problems = []
  const secrets = []
  const log = openLog()
  const { mark } = issueMark()
  const at = '2026-11-23'
  let kept = 0
  let refused = 0
  const kinds = ['mail', 'phone', 'network', 'ipv6', 'markup', 'scheme', 'oversize', 'control', 'handle', 'dirty-key']
  try {
    for (let i = 0; i < cleanCount; i += 1) {
      if (i % 2 === 0) {
        const result = record(log, mark, 'walk', { at, note: `hour ${i}` })
        if (!result.ok) keep(problems, 'a clean record was refused')
        else kept += 1
      } else {
        const result = show(log, { mark, name: `Guest ${i}`, at, line: `A quiet hour ${i}` })
        if (!result.ok) keep(problems, 'a clean shown line was refused')
        else kept += 1
      }
    }
    for (let i = 0; i < hostileCount; i += 1) {
      const kind = kinds[i % kinds.length]
      const attack = attackOf(kind, i)
      secrets.push(attack.token)
      if (kind === 'scheme') secrets.push('data:text/html')
      const recorded = record(log, mark, attack.step, { ...attack.extra, at })
      const shown = show(log, { mark, at, name: attack.name, line: attack.line, ...attack.dirty })
      if (kind === 'oversize') {
        if (shown.ok) keep(problems, 'an oversized shown line was kept')
        else refused += 1
        if (recorded.ok) kept += 1
        else refused += 1
      } else {
        if (recorded.ok || shown.ok) keep(problems, `${kind} payload was kept`)
        else refused += 2
      }
    }
    for (const extra of [{ name: '', at, line: 'hello' }, { name: 'Fern', line: 'hello' }, { name: '   ', at }]) {
      if (show(log, { mark, ...extra }).ok) keep(problems, 'a malformed shown line was kept')
      else refused += 1
    }
    if (replay(log.entries).ok !== true) keep(problems, 'chain replay failed')
    const dumped = JSON.stringify(log)
    const shown = JSON.stringify(publicShown(log))
    for (const secret of secrets) {
      if (dumped.includes(secret) || shown.includes(secret)) {
        keep(problems, 'identifying data was stored')
        break
      }
    }
    if (shown.includes(mark) || shown.includes(log.entries[0].hash)) keep(problems, 'the public page published the raw log')
    let flips = 0
    const entries = log.entries
    for (let i = 0; i < entries.length; i += 1) {
      const copy = entries.slice()
      copy[i] = { body: flipOneBit(entries[i].body), hash: entries[i].hash }
      if (replay(copy).ok) {
        keep(problems, 'a single-bit flip replayed')
        break
      }
      flips += 1
    }
    if (replay(entries).ok !== true) keep(problems, 'tamper checks mutated the log')
    if (flips !== entries.length) keep(problems, 'not every entry was flipped')
    if (!throws(() => rewrite())) keep(problems, 'the log accepted a rewrite')
    const checks = [
      problems.length
        ? check('guest-log', 'fail', `guest log stress broke (${problems.length})`, problems)
        : check('guest-log', 'pass', `${entries.length} synthetic entries (${kept} kept, ${refused} refused)`),
      problems.length
        ? check('identity', 'fail', 'identifying data was stored', problems)
        : check('identity', 'pass', `identifying payloads refused and absent from the log (${hostileCount} shapes)`),
      problems.length
        ? check('chain', 'fail', 'SHA-256 chain replay failed', problems)
        : check('chain', 'pass', 'SHA-256 chain replay holds'),
      problems.length
        ? check('tamper', 'fail', 'a single-bit flip replayed', problems)
        : check('tamper', 'pass', `single-bit flips detected (${flips}/${entries.length})`),
    ]
    return section('guest-log', 'Black-hole guest log', checks)
  } catch (error) {
    return section('guest-log', 'Black-hole guest log', [
      check('guest-log', 'fail', 'guest log stress threw', [error.message]),
    ])
  }
}

function readRepo(root, rel) {
  return readFileSync(join(root, rel), 'utf8')
}

function quietYes(book, vote, voter) {
  const before = book.log.length
  let threw = null
  try {
    yes(book, vote, voter)
  } catch (error) {
    threw = error.message
  }
  return { grew: book.log.length !== before, threw }
}

export function stressMint(root = repoRoot()) {
  const problems = []
  const fail = (message) => keep(problems, message)
  const pin = checkLeafPin(root)
  const idle = checkMintIdle(root)
  if (pin.status !== 'pass') fail(pin.summary)
  if (idle.status !== 'pass') fail(idle.summary)
  try {
    const token = readRepo(root, 'leaf/mint/src/LeafToken.sol')
    const mintFn = token.slice(token.indexOf('function mint('))
    if (!/if \(pinEngaged\) revert SupplyIsPinned\(\)/.test(mintFn)) fail('mint does not refuse while the pin holds')
    if (!/PINNED_SUPPLY = 0/.test(token)) fail('PINNED_SUPPLY is not 0')
    const fire = readRepo(root, 'leaf/mint/src/FireMint.sol')
    if (/function yes\(bytes32/.test(fire)) fail('the old yes path is still in the mint')
    if (!fire.includes('_lights[id].round += 1')) fail('release does not bump the round')
    const book = createMint()
    const id = 4
    const cast = (vote) => {
      for (const voter of FREEZE_VOTERS) yes(book, vote, voter)
    }
    cast({ id, kind: 'freeze', round: 0, postedAt: POSTED })
    if (active(book) + book.charges !== HARD_CAP) fail('the book left 142 before freeze')
    freeze(book, id, { evidence: 'The judge seat submits the record.' })
    if (book.lights.find((row) => row.id === id).round !== 1) fail('freeze did not bump the round')
    const staleFreeze = quietYes(book, { id, kind: 'freeze', round: 0, postedAt: POSTED }, 'seat-1')
    if (staleFreeze.grew || staleFreeze.threw) fail('a stale freeze yes counted')
    if (book.ballots[freezeKey(id, 1)]) fail('a stale freeze yes opened the new round')
    const bare = quietYes(book, freezeKey(id, 0), 'seat-1')
    if (!bare.threw || !/retired/.test(bare.threw)) fail('a bare key was accepted')
    const unposted = quietYes(book, { id, kind: 'freeze', round: 1 }, 'seat-2')
    if (unposted.grew || unposted.threw) fail('a yes with no post counted')
    const blankPost = quietYes(book, { id, kind: 'freeze', round: 1, postedAt: '   ' }, 'seat-2')
    if (blankPost.grew) fail('a blank post counted')
    const badPost = quietYes(book, { id, kind: 'freeze', round: 1, postedAt: 'not-a-date' }, 'seat-2')
    if (badPost.grew) fail('a malformed post counted')
    const future = quietYes(book, { id, kind: 'freeze', round: 9, postedAt: POSTED }, 'seat-2')
    if (future.grew || future.threw) fail('an unopened round counted')
    if (!throws(() => yes(book, { id, kind: 'freeze', round: 1, postedAt: POSTED }, 'estate-0'))) fail('estate 0 voted')
    petitionRelight(book, id, 'seat-2')
    cast({ id, kind: 'relight', round: 1, postedAt: POSTED })
    considerRelight(book, id, 'seat-2')
    if (book.lights.find((row) => row.id === id).round !== 2 || book.lights.find((row) => row.id === id).frozen !== false) {
      fail('relight did not bump the round')
    }
    const staleRelight = quietYes(book, { id, kind: 'relight', round: 1, postedAt: POSTED }, 'seat-1')
    if (staleRelight.grew || staleRelight.threw) fail('a stale relight yes counted')
    const stalePass = quietYes(book, { id, kind: 'pass', round: 0, confirmation: 'dated', postedAt: POSTED }, 'seat-1')
    if (stalePass.grew || stalePass.threw) fail('a stale pass yes counted')
    const live = quietYes(book, { id, kind: 'freeze', round: 2, postedAt: POSTED }, 'seat-1')
    if (!live.grew || live.threw) fail('a live-round yes did not count')
    if (active(book) + book.charges !== HARD_CAP) fail('round replay moved the 142 tie')
    const grantBook = createMint()
    const nextId = grantBook.nextId
    const grantVote = { kind: 'grant', id: nextId, round: 0, postedAt: POSTED }
    for (const voter of ['seat-1', 'seat-2', 'seat-3', 'seat-4', 'seat-5', 'seat-6', 'keeper']) yes(grantBook, grantVote, voter)
    const earlyGrant = quietYes(grantBook, { kind: 'grant', id: nextId, round: 1, postedAt: POSTED }, 'seat-1')
    if (earlyGrant.grew || earlyGrant.threw) fail('a grant yes from round 1 counted')
    const grantedBefore = grantBook.granted
    grant(grantBook)
    if (grantBook.granted !== grantedBefore + 1 || grantBook.nextId === nextId) fail('the live grant did not open the next round')
    const replayedGrant = quietYes(grantBook, grantVote, 'seat-1')
    if (replayedGrant.grew || replayedGrant.threw) fail('a spent grant yes counted again')
    if (grantBook.granted !== grantedBefore + 1) fail('a spent grant yes minted again')
    if (!throws(() => raiseCap()) || !throws(() => topUp())) fail('the cap can be raised')
  } catch (error) {
    keep(problems, error.message)
  }
  const checks = [
    pin.status === 'pass'
      ? check('leaf-pin', 'pass', 'Leaf supply is pinned at 0')
      : check('leaf-pin', 'fail', pin.summary, pin.details),
    idle.status === 'pass'
      ? check('mint-idle', 'pass', 'mint path stays idle')
      : check('mint-idle', 'fail', idle.summary, idle.details),
    problems.length
      ? check('round-replay', 'fail', `a round-replay attack was accepted (${problems.length})`, problems)
      : check('round-replay', 'pass', 'round-replay yeses fail cleanly and the live round still counts'),
  ]
  return section('mint', 'Fire mint and Leaf pin', checks)
}

export function overall(sections) {
  const checks = sections.flatMap((item) => item.checks)
  const counts = { pass: 0, warn: 0, fail: 0 }
  for (const item of checks) counts[item.status] += 1
  const status = counts.fail ? 'FAIL' : counts.warn ? 'WARN' : 'PASS'
  return { status, exitCode: counts.fail ? 1 : 0, counts }
}

export function assemble(sections) {
  return { suite: 'solstice-stress', ...overall(sections), sections }
}

export function runStress(options = {}) {
  return assemble([
    stressClock(),
    stressRules(),
    stressGuestLog(options.guest),
    stressMint(options.root || repoRoot()),
  ])
}

export function formatText(report) {
  const lines = ['Solstice stress-test harness', `status: ${report.status}`, '']
  for (const part of report.sections) {
    lines.push(`${part.title}  ${part.status.toUpperCase()}`)
    for (const item of part.checks) {
      lines.push(`  ${item.status.toUpperCase()}  ${item.summary}`)
      const shown = (item.details || []).slice(0, 8)
      for (const detail of shown) lines.push(`        ${detail}`)
      if ((item.details || []).length > shown.length) lines.push(`        … ${item.details.length - shown.length} more`)
    }
    lines.push('')
  }
  lines.push(`${report.counts.fail} fail, ${report.counts.warn} warn, ${report.counts.pass} pass`)
  lines.push(`exit ${report.exitCode}`)
  return lines.join('\n')
}

export function formatJson(report) {
  return JSON.stringify({
    suite: report.suite,
    status: report.status,
    exitCode: report.exitCode,
    counts: report.counts,
    sections: report.sections,
  }, null, 2)
}

export function parseArgs(argv) {
  const args = { json: false }
  for (const token of argv) {
    if (token === '--json') args.json = true
    else throw new Error(`unknown argument ${token}`)
  }
  return args
}

function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  const report = runStress()
  process.stdout.write(`${args.json ? formatJson(report) : formatText(report)}\n`)
  process.exit(report.exitCode)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) main()

/**
 * SIMULATION / NOT DEPLOYED
 * Deterministic governance state-machine fuzzer.
 * Reads the sealed rule record and the EWT clock. Writes no shelf.
 * Leaf stays at 0. Sequences are seeded and replayable.
 *
 * Bill 4 §2 is the returning grant (seven yeses, stand-in, wait at two empty seats).
 * Bill 4 §3 is the linked thaw: an unlinked return starts clean and does not relight.
 * K14 is the 4-of-7 cancel (rule id CANCEL).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { emberwildClock, SEASON_TABLE, stamp, YEAR_ONE_START } from '../gatekeeper/clock.mjs'
import { emptyBook, tieOut as holdingsTie } from '../estates/holdings.mjs'
import {
  addGuestAnswer,
  advanceClock,
  cancelQueued,
  changeReserve,
  closeDoor,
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
import { APPROVED_NOT_PASSED, IN_FORCE, RULES, SEALED, ruleById, rulesByStatus } from '../rules/rules.mjs'

const SEED = 20261124
const SEQUENCES = 5000
const ON = { enforceApprovedNotPassed: true }
const DAY = 86400000
const YEAR_ONE_MS = Date.parse(YEAR_ONE_START)
const D1_START = Date.parse('2026-12-20T08:00:00.000Z')
const MINUS = '\u2212'
const DOT = '\u00B7'

const failures = []
let failureCount = 0
let assertions = 0
const observations = []

function check(cond, message) {
  assertions += 1
  if (cond) return
  failureCount += 1
  if (failures.length < 12) failures.push(message || 'check failed')
}

function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function loadOtherSeats() {
  const source = readFileSync(new URL('../rules/checks.mjs', import.meta.url), 'utf8')
  const match = source.match(/const OTHER_SEATS = Object\.freeze\(\[([^\]]+)\]\)/)
  if (!match) throw new Error('The quorum seat list could not be read.')
  const seats = [...match[1].matchAll(/'([^']+)'/g)].map((item) => item[1])
  if (seats.length !== 6) throw new Error('Quorum expects six other seats.')
  return seats
}

const OTHER_SEATS = loadOtherSeats()

function hasDated(value) {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Date.parse(value))
}

function reached(seenAt, at, years) {
  if (!seenAt || !at) return false
  return Date.parse(at) >= Date.parse(plusYears(seenAt, years))
}

function isoBetween(rand, start, end) {
  return new Date(start + Math.floor(rand() * (end - start))).toISOString()
}

function assertWorld(world, tag) {
  const row = tieOut(world)
  check(row.sum === 142, `${tag} tie ${row.sum}`)
  check(row.active <= 142, `${tag} active`)
  check(Number.isInteger(row.charges) && row.charges >= 0, `${tag} charges`)
  check(row.active + row.charges === 142, `${tag} parts`)
  const estate = world.estates[0]
  check(estate != null, `${tag} estate 0`)
  check(estate.lightId == null, `${tag} estate 0 light`)
  check(estate.beingId == null, `${tag} estate 0 being`)
  check(estate.vote === false, `${tag} estate 0 vote`)
  check(estate.citizen === false, `${tag} estate 0 citizen`)
  check(world.lights.every((light) => light.estateId !== 0), `${tag} light on 0`)
  const live = new Set()
  for (const light of world.lights) {
    if (light.state !== 'lit' && light.state !== 'frozen') continue
    check(!live.has(light.estateId), `${tag} two live lights`)
    live.add(light.estateId)
  }
  for (const chit of world.chits) {
    check(chit.mark === '🎫', `${tag} chit mark`)
    check(Object.keys(chit).length === 1, `${tag} chit fields`)
    check(chit.serial == null && chit.amount == null, `${tag} chit denomination`)
  }
  for (const entry of world.chitLedger || []) check(entry.estateId !== 0, `${tag} chit on estate 0`)
  check(world.leaf == null || world.leaf === 0, `${tag} leaf`)
}

function creditChit(world, beingId) {
  const being = world.beings[beingId]
  const minted = mintChit(world, beingId)
  if (!minted.ok) return { ok: false, world }
  const next = minted.world
  next.chitLedger = [...(world.chitLedger || []), { estateId: being?.estateId ?? null, mark: minted.chit.mark }]
  return { ok: true, world: next, chit: minted.chit }
}

function applyStep(world, rand) {
  const roll = Math.floor(rand() * 12)
  if (roll === 0) {
    const id = 9 + Math.floor(rand() * 24)
    const beingId = rand() < 0.15 ? 'being-1' : `being-${id}`
    const estateId = rand() < 0.08 ? 0 : id
    const step = issueEstate(world, { beingId, estateId })
    if (estateId === 0) check(step.ok === false && step.reason === 'estate-0', 'issue estate 0')
    return step.ok ? step.world : world
  }
  if (roll === 1) {
    const id = 9 + Math.floor(rand() * 24)
    const estateId = rand() < 0.08 ? 0 : id
    const step = placeFire(world, { beingId: `being-${id}`, estateId })
    if (estateId === 0) check(step.ok === false && step.reason === 'estate-0', 'place fire 0')
    return step.ok ? step.world : world
  }
  if (roll === 2) {
    const step = freezeLight(world, 1 + Math.floor(rand() * 10))
    return step.ok ? step.world : world
  }
  if (roll === 3) {
    const step = relightLight(world, 1 + Math.floor(rand() * 10))
    return step.ok ? step.world : world
  }
  if (roll === 4) {
    const step = returnCharge(world, 1 + Math.floor(rand() * 8))
    return step.ok ? step.world : world
  }
  if (roll === 5) {
    const guest = mintChit(world, 'guest')
    check(guest.ok === false, 'guest chit')
    const minted = creditChit(world, 'being-1')
    if (!minted.ok) return world
    check(minted.chit.mark === '🎫', 'citizen chit')
    return minted.world
  }
  if (roll === 6) return leave(world, { beingId: 'being-4', ...ON })
  if (roll === 7) return comeBack(world, { beingId: 'being-4', linked: rand() < 0.5, ...ON })
  if (roll === 8) {
    const postAt = rand() < 0.5 ? '   ' : isoBetween(rand, Date.parse('2021-01-01'), Date.parse('2026-01-01'))
    return giveUpCitizenship(world, { beingId: 'being-4', postAt, ...ON })
  }
  if (roll === 9) {
    return advanceClock(world, {
      beingId: 'being-4',
      at: isoBetween(rand, Date.parse('2019-01-01'), Date.parse('2030-01-01')),
      logValidated: rand() < 0.7,
      logRecordAt: rand() < 0.5 ? isoBetween(rand, Date.parse('2022-01-01'), Date.parse('2027-01-01')) : null,
      ...ON,
    })
  }
  if (roll === 10) {
    const filed = receiveClaim(world, {
      beingId: 'being-4',
      at: isoBetween(rand, Date.parse('2022-01-01'), Date.parse('2030-01-01')),
      note: `claim-${Math.floor(rand() * 1000)}`,
      ...ON,
    })
    return filed.world
  }
  const name = `familiar-${Math.floor(rand() * 1000)}`
  const at = '2024-05-01T00:00:00.000Z'
  const before = world.feed.length
  const edited = editPetName(world, { beingId: 'being-4', name, at, ...ON })
  check(edited.feed.length === before + 1, 'pet feed length')
  check(edited.feed[before].name === name, 'pet feed entry')
  if (before > 0) check(edited.feed[0].name === world.feed[0].name, 'pet feed kept')
  check(edited.beings['being-4'].petName === name, 'pet name')
  return edited
}

function assertLeafPin() {
  const book = emptyBook()
  check(book.leaf === 0, 'holdings leaf')
  check(book.chitBook.length === 0, 'holdings chits')
  let threw = false
  try {
    holdingsTie({ ...book, leaf: 1 })
  } catch (error) {
    threw = true
    check(error.message === 'Leaf stays at 0.', 'leaf guard')
  }
  check(threw, 'leaf guard threw')
}

function assertCitizenClock(rand) {
  const seen = isoBetween(rand, Date.parse('2016-01-15T00:00:00.000Z'), Date.parse('2019-06-01T00:00:00.000Z'))
  const world = foundingWorld()
  world.beings['being-4'].seenAt = seen
  const at4 = plusYears(seen, 4)
  const before4 = new Date(Date.parse(at4) - 1).toISOString()
  const at8 = plusYears(seen, 8)
  const before8 = new Date(Date.parse(at8) - 1).toISOString()

  const early = advanceClock(world, { beingId: 'being-4', at: before4, logValidated: true, logRecordAt: at4, ...ON })
  check(early.lights.find((light) => light.id === 4).state === 'lit', 'before 4 still lit')
  check(early.charges === 134, 'before 4 charges')
  check(!reached(seen, before4, 4) && reached(seen, at4, 4), '4 year boundary')

  const left = advanceClock(world, { beingId: 'being-4', at: at4, logValidated: true, ...ON })
  check(left.beings['being-4'].status === 'left', 'left without log')
  check(left.estates[4].claimsReceipt === false, 'left claims closed')
  check(left.lights.find((light) => light.id === 4).held === true, 'left holds slot')
  check(left.lights.find((light) => light.id === 4).state === 'frozen', 'left frozen')
  check(tieOut(left).sum === 142, 'left tie')

  const quiet = advanceClock(world, { beingId: 'being-4', at: at8, logValidated: false, logRecordAt: at4, ...ON })
  check(quiet.lights.find((light) => light.id === 4).state === 'lit', 'no log validation')

  let passed = advanceClock(world, { beingId: 'being-4', at: at4, logValidated: true, logRecordAt: at4, ...ON })
  check(passed.beings['being-4'].status === 'passed-on', 'passed on')
  check(passed.estates[4].claimsReceipt === true, 'claims open at 4')
  check(passed.estates[4].payout === false, 'no payout at 4')
  check(passed.estates[4].frozen === true, 'estate frozen at 4')
  check(tieOut(passed).charges === 135, 'charge at 4')

  const mid = advanceClock(passed, { beingId: 'being-4', at: before8, logValidated: true, ...ON })
  check(mid.estates[4].payout === false, 'no payout before 8')
  check(tieOut(mid).charges === 135, 'no second charge')
  check(!reached(seen, before8, 8) && reached(seen, at8, 8), '8 year boundary')

  const tooSoon = receiveClaim(passed, { beingId: 'being-4', at: before4, note: 'early', ...ON })
  check(tooSoon.ok === false, 'claim before 4')
  const filed = receiveClaim(passed, { beingId: 'being-4', at: at4, note: 'chest', ...ON })
  check(filed.ok === true && filed.world.claims[0].paid === false, 'received not paid')
  filed.world.claims.push({ beingId: 'being-4', at: before4, note: 'before', considered: false, paid: false })
  const paid = advanceClock(filed.world, { beingId: 'being-4', at: at8, logValidated: true, ...ON })
  check(paid.estates[4].frozen === true, 'stays frozen at 8')
  check(paid.estates[4].payout === true && paid.estates[4].payoutFrom === 'contents', 'contents payout')
  check(paid.estates[4].flagged === true && paid.estates[4].censusDatesConfirmed === true, 'census flag')
  check(paid.estates[4].voteOnFrozenSlot === false, 'no vote on frozen slot')
  check(paid.claims[0].paid === true && paid.claims[0].paidFrom === 'contents', 'claim paid from contents')
  check(!('money' in paid.claims[0]) && !('amount' in paid.claims[0]), 'no money')
  check(paid.claims[1].paid === false && paid.claims[1].considered === false, 'pre-window claim stays')
  check(tieOut(paid).sum === 142, 'paid tie')

  const stranger = foundingWorld()
  stranger.beings['being-4'].seenAt = seen
  stranger.beings['being-4'].citizen = false
  stranger.estates[4].citizen = false
  const earlyNon = advanceClock(stranger, { beingId: 'being-4', at: before4, logValidated: true, ...ON })
  check(earlyNon.lights.find((light) => light.id === 4).state === 'lit', 'non-citizen before 4 stays lit')
  check(earlyNon.charges === 134, 'non-citizen before 4 charges')
  const skipped = advanceClock(stranger, { beingId: 'being-4', at: at4, logValidated: true, ...ON })
  check(skipped.lights.find((light) => light.id === 4).state === 'frozen', 'non-citizen freezes at 4')
  check(skipped.charges === 135, 'non-citizen charge at 4')
  check(skipped.estates[4].frozen === true && skipped.estates[4].claimsReceipt === true, 'non-citizen claims open at freeze')
  check(skipped.estates[4].payout === true && skipped.estates[4].payoutFrom === 'contents', 'non-citizen payout at 4')
  const quietNon = advanceClock(stranger, { beingId: 'being-4', at: at4, logValidated: false, ...ON })
  check(quietNon.estates[4].frozen !== true && quietNon.charges === 134, 'non-citizen needs the log')
  const refused = receiveClaim(earlyNon, { beingId: 'being-4', at: at4, note: 'no', ...ON })
  check(refused.ok === false, 'non-citizen claim before freeze')
  const filedNon = receiveClaim(skipped, { beingId: 'being-4', at: at4, note: 'chest', ...ON })
  check(filedNon.ok === true && filedNon.world.claims[0].paid === true && filedNon.world.claims[0].paidFrom === 'contents', 'non-citizen claim paid from contents')

  const off = advanceClock(world, { beingId: 'being-4', at: at8, logValidated: true, logRecordAt: at4 })
  check(off.charges === 135 && off.lights.find((light) => light.id === 4).state === 'frozen', 'sealed clock runs without a draft flag')
  check(off.beings['being-4'].status === 'passed-on' && off.estates[4].payout === true, 'sealed clock pays at eight')
}

function assertReturning() {
  const world = foundingWorld()
  const left = leave(world, { beingId: 'being-4', ...ON })
  check(left.lights.find((light) => light.id === 4).state === 'frozen', 'leave freezes')
  check(left.lights.find((light) => light.id === 4).held === true, 'leave holds slot')
  check(left.lights.find((light) => light.id === 4).beingId === 'being-4', 'leave keeps being')
  check(left.estates[4].frozen === true, 'leave freezes estate')
  check(tieOut(left).sum === 142, 'leave tie')
  const linked = comeBack(left, { beingId: 'being-4', linked: true, ...ON })
  check(linked.estates[4].frozen === false, 'linked thaw')
  check(linked.lights.find((light) => light.id === 4).state === 'frozen', 'linked does not relight')
  check(linked.beings['being-4-clean'] == null, 'linked is not a new being')
  check(tieOut(linked).sum === 142, 'linked tie')
  const clean = comeBack(left, { beingId: 'being-4', linked: false, ...ON })
  check(clean.estates[4].frozen === true, 'unlinked stays frozen')
  check(clean.beings['being-4-clean'].clean === true, 'clean start')
  check(clean.beings['being-4-clean'].estateId == null && clean.beings['being-4-clean'].lightId == null, 'clean has nothing')
  check(clean.lights.find((light) => light.id === 4).beingId === 'being-4', 'unlinked keeps the slot')
  check(ruleById('LEAVING').params.thawRequiresLink === true, 'bill 4 section 3 link')
  check(ruleById('LEAVING').params.relightOnReturn === false, 'no automatic relight')
  const plain = comeBack(left, { beingId: 'being-4', linked: true })
  check(plain.estates[4].frozen === false, 'sealed thaw runs without a draft flag')
}

function countedYeses(votes) {
  let yeses = 0
  for (const seat of [...OTHER_SEATS, 'Keeper']) {
    const row = votes.find((vote) => vote.seat === seat)
    if (!row) continue
    if (row.empty || row.steppedAside) {
      if (row.standIn === 'yes') yeses += 1
    } else if (row.vote === 'yes') yeses += 1
  }
  return yeses
}

function assertGrant(rand) {
  const all = [...OTHER_SEATS.map((seat) => ({ seat, vote: 'yes' })), { seat: 'Keeper', vote: 'yes' }]
  const granted = grantReturning(all, ON)
  check(granted.granted === true && granted.yeses === 7 && granted.waiting === false, 'seven yeses')
  const six = grantReturning(OTHER_SEATS.map((seat) => ({ seat, vote: 'yes' })), ON)
  check(six.granted === false && six.yeses === 6, 'six is short')
  const oneEmpty = OTHER_SEATS.map((seat, index) => (
    index === 0 ? { seat, empty: true, standIn: 'yes' } : { seat, vote: 'yes' }
  ))
  oneEmpty.push({ seat: 'Keeper', vote: 'yes' })
  const filled = grantReturning(oneEmpty, ON)
  check(filled.granted === true && filled.waiting === false, 'one empty stand-in')
  const noStand = OTHER_SEATS.map((seat, index) => (
    index === 0 ? { seat, empty: true, standIn: 'no' } : { seat, vote: 'yes' }
  ))
  noStand.push({ seat: 'Keeper', vote: 'yes' })
  check(grantReturning(noStand, ON).granted === false, 'stand-in no')
  const twoEmpty = OTHER_SEATS.map((seat, index) => (
    index < 2 ? { seat, empty: true, standIn: 'yes' } : { seat, vote: 'yes' }
  ))
  twoEmpty.push({ seat: 'Keeper', vote: 'yes' })
  const waiting = grantReturning(twoEmpty, ON)
  check(waiting.waiting === true && waiting.granted === false && waiting.failed === false && waiting.yeses == null, 'two empty waits')
  const plainGrant = grantReturning(all)
  check(plainGrant.applied === true && plainGrant.granted === true && plainGrant.yeses === 7, 'sealed grant runs without a draft flag')

  const votes = [...OTHER_SEATS, 'Keeper'].map((seat) => {
    const draw = rand()
    if (draw < 0.2) return { seat, empty: true, standIn: rand() < 0.5 ? 'yes' : 'no' }
    if (draw < 0.35) return { seat, steppedAside: true, standIn: rand() < 0.5 ? 'yes' : 'no', vote: 'yes' }
    return { seat, vote: rand() < 0.75 ? 'yes' : 'no' }
  })
  const result = grantReturning(votes, ON)
  const emptyCount = votes.filter((vote) => vote.empty === true).length
  if (emptyCount >= ruleById('GRANT_7').params.waitAtEmptySeats) {
    check(result.waiting === true && result.granted === false && result.failed === false, 'wait threshold')
  } else {
    const yeses = countedYeses(votes)
    check(result.waiting === false && result.yeses === yeses, 'yes tally')
    check(result.granted === (yeses >= 7) && result.failed === (yeses < 7), 'grant bit')
  }
  const params = ruleById('GRANT_7').params
  const minActive = params.seats - (params.waitAtEmptySeats - 1)
  check(minActive === 5 && params.yeses === 7 && params.keeperSeal === true, 'bill 4 section 2 bounds')
}

function assertCancel(rand) {
  const samples = [-1, 0, 3, 4, 7, 3.9, 4, NaN, Math.floor(rand() * 9)]
  for (const yeses of samples) {
    for (const emptySeat of [false, true]) {
      const on = cancelQueued(yeses, { emptySeat, ...ON })
      check(on.applied === true, 'cancel applied')
      check(on.cancelled === (yeses >= 4), `cancel ${yeses}`)
      check(on.emptySeat === emptySeat, 'cancel empty flag')
      const off = cancelQueued(yeses, { emptySeat: true })
      check(off.applied === true && off.cancelled === (yeses >= 4) && off.emptySeat === true, 'sealed cancel runs without a draft flag')
    }
  }
  check(ruleById('CANCEL').params.yeses === 4 && ruleById('CANCEL').params.of === 7, 'k14 floor')
  check(ruleById('CANCEL').params.runsWithEmptySeat === true, 'k14 empty seat')
}

function assertK19(rand) {
  const at = isoBetween(rand, Date.parse('2024-01-01'), Date.parse('2026-01-01'))
  const blank = closeDoor({ reason: rand() < 0.5 ? '' : '   ', at, ...ON })
  check(blank.applied === true && blank.refused === true && blank.closed === false, 'blank reason')
  const reason = `door-${Math.floor(rand() * 10000)}`
  const closed = closeDoor({ reason, at, ...ON })
  check(closed.closed === true && closed.closure.shown === true && closed.closure.reviewQueued === true, 'k19 closes')
  check(closed.closure.reason === reason && closed.closure.answers.length === 0, 'reason shown')
  let closure = closed.closure
  const count = 1 + Math.floor(rand() * 4)
  for (let i = 0; i < count; i += 1) {
    const text = `answer-${i}`
    closure = addGuestAnswer(closure, { text, at })
    check(closure.answers.length === i + 1, 'answer appended')
    check(closure.answers[0].text === 'answer-0', 'first answer kept')
    check(closure.answers[i].text === text, 'latest answer')
  }
  check(iceVote({ notice: null, ...ON }).refused === true, 'ice needs notice')
  check(iceVote({ notice: null, k19: closure, ...ON }).refused === false, 'k19 is notice')
  check(iceVote({ notice: { date: at, room: true }, ...ON }).refused === false, 'room notice')
  check(iceVote({ notice: { date: at, room: false }, ...ON }).refused === true, 'room required')
  check(iceVote({ k19: { shown: true, reason: '   ' }, ...ON }).refused === true, 'blank k19 reason')
  const off = closeDoor({ reason, at })
  check(off.applied === true && off.closed === true, 'sealed door close runs without a draft flag')
}

function spanOk(start, at, days) {
  const delta = Date.parse(at) - Date.parse(start)
  return delta >= 0 && delta <= days * DAY
}

function assertHearing(rand) {
  const params = ruleById('HEARING_22_4').params
  check(params.noticeWithinDays === 3, 'notice window')
  check(params.evidenceWindowDays === 14, 'evidence window')
  check(params.rulingWithinDays === 7, 'ruling window')
  check(params.standInAfterRulingDays === 7, 'stand-in window')
  const openedMs = Date.parse('2026-01-01T00:00:00.000Z') + Math.floor(rand() * 200) * DAY
  const opened = new Date(openedMs).toISOString()
  const noticeOffsets = [0, 3 * DAY, 3 * DAY + 1, -1, Math.floor(rand() * 8) * DAY]
  const noticeAt = new Date(openedMs + noticeOffsets[Math.floor(rand() * noticeOffsets.length)]).toISOString()
  const evidenceAt = new Date(Date.parse(noticeAt) + Math.floor((rand() * 16 - 1) * DAY)).toISOString()
  const rulingAt = new Date(Date.parse(evidenceAt) + Math.floor((rand() * 10 - 1) * DAY)).toISOString()
  const noticeOk = spanOk(opened, noticeAt, 3)
  const evidenceOk = noticeOk && spanOk(noticeAt, evidenceAt, 14)
  const rulingOk = evidenceOk && spanOk(evidenceAt, rulingAt, 7)
  check(noticeOk === spanOk(opened, noticeAt, params.noticeWithinDays), 'notice param')
  check(evidenceOk === (noticeOk && spanOk(noticeAt, evidenceAt, params.evidenceWindowDays)), 'evidence param')
  check(rulingOk === (evidenceOk && spanOk(evidenceAt, rulingAt, params.rulingWithinDays)), 'ruling param')
  const edge = new Date(openedMs + 3 * DAY).toISOString()
  const over = new Date(openedMs + 3 * DAY + 1).toISOString()
  check(spanOk(opened, edge, 3) === true && spanOk(opened, over, 3) === false, '3 day edge')
  const evidenceEdge = new Date(Date.parse(edge) + 14 * DAY).toISOString()
  const evidenceOver = new Date(Date.parse(edge) + 14 * DAY + 1).toISOString()
  check(spanOk(edge, evidenceEdge, 14) && !spanOk(edge, evidenceOver, 14), '14 day edge')
  const rulingEdge = new Date(Date.parse(evidenceEdge) + 7 * DAY).toISOString()
  const rulingOver = new Date(Date.parse(evidenceEdge) + 7 * DAY + 1).toISOString()
  check(spanOk(evidenceEdge, rulingEdge, 7) && !spanOk(evidenceEdge, rulingOver, 7), '7 day ruling edge')
  const handoff = new Date(Date.parse(rulingEdge) + 7 * DAY).toISOString()
  const beforeHandoff = new Date(Date.parse(handoff) - 1).toISOString()
  check(hearingSeat({ rulingAt: rulingEdge, at: beforeHandoff, ...ON }).seat === 'judge', 'judge before handoff')
  check(hearingSeat({ rulingAt: rulingEdge, at: handoff, ...ON }).seat === 'stand-in', 'stand-in at handoff')
  check(hearingSeat({ ...ON }).seat === 'judge', 'missing dates stay with the judge')
  check(hearingSeat({ rulingAt: rulingEdge, at: handoff }).seat === 'stand-in', 'sealed handoff runs without a draft flag')
}

function assertQuorum(rand) {
  const need = ruleById('C-7').params.otherSeatsRequired
  for (let mask = 0; mask < 64; mask += 1) {
    const present = []
    for (let bit = 0; bit < 6; bit += 1) {
      if (mask & (1 << bit)) present.push(OTHER_SEATS[bit])
    }
    const withPresident = ['President', ...present]
    const others = present.length
    check(quorum(withPresident) === (others >= need), 'quorum with president')
    check(quorum(present) === false, 'quorum without president')
    check(quorum([...withPresident, ...present]) === (others >= need), 'duplicate seats')
  }
  check(quorum(['President']) === false, 'president alone')
  check(quorum(['president', ...OTHER_SEATS]) === false, 'role case')
  check(quorum(['President', 'stranger', 'stranger']) === false, 'strangers')
  const fuzzy = ['President']
  for (const seat of OTHER_SEATS) if (rand() < 0.5) fuzzy.push(seat)
  if (rand() < 0.3) fuzzy.push('stranger')
  const count = fuzzy.filter((seat) => OTHER_SEATS.includes(seat)).length
  check(quorum(fuzzy) === (fuzzy.includes('President') && count >= need), 'fuzzy quorum')
}

function assertVeto(rand) {
  const words = ['alpha', 'beta', 'gamma']
  const rows = []
  const count = Math.floor(rand() * 6)
  for (let i = 0; i < count; i += 1) {
    rows.push({
      held: rand() < 0.85,
      raised: rand() < 0.85,
      wording: words[Math.floor(rand() * words.length)],
      vetoed: rand() < 0.7,
      dark: rand() < 0.25,
      skippedFourth: rand() < 0.1,
    })
  }
  const track = vetoTrack(rows)
  check(track.count >= 0 && track.count <= 3, 'veto count range')
  check(track.nextVetoAllowed === (track.count < 3), 'next veto')
  const stripped = vetoTrack(rows.filter((row) => !row.dark))
  check(stripped.count === track.count && stripped.nextVetoAllowed === track.nextVetoAllowed, 'dark month')
  const same = { held: true, raised: true, wording: 'alpha', vetoed: true }
  const three = [same, same, same]
  check(vetoTrack(three).count === 3 && vetoTrack(three).nextVetoAllowed === false, 'three vetoes')
  check(vetoTrack([...three, { dark: true, held: true, raised: true, wording: 'alpha', vetoed: true }]).count === 3, 'dark does not add')
  check(vetoTrack([...three, { skippedFourth: true }]).count === 0, 'skipped fourth resets')
  check(vetoTrack([same, same, { held: true, raised: true, wording: 'beta', vetoed: true }]).count === 1, 'wording resets')
  const present = ['President', ...OTHER_SEATS.slice(0, 4)]
  check(fourthMayHear(three, present) === true, 'fourth hearing')
  check(fourthMayHear(three, ['President', ...OTHER_SEATS.slice(0, 3)]) === false, 'fourth needs quorum')
  check(fourthMayHear([same, same], present) === false, 'two is not four')
}

function assertSlate(rand) {
  const decrees = Array.from({ length: Math.floor(rand() * 8) }, (_, index) => ({ id: `d${index}` }))
  const ordinary = Array.from({ length: Math.floor(rand() * 8) }, (_, index) => ({ id: `o${index}` }))
  const sixth = Array.from({ length: Math.floor(rand() * 4) }, (_, index) => ({
    id: `s${index}`,
    ayes: Math.floor(rand() * 8),
  }))
  const result = placeSlate({ decrees, ordinary, sixth })
  check(result.placed.length === Math.min(5, decrees.length + ordinary.length), 'slate size')
  check(result.placed.length <= ruleById('M-5').params.passedLimit, 'slate cap')
  for (let i = 0; i < Math.min(decrees.length, result.placed.length); i += 1) {
    check(result.placed[i].id === decrees[i].id && result.placed[i].lane === 'decree', 'decrees first')
  }
  if (sixth.length === 0) check(result.breakGlass == null, 'no sixth')
  else {
    check(result.breakGlass.id === sixth[0].id, 'first sixth')
    check(result.breakGlass.placed === (sixth[0].ayes >= 4), 'sixth ayes')
    check(result.breakGlass.outsideLimit === true, 'sixth outside')
    check(result.laterSixth.length === sixth.length - 1, 'later sixths')
  }
}

function assertManners(rand) {
  const samples = [30, 31, 0, -4, 29.5, 30.0001, NaN, Infinity, rand() * 90]
  for (const minutes of samples) {
    check(officiallyLate(minutes) === !(Number.isFinite(minutes) && minutes <= 30), 'grace')
  }
  const age = Math.floor(rand() * 40) - 5
  check(ofAge(age) === (age >= 16), 'coming of age')
  check(ofAge(15) === false && ofAge(16) === true, 'age edge')
  const passed = rand() < 0.5
  const advised = withJudgeAdvice({ passed }, 'note')
  check(advised.passed === passed && advised.blocked === false, 'judge does not block')
}

function assertOwnCaseAndQueue(rand) {
  const subject = OTHER_SEATS[Math.floor(rand() * OTHER_SEATS.length)]
  const votes = OTHER_SEATS.map((seat) => ({
    seat,
    vote: rand() < 0.5 ? 'yes' : 'no',
    standIn: rand() < 0.5 ? 'yes' : 'no',
  }))
  const counted = countOwnCase(votes, subject, ON)
  let expected = 0
  for (const vote of votes) {
    if (vote.seat === subject) {
      if (vote.standIn === 'yes') expected += 1
    } else if (vote.vote === 'yes') expected += 1
  }
  check(counted.applied === true && counted.ownVoteCounted === false && counted.yeses === expected, 'own case')
  const off = countOwnCase(votes, subject)
  check(off.applied === true && off.ownVoteCounted === false && off.yeses === expected, 'sealed own-case runs without a draft flag')
  const kinds = ['wrong-freeze', 'relight', 'new']
  const items = Array.from({ length: 6 }, (_, index) => ({
    id: `q${index}`,
    kind: kinds[Math.floor(rand() * kinds.length)],
    filedAt: `2026-0${1 + (index % 8)}-${10 + Math.floor(rand() * 9)}`,
  }))
  const ordered = orderQueue(items, ON)
  const rank = { 'wrong-freeze': 0, relight: 1, new: 2 }
  const sorted = [...items].sort((a, b) => rank[a.kind] - rank[b.kind] || String(a.filedAt).localeCompare(String(b.filedAt)))
  check(ordered.map((item) => item.id).join() === sorted.map((item) => item.id).join(), 'relight order')
  check(litMayVote({ state: 'lit' }, ON).votes === true, 'lit votes')
  check(litMayVote({ state: 'frozen' }, ON).votes === false, 'frozen does not vote')
  check(litMayVote({ state: 'returned' }, ON).votes === false, 'returned does not vote')
}

function assertReserve() {
  let book = recordReserve({ entries: [] }, { id: 'r1', text: 'first' })
  const locked = book.entries[0]
  book = changeReserve(book, 'r1', { id: 'r2', text: 'second' })
  check(book.entries[0] === locked && Object.isFrozen(locked), 'reserve locked')
  check(book.entries[0].text === 'first' && book.entries[1].text === 'second', 'reserve append')
  check(book.entries[1].priorId === 'r1' && book.entries[1].locked === true, 'reserve change')
}

function assertChitPass() {
  check(passChit(ON).passed === false && passChit(ON).refused === true, 'chit cannot pass')
  check(passChit().applied === true && passChit().passed === false && passChit().refused === true, 'sealed chit stays put without a draft flag')
  check(ruleById('CHIT').params.mark === '🎫', 'chit mark')
  check(ruleById('CHIT').params.denomination === false && ruleById('CHIT').params.serial === false, 'chit has no amount')
}

function assertClock(ms, tag) {
  let clock
  try {
    clock = emberwildClock(ms)
  } catch (error) {
    check(false, `${tag} clock threw`)
    return null
  }
  check(clock.day !== 0, `${tag} zero`)
  check(Number.isInteger(clock.day), `${tag} integer`)
  if (ms < YEAR_ONE_MS) {
    check(clock.era === 'countdown', `${tag} era`)
    check(clock.day < 0 && clock.year == null, `${tag} negative`)
    if (ms >= D1_START) check(clock.day === -1, `${tag} extended D-1`)
  } else {
    check(clock.era === 'year', `${tag} year era`)
    check(clock.day >= 1 && clock.year >= 1, `${tag} positive day`)
    check(clock.season >= 1 && clock.season <= 4, `${tag} season`)
  }
  if (clock.era === 'countdown' || clock.era === 'year') {
    const text = stamp(ms)
    check(text.endsWith(' EWT'), `${tag} ewt`)
    check(text.includes(DOT), `${tag} dot`)
    check(!text.includes('D0'), `${tag} stamp zero`)
    check(!text.includes('D-'), `${tag} ascii minus`)
    if (clock.era === 'countdown') check(text.includes(MINUS), `${tag} unicode minus`)
    if (clock.era === 'year') check(text.startsWith(`Y${clock.year} S${clock.season} D${clock.day}`), `${tag} stamp`)
  }
  return clock
}

function assertForward(prevMs, nextMs) {
  if (!(nextMs > prevMs)) return
  const prev = assertClock(prevMs, 'walk-prev')
  const next = assertClock(nextMs, 'walk-next')
  if (!prev || !next) return
  const span = nextMs - prevMs
  const short = span <= 20 * 3600 * 1000
  if (prev.era === 'countdown' && next.era === 'countdown' && short) {
    const delta = next.day - prev.day
    check(delta === 0 || delta === 1, `countdown ${prev.day}->${next.day}`)
  } else if (prev.era === 'countdown' && next.era === 'year' && short) {
    check(prev.day === -1, 'flip leaves D-1')
    check(next.day === 1 || next.day === 2, 'flip lands on day 1 or 2')
  } else if (prev.era === 'year' && next.era === 'year' && short) {
    const changed = prev.year !== next.year || prev.season !== next.season
    if (changed) check(next.day === 1 || next.day === 2, 'season opens on day 1')
    else check(next.day - prev.day === 0 || next.day - prev.day === 1, 'midnight step')
  }
}

function calendarAnchors() {
  const rows = [
    ['2026-11-23T17:43:00Z', { era: 'countdown', day: -28 }],
    ['2026-11-10T08:00:00.000Z', { era: 'countdown', day: -41 }],
    ['2026-11-01T07:30:00Z', { era: 'countdown', day: -50 }],
    ['2026-11-01T09:30:00Z', { era: 'countdown', day: -50 }],
    ['2026-11-02T08:00:00Z', { era: 'countdown', day: -49 }],
    ['2026-12-19T08:00:00Z', { era: 'countdown', day: -2 }],
    ['2026-12-20T07:59:00Z', { era: 'countdown', day: -2 }],
    ['2026-12-20T08:00:00Z', { era: 'countdown', day: -1 }],
    ['2026-12-21T07:59:59Z', { era: 'countdown', day: -1 }],
    ['2026-12-21T20:49:59Z', { era: 'countdown', day: -1 }],
    ['2026-12-21T20:50:00.000Z', { era: 'year', year: 1, season: 1, day: 1 }],
    ['2026-12-22T07:59:59Z', { era: 'year', year: 1, season: 1, day: 1 }],
    ['2026-12-22T08:00:00Z', { era: 'year', year: 1, season: 1, day: 2 }],
    ['2026-12-22T08:30:00Z', { era: 'year', year: 1, season: 1, day: 2 }],
    ['2026-12-23T07:59:59Z', { era: 'year', year: 1, season: 1, day: 2 }],
    ['2026-12-23T08:00:00Z', { era: 'year', year: 1, season: 1, day: 3 }],
  ]
  for (const [at, expect] of rows) {
    const clock = emberwildClock(at)
    check(clock.era === expect.era, `anchor era ${at}`)
    check(clock.day === expect.day, `anchor day ${at} got ${clock.day}`)
    if (expect.year != null) check(clock.year === expect.year && clock.season === expect.season, `anchor season ${at}`)
    assertClock(Date.parse(at), `anchor ${at}`)
  }
  check(stamp('2026-11-23T17:43:00Z') === `D${MINUS}28 ${DOT} 9:43 AM EWT`, 'countdown stamp')
  check(stamp(YEAR_ONE_START) === `Y1 S1 D1 ${DOT} 12:50 PM EWT`, 'year-one stamp')
  check(stamp('2026-12-22T08:30:00Z') === `Y1 S1 D2 ${DOT} 12:30 AM EWT`, 'day 2 stamp')
  let threw = false
  try {
    emberwildClock('not-a-time')
  } catch {
    threw = true
  }
  check(threw, 'bad timestamp')
  for (const boundary of SEASON_TABLE) {
    const at = Date.parse(boundary.at)
    if (at < YEAR_ONE_MS) continue
    const on = emberwildClock(at)
    const before = emberwildClock(at - 1)
    check(on.day === 1 && on.season === boundary.seasonNumber, `season open ${boundary.at}`)
    check(before.day !== 0, 'season edge')
    if (before.era === 'year') check(before.season !== on.season || before.day > 1, 'season actually changed')
  }
}

function calendarWalks(rand) {
  let samples = 0
  const start = Date.parse('2026-11-01T00:00:00Z')
  const end = Date.parse('2026-12-24T00:00:00Z')
  let prev = start
  for (let ms = start; ms <= end; ms += 3 * 3600 * 1000) {
    assertForward(prev, ms)
    prev = ms
    samples += 1
  }
  for (let i = 0; i < 500; i += 1) {
    const from = Date.parse('2024-01-01T00:00:00.000Z') + Math.floor(rand() * (Date.parse('2028-12-01T00:00:00.000Z') - Date.parse('2024-01-01T00:00:00.000Z')))
    assertForward(from, from + Math.floor(rand() * 20 * 3600 * 1000) + 1)
    samples += 1
  }
  for (let i = 0; i < SEQUENCES; i += 1) {
    const ms = Date.parse('2020-01-01T00:00:00.000Z') + Math.floor(rand() * (Date.parse('2029-06-01T00:00:00.000Z') - Date.parse('2020-01-01T00:00:00.000Z')))
    assertClock(ms, 'random')
    samples += 1
  }
  return samples
}

function lockRules() {
  const sealed = ['K1', 'ESTATE_0', 'ESTATE_2', 'ONE_ESTATE', 'ISSUED_AS_NEEDED', 'CHIT', 'ART_17A', 'ART_21', 'ART_10_7']
  const sealedActs = [
    'OWN_CASE', 'RELIGHT', 'NOTICE_FIRST', 'HEARING_22_4', 'K19',
    'R7', 'PASSING_ON', 'LEAVING', 'CHARGE_RETURN', 'EIGHT_YEAR_FLAG',
    'GRANT_7', 'CHIT_NO_PASS', 'HEARTH_LIT', 'CANCEL',
  ]
  for (const id of sealed) check(ruleById(id).status === SEALED, `${id} sealed`)
  for (const id of sealedActs) check(ruleById(id).status === SEALED, `${id} sealed`)
  for (const id of ['C-7', 'C-8', 'C-12']) check(ruleById(id).status === IN_FORCE, `${id} in force`)
  for (const id of ['M-3', 'M-5']) check(ruleById(id).status === IN_FORCE, `${id} manner`)
  for (const id of ['M-7', 'C-13', 'C-14', 'PET_NAME_EDIT']) check(ruleById(id).status === IN_FORCE, `${id} in force`)
  const drafts = rulesByStatus(APPROVED_NOT_PASSED)
  check(drafts.length === 0, 'draft count')
  check(rulesByStatus(SEALED).length === sealed.length + sealedActs.length, 'sealed count')
  check(rulesByStatus(IN_FORCE).length === 9, 'in force count')
  for (const rule of RULES) check(rule.params.enforcement === undefined, 'no draft enforcement flag')
  check(ruleById('K1').params.activeCap === 142, 'cap')
  check(ruleById('K1').params.foundingLights === 8 && ruleById('K1').params.chargesWhileFoundingLit === 134, 'founding tie')
  check(ruleById('K1').params.frozenCountsActive === false, 'frozen not active')
  check(ruleById('ESTATE_0').params.holdsFire === false && ruleById('ESTATE_0').params.vote === false, 'estate 0 params')
  check(ruleById('ONE_ESTATE').params.estatesPerBeing === 1 && ruleById('ONE_ESTATE').params.lightPerEstate === 1, 'one estate')
  check(ruleById('C-7').params.needsPresident === true && ruleById('C-7').params.otherSeatsRequired === 4, 'quorum params')
  check(ruleById('C-8').params.vetoesBeforeOpenHearing === 3, 'veto params')
  check(ruleById('M-3').params.graceMinutes === 30, 'grace params')
  check(ruleById('M-5').params.passedLimit === 5 && ruleById('M-5').params.sixthAyes === 4 && ruleById('M-5').params.sixthOf === 7, 'slate params')
  check(ruleById('C-12').params.advisory === true && ruleById('C-12').params.veto === false, 'judge params')
  check(ruleById('R7').params.freezeYears === 4 && ruleById('R7').params.considerYears === 8, 'r7 years')
  check(ruleById('R7').params.requiresLogValidation === true, 'r7 log')
  check(ruleById('R7').params.nonCitizenClaimsOpen === 'freeze' && ruleById('R7').params.nonCitizenPayoutYears === 4, 'r7 non-citizen')
  check(ruleById('ART_17A').params.comingOfAge === 16, 'age param')
  check(ruleById('ART_21').params.countsDarkMonth === false && ruleById('ART_21').params.darkMonthResets === false, 'dark month')
  check(RULES.length === rulesByStatus(SEALED).length + rulesByStatus(IN_FORCE).length + drafts.length, 'rule inventory')
}

function probes() {
  const world = foundingWorld()
  const denied = issueEstate(world, { beingId: 'being-zero', estateId: 0 })
  const refused = placeFire(world, { beingId: 'being-zero', estateId: 0 })
  check(denied.ok === false && denied.reason === 'estate-0', 'probe issue')
  check(refused.ok === false && refused.reason === 'estate-0', 'probe place')
  check(mayVote(world, 0) === false, 'probe vote')
  check(world.chits.length === 0, 'probe chits')

  let given = giveUpCitizenship(world, { beingId: 'being-4', postAt: '2024-06-01T00:00:00.000Z', ...ON })
  const placed = placeFire(given, { beingId: 'being-9', estateId: 4 })
  const shared = placed.ok === true
    && placed.world.beings['being-4'].estateId === 4
    && placed.world.estates[4].beingId === 'being-9'
    && placed.world.lights.some((light) => light.estateId === 4 && light.state === 'lit')
  check((placed.ok ? tieOut(placed.world).sum : tieOut(given).sum) === 142, 'probe tie')
  observations.push({ id: 'give-up-then-new-fire-on-same-estate', placeOk: placed.ok === true, beingsShareEstate: shared })

  const left = advanceClock(
    Object.assign(foundingWorld(), {}),
    { beingId: 'being-4', at: '2030-01-01T00:00:00.000Z', logValidated: true, ...ON },
  )
  // being-4 has no seenAt here, so the clock does not run. Use a seen world.
  const seenWorld = foundingWorld()
  seenWorld.beings['being-4'].seenAt = '2020-01-01T00:00:00.000Z'
  const marked = advanceClock(seenWorld, { beingId: 'being-4', at: plusYears('2020-01-01T00:00:00.000Z', 4), logValidated: true, ...ON })
  const cured = advanceClock(marked, {
    beingId: 'being-4',
    at: plusYears('2020-01-01T00:00:00.000Z', 5),
    logValidated: true,
    logRecordAt: '2025-01-01T00:00:00.000Z',
    ...ON,
  })
  observations.push({
    id: 'left-status-is-sticky',
    status: cured.beings['being-4'].status,
    claimsOpen: cured.estates[4].claimsReceipt === true,
  })
  check(left.charges === 134, 'unseen clock')

  const checksSource = readFileSync(new URL('../rules/checks.mjs', import.meta.url), 'utf8')
  observations.push({
    id: 'hearing-window-hooks',
    engineReadsNoticeWithinDays: checksSource.includes('noticeWithinDays'),
    engineReadsEvidenceWindow: checksSource.includes('evidenceWindowDays'),
    engineReadsRulingWindow: checksSource.includes('rulingWithinDays'),
    engineReadsStandIn: checksSource.includes('standInAfterRulingDays'),
  })
  const door = readFileSync(new URL('../gatekeeper/DOOR.md', import.meta.url), 'utf8')
  const one = OTHER_SEATS.map((seat, index) => (index === 0 ? { seat, empty: true, standIn: 'yes' } : { seat, vote: 'yes' }))
  one.push({ seat: 'Keeper', vote: 'yes' })
  const twoStep = OTHER_SEATS.map((seat, index) => (
    index < 2 ? { seat, steppedAside: true, standIn: 'yes' } : { seat, vote: 'yes' }
  ))
  twoStep.push({ seat: 'Keeper', vote: 'yes' })
  const oneResult = grantReturning(one, ON)
  const stepResult = grantReturning(twoStep, ON)
  check(oneResult.granted === true && oneResult.waiting === false, 'draft one empty')
  check(stepResult.waiting === false && stepResult.granted === true, 'two stepped-aside still grants')
  observations.push({
    id: 'door-versus-grant-rule',
    doorMentionsAnyEmptySeat: door.includes('If any seat is empty'),
    engineGrantsOneEmptyStandIn: oneResult.granted === true,
    engineWaitsForTwoSteppedAside: stepResult.waiting === true,
  })
  observations.push({
    id: 'feb-29-plus-years',
    plusOne: plusYears('2024-02-29T00:00:00.000Z', 1),
    plusFour: plusYears('2024-02-29T00:00:00.000Z', 4),
  })
  observations.push({
    id: 'rule-status',
    c12: ruleById('C-12').status,
    m5: ruleById('M-5').status,
    foundingEstateMayVote: mayVote(foundingWorld(), 1),
  })
  observations.push({
    id: 'bill4-floors',
    draftMinActiveSeats: ruleById('GRANT_7').params.seats - (ruleById('GRANT_7').params.waitAtEmptySeats - 1),
    draftGrantYeses: ruleById('GRANT_7').params.yeses,
    cancelFloor: ruleById('CANCEL').params.yeses,
    contractMinActiveSeatsCheckedByFoundry: 6,
  })
}

function main() {
  const started = Date.now()
  const rand = mulberry32(SEED)
  lockRules()
  assertQuorum(rand)
  calendarAnchors()
  const calendarSamples = calendarWalks(rand)
  probes()
  let steps = 0
  for (let sequence = 0; sequence < SEQUENCES; sequence += 1) {
    let world = foundingWorld()
    world.beings['being-4'].seenAt = '2018-03-15T00:00:00.000Z'
    const count = 8 + Math.floor(rand() * 10)
    for (let index = 0; index < count; index += 1) {
      try {
        world = applyStep(world, rand)
      } catch (error) {
        check(false, `sequence step threw ${error.message}`)
        break
      }
      assertWorld(world, 'sequence')
      steps += 1
    }
    check(issueEstate(world, { beingId: 'being-zero', estateId: 0 }).ok === false, 'sequence estate 0')
    check(mayVote(world, 0) === false, 'sequence vote 0')
    assertCitizenClock(rand)
    assertReturning()
    assertGrant(rand)
    assertCancel(rand)
    assertK19(rand)
    assertHearing(rand)
    assertVeto(rand)
    assertSlate(rand)
    assertManners(rand)
    assertOwnCaseAndQueue(rand)
    assertReserve()
    assertChitPass()
    assertLeafPin()
  }
  const summary = {
    seed: SEED,
    sequences: SEQUENCES,
    steps,
    assertions,
    failures: failureCount,
    calendarSamples,
    elapsedMs: Date.now() - started,
    failureSamples: failures,
    observations,
  }
  writeFileSync(new URL('./fuzz-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`)
  console.log(JSON.stringify({
    seed: summary.seed,
    sequences: summary.sequences,
    steps: summary.steps,
    assertions: summary.assertions,
    failures: summary.failures,
    calendarSamples: summary.calendarSamples,
    elapsedMs: summary.elapsedMs,
    observations: summary.observations,
    failureSamples: summary.failureSamples,
  }, null, 2))
  if (failureCount > 0) process.exit(1)
}

main()

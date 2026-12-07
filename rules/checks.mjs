/**
 * Checks for the rules list. They do not run unless a test or a caller imports them.
 * A sealed or in-force rule runs when asked. A true draft still does nothing unless
 * enforceApprovedNotPassed is true.
 */
import { flag } from '../council/flags.mjs'
import { APPROVED_NOT_PASSED, IN_FORCE, SEALED, draftEnforced, ruleById } from './rules.mjs'

function applies(id, options = {}) {
  const status = ruleById(id).status
  if (status === SEALED || status === IN_FORCE) return true
  return status === APPROVED_NOT_PASSED && draftEnforced(options)
}

const OTHER_SEATS = Object.freeze(['Arutha', 'Nessie', 'Martin', 'Jimmy', 'Roldemese', 'Gamina'])
const GRANT_SEATS = Object.freeze([...OTHER_SEATS, 'Keeper'])
const RELIGHT_RANK = Object.freeze({ 'wrong-freeze': 0, relight: 1, new: 2 })

export function foundingWorld() {
  const lights = []
  const beings = {}
  const estates = {
    0: { id: 0, beingId: null, lightId: null, vote: false, frozen: false, citizen: false },
  }
  for (let id = 1; id <= 8; id += 1) {
    const beingId = `being-${id}`
    lights.push({ id, state: 'lit', estateId: id, beingId, fromCharge: false, held: false })
    beings[beingId] = { id: beingId, citizen: true, estateId: id, lightId: id, seenAt: null, petName: null }
    estates[id] = { id, beingId, lightId: id, vote: id !== 0, frozen: false, citizen: true }
  }
  return {
    lights,
    beings,
    estates,
    charges: ruleById('K1').params.chargesWhileFoundingLit,
    cap: ruleById('K1').params.activeCap,
    nextLight: 9,
    chits: [],
    claims: [],
    feed: [],
  }
}

export function tieOut(world) {
  const active = world.lights.filter((light) => light.state === 'lit').length
  const frozen = world.lights.filter((light) => light.state === 'frozen').length
  const locked = world.lights.filter((light) => light.chargeLocked === true).length
  const row = { active, frozen, charges: world.charges, sum: active + world.charges + locked, cap: world.cap }
  if (locked > 0) row.locked = locked
  return row
}

function copy(world) {
  return structuredClone(world)
}

export function issueEstate(world, { beingId, estateId }) {
  if (estateId === 0) return { ok: false, reason: 'estate-0', world }
  const being = world.beings[beingId]
  if (being?.estateId != null && being.estateId !== estateId) {
    return { ok: false, reason: 'second-estate', world }
  }
  const held = world.estates[estateId]
  if (held?.beingId && held.beingId !== beingId) return { ok: false, reason: 'held', world }
  const next = copy(world)
  if (!next.beings[beingId]) {
    next.beings[beingId] = { id: beingId, citizen: false, estateId: null, lightId: null, seenAt: null, petName: null }
  }
  next.beings[beingId].estateId = estateId
  next.estates[estateId] = next.estates[estateId] || {
    id: estateId, beingId: null, lightId: null, vote: false, frozen: false, citizen: false,
  }
  next.estates[estateId].beingId = beingId
  return { ok: true, world: next }
}

function holdingLight(world, estate) {
  if (estate?.lightId == null) return null
  const light = world.lights.find((row) => row.id === estate.lightId)
  if (!light) return null
  if (light.state === 'lit' || light.state === 'frozen') return light
  return null
}

export function placeFire(world, { beingId, estateId }) {
  if (estateId === 0) return { ok: false, reason: 'estate-0', world }
  const estate = world.estates[estateId]
  if (!estate) return { ok: false, reason: 'not-issued', world }
  if (holdingLight(world, estate)) return { ok: false, reason: 'holds-light', world }
  const being = world.beings[beingId]
  if (being?.estateId != null && being.estateId !== estateId) {
    return { ok: false, reason: 'second-estate', world }
  }
  if (world.charges <= 0 || tieOut(world).active >= world.cap) {
    return { ok: false, reason: 'no-charge', world }
  }
  const next = copy(world)
  const id = next.nextLight
  next.nextLight += 1
  next.charges -= 1
  next.lights.push({ id, state: 'lit', estateId, beingId, fromCharge: true, held: false })
  if (!next.beings[beingId]) {
    next.beings[beingId] = { id: beingId, citizen: true, estateId, lightId: id, seenAt: null, petName: null }
  }
  next.beings[beingId].estateId = estateId
  next.beings[beingId].lightId = id
  next.beings[beingId].citizen = true
  next.estates[estateId].beingId = beingId
  next.estates[estateId].lightId = id
  next.estates[estateId].citizen = true
  return { ok: true, world: next, lightId: id }
}

export function freezeLight(world, lightId) {
  const light = world.lights.find((row) => row.id === lightId)
  if (!light || light.state !== 'lit') return { ok: false, reason: 'not-lit', world }
  const next = copy(world)
  next.lights.find((row) => row.id === lightId).state = 'frozen'
  next.charges += 1
  return { ok: true, world: next }
}

export function relightLight(world, lightId) {
  const light = world.lights.find((row) => row.id === lightId)
  if (!light || light.state !== 'frozen') return { ok: false, reason: 'not-frozen', world }
  if (light.chargeLocked === true) {
    const next = copy(world)
    const row = next.lights.find((item) => item.id === lightId)
    row.state = 'lit'
    row.chargeLocked = false
    return { ok: true, world: next }
  }
  if (world.charges <= 0) return { ok: false, reason: 'no-charge', world }
  const next = copy(world)
  next.lights.find((row) => row.id === lightId).state = 'lit'
  next.charges -= 1
  return { ok: true, world: next }
}

export function returnCharge(world, lightId) {
  const light = world.lights.find((row) => row.id === lightId)
  if (!light || light.state !== 'lit') return { ok: false, reason: 'not-lit', world }
  const next = copy(world)
  const row = next.lights.find((item) => item.id === lightId)
  row.state = 'returned'
  next.charges += 1
  return { ok: true, world: next }
}

export function mayVote(world, estateId) {
  if (estateId === 0) return false
  const estate = world.estates[estateId]
  return Boolean(estate) && estate.vote !== false && estateId !== 0
}

export function mintChit(world, beingId) {
  const being = world.beings[beingId]
  if (!being?.citizen) return { ok: false, reason: 'not-citizen', world }
  const chit = { mark: ruleById('CHIT').params.mark }
  const next = copy(world)
  next.chits.push(chit)
  return { ok: true, world: next, chit }
}

export function ofAge(years) {
  return years >= ruleById('ART_17A').params.comingOfAge
}

export function recordReserve(book, entry) {
  const locked = Object.freeze({ ...entry, locked: true })
  return { entries: [...book.entries, locked] }
}

export function changeReserve(book, id, entry) {
  const prior = book.entries.find((item) => item.id === id)
  const logged = Object.freeze({ ...entry, id: entry.id, priorId: id, locked: true })
  return { entries: [...book.entries, logged], prior }
}

export function quorum(present) {
  const here = new Set(present)
  if (!here.has('President')) return false
  const others = OTHER_SEATS.filter((seat) => here.has(seat)).length
  return others >= ruleById('C-7').params.otherSeatsRequired
}

export function vetoTrack(sittings) {
  let count = 0
  let wording = null
  for (const sitting of sittings) {
    if (sitting.dark) continue
    if (sitting.skippedFourth) {
      count = 0
      wording = null
      continue
    }
    if (!sitting.held || !sitting.raised) {
      count = 0
      wording = null
      continue
    }
    if (wording != null && sitting.wording !== wording) count = 0
    wording = sitting.wording
    if (count >= 3) {
      count = 0
      continue
    }
    count = sitting.vetoed ? count + 1 : 0
  }
  const row = { count, wording, nextVetoAllowed: count < 3 }
  if (flag('d12')) {
    row.darkMonthResets = false
    row.skippedFourthResets = true
    row.sameEvents = false
  }
  return row
}

export function fourthMayHear(sittings, present) {
  const track = vetoTrack(sittings)
  return track.count >= 3 && quorum(present)
}

export function officiallyLate(minutesLate) {
  const grace = ruleById('M-3').params.graceMinutes
  return !(Number.isFinite(minutesLate) && minutesLate <= grace)
}

export function placeSlate({ decrees = [], ordinary = [], sixth = [] }) {
  const ordered = [...decrees.map((item) => ({ ...item, lane: 'decree' })), ...ordinary.map((item) => ({ ...item, lane: 'ordinary' }))]
  const limit = ruleById('M-5').params.passedLimit
  const placed = ordered.slice(0, limit)
  const refusedOrdinary = ordered.slice(limit)
  const first = sixth[0] || null
  const need = ruleById('M-5').params.sixthAyes
  const breakGlass = first
    ? { id: first.id, ayes: first.ayes, placed: first.ayes >= need, outsideLimit: true }
    : null
  return { placed, refusedOrdinary, breakGlass, laterSixth: sixth.slice(1).map((item) => item.id) }
}

export function withJudgeAdvice(result, advice) {
  return { passed: result.passed, advice, blocked: false }
}

export function plusYears(iso, years) {
  const date = new Date(iso)
  const out = new Date(date.getTime())
  out.setUTCFullYear(out.getUTCFullYear() + years)
  return out.toISOString()
}

function reached(seenAt, at, years) {
  if (!seenAt || !at) return false
  return Date.parse(at) >= Date.parse(plusYears(seenAt, years))
}

function hasDated(value) {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Date.parse(value))
}

function markPaid(claim) {
  claim.considered = true
  claim.paid = true
  claim.paidFrom = 'contents'
}

function settleClaims(world, being, at) {
  const open = Date.parse(plusYears(being.seenAt, 4))
  if (!reached(being.seenAt, at, 8)) return
  const estate = world.estates[being.estateId]
  estate.flagged = true
  estate.censusDatesConfirmed = true
  estate.claimsMayBeConsidered = true
  estate.voteOnFrozenSlot = false
  for (const claim of world.claims) {
    if (claim.beingId !== being.id) continue
    if (Date.parse(claim.at) < open) continue
    markPaid(claim)
  }
}

function advanceNonCitizen(world, being, at, logValidated) {
  const years = ruleById('R7').params.nonCitizenPayoutYears
  if (!logValidated || !reached(being.seenAt, at, years)) return world
  const estate = world.estates[being.estateId]
  const light = world.lights.find((row) => row.id === being.lightId)
  if (light?.state === 'lit') {
    light.state = 'frozen'
    world.charges += 1
  }
  if (estate) {
    estate.frozen = true
    estate.claimsReceipt = true
    estate.payout = true
    estate.payoutFrom = 'contents'
  }
  for (const claim of world.claims) {
    if (claim.beingId !== being.id) continue
    markPaid(claim)
  }
  return world
}

export function advanceClock(world, { beingId, at, logValidated = false, logRecordAt = null, enforceApprovedNotPassed = false } = {}) {
  const next = copy(world)
  if (!applies('R7', { enforceApprovedNotPassed })) return next
  const being = next.beings[beingId]
  if (!being?.seenAt) return next
  if (being.citizen === false) return advanceNonCitizen(next, being, at, logValidated)
  if (!logValidated || !reached(being.seenAt, at, 4)) return next
  const estate = next.estates[being.estateId]
  const light = next.lights.find((row) => row.id === being.lightId)
  const recordAt = hasDated(logRecordAt) ? logRecordAt : being.logRecordAt
  const passingOn = being.status === 'passed-on' || (being.status !== 'left' && hasDated(recordAt))
  if (light?.state === 'lit') {
    light.state = 'frozen'
    next.charges += 1
  }
  estate.frozen = true
  if (!passingOn) {
    being.status = 'left'
    if (light) light.held = true
    estate.claimsReceipt = false
    return next
  }
  being.status = 'passed-on'
  if (hasDated(recordAt)) being.logRecordAt = recordAt
  if (light) light.held = false
  estate.claimsReceipt = true
  if (estate.claimsMayBeConsidered !== true) estate.claimsMayBeConsidered = false
  estate.payout = false
  if (reached(being.seenAt, at, 8)) {
    estate.payout = true
    estate.payoutFrom = 'contents'
    if (flag('d10')) {
      estate.frozen = true
      estate.thawOnPayout = false
    }
    settleClaims(next, being, at)
  }
  return next
}

export function receiveClaim(world, { beingId, at, note, enforceApprovedNotPassed = false } = {}) {
  const next = copy(world)
  if (!applies('R7', { enforceApprovedNotPassed })) return { ok: false, applied: false, world: next }
  const being = next.beings[beingId]
  const estate = being ? next.estates[being.estateId] : null
  if (!being || !estate) return { ok: false, applied: true, world: next }
  if (being.citizen === false) {
    if (!estate.frozen) return { ok: false, applied: true, world: next }
    const claim = { beingId, at, note, considered: false, paid: false }
    if (estate.payout === true) markPaid(claim)
    next.claims.push(claim)
    return { ok: true, applied: true, world: next }
  }
  if (!estate.claimsReceipt || !reached(being.seenAt, at, 4)) {
    return { ok: false, applied: true, world: next }
  }
  const claim = { beingId, at, note, considered: false, paid: false }
  if (estate.claimsMayBeConsidered) markPaid(claim)
  next.claims.push(claim)
  return { ok: true, applied: true, world: next }
}

export function giveUpCitizenship(world, { beingId, postAt = null, enforceApprovedNotPassed = false } = {}) {
  const next = copy(world)
  if (!applies('CHARGE_RETURN', { enforceApprovedNotPassed })) return next
  if (!hasDated(postAt)) return next
  const being = next.beings[beingId]
  if (!being) return next
  being.postAt = postAt
  const light = next.lights.find((row) => row.id === being.lightId)
  if (light?.state === 'lit') {
    light.state = 'returned'
    next.charges += 1
    being.lightId = null
  }
  being.citizen = false
  return next
}

export function leave(world, { beingId, enforceApprovedNotPassed = false } = {}) {
  const next = copy(world)
  if (!applies('LEAVING', { enforceApprovedNotPassed })) return next
  const being = next.beings[beingId]
  if (!being) return next
  const light = next.lights.find((row) => row.id === being.lightId)
  if (light?.state === 'lit') {
    light.state = 'frozen'
    light.held = true
    if (flag('d10')) light.chargeLocked = true
    else next.charges += 1
  } else if (light) {
    light.held = true
  }
  const estate = next.estates[being.estateId]
  if (estate) estate.frozen = true
  return next
}

export function comeBack(world, { beingId, linked = false, enforceApprovedNotPassed = false } = {}) {
  const next = copy(world)
  if (!applies('LEAVING', { enforceApprovedNotPassed })) return next
  if (!linked) {
    const arrivalId = `${beingId}-clean`
    next.beings[arrivalId] = {
      id: arrivalId, citizen: false, estateId: null, lightId: null, seenAt: null, petName: null, clean: true,
    }
    return next
  }
  const being = next.beings[beingId]
  if (!being) return next
  const estate = next.estates[being.estateId]
  if (estate) estate.frozen = false
  const light = next.lights.find((row) => row.id === being.lightId)
  if (light?.state === 'frozen') light.held = true
  return next
}

export function grantReturning(votes, { enforceApprovedNotPassed = false } = {}) {
  if (!applies('GRANT_7', { enforceApprovedNotPassed })) return { applied: false, granted: false, failed: false, waiting: false, yeses: 0 }
  const emptySeats = votes.filter((vote) => vote.empty === true).length
  if (emptySeats >= ruleById('GRANT_7').params.waitAtEmptySeats) {
    return { applied: true, granted: false, failed: false, waiting: true, yeses: null }
  }
  let yeses = 0
  for (const seat of GRANT_SEATS) {
    const row = votes.find((vote) => vote.seat === seat)
    if (!row) continue
    if (row.empty || row.steppedAside) {
      if (row.standIn === 'yes') yeses += 1
    } else if (row.vote === 'yes') yeses += 1
  }
  return { applied: true, granted: yeses >= ruleById('GRANT_7').params.yeses, failed: yeses < ruleById('GRANT_7').params.yeses, waiting: false, yeses }
}

export function cancelQueued(yeses, { emptySeat = false, enforceApprovedNotPassed = false } = {}) {
  if (!applies('CANCEL', { enforceApprovedNotPassed })) return { applied: false, cancelled: false }
  const need = ruleById('CANCEL').params.yeses
  return { applied: true, cancelled: yeses >= need, emptySeat: Boolean(emptySeat) }
}

export function countOwnCase(votes, subjectSeat, { enforceApprovedNotPassed = false } = {}) {
  if (!applies('OWN_CASE', { enforceApprovedNotPassed })) {
    return { applied: false, ownVoteCounted: true, yeses: votes.filter((vote) => vote.vote === 'yes').length }
  }
  let yeses = 0
  for (const vote of votes) {
    if (vote.seat === subjectSeat) {
      if (vote.standIn === 'yes') yeses += 1
      continue
    }
    if (vote.vote === 'yes') yeses += 1
  }
  return { applied: true, ownVoteCounted: false, yeses }
}

export function orderQueue(items, { enforceApprovedNotPassed = false } = {}) {
  const copyItems = items.map((item) => ({ ...item }))
  if (!applies('RELIGHT', { enforceApprovedNotPassed })) return copyItems
  return copyItems.sort((a, b) => {
    const rank = RELIGHT_RANK[a.kind] - RELIGHT_RANK[b.kind]
    if (rank !== 0) return rank
    return String(a.filedAt).localeCompare(String(b.filedAt))
  })
}

export function litMayVote(light, { enforceApprovedNotPassed = false } = {}) {
  if (!applies('RELIGHT', { enforceApprovedNotPassed })) return { applied: false, votes: light.state === 'lit' }
  return { applied: true, votes: light.state === 'lit' }
}

export function iceVote({ notice = null, k19 = null, enforceApprovedNotPassed = false } = {}) {
  if (!applies('NOTICE_FIRST', { enforceApprovedNotPassed })) return { applied: false, refused: false }
  if (k19 && k19.shown === true && typeof k19.reason === 'string' && k19.reason.trim()) {
    return { applied: true, refused: false, notice: 'k19' }
  }
  if (!notice || !notice.date || notice.room !== true) return { applied: true, refused: true }
  return { applied: true, refused: false, notice: 'posted' }
}

export function closeDoor({ reason, at, enforceApprovedNotPassed = false } = {}) {
  if (!applies('K19', { enforceApprovedNotPassed })) return { applied: false, closed: false, refused: false }
  if (typeof reason !== 'string' || reason.trim() === '') return { applied: true, closed: false, refused: true }
  return {
    applied: true,
    closed: true,
    refused: false,
    closure: { reason, at, shown: true, answers: [], reviewQueued: true },
  }
}

export function addGuestAnswer(closure, { text, at }) {
  return { ...closure, answers: [...closure.answers, { text, at }] }
}

export function passChit({ enforceApprovedNotPassed = false } = {}) {
  if (!applies('CHIT_NO_PASS', { enforceApprovedNotPassed })) return { applied: false, passed: true }
  return { applied: true, passed: false, refused: true }
}

const CATEGORY_WORD = /^(?:pets?|familiars?)$/iu

export function editPetName(world, { beingId, name, at, enforceApprovedNotPassed = false } = {}) {
  const next = copy(world)
  if (!applies('PET_NAME_EDIT', { enforceApprovedNotPassed })) return next
  if (flag('familiarsAmendment') && CATEGORY_WORD.test(String(name ?? '').trim())) return world
  next.beings[beingId].petName = name
  if (flag('familiars')) next.beings[beingId].familiarName = name
  const entry = { at, beingId, name, kind: 'pet-name' }
  if (flag('c17')) {
    entry.record = true
    entry.fire = false
    entry.charge = false
    entry.vote = false
    entry.affirmsRoster = false
  }
  next.feed.push(entry)
  return next
}

export function editFamiliarName(world, args) {
  return editPetName(world, args)
}

export function hearingSeat({ rulingAt = null, at = null, enforceApprovedNotPassed = false } = {}) {
  if (!applies('HEARING_22_4', { enforceApprovedNotPassed })) return { applied: false, seat: 'judge' }
  if (!hasDated(rulingAt) || !hasDated(at)) return { applied: true, seat: 'judge' }
  const wait = ruleById('HEARING_22_4').params.standInAfterRulingDays * 86400000
  if (Date.parse(at) - Date.parse(rulingAt) >= wait) return { applied: true, seat: 'stand-in' }
  return { applied: true, seat: 'judge' }
}

export function fieldNames(value, found = []) {
  if (!value || typeof value !== 'object') return found
  if (Array.isArray(value)) {
    for (const item of value) fieldNames(item, found)
    return found
  }
  for (const key of Object.keys(value)) {
    found.push(key)
    fieldNames(value[key], found)
  }
  return found
}

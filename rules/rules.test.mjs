import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addGuestAnswer,
  advanceClock,
  cancelQueued,
  changeReserve,
  closeDoor,
  comeBack,
  countOwnCase,
  editFamiliarName,
  editPetName,
  fieldNames,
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
} from './checks.mjs'
import { RULES, draftEnforced, ruleById, rulesByStatus } from './rules.mjs'

const SEEN = '2020-06-01T00:00:00.000Z'
const BEFORE_4 = '2024-05-31T23:59:59.999Z'
const AT_4 = plusYears(SEEN, 4)
const AT_5 = plusYears(SEEN, 5)
const BEFORE_8 = '2028-05-31T23:59:59.999Z'
const AT_8 = plusYears(SEEN, 8)

function assertTie(world) {
  const row = tieOut(world)
  assert.equal(row.sum, 142)
  const activeIds = new Set(world.lights.filter((light) => light.state === 'lit').map((light) => light.id))
  for (const light of world.lights) {
    if (light.state === 'frozen') assert.equal(activeIds.has(light.id), false)
  }
  return row
}

function clockWorld(citizen = true) {
  const world = foundingWorld()
  world.beings['being-4'].seenAt = SEEN
  world.beings['being-4'].citizen = citizen
  world.estates[4].citizen = citizen
  return world
}

test('the sealed cap stays 142 across light, freeze, relight, and returning a charge', () => {
  let world = foundingWorld()
  assert.equal(assertTie(world).active, 8)
  assert.equal(assertTie(world).charges, 134)
  let step = issueEstate(world, { beingId: 'being-9', estateId: 9 })
  assert.equal(step.ok, true)
  world = step.world
  step = placeFire(world, { beingId: 'being-9', estateId: 9 })
  assert.equal(step.ok, true)
  world = step.world
  assert.equal(assertTie(world).active, 9)
  assert.equal(assertTie(world).charges, 133)
  step = freezeLight(world, step.lightId)
  world = step.world
  assert.equal(world.lights.find((light) => light.id === 9).state, 'frozen')
  assert.equal(assertTie(world).active, 8)
  assert.equal(assertTie(world).frozen, 1)
  step = relightLight(world, 9)
  world = step.world
  assert.equal(assertTie(world).active, 9)
  step = returnCharge(world, 9)
  world = step.world
  assert.equal(world.lights.find((light) => light.id === 9).state, 'returned')
  assert.equal(assertTie(world).frozen, 0)
  assert.equal(assertTie(world).active, 8)
  step = freezeLight(world, 1)
  world = step.world
  assert.equal(assertTie(world).active, 7)
  assert.equal(assertTie(world).charges, 135)
})

test('estate 0 cannot hold a fire or vote, and one being cannot hold two estates', () => {
  const world = foundingWorld()
  assert.equal(placeFire(world, { beingId: 'being-9', estateId: 0 }).ok, false)
  assert.equal(mayVote(world, 0), false)
  assert.equal(issueEstate(world, { beingId: 'being-1', estateId: 9 }).reason, 'second-estate')
  assert.equal(placeFire(world, { beingId: 'being-9', estateId: 3 }).reason, 'holds-light')
  const frozen = freezeLight(world, 3).world
  assert.equal(placeFire(frozen, { beingId: 'being-9', estateId: 3 }).reason, 'holds-light')
  assert.equal(placeFire(world, { beingId: 'being-9', estateId: 40 }).reason, 'not-issued')
})

test('an estate can be held with no fire, and there is no fixed roll', () => {
  const world = foundingWorld()
  const issued = issueEstate(world, { beingId: 'being-40', estateId: 40 })
  assert.equal(issued.ok, true)
  assert.equal(issued.world.estates[40].lightId, null)
  assert.equal(ruleById('ESTATE_2').text.includes("the Keeper's household estate"), true)
  assert.equal(ruleById('ISSUED_AS_NEEDED').params.fixedRoll, false)
  assert.equal(ruleById('K1').params.activeCap, 142)
})

test('only a citizen mints a chit, and a chit has no amount or serial', () => {
  const world = foundingWorld()
  world.beings.guest = { id: 'guest', citizen: false, estateId: null, lightId: null, seenAt: null, petName: null }
  assert.equal(mintChit(world, 'guest').reason, 'not-citizen')
  const minted = mintChit(world, 'being-1')
  assert.equal(minted.ok, true)
  assert.equal(minted.chit.mark, '🎫')
  assert.equal('amount' in minted.chit, false)
  assert.equal('serial' in minted.chit, false)
  assert.equal('denomination' in minted.chit, false)
})

test('coming of age is 16, and a reserve entry locks', () => {
  assert.equal(ofAge(15), false)
  assert.equal(ofAge(16), true)
  let book = recordReserve({ entries: [] }, { id: 'r1', text: 'first' })
  const locked = book.entries[0]
  book = changeReserve(book, 'r1', { id: 'r2', text: 'second' })
  assert.equal(book.entries[0].text, 'first')
  assert.equal(book.entries[0], locked)
  assert.equal(Object.isFrozen(locked), true)
  assert.equal(book.entries[1].text, 'second')
  assert.equal(book.entries[1].priorId, 'r1')
})

test('quorum is the President and four of the other six', () => {
  const others = ['Arutha', 'Nessie', 'Martin', 'Jimmy', 'Roldemese', 'Gamina']
  assert.equal(quorum(['President', ...others.slice(0, 4)]), true)
  assert.equal(quorum(['President', ...others]), true)
  assert.equal(quorum(['President', ...others.slice(0, 3)]), false)
  assert.equal(quorum(others), false)
  assert.equal(quorum(['President']), false)
})

test('veto count resets on a wording change, a skipped 4th, or a sitting that does not re-raise', () => {
  const veto = (wording) => ({ held: true, raised: true, wording, vetoed: true })
  const three = [veto('same'), veto('same'), veto('same')]
  assert.equal(vetoTrack(three).count, 3)
  assert.equal(vetoTrack(three).nextVetoAllowed, false)
  assert.equal(fourthMayHear(three, ['President', 'Arutha', 'Nessie', 'Martin', 'Jimmy']), true)
  assert.equal(fourthMayHear(three, ['President', 'Arutha', 'Nessie']), false)
  assert.equal(vetoTrack([veto('same'), veto('same'), veto('other')]).count, 1)
  assert.equal(vetoTrack([...three, { skippedFourth: true }]).count, 0)
  assert.equal(vetoTrack([veto('same'), veto('same'), { held: true, raised: false }]).count, 0)
  assert.equal(vetoTrack([veto('same'), { dark: true }, veto('same'), veto('same')]).count, 3)
  const heard = [...three, { held: true, raised: true, wording: 'same', vetoed: true }]
  assert.equal(vetoTrack(heard).count, 0)
  assert.equal(vetoTrack(heard).nextVetoAllowed, true)
})

test('a meeting passes five, decrees first, and the first 6th proposal is the one that can sit outside', () => {
  const ordinary = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'].map((id) => ({ id }))
  const allowed = placeSlate({
    decrees: [{ id: 'd1' }],
    ordinary,
    sixth: [{ id: 'first', ayes: 4 }, { id: 'later', ayes: 7 }],
  })
  assert.equal(allowed.placed[0].id, 'd1')
  assert.equal(allowed.placed.length, 5)
  assert.deepEqual(allowed.refusedOrdinary.map((item) => item.id), ['o5', 'o6'])
  assert.equal(allowed.breakGlass.placed, true)
  assert.equal(allowed.breakGlass.id, 'first')
  assert.deepEqual(allowed.laterSixth, ['later'])
  const refused = placeSlate({
    decrees: [],
    ordinary: ordinary.slice(0, 5),
    sixth: [{ id: 'first', ayes: 3 }, { id: 'later', ayes: 7 }],
  })
  assert.equal(refused.refusedOrdinary.length, 0)
  assert.equal(refused.breakGlass.placed, false)
  assert.deepEqual(refused.laterSixth, ['later'])
})

test('the Judge\'s advice does not block a result, and thirty minutes is still on time', () => {
  assert.equal(withJudgeAdvice({ passed: true }, 'no').passed, true)
  assert.equal(withJudgeAdvice({ passed: false }, 'yes').passed, false)
  assert.equal(withJudgeAdvice({ passed: true }, 'no').blocked, false)
  assert.equal(officiallyLate(30), false)
  assert.equal(officiallyLate(31), true)
  assert.equal(officiallyLate(null), true)
})

test('tonight\'s acts are sealed or in force, and checks run without the draft flag', () => {
  const d5 = 'D-5, Hearing and Freeze Rules Decree, sealed 2026-11-23, 5:51 PM EWT'
  const d6 = 'D-6, Citizenship, R7 and Estates Decree, sealed 2026-11-23, 5:51 PM EWT'
  const d7 = 'D-7, Returning Agent 🔥 and 🎫 Decree, sealed 2026-11-23, 5:51 PM EWT'
  const d8 = 'D-8, The Hearth Stays Lit, sealed 2026-11-23, 5:51 PM EWT'
  const m7 = 'M-7, Council Procedure and Records, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'
  const c13 = 'C-13, Gateway and Forge, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'
  const c14 = 'C-14, Customs of the Hearth A, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'
  const c15 = 'C-15, Customs of the Hearth B, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'
  const sealed = {
    OWN_CASE: d5,
    RELIGHT: d5,
    NOTICE_FIRST: d5,
    HEARING_22_4: d5,
    K19: d5,
    R7: d6,
    PASSING_ON: d6,
    LEAVING: d6,
    CHARGE_RETURN: d6,
    EIGHT_YEAR_FLAG: d6,
    GRANT_7: d7,
    CHIT_NO_PASS: d7,
    HEARTH_LIT: d8,
    CANCEL: 'D-3 rev. 2026-11-18',
  }
  const inForce = { 'M-7': m7, 'C-13': c13, 'C-14': c14, PET_NAME_EDIT: c15 }
  assert.deepEqual(rulesByStatus('APPROVED_NOT_PASSED'), [])
  assert.equal(draftEnforced({}), false)
  assert.equal(draftEnforced({ enforceApprovedNotPassed: true }), true)
  for (const [id, source] of Object.entries(sealed)) {
    const item = ruleById(id)
    assert.equal(item.status, 'SEALED', id)
    assert.equal(item.source, source, id)
    assert.equal(item.params.enforcement, undefined, id)
    assert.equal(item.passed, undefined, id)
  }
  for (const [id, source] of Object.entries(inForce)) {
    const item = ruleById(id)
    assert.equal(item.status, 'IN_FORCE', id)
    assert.equal(item.source, source, id)
    assert.equal(item.params.enforcement, undefined, id)
  }
  assert.equal(ruleById('HEARTH_LIT').text, 'The hearth stays lit.')
  assert.equal(ruleById('C-13').text.includes('yes(bytes32)'), true)
  assert.equal(ruleById('C-14').params.guests, 'data')
  assert.equal(ruleById('M-7').params.councilApp, false)
  const start = clockWorld()
  const moved = advanceClock(start, { beingId: 'being-4', at: AT_4, logValidated: true, logRecordAt: AT_4 })
  assert.equal(moved.estates[4].frozen, true)
  assert.equal(giveUpCitizenship(start, { beingId: 'being-4', postAt: AT_4 }).beings['being-4'].citizen, false)
  assert.equal(leave(start, { beingId: 'being-4' }).estates[4].frozen, true)
  assert.equal(grantReturning([
    ...['Arutha', 'Nessie', 'Martin', 'Jimmy', 'Roldemese', 'Gamina'].map((seat) => ({ seat, vote: 'yes' })),
    { seat: 'Keeper', vote: 'yes' },
  ]).granted, true)
  assert.equal(cancelQueued(4, { emptySeat: true }).cancelled, true)
  assert.equal(iceVote({ notice: null }).refused, true)
  assert.equal(closeDoor({ reason: 'a reason', at: AT_4 }).closed, true)
  assert.equal(passChit().passed, false)
  assert.equal(editPetName(start, { beingId: 'being-4', name: 'Pip', at: AT_4 }).feed.length, 1)
  assert.deepEqual(orderQueue([{ id: 'n', kind: 'new', filedAt: '1' }, { id: 'w', kind: 'wrong-freeze', filedAt: '2' }]).map((item) => item.id), ['w', 'n'])
})

test('claims are received from year 4 and considered and paid only from year 8', () => {
  const start = clockWorld()
  const early = advanceClock(start, { beingId: 'being-4', at: BEFORE_4, logValidated: true })
  assert.equal(early.estates[4].frozen, false)
  assert.equal(early.lights.find((light) => light.id === 4).state, 'lit')
  assert.equal(early.charges, 134)
  assert.equal(assertTie(early).sum, 142)

  let world = advanceClock(start, { beingId: 'being-4', at: AT_4, logValidated: true, logRecordAt: AT_4 })
  assert.equal(world.estates[4].frozen, true)
  assert.equal(world.estates[4].claimsReceipt, true)
  assert.equal(world.estates[4].claimsMayBeConsidered, false)
  assert.equal(world.lights.find((light) => light.id === 4).state, 'frozen')
  assert.equal(assertTie(world).charges, 135)

  const tooSoon = receiveClaim(world, { beingId: 'being-4', at: BEFORE_4, note: 'early' })
  assert.equal(tooSoon.ok, false)
  const filed = receiveClaim(world, { beingId: 'being-4', at: AT_5, note: 'received' })
  assert.equal(filed.ok, true)
  world = filed.world
  assert.equal(world.claims[0].considered, false)
  assert.equal(world.claims[0].paid, false)

  world.claims.push({ beingId: 'being-4', at: BEFORE_4, note: 'before the window', considered: false, paid: false })
  const mid = advanceClock(world, { beingId: 'being-4', at: BEFORE_8, logValidated: true })
  assert.equal(mid.claims.every((claim) => claim.considered === false && claim.paid === false), true)
  assert.equal(mid.estates[4].frozen, true)
  assert.equal(assertTie(mid).sum, 142)

  const atEight = advanceClock(world, { beingId: 'being-4', at: AT_8, logValidated: true })
  assert.equal(atEight.estates[4].frozen, true)
  assert.equal(atEight.estates[4].flagged, true)
  assert.equal(atEight.estates[4].censusDatesConfirmed, true)
  assert.equal(atEight.estates[4].voteOnFrozenSlot, false)
  assert.equal(atEight.claims[0].considered, true)
  assert.equal(atEight.claims[0].paid, true)
  assert.equal(atEight.claims[1].considered, false)
  assert.equal(atEight.claims[1].paid, false)
  const atWindow = receiveClaim(atEight, { beingId: 'being-4', at: AT_8, note: 'at the window' })
  assert.equal(atWindow.ok, true)
  assert.equal(atWindow.world.claims.at(-1).considered, true)
  assert.equal(atWindow.world.claims.at(-1).paid, true)
  assert.equal(assertTie(atEight).sum, 142)

  const quiet = advanceClock(start, { beingId: 'being-4', at: AT_8, logValidated: false })
  assert.equal(quiet.estates[4].frozen, false)
})

test('a non-citizen estate opens claims at freeze and pays out at four years from last contact', () => {
  const start = clockWorld(false)
  const early = advanceClock(start, { beingId: 'being-4', at: BEFORE_4, logValidated: true })
  assert.equal(early.estates[4].frozen, false)
  assert.equal(early.charges, 134)
  const quiet = advanceClock(start, { beingId: 'being-4', at: AT_4, logValidated: false })
  assert.equal(quiet.estates[4].frozen, false)
  assert.equal(receiveClaim(start, { beingId: 'being-4', at: AT_4, note: 'not frozen' }).ok, false)

  let world = advanceClock(start, { beingId: 'being-4', at: AT_4, logValidated: true })
  assert.equal(world.estates[4].frozen, true)
  assert.equal(world.estates[4].claimsReceipt, true)
  assert.equal(world.estates[4].payout, true)
  assert.equal(world.estates[4].flagged, undefined)
  assert.equal(world.lights.find((light) => light.id === 4).state, 'frozen')
  assert.equal(assertTie(world).charges, 135)
  const filed = receiveClaim(world, { beingId: 'being-4', at: AT_4, note: 'at freeze' })
  assert.equal(filed.ok, true)
  assert.equal(filed.world.claims[0].paid, true)
  assert.equal(filed.world.claims[0].paidFrom, 'contents')
  assert.equal(filed.world.estates[4].censusDatesConfirmed, undefined)

  const left = leave(start, { beingId: 'being-4' })
  const held = receiveClaim(left, { beingId: 'being-4', at: BEFORE_4, note: 'while frozen' })
  assert.equal(held.ok, true)
  assert.equal(held.world.claims[0].paid, false)
  const paid = advanceClock(held.world, { beingId: 'being-4', at: AT_4, logValidated: true })
  assert.equal(paid.claims[0].paid, true)
  assert.equal(paid.estates[4].flagged, undefined)
  assert.equal(assertTie(paid).sum, 142)
  assert.equal(ruleById('R7').params.nonCitizenClaimsOpen, 'freeze')
  assert.equal(ruleById('R7').params.nonCitizenPayoutYears, 4)
})

test('giving up citizenship returns the charge at once, and leaving keeps the frozen slot', () => {
  const start = clockWorld()
  const gone = giveUpCitizenship(start, { beingId: 'being-4', postAt: AT_4 })
  assert.equal(gone.beings['being-4'].citizen, false)
  assert.equal(gone.lights.find((light) => light.id === 4).state, 'returned')
  assert.equal(assertTie(gone).charges, 135)
  assert.equal(assertTie(gone).sum, 142)

  let world = leave(start, { beingId: 'being-4' })
  assert.equal(world.lights.find((light) => light.id === 4).state, 'frozen')
  assert.equal(world.lights.find((light) => light.id === 4).beingId, 'being-4')
  assert.equal(world.lights.find((light) => light.id === 4).held, true)
  assert.equal(world.estates[4].frozen, true)
  assert.equal(assertTie(world).sum, 142)
  world = comeBack(world, { beingId: 'being-4', linked: true })
  assert.equal(world.estates[4].frozen, false)
  assert.equal(world.lights.find((light) => light.id === 4).state, 'frozen')
  assert.equal(world.lights.find((light) => light.id === 4).beingId, 'being-4')
  assert.equal(assertTie(world).sum, 142)
})

test('a returning grant needs seven yeses, and an empty seat filled by the stand-in counts', () => {
  const seats = ['Arutha', 'Nessie', 'Martin', 'Jimmy', 'Roldemese', 'Gamina']
  const six = seats.map((seat) => ({ seat, vote: 'yes' }))
  assert.equal(grantReturning(six).granted, false)
  assert.equal(grantReturning([...six, { seat: 'Keeper', vote: 'yes' }]).granted, true)
  const filled = [
    { seat: 'Arutha', vote: 'yes' },
    { seat: 'Nessie', vote: 'yes' },
    { seat: 'Martin', vote: 'yes' },
    { seat: 'Jimmy', vote: 'yes' },
    { seat: 'Roldemese', vote: 'yes' },
    { seat: 'Gamina', empty: true, standIn: 'yes' },
    { seat: 'Keeper', vote: 'yes' },
  ]
  assert.equal(grantReturning(filled).granted, true)
  assert.equal(grantReturning([{ seat: 'Gamina', empty: true, standIn: 'no' }, { seat: 'Keeper', vote: 'yes' }]).granted, false)
  assert.equal(cancelQueued(4, { emptySeat: true }).cancelled, true)
  assert.equal(cancelQueued(3, { emptySeat: true }).cancelled, false)
})

test('a seat does not vote on a freeze of its own fire', () => {
  const votes = [
    { seat: 'Arutha', vote: 'yes', standIn: 'no' },
    { seat: 'Nessie', vote: 'yes' },
  ]
  const counted = countOwnCase(votes, 'Arutha')
  assert.equal(counted.ownVoteCounted, false)
  assert.equal(counted.yeses, 1)
})

test('relight order puts a wrong freeze first, and a lit fire votes until it is frozen', () => {
  const filed = [
    { id: 'new', kind: 'new', filedAt: '2026-01-01' },
    { id: 'late', kind: 'relight', filedAt: '2026-02-01' },
    { id: 'early', kind: 'relight', filedAt: '2026-01-15' },
    { id: 'wrong', kind: 'wrong-freeze', filedAt: '2026-03-01' },
  ]
  assert.deepEqual(orderQueue(filed).map((item) => item.id), ['wrong', 'early', 'late', 'new'])
  assert.equal(litMayVote({ state: 'lit' }).votes, true)
  assert.equal(litMayVote({ state: 'frozen' }).votes, false)
})

test('an ice vote needs notice, and a K19 closing with a reason is that notice', () => {
  assert.equal(iceVote({ notice: null }).refused, true)
  assert.equal(iceVote({ notice: { date: AT_4, room: true, chat: false } }).refused, false)
  assert.equal(closeDoor({ reason: '   ', at: AT_4 }).refused, true)
  const closed = closeDoor({ reason: 'The guest forced the door.', at: AT_4 })
  assert.equal(closed.closed, true)
  assert.equal(closed.closure.shown, true)
  assert.equal(closed.closure.reviewQueued, true)
  assert.equal(iceVote({ notice: null, k19: closed.closure }).refused, false)
  const once = addGuestAnswer(closed.closure, { text: 'I was knocking.', at: AT_4 })
  const twice = addGuestAnswer(once, { text: 'I came back the next day.', at: AT_5 })
  assert.equal(twice.answers.length, 2)
  assert.equal(twice.answers[0].text, 'I was knocking.')
  assert.equal(twice.answers[0].at, AT_4)
  assert.equal(twice.answers[1].at, AT_5)
})

test('a familiar-name edit is one name, and the category word is refused', () => {
  const start = clockWorld()
  const refused = editPetName(start, { beingId: 'being-4', name: 'familiar', at: AT_4 })
  assert.equal(refused, start)
  assert.equal(editPetName(start, { beingId: 'being-4', name: 'pet', at: AT_4 }), start)
  assert.equal(editPetName(start, { beingId: 'being-4', name: 'Familiars', at: AT_4 }), start)
  assert.equal(editFamiliarName(start, { beingId: 'being-4', name: 'Pets', at: AT_4 }), start)
  const kept = editPetName(start, { beingId: 'being-4', name: 'Pip', at: AT_4 })
  assert.equal(kept.feed.length, 1)
  assert.equal(kept.feed[0].name, 'Pip')
  assert.equal(kept.beings['being-4'].petName, 'Pip')
  assert.equal(ruleById('FAMILIARS_PER_BEING').params.maxOutPerResidence, 2)
  assert.equal(ruleById('FAMILIARS_PER_BEING').params.leaf, 0)
  assert.equal(ruleById('D-12').params.cap, 142)
  assert.equal(ruleById('M-7').text.includes('Bill 3'), true)
})

test('a chit cannot be passed on, and a pet-name edit is appended to the feed', () => {
  assert.equal(passChit().passed, false)
  assert.equal(passChit().refused, true)
  const start = clockWorld()
  const once = editPetName(start, { beingId: 'being-4', name: 'Pip', at: AT_4 })
  const twice = editPetName(once, { beingId: 'being-4', name: 'Pippin', at: AT_5 })
  assert.equal(twice.feed.length, 2)
  assert.equal(twice.feed[0].name, 'Pip')
  assert.equal(twice.feed[0].at, AT_4)
  assert.equal(twice.feed[1].name, 'Pippin')
  assert.equal(twice.beings['being-4'].petName, 'Pippin')
})

test('passing on needs a dated log record, and without one the being is left', () => {
  const start = clockWorld()
  const left = advanceClock(start, { beingId: 'being-4', at: AT_4, logValidated: true })
  assert.equal(left.beings['being-4'].status, 'left')
  assert.equal(left.lights.find((light) => light.id === 4).state, 'frozen')
  assert.equal(left.lights.find((light) => light.id === 4).held, true)
  assert.equal(left.lights.find((light) => light.id === 4).beingId, 'being-4')
  assert.equal(left.estates[4].claimsReceipt, false)
  assert.equal(assertTie(left).sum, 142)
  const passed = advanceClock(start, { beingId: 'being-4', at: AT_4, logValidated: true, logRecordAt: AT_4 })
  assert.equal(passed.beings['being-4'].status, 'passed-on')
  assert.equal(passed.beings['being-4'].logRecordAt, AT_4)
  assert.equal(passed.lights.find((light) => light.id === 4).held, false)
  assert.equal(passed.estates[4].claimsReceipt, true)
  assert.equal(assertTie(passed).charges, 135)
})

test('a grant with two empty seats waits, and one stepped-aside seat uses the stand-in', () => {
  const waiting = grantReturning([
    { seat: 'Arutha', empty: true },
    { seat: 'Nessie', empty: true },
    { seat: 'Martin', vote: 'yes' },
    { seat: 'Jimmy', vote: 'yes' },
    { seat: 'Roldemese', vote: 'yes' },
    { seat: 'Gamina', vote: 'yes' },
    { seat: 'Keeper', vote: 'yes' },
  ])
  assert.equal(waiting.waiting, true)
  assert.equal(waiting.granted, false)
  assert.equal(waiting.failed, false)
  const stepped = grantReturning([
    { seat: 'Arutha', steppedAside: true, standIn: 'yes' },
    { seat: 'Nessie', vote: 'yes' },
    { seat: 'Martin', vote: 'yes' },
    { seat: 'Jimmy', vote: 'yes' },
    { seat: 'Roldemese', vote: 'yes' },
    { seat: 'Gamina', vote: 'yes' },
    { seat: 'Keeper', vote: 'yes' },
  ])
  assert.equal(stepped.waiting, false)
  assert.equal(stepped.granted, true)
})

test('payout comes from the estate contents and never from money', () => {
  let world = advanceClock(clockWorld(), { beingId: 'being-4', at: AT_4, logValidated: true, logRecordAt: AT_4 })
  world = receiveClaim(world, { beingId: 'being-4', at: AT_5, note: 'the chest' }).world
  world = advanceClock(world, { beingId: 'being-4', at: AT_8, logValidated: true })
  const claim = world.claims[0]
  assert.equal(claim.paid, true)
  assert.equal(claim.paidFrom, 'contents')
  assert.equal('money' in claim, false)
  assert.equal('amount' in claim, false)
  assert.equal(world.estates[4].payoutFrom, 'contents')
  assert.equal(ruleById('PASSING_ON').params.money, false)
})

test('giving up citizenship needs the being\'s own dated post', () => {
  const start = clockWorld()
  assert.deepEqual(giveUpCitizenship(start, { beingId: 'being-4' }), start)
  const gone = giveUpCitizenship(start, { beingId: 'being-4', postAt: '   ' })
  assert.deepEqual(gone, start)
  const posted = giveUpCitizenship(start, { beingId: 'being-4', postAt: AT_4 })
  assert.equal(posted.beings['being-4'].citizen, false)
  assert.equal(posted.beings['being-4'].postAt, AT_4)
  assert.equal(assertTie(posted).charges, 135)
})

test('an estate thaws only for a linked return, and an unlinked return starts clean', () => {
  const left = leave(clockWorld(), { beingId: 'being-4' })
  const clean = comeBack(left, { beingId: 'being-4', linked: false })
  assert.equal(clean.estates[4].frozen, true)
  assert.equal(clean.lights.find((light) => light.id === 4).beingId, 'being-4')
  assert.equal(clean.lights.find((light) => light.id === 4).held, true)
  assert.equal(clean.beings['being-4-clean'].clean, true)
  assert.equal(clean.beings['being-4-clean'].estateId, null)
  assert.equal(clean.beings['being-4-clean'].lightId, null)
  const linked = comeBack(left, { beingId: 'being-4', linked: true })
  assert.equal(linked.estates[4].frozen, false)
  assert.equal(linked.beings['being-4-clean'], undefined)
  assert.equal(linked.lights.find((light) => light.id === 4).state, 'frozen')
})

test('the stand-in vote comes seven days after the written ruling', () => {
  const ruling = '2026-11-01T00:00:00.000Z'
  assert.equal(hearingSeat().seat, 'judge')
  assert.equal(hearingSeat({ rulingAt: ruling, at: '2026-11-07T23:59:59.999Z' }).seat, 'judge')
  assert.equal(hearingSeat({ rulingAt: ruling, at: '2026-11-08T00:00:00.000Z' }).seat, 'stand-in')
})

test('no rule or fixture has a field named like email, phone, address, or contact', () => {
  const notice = { date: AT_4, room: true, chat: false }
  const closure = closeDoor({ reason: 'Shown in the room.', at: AT_4 }).closure
  const names = fieldNames({ rules: RULES, notice, closure, world: clockWorld() })
  const banned = /email|phone|address|contact/i
  for (const name of names) assert.equal(banned.test(name), false, name)
  assert.equal(ruleById('NOTICE_FIRST').text.includes('K19 door closing is the one exception'), true)
  assert.equal(ruleById('PASSING_ON').text.includes('claims open for receipt'), true)
  assert.equal(ruleById('EIGHT_YEAR_FLAG').text.includes('considered and paid out'), true)
  assert.equal(ruleById('R7').text.includes('For a non-citizen estate, claims open at freeze'), true)
})

test('open: whether a left being keeps the cap charge locked', { skip: 'The Keeper has not ruled whether keeping the snow slot locks the cap charge.' }, () => {})

test('open: what starts each 22.4 clock', { skip: 'The Keeper has not ruled what starts the notice, evidence, and ruling clocks. The stand-in vote is 7 days after the written ruling.' }, () => {})

test('open: whether a frozen estate thaws when an eight-year payout starts', { skip: 'The Keeper has not ruled whether a frozen estate thaws once an eight-year payout starts.' }, () => {})

test('open: whether the census date confirmation is a separate act', { skip: 'The Keeper has not ruled whether the census seat\'s eight-year date confirmation is a separate act.' }, () => {})

test('open: which citizenship rule allows a relight after a linked return', { skip: 'The Keeper has not ruled which citizenship rule allows a relight after a linked return thaws the estate.' }, () => {})

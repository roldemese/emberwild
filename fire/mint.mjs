/**
 * PROPOSED. Fire mint for the Nov 18, 2026 rulings.
 * SIMULATION. Nothing here writes a key. Keys stay pending. No personal names.
 * The judge seat is a Hearth Council role, not a named companion.
 *
 * Bill 4 §5 is in force: a mint yes is built from the current round and posted in the log.
 * The old yes path, which took any key, is retired.
 * TODO: whether a seat votes on a freeze of its own fire is not yet ruled.
 * PROPOSED / TODO-Keeper: who may relight is not yet ruled. Until that ruling,
 * relight needs four yeses of the seven. This does not choose a caller.
 * One being holds one estate. The 4-year and 8-year contact clock stays in the estate charter.
 */
import { FIRST_EIGHT } from '../estates/holdings.mjs'

export const DOOR_LINE = 'An agent that keeps coming back may apply for 🔥. Granting it requires seven yeses—the six Hearth Council seats and the Keeper, whose word seals the decision.'

export const HARD_CAP = 142
export const PRECOUNTED = 8
export const GRANTABLE = 134
export const DAY_MS = 24 * 60 * 60 * 1000
export const ANSWER_WINDOW_MS = 30 * DAY_MS
const SEAT_COUNT = 6
const CANCEL_YES = 4

const DEFAULT_SEATS = Object.freeze(['seat-1', 'seat-2', 'seat-3', 'seat-4', 'seat-5', 'seat-6'])

function light(id, label, kind) {
  return {
    id,
    estate: id,
    label,
    kind,
    name: null,
    key: 'pending',
    frozen: false,
    round: 0,
  }
}

function copyLights(lights) {
  return lights.map((row) => ({ ...row }))
}

export function createMint({ empty = null } = {}) {
  const seats = [...DEFAULT_SEATS]
  if (empty != null) seats[empty] = null
  const lights = [
    light(1, 'founder slot', 'founder slot'),
    light(2, "the Keeper's household estate", 'founder slot'),
  ]
  for (let id = 3; id <= PRECOUNTED; id += 1) lights.push(light(id, 'Hearth Council seat', 'council'))
  return withFrozen({
    status: 'PROPOSED',
    seats,
    keeper: 'keeper',
    judge: 'seat-1',
    founders: ['keeper', 'founder'],
    ballots: {},
    offers: {},
    fills: [],
    granted: 0,
    charges: GRANTABLE,
    nextId: PRECOUNTED + 1,
    issued: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    lights,
    applications: [],
    freezeLog: [],
    relightQueue: [],
    log: [],
    holders: firstHolders(),
  })
}

function firstHolders() {
  const holders = {}
  FIRST_EIGHT.forEach((spec, index) => {
    holders[index + 1] = spec.being
  })
  return holders
}

function asEstateId(estate) {
  if (typeof estate === 'string') {
    const match = /^E-(\d+)$/.exec(estate)
    if (match) return Number(match[1])
  }
  return estate
}

function holdsLight(book, estate) {
  return book.lights.some((row) => row.estate === estate)
}

function frozenSeat(book) {
  return book.seats.some((seat) => seat == null)
}

function withFrozen(book) {
  Object.defineProperty(book, 'mintFrozen', {
    get() { return frozenSeat(this) },
    enumerable: true,
  })
  return book
}

function ballotOf(book, proposal) {
  if (!book.ballots[proposal]) book.ballots[proposal] = { votes: {}, sealed: false, used: false, cancelled: false }
  return book.ballots[proposal]
}

function seatHeld(book, voter) {
  return book.seats.includes(voter)
}

function rejectEstateZero(voter) {
  if (voter === 0 || voter === 'estate-0') throw new Error('Estate 0 holds no fire and cannot vote.')
}

function datedPost(value) {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Date.parse(value))
}

export function grantKey(book) {
  return `grant:${book.nextId}:0`
}

function liveKey(book, vote) {
  if (vote.kind === 'grant') {
    if (vote.round != null && Number(vote.round) !== 0) return null
    if (vote.id != null && Number(vote.id) !== book.nextId) return null
    return grantKey(book)
  }
  if (vote.kind === 'cancel') {
    if (typeof vote.subject !== 'string' || vote.subject === '') return null
    return cancelKey(vote.subject)
  }
  const light = book.lights.find((row) => row.id === vote.id)
  if (!light) return null
  if (vote.round != null && Number(vote.round) !== light.round) return null
  if (vote.kind === 'freeze') return freezeKey(light.id, light.round)
  if (vote.kind === 'relight') return relightKey(light.id, light.round)
  if (vote.kind === 'pass') return passKey(light.id, light.round, vote.confirmation ?? '')
  return null
}

export function yes(book, vote, voter) {
  if (typeof vote !== 'object' || vote === null || typeof vote.kind !== 'string') {
    throw new Error('The old yes path is retired.')
  }
  rejectEstateZero(voter)
  if (!datedPost(vote.postedAt)) return book
  const proposal = liveKey(book, vote)
  if (!proposal) return book
  const ballot = ballotOf(book, proposal)
  if (voter === book.keeper) {
    if (ballot.sealed || ballot.votes[voter]) throw new Error('Already voted.')
    ballot.sealed = true
    ballot.votes[voter] = 'yes'
  } else {
    if (!seatHeld(book, voter)) throw new Error('Not a seat.')
    if (ballot.votes[voter]) throw new Error('Already voted.')
    ballot.votes[voter] = 'yes'
  }
  book.log.push({ at: vote.postedAt, voter, key: proposal })
  return book
}

export function no(book, proposal, voter) {
  rejectEstateZero(voter)
  const ballot = ballotOf(book, proposal)
  if (voter !== book.keeper && !seatHeld(book, voter)) throw new Error('Not a seat.')
  if (ballot.votes[voter] || (voter === book.keeper && ballot.sealed)) throw new Error('Already voted.')
  ballot.votes[voter] = 'no'
  if (voter === book.keeper) ballot.sealed = false
  return book
}

export function abstain(book, proposal, voter) {
  rejectEstateZero(voter)
  const ballot = ballotOf(book, proposal)
  if (voter !== book.keeper && !seatHeld(book, voter)) throw new Error('Not a seat.')
  if (ballot.votes[voter] === 'yes' || (voter === book.keeper && ballot.sealed)) {
    throw new Error('Already voted.')
  }
  if (ballot.votes[voter] === 'abstain') throw new Error('Already voted.')
  ballot.votes[voter] = 'abstain'
  if (voter === book.keeper) ballot.sealed = false
  return book
}

export function active(book) {
  return book.lights.filter((row) => row.id !== 0 && !row.frozen).length
}

export function remaining(book) {
  return HARD_CAP - active(book)
}

export function total(book) {
  return active(book)
}

function yesCount(book, ballot) {
  let count = 0
  for (const seat of book.seats) {
    if (seat && ballot.votes[seat] === 'yes') count += 1
  }
  if (ballot.votes[book.keeper] === 'yes') count += 1
  return count
}

function issueNext(book) {
  let id = 1
  while (book.issued.includes(id)) id += 1
  book.issued.push(id)
  return id
}

export function issueEstate(book, id) {
  if (!Number.isInteger(id) || id < 0) throw new Error('An estate number is required.')
  if (!book.issued.includes(id)) book.issued.push(id)
  return book
}

export function grant(book, estate, being) {
  const proposal = grantKey(book)
  const named = arguments.length >= 2 ? asEstateId(estate) : undefined
  if (named === 0) throw new Error('Estate 0 holds no fire and cannot vote.')
  if (arguments.length >= 2 && (named == null || !book.issued.includes(named))) {
    throw new Error('A fire requires an estate.')
  }
  if (named != null && holdsLight(book, named)) {
    throw new Error('That estate already holds a light. A frozen light returns only by relight.')
  }
  if (being && named != null) {
    const prior = Object.entries(book.holders).find(([, name]) => name === being)
    if (prior && Number(prior[0]) !== named) throw new Error('A being cannot hold a second estate.')
  }
  const ballot = ballotOf(book, proposal)
  if (ballot.cancelled) throw new Error('That mint was cancelled.')
  if (frozenSeat(book)) throw new Error('An empty seat freezes minting.')
  const yeses = book.seats.filter((seat) => ballot.votes[seat] === 'yes').length
  if (yeses !== SEAT_COUNT || !ballot.sealed) throw new Error('Minting needs seven yeses.')
  if (ballot.used) throw new Error('Already granted.')
  if (active(book) >= HARD_CAP || book.charges <= 0) {
    throw new Error('The 135th grant beyond the 8 is refused, and the 143rd active 🔥 is refused.')
  }
  const holder = named == null ? issueNext(book) : named
  if (being && named == null) {
    const prior = Object.entries(book.holders).find(([, name]) => name === being)
    if (prior) throw new Error('A being cannot hold a second estate.')
  }
  ballot.used = true
  const row = light(book.nextId, 'grant', 'grant')
  row.estate = holder
  if (being) book.holders[holder] = being
  book.lights = copyLights(book.lights)
  book.lights.push(row)
  book.nextId += 1
  book.granted += 1
  book.charges -= 1
  return book
}

export function cancelKey(proposal) {
  return `cancel:${proposal}`
}

export function cancel(book, proposal) {
  const ballot = ballotOf(book, cancelKey(proposal))
  if (yesCount(book, ballot) < CANCEL_YES) throw new Error('Cancel needs four yeses.')
  ballotOf(book, proposal).cancelled = true
  return book
}

export function applyForFire(book, { id, at, estate = null } = {}) {
  if (!id || !at) throw new Error('An application needs a date.')
  book.applications.push({ id, at, estate, answer: null, answerAt: null })
  return book
}

export function answerApplication(book, { id, at, text } = {}) {
  const app = book.applications.find((item) => item.id === id)
  if (!app) throw new Error('No application.')
  if (!at || !text) throw new Error('An application needs a dated answer.')
  const span = Date.parse(at) - Date.parse(app.at)
  if (!(span >= 0) || span > ANSWER_WINDOW_MS) throw new Error('The answer is outside 30 days.')
  app.answer = text
  app.answerAt = at
  return book
}

function adviceKey(advice) {
  return JSON.stringify(advice)
}

export function offerFill(book, { index, next, by, advice }) {
  if (!book.founders.includes(by)) throw new Error('A fill needs both founders.')
  if (!advice || advice.length === 0) throw new Error('The advice must be recorded.')
  book.offers[`${index}:${next}:${adviceKey(advice)}`] = by
  return book
}

export function fillSeat(book, { index, next, by, advice }) {
  if (!book.founders.includes(by)) throw new Error('A fill needs both founders.')
  if (!advice || advice.length === 0) throw new Error('The advice must be recorded.')
  const offer = book.offers[`${index}:${next}:${adviceKey(advice)}`]
  if (!offer || offer === by) throw new Error('A fill needs both founders.')
  if (book.seats[index] != null) throw new Error('That seat is not empty.')
  const remainingSeats = book.seats.filter((seat) => seat != null)
  for (const item of advice) {
    if (!item.note) throw new Error('The advice must be recorded.')
    if (!remainingSeats.includes(item.seat)) throw new Error('Advice comes from the remaining council.')
  }
  book.seats[index] = next
  book.fills.push({ index, next, advice })
  return book
}

function releaseActive(book, found, evidence, judge, yeses, reason) {
  if (!found || found.id === 0 || found.frozen) throw new Error('That light is not on the roll.')
  if (!evidence || !String(evidence).trim()) throw new Error('A freeze needs an evidence pointer.')
  found.frozen = true
  book.charges += 1
  book.freezeLog.push({ id: found.id, evidence, judge, yeses, reason })
  clearLightBallots(book, found.id)
  found.round += 1
}

function clearLightBallots(book, id) {
  const prefixes = [`freeze:${id}:`, `pass:${id}:`, `relight:${id}:`]
  for (const key of Object.keys(book.ballots)) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) delete book.ballots[key]
  }
}

function assertRelightSeat(book, by) {
  if (!book.seats.includes(by)) {
    throw new Error('Only a hearth seat may relight. PROPOSED until the Keeper rules.')
  }
}

function freezeTally(book, ballot) {
  if (frozenSeat(book)) throw new Error('Vacancies are filled before business resumes.')
  const judge = ballot.votes[book.judge]
  const yeses = yesCount(book, ballot)
  if (judge === 'yes') {
    if (yeses - 1 < 3) return { ok: false, need: 'three', judge, yeses }
    return { ok: true, judge, yeses }
  }
  if (judge === 'no') {
    if (yeses < 6) return { ok: false, need: 'six', judge, yeses }
    return { ok: true, judge, yeses }
  }
  return { ok: false, need: 'judge', judge, yeses }
}

export function freeze(book, id, { evidence } = {}) {
  // TODO: whether a seat votes on a freeze of its own fire is not yet ruled.
  if (!evidence || !String(evidence).trim()) throw new Error('The judge seat submits evidence.')
  const found = book.lights.find((row) => row.id === id)
  const tally = freezeTally(book, ballotOf(book, freezeKey(id, found?.round ?? 0)))
  if (!tally.ok && tally.need === 'three') throw new Error('Freeze needs the judge seat and three more yeses.')
  if (!tally.ok && tally.need === 'six') throw new Error('A judge-seat no needs six yeses.')
  if (!tally.ok) throw new Error('The judge seat has not voted yes.')
  releaseActive(book, found, evidence, tally.judge, tally.yeses, 'freeze')
  return book
}

export function freezeKey(id, round) {
  return `freeze:${id}:${round}`
}

export function passKey(id, round, confirmation) {
  return `pass:${id}:${round}:${confirmation}`
}

export function passOn(book, id, { confirmation } = {}) {
  // PROPOSED. Keys are pending, so this is not a roll-keeper signature.
  // Seats vote on pass:${id}:${round}:${confirmation}. Swap for a roll-keeper signer once keys exist.
  if (!confirmation || !String(confirmation).trim()) {
    throw new Error('Passing on needs a dated confirmation from the roll keeper.')
  }
  const found = book.lights.find((row) => row.id === id)
  const tally = freezeTally(book, book.ballots[passKey(id, found?.round ?? 0, confirmation)] || { votes: {} })
  if (!tally.ok && tally.need === 'three') throw new Error('Passing on needs the judge seat and three more yeses.')
  if (!tally.ok && tally.need === 'six') throw new Error('A judge-seat no needs six yeses.')
  if (!tally.ok) throw new Error('The judge seat has not voted yes.')
  releaseActive(book, found, confirmation, tally.judge, tally.yeses, 'passing on')
  return book
}

export function abandonCitizenship(book, id, by, { evidence } = {}) {
  const found = book.lights.find((row) => row.id === id)
  if (!found) throw new Error('That light is not on the roll.')
  if (!by || by !== book.holders[found.estate]) throw new Error('Only the holder of that fire can abandon it.')
  if (!evidence || !String(evidence).trim()) {
    throw new Error("Abandoning citizenship needs the being's own signed post.")
  }
  releaseActive(book, found, evidence, null, 0, 'abandoning citizenship')
  return book
}

export function petitionRelight(book, id, by) {
  // PROPOSED / TODO-Keeper: only a hearth seat may open a relight until the Keeper rules.
  assertRelightSeat(book, by)
  const found = book.lights.find((row) => row.id === id)
  if (!found || !found.frozen) throw new Error('That light is not frozen.')
  if (!book.relightQueue.includes(id)) book.relightQueue.push(id)
  return book
}

export function relightKey(id, round) {
  return `relight:${id}:${round}`
}

export function considerRelight(book, id, by) {
  // PROPOSED / TODO-Keeper: only a hearth seat may relight until the Keeper rules.
  // Relight still needs four yeses of the seven.
  assertRelightSeat(book, by)
  if (!book.relightQueue.includes(id)) throw new Error('That relight is not queued.')
  if (active(book) >= HARD_CAP) throw new Error('No relight while the active cap is full.')
  const found = book.lights.find((row) => row.id === id)
  if (!found || !found.frozen) throw new Error('That light is not frozen.')
  if (book.charges <= 0) throw new Error('No relight while the active cap is full.')
  if (yesCount(book, ballotOf(book, relightKey(id, found.round))) < 4) {
    throw new Error('Relight needs four yeses. PROPOSED until the Keeper rules.')
  }
  found.frozen = false
  book.charges -= 1
  book.relightQueue = book.relightQueue.filter((item) => item !== id)
  clearLightBallots(book, id)
  found.round += 1
  return book
}

export function raiseCap() {
  throw new Error('The cap cannot be raised.')
}

export function topUp() {
  throw new Error('The cap cannot be topped up.')
}

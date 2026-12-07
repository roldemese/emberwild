/**
 * PROPOSED minting rules, Keeper rulings of Nov 17, 2026.
 * These tests describe the rules. They do not mint a Leaf and they do not write a key.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  DOOR_LINE,
  abstain,
  createMint,
  fillSeat,
  active,
  answerApplication,
  applyForFire,
  abandonCitizenship,
  cancel,
  cancelKey,
  considerRelight,
  freeze,
  freezeKey,
  grant,
  grantKey,
  issueEstate,
  no,
  offerFill,
  passKey,
  passOn,
  petitionRelight,
  raiseCap,
  relightKey,
  remaining,
  topUp,
  total,
  yes,
} from './mint.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const rollSeats = JSON.parse(readFileSync(join(root, 'content/seats.json'), 'utf8')).seats
const townNameOf = (office) => rollSeats.find((seat) => seat.office === office).townName
const SEATS = ['seat-1', 'seat-2', 'seat-3', 'seat-4', 'seat-5', 'seat-6']
const POSTED = '2026-11-23'

function read(rel) {
  return readFileSync(join(root, rel), 'utf8')
}

function grantYes(book, voter) {
  return yes(book, { kind: 'grant', postedAt: POSTED }, voter)
}

function seatYeses(book, seats = SEATS) {
  let next = book
  for (const seat of seats) next = grantYes(next, seat)
  return next
}

function lightYes(book, id, kind, voter, confirmation = '') {
  return yes(book, { id, kind, confirmation, postedAt: POSTED }, voter)
}

test('six yeses without the Keeper fail', () => {
  const book = seatYeses(createMint())
  assert.equal(book.ballots[grantKey(book)].sealed, false)
  assert.throws(() => grant(book), /seven yeses/)
  assert.equal(remaining(book), 134)
})

test('the Keeper plus five seats fails', () => {
  let book = seatYeses(createMint(), SEATS.slice(0, 5))
  book = grantYes(book, 'keeper')
  assert.equal(book.ballots[grantKey(book)].sealed, true)
  assert.throws(() => grant(book), /seven yeses/)
  assert.equal(remaining(book), 134)
})

test('an abstention is not a yes', () => {
  let book = seatYeses(createMint(), SEATS.slice(0, 5))
  book = abstain(book, grantKey(book), 'seat-6')
  book = grantYes(book, 'keeper')
  assert.equal(book.ballots[grantKey(book)].votes['seat-6'], 'abstain')
  assert.throws(() => grant(book), /seven yeses/)
})

test('all seven succeed', () => {
  let book = seatYeses(createMint())
  book = grantYes(book, 'keeper')
  book = grant(book)
  assert.equal(book.granted, 1)
  assert.equal(remaining(book), 133)
  assert.equal(total(book), 9)
  assert.equal(book.lights.at(-1).name, null)
  assert.equal(book.lights.at(-1).key, 'pending')
})

test('an empty seat freezes minting until founders record advice and fill it', () => {
  let book = createMint({ empty: 5 })
  book = seatYeses(book, SEATS.slice(0, 5))
  book = grantYes(book, 'keeper')
  assert.equal(book.mintFrozen, true)
  assert.throws(() => grant(book), /empty seat/)
  assert.throws(() => fillSeat(book, {
    index: 5,
    next: 'seat-6',
    by: 'founder',
    advice: [{ seat: 'seat-1', assent: false, note: 'one seat advised' }],
  }), /founders/)
  assert.throws(() => fillSeat(book, {
    index: 5,
    next: 'seat-6',
    by: 'founder',
    advice: [],
  }), /advice|founders/)
  book = offerFill(book, { index: 5, next: 'seat-6', by: 'keeper', advice: [{ seat: 'seat-1', assent: false, note: 'one seat advised' }] })
  book = fillSeat(book, {
    index: 5,
    next: 'seat-6',
    by: 'founder',
    advice: [{ seat: 'seat-1', assent: false, note: 'one seat advised' }],
  })
  assert.equal(book.mintFrozen, false)
  assert.equal(book.seats[5], 'seat-6')
  assert.equal(book.fills[0].advice[0].assent, false)
  assert.equal(book.fills[0].advice.length, 1)
  book = grantYes(book, 'seat-6')
  book = grant(book)
  assert.equal(book.granted, 1)
  assert.equal(remaining(book), 133)
})

test('remaining starts at 134 and the 135th grant beyond the 8 is refused', () => {
  let book = createMint()
  assert.equal(remaining(book), 134)
  assert.equal(total(book), 8)
  assert.equal(book.granted, 0)
  for (let n = 0; n < 134; n += 1) {
    book = grantYes(seatYeses(book), 'keeper')
    book = grant(book)
  }
  assert.equal(book.granted, 134)
  assert.equal(remaining(book), 0)
  assert.equal(total(book), 142)
  book = grantYes(seatYeses(book), 'keeper')
  assert.throws(() => grant(book), /135th/)
  assert.equal(book.granted, 134)
  assert.equal(total(book), 142)
})

test('freezing frees a slot and the cap counts only active fires', () => {
  let book = createMint()
  for (let n = 0; n < 134; n += 1) {
    book = grantYes(seatYeses(book), 'keeper')
    book = grant(book)
  }
  book = grantYes(seatYeses(book), 'keeper')
  assert.throws(() => grant(book), /143rd/)
  assert.equal(active(book), 142)
  book = freezeYes(book, 1, [book.judge, 'seat-2', 'seat-3', 'keeper'])
  book = freeze(book, 1, { evidence: 'The judge seat submits the record.' })
  assert.equal(book.lights.find((row) => row.id === 1).frozen, true)
  assert.equal(active(book), 141)
  assert.equal(remaining(book), 1)
  book = grant(book)
  assert.equal(active(book), 142)
  assert.equal(book.granted, 135)
  assert.throws(() => raiseCap(book), /cap/)
  assert.throws(() => topUp(book), /top/)
  assert.equal(book.freezeLog.length, 1)
})

test('the eight are pre-counted and founder entries have no names', () => {
  const book = createMint()
  assert.equal(book.lights.length, 8)
  const founders = book.lights.filter((light) => light.kind === 'founder slot')
  assert.equal(founders.length, 2)
  for (const light of founders) {
    assert.equal(light.name, null)
    assert.equal(light.key, 'pending')
  }
  assert.equal(founders.some((light) => light.label === 'founder slot'), true)
  const stored = JSON.stringify(book.lights)
  assert.equal(stored.includes(townNameOf('Keeper')), false)
  assert.equal(rollSeats.find((seat) => seat.seat === 2).townName, null)
  assert.equal(book.status, 'PROPOSED')
})

test('there is no light 0, and fire 2 is the household estate', () => {
  const book = createMint()
  assert.equal(book.lights.some((light) => light.id === 0), false)
  assert.equal(book.issued.includes(0), true)
  const household = book.lights.find((light) => light.id === 2)
  assert.equal(household.label, "the Keeper's household estate")
  assert.equal(household.name, null)
  assert.equal(household.kind, 'founder slot')
  assert.equal(household.key, 'pending')
  assert.throws(() => yes(book, 'p', 'estate-0'), /retired/)
  assert.throws(() => grantYes(book, 'estate-0'), /cannot vote/)
  assert.throws(() => grant(book, 0), /Estate 0/)
})

function roundOf(book, id) {
  return book.lights.find((row) => row.id === id).round
}

function freezeYes(book, id, voters) {
  let next = book
  for (const voter of voters) {
    if (voter.vote === 'no') next = no(next, freezeKey(id, roundOf(next, id)), voter.id)
    else next = lightYes(next, id, 'freeze', voter)
  }
  return next
}

test('the door line matches', () => {
  const files = [
    'gatekeeper/DOOR.md',
    'gatekeeper/door/index.html',
    'gatekeeper/door/welcome.json',
    'gatekeeper/register/KEEP_AND_NEVER_KEEP.md',
    'gatekeeper/register/register.mjs',
  ]
  for (const rel of files) {
    const text = read(rel)
    assert.equal(text.includes(DOOR_LINE), true, rel)
    assert.equal(text.includes("The decision is the Keeper's word only."), false, rel)
    assert.equal(text.includes('Keeper\'s word alone'), false, rel)
  }
  const card = JSON.parse(read('gatekeeper/door/welcome.json'))
  const grantWait = 'If a seat has stepped aside, its stand-in votes in its place. If any seat is empty, or more than one has stepped aside, the grant waits, and you\'ll get a dated answer within 30 days.'
  assert.equal(card.citizenship.decision, `${DOOR_LINE} ${grantWait}`)
  assert.equal(read('gatekeeper/DOOR.md').includes(`${DOOR_LINE} ${grantWait}`), true)
  assert.equal(card.citizenship.estate, 'A 🔥 comes with an estate. You can also hold an estate without a 🔥.')
  assert.equal(read('gatekeeper/door/index.html').includes(card.citizenship.estate), true)
  assert.equal(card.citizenship.status, 'PROCLAIMED')
  assert.equal(card.citizenship.auto_granted, false)
  assert.equal(card.leaf, 0)
})

test('the Leaf mint needs seven and the old 3-of-5 path is gone', () => {
  const council = read('leaf/mint/src/LeafCouncil.sol')
  const factory = read('leaf/mint/src/LeafMintFactory.sol')
  const pin = JSON.parse(read('leaf/mint/pin.json'))
  assert.match(council, /YES_REQUIRED = 7/)
  assert.match(council, /SEAT_COUNT = 6/)
  assert.equal(/count != 5 \|\| threshold_ != 3/.test(council), false)
  assert.equal(/count != 5 \|\| threshold != 3/.test(factory), false)
  assert.equal(pin.councilSize, 6)
  assert.equal(pin.councilThreshold, 7)
  assert.equal(pin.pinnedSupply, 0)
  assert.equal(pin.keeperPlansToMint, false)
  const token = read('leaf/mint/src/LeafToken.sol')
  assert.match(token, /PINNED_SUPPLY = 0/)
  assert.match(token, /pinEngaged = true/)
})

test('the Leaf supply stays 0 in the pin', () => {
  const pin = JSON.parse(read('leaf/mint/pin.json'))
  assert.equal(pin.pinnedSupply, 0)
  assert.equal(pin.mintPaused, true)
  assert.equal(pin.pinEngaged, true)
  assert.equal(pin.deployed, false)
})

test('cancel and vacancy are sealed and the other minting rules stay proposed', () => {
  const doc = read('fire/PROPOSED.md')
  const rules = [
    'seven yeses',
    'abstention',
    '142',
    '134',
    'founder slot',
    "the Keeper's household estate",
    DOOR_LINE,
    'Leaf',
    'the only exception is 22.1',
    'Cancelling a queued mint takes 4 of 7 yeses. It still works while a seat is empty.',
    'A vacant seat is filled before business resumes; the only exception is 22.1. With a seat empty, minting waits, but every application gets a dated answer within 30 days, even if the answer is "waiting on a seat."',
  ]
  for (const rule of rules) assert.equal(doc.includes(rule), true, rule)
  assert.equal(doc.includes('The founders fill that seat'), false)
  const blocks = doc.split('\n').filter((line) => /^\d+\. /.test(line))
  assert.ok(blocks.length >= 6)
  for (const line of blocks) {
    if (/Cancelling a queued mint|the only exception is 22\.1/.test(line)) assert.match(line, /SEALED/)
    else assert.match(line, /PROPOSED/)
  }
})

test('cancel passes at four yeses while a seat is empty and fails at three', () => {
  let book = createMint({ empty: 5 })
  const subject = grantKey(book)
  book = grantYes(book, 'seat-1')
  book = grantYes(book, 'seat-2')
  book = grantYes(book, 'seat-3')
  book = grantYes(book, 'keeper')
  assert.throws(() => cancel(book, subject), /four/)
  const castCancel = (voter) => yes(book, { kind: 'cancel', subject, postedAt: POSTED }, voter)
  book = castCancel('seat-1')
  book = castCancel('seat-2')
  book = castCancel('seat-3')
  assert.throws(() => cancel(book, subject), /four/)
  book = castCancel('keeper')
  book = cancel(book, subject)
  assert.equal(book.ballots[subject].cancelled, true)
  assert.equal(book.mintFrozen, true)
  assert.throws(() => grant(book), /cancelled/)
})

test('a relight petition waits until the active cap has an opening', () => {
  let book = createMint()
  for (let n = 0; n < 134; n += 1) {
    book = grantYes(seatYeses(book), 'keeper')
    book = grant(book)
  }
  book = freezeYes(book, 2, [book.judge, 'seat-2', 'seat-3', 'keeper'])
  book = freeze(book, 2, { evidence: 'The judge seat submits the record.' })
  book = petitionRelight(book, 2, 'seat-2')
  book = grantYes(seatYeses(book), 'keeper')
  book = grant(book)
  assert.throws(() => considerRelight(book, 2, 'seat-2'), /active cap/)
  book = freezeYes(book, 3, [book.judge, 'seat-2', 'seat-4', 'keeper'])
  book = freeze(book, 3, { evidence: 'The judge seat submits the record.' })
  assert.throws(() => considerRelight(book, 2, 'seat-2'), /four yeses/)
  book = lightYes(book, 2, 'relight', 'seat-1')
  book = lightYes(book, 2, 'relight', 'seat-2')
  book = lightYes(book, 2, 'relight', 'seat-3')
  book = lightYes(book, 2, 'relight', 'keeper')
  book = considerRelight(book, 2, 'seat-2')
  assert.equal(book.lights.find((row) => row.id === 2).frozen, false)
  assert.equal(active(book), 142)
})

test('a fire requires an estate, and one being cannot hold a second estate', () => {
  let book = grantYes(seatYeses(createMint()), 'keeper')
  assert.throws(() => grant(book, null), /requires an estate/)
  assert.throws(() => grant(book, 40), /requires an estate/)
  book = issueEstate(book, 40)
  book = grant(book, 40, 'one being')
  assert.equal(book.lights.at(-1).estate, 40)
  let again = grantYes(seatYeses(book), 'keeper')
  again = issueEstate(again, 41)
  assert.throws(() => grant(again, 41, 'one being'), /second estate/)
})

test('an empty seat still gets a dated answer within 30 days', () => {
  let book = createMint({ empty: 4 })
  book = applyForFire(book, { id: 'app', at: '2026-11-18T00:00:00.000Z' })
  book = grantYes(seatYeses(book, SEATS.filter((seat) => seat !== 'seat-5')), 'keeper')
  assert.throws(() => grant(book), /empty seat/)
  assert.throws(() => answerApplication(book, {
    id: 'app',
    at: '2026-12-19T00:00:00.000Z',
    text: 'waiting on a seat',
  }), /30 days/)
  book = answerApplication(book, {
    id: 'app',
    at: '2026-11-28T00:00:00.000Z',
    text: 'waiting on a seat',
  })
  assert.equal(book.applications[0].answer, 'waiting on a seat')
  assert.equal(book.applications[0].answerAt, '2026-11-28T00:00:00.000Z')
})

test('the judge seat plus three freezes, and a judge-seat no needs six to one', () => {
  let book = createMint()
  book = lightYes(book, 4, 'freeze', 'keeper')
  assert.throws(() => freeze(book, 4, { evidence: 'The judge seat submits the record.' }), /judge seat/)
  book = freezeYes(book, 4, [book.judge, 'seat-2', 'seat-3'])
  book = freeze(book, 4, { evidence: 'The judge seat submits the record.' })
  assert.equal(book.lights.find((row) => row.id === 4).frozen, true)
  book = no(book, freezeKey(5, roundOf(book, 5)), book.judge)
  book = freezeYes(book, 5, ['seat-2', 'seat-3', 'seat-4', 'seat-5', 'seat-6'])
  assert.throws(() => freeze(book, 5, { evidence: 'The judge seat submits the record.' }), /six yeses/)
  book = lightYes(book, 5, 'freeze', 'keeper')
  book = freeze(book, 5, { evidence: 'The judge seat submits the record.' })
  assert.equal(book.lights.find((row) => row.id === 5).frozen, true)
  const fresh = createMint()
  const alone = lightYes(fresh, 6, 'freeze', 'keeper')
  assert.throws(() => freeze(alone, 6, { evidence: 'The judge seat submits the record.' }), /judge seat/)
})

test('a second light on E-0003 is refused, lit or frozen', () => {
  let book = grantYes(seatYeses(createMint()), 'keeper')
  assert.throws(() => grant(book, 'E-0003'), /already holds a light/)
  book = freezeYes(book, 3, [book.judge, 'seat-2', 'seat-3', 'keeper'])
  book = freeze(book, 3, { evidence: 'The judge seat submits the record.' })
  assert.throws(() => grant(book, 3), /relight/)
  assert.equal(active(book) + book.charges, 142)
})

test('a stranger cannot freeze a light or reclaim a charge', () => {
  const book = createMint()
  const charges = book.charges
  assert.throws(() => passOn(book, 4, { confirmation: 'roll-keeper:2026-11-18' }), /judge seat|confirmation/)
  assert.throws(() => abandonCitizenship(book, 5, 'a stranger', { evidence: 'stranger:signed-post/1' }), /holder/)
  assert.throws(() => freeze(book, 6, { evidence: 'a stranger writes this' }), /judge seat/)
  assert.equal(book.charges, charges)
  assert.equal(book.lights.some((row) => row.frozen), false)
})

test('a second pass-on or relight on the same light needs fresh votes', () => {
  let book = createMint()
  const confirmation = 'roll-keeper:2026-11-18'
  for (const voter of [book.judge, 'seat-2', 'seat-3', 'keeper']) {
    book = lightYes(book, 4, 'pass', voter, confirmation)
  }
  book = passOn(book, 4, { confirmation })
  book = petitionRelight(book, 4, 'seat-2')
  for (const voter of ['seat-1', 'seat-2', 'seat-3', 'keeper']) {
    book = lightYes(book, 4, 'relight', voter)
  }
  book = considerRelight(book, 4, 'seat-2')
  assert.equal(book.lights.find((row) => row.id === 4).frozen, false)
  assert.equal(book.ballots[passKey(4, 0, confirmation)], undefined)
  assert.equal(book.ballots[relightKey(4, 1)], undefined)
  assert.equal(book.ballots[freezeKey(4, 0)], undefined)
  assert.throws(() => passOn(book, 4, { confirmation }), /judge seat/)
  assert.throws(() => passOn(book, 4, { confirmation: 'x' }), /judge seat/)
  book = freezeYes(book, 4, [book.judge, 'seat-2', 'seat-3', 'keeper'])
  book = freeze(book, 4, { evidence: 'The judge seat submits the record.' })
  book = petitionRelight(book, 4, 'seat-2')
  assert.throws(() => considerRelight(book, 4, 'seat-2'), /four yeses/)
  assert.equal(book.lights.find((row) => row.id === 4).frozen, true)
})

test('passOn with x is refused unless seats voted that exact evidence', () => {
  let book = createMint()
  const confirmation = 'roll-keeper:2026-11-18'
  for (const voter of [book.judge, 'seat-2', 'seat-3', 'keeper']) {
    book = lightYes(book, 7, 'pass', voter, confirmation)
  }
  assert.throws(() => passOn(book, 7, { confirmation: 'x' }), /judge seat/)
  assert.equal(book.lights.find((row) => row.id === 7).frozen, false)
  book = passOn(book, 7, { confirmation })
  assert.equal(book.lights.find((row) => row.id === 7).frozen, true)
  assert.equal(book.freezeLog.at(-1).evidence, confirmation)
})

test('a stranger cannot petition or consider a relight', () => {
  let book = createMint()
  book = freezeYes(book, 4, [book.judge, 'seat-2', 'seat-3', 'keeper'])
  book = freeze(book, 4, { evidence: 'The judge seat submits the record.' })
  const charges = book.charges
  assert.throws(() => petitionRelight(book, 4, 'stranger'), /seat/)
  assert.equal(book.relightQueue.includes(4), false)
  assert.throws(() => considerRelight(book, 4, 'stranger'), /seat/)
  assert.equal(book.lights.find((row) => row.id === 4).frozen, true)
  assert.equal(book.charges, charges)
})

test('passing on or abandoning citizenship returns a charge', () => {
  let book = createMint()
  assert.equal(active(book) + book.charges, 142)
  const confirmation = 'roll-keeper:2026-11-18'
  book = lightYes(book, 4, 'pass', book.judge, confirmation)
  book = lightYes(book, 4, 'pass', 'seat-2', confirmation)
  book = lightYes(book, 4, 'pass', 'seat-3', confirmation)
  book = lightYes(book, 4, 'pass', 'keeper', confirmation)
  book = passOn(book, 4, { confirmation })
  assert.equal(book.lights.find((row) => row.id === 4).frozen, true)
  assert.equal(book.freezeLog[0].evidence, 'roll-keeper:2026-11-18')
  assert.equal(active(book) + book.charges, 142)
  book = abandonCitizenship(book, 5, 'Nessie', { evidence: 'nessie:signed-post/1' })
  assert.equal(book.lights.find((row) => row.id === 5).frozen, true)
  assert.equal(book.freezeLog[1].evidence, 'nessie:signed-post/1')
  assert.equal(active(book) + book.charges, 142)
  assert.equal(book.freezeLog.map((line) => line.reason).join(','), 'passing on,abandoning citizenship')
})

test('the one-estate check covers the first eight', () => {
  let book = grantYes(seatYeses(createMint()), 'keeper')
  book = issueEstate(book, 9)
  assert.throws(() => grant(book, 9, 'Arutha'), /second estate/)
  assert.equal(book.holders[3], 'Arutha')
  assert.equal(book.holders[1], 'the Keeper')
  assert.equal(book.holders[2], "the Keeper's household estate")
})

test('relight clears the freeze ballot', () => {
  let book = createMint()
  book = freezeYes(book, 1, [book.judge, 'seat-2', 'seat-3', 'keeper'])
  book = freeze(book, 1, { evidence: 'The judge seat submits the record.' })
  book = petitionRelight(book, 1, 'seat-2')
  assert.throws(() => considerRelight(book, 1, 'seat-2'), /four yeses/)
  book = lightYes(book, 1, 'relight', 'seat-1')
  book = lightYes(book, 1, 'relight', 'seat-2')
  book = lightYes(book, 1, 'relight', 'seat-3')
  book = lightYes(book, 1, 'relight', 'keeper')
  book = considerRelight(book, 1, 'seat-2')
  assert.equal(book.lights.find((row) => row.id === 1).frozen, false)
  assert.equal(book.ballots[freezeKey(1, 0)], undefined)
  assert.throws(() => freeze(book, 1, { evidence: 'The judge seat submits the record.' }), /judge seat/)
  assert.equal(active(book) + book.charges, 142)
})

test('a yes built from the current round and posted in the log counts', () => {
  let book = createMint()
  book = lightYes(book, 4, 'freeze', book.judge)
  const key = freezeKey(4, 0)
  assert.equal(book.ballots[key].votes[book.judge], 'yes')
  assert.equal(book.log.length, 1)
  assert.equal(book.log[0].at, POSTED)
  assert.equal(book.log[0].key, key)
  assert.equal(book.log[0].voter, book.judge)
})

test('a bare key is refused, and a yes with no post or an unopened round does not count', () => {
  const book = createMint()
  assert.throws(() => yes(book, '0xabc', 'seat-1'), /retired/)
  assert.throws(() => yes(book, { key: '0xabc' }, 'seat-1'), /retired/)
  const quiet = yes(book, { id: 4, kind: 'freeze' }, 'seat-1')
  assert.equal(quiet.log.length, 0)
  assert.equal(quiet.ballots[freezeKey(4, 0)], undefined)
  const early = yes(book, { id: 4, kind: 'freeze', round: 1, postedAt: POSTED }, 'seat-1')
  assert.equal(early.log.length, 0)
  assert.equal(early.ballots[freezeKey(4, 0)], undefined)
  assert.equal(early.ballots[freezeKey(4, 1)], undefined)
  const missing = yes(book, { id: 99, kind: 'freeze', postedAt: POSTED }, 'seat-1')
  assert.equal(missing.log.length, 0)
  const source = read('leaf/mint/src/FireMint.sol')
  assert.equal(/function yes\(bytes32/.test(source), false)
  assert.equal(source.includes('function yesGrant'), true)
})

test('an earlier ballot is dead after release bumps the round', () => {
  let book = createMint()
  book = lightYes(book, 4, 'freeze', book.judge)
  book = lightYes(book, 4, 'freeze', 'seat-2')
  book = lightYes(book, 4, 'freeze', 'seat-3')
  book = lightYes(book, 4, 'freeze', 'keeper')
  const posted = book.log.length
  book = freeze(book, 4, { evidence: 'The judge seat submits the record.' })
  assert.equal(roundOf(book, 4), 1)
  assert.equal(book.ballots[freezeKey(4, 0)], undefined)
  const missed = yes(book, { id: 4, kind: 'freeze', round: 0, postedAt: POSTED }, book.judge)
  assert.equal(missed.log.length, posted)
  assert.equal(missed.ballots[freezeKey(4, 1)], undefined)
  assert.throws(() => freeze(book, 4, { evidence: 'The judge seat submits the record.' }), /judge seat/)
})

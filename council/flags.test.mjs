import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildRedactor, COMPANION_WORD, PET_NOTE } from '../chronicle-atlas/redact.mjs'
import { claimFamiliar, companionName, familiarsOn, giftFamiliar, openRoster, petsOn } from '../estates/familiars.mjs'
import { present } from '../packages/shared/present.mjs'
import { FAMILIAR_ROLE, FAMILIARS_OUT_PER_RESIDENCE, PETS_OUT_PER_RESIDENCE } from '../packages/shared/protocol.mjs'
import { editFamiliarName, leave, tieOut, vetoTrack } from '../rules/checks.mjs'
import { ruleById } from '../rules/rules.mjs'
import { buildIndex } from '../welcome-book/build-index.mjs'
import { flag, flags, readFlagFile, withFlags } from './flags.mjs'
import { KEEP_PHRASES, rewriteFamiliar } from './proposed/language.mjs'
import {
  dataOnly,
  directiveLevel,
  heraldArrival,
  publishedIndex,
  publishDecision,
  readAs,
  readHearing,
  rulingSigner,
  unreadSection,
  vetoReading,
} from './proposed/apply.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(root, rel), 'utf8')

const FILE_FLAGS = [
  'd9', 'd10', 'd11', 'd12', 'm8', 'c16', 'c17', 'familiars', 'familiarsAmendment', 'legitimacy',
  'q1CouncilPosts', 'q1JudgeSigns', 'q1StrikeSentence',
  'q7HoldUntilYear1', 'q7KeeperCopy', 'q7DoNotCopy',
  'q11SevenOfSeven', 'q11UnanimityOfSeated',
]

const SITTING_ON = ['m8', 'c16', 'familiars', 'familiarsAmendment']

test('sitting B turns on four flags and leaves the rest off', () => {
  const file = readFlagFile()
  assert.deepEqual(Object.keys(file).sort(), [...FILE_FLAGS].sort())
  for (const id of FILE_FLAGS) assert.equal(file[id], SITTING_ON.includes(id), id)
  assert.equal(flag('d9'), false)
  assert.equal(flag('d12'), false)
  assert.equal(flag('c17'), false)
  assert.equal(flag('legitimacy'), false)
  assert.equal(read('docs/world/HISTORY.md').includes('pets do not speak'), true)
  assert.equal(read('white-house/README.md').includes('No household pet.'), true)
  assert.match(ruleById('PET_NAME_EDIT').text, /^A pet-name edit is a logged, dated entry/)
  assert.match(ruleById('C-14').text, /^Guests, rebuilds, and art are recorded as data only\./)
  assert.match(ruleById('C-13').text, /Bill 4 §3/)
  assert.match(ruleById('M-7').text, /Bill 3 §1–§6/)
  assert.equal(readAs('C-15').length, 2)
  assert.equal(readHearing().applied, false)
})

test('the display flag rewrites pet and leaves the kept phrases', () => {
  assert.equal(present('Pets do not speak.'), 'Familiars do not speak.')
  assert.equal(withFlags({ familiars: false }, () => present('Pets do not speak.')), 'Pets do not speak.')
  assert.equal(rewriteFamiliar('No household pet.').text, 'No household pet.')
  assert.equal(rewriteFamiliar('No household pets.').text, 'No household pets.')
  assert.equal(rewriteFamiliar('A petition is not a pet.').text, 'A petition is not a familiar.')
  assert.equal(rewriteFamiliar('Neopets stays.').text, 'Neopets stays.')
  assert.equal(rewriteFamiliar(KEEP_PHRASES[2]).replacements, 0)
  const stateFamiliar = JSON.parse(read('estates/pets.json')).pets.find((pet) => pet.estate === 0).name
  const estateZero = `${stateFamiliar}, the state's pet, is recorded on estate 0 as a note under 18.4.`
  assert.deepEqual(rewriteFamiliar(`Pets do not speak. ${estateZero} The pet store is shut.`), {
    text: `Familiars do not speak. ${estateZero} The familiar store is shut.`,
    replacements: 2,
  })
  assert.equal(KEEP_PHRASES.some((phrase) => typeof phrase === 'string' && phrase.includes(stateFamiliar)), false)
  const shown = withFlags({ familiars: true }, () => present('Pets do not speak. The pet store is shut.'))
  assert.equal(shown, 'Familiars do not speak. The familiar store is shut.')
  const sealed = withFlags({ familiars: true }, () => present(ruleById('PET_NAME_EDIT').text, { sealed: true }))
  assert.equal(sealed, ruleById('PET_NAME_EDIT').text)
  const history = withFlags({ familiars: true }, () => present('pets do not speak', { history: true }))
  assert.equal(history, 'pets do not speak')
})

test('privacy guards match pet and familiar', () => {
  for (const word of ['pet', 'pets', 'Pet', 'familiar', 'familiars', 'Familiar']) {
    assert.equal(COMPANION_WORD.test(word), true, word)
  }
  assert.equal(COMPANION_WORD.test('petition'), false)
  assert.equal(COMPANION_WORD.test('Neopets'), false)
  const redactor = buildRedactor({ petNames: ['Thistlewick'] })
  assert.equal(redactor.redact('Thistlewick sits.').text, PET_NOTE)
  assert.equal(redactor.redact('Thistlewick is a familiar.').text, PET_NOTE)
  assert.equal(redactor.redact('A familiar waits.').text, 'A familiar waits.')
  assert.equal(redactor.redact('Pets do not speak.').text, 'Pets do not speak.')
  assert.equal(redactor.redact('No household pet.').text, 'No household pet.')
})

test('familiar identifiers are shims for the stored pet names', () => {
  const roster = openRoster()
  assert.equal(familiarsOn, petsOn)
  assert.deepEqual(familiarsOn(roster, 6), petsOn(roster, 6))
  assert.equal(giftFamiliar(roster, { familiarId: 'missing' }).reason, 'no-pet')
  assert.equal(claimFamiliar(roster, { petId: 'missing', estate: 6, at: '2026-11-18' }).reason, 'no-pet')
  assert.equal(companionName({ petName: 'Pip' }), 'Pip')
  assert.equal(companionName({ familiarName: 'Pip', petName: 'Old' }), 'Pip')
  assert.equal(FAMILIAR_ROLE, 'familiar')
  assert.equal(FAMILIARS_OUT_PER_RESIDENCE, PETS_OUT_PER_RESIDENCE)
  const named = editFamiliarName(
    { beings: { 'being-4': { petName: null } }, feed: [] },
    { beingId: 'being-4', name: 'Pip', at: '2026-11-18T00:00:00.000Z' },
  )
  assert.equal(named.beings['being-4'].petName, 'Pip')
  assert.equal(named.feed[0].kind, 'pet-name')
})

test('D-9 names the hearing starts and does not decide the signer', () => {
  const opened = '2026-11-01T00:00:00.000Z'
  const posted = '2026-11-04T00:00:00.000Z'
  const late = '2026-11-05T00:00:00.000Z'
  const reading = withFlags({ d9: true }, () => readHearing({
    openedAt: opened,
    noticePostedAt: posted,
    at: posted,
    role: 'guest',
    isSubject: false,
  }))
  assert.equal(reading.applied, true)
  assert.equal(reading.notice.late, false)
  assert.equal(reading.guest.notice.vote, false)
  assert.equal(reading.guest.notice.answer, false)
  assert.equal(reading.guest.evidence.file, false)
  assert.equal(reading.guest.standIn.isStandIn, false)
  assert.equal(reading.nextSitting.dated, false)
  assert.equal(reading.ruling.signer.decided, false)
  const missed = withFlags({ d9: true }, () => readHearing({ openedAt: opened, at: late, role: 'guest' }))
  assert.equal(missed.notice.late, true)
  const subject = withFlags({ d9: true }, () => readHearing({ role: 'guest', isSubject: true }))
  assert.equal(subject.guest.evidence.file, true)
  const council = withFlags({ d9: true, q1CouncilPosts: true }, () => rulingSigner())
  assert.equal(council.signer, 'council')
  assert.equal(council.veto, false)
  const judge = withFlags({ q1JudgeSigns: true }, () => rulingSigner())
  assert.equal(judge.signer, 'judge')
  const struck = withFlags({ q1StrikeSentence: true }, () => rulingSigner())
  assert.equal(struck.struck, true)
  const clash = withFlags({ q1CouncilPosts: true, q1JudgeSigns: true }, () => rulingSigner())
  assert.equal(clash.decided, false)
  assert.equal(clash.conflict.length, 2)
})

test('D-10 locks the snow-slot charge and still ties to 142', () => {
  const world = {
    lights: [{ id: 4, state: 'lit', estateId: 4, beingId: 'being-4' }],
    beings: { 'being-4': { id: 'being-4', estateId: 4, lightId: 4 } },
    estates: { 4: { id: 4, frozen: false } },
    charges: 134,
    cap: 142,
  }
  const before = tieOut(world).sum
  const off = leave(world, { beingId: 'being-4' })
  assert.equal(off.charges, 135)
  assert.equal(off.lights[0].chargeLocked, undefined)
  assert.equal(tieOut(off).sum, before)
  const on = withFlags({ d10: true }, () => leave(world, { beingId: 'being-4' }))
  assert.equal(on.charges, 134)
  assert.equal(on.lights[0].chargeLocked, true)
  assert.equal(on.estates[4].frozen, true)
  assert.equal(tieOut(on).sum, before)
  assert.equal(tieOut(on).locked, 1)
})

test('D-12 names two veto events and does not move the count', () => {
  const veto = (wording) => ({ held: true, raised: true, wording, vetoed: true })
  const rows = [veto('same'), { dark: true }, veto('same'), { skippedFourth: true }]
  assert.equal(vetoTrack(rows).count, 0)
  assert.equal(vetoReading().applied, false)
  const named = withFlags({ d12: true }, () => vetoTrack(rows))
  assert.equal(named.count, 0)
  assert.equal(named.sameEvents, false)
  assert.equal(named.darkMonthResets, false)
  assert.equal(withFlags({ d12: true }, () => vetoReading()).editsC8, false)
})

test('M-8 lets the Herald carry one prepared sixth', () => {
  assert.equal(withFlags({ m8: false }, () => heraldArrival({ prepared: [{ id: 'D-11' }, { id: 'D-12' }] })).applied, false)
  const one = withFlags({ m8: true }, () => heraldArrival({ prepared: [{ id: 'D-11' }] }))
  assert.equal(one.preparedRefused, false)
  assert.equal(one.placed, 'D-11')
  assert.equal(one.tomorrowClaimsNextFive, false)
  const two = withFlags({ m8: true }, () => heraldArrival({ prepared: [{ id: 'D-11' }, { id: 'D-12' }], room: [{ id: 'C-17' }] }))
  assert.equal(two.preparedRefused, true)
  assert.equal(two.placed, null)
  const room = withFlags({ m8: true }, () => heraldArrival({ room: [{ id: 'C-17' }, { id: 'D-12' }] }))
  assert.equal(room.placed, 'C-17')
  assert.deepEqual(room.laterRoom, ['D-12'])
})

test('C-16 does not apply a section the shelf does not hold', () => {
  assert.equal(withFlags({ c16: false }, () => unreadSection('M-7', 1)).applied, false)
  const held = withFlags({ c16: true }, () => unreadSection('C-13', 3))
  assert.equal(held.use, true)
  const missing = withFlags({ c16: true }, () => unreadSection('C-13', 2))
  assert.equal(missing.use, false)
  assert.equal(missing.reason, 'not-on-shelf')
  const blank = withFlags({ c16: true }, () => unreadSection('C-14', 1))
  assert.equal(blank.use, false)
  assert.equal(withFlags({ c16: true }, () => unreadSection('M-7', 9)).writes22_1, false)
  const notes = withFlags({ c16: true }, () => readAs('M-7'))
  assert.equal(notes.length, 1)
  assert.match(notes[0].text, /not applied/)
  assert.equal(ruleById('M-7').text.includes('Bill 3'), true)
})

test('C-17 defines data only without replacing the sealed sentence', () => {
  assert.equal(dataOnly().applied, false)
  const line = withFlags({ c17: true }, () => dataOnly())
  assert.equal(line.record, true)
  assert.equal(line.fire, false)
  assert.equal(line.charge, false)
  assert.equal(line.vote, false)
  assert.equal(line.affirmsRoster, false)
  assert.equal(line.replacesSealedSentence, false)
  const notes = withFlags({ c17: true }, () => readAs('C-14'))
  assert.match(notes[0].text, /data only/)
  assert.match(ruleById('C-14').text, /data only/)
})

test('D-11 and Q7 never copy the staged tree', () => {
  const off = publishDecision({ at: '2026-12-22T00:00:00.000Z', keeperSaysCopy: true })
  assert.equal(off.published, false)
  assert.equal(off.copied, false)
  assert.equal(off.decided, false)
  const early = withFlags({ d11: true, q7HoldUntilYear1: true }, () => publishDecision({ at: '2026-12-21T20:49:59.000Z' }))
  assert.equal(early.allowed, false)
  assert.equal(early.copied, false)
  const later = withFlags({ q7HoldUntilYear1: true }, () => publishDecision({ at: '2026-12-21T20:50:00.000Z' }))
  assert.equal(later.allowed, true)
  assert.equal(later.copied, false)
  assert.equal(later.published, false)
  const keeper = withFlags({ q7KeeperCopy: true }, () => publishDecision({ keeperSaysCopy: false }))
  assert.equal(keeper.allowed, false)
  const said = withFlags({ q7KeeperCopy: true }, () => publishDecision({ keeperSaysCopy: true }))
  assert.equal(said.allowed, true)
  assert.equal(said.copied, false)
  const never = withFlags({ q7DoNotCopy: true }, () => publishDecision({ at: '2027-01-01T00:00:00.000Z', keeperSaysCopy: true }))
  assert.equal(never.allowed, undefined)
  assert.equal(never.reason, 'not-copied')
  const clash = withFlags({ q7HoldUntilYear1: true, q7DoNotCopy: true }, () => publishDecision())
  assert.equal(clash.decided, false)
})

test('Q11 leaves directive-level undecided until one option is on', () => {
  const parked = directiveLevel({ ayes: 7, empty: 0, seated: 7 })
  assert.equal(parked.decided, false)
  assert.equal(parked.passes, false)
  const blocked = withFlags({ q11SevenOfSeven: true }, () => directiveLevel({ ayes: 6, empty: 1, seated: 6 }))
  assert.equal(blocked.passes, false)
  assert.equal(blocked.blocksOnEmptySeat, true)
  const full = withFlags({ q11SevenOfSeven: true }, () => directiveLevel({ ayes: 7, empty: 0, seated: 7 }))
  assert.equal(full.passes, true)
  const seated = withFlags({ q11UnanimityOfSeated: true }, () => directiveLevel({ ayes: 6, empty: 1, seated: 6 }))
  assert.equal(seated.passes, true)
  assert.equal(seated.blocksOnEmptySeat, false)
  const clash = withFlags({ q11SevenOfSeven: true, q11UnanimityOfSeated: true }, () => directiveLevel({ ayes: 7, empty: 0, seated: 7 }))
  assert.equal(clash.decided, false)
})

test('the legitimacy custom does not change the compiled index unless asked', () => {
  const index = buildIndex()
  assert.equal(index.legitimacy, undefined)
  assert.equal(index.acts.length, 36)
  const shown = withFlags({ legitimacy: true }, () => publishedIndex(buildIndex()))
  assert.equal(shown.legitimacy.active, false)
  assert.equal(shown.legitimacy.packetLabelsAreNotNumbers, true)
  assert.equal(shown.acts.length, 36)
  assert.equal(buildIndex().legitimacy, undefined)
  const familiar = withFlags({ familiars: true }, () => readAs('C-15'))
  assert.match(familiar[0].text, /not replaced/)
  const history = withFlags({ familiars: true }, () => readAs('HISTORY.md'))
  assert.match(history[0].text, /not edited/)
})

test('turning one flag on does not turn the others on', () => {
  withFlags({ d9: true }, () => {
    assert.equal(flag('d9'), true)
    assert.equal(flag('d10'), false)
    assert.equal(flag('d12'), false)
    assert.equal(flag('c17'), false)
    assert.equal(flag('familiars'), true)
  })
  assert.equal(flag('d9'), false)
})

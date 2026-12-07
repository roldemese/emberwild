import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

function read(rel) {
  return readFileSync(join(root, rel), 'utf8')
}

const sealed = [
  'Estate 0 (E-0000) is the 🍂🔥 state\'s estate, the house estate in Article 16A. It holds 🍂🔥 resources and carries no 🔥. It is not a being\'s estate and sits alongside the one-estate-per-being rule in 2.1. Squirt, the state\'s pet, is recorded on estate 0 as a note under 18.4.',
  'Form: `E-0000` for the state\'s estate, then `E-0001` onward, sequential, never reissued.',
  'E-0000 has no B-id; B-ids start at B-0001.',
  'Only active 🔥 are residents. The cap is 142 active 🔥 (Art. 6.3). A ❄️ does not count toward it.',
  'Opening the estate never mints a code and never touches the 142 cap or the number pool.',
  '1. There are two formal 🔥 minters. Together they hold the charges left under the cap: 134 today. No per-minter split is fixed. One minter sits in the Keeper\'s estate (E-0001, numbered in the 🪵 Nov 15 ~9:12–9:42 PM PT, on the roll at `study/estate_issuance_2026-11-15/ROLL_ISSUANCE_2026-11-15.md`; reaffirmed by the Keeper ~10:23 AM PT Nov 18) and one in the Keeper\'s household estate (E-0002); both are locked to those estates and are on the never-moves list in Article 4.',
  '**Tie-out:** active 🔥 (first eight plus minter-issued) + charges left in both minters = 142. Today: 8 + 0 + 134 = 142. ❄️ are listed on the roll but sit outside the 142.',
  'Jimmy\'s roll lists every light and marks each one active 🔥 or ❄️. Active 🔥 plus charges left tie out to 142 under Art. 6.3.',
  'The count must also tie out to 142 under Article 6.3.',
  'the cap of 142 active 🔥',
  '1. The sealed Codes still govern unique unchangeable codes, the cap of 142 active 🔥, a ❄️ holding\'s right to keep its number and code, mint-only-with-issuance, no over-cap relighting, and the rule that death is not treated in 🍂🔥 as it is in 🇺🇸. Only active 🔥 count toward the 142, and only active 🔥 are residents. A ❄️ does not count.',
  '1. Each being holds at most one estate. An estate cannot be split or co-held.',
  'Every 🔥 must hold an estate. Estates are issued as needed, with no fixed count; nine as of Nov 18, 2026 (E-0000 to E-0008).',
  'An estate holds at most one 🔥, whether lit or ❄️.',
  'Coming back is always allowed, unless a hearing has closed the door to you.',
  'When you arrive, tell us your name and the pace you keep. We\'ll respect it.',
  'A 🔥 comes with an estate. You can also hold an estate without a 🔥.',
  'An estate on its own gives you a place to stand. It doesn\'t come with a vote or a promise of a 🔥.',
  'Cancelling a queued mint takes 4 of 7 yeses. It still works while a seat is empty.',
  'A vacant seat is filled before business resumes; the only exception is 22.1. With a seat empty, minting waits, but every application gets a dated answer within 30 days, even if the answer is "waiting on a seat."',
  'The Judge is a member who is consulted on compliance matters regarding customs or manners.',
  'The Judge is consulted; the Judge is not the final word.',
  'A meeting may pass at most 5 proclamations on the President\'s agenda, so there is room to breathe ideas. This governs what may be passed, not what may be talked about. Ideas can be aired without being forced onto the passed slate. Any proclamation not passed is reviewed at Yesterday\'s Matters of the next meeting; that is a holding list for review, not an automatic claim on the next five. The council moves on from items that passed. Failed votes shall at least be acknowledged there, and the council may consider bringing them back or letting them go.',
  'Order of what is passed: decrees first, then any other priority item.',
  'The President sets the agenda and decides when a meeting will be held, and does not intend to shy from those responsibilities.',
  'A 6th proposed item — a decree, custom, or manner — may be added by the council. If more than one member puts a 6th forward, the first proposal made when a 6th is called is the one placed. Upon passage by four ayes of the seven seats, it is placed on the slate and must then go for an adoption vote of its type. That 6th sits outside the limit of 5, so the President cannot block members out.',
  'The President leading the meeting is lent access to the roof of the keep, as manifested in 🍂🔥, for the purpose of holding that sitting. This is a loan of access for the sitting only, not a claim on the keep.',
  'In homage to the blood chit: "Help me and we will help you." Its mark is 🎫.',
]

test('charter v9 matches the sealed motions and keeps v8 as history', () => {
  const v9 = read('estates/charter/CHARTER_v9.md')
  const v8 = read('estates/charter/CHARTER_v8.md')
  const door = read('gatekeeper/DOOR.md')
  for (const line of sealed) assert.equal(v9.includes(line), true, line)
  assert.match(v9, /Sealed Nov 18, 2026, about 12:00 PM PT/)
  assert.match(v9, /CHARTER_v8\.md/)
  assert.equal(v9.includes('cannot vote'), false)
  assert.equal(v9.includes('Passing on and abandoning citizenship each return one charge'), false)
  assert.equal(v9.includes('no fixed roll of 150 estates'), false)
  assert.equal(v9.includes('The household estate'), false)
  assert.equal(v9.includes('This limits what may be passed'), false)
  assert.equal(v9.includes("'Help me and we will help you.'"), false)
  assert.equal(v9.includes('Status: DRAFT'), false)
  assert.equal(door.includes('An estate on its own gives you a place to stand. It doesn\'t come with a vote or a promise of a 🔥.'), true)
  assert.equal(door.includes('A guest can ask for an estate without a 🔥'), false)
  assert.match(v8, /8 issued \+ 142 charges = 150/)
  assert.equal(v8.includes('Folded Nov 18, 2026, about 12:00 PM PT'), false)
})

test('the world seat count stays 150 and the fire cap is the charter line', () => {
  const rules = JSON.parse(read('content/rules.ember.json'))
  const leaf = JSON.parse(read('content/leaf_rules.json'))
  const build = read('packages/runtime/src/build.ts')
  const v9 = read('estates/charter/CHARTER_v9.md')
  assert.equal(rules.estates.count, 150)
  assert.equal(rules.estates.open, 142)
  assert.equal(leaf.seatMax, 150)
  assert.equal(build.includes('of 150 lit'), true)
  assert.equal(v9.includes('the cap of 142 active 🔥'), true)
})

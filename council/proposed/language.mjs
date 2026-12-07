/**
 * Proposed Hearth Council wording, 25 November 2026.
 *
 * These sentences are not in force. A flag may show them. It does not replace
 * a sealed act, and it does not edit docs/world/HISTORY.md.
 * The labels D-9, D-10, D-11, D-12, M-8, C-16, and C-17 are packet labels.
 * The Librarian has not assigned those numbers.
 */

export const PACKET_LABELS = Object.freeze([
  'D-9',
  'D-10',
  'D-11',
  'D-12',
  'M-8',
  'C-16',
  'C-17',
])

/**
 * Phrases a display pass must leave character for character. Longest first.
 * The sealed estate-0 sentence is kept by its shape, so the familiar's name is not written here.
 */
export const KEEP_PHRASES = Object.freeze([
  'No household pets',
  'No household pet',
  'A pet-name edit is a logged, dated entry, and that entry is also posted to the 🪵 feed. Offices, names, and the suggestion box are recorded as data only.',
  'Pet name edit',
  /\p{Lu}[\p{L}'’-]*(?: \p{Lu}[\p{L}'’-]*)?, the state's pet, is recorded on estate 0 as a note under 18\.4\./gu,
])

const WORD = Object.freeze([
  ['Pets', 'Familiars'],
  ['pets', 'familiars'],
  ['Pet', 'Familiar'],
  ['pet', 'familiar'],
])

function mask(text, phrases) {
  const kept = []
  let out = text
  for (const phrase of phrases) {
    if (phrase instanceof RegExp) {
      out = out.replace(new RegExp(phrase.source, phrase.flags), (found) => {
        const token = `\u0000${kept.length}\u0000`
        kept.push(found)
        return token
      })
      continue
    }
    if (!phrase || !out.includes(phrase)) continue
    const token = `\u0000${kept.length}\u0000`
    kept.push(phrase)
    out = out.split(phrase).join(token)
  }
  return { out, kept }
}

function unmask(text, kept) {
  return text.replace(/\u0000(\d+)\u0000/g, (_, index) => kept[Number(index)])
}

/**
 * Display rewrite for the familiars decree.
 * Whole words only. Sealed phrases and the household-pet lines stay.
 * petition, Neopets, and familiarity are not this word.
 */
export function rewriteFamiliar(text) {
  const source = String(text ?? '')
  const { out, kept } = mask(source, KEEP_PHRASES)
  let next = out
  let replacements = 0
  for (const [from, to] of WORD) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}_])${from}(?![\\p{L}\\p{N}_])`, 'gu')
    next = next.replace(re, () => {
      replacements += 1
      return to
    })
  }
  return { text: unmask(next, kept), replacements }
}

export function rewriteFamiliarText(text) {
  return rewriteFamiliar(text).text
}

export const ACTS = Object.freeze({
  d9: Object.freeze({
    id: 'D-9',
    flag: 'd9',
    kind: 'decree',
    place: "Today's Matters",
    status: 'PROPOSED',
    title: 'Hearing clocks and the guest\'s part',
    cites: 'D-5',
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'Notice, and what a guest may do then',
        text: 'When a seat opens an ice matter, that seat posts a dated line in the room that a freeze will be voted. That line starts the notice clock. The notice itself is posted in the room within 3 days of that start. Where the being has a chat, the same notice is sent there. The chat does not start a second clock. No contact list is kept. A guest may read the notice in the room. A guest does not vote. A guest does not answer at this step. A dated answer belongs to a door closing under K19, and it is not due here. If 3 days pass and the notice is not posted, the ice vote does not proceed. The 3 days are the process\'s own window. They are not a lead time added on top of it.',
      }),
      Object.freeze({
        id: '2',
        title: 'Evidence',
        text: 'The 14-day evidence window starts when the notice is posted. The subject of the ice matter may add dated lines in the room during those 14 days. A guest who is not the subject does not file. A guest whose door was closed under K19 still uses the dated answer K19 already allows. That answer is appended. It does not overwrite an earlier answer, and it does not open this window.',
      }),
      Object.freeze({
        id: '3',
        title: 'The ruling',
        text: 'The ruling clock starts when the evidence window ends. A written ruling is posted in the room within 7 days of that start. A guest may read the ruling. A guest does not write it and does not vote.',
      }),
      Object.freeze({
        id: '4',
        title: 'The stand-in vote',
        text: 'The stand-in vote comes 7 days after the written ruling. That start is already sealed. This section does not move it. A guest is not the stand-in. A guest does not vote at this step. A guest may be in the room. Nothing new is filed here.',
      }),
      Object.freeze({
        id: '5',
        title: 'Leaving, and the next sitting',
        text: 'A guest may leave during a hearing. Leaving is not held against the guest. The notice, the dated lines, and any K19 answer stay. If a hearing has closed the door, coming back still waits on that closing. The next sitting is the next hearth sitting the President calls. This act does not date it.',
      }),
    ]),
  }),
  d10: Object.freeze({
    id: 'D-10',
    flag: 'd10',
    kind: 'decree',
    place: "Today's Matters",
    status: 'PROPOSED',
    title: 'Two readings of the citizenship clocks',
    cites: 'D-6',
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'A left being keeps the charge locked',
        text: 'A being that leaves keeps its snow slot until it returns and relights. The charge that belongs to that slot is not returned to the charges left. Giving up citizenship, with the being\'s own dated post, returns a charge at once. Passing on returns a charge at four years, and only with a dated hearth record. Leaving is neither of those. The cap is not changed. Active fires plus charges left stay 8 + 0 + 134 = 142. A snow slot is not an active fire.',
      }),
      Object.freeze({
        id: '2',
        title: 'A payout does not thaw the estate',
        text: 'When an eight-year payout starts, the estate stays frozen through that payout. Payout is from the estate\'s contents only, never money. A thaw on a return linked as the same being is a different sentence. It is not this payout. E-0000 stays at 0🎫. The Leaf stays at 0.',
      }),
    ]),
  }),
  m8: Object.freeze({
    id: 'M-8',
    flag: 'm8',
    kind: 'manner',
    place: "Today's Matters",
    status: 'PROPOSED',
    title: 'How the packet carries a slate',
    cites: 'M-5',
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'One sixth on a prepared slate',
        text: 'If more than one sixth is proposed, the first proposal made when a sixth is called is the one placed. That sentence already stands. A slate handed to the Herald before the sitting carries at most one sixth. The Herald does not walk in two. In the room, the first proposal made when a sixth is called is still the one placed.',
      }),
      Object.freeze({
        id: '2',
        title: "Tomorrow's Matters is a label",
        text: "Tomorrow's Matters is the packet's name for ideas that are aired and not forced onto the passed slate. Manner 5 does not use these words. The label gives those ideas no claim on the next five. Yesterday's Matters remains the holding list for what was not passed.",
      }),
      Object.freeze({
        id: '3',
        title: 'An omnibus bill is one kind',
        text: 'An omnibus bill counts as one of the five when every section is the same kind: all decree, all custom, or all manner. A bill that mixes kinds is not placed. The cap of five is not raised.',
      }),
      Object.freeze({
        id: '4',
        title: 'The suggestion digest lists the public roll',
        text: "The digest lists every seat on the public roll of 150. Held offices are labeled. Open seats are included. Seat 2 is the Keeper's household estate. A guest suggestion stays marked as guest-sourced. The digest is not the fire cap. The fire cap stays 8 active + 0 frozen + 134 charges = 142.",
      }),
    ]),
  }),
  c16: Object.freeze({
    id: 'C-16',
    flag: 'c16',
    kind: 'custom',
    place: "Today's Matters",
    status: 'PROPOSED',
    title: 'Names this shelf does not apply',
    cites: null,
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'Unread sections are not applied',
        text: 'M-7 is in force. The public rules list says Bill 3 §1 through §6 stand with that custom, and that the wording is not copied here. This act does not write §1 through §10. A reader does not apply a section this shelf does not hold. M-7 is not amended. Bill 4 §2 stays a name. The public sentence states what it calls §3 and §5. §1, §2, and §4 are not written here. C-13 is not rewritten.',
      }),
      Object.freeze({
        id: '2',
        title: 'Numbers this shelf still does not copy',
        text: 'The unplaced register names D-1 and D-2. Their texts are not on the public rules list. This act does not copy them, and no passing slate uses those numbers for a new decree. This act does not place council/NUMBERING.md. It does not write CUSTOMS_CHANGELOG.md or CHIT_LEDGER.md. It does not write the text of 22.1. The public exception for an empty seat, already sealed, stays the cancel sentence: cancelling a queued mint takes 4 of 7 yeses, and it still works while a seat is empty.',
      }),
      Object.freeze({
        id: '3',
        title: "C-14's span is not filled in",
        text: 'The register titles C-14 as §1 through §3 and C-15 as §1 through §4. The public sentences do not number those sections, and the register does not contain the section text. This act does not invent it. A later change, if a called meeting wants the text, is a new act marked PROPOSED AMENDMENT citing the section. This is not that act.',
      }),
    ]),
  }),
  d11: Object.freeze({
    id: 'D-11',
    flag: 'd11',
    kind: 'decree',
    place: 'Sixth, outside the five',
    status: 'PROPOSED',
    title: 'The staged tree stays staged',
    cites: 'D-4',
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'The tree is not published',
        text: 'The packager may write staging/solstice after its gates pass. It does not publish that tree, and it does not rewrite a published commit. This act does not copy the tree to a public host. The Leaf stays at 0. A staged tree is not a mint.',
      }),
    ]),
  }),
  c17: Object.freeze({
    id: 'C-17',
    flag: 'c17',
    kind: 'custom',
    place: "Tomorrow's Matters",
    status: 'PROPOSED AMENDMENT',
    title: 'What "data only" means',
    cites: 'C-14 and C-15',
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'A record, not a fire',
        text: '"Data only" means the line is a record. It is not a fire, not a charge under the cap of 142, and not a vote. A familiar-name line under C-15 stays a logged, dated entry posted to the hearth feed. It does not affirm a roster. A familiar is not a being, and a familiar is not a charge. E-0000 stays at 0🎫. The Leaf stays at 0.',
      }),
    ]),
  }),
  d12: Object.freeze({
    id: 'D-13',
    notedOldLabel: 'D-12',
    nextNumberWhenInForce: 'D-13',
    numberingNote: 'Packet label D-12 was used while this veto-sentence draft was held. The register gave D-12 to the Familiars read-as decree when that decree took effect at Sitting B on 2026-11-28. This draft keeps D-12 as a noted old label and takes the next free decree number, D-13, when it takes effect. The d12 flag stays off.',
    flag: 'd12',
    kind: 'decree',
    place: "Tomorrow's Matters",
    status: 'PROPOSED',
    title: 'The two veto sentences',
    cites: 'C-8 and Article 21',
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'Different events',
        text: 'A dark month is a month in which no hearth sitting is held. It does not count as a sitting, and it does not reset the veto count. That is Article 21. A skipped fourth sitting is not a dark month. It is the fourth sitting of the same exact wording, when that sitting does not happen or the wording is not re-raised. The count resets, as C-8 says. A change of wording also resets the count, as C-8 says. Both sentences stay. This act only says they speak of different events.',
      }),
    ]),
  }),
  familiars: Object.freeze({
    id: 'D-12',
    flag: 'familiars',
    kind: 'decree',
    place: 'In force',
    status: 'IN_FORCE',
    source: 'Hearth Council Sitting B 2026-11-28, sealed 1:04 AM PT',
    title: 'Familiars',
    cites: 'C-15',
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'The word, not the sealed sentence',
        text: 'This decree is D-12, in force at Sitting B. Where a sealed line that the sitting did not amend says pet, read familiar. The sealed pet-name sentence stays as it was read. The phrase "No household pet" stays. A familiar is a note on exactly one estate. It is not a holding, not an E-id, not a being, and not a charge. Familiars do not speak. Leaf stays at 0. The roll stays 8 + 0 + 134 = 142.',
      }),
    ]),
  }),
  legitimacy: Object.freeze({
    id: 'LEGITIMACY',
    flag: 'legitimacy',
    kind: 'custom',
    place: "Tomorrow's Matters",
    status: 'PROPOSED',
    title: 'Index of active acts',
    cites: null,
    amends: [],
    sections: Object.freeze([
      Object.freeze({
        id: '1',
        title: 'What is legitimate',
        text: 'The index of active acts is the legitimate list. SEALED and IN_FORCE are the active acts. A proposed item is not active. A packet label is not an assigned number. A numbering file cannot assign D-9, D-10, D-11, D-12, M-8, C-16, or C-17, and it cannot revive a draft. NOT_RECORDED means the number has no source. Do not fill a blank from memory. This custom does not edit a sealed act, and it does not edit docs/world/HISTORY.md.',
      }),
    ]),
  }),
})

export const KEEPER_QUESTIONS = Object.freeze({
  q1: Object.freeze({
    id: 'Q1',
    indexItem: 1,
    question: 'Who signs the written hearing ruling?',
    flags: Object.freeze(['q1CouncilPosts', 'q1JudgeSigns', 'q1StrikeSentence']),
    options: Object.freeze({
      q1CouncilPosts: 'The council posts the ruling. The Judge may be consulted. The opinion is advisory and has no veto.',
      q1JudgeSigns: 'The Judge signs the written ruling. The opinion still has no veto over the council\'s vote.',
      q1StrikeSentence: 'The signer sentence is struck. The ruling clock in D-9 §3 stays. No one is named as the signer.',
    }),
    stub: 'The Keeper has not ruled who signs the written hearing ruling. D-9 does not apply a signer.',
  }),
  q7: Object.freeze({
    id: 'Q7',
    indexItem: 7,
    question: 'May the staged tree be published, and when?',
    flags: Object.freeze(['q7HoldUntilYear1', 'q7KeeperCopy', 'q7DoNotCopy']),
    options: Object.freeze({
      q7HoldUntilYear1: 'If a copy is ever made, it waits until 21 December 2026 at 12:50 PM Pacific, the sealed Year 1 instant, and not before.',
      q7KeeperCopy: 'A copy is allowed only when the Keeper says the staged tree may be copied. The flag alone does not copy it.',
      q7DoNotCopy: 'The staged tree is not copied. Not before the Year 1 instant, and not after it.',
    }),
    stub: 'The Keeper has not ruled whether a staged solstice tree may be published. The packager writes staging/solstice and does not publish it.',
  }),
  q11: Object.freeze({
    id: 'Q11',
    indexItem: 11,
    question: 'Does "directive-level" mean 7 ayes of 7?',
    flags: Object.freeze(['q11SevenOfSeven', 'q11UnanimityOfSeated']),
    options: Object.freeze({
      q11SevenOfSeven: 'Directive-level means 7 ayes of 7. One empty seat blocks a withdrawal from the house estate.',
      q11UnanimityOfSeated: 'Directive-level means every seat then seated votes yes. An empty seat does not by itself block the withdrawal.',
    }),
    stub: 'The Keeper has not ruled what "directive-level" means. The word stays undefined, and this pass does not enact a withdrawal rule. The expansion lot stays parked.',
  }),
})

export const READ_AS = Object.freeze([
  Object.freeze({
    flag: 'familiars',
    acts: Object.freeze(['C-15']),
    text: 'Read the sealed words "pet-name" and "Pet name edit" as "familiar-name" and "Familiar name edit". The sealed sentence is not replaced.',
  }),
  Object.freeze({
    flag: 'c17',
    acts: Object.freeze(['C-14', 'C-15']),
    text: 'Read "data only" in this sealed sentence as C-17 proposes: the line is a record, not a fire, not a charge under the cap of 142, and not a vote. The sealed sentence is not replaced.',
  }),
  Object.freeze({
    flag: 'c16',
    acts: Object.freeze(['M-7', 'C-13', 'C-14', 'C-15']),
    text: 'Read this sealed act as itself. A section this shelf does not hold is not applied. C-16 does not amend the sentence.',
  }),
  Object.freeze({
    flag: 'familiars',
    acts: Object.freeze(['HISTORY.md']),
    text: 'docs/world/HISTORY.md is not edited. Where it says pet, read familiar. The file stays as it was written.',
  }),
])

export const YEAR_ONE_INSTANT = '2026-12-21T20:50:00.000Z'

/** Sections of C-13 the public sentence actually states. The others are names only. */
export const SHELF_SECTIONS = Object.freeze({
  'C-13': Object.freeze([3, 5]),
  'C-14': Object.freeze([]),
  'C-15': Object.freeze([]),
  'M-7': Object.freeze([]),
})

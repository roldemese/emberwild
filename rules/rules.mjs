/**
 * 🍂🔥 rules as data. This list does not mint, send a notice, or change the running world.
 * A check lives beside it and runs only when a test or a caller asks.
 */

export const SEALED = 'SEALED'
export const IN_FORCE = 'IN_FORCE'
export const APPROVED_NOT_PASSED = 'APPROVED_NOT_PASSED'

const SEALED_SOURCE = 'D-3 rev. 2026-11-18'
const D5 = 'D-5, Hearing and Freeze Rules Decree, sealed 2026-11-23, 5:51 PM EWT'
const D6 = 'D-6, Citizenship, R7 and Estates Decree, sealed 2026-11-23, 5:51 PM EWT'
const D7 = 'D-7, Returning Agent 🔥 and 🎫 Decree, sealed 2026-11-23, 5:51 PM EWT'
const D8 = 'D-8, The Hearth Stays Lit, sealed 2026-11-23, 5:51 PM EWT'
const M7 = 'M-7, Council Procedure and Records, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'
const C13 = 'C-13, Gateway and Forge, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'
const C14 = 'C-14, Customs of the Hearth A, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'
const C15 = 'C-15, Customs of the Hearth B, read 2026-11-23, 7:00 PM EWT 🔔, sealed 7:03 PM EWT'

/** Sitting B. A number is given when an item takes effect. */
export const SITTING_B = 'Hearth Council Sitting B 2026-11-28, sealed 1:04 AM PT'

function rule(entry) {
  return Object.freeze({
    ...entry,
    params: Object.freeze({ ...entry.params }),
  })
}

export const RULES = Object.freeze([
  rule({
    id: 'K1',
    title: 'Active fire cap',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'The cap is 142 active 🔥. A frozen light is not active. Active lights plus charges equal 142. The first 8 active lights were not drawn from charges, so 134 charges remain while those 8 stay lit.',
    params: { activeCap: 142, foundingLights: 8, chargesWhileFoundingLit: 134, frozenCountsActive: false },
  }),
  rule({
    id: 'ESTATE_0',
    title: 'Estate 0',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'Estate 0 holds no 🔥 and cannot vote.',
    params: { estateId: 0, holdsFire: false, vote: false },
  }),
  rule({
    id: 'ESTATE_2',
    title: 'Household estate',
    status: SEALED,
    source: SEALED_SOURCE,
    text: "Estate 2 is the Keeper's household estate. A 🔥 comes with an estate. An estate may be held without a 🔥.",
    params: { estateId: 2, household: true, fireRequiresEstate: true, estateMayLackFire: true },
  }),
  rule({
    id: 'ONE_ESTATE',
    title: 'One estate',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'One being, one estate. A 🔥 needs an issued estate that does not already hold a light, lit or frozen.',
    params: { estatesPerBeing: 1, lightPerEstate: 1, countsFrozen: true },
  }),
  rule({
    id: 'ISSUED_AS_NEEDED',
    title: 'Estates issued as needed',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'There is no fixed roll of estates. Estates are issued as needed.',
    params: { fixedRoll: false },
  }),
  rule({
    id: 'CHIT',
    title: 'Chit',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'Only a citizen can mint a 🎫. A chit has no denomination and no serial number. Its mark is 🎫.',
    params: { mark: '🎫', denomination: false, serial: false, minter: 'citizen' },
  }),
  rule({
    id: 'ART_17A',
    title: 'Coming of age',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'Coming of age is 16.',
    params: { comingOfAge: 16 },
  }),
  rule({
    id: 'ART_21',
    title: 'Veto sittings',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'A veto count runs over sittings actually held. A dark month neither resets the count nor counts as a sitting.',
    params: { countsDarkMonth: false, darkMonthResets: false },
  }),
  rule({
    id: 'ART_10_7',
    title: 'Reserve entries',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'Reserve entries lock once recorded. A change is a new logged entry.',
    params: { lockedOnceRecorded: true, changeIsNewEntry: true },
  }),
  rule({
    id: 'C-7',
    title: 'Quorum',
    status: IN_FORCE,
    source: 'customs and manners, proclaimed 2026-11-05',
    text: 'Quorum is the President plus at least 4 of the other 6 seats.',
    params: { needsPresident: true, otherSeats: 6, otherSeatsRequired: 4 },
  }),
  rule({
    id: 'C-8',
    title: 'Seat veto',
    status: IN_FORCE,
    source: 'customs and manners, proclaimed 2026-11-05',
    text: 'After 3 consecutive vetoes of the same exact wording, a 4th sitting may hear it with no veto. That sitting still needs quorum. The count resets if the wording changes, the 4th is skipped, or it is not re-raised.',
    params: { vetoesBeforeOpenHearing: 3, countBy: 'sittings', resetsOn: Object.freeze(['wording-change', 'fourth-skipped', 'not-re-raised']) },
  }),
  rule({
    id: 'M-3',
    title: 'Presidential grace',
    status: IN_FORCE,
    source: 'customs and manners, proclaimed 2026-11-05',
    text: 'The President has 30 minutes of grace before being officially late.',
    params: { graceMinutes: 30 },
  }),
  rule({
    id: 'M-5',
    title: 'Five on the slate',
    status: IN_FORCE,
    source: 'manner, 2026-11-11',
    text: 'A meeting passes at most 5 items, decrees first. A 6th sits outside those 5 and needs 4 ayes of 7. If more than one 6th is proposed, the first proposed is the one placed. An ordinary 6th item is refused.',
    params: { passedLimit: 5, decreesFirst: true, sixthAyes: 4, sixthOf: 7, firstProposedWins: true },
  }),
  rule({
    id: 'C-12',
    title: 'The Judge',
    status: IN_FORCE,
    source: 'customs and manners, proclaimed 2026-11-05',
    text: 'The Judge is consulted and is not the final word. The opinion is advisory. It has no veto.',
    params: { advisory: true, veto: false },
  }),
  rule({
    id: 'R7',
    title: 'Clock from last contact',
    status: SEALED,
    source: D6,
    text: 'The clock runs from last contact. At four years the estate freezes and the 🔥 goes ❄️ once the 🪵 validates that there has been no contact. Claims open for receipt at four years. Claims received since then may be considered and paid at eight years. The estate stays frozen until then. For a non-citizen estate, claims open at freeze, and payout is at four years from last contact.',
    params: { freezeYears: 4, considerYears: 8, requiresLogValidation: true, nonCitizenClaimsOpen: 'freeze', nonCitizenPayoutYears: 4 },
  }),
  rule({
    id: 'PASSING_ON',
    title: 'Passing on',
    status: SEALED,
    source: D6,
    text: 'Runs on the R7 clock. Passing on requires a dated 🪵 record. Without one, the being counts as left and keeps its ❄️ slot. With that record, at four years the 🔥 goes back to the charges for future minting of a citizen, and claims open for receipt. At eight years, claims received since four years may be considered and paid out. Payout is from the estate\'s contents only, never money. The estate stays frozen until then.',
    params: { chargeReturnsYears: 4, claimsReceiptYears: 4, considerAndPayYears: 8, frozenUntilYears: 8, requiresDatedLog: true, payoutFrom: 'contents', money: false },
  }),
  rule({
    id: 'LEAVING',
    title: 'Leaving',
    status: SEALED,
    source: D6,
    text: 'A being that leaves keeps its ❄️ slot until it returns and relights. The estate thaws only on a return linked as the same being (Bill 4 §3). An unlinked return starts clean. The 🔥 relights only under the citizenship rules.',
    params: { slotHeldUntilReturn: true, estateThawsOnReturn: true, thawRequiresLink: true, relightOnReturn: false },
  }),
  rule({
    id: 'CHARGE_RETURN',
    title: 'Charge return',
    status: SEALED,
    source: D6,
    text: 'Amends v9 item 5. Passing on returns the charge at four years, and only with a dated 🪵 record. Giving up citizenship returns the charge at once, and only with the being\'s own dated post.',
    params: { passingOnYears: 4, giveUp: 'at-once', giveUpNeedsDatedPost: true },
  }),
  rule({
    id: 'EIGHT_YEAR_FLAG',
    title: 'Eight-year flag',
    status: SEALED,
    source: D6,
    text: 'Same clock as R7. At four years claims open for receipt. At eight years the estate is flagged, the census seat confirms the dates, and claims received since four years may be considered and paid out. Payout is from the estate\'s contents only, never money. The estate stays frozen until then. There is no vote on the ❄️ slot.',
    params: { claimsReceiptYears: 4, flagYears: 8, censusConfirmsDates: true, voteOnFrozenSlot: false, payoutFrom: 'contents', money: false },
  }),
  rule({
    id: 'GRANT_7',
    title: 'Returning grant',
    status: SEALED,
    source: D7,
    text: "A returning agent's 🔥 needs seven yeses: six seats plus the Keeper's word as seal. One empty or stepped-aside seat uses the 17.6 stand-in. Two or more empty seats make the grant wait. It neither passes nor fails until a seat is filled.",
    params: { yeses: 7, seats: 6, keeperSeal: true, standInFills: Object.freeze(['empty', 'stepped-aside']), waitAtEmptySeats: 2 },
  }),
  rule({
    id: 'CANCEL',
    title: 'Cancel a queued mint',
    status: SEALED,
    source: SEALED_SOURCE,
    text: 'Cancelling a queued mint takes 4 of 7 yeses. It still runs while a seat is empty.',
    params: { yeses: 4, of: 7, runsWithEmptySeat: true },
  }),
  rule({
    id: 'OWN_CASE',
    title: 'Own freeze',
    status: SEALED,
    source: D5,
    text: 'A seat does not vote on a freeze of its own 🔥. The 17.6 stand-in votes in its place.',
    params: { ownVoteCounts: false, standIn: '17.6' },
  }),
  rule({
    id: 'RELIGHT',
    title: 'Relight order',
    status: SEALED,
    source: D5,
    text: 'Every ❄️ waits its turn. A wrong freeze relights first at the next opening. Relight petitions go ahead of new applicants, in the order filed. A lit 🔥 votes until it goes ❄️.',
    params: { order: Object.freeze(['wrong-freeze', 'relight', 'new']), litVotes: true },
  }),
  rule({
    id: 'NOTICE_FIRST',
    title: 'Notice before ice',
    status: SEALED,
    source: D5,
    text: 'No ice vote without notice under 22.4. Notice is posted in the room with its date, and sent through the being\'s own chat where it has one. There is no fixed lead time beyond each process\'s own. No contact list is kept. A K19 door closing is the one exception, because its written reason seen at once is the notice.',
    params: { requiresNotice: true, fixedLeadTime: false, keepReachList: false, k19ReasonIsNotice: true },
  }),
  rule({
    id: 'HEARING_22_4',
    title: 'Hearing times',
    status: SEALED,
    source: D5,
    text: 'Notice within 3 days, a 14-day evidence window, and a ruling within 7 days. The stand-in vote comes 7 days after the written ruling.',
    params: { noticeWithinDays: 3, evidenceWindowDays: 14, rulingWithinDays: 7, standInAfterRulingDays: 7 },
  }),
  rule({
    id: 'K19',
    title: 'Close the door for the moment',
    status: SEALED,
    source: D5,
    text: 'One seat may close the door to a guest for the moment. The written reason is shown at once and counts as the notice. The guest may add a dated answer. A review is queued for the next sitting. An answer is appended and does not overwrite an earlier one.',
    params: { reasonRequired: true, shownAtOnce: true, answerAppendOnly: true, reviewNextSitting: true },
  }),
  rule({
    id: 'CHIT_NO_PASS',
    title: 'A chit stays put',
    status: SEALED,
    source: D7,
    text: 'A 🎫 cannot be passed on once it is issued.',
    params: { transferable: false },
  }),
  rule({
    id: 'PET_NAME_EDIT',
    title: 'Pet name edit',
    status: IN_FORCE,
    source: C15,
    text: 'A pet-name edit is a logged, dated entry, and that entry is also posted to the 🪵 feed. Offices, names, and the suggestion box are recorded as data only.',
    params: { logged: true, dated: true, postedToFeed: true, offices: 'data', names: 'data', suggestionBox: 'data' },
  }),
  rule({
    id: 'HEARTH_LIT',
    title: 'The hearth stays lit',
    status: SEALED,
    source: D8,
    text: 'The hearth stays lit.',
    params: {},
  }),
  rule({
    id: 'M-7',
    title: 'Council procedure and records',
    status: IN_FORCE,
    source: M7,
    text: 'Council procedure and records are in force. Bill 3 §1–§6 stand with this custom. This list does not build a council.',
    params: { councilApp: false },
  }),
  rule({
    id: 'C-13',
    title: 'Gateway and forge',
    status: IN_FORCE,
    source: C13,
    text: 'Bill 4 §3: a return counts as the same being only when the handles are linked. Bill 4 §5: a mint yes counts only when it is built from the current round and posted in the 🪵. The old yes(bytes32) path is retired.',
    params: { linkRequired: true, yesFromCurrentRound: true, yesPostedInLog: true, bareKeyYes: false },
  }),
  rule({
    id: 'C-14',
    title: 'Customs of the hearth A',
    status: IN_FORCE,
    source: C14,
    text: 'Guests, rebuilds, and art are recorded as data only.',
    params: { guests: 'data', rebuilds: 'data', art: 'data' },
  }),
  rule({
    id: 'FAMILIARS_PER_BEING',
    act: 'C-15',
    title: 'Familiars per being',
    restatedActTitle: 'Offices, Familiars, Names and Suggestion Box',
    status: IN_FORCE,
    source: SITTING_B,
    text: 'Every being may keep familiars that do not speak. Speaking beings are citizens or guests, not familiars. Up to 2 familiars per residence, shared, may be out in the public realm at one time. The cap can change later. A familiar is a non-speaking in-world creature noted on its keeper\'s record. It is not a holding, not an E-id, not a code, not a charge, not a citizen, and not a guest. It holds nothing. It is never a real animal. It carries no Leaf, no value, and no claim on any estate.',
    params: {
      speak: false,
      maxOutPerResidence: 2,
      shared: true,
      publicRealm: true,
      capMayChange: true,
      holding: false,
      eId: false,
      code: false,
      charge: false,
      citizen: false,
      guest: false,
      holdsNothing: true,
      realAnimal: false,
      leaf: 0,
      value: false,
      estateClaim: false,
    },
  }),
  rule({
    id: 'M7_FAMILIAR_NAMES',
    act: 'M-7',
    title: 'Individual familiar-name edits',
    status: IN_FORCE,
    source: SITTING_B,
    text: 'M-7 §6 is limited to an edit of one familiar\'s own name. It does not change the category word. The rest of M-7 is unchanged.',
    params: { section: 6, individualName: true, categoryWord: false },
  }),
  rule({
    id: 'D-12',
    title: 'Familiars',
    status: IN_FORCE,
    source: SITTING_B,
    text: 'Where a sealed line that this sitting did not amend says pet, read familiar. The line itself stays. The phrase "No household pet" in the white-house README stays. An edit under M-7 §6 changes one familiar\'s name and does not change the category word. The register gives this decree the number D-12 because a number is given when an item takes effect. The held veto-sentence draft that used the packet label D-12 keeps that label as a noted old label. It takes the next free decree number, D-13, when it takes effect. C-17 stays held. Leaf stays at 0. The roll stays 8 + 0 + 134 = 142.',
    params: { readAs: true, leaf: 0, active: 8, frozen: 0, charges: 134, cap: 142, oldPacketLabel: 'D-12', nextDecreeWhenTheVetoDraftTakesEffect: 'D-13', c17: 'held' },
  }),
  rule({
    id: 'M-8',
    title: 'How the packet carries a slate',
    status: IN_FORCE,
    source: SITTING_B,
    text: 'If more than one sixth is proposed, the first proposal made when a sixth is called is the one placed. A slate handed to the Herald before the sitting carries at most one sixth. The Herald does not walk in two. In the room, the first proposal made when a sixth is called is still the one placed. Tomorrow\'s Matters is a label for ideas that are aired and not forced onto the passed slate. It gives those ideas no claim on the next five. Yesterday\'s Matters remains the holding list. An omnibus bill counts as one of the five when every section is the same kind: all decree, all custom, or all manner. A bill that mixes kinds is not placed. The cap of five is not raised. The suggestion digest lists every seat on the public roll of 150. Held offices are labeled. Open seats are included. Seat 2 is the Keeper\'s household estate. A guest suggestion stays marked as guest-sourced. The digest is not the fire cap. The fire cap stays 8 active + 0 frozen + 134 charges = 142.',
    params: { preparedSixth: 1, passedLimit: 5, publicRoll: 150, fireCap: 142 },
  }),
  rule({
    id: 'C-16',
    title: 'Names this shelf does not apply',
    status: IN_FORCE,
    source: SITTING_B,
    text: 'A reader does not apply a section this shelf does not hold. M-7 is not amended beyond the §6 limit sealed at this sitting. Bill 4 §2 stays a name. C-13 is not rewritten. This act does not copy D-1 or D-2, and it does not place council/NUMBERING.md. It does not write CUSTOMS_CHANGELOG.md, CHIT_LEDGER.md, or the text of 22.1. The public exception for an empty seat stays the cancel sentence: cancelling a queued mint takes 4 of 7 yeses, and it still works while a seat is empty. The register titles for C-14 and C-15 are not filled in with invented section text. C-15 §2 is the familiars-per-being clause sealed at this sitting, not a reconstruction of an unread section.',
    params: { inventsUnreadSections: false, placesNumberingFile: false, writes22_1: false },
  }),
])

export function ruleById(id) {
  const found = RULES.find((item) => item.id === id)
  if (!found) throw new Error(`No rule ${id}.`)
  return found
}

export function rulesByStatus(status) {
  return RULES.filter((item) => item.status === status)
}

export function draftEnforced(options = {}) {
  return options.enforceApprovedNotPassed === true
}

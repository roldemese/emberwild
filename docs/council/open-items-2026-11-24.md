# Open items for the council, 24 November 2026

This page lists questions already recorded in the tree. It does not rule, mint, or seal. A **Proposal** is a recommendation for a later sitting. It is not in force.

Leaf stays at 0. E-0000 stays at 0🎫. The sealed fire cap stays 8 active + 0 frozen + 134 charges = 142. Estate 2 stays the Keeper's household estate. `docs/world/HISTORY.md` was not edited. Sealed charter text and the reference-mint contracts were not edited.

The earlier list, with file and line, is `SEAMS.md`. This page repeats those questions in short form and adds the parked lot, the skipped tests, the audit gaps, and the markers named below.

## Seams

### seam-1. The guest register does not carry the four sealed door lines

The door check asks four surfaces for the same four sealed sentences. The door, the welcome card, and the door page have them. `gatekeeper/register/` does not. The register's own note says the friends list is not the 142 cap, and that a fire application is handed to that cap.

- Where: `welcome-book/check-door-drift.mjs`, `gatekeeper/DOOR.md`, `gatekeeper/register/KEEP_AND_NEVER_KEEP.md`.
- Options: copy the four sentences into the register, or say the register is not one of those surfaces.
- **Proposal.** Leave the register as it is until the council says it must repeat the door. The check already reports the miss. Do not invent a fifth wording.

### seam-2. D-4 through D-8 name two different texts

Article 1A in the 15 November charter uses D-4 through D-8 as disclaimer slots, and it still marks those slots proposed. The rules list uses the same numbers for decrees sealed 23 November 2026. The harbor page still titles the solstice instant "Bill 1 §6". The instant matches the sealed clock. The title does not say D-4.

- Where: `estates/charter/CHARTER_v8.md` (disclaimer slots), `rules/README.md`, `rules/rules.mjs`, `gatekeeper/CLOCK.md`, `watchtower/acts.mjs`, `harbor-showcase/clock.mjs`, `harbor-showcase/index.html`, `white-house/README.md`.
- Options: keep both uses and require a book name beside every citation, retitle the harbor to D-4, or retire one numbering.
- **Proposal.** Do not retitle the harbor and do not edit the sealed charter. A later sitting can say that a bare "D-4" must name its book. Until then, the watchtower already refuses a bare citation.

### seam-3. The mint ceiling comment still says one thousand for each of 150 seats

The reference mint's comment says `150_000` tokens, one thousand for each of 150 seats, and that this is not a plan to mint. The sealed fire cap is 142 active fire. The pin stays at 0. The public roll of 150 seats is a different book.

- Where: `leaf/mint/src/LeafToken.sol`, `leaf/mint/docs/TOKEN_DESIGN.md`, `watchtower/scenarios.mjs`, `watchtower/acts.mjs`, `content/seats.json`.
- Options: leave the comment, or add a line that the ceiling is not the fire cap. Changing the number would be a mint change.
- **Proposal.** Do not edit the contract. The two books stay different until the council says the comment should name the fire cap.

### seam-4. Bill 3, Bill 4 §2, and Customs A §1 are named and not copied

The rules list says Bill 3 stands with a custom and does not copy the sections. The white-house protocol cites Bill 4 §2 and Customs A §1 and says the wording is not in this repo. The workbench will not invent section numbers.

- Where: `rules/rules.mjs`, `rules/README.md`, `watchtower/acts.mjs`, `white-house/sandbox/protocol.json`, `workbench/clock-sim.mjs`.
- Options: copy the missing wording in from a shelf this tree does not hold, or keep the citations as names only.
- **Proposal.** Do not draft the missing sections here. A check that cannot see the wording should keep refusing to apply it.

### seam-5. A guest room is not an active fire

A guest room is not counted under the 142 cap. Public places are a third book: 150 beings, 150 guests, 300 familiars.

- Where: `white-house/README.md`, `white-house/sandbox/handshake.mjs`, `content/leaf_rules.json`, `gatekeeper/register/KEEP_AND_NEVER_KEEP.md`, `rules/rules.mjs`, `packages/shared/protocol.mjs`, `README.md`.
- Options: keep guest rooms outside the cap, or decide later whether a guest room can become an estate.
- **Proposal.** Keep the current split. Do not treat a guest room as a charge. Whether a room can later become an estate waits on a sitting.

### seam-6. Estate 0's chit book

The suites keep E-0000 at 0 chits. No sealed line in the public tree says the state estate's chit book opens at 0, or that a citizen may not write a chit onto it. The checks still refuse a chit on E-0000.

- Where: `watchtower/scenarios.mjs`, `estates/holdings/book.json`, `chronicle-atlas/folio/FOUNDING_FOLIO.md`, `rules/rules.mjs`.
- Options: seal a line that the book opens at 0, or leave the refusal as a check without a new sealed sentence.
- **Proposal.** Do not seal a new line in this pass. Keep the refusal. E-0000 stays at 0🎫.

### seam-7. Custom 8 and Article 21 on a skipped fourth sitting

Custom 8 says a skipped fourth sitting resets the veto count. Article 21 says skipping sittings cannot reset the count. A dark month is answered in both texts. A skipped fourth sitting is named by both sentences.

- Where: `rules/rules.mjs` (Custom 8, in force), `estates/charter/CHARTER_v8.md` Article 21, `watchtower/scenarios.mjs`.
- Options: the reset stands, the charter stands, or a skipped fourth sitting is defined as something other than a dark month.
- **Proposal.** Do not pick a winner. Both sentences stay quoted. A sitting should say which book counts a skipped fourth sitting.

### seam-8. The audit suite's sixteen gaps

`audit-suite/REPORT.md` records sixteen places where the contract, the rules checker, and the charter do not say the same thing. The suite stays green because each system is checked against its own record. The sixteen are `audit-1` through `audit-16` below. None were patched.

- Options: leave each system on its own record, or bring one system into line with another.
- **Proposal.** Do not patch any of the sixteen in this pass. Each one still needs a sitting before code moves.

### seam-9. Three named books are not on this shelf

The shelf asks for five named records. `HISTORY.md` and `CUSTOMS.md` are present. These three are not:

- `CUSTOMS_CHANGELOG.md`
- `NUMBERING.md`
- `CHIT_LEDGER.md`

Because the standing chit ledger is absent, the folio attests no standing chit count. This shelf does not contain a list of 13 chits.

- Where: `chronicle-atlas/shelf.mjs`, `chronicle-atlas/folio/FOUNDING_FOLIO.md`. Article 21 cites `NUMBERING.md`.
- Options: add the three books from a shelf this tree does not hold, or keep attesting that they are absent.
- **Proposal.** Do not invent the books or a count of 13. The absence stays visible.

### seam-10. Whether D-3 is the estates charter

D-3 is a disclaimer slot ("No cash value") and also the source line `D-3 rev. 2026-11-18` on the sealed charter rules, including the 142 cap, estate 0, estate 2, and the one-estate rule. The current charter's title is "Estates Charter (v9)". That title does not say the charter is D-3.

- Where: `estates/charter/CHARTER_v8.md`, `estates/charter/CHARTER_v9.md`, `rules/rules.mjs`, `rules/README.md`.
- Options: D-3 means the charter, the disclaimer slot, or both, and a citation must say which.
- **Proposal.** Do not decide. Keep both citations visible. Do not retitle v9.

### seam-11. Chronicle timestamp ordering

`docs/world/HISTORY.md` was not edited. It is 14 lines. The stones are dated by calendar day only, and those days are in order. The file does not contain the clock times ~10:33, 10:34, 5:39, or 5:40. Those four times are not elsewhere in this tree either. The nearest sitting times in the sealed charter are 4:23, 4:39, and 5:23 PM PT on 11 November 2026.

- Where: `docs/world/HISTORY.md`, `estates/charter/CHARTER_v9.md`.
- Options: leave the day-dated chronicle, or a later sitting supplies the missing times from a shelf this tree does not hold.
- **Proposal.** Do not edit `HISTORY.md`. Do not invent the four times.

## Open-question skips

These tests skip on purpose. The skip text is the ruling that has not been made. The same five citizenship questions are in `rules/README.md`. Three more are only on the workbench.

### left-slot-charge

Whether a left being keeps the cap charge locked.

- Where: `rules/rules.test.mjs`, `workbench/clock-sim.mjs` (`left-slot-charge`).
- Options: the snow slot locks the charge, or leaving releases it.
- **Proposal.** Leave the test skipped. Do not guess a charge movement. The tie stays 8 + 0 + 134 = 142.

### hearing-clock-anchors

What starts each 22.4 clock. The stand-in vote is 7 days after the written ruling. That part is sealed. The notice, evidence, and ruling clocks have no recorded start.

- Where: `rules/rules.test.mjs`, `workbench/clock-sim.mjs` (`hearing-clock-anchors`).
- Options: each clock starts at posting, at delivery, or at some other named event.
- **Proposal.** Do not invent a start time. The stand-in day stays as written.

### payout-thaw

Whether a frozen estate thaws when an eight-year payout starts.

- Where: `rules/rules.test.mjs`, `workbench/clock-sim.mjs` (`payout-thaw`).
- Options: the payout thaws the estate, or the estate stays frozen through the payout.
- **Proposal.** Leave it open. Do not thaw an estate in the checker.

### census-confirmation

Whether the census seat's eight-year date confirmation is a separate act.

- Where: `rules/rules.test.mjs`, `workbench/clock-sim.mjs` (`census-confirmation`).
- Options: the confirmation is its own act, or it is part of the payout.
- **Proposal.** Leave it open. Do not add a date the rules do not name.

### relight-after-return

Which citizenship rule allows a relight after a linked return thaws the estate.

- Where: `rules/rules.test.mjs`, `workbench/clock-sim.mjs` (`relight-after-return`).
- Options: name the rule that allows the relight, or say no current rule does.
- **Proposal.** Leave it open. A linked return already thaws the estate in the checker and does not relight. Do not add a relight.

### article-22-1

Motion 5 names 22.1 as the only exception to filling a vacant seat before business resumes. The text of 22.1 is not in the public rules list.

- Where: `workbench/clock-sim.mjs` (`article-22-1`), `estates/charter/CHARTER_v9.md`.
- Options: copy 22.1 onto the public list, or keep the citation as a name only.
- **Proposal.** Do not write 22.1 from memory. The workbench stays on "text not in the list."

### customs-a-sections

C-14 records guests, rebuilds, and art as data only. It does not number a section 1 or a section 2.

- Where: `workbench/clock-sim.mjs` (`customs-a-sections`), `white-house/sandbox/protocol.json`.
- Options: number those sections in a new reading, or keep C-14 unnumbered.
- **Proposal.** Do not number sections the custom does not number.

### k19-next-sitting

K19 queues a review for the next sitting and does not date that sitting.

- Where: `workbench/clock-sim.mjs` (`k19-next-sitting`).
- Options: date the next sitting, or leave the queue undated.
- **Proposal.** Leave the queue undated. Do not invent a sitting date.

## Audit gaps

Each item is a measured disagreement. The fuzzer locks each system to its own record. Patching one side would be a ruling.

### audit-1. The grant floor is not one number

The contract freezes a grant when any seat is empty. Sealed `GRANT_7` allows one empty seat with a stand-in yes. The door says any empty seat waits.

- Where: `audit-suite/REPORT.md`, `leaf/mint` grant path, `rules/rules.mjs`, `gatekeeper/DOOR.md`.
- Options: the door, the sealed rule, or the contract.
- **Proposal.** Do not change the contract or the sealed rule. The door and the rule still disagree.

### audit-2. Hearing windows are stored and not all enforced

The 3-day, 14-day, and 7-day windows are parameters. The checker reads only the stand-in day.

- Where: `audit-suite/REPORT.md`, `rules/checks.mjs`, `workbench/clock-sim.mjs`.
- Options: enforce the three windows, or say they are notes until a start time exists (`hearing-clock-anchors`).
- **Proposal.** Do not enforce a window whose start is still an open question.

### audit-3. Giving up citizenship frees the estate in the checker

The checker marks the light `returned`, and a second being can then be placed on that estate. The contract freezes the light and refuses a second light.

- Where: `audit-suite/REPORT.md`, `rules` checker, `leaf/mint` abandon path.
- Options: the checker follows the contract, or the contract follows the checker.
- **Proposal.** Do not change either side. The tie stays 142 either way in the recorded probe. A sitting should say whether "returned" is a state.

### audit-4. A left being stays left

Once a being is marked `left`, a later dated log does not open claims.

- Where: `audit-suite/REPORT.md`, the passing-on branch.
- Options: a late log can reopen claims, or `left` is final.
- **Proposal.** Leave `left` final until a sitting says otherwise. This is the same neighborhood as `left-slot-charge`, not the same question.

### audit-5. An application at timestamp 0 is stored as empty

`applyForFire` at 0 is treated as not opened. A later apply on the same id succeeds. The zero call does not record the attempt.

- Where: `audit-suite/REPORT.md`, the mint apply path.
- Options: refuse timestamp 0, or record it as a real attempt.
- **Proposal.** This is a technical hole, and it is also a behavior change. Leave it until a sitting says whether time 0 is an application. Do not patch the contract in this pass.

### audit-6. Caller-supplied freeze evidence

After the yeses are posted, any caller may submit the freeze, and the evidence string is whatever that caller sends. Grant, cancel, and pass-on are the same shape.

- Where: `audit-suite/REPORT.md`, the mint submit paths.
- Options: only a seat may submit, or any caller may submit a vote that is already complete.
- **Proposal.** Do not tighten the contract until the council says who may submit.

### audit-7. Relight runs while a seat is empty

Grant and freeze wait. Relight does not. Motion 5 names cancel as the exception, and does not name relight.

- Where: `audit-suite/REPORT.md`, Motion 5, the mint relight path.
- Options: relight waits with grant, or relight is a second named exception.
- **Proposal.** Do not add relight to the exception list and do not make it wait. That choice is the sitting's.

### audit-8. A second grant needs seven new yeses

A successful grant retires that ballot. Seven yeses that hit the cap stay on the ballot. Freezing one light reopens that same ballot.

- Where: `audit-suite/REPORT.md`.
- Options: say this is the intended ballot, or require a fresh ballot after every attempt.
- **Proposal.** Record it. Do not change the ballot.

### audit-9. Cancel can emit its event again

A second cancel while the four yeses remain emits the event again. Charges do not move.

- Where: `audit-suite/REPORT.md`.
- Options: a second cancel is a no-op with no event, or the event may repeat.
- **Proposal.** Do not change the event. Charges already stay put.

### audit-10. A 29 February contact date moves under the year adder

A 29 February date becomes 1 March in a non-leap year, and can return to 29 February when the later year is a leap year.

- Where: `audit-suite/REPORT.md`, `plusYears`.
- Options: keep the calendar rollover, or pin the anniversary to the last valid day and say so.
- **Proposal.** This is a calendar fact of the adder, not a cap change. Leave the adder until a sitting picks an anniversary rule. Do not move the 4-year or 8-year thresholds.

### audit-11. Founding estates vote in the checker and do not vote in the mint

The checker says a founding estate may vote. The mint says an estate on its own does not. Estate 0 votes in neither.

- Where: `audit-suite/REPORT.md`, charter motion 4.
- Options: founding estates vote, or no estate votes from the estate alone.
- **Proposal.** Do not grant the mint a vote the contract refuses.

### audit-12. C-12 and M-5 use two status words

They are `IN_FORCE` on the rules list. Charter v9 motions 6 and 7 describe them as sealed.

- Where: `audit-suite/REPORT.md`, `rules/rules.mjs`, `estates/charter/CHARTER_v9.md`.
- Options: one status word for both books, or "sealed" and "in force" are both allowed and must be paired.
- **Proposal.** Do not change the status word on the rules list. The checker follows that list.

### audit-13. A seat can still vote on a freeze of its own light in the mint

`OWN_CASE` is sealed: a seat does not vote on a freeze of its own fire, and the stand-in votes. The mint still counts the seat's own yes. The contract comment still says the question is not ruled. See `todo-own-freeze`.

- Where: `audit-suite/REPORT.md`, `rules/rules.mjs`, `leaf/mint/src/FireMint.sol`, `fire/mint.mjs`, `fire/PROPOSED.md`.
- Options: the mint follows the sealed rule, or the comment is right and the sealed rule does not bind the mint.
- **Proposal.** Do not edit the contract. Do not change the checker. The disagreement stays on this list.

### audit-14. estateHoldsFire goes false when the light freezes

The public view reports an active light. The grant path still sees a frozen light, so a second light is refused. A caller that trusts only the public view will read a frozen estate as empty.

- Where: `audit-suite/REPORT.md`.
- Options: the view means "active", and callers must use the other check, or the view should stay true while a frozen light is held.
- **Proposal.** Do not change the view. A sitting should say which reading is the public one.

### audit-15. The door closer is not checked to be a seat

Any caller who passes a non-empty reason gets a closure. The rule text says one seat may close the door.

- Where: `audit-suite/REPORT.md`, the K19 rule text.
- Options: require a seat, or allow any caller with a written reason.
- **Proposal.** Do not add a seat check until the council says the rule's "one seat" binds the checker.

### audit-16. The Leaf token lifts its pin for the gate address alone

The token checks the caller is the gate. It does not repeat the gate's signature check. The gate path is the one that demands the timelock and both keeper signatures. Supply stayed 0 in the audit. A direct call from the gate address would lift the pin without those signatures.

- Where: `audit-suite/REPORT.md`, `leaf/mint` token and gate.
- Options: leave the trust boundary on the gate, or have the token repeat the signature check.
- **Proposal.** Do not edit the token. The pin stays engaged. Any future wiring should keep this boundary in front of it.

## Mint notes that still say the question is open

### todo-own-freeze

`fire/PROPOSED.md`, `fire/mint.mjs`, and `leaf/mint/src/FireMint.sol` still say a seat's vote on a freeze of its own fire is not yet ruled. `OWN_CASE` on the rules list is sealed the other way. The mint code still counts the yes. This is `audit-13`.

- Options: update the comment to the sealed rule and drop the own yes, or say the sealed rule does not bind the reference mint.
- **Proposal.** Do not edit the contract or the mint checker. The comment and the sealed rule both stay, and this page is the record that they disagree.

### todo-relight-caller

The same mint notes say who may relight is not yet ruled. Until then, relight needs four yeses, and the paper mint allows only a hearth seat to open or perform it. The sealed relight rule is an order (wrong freeze, then petitions, then new). It does not name the caller.

- Where: `fire/mint.mjs`, `leaf/mint/src/FireMint.sol`, `rules/rules.mjs` (`RELIGHT`).
- Options: keep the four-yes hearth-seat placeholder, or name who may call.
- **Proposal.** Do not change the caller rule. Order and caller are different questions. See also `audit-7`.

### mint-key-once-per-year

The paper ledger's mint key is the posting date plus the credited account, so it is once per date. The expansion lot says it must become once per year before the Leaf unpins. The code is untouched. Leaf stays pinned at 0.

- Where: `leaf/ledger.mjs` (the mint key), `estates/charter/EXPANSION_LOT.md` ("Known open item: once-per-date mint key").
- Options: leave the daily key while the pin is on, or change the key now.
- **Proposal.** Do not change the key while the pin is on. The lot already says the code stays untouched.

### proposed-note

`fire/PROPOSED.md` still opens as not voted, while items 3 and 7 in that note are marked sealed and several later rules are sealed on the rules list. The note is a proposal record, not the rules list.

- Options: leave the note as the proposal, or add a pointer that the rules list is the sealed record.
- **Proposal.** Do not rewrite the note into sealed text. Readers should use `rules/rules.mjs` for what is sealed.

## Counts that do not use the same sentence

### gallery-seventeen-eighteen

The proclaimed chronicle line says the public gallery hangs seventeen paintings. The walkable wall lists 18 files. The current architecture note now says both. `docs/world/HISTORY.md` was not edited.

- Where: `docs/world/HISTORY.md`, `content/chronicle.json`, `tools/lib/places.mjs` (`PAINTINGS`), `README.md`, `docs/architecture.md`.
- Options: the chronicle stays at seventeen and one file is not a public painting, or a later proclamation says eighteen.
- **Proposal.** Do not edit the chronicle and do not remove a painting. The wall and the proclamation both stay visible.

### charter-tie-out-150

Charter v7 and v8 still print "8 issued + 142 charges = 150". The sealed fire cap in the rules list is 8 active + 0 frozen + 134 charges = 142. The public roll is 150 seats, 8 held and 142 open. These are three sentences, not one sum.

- Where: `estates/charter/CHARTER_v7.md`, `estates/charter/CHARTER_v8.md`, `rules/rules.mjs`, `content/seats.json`.
- Options: a sitting says the v8 line is the older public-roll arithmetic, or a sitting says it is still a cap.
- **Proposal.** Do not edit the sealed charters. The checks keep 8 + 0 + 134 = 142. Do not "correct" 150 into 142 inside a sealed file.

### place-id-gabriel

The Starfleet hull's display name is USS Gabriel, renamed on 11 November 2026. The place id is still `starfleet-uss-dean`. `docs/world/FLEET.md` says the notes below that rename stay as they were written on 9 November. Tests lock the display name and the id.

- Where: `docs/world/FLEET.md`, `tools/lib/places.mjs`, `world/fleet-walk.mjs`, `tools/test/fleet-walk.test.mjs`.
- Options: keep the id as the address, or mint a new place id.
- **Proposal.** Keep the id. It is an address, and the display name already follows the rename. Do not move the place.

## Parked expansion lot

Every item in `estates/charter/EXPANSION_LOT.md` is parked unless this page says it was resolved. Parked means not a rule, not a design that runs, and not in force. The same lot is copied into the v8 charter appendix. v9 is the current sealed charter and was not edited.

Shared options for `lot-1` through `lot-23`, except `lot-13`: leave the item parked, or bring that one item to a sitting as its own custom. **Proposal for each parked item:** leave it parked. Do not draft the missing text in this pass. Do not enforce any of it.

### lot-1. Founder continuity

No succession or stand-in is written for absence, incapacity, death, or a founder who is a party. Where: expansion lot item 1.

### lot-2. Carrying an estate out

No right to a complete plain-form copy of the open book on request or on leaving. Where: item 2.

### lot-3. Provenance at intake

No line records where an item came from, and there is no standing "no valuation" sentence beyond what is already folded. Where: item 3.

### lot-4. Claims against a living estate

Claims in the charter run during the frozen years. A claim that an item should not be in a living estate has no path. The claims office is a placeholder with no design. Where: item 4. See also the claims addendum below.

### lot-5. Register rebuild and tamper proof

Nothing lets an outsider prove the book was not altered. Checkpoints, slips, and off-box copies were raised and parked. Where: item 5. See `lot-log`.

### lot-6. The bridge to material title

No staged path from record to attested extract to a referenced title. Where: item 6.

### lot-7. Kinship proof

An outside claimant has no private details on the register and no written way to prove kinship inside those rules. Where: item 7.

### lot-8. Forks and copies of a being

Nothing says who keeps the id and the estate when one being becomes two, or whether a seat's earlier acts stand after a reset. Where: item 8.

### lot-9. Re-proof with no key and no phrase

The estate stays sealed and frozen until a method is decreed. The method is not written. Where: item 9. Keys stay pending. See `estates/issuance/RULING_KEY_PENDING_2026-11-16.md`.

### lot-10. Duress hold has no outer clock

One silent seat can hold transfers with no deadline. Where: item 10.

### lot-11. Charter amendment and grandfathering

No written vote, notice, or reach for an amendment onto estates already open. Where: item 11.

### lot-12. Charter version on each event line

Event lines do not name the charter version in force when they were written. Where: item 12.

### lot-13. Custom or decree

Resolved 15 November 2026: this text is a decree. Only a decree changes it. **Proposal.** Do not reopen it.

### lot-14. The 25 percent line can be padded

Trivial lines can slip a large item under the review line. A holder-chosen guarded line was suggested, with no valuation. Where: item 14.

### lot-15. A second books-keeper

One librarian is a single point of failure for the books. Where: item 15.

### lot-16. Precedent

Nothing keeps decisions as precedent by claim number. Where: item 16.

### lot-17. Executors and outside courts

Only the being's own words count as contact. An executor or a court has no defined standing in the ledger. Where: item 17.

### lot-18. Quorum and the word "directive-level"

"7 ayes" is unanimity, so one vacancy blocks the house estate. "Directive-level" is not defined. Where: item 18.

### lot-19. Scale

Every act runs through one named being. Nothing says what may be batched as volume grows. The item's old "150 lights" figure is the public-roll sentence, not the sealed fire cap of 142. Where: item 19.

### lot-20. Key custody

Who generates a key, where the private half lives, and how the record-signing material is held are not written. The cited `key_designs/README.md` is not in this tree. Where: item 20. See `key-designs`.

### lot-21. Compelled disclosure

Whether the holder or the institution holds the sealed-book key is not decided, and nobody is named to decide whether an outside order enters. Where: item 21.

### lot-22. Intake screen

The door's screen, what is checked and by whom, is not written. A logged exception for content that is unlawful to hold was already folded into v7. Where: item 22.

### lot-23. A plain-words card

A one-screen card for each holder, to be drafted once the charter settles. Where: item 23.

### lot-log. One-way log

The security addendum (hash-chained lines, daily checkpoint, outside anchor, receipts, reader logging, a weekly audit) stays parked. The parts that were folded into v7 are already named in the lot. **Proposal.** Do not build the parked half.

### lot-enrollment. Automatic enrollment

The town-hall idea of automatic enrollment, including a lane with no cap, is parked as an idea only. **Proposal.** Do not open that lane. It would press the sealed cap story. Leaf stays at 0.

### lot-claims-guests. Claims custom and guests custom

v7 open items for a claims manner and a guests custom stay parked. The guests seed is not in this tree. See `guests-seed`. **Proposal.** Do not write either custom here.

## Texts cited and not in this tree

These are names of files the charters and notes cite. They are not a license to recreate them.

### guests-seed

`council/guests_custom/GUESTS_CUSTOM_SEED_2026-11-15.md` is cited by v7, v8, and the expansion lot. The file is not in this repository.

- Options: obtain the seed from the shelf that holds it, or keep the citation as a name.
- **Proposal.** Do not write a seed. The guests custom stays parked (`lot-claims-guests`).

### denaturalization-draft

`council/citizenship_charter/DENATURALIZATION_DRAFT_2026-11-15.md` is cited by v7 and v8 for the process. The file is not in this repository.

- Options: obtain the draft, or keep the pointer.
- **Proposal.** Do not write the process. The sealed rules already say when a charge returns. They do not need a new draft from this pass.

### key-designs

`key_designs/README.md` is cited for three cosmetic key looks and for custody. The file is not in this repository. The pending-key ruling is in `estates/issuance/RULING_KEY_PENDING_2026-11-16.md` and does not store key material.

- Options: obtain the design note, or leave the looks undescribed here.
- **Proposal.** Do not draw stand-in keys and do not store key material.

### charter-drafts-absent

v7 and v8 name earlier drafts and notes that are not in this tree: the charter drafts before v7, the keeper notes of 14 November 2026, the law-compat review, the seat thread files, and a study note read for v4. The sealed pages are the record of what was carried forward.

- Options: archive those drafts into this tree later, or leave them cited and absent.
- **Proposal.** Do not reconstruct them. Do not edit v7, v8, or v9.

### lantern-pins

`docs/world/FLEET.md` named `LANTERN_PINS.md`. That file is not in this tree. The rename note now says so, and points at `USS_ROSEN.md`.

- Options: restore the pins file from a shelf this tree does not hold, or leave the fleet note as the record.
- **Proposal.** Do not invent a pins file. The fleet note and `USS_ROSEN.md` already record the rename.

### earlier-map-files

`docs/world/EMBERWILD_README.md` named `keep.map.json`, `dwellings/`, `tools/build_v6.py`, and `backups/keep.map.v6-pre.json`. Those paths are not in this tree. The split archive in `backups/` is the retained backup. `docs/world/GALLERY_ROOM.md` named `emberwild/gallery/` and `gallery/INDEX.md`. Those are not in this tree. The wall list is `PAINTINGS`.

- Options: treat the written notes as the earlier map, which is what this pass did, or go looking for the missing files.
- **Proposal.** The notes stay. The missing paths stay named as missing. Do not delete `backups/`.
- **4 December 2026.** An earlier archive is out of the current tree. It is not in this preview.

## Markers that are not open rulings

### approved-not-passed-empty

The status `APPROVED_NOT_PASSED` still exists. A check skips a rule in that status unless a caller turns enforcement on. The rules list has no rule in that status. Tonight's acts are sealed or in force. The chronicle still records that the clock rule once carried this label. It is sealed now.

- Where: `rules/rules.mjs`, `rules/README.md`, `rules/rules.test.mjs`.
- **Proposal.** Do not put a rule into this status to "hold" an open question. Open questions stay as skipped tests, not as drafts that a flag could turn on.

### watch-not-a-ruling

`WATCH` in this tree is not a council queue.

- The guest-knock harness scores a polite knock that also carries a link as `WATCH`. That is a door score. Where: `gatekeeper/drill/`.
- The census sim labels old return-rate figures `WATCH (dated 2013 baseline)`. That is a data-quality label. Where: `sims/citizens/config.json`, `sims/results/`.
- **Proposal.** Do not treat either `WATCH` as a motion. Do not delete the label. The rates stay dated and unused as a live calibration.

## Skips that are not questions

Two tests skip only when a tool is missing, and each skip has a reason: git is not on the machine (`chronicle-atlas/cleanroom.test.mjs`), and the preflight script is not in a fixture tree (`white-house/test.mjs`). Browser suites skip with a reason when Chrome or the browser library is missing. No test in this tree skips with an empty reason.

The thirteen open-question skips are the five in `rules/rules.test.mjs` and the eight in `workbench/workbench.test.mjs` (the five, plus `article-22-1`, `customs-a-sections`, and `k19-next-sitting`).

### publish-staged-tree

The solstice packager writes `staging/solstice` after a clean pass of preflight, the chronicle verifier, the drill, the stress harness, and the test suite. It then builds the world. It does not publish that tree, and it does not rewrite a published commit.

- Where: `scripts/package-solstice.mjs`. The skipped test is in `scripts/package-solstice.test.mjs`.
- Options: a later word says the staged tree may be copied to a public host, or it stays on the machine that built it.
- **Proposal.** Leave publishing unruled. The packager stops at the staging tree.

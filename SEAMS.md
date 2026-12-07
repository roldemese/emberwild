# Seams for the Keeper's council

These are questions the suites can see and this pass does not answer. Each one names the files and lines that disagree, or the line that says the text is missing. Nothing here is a ruling.

A later reading, with these questions plus the parked lot and the markers under them, is `docs/council/open-items-2026-11-24.md`. This file is the earlier list. It was not rewritten into a ruling.

The sealed fire cap stays 8 active + 0 frozen + 134 charges = 142. E-0000 stays at 0 chits. Leaf stays at 0. Estate 2 stays the Keeper's household estate. `docs/world/HISTORY.md` was not edited.

## 1. The guest register does not carry the four sealed door lines

The door check reads four surfaces and asks each one to contain the four sealed sentences, unmarked as PROPOSED. The door, the welcome card, and the door page have them. `gatekeeper/register/` does not.

- The four sentences are declared at `welcome-book/check-door-drift.mjs:12-16`.
- The register is one of the four surfaces at `welcome-book/check-door-drift.mjs:19-24`.
- Running that check reports `gatekeeper/register: missing` for every sentence.
- The sentences are on the door at `gatekeeper/DOOR.md:21`, `gatekeeper/DOOR.md:52`, `gatekeeper/DOOR.md:80`, and `gatekeeper/DOOR.md:78`.
- The register's own note is `gatekeeper/register/KEEP_AND_NEVER_KEEP.md:3` ("The friends list is not the 142 cap") and `gatekeeper/register/KEEP_AND_NEVER_KEEP.md:28` (a fire application is handed to the 142 cap, and "An estate is not part of that handoff").

Whether the register should repeat the door lines is for the council. This pass did not copy them in.

## 2. D-4 through D-8 name two different texts

Article 1A uses D-1 through D-10 as disclaimer slots, and it still marks those slots PROPOSED. D-4 is partial. D-5 is not adopted as proposed.

- Heading: `estates/charter/CHARTER_v8.md:204`.
- The slots: `estates/charter/CHARTER_v8.md:208-217`. D-4 is the probate disclaimer at line 211. D-5 is the parking clause at line 212. D-6, D-7, and D-8 follow at lines 213-215.

The rules list uses the same numbers for decrees sealed 23 November 2026 at 5:51 PM EWT.

- `rules/README.md:7` names D-4 as the clock, D-5 as hearing and freeze, D-6 as citizenship, R7, and estates, D-7 as a returning agent's fire and chit, and D-8 as the hearth stays lit.
- The source lines are `rules/rules.mjs:11-14`.
- The clock's own status line is `gatekeeper/CLOCK.md:15`.
- The watchtower stores D-4 as the Article 1A disclaimer at `watchtower/acts.mjs:49-57`, and it says a bare citation does not choose a book at `watchtower/scenarios.mjs:574-577`.
- The founding folio says this shelf never writes D-1 or D-2 as decree numbers: `chronicle-atlas/folio/FOUNDING_FOLIO.md:64`.

The harbor page still titles the same solstice instant "Bill 1 §6" (`harbor-showcase/clock.mjs:3`, `harbor-showcase/index.html:52`). The instant matches the sealed clock. The title does not say D-4. `white-house/README.md:69` already says the rule began as Bill 1 §6 and is now D-4. This pass did not retitle the harbor.

## 3. The mint's 150-seat comment

The reference mint's ceiling comment still says one thousand for each of 150 seats. The sealed fire cap is 142 active fire. The pin stays at 0. The two numbers are different books, and the comment does not say so.

- `leaf/mint/src/LeafToken.sol:23-24` — `150_000` tokens, "one thousand for each of 150 seats. Not a plan to mint."
- `leaf/mint/docs/TOKEN_DESIGN.md:17` repeats that ceiling.
- The watchtower records the collision and does not choose: `watchtower/scenarios.mjs:547` and `watchtower/acts.mjs:660-663`.

The contract was not edited. The public roll of 150 seats is a different book. See `content/seats.json` (8 held, 142 open) and the label now on `content/rules.ember.json` and `content/leaf_rules.json`. That label is a reading aid. It is not a ruling that the mint comment should change.

## 4. Bill 3, Bill 4 §2, and Customs A §1 — the gap is closed

The wording is in `docs/world/CUSTOMS.md`. Source: the omnibus draft of 2026-11-23, verified by HISTORY.md l.918 and l.920.

- Bill 3 §1–§5 are that omnibus text. §6 is the Nov 28 amendment, copied in the same file. `rules/rules.mjs` still says "Bill 3 §1–§6 stand with this custom" and that the list does not build a council. `rules/README.md` records that the gap is closed. The watchtower reads that closed-gap note.
- Bill 4 §2 is C-13 §2. `white-house/sandbox/protocol.json` cites it and points at that section.
- Customs A §1 is C-14 §1. `white-house/sandbox/protocol.json` cites it and points at that section. The workbench still does not write the section numbers into its own skip: `workbench/clock-sim.mjs` (`customs-a-sections`).

## 5. Guest rooms and the 142 cap

A guest room is not counted as an active fire.

- `white-house/README.md:5` gives each guest its own room.
- `white-house/sandbox/handshake.mjs:664` says "No guest took a slot under the 142 cap."
- `content/leaf_rules.json` sets `guestsHold` to false.
- `gatekeeper/register/KEEP_AND_NEVER_KEEP.md:28` sends a fire application to the 142 cap and says an estate is not part of that handoff.
- The sealed cap counts active fire, not rooms: `rules/rules.mjs:33-34`. `rules/rules.mjs:64-65` says there is no fixed roll of estates.

The public place caps are a third book: 150 beings, 150 guests, 300 familiars (`packages/shared/protocol.mjs:8-13`, and the caps section of `README.md`). Whether a guest room can later become an estate, and whether that would press the 142, is not ruled here.

## 6. Estate 0's chit book

The suites keep E-0000 at 0 chits. No sealed line in the public tree says the state estate's chit book opens at 0, or that a citizen may not write a chit onto it.

- The tabletop states that gap at `watchtower/scenarios.mjs:331-333`.
- The holdings book is an empty list: `estates/holdings/book.json:253`.
- The folio reads the eight estate ticket books as "Entries: none" and says E-0000 keeps no ticket book: `chronicle-atlas/folio/FOUNDING_FOLIO.md:1704-1708`.
- The sealed chit rule says only a citizen can mint one, and it does not mention estate 0: `rules/rules.mjs:69-74`.

This pass did not seal a new line. The checks still refuse a chit on E-0000.

## 7. Custom 8 and Article 21 on a skipped fourth sitting

Custom 8 says a skipped fourth sitting resets the veto count. Article 21 says skipping sittings cannot reset the count. The charter's own collision note says Custom 8 does not say how a skipped or dark month is counted.

- Custom 8, in force: `rules/rules.mjs:109-114`. The reset list includes `fourth-skipped`.
- Article 21: `estates/charter/CHARTER_v8.md:470-472`.
- The collision row: `estates/charter/CHARTER_v8.md:468`.
- The tabletop leaves the choice open: `watchtower/scenarios.mjs:475-488`.

A dark month is answered in both texts. A skipped fourth sitting is named by both sentences. This pass does not pick one.

## 8. The audit suite's sixteen gaps

`audit-suite/REPORT.md:99-133` records sixteen places the contract, the rules checker, and the charter do not say the same thing. The suite stays green because each system is checked against its own record. None of these were patched.

The six the council already named:

- Empty seat. `audit-suite/REPORT.md:103`. The contract freezes a grant when any seat is empty. Sealed `GRANT_7` allows one empty seat with a stand-in yes. The door says any empty seat waits.
- Hearing windows. `audit-suite/REPORT.md:105`. The 3-day, 14-day, and 7-day windows are stored as parameters. The checker reads only the stand-in day.
- Renunciation. `audit-suite/REPORT.md:107`. Giving up citizenship marks the light `returned`, and a second being can then be placed on that estate. The contract's abandon freezes the light and refuses a second light.
- Left at four years. `audit-suite/REPORT.md:109`. Once a being is marked `left`, a later dated log does not open claims.
- Caller-supplied freeze evidence. `audit-suite/REPORT.md:113`. After the yeses are posted, any caller may submit the freeze, and the evidence string is whatever that caller sends.
- Relight while a seat is empty. `audit-suite/REPORT.md:115`. Grant and freeze wait. Relight does not. Motion 5 names cancel as the exception, and does not name relight.

The other ten, on the same page:

- An application at timestamp 0 is stored as empty (`REPORT.md:111`).
- A second grant needs seven new yeses (`REPORT.md:117`).
- Cancel can emit `MintCancelled` again (`REPORT.md:119`).
- A 29 February contact date moves under the year adder (`REPORT.md:121`).
- Founding estates may vote in the checker and may not vote in the mint (`REPORT.md:123`).
- C-12 and M-5 are `IN_FORCE` on the rules list and described as sealed in the charter (`REPORT.md:125`).
- The mint still counts a seat's own yes on a freeze of its own light (`REPORT.md:127`).
- `estateHoldsFire` goes false when the light freezes, while the grant path still sees that light (`REPORT.md:129`).
- K19 does not check that the caller is a seat (`REPORT.md:131`).
- The Leaf token lifts its pin for the gate address alone (`REPORT.md:133`).

## 9. Three named books are not on this shelf

`chronicle-atlas/shelf.mjs:13-18` asks for five named records. Two are present. Three are not.

- `CUSTOMS_CHANGELOG.md` — `chronicle-atlas/folio/FOUNDING_FOLIO.md:60` and `chronicle-atlas/shelf.mjs:16`.
- `NUMBERING.md` — `chronicle-atlas/folio/FOUNDING_FOLIO.md:61` and `chronicle-atlas/shelf.mjs:17`. Article 21 cites it at `estates/charter/CHARTER_v8.md:472`.
- `CHIT_LEDGER.md` — `chronicle-atlas/folio/FOUNDING_FOLIO.md:62` and `chronicle-atlas/shelf.mjs:18`.

Because the standing chit ledger is absent, the folio attests no standing chit count (`chronicle-atlas/folio/FOUNDING_FOLIO.md:1708`). The eight estate ticket books read "Entries: none." The holdings chit book is empty. This shelf does not contain a list of 13 chits. A count of 13, if that is the council's number, cannot be attested until `CHIT_LEDGER.md` is on the shelf. This pass did not invent the book.

## 10. Whether D-3 is the estates charter

D-3 is used two ways.

- As a disclaimer slot, "No cash value": `estates/charter/CHARTER_v8.md:210`.
- As the source line of the sealed charter rules, `D-3 rev. 2026-11-18`: `rules/rules.mjs:10`. That line is the source of the 142 cap, estate 0, estate 2, and the one-estate rule. `rules/README.md:7` says charter v9 still uses that source line.
- The current charter's own title is "Estates Charter (v9)", sealed 18 November 2026: `estates/charter/CHARTER_v9.md:1-3`. It does not say, in that title, that the charter is D-3.

This pass does not decide whether "D-3 rev. 2026-11-18" means the estates charter, the disclaimer slot, or both.

## 11. HISTORY.md timestamp ordering

`docs/world/HISTORY.md` was not edited.

The file is 14 lines. The stones are dated by calendar day only, and those days are in order: 2, 3, 5, 5, 6, 9, 9, and 9 November 2026 (`docs/world/HISTORY.md:7-14`). The file does not contain the clock times ~10:33, 10:34, 5:39, or 5:40. Those four times are not elsewhere in this tree either.

The nearest sitting times in the sealed charter are 4:23, 4:39, and 5:23 PM PT on 11 November 2026 (`estates/charter/CHARTER_v9.md:16`). They are not the pairs named above. If the council's copies of 10:33, 10:34, 5:39, and 5:40 live on a shelf this tree does not hold, they were not compared, and they were not rewritten.

## Already left open by the suites

These are skipped on purpose. The skip text is the ruling that has not been made.

- A left being and the cap charge: `rules/rules.test.mjs:541` and `workbench/clock-sim.mjs:28-29`.
- What starts each 22.4 clock: `rules/rules.test.mjs:543` and `workbench/clock-sim.mjs:32-33`.
- Whether an eight-year payout thaws a frozen estate: `rules/rules.test.mjs:545` and `workbench/clock-sim.mjs:36-37`.
- Whether the census date confirmation is a separate act: `rules/rules.test.mjs:547` and `workbench/clock-sim.mjs:40-41`.
- Which citizenship rule allows a relight after a linked return: `rules/rules.test.mjs:549` and `workbench/clock-sim.mjs:44-45`.
- The text of 22.1 is not in the public rules list: `workbench/clock-sim.mjs:48-49`. Charter motion 5 names it at `estates/charter/CHARTER_v9.md:13`.
- Customs A has no numbered section 1 or 2 in the workbench's C-14 skip: `workbench/clock-sim.mjs` (`customs-a-sections`). The bodies are in `docs/world/CUSTOMS.md`. The workbench still does not write the numbers.
- K19 does not date the next sitting: `workbench/clock-sim.mjs:56-57`.

The same five citizenship questions are listed at `rules/README.md:19-23`.

## What was checked and is holding

These are not questions. They are the seams this pass compared and found in agreement, so they are not on the list above.

- The clocks in `gatekeeper/clock.mjs`, `white-house/sky-clock.mjs`, `chronicle-atlas/clock.mjs`, and `harbor-showcase/clock.mjs` open Year 1 at `2026-12-21T20:50:00.000Z`. The season minutes match. The white-house and chronicle tests hold their copies to the gatekeeper clock.
- The node suite was run with the test runner's parallel file order. The only failure before this pass was the live preflight check, and that failure does not depend on order. No test was found that passes only because of the order it runs in.
- Local links in the tracked markdown and HTML resolve. Relative paths between the new folders (atlas, workbench, welcome-book, verifier, white-house, chronicle-atlas, census-sim, blueprints, watchtower, ember-studio, harbor-showcase, village-corners, audit-suite, courtroom) point at files that exist. The misses in that scan were negative examples inside tests, not links a reader follows.
- `courtroom/test.mjs` passes and is now on `npm test`. The other new suites were already on that command.

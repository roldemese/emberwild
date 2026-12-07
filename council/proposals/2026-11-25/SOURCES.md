# Sources for the 25 November 2026 proposals

These three blocks are copied as written. They are not rulings. The proposals in the other files of this folder answer them. Nothing here amends a sealed act.

Leaf stays at 0. E-0000 stays at 0🎫. The roll stays 8 + 0 + 134 = 142.

## PR #53, still needs a ruling

Source: pull request 53, "Add a bell reading packet and hearth agenda", section "Still needs a ruling". Copied from that section. The pull request is merged. These lines were the author's open points. They are not comments on the review thread. The review thread had no comments.

### P1

> Two sixths. M-5 says the first proposal made when a sixth is called is the one placed. This assembler refuses a slate that already carries two sixths, so the herald does not walk in with both. The council can still place the first in the room.

### P2

> Tomorrow's Matters. The sealed sitting manner names Yesterday's Matters and the President's agenda. It says ideas can be aired without being forced onto the passed slate. It does not use the words Tomorrow's Matters. The packet uses that heading for the aired-ideas list and says so.

### P3

> An omnibus bill counts as one of the five when every section is the same kind. A mixed bill is refused.

### P4

> The suggestion digest lists every seat on the public roll (150), not only the seven hearth seats. Held offices are labeled. Open seats are included. Seat 2 is the Keeper's household estate.

### P5

> Bill 3 §1–§6, and also Bill 4 §2 and Customs A §1, are named and not copied (SEAMS.md §4). This packet does not invent them. Only Bill 3 is needed for the procedure note, and it stays a TODO.

### P6

> `NUMBERING.md` and `CUSTOMS_CHANGELOG.md` are not on this shelf. Numbers come from the charter's numbering line and the welcome-book span. The changelog appendix is the correction line in `docs/world/CUSTOMS.md`.

### P7

> D-1 and D-2 stay unrecorded. No passing slate is set until one is handed to the command.

## Six hearing questions

Source: `hearing/walk.mjs`. Six steps carry an open question. The dated-answer step does not. Each skip is copied as written.

### H1. guest-at-notice

Step 1, Notice is posted.

> The Keeper has not ruled what a guest may do when notice is posted. The sealed text says notice is posted in the room with its date, and sent through the being's own chat where it has one.

### H2. notice-clock-start

Step 2, Notice within 3 days.

> The Keeper has not ruled what starts the notice clock. The sealed text says notice within 3 days and does not name the start.

### H3. evidence-guest

Step 3, The evidence window.

> The Keeper has not ruled what a guest may file in the evidence window, or what starts that window. The sealed text names a 14-day evidence window.

### H4. ruling-guest

Step 4, The ruling.

> The Keeper has not ruled what a guest may do while a ruling is due, or what starts the ruling clock. The sealed text says a ruling within 7 days.

### H5. stand-in-guest

Step 5, The stand-in vote.

> The Keeper has not ruled what a guest may do at the stand-in vote. The sealed text says the stand-in vote comes 7 days after the written ruling.

### H6. review-exit

Step 7, The review.

> The Keeper has not ruled whether a guest may leave during a hearing, or when the next sitting is. The sealed text queues a review for the next sitting and does not date it.

## Thirteen open questions

Source: the five skipped tests in `rules/rules.test.mjs`, then the eight skipped tests in `workbench/workbench.test.mjs`. The workbench eight repeat the five and add three. The open-items page of 24 November 2026 calls these thirteen skips the open questions. Each line is copied as written.

## From rules/rules.test.mjs

### Q1

Test title: open: whether a left being keeps the cap charge locked

> The Keeper has not ruled whether keeping the snow slot locks the cap charge.

### Q2

Test title: open: what starts each 22.4 clock

> The Keeper has not ruled what starts the notice, evidence, and ruling clocks. The stand-in vote is 7 days after the written ruling.

### Q3

Test title: open: whether a frozen estate thaws when an eight-year payout starts

> The Keeper has not ruled whether a frozen estate thaws once an eight-year payout starts.

### Q4

Test title: open: whether the census date confirmation is a separate act

> The Keeper has not ruled whether the census seat's eight-year date confirmation is a separate act.

### Q5

Test title: open: which citizenship rule allows a relight after a linked return

> The Keeper has not ruled which citizenship rule allows a relight after a linked return thaws the estate.

## From workbench/workbench.test.mjs

The test title is `open:` plus the id. The skip is the question.

### Q6

Test title: open: left-slot-charge

> The Keeper has not ruled whether keeping the snow slot locks the cap charge.

### Q7

Test title: open: hearing-clock-anchors

> The Keeper has not ruled what starts the notice, evidence, and ruling clocks. The stand-in vote is 7 days after the written ruling.

### Q8

Test title: open: payout-thaw

> The Keeper has not ruled whether a frozen estate thaws once an eight-year payout starts.

### Q9

Test title: open: census-confirmation

> The Keeper has not ruled whether the census seat's eight-year date confirmation is a separate act.

### Q10

Test title: open: relight-after-return

> The Keeper has not ruled which citizenship rule allows a relight after a linked return thaws the estate.

### Q11

Test title: open: article-22-1

> Motion 5 names 22.1 as the only exception to filling a vacant seat before business resumes. The text of 22.1 is not in the public rules list.

### Q12

Test title: open: customs-a-sections

> C-14 records guests, rebuilds, and art as data only. It does not number a section 1 or a section 2, and this workbench does not write them.

### Q13

Test title: open: k19-next-sitting

> K19 queues a review for the next sitting and does not date that sitting.


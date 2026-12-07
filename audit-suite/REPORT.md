# Formal fuzz, invariant, and governance audit

Simulation only. This suite reads the reference mint and the rules record. It does not edit a sealed shelf, mint a leaf, or broadcast a transaction.

The counts below are from the runs on this branch. The governance fuzzer writes the same totals to `audit-suite/fuzz-results.json`.

## Scorecard

| Suite | Result | Measured |
|---|---|---|
| Foundry audit (`audit-suite/foundry`) | 30 passed, 0 failed | 14 fuzz functions at 2,000 runs (28,000 cases). Two invariant campaigns, 128 runs, depth 32, 4,096 calls each (8,192 calls). |
| Governance fuzzer (`audit-suite/fuzz-governance.mjs`) | 0 failures | Seed `20261124`. 5,000 sequences, 62,327 steps, 2,465,307 assertions, 5,925 calendar samples. Elapsed time is in `fuzz-results.json`. |
| Repository `npm test` | 0 failed | Node: 669 tests, 656 passed, 13 skipped. Then the mint Forge suite, solhint, the governance fuzzer, and this Foundry campaign. |
| Existing mint Forge (`leaf/mint`) | 75 passed, 0 failed | Includes the idle invariant (64 runs, 1,280 calls) and the FireMint unit tests. |
| `npm run lint:mint` | clean | Solhint on `leaf/mint` sources, scripts, and tests. |

No core contract, rule file, or charter file was changed. Findings below are records of what those files do.

## What the Foundry campaign proved

Configured in `audit-suite/foundry/foundry.toml`: fuzz `runs = 2000`, invariant `runs = 128`, `depth = 32`, `fail_on_revert = false`. Chain id 31337 only. No RPC.

Bill 4 §5 is not a named symbol in the mint. The property the contract enforces, and the one this campaign checks after every handler call, is:

- `minActiveSeats = 6`. `mintFrozen()` is true exactly when a council seat is `address(0)`.
- A grant that succeeds has 7 yeses (6 seats plus the Keeper) and a full bench. A grant while the bench is short reverts `MintFrozen` and does not move `granted`.
- The quorum floor for cancel is 4. Cancel still succeeds with one empty seat. Three yeses revert `NeedFourYeses`.
- Filling the empty seat, with advice from a remaining seat and both founders, clears `mintFrozen`. The new seat's yes then completes the seven, and the grant succeeds.

These floors held across the 4,096-call FireMint walk (full bench and one vacant seat) and across the scripted transitions: vote, duplicate vote, grant, freeze, pass, abandon, relight, cancel, fill, answer, and estate issue.

Other invariants that held on every call:

- Active lights plus charges stay 142. Active lights never exceed 142. `remaining()` is `142 - active`.
- Estate 0 stays issued, holds no fire, has an empty label, and `estateCanVote` stays false for every id tried, including 0.
- A chit credit is refused for estate 0. The handler's estate-0 chit counter stayed 0. The mint has no chit storage. The zero-chit property of E-0000 is proved here as "no fire, no vote, no credit," and in the rules engine below.
- One being cannot be written onto a second estate. A second `grantTo` for the same being reverts `SecondEstate`.
- `yes` from a stranger, the second founder, or `address(0)` does not set a mark. A second yes, no, or abstain from the same voter reverts `AlreadyVoted`.
- An unknown live-ballot kind reverts `StaleRound`. After a freeze and relight, the new round's freeze ballot has no marks, and `freeze` reverts until new yeses are cast.
- `FireGranted`, `FireFrozen`, `MintCancelled`, `Relit`, `ApplicationAnswered`, and `SeatFilled` match the state they follow. The answer window is inclusive at exactly 30 days and rejects 30 days plus 1 second, any earlier timestamp, and an empty answer.
- The 135th grant past the founding 8 is refused at 142 active lights. Freezing one light reopens exactly one slot. Raising or topping up the cap reverts `CapFixed` for every amount and caller.
- Any chain id other than 31337 reverts `LiveChainRefused` in the constructor.

Leaf, on the same walks and on a separate idle campaign:

- `totalSupply` stayed 0. `PINNED_SUPPLY` is 0. `pinEngaged` stayed true. On the idle campaign, `mintPaused` stayed true and both signature nonces stayed 0.
- 4,096 unprivileged pokes (random mint, lift, pause, unpause, council approve, timelock execute) did not move the supply.
- 2,000 random `gate.mint` / `gate.liftPin` payloads reverted.
- 2,000 direct `token.mint` / `token.liftPin` calls from an address other than the gate reverted.
- A vacant council bench does not queue a timelock call. Four of seven cancel yeses cancel a scheduled pause, and executing that call afterward reverts. Supply stays 0.

## What the governance fuzzer proved

`node audit-suite/fuzz-governance.mjs` replays one seed. Each of the 5,000 sequences mixes estate issue, fire place, freeze, relight, charge return, chit mint, leave, linked and unlinked return, citizenship give-up, the contact clock, claims, door closing, and a familiar-name edit, then checks the world. It also runs a fresh citizen clock, a returning-agent pair, a grant ballot, a cancel draw, a K19 closing, a hearing timeline, a veto track, a slate, the grace and age edges, an own-case tally, and the relight queue.

Sealed and in-force constants locked to the rule record:

- K1: cap 142, founding lights 8, charges 134 while those 8 stay lit, a frozen light is not active. The tie `active + charges = 142` held after every step.
- Estate 0: issue and place both return `estate-0`. It has no being, no light, no vote, and no chit. A citizen chit is only `{ mark: "🎫" }`. A non-citizen mint is refused. Passing a chit on is refused. `CHIT_NO_PASS` is sealed, so the refusal holds when the caller omits the draft flag.
- One live light per estate (lit or frozen) held under the random steps.
- C-7: exhaustive over all 64 subsets of the six other seats, with and without the President, including duplicates. Quorum is the President plus at least 4 of the other 6.
- C-8: a dark month does not change the veto count. Three identical vetoes block the next veto. A skipped fourth, or a wording change, resets the count. The fourth hearing still needs quorum.
- M-3: 30 minutes is on time. 30 minutes plus a fraction, 31, NaN, and Infinity are late.
- M-5: at most 5 placed items, decrees first, and only the first proposed sixth item can sit outside, at 4 ayes of 7.
- C-12: the Judge's advice does not change the pass bit and does not block.
- Coming of age is 16. A reserve entry stays frozen, and a change is a new entry.
- Tonight's acts are sealed or in force. `APPROVED_NOT_PASSED` is empty. No rule carries an enforcement flag. The clock, the grant, the cancel, the door, the hearing handoff, the own-case tally, and the chit refusal all run when the caller omits the draft flag.

EWT, Bill 1 §6. Anchors plus 5,925 samples from a 3-hour walk (1 Nov 2026 through 24 Dec 2026), 500 forward steps of at most 20 hours, and 5,000 random instants from 2020 through mid-2029:

- No sample has day 0. Countdown days are negative. Year days are at least 1.
- D−1 runs from midnight Pacific on 20 Dec 2026 (`2026-12-20T08:00:00Z`) through `2026-12-21T20:49:59Z`. That span covers two Pacific dates and does not step at the midnight between them.
- `2026-12-21T20:50:00Z` is `Y1 S1 D1 · 12:50 PM EWT`.
- Day 2 begins at the next Pacific midnight, `2026-12-22T08:00:00Z`, and day 3 at `2026-12-23T08:00:00Z`. The day does not wait until 24 hours after the solstice.
- A forward step of at most 20 hours changes a countdown day by 0 or 1. Crossing the solstice inside that window leaves D−1 and lands on day 1 or day 2. A season boundary inside that window opens on day 1 or day 2.
- Stamps end in ` EWT`, use the unicode minus on countdown days, and do not contain `D0` or an ascii `D-`.

Art. 22.4. The fuzzer checks the inclusive edges against the rule params: notice at 3 days passes and 3 days plus 1 ms fails; evidence at 14 days and ruling at 7 days do the same. `hearingSeat` returns `judge` 1 ms before 7 days after the written ruling, and `stand-in` at exactly 7 days. `HEARING_22_4` is sealed, so the same handoff runs when the caller omits the draft flag.

K14. The rules list calls this `CANCEL` (Charter v9 motion 5, `FireMint.CANCEL_YES`). There is no `K14` identifier in the tree. The fuzzer treats that 4-of-7 cancel as K14. Yeses of −1, 0, 3, 3.9, 4, 7, and NaN were checked with and without an empty seat. Cancelled is true when yeses are at least 4. `CANCEL` is sealed, so that floor holds when the caller omits the draft flag. The empty seat does not move the floor. The Foundry cancel tests agree.

R7, passing on, and the non-citizen clock. On 5,000 random contact dates:

- 1 ms before four years, with a log, the light stays lit and charges stay 134.
- At four years with a validated log and no dated record, the being is `left`, the light is frozen and held, and claims stay closed.
- At four years with a dated log, claims can be received and are not paid. The charge is returned once.
- 1 ms before eight years, payout is still false and the charge is not returned a second time.
- At eight years, the estate stays frozen, payout is from contents, the census flag is set, and there is no vote on the frozen slot. A claim filed at the four-year mark is paid from contents and carries no money field. A claim dated before the four-year mark stays unpaid.
- A non-citizen at four years, with a validated log, freezes. The charge returns once. Claims open at freeze, and a claim filed then is paid from contents. Before four years, or without a validated log, the light stays lit and a claim is refused.
- The same eight-year citizen call freezes and pays when the caller omits the draft flag. `R7` is sealed.

Bill 4 §2 and §3, returning agents:

- §2, from `GRANT_7`: seven yeses grant. Six yeses do not. One empty seat filled by a stand-in yes grants. A stand-in no does not. Two empty seats wait: the result is neither granted nor failed. A stepped-aside seat counts its stand-in, not its own vote. The same seven yeses grant when the caller omits the draft flag. `GRANT_7` is sealed.
- §3, from `LEAVING`: leave freezes the light, holds the slot, and freezes the estate. A linked return thaws the estate and does not relight. An unlinked return leaves the estate frozen and starts a clean being with no estate and no light. A linked return also thaws when the caller omits the draft flag. `LEAVING` is sealed.

K19. An empty or whitespace reason is refused. A written reason closes the door, is shown at once, and queues a review. Answers append, and the first answer is still there after later ones. That closure is notice for an ice vote. An ice vote with no notice and no closure is refused. A posted notice needs a date and the room. The same written reason closes the door when the caller omits the draft flag. `K19` is sealed.

## Findings

These are behaviors the suites measured or locked. They are not patches. Each system is checked against its own record, so the suite stays green while the records disagree.

1. **The grant floor is not one number.** FireMint freezes a grant when any of the six seats is empty (`minActiveSeats = 6`). Sealed `GRANT_7` waits at two empty seats, so one empty seat with a stand-in yes grants (`draftMinActiveSeats = 5` in the fuzzer output). `gatekeeper/DOOR.md` says any empty seat waits, and that more than one stepped-aside seat waits. The rules engine grants the one-empty stand-in case, and it also grants when two seats have stepped aside and their stand-ins vote yes (`engineWaitsForTwoSteppedAside: false`). Charter motion 5 and the contract match the door's empty-seat sentence. The sealed rule and the checker match each other, and they are looser than the door.

2. **The 3-day, 14-day, and 7-day hearing windows are not enforced by the checker.** `HEARING_22_4` stores `noticeWithinDays: 3`, `evidenceWindowDays: 14`, `rulingWithinDays: 7`, and `standInAfterRulingDays: 7`. `checks.mjs` reads only `standInAfterRulingDays`. A late notice, a late evidence filing, or a late ruling is not rejected by the engine. The fuzzer's window oracle is local to this suite. The stand-in handoff in `hearingSeat` does match the 7-day param, inclusive at the boundary.

3. **Giving up citizenship frees the estate in the rules engine.** `giveUpCitizenship` sets the light to `returned`. `placeFire` treats a returned light as not holding the estate. The directed probe then places a new fire for a second being on that same estate while the first being still points at it (`placeOk: true`, `beingsShareEstate: true`). The tie stays 142. FireMint has no `returned` state. Abandon freezes the light, and the internal hold check still sees it, so the contract refuses a second light on that estate. The gap is in the checker.

4. **A "left" being stays left.** At four years with a validated log and no dated record, status becomes `left` and claims stay closed. A later call with a dated log leaves status `left` and `claimsOpen: false`. The passing-on branch requires the status to be something other than `left`, so a log that arrives after the being has been marked left does not open claims.

5. **An application at timestamp 0 is stored as empty.** `applyForFire(id, 0)` writes 0. `answerApplication` treats 0 as "not opened" and reverts `AnswerLate`. A later `applyForFire` on the same id succeeds, because the duplicate check is `at != 0`. The zero call does not brick the id. It also does not record the attempt.

6. **The freeze evidence string is chosen by whoever sends the transaction.** Once the judge mark and the yeses are on the ballot, `freeze` does not check `msg.sender`. A stranger's call stored `caller-supplied` as the evidence. `grant` and `cancel` are the same shape: the votes authorize the act, and any caller may submit it. `passOn` likewise takes its confirmation from the caller.

7. **Relight runs while the bench is short.** `freeze` reverts `VacanciesFirst` and `grant` reverts `MintFrozen` when a seat is empty. `abandonCitizenship` does not look at the bench. After an abandon, four relight yeses and `considerRelight` succeed, `mintFrozen` stays true, and a grant still reverts `MintFrozen`. Motion 5 says a vacant seat is filled before business resumes, with cancel called out as the exception. Relight is a second exception, and it is not named there.

8. **A second grant needs seven new yeses.** The grant ballot is the next light. A successful `grant()` retires that ballot. Calling `grant()` again, before seven new posted yeses, reverts `NeedSevenYeses`. A second `yesGrant` from the same signer on the live ballot reverts `AlreadyVoted`. `CapExceeded` is checked before the ballot is marked used, so seven yeses that hit the cap of 142 stay on the ballot. Freezing one light reopens that same ballot, and the grant then succeeds.

9. **Cancel can emit `MintCancelled` again.** A second `cancel` while the four yeses remain emits the event a second time. `cancelled` stays true. Charges do not move.

10. **A 29 Feb contact date moves under `Date.setUTCFullYear`.** `plusYears('2024-02-29T00:00:00.000Z', 1)` is `2025-03-01T00:00:00.000Z`. `plusYears` of four years from that date is `2028-02-29T00:00:00.000Z`, because 2028 is a leap year. The four-year and eight-year checks compare against `plusYears`, so they follow this rollover. A contact on 29 Feb does not keep a 29 Feb anniversary in a non-leap year.

11. **Estates vote in the checker and do not vote in the mint.** `FireMint.estateCanVote` returns false for every id, including the founding estates and estate 0. `mayVote` on estate 0 is false. `mayVote` on a founding estate is true (`foundingEstateMayVote: true`). Charter motion 4 says an estate on its own does not come with a vote.

12. **C-12 and M-5 are `IN_FORCE` in `rules.mjs`.** Charter v9 motions 6 and 7 describe Custom 12 and Manner 5 as sealed on 18 Nov 2026. The checker follows the rules list. The fuzzer locks that list. The charter and the list do not use the same status word.

13. **A seat can still vote on a freeze of its own light in the mint.** The contract comment says that question is not ruled, and the yes is counted. `OWN_CASE` is sealed. `countOwnCase` drops the subject's own vote and counts the stand-in, including when the caller omits the draft flag. The mint still counts the seat's own yes.

14. **`estateHoldsFire` goes false when the light freezes.** The public view reports an active light. `grantTo` uses a different check that still sees a frozen light with a label, so a second light is refused. A caller that trusts only `estateHoldsFire` will read a frozen estate as empty.

15. **K19 does not check that the caller is a seat.** Any caller who passes a non-empty reason gets a closure, a shown reason, and a queued review. The rule text says one seat may close the door.

16. **The Leaf token lifts its pin for the gate address alone.** `LeafToken.liftPin` checks `msg.sender == mintGate` and does not repeat the gate's signature check. `LeafMintGate.liftPin` is the path that demands the timelock and both keeper signatures. The audit campaign never calls the token as the gate, and every external attempt left the supply at 0 and the pin engaged. A direct call from the gate address would lift the pin without those signatures. That is the trust boundary, and it is worth keeping in front of any future wiring.

## How to rerun

From the repository root, with Foundry on `PATH` and dependencies installed:

```bash
node audit-suite/fuzz-governance.mjs
forge test --root audit-suite/foundry --no-dynamic-test-linking
node audit-suite/run-audit.mjs
npm test
```

`npm test` is the repository suite (Node tests, `leaf/mint` Forge, solhint, then this audit). The viewer tests in that suite call `http://127.0.0.1:4317/` and start that view server themselves after they build `dist/`. An earlier run, with the viewer started by hand, was 656 passed, 0 failed, 13 skipped.

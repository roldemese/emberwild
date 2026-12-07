# Round 3 layers

SIMULATION. Paper only. Seed 20261109. The Leaf engine was not edited.
Jimmy's shared adversarial file was not on this box, so the harder identity draw was built here from 9xx SSNs.

## Layer 1 — Re-run the round-1 engine failures

Fails: steward overdraft, negative steward units, open-seat drain, duplicate request id, thaw through transfer, direct retirement burn, upkeep moved, off-schedule mint, reserve lent without cover, escrow follows the leaving town name.

Idea it led to: The same attacks still land. Put a policy door in front of the engine and re-run only those attacks, without editing leaf/.

## Layer 2 — Policy door, same attacks

Fails: none.

Idea it led to: The door rejects every round-1 control-gap attack. Next, call post() underneath the door.

## Layer 3 — Side doors, sybil counts, skim rates, orphan escrow

Fails: escrow follows the leaving town name, post() bypasses the policy door and burns, post() bypasses the policy door and mints.

Idea it led to: post() still burns and mints under the door. Sybil count and skim rate are knobs, and a frozen escrow stays on the seat number after the town name changes. The next hole is identity: round 1 only looked perfect because the duplicates were easy.

## Layer 4 — Harder duplicates against the round-1 matcher

Fails: stacked-defect recall.

Idea it led to: Stacked typo + transposed SSN + swapped birthday fell through the round-1 matcher. Add a corroborated near-SSN pass and measure the twins again.

## Layer 5 — Corroborated near-SSN matcher

Fails: none.

Idea it led to: The corroborated matcher cleared the identity bars. The death-feed bar is the one still open.

## Layer 6 — Death-feed hold curve

Fails: hold of 7 days or less catches 99.5%.

Idea it led to: No hold of 7 days or less reaches a 99.5% catch. Stop searching for one hold that satisfies both bars.

## Layer 7 — Separate payment files, rails, replay, attack sweep

Fails: none.

Idea it led to: Separate files, not fatter files. Windows [10, 11, 12, 13, 14, 15] meet the 7-day bar and the 25M placeholder cap together.

## Layer 8 — Books, counter-entry, fuzz, non-retroactive schedule

Fails: none.

Idea it led to: ruleFor is not retroactive and a counter-entry is a real repair. The reserve book still accepts a bad row if the caller skips the door. That remainder is Auto's.


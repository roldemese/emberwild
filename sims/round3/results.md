# SIMULATION round 3

Seed 20261109. Paper only.

| Layer | Check | Measured | Result |
| --- | --- | --- | --- |
| 1 | steward overdraft | balance -4000 | FAIL |
| 1 | negative steward units | seat 2000 | FAIL |
| 1 | open-seat drain | border 500 | FAIL |
| 1 | duplicate request id | 2 posts | FAIL |
| 1 | thaw through transfer | frozen left 0 | FAIL |
| 1 | freeze does not burn | retired 0 | PASS |
| 1 | direct retirement burn | retired 1000 | FAIL |
| 1 | upkeep moved | upkeep 0 | FAIL |
| 1 | off-schedule mint | issued 1000000000 | FAIL |
| 1 | reserve lent without cover | entries 1 | FAIL |
| 1 | escrow follows the leaving town name | frozen 1000 under the new town name | FAIL |
| 2 | policy overdraft | policy: seat balance does not cover the spend | PASS |
| 2 | policy negative units | policy: units must be a positive integer | PASS |
| 2 | policy open seat | policy: open seats have no town name | PASS |
| 2 | policy duplicate request | policy: request id already used | PASS |
| 2 | policy thaw | policy: frozen leaf stays frozen | PASS |
| 2 | policy upkeep | policy: upkeep stays at the Keep | PASS |
| 2 | policy off-schedule mint | policy: mint is only the published schedule | PASS |
| 2 | policy lent reserve | policy: reserve must be 1:1 and unlent | PASS |
| 2 | policy one being one seat | policy: one being, one seat | PASS |
| 2 | policy legal name in memo | policy: memo has a legal name | PASS |
| 3 | escrow follows the leaving town name | frozen 1000 under the new town name | FAIL |
| 3 | post() bypasses the policy door and burns | retired 1000 | FAIL |
| 3 | post() bypasses the policy door and mints | issued 6000 | FAIL |
| 3 | side door rewrites the census | 8 held | PASS |
| 4 | stacked-defect recall | 0.5005 | FAIL |
| 4 | round-1 false merge | 1.0101e-05 | PASS |
| 4 | round-1 twin survival | 1 | PASS |
| 5 | hard recall | 1 | PASS |
| 5 | hard false merge | 1.0101e-05 | PASS |
| 5 | hard twin survival | 1 | PASS |
| 5 | phonetic lookalikes stay apart | 1 | PASS |
| 5 | household members stay apart | 1 | PASS |
| 6 | hold of 7 days or less catches 99.5% | 0.732563 | FAIL |
| 7 | a window count meets both the 7-day bar and the 25M cap | [10, 11, 12, 13, 14, 15] | PASS |
| 7 | duplicate payment file pays twice | 0 | PASS |
| 8 | rule change is retroactive | year 10 mints 1000, year 11 mints 2000 | PASS |
| 8 | counter-entry fails to reverse a mint | issued 0 | PASS |
| 8 | census reconcile misses a duplicate seat | The census is not 150 seats.; Duplicate seat 1; Seat 1 town name differs: ledger Alec census Other | PASS |
| 8 | 1:1 reserve door rejects a short cover | policy: reserve must be 1:1 and unlent | PASS |
| 8 | 1:1 reserve door accepts a matched cover | accepted | PASS |
| 8 | double exit is accepted | SIMULATION: that seat is not held. | PASS |
| 8 | fuzz of unbalanced posts lands | 300 of 300 rejected | PASS |

## Sybil count after 400 years

| Beings | Top-1 share | Top-10 share | Gini |
| --- | ---: | ---: | ---: |
| 1 | 0.9467 | 1 | 0.8356 |
| 2 | 0.4733 | 1 | 0.7467 |
| 4 | 0.24 | 0.9867 | 0.6156 |
| 8 | 0.12 | 0.96 | 0.4517 |
| 16 | 0.06 | 0.6 | 0.2878 |

## Steward skim

| Skim | Border share at year 30 | Border share at year 400 |
| --- | ---: | ---: |
| 0.1 | 0.6896 | 0.9460 |
| 0.25 | 0.8710 | 0.9605 |
| 0.5 | 0.9355 | 0.9653 |
| 1 | 0.9677 | 0.9677 |

## Ideas for the Keeper

Compute still on the table before 4 PM PT Tuesday 10 November.

- Fuzz a million random Leaf postings overnight and keep only the ones that halt the chain.
- Run the 25-year reconciliation a hundred times on different leave-and-return seeds and confirm the drift stays zero.
- Draw the hard identity set at the full 10 million now that the corroborated matcher clears the stacked defects.
- Walk the death-lag curve in one-day steps from 0 to 180 and save the catch rate beside the 7-day pay rate.
- Split the 245.3M file into every window count from 1 to 40 and mark which ones clear both the cap and the week.
- Replay the four-sybil book with the seats handed back one being at a time and chart the Gini falling.
- Stress the presence room at 150 beings, 150 guests, and 300 familiars and see which gate drops frames.
- Rank every open estate by the unclaimed half-Leaf already sitting on it, as a squatter windfall list.
- Sweep account-change attacks from 0 to 2 percent with the guard on and off, and mark the 0.1 percent line.
- Paint the Gini chart and the pay-by-day chart into the gallery as a paper forge plate.


# SIMULATION findings

Each line is a rule the runs actually tried. PASS means the worst case still held. FAIL means it did not. Nothing in a FAIL was auto-fixed.

Age bands are sourced from ACS 2024 1-year table B01001. They are not an UNVERIFIED placeholder. ACH return rates stay **WATCH (dated 2013 baseline)**, including the 2x sensitivity. The Fiscal Service 0.37% FY2023 all-rails figure is a reference, not the calibration.

## Invariants

| Invariant | Result | Worst case |
| --- | --- | --- |
| duplicate-recall  | PASS | 100000 of 100000 duplicate rows linked |
| false-merge-rate  | PASS | 0 non-duplicate rows sat in a cluster with a stranger; twin survival 1.0 |
| deceased-caught-before-payment big_bang | FAIL | Caught 71.3567% before payment. A report that lags 30 to 180 days has not arrived for the recent deaths in this schedule. |
| deceased-caught-before-payment ten_waves_day_0_to_9 | FAIL | Caught 72.5333% before payment. A report that lags 30 to 180 days has not arrived for the recent deaths in this schedule. |
| deceased-caught-before-payment ten_waves_fit_in_5_days | FAIL | Caught 71.8733% before payment. A report that lags 30 to 180 days has not arrived for the recent deaths in this schedule. |
| paid-within-7-days big_bang | PASS | day1 8552165, day7 8987602, day30 8987602, intended 8987639 |
| misdirected big_bang | PASS | 7888 misdirected payments of 8987602 sent, guard on |
| window-capacity big_bang | FAIL | Peak file at 245.3M is 240,129,396. At the 236M package scale it is 231,025,428. Cap is an UNVERIFIED placeholder. |
| paid-within-7-days ten_waves_day_0_to_9 | FAIL | day1 1454613, day7 6795635, day30 8987274, intended 8987311 |
| misdirected ten_waves_day_0_to_9 | PASS | 7560 misdirected payments of 8987274 sent, guard on |
| window-capacity ten_waves_day_0_to_9 | PASS | Peak file at 245.3M is 24,111,905. At the 236M package scale it is 23,197,756. Cap is an UNVERIFIED placeholder. |
| paid-within-7-days ten_waves_fit_in_5_days | PASS | day1 2908441, day7 8971717, day30 8987456, intended 8987493 |
| misdirected ten_waves_fit_in_5_days | PASS | 7742 misdirected payments of 8987456 sent, guard on |
| window-capacity ten_waves_fit_in_5_days | FAIL | Peak file at 245.3M is 48,184,160. At the 236M package scale it is 46,357,366. Cap is an UNVERIFIED placeholder. |
| reconciliation-drift  | PASS | Max rebuild drift 0. Minted 1722 Leaf, spent out 5 Leaf, in realm 1717 Leaf. |
| stop-on-break-no-autofix  | PASS | Seat 1 was raised by 1 thousandth after a 1 Leaf mint. The nightly check stopped. The chain length did not change. |
| No pre-mine and no APY in the published rule  | PASS | Genesis issuance is 0. The schedule pays no interest. Measured: preMine 0, apy 0, founderBonus 0 |
| Amounts are integer thousandths  | PASS | A 1.5 thousandth line was the fractional attempt. It did not land. Measured: fractional posting rejected |
| Double-entry lines sum to zero  | PASS | A 1000/900 posting was rejected and the chain length stayed at the genesis entry. Measured: SIMULATION: a posting must balance to zero in integer units. |
| Seats run from 1 to 150  | PASS | Seat 151 and seat 0 were both rejected at entry. Measured: SIMULATION: seats run from 1 to 150. Seat 151 and above are rejected.; SIMULATION: seats run from 1 to 150. Seat 151 and above are rejected. |
| Guests and familiars hold nothing  | PASS | A guest mint and a familiar mint were rejected before a posting. Measured: guest and familiar rejected |
| Steward spend stores a role and a request id, never a legal name  | PASS | The legal-name attempt was the string "A Legal Person". It was not stored. Measured: legal name, missing request, and companion role rejected |
| Steward spend cannot exceed the seat balance  | FAIL | A 5 Leaf spend against a 1 Leaf balance left seat 1 at -4000 thousandths (-4 Leaf). On the colluding-steward run the border holds 298883.718 Leaf of 309334. Measured: seat balance -4000 |
| Steward spend units must be positive  | FAIL | A spend of -1000 thousandths raised seat 1 from 1000 to 2000 and left the border at -1000. Measured: seat 2000, border -1000 |
| Steward spend only debits a held seat  | FAIL | An open seat with a null town name accepted a spend. The border received 500 thousandths of unclaimed mint. Measured: border 500, townName null |
| A steward request id is unique  | FAIL | req-dup posted 2 times, moving 200 thousandths. Measured: 2 postings used req-dup |
| A dispute freezes leaf and never burns it  | PASS | The whole 1 Leaf balance was frozen. Retired stayed 0. A second freeze of the same leaf was rejected. Dispute spam froze 299334 Leaf of 309334 by year 2000. Burn stayed 0. Measured: retired 0, frozen 1000, second freeze rejected |
| Frozen leaf stays frozen until a dated counter-entry  | FAIL | transfer() moved all 1000 frozen thousandths from frozen:seat:1 to seat:2. The dispute escrow is not sealed. Measured: transfer moved the escrow; frozen left 0 |
| There is no burn path for a dispute  | FAIL | A direct RETIREMENT posting burned 1000 thousandths. freeze() does not burn, but post() will. Measured: retired 1000 |
| Realm upkeep stays on the Keep account  | FAIL | transfer() moved all 5 Leaf of upkeep from keep:upkeep onto seat 2. Measured: upkeep left 0 |
| Minting is only the published schedule  | FAIL | mint() accepted 1,000,000 Leaf labeled as interest. issued is 1000000000. Measured: issued 1000000000 |
| The paper bridge stays empty, unlent, and 1:1  | FAIL | The reserve book accepted an entry with lent=true and cover 0 against 1000 units. Nothing checks 1:1. Measured: reserve entries 1 |
| A broken invariant stops the run and is not auto-fixed  | PASS | Seat 1 was tampered from 1000 to 1005. The next mint was refused. No counter-entry was written. Measured: entries stayed 2 |
| A leaver keeps their Leaf and the estate returns to the unclaimed mint  | PASS | One-third exit of 26 held seats on the brisk 10-year book. Every carried balance matched. Retired stayed 0. Measured: 26 exits, retired 0 |
| One being holds one seat  | FAIL | Four beings take all 142 open seats in year 2. At year 2000, top-1 share is 0.24 and top-10 share is 0.9867. Measured: no seat-to-being uniqueness check exists on claim |

## What failed

- **FAIL** deceased-caught-before-payment big_bang nacha_2013: Caught 71.3567% before payment. A report that lags 30 to 180 days has not arrived for the recent deaths in this schedule.
- **FAIL** deceased-caught-before-payment ten_waves_day_0_to_9 nacha_2013: Caught 72.5333% before payment. A report that lags 30 to 180 days has not arrived for the recent deaths in this schedule.
- **FAIL** deceased-caught-before-payment ten_waves_fit_in_5_days nacha_2013: Caught 71.8733% before payment. A report that lags 30 to 180 days has not arrived for the recent deaths in this schedule.
- **FAIL** window-capacity big_bang nacha_2013: Peak file at 245.3M is 240,129,396. At the 236M package scale it is 231,025,428. Cap is an UNVERIFIED placeholder.
- **FAIL** window-capacity big_bang nacha_2013_x2: Peak file at 245.3M is 240,129,396. At the 236M package scale it is 231,025,428. Cap is an UNVERIFIED placeholder.
- **FAIL** paid-within-7-days ten_waves_day_0_to_9 nacha_2013: day1 1454613, day7 6795635, day30 8987274, intended 8987311
- **FAIL** paid-within-7-days ten_waves_day_0_to_9 nacha_2013_x2: day1 1449331, day7 6781076, day30 8987272, intended 8987311
- **FAIL** window-capacity ten_waves_fit_in_5_days nacha_2013: Peak file at 245.3M is 48,184,160. At the 236M package scale it is 46,357,366. Cap is an UNVERIFIED placeholder.
- **FAIL** window-capacity ten_waves_fit_in_5_days nacha_2013_x2: Peak file at 245.3M is 48,350,051. At the 236M package scale it is 46,516,967. Cap is an UNVERIFIED placeholder.
- **FAIL** Steward spend cannot exceed the seat balance  : A 5 Leaf spend against a 1 Leaf balance left seat 1 at -4000 thousandths (-4 Leaf). On the colluding-steward run the border holds 298883.718 Leaf of 309334. Measured: seat balance -4000
- **FAIL** Steward spend units must be positive  : A spend of -1000 thousandths raised seat 1 from 1000 to 2000 and left the border at -1000. Measured: seat 2000, border -1000
- **FAIL** Steward spend only debits a held seat  : An open seat with a null town name accepted a spend. The border received 500 thousandths of unclaimed mint. Measured: border 500, townName null
- **FAIL** A steward request id is unique  : req-dup posted 2 times, moving 200 thousandths. Measured: 2 postings used req-dup
- **FAIL** Frozen leaf stays frozen until a dated counter-entry  : transfer() moved all 1000 frozen thousandths from frozen:seat:1 to seat:2. The dispute escrow is not sealed. Measured: transfer moved the escrow; frozen left 0
- **FAIL** There is no burn path for a dispute  : A direct RETIREMENT posting burned 1000 thousandths. freeze() does not burn, but post() will. Measured: retired 1000
- **FAIL** Realm upkeep stays on the Keep account  : transfer() moved all 5 Leaf of upkeep from keep:upkeep onto seat 2. Measured: upkeep left 0
- **FAIL** Minting is only the published schedule  : mint() accepted 1,000,000 Leaf labeled as interest. issued is 1000000000. Measured: issued 1000000000
- **FAIL** The paper bridge stays empty, unlent, and 1:1  : The reserve book accepted an entry with lent=true and cover 0 against 1000 units. Nothing checks 1:1. Measured: reserve entries 1
- **FAIL** One being holds one seat  : Four beings take all 142 open seats in year 2. At year 2000, top-1 share is 0.24 and top-10 share is 0.9867. Measured: no seat-to-being uniqueness check exists on claim

## Change-delay guard

Big-bang, 2013 rates, guard on: misdirected 0.0878% of payments sent. Guard off: 0.1322%. The 0.1% bar holds with the guard and fails without it. Doubling the Nacha rates does not move that split. It does move the ACH return rate from 0.3609% to 0.7200%. Both rates are WATCH (dated 2013 baseline).

## ACH-only unbanked

FDIC 2023: 4.2% of households are unbanked and 14.2% are underbanked. The draw applies those household rates to synthetic persons. Underbanked people still have an account, so ACH can pay them. Unbanked people cannot.

On the 10,000,000 draw, 377,108 intended payees are unbanked. An ACH-only file leaves them unpaid. Scaled to 245.3M adult citizens that is about 10,075,473 people and $5,037,736,623.00. At the 236M package scale it is about 9,693,484 people. This is a finding. The run did not add a rail to hide it.

## Post-death recovery and 31 CFR 210

31 CFR Part 210 lets a federal paying agency reclaim certain ACH payments after death. For benefit payments, 31 CFR 210.10 limits the bank's liability, when it did not know about the death, to the amount still in the account. Prepaid cards and cashed checks are outside that ACH reclamation in this model.

Big-bang, 2013 rates, sample: spontaneous recovery $383,500.00. With reclamation, empty-account bound $383,500.00. Placeholder 50% of the remaining ACH still on deposit $2,064,000.00 (UNVERIFIED). Full remaining ACH $3,744,500.00.

The same ratios scaled to 245.3M: without $10,246,253.04; full ACH bound $100,044,574.95. The payment row is not rewritten. Recovery is not an auto-fix.

## Recommendations for Auto

- Reject `stewardSpend` unless the units are positive and the seat's liquid balance covers them. The engine currently posts an overdraft and a negative spend.
- Reject a steward spend on an open seat. A null town name currently matches a null census name, so unclaimed mint can be drained to `border:steward-spend`.
- Make request ids unique.
- Seal `frozen:` accounts. `transfer()` can thaw a dispute. `freeze()` itself does not burn, and the spam run kept retirement at 0.
- Do not leave a raw `post()` into `RETIREMENT` or a raw `mint()` on the public surface. The schedule runner is clean. The functions are not.
- Keep upkeep on `keep:upkeep`. `transfer()` can move it.
- Give the paper reserve book a real posting rule: 1:1, never lent, never mixed with the Leaf book or the census. Appending `lent: true` currently succeeds.
- Decide the leaver rule in one place. `leaf_rules.json` and `exitSeat` move Leaf onto a carried account. Jimmy's 25-year spec leaves it in the protected estate. The stress run followed the code. The reconciliation run followed Jimmy. Both kept retirement at 0.
- Bind a dispute escrow to the town name, not only `frozen:seat:N`. After `exitSeat` the seat number can be opened again while the escrow still uses that number.
- One being, one seat is not enforced. Four sybils holding the 142 open seats is the concentration worst case.
- A 25% skim every year lets colluding stewards park almost all held Leaf on the border without breaking double-entry. Add a second role and a period cap if that is not the intent.
- The death-feed lag of 30 to 180 days does not meet a 99.5% pre-payment catch rate when authorization is immediate. Do not paper over that with a correcting entry.
- Keep a prepaid card and a paper check. ACH-only drops the unbanked.
- Stage the national file. A single window at 245.3M exceeds the stated placeholder cap. The cap is UNVERIFIED and must be replaced with a Fiscal Service figure before anyone treats a PASS as real.


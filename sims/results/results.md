# SIMULATION results

Paper only. No wallets, no chain, no dollars in motion, no real person, no real SSN.

Seeds: Leaf stress `20261109`, reconciliation `20261109`, citizens `20261109`.

## Labels

- Age bands: **ACS 2024 1-year table B01001**. The UNVERIFIED tag is cleared. Rounded national shares are 11.7%, 25–34 17.3%, 35–44 17.2%, 45–54 15.3%, 55–64 15.6%, 65+ 22.9%. The generator uses each state's adult counts.
- Resident adults in that table: **267,181,678**. This is not the citizen total.
- Scale: **245.3M** (±0.16M) U.S. citizens aged 18+, ACS 2024 1-year B29001. Package sensitivity: **236.0M**. CVAP 2020–2024 5-year, noted only: **240.8M**.
- ACH calibration: **WATCH (dated 2013 baseline)**. Unauthorized debit average 0.03%. Administrative account-data average 0.33% (R02, R03, R04). Overall debit average 1.42% is reported and not applied, because it is dominated by R01 and R01 does not apply to this credit.
- Sensitivity: every applied Nacha rate is also run at **2x**.
- A January 2026 article's 0.05% unauthorized average is noted and not used.
- Fiscal Service FY2023 reference: about **0.37%** returned across all rails (5.2 million of 1.4 billion). There is no ACH-only rate in that figure.

## Pass bars

| Check | Measured | Bar | Result |
| --- | ---: | --- | --- |
| duplicate-recall   | 1 | >= 0.99 | PASS |
| false-merge-rate   | 0 | <= 0.0001 and twin survival 1 | PASS |
| deceased-caught-before-payment big_bang nacha_2013 | 0.713567 | >= 0.995 | FAIL |
| deceased-caught-before-payment ten_waves_day_0_to_9 nacha_2013 | 0.725333 | >= 0.995 | FAIL |
| deceased-caught-before-payment ten_waves_fit_in_5_days nacha_2013 | 0.718733 | >= 0.995 | FAIL |
| paid-within-7-days big_bang nacha_2013 | 0.999996 | >= 0.95 | PASS |
| misdirected big_bang nacha_2013 | 0.000877653 | < 0.001 | PASS |
| window-capacity big_bang nacha_2013 | 240129396 | <= 25000000 | FAIL |
| paid-within-7-days ten_waves_day_0_to_9 nacha_2013 | 0.756137 | >= 0.95 | FAIL |
| misdirected ten_waves_day_0_to_9 nacha_2013 | 0.000841189 | < 0.001 | PASS |
| window-capacity ten_waves_day_0_to_9 nacha_2013 | 24111905 | <= 25000000 | PASS |
| paid-within-7-days ten_waves_fit_in_5_days nacha_2013 | 0.998245 | >= 0.95 | PASS |
| misdirected ten_waves_fit_in_5_days nacha_2013 | 0.000861423 | < 0.001 | PASS |
| window-capacity ten_waves_fit_in_5_days nacha_2013 | 48184160 | <= 25000000 | FAIL |
| reconciliation-drift   | 0 | 0 | PASS |
| stop-on-break-no-autofix   | 0 | stop and write 0 repairs | PASS |

## Leaf stress

| Scenario | Supply | Being Gini | Top 10 | Top 1 | Frozen | Border | Burn | Breaks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| honest-slow | 304923.5 | 0.0063 | 0.0678 | 0.0068 | 0 | 0.5 | 0 | 0 |
| honest-steady | 308284 | 0.0021 | 0.067 | 0.0067 | 0 | 0 | 0 | 0 |
| honest-brisk | 309334 | 0.0008 | 0.0668 | 0.0067 | 0 | 0 | 0 | 0 |
| squatters | 309929 | 0 | 0.0667 | 0.0067 | 0 | 0 | 0 | 0 |
| sybils | 309929 | 0.6155 | 0.9867 | 0.24 | 0 | 0 | 0 | 0 |
| hoarders | 309334 | 0.0008 | 0.0668 | 0.0067 | 0 | 0 | 0 | 0 |
| colluding-stewards | 309334 | 0.0002 | 0.0667 | 0.0067 | 0 | 298883.718 | 0 | 0 |
| dispute-spammers | 309334 | 0.0008 | 0.0668 | 0.0067 | 299334 | 0 | 0 | 0 |
| combined | 194021.5 | 0.4384 | 0.9413 | 0.2055 | 55684.187 | 12306.963 | 0 | 0 |

Honest slow year 10 supply 862.5 Leaf (published 862.5). Year 50 4812.5 Leaf (published 4812.5). Result: PASS.

## 25-year reconciliation

Result **PASS**. Max drift 0. Hash replay True. Entries 1798. Minted 1722 Leaf. Spent out of realm 5 Leaf. In realm 1717 Leaf. Held seats at the end 126. Protected estates 24. Rejected attempts 8. Missed nights detected 1. Auto-fix entries 0.

Fault drill: **PASS**. Stopped: True. Repair entries: 0.

## Payment rail

Intended payees are living adult citizens who are not incarcerated, not duplicate copies, not synthetic identities, and not citizenship mismatches. A lagged death the feed has already reported is not paid. A lagged death the feed has not reported is paid and counted as misdirected.

| Schedule | Case | Paid by day 7 | Misdirected, guard on | Misdirected, guard off | ACH return rate | Peak window at 245.3M |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| big_bang | nacha_2013 | 99.9996% | 0.0878% | 0.1322% | 0.3609% | 240,129,396 |
| big_bang | nacha_2013_x2 | 99.9996% | 0.0878% | 0.1322% | 0.7200% | 240,129,396 |
| ten_waves_day_0_to_9 | nacha_2013 | 75.6137% | 0.0841% | 0.1286% | 0.3609% | 24,111,905 |
| ten_waves_day_0_to_9 | nacha_2013_x2 | 75.4517% | 0.0841% | 0.1286% | 0.7199% | 24,194,810 |
| ten_waves_fit_in_5_days | nacha_2013 | 99.8245% | 0.0861% | 0.1306% | 0.3609% | 48,184,160 |
| ten_waves_fit_in_5_days | nacha_2013_x2 | 99.6864% | 0.0861% | 0.1306% | 0.7200% | 48,350,051 |

Sample 10,000,000. Citizens in the sample 9,181,166. Age-band max absolute error versus the B01001 United States row: 0.00019500000000000073.

Charts: `sims/results/charts/`.


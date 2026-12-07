# post() on main and on PR 3

## Plain line

On main, 375,000 of the 625,000 shapes still post. On PR 3, 250,000 still post. Retirement is the one shape PR 3 stops inside post(). An off-schedule mint and an extra balanced mint still post on both.

## Fuller reading

Read-only. Main is `6eb1b03`. PR 3, branch `cursor/engine-guards-a038`, is `fdaac16`. Neither tree was edited. Each shape called `post()` itself, 125,000 times, on a throwaway ledger. `stewardSpend` and `mint` were not the gate.

| Shape | main | PR 3 |
| --- | --- | --- |
| Negative spend | rejected 125,000 | rejected 125,000 |
| Overdraft | rejected 125,000 | rejected 125,000 |
| Off-schedule mint | posted 125,000 | posted 125,000 |
| Retirement burn | posted 125,000 | rejected 125,000 |
| Extra balanced mint | posted 125,000 | posted 125,000 |

Negative spend and overdraft die in `applyLines`, which refuses a negative balance, on both trees. PR 3 refuses a retirement line inside `post()` unless the memo is a named retirement or a counter-entry. The interest ban and the schedule cap sit on `mint()`, so a direct posting that credits a seat and debits ISSUANCE still lands, including one labeled `fuzz interest` for about a million Leaf, and including a balanced extra Leaf. Result on both trees: FAIL. The ledgers were discarded. Leaf stays 0.

## Warm note

PR 3 closed the burn at the door `post()` actually watches. The mint still walks in if you write the lines yourself.

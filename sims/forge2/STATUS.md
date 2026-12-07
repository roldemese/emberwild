# Forge II status

Paper only. Leaf stays at 0. This branch did not edit the engine. Main is `6eb1b03`. PR 3 (`cursor/engine-guards-a038`) was read through `5cf1a5b` and not changed. PASS means a later run closed it. MEASURED means the number stands and the bar is not closed. OPEN means it still posts or still misses.

## Engine

| Failure | Status |
| --- | --- |
| Steward overdraft | PASS. Main and PR 3 reject it. |
| Negative steward units | PASS. Main and PR 3 reject it. |
| Open-seat drain | PASS on PR 3. OPEN on main: an open seat still moved 500 thousandths. |
| Exact duplicate request id | PASS on PR 3. OPEN on main: `req-dup` posted twice. |
| Frozen leaf thawed by transfer | PASS on PR 3. OPEN on main. |
| Dispute burn through post() | PASS on PR 3: 125,000 retirement shapes rejected. OPEN on main: 125,000 posted. |
| Upkeep moved | PASS at `0f17d53` for `loot upkeep`, `LOOT`, ` loot`, a zero-width loot, and a Cyrillic o. A real memo, `upkeep for Renée`, still posts. |
| Off-schedule mint() | PASS at `b667ba7` for a direct post(), including 125,000 off-schedule lines. OPEN on main. |
| Extra balanced mint through post() | PASS at `b667ba7`: 125,000 rejected. A mint split across two postings is also rejected. OPEN on main. |
| Reserve lent with no cover | PASS on PR 3. OPEN on main. |
| One being, one seat | PASS at `5cf1a5b`. Kanji with kana, Han with Bopomofo, and hanja with hangul post. Cherokee, Armenian, Coptic, Georgian, and Cyrillic lookalikes of a Latin name are refused. |
| Escrow follows the leaving town name | MEASURED in round 3. Not re-run on these two trees. |
| post() bypasses a paper door | PASS at `62f6cb9` for a direct mint, a direct burn, a zero line, an empty request id, and the 128-character cap on beings, towns, grant names, and request ids. |

Of the 625,000 shapes, main posts 375,000 and `fdaac16` posts 250,000. At `5cf1a5b`, all eight runners PASS, and so does the merge-gate pass. The suite is 108 tests. The six kanji-and-kana names are now a test of their own. No false rejects.

## Identity

| Failure | Status |
| --- | --- |
| Stacked duplicates, recall 50% | PASS. A later matcher catches them. |
| 10 million rows, 2,010 false merges | PASS. Phone corroboration: 0 false merges, twins 100%. |
| Name-and-birthday rule, recall 50% | MEASURED. That rule keeps twins apart and loses the transposed copies. It is not the rule we kept. |
| Near-SSN without a carry, recall 97.539% | PASS. A serial step of 1, including 19 to 20: recall 99.997%, false merges 0, twins 100%. |

## Payments

| Failure | Status |
| --- | --- |
| One hold both catches 99.5% and pays inside a week | OPEN. Day 7 catches about 73%. The 99.5% hold is day 158, and it pays nobody by day 7. |
| About 10,953 unbanked people left after a day-6 ACH clawback | MEASURED. A card on day 7 still misdirects about 8,257. A day-7 ID pickup misdirects 0 if the person there is the person. Median wait is 7 days. No published window-impersonation rate was found (UNVERIFIED). On paper, 2 phone claims in more than 110,000 is about 0.15 people here, and identified payee misuse at 0.01 percent is about 0.83. Those rates are not a window. |
| A day-180 void once the feed can take a year | OPEN. About 5,478 people remain. A void on day 365 clears that draw, and the living unbanked wait a year. |

## Request ids

| Failure | Status |
| --- | --- |
| `req-same-2` and `Req-same` pay extra Leaf | PASS at `3dd89d1`. `l`, `1`, and `I` now share a skeleton, an empty request id is rejected, and a request id longer than 128 characters is rejected. |
| `grant-1` and `grant-2` become one grant under that key | PASS. An issuer-assigned series keeps the number. Both grants post. The extra Leaf on the near ids stays 0. |

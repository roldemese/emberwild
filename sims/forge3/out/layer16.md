# Layer 16 — 2008 and 2020

SIMULATION. Paper only. Leaf issued in the world: 0. The jar was not filled.

The account on these dates is Federal Reserve Account. close_today_bal is the close. The later TGA closing row is a different label, and a filter for that label is empty here.

Write the one-page gap note: what the floor is and is not, the $6,000 correction, and what of the $17,310 existing programs already cover.

## Checks

| Check | Measured | Result |
| --- | --- | --- |
| the old rows exist, under the old name | 2008 Federal Reserve Account days 83; 2020 days 64; open-to-prior-close breaks 0 | PASS |
| autumn 2008 can fill the jar | 2008-09-05 operating 5,611 million against a jar of 122,651 million; short 117,040 million | FAIL |
| spring 2020 can fill the jar | 2020-03-12 Federal Reserve Account 318,828 million; spare 196,177 million | PASS |

### the old rows exist, under the old name — PASS

Plain. The dates are in the endpoint. The account is called Federal Reserve Account, and the close is in close_today_bal.

Reading. The later tape, from 18 April 2022, labels the same idea Treasury General Account (TGA) Closing Balance, and on that row the close sits in open_today_bal while close_today_bal is null. A filter for that later name returned nothing for 2008 and 2020. A date-range filter with no account name returns the earlier rows. September–December 2008: 83 Federal Reserve Account days. March–May 2020: 64 days. On both spans, today's opening balance equals the prior close. Tax and Loan Note Accounts are added to the 2008 operating sum because that era kept part of the operating balance there. The Supplementary Financing Program account is not added. It is a financing balance, and it is large enough on the thin 2008 day to confuse the story if it is treated as money that pays the credit.

Warm. The paths were missing only because the label changed. They are here now, under the name the table used then.

### autumn 2008 can fill the jar — FAIL

Plain. On 2008-09-05 the Federal Reserve Account closed at 4,434 million and Tax and Loan at 1,177 million. Together 5,611 million. The jar does not fit.

Reading. Operating balance here means Federal Reserve Account plus Tax and Loan Note Accounts, in millions of dollars, from the date-range pull. The thinnest such day is 2008-09-05. The Federal Reserve Account alone bottomed at 3,899 million on 2008-09-26. Shortfall against the jar: 117,040 million, $117.040 billion. The deepest operating day in the span was 2008-10-23 at 156,627 million, which is above the jar. A segregated jar that was already full would still pay. This test is whether these days could have filled it. The thin one could not.

Warm. Autumn 2008 could not have been the week the jar was filled. The deep days in that same autumn could. The thin day is the one that matters for the claim.

### spring 2020 can fill the jar — PASS

Plain. The thinnest day in that spring, 2020-03-12, closed at 318,828 million. The jar fits, with 196,177 million left.

Reading. There is no Tax and Loan balance in this span. The operating figure is the Federal Reserve Account close. Thinnest day 2020-03-12: 318,828 million, $318.828 billion. Deepest day 2020-05-29: 1,449,129 million. Spare on the thin day after a one-day fill: 196,177 million. This does not say the jar should have been filled in a crisis. It says the balance was deep enough that the jar would have fit.

Warm. Spring 2020 was not a thin jar. The thin day of that spring was still deeper than the whole ceiling.


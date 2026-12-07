# Round 5

SIMULATION. Paper only. Seed 20261109. The Leaf engine is not edited. Nothing is minted. The Leaf stays at 0.

The ten yes-or-no questions from round 4 are held for the Keeper. This round does not act on them.

## (a3) Serial carry

A step of 1 on the last four digits, so 19 and 20 can match. At 10 million: recall 99.997%, false merges 0, twins 100%, including 10 twin pairs whose serials are within 3. Three copies remain, all a collision step of 3 that also carries. Adding that step makes recall 100% and still merges no twin. Result: PASS. Idea: the phone is what keeps the close twins apart.

## (a2) Near-SSN rule, DOB plus phone

Independent of any other matcher. Exact SSN, adjacent transposition, or one-digit edit, and only when the birthday agrees and the synthetic phone agrees. At 10 million: recall 97.539%, false merges 0, twins 100%, households 100%, phonetics 100%. Every planted change that really is a transposition or a one-digit edit was caught (97,539 of 100,000). The miss is 2,461 serial carries. Result: FAIL against a 99.9% overall recall bar. The twin and false-merge bars hold. Idea: a one-digit rule is safe on twins. It is not a complete net for a serial that carries.

## (a) Twins versus transposed copies

Phone, bank, and current address are synthetic. Copies share them. Twins do not. A shared bank alone does not merge. At 10 million rows, recall is 99.988%, false merges are 0, and twin survival is 100%. Result: PASS. Idea: the name and the birthday cannot tell a twin from a typo. The phone and the bank can.

## (c) Hold plus clawback

Hold 6 days and pay that day. Everyone is inside the week. Reclaiming ACH that is still on deposit leaves about 10,953 people misdirected at 245.3 million, net 0.0045% of payments. Gross, before clawback, is 0.084%. A card half-recovery is UNVERIFIED and is not the mix. Result: PASS. Idea: the week and a low net can share a room if clawback is allowed to finish the death-feed's work.

## (d) Unbanked reach

ACH covers none of them. A card covers about 10.29 million. A check covers 99.13%. Card first, check if the card fails, covers 99.97%. Result: PASS. Idea: the 10.1 million are a card problem, not an ACH problem.

## (fuzz) The 625,000 shapes

Auto's engine-guards pull request is not on this remote. The paper door rejected all 625,000 and posted 0. One sample of each shape still posts when the call skips the door. Result: PASS for the door, and the engine is unchanged. Idea: a coat over `post()` is not a change to `post()`.

## (e2) Canonical key for a near request id

Casefold plus one trailing hyphen and digits. Extra Leaf on `req-same-2` and `Req-same` is 0, in either order. `grant-1` and `grant-2` share the key. `req-same-b` still pays 1 Leaf. A single-letter suffix on that key brings the letter case to 0 and keeps `req-east` apart from `req-west`. Result: PASS for the named pair. Idea: do not strip a whole trailing token. It misses `req-same-2` and glues two towns together.

## (c3) The zero was the cap

A feed drawn out to 365 days leaves about 5,478 people past a day-180 void. A void on day 365 returns that draw to 0, and the living unbanked wait a year. Paid by day 7 stays 95.8%. Result: FAIL for a day-180 void once the cap moves. Idea: the zero sits on the last day you allow the feed to take.

## (c2) The 10,953

They are the unbanked leftover after full ACH clawback. Day 180, the last day of the feed draw, voids every uncashed check and the leftover is 0. Paid-in-hand by day 7 stays 95.8%. Day 30 only gets the table down to about 8,298. The zero is only as long as the lag cap. Result: PASS. Idea: a longer real feed puts the leftover back.

## (e) A request id, one character off

The id set stops `req-same` and still pays `req-same-2` and `Req-same`. Two extra Leaf move. Result: PASS as a measurement of the hole. Idea: the smallest guard is exact. A near id is a second hole.

## (b) Duplicate request id

One id posted three times and moved 3 Leaf, including a second seat. A paper set of seen ids stops the second and third posts. The border stays at 1 Leaf. Result: PASS. Idea: the guard is one memory, not a new mint rule.

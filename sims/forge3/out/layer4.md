# Layer 4 — The bell

SIMULATION. Paper only. Leaf issued in the world: 0. No sitting was held.

The Keep is the room those sittings are for. The next layer is whether a narrow phone can reach the bell, the map, and the plain path inside a frame budget.

## Checks

| Check | Measured | Result |
| --- | --- | --- |
| quorum needs the President and four others | president+4 yes; president+3 no; six without the President no | PASS |
| thirty minutes of grace | 30 counts; 31 does not; an absence does not | PASS |
| the veto's fourth sitting | counts 1, 2, 3, then the fourth adopts with the veto disarmed | PASS |
| a missed month in the middle of a veto count | a dark month leaves the count where it is and does not count as a sitting | PASS |
| two clocks for a home-or-belonging custom | of 12 bells on the 5th in 2027, plus-30 lands before the next bell in 7, on it in 4, and after it in 1 | FAIL |
| civic months that actually sit | simulated 0.9362; exact 0.9349 | PASS |
| a majority is not the custom | with one seat vetoing a quarter of the time, signature and a majority of 7 disagree in 60.1% of months | FAIL |
| the President past grace blocks a full room | harsh months where all six others attended and the President was past grace: 281 | PASS |

## 2027, bell on the 5th

| Read | Plus 30 days | Next bell | Where plus-30 lands |
| --- | --- | --- | --- |
| 2027-01-05 | 2027-02-04 | 2027-02-05 | before the next bell |
| 2027-02-05 | 2027-03-07 | 2027-03-05 | after the next bell |
| 2027-03-05 | 2027-04-04 | 2027-04-05 | before the next bell |
| 2027-04-05 | 2027-05-05 | 2027-05-05 | on the next bell |
| 2027-05-05 | 2027-06-04 | 2027-06-05 | before the next bell |
| 2027-06-05 | 2027-07-05 | 2027-07-05 | on the next bell |
| 2027-07-05 | 2027-08-04 | 2027-08-05 | before the next bell |
| 2027-08-05 | 2027-09-04 | 2027-09-05 | before the next bell |
| 2027-09-05 | 2027-10-05 | 2027-10-05 | on the next bell |
| 2027-10-05 | 2027-11-04 | 2027-11-05 | before the next bell |
| 2027-11-05 | 2027-12-05 | 2027-12-05 | on the next bell |
| 2027-12-05 | 2028-01-04 | 2028-01-05 | before the next bell |

### quorum needs the President and four others — PASS

Plain. A sitting happens only when the President is there and at least four of the other six are there.

Reading. Custom 7. The President and four others passes. The President and three fails. All six others, with the President absent, fails. The code under test is that sentence and nothing kinder.

Warm. The room can be full of the others and still not be a sitting. That is the rule as it was sealed, and I would not soften it in a footnote.

### thirty minutes of grace — PASS

Plain. A President thirty minutes late still counts. Thirty-one minutes late does not, even if the other six are in the room.

Reading. Manner 3 gives thirty minutes before the President is officially late. The test is the boundary: 30 passes, 31 fails, and not arriving at all fails. In the harsh draw the President who does come is late by a whole number of minutes from 0 through 45, so the grace saves the ones at 30 and under.

Warm. The grace is a door, not a mood. Thirty is in. Thirty-one is a missed sitting.

### the veto's fourth sitting — PASS

Plain. The same wording, vetoed three times, can be raised a fourth time and the veto does not stop it.

Reading. Custom 8. The count is consecutive sittings actually held, not by how many seats disliked it and not by the months between them. One veto marks the sitting. After three, the next sitting that is actually held adopts, and the veto does not stop it, however many dark months came between. A changed wording that is vetoed starts the count over at one, and that sitting adopted nothing. A dark month adopts nothing and leaves the count where it is. The machine matched that script.

Warm. The fourth sitting is the way out of a stuck veto. It is not a trick if the wording stayed still and the room still made quorum.

### a missed month in the middle of a veto count — PASS

Plain. A dark month does not reset a veto count and does not count as a sitting. After three vetoes, the next real sitting adopts, however many dark months came between.

Reading. The count runs over sittings that were actually held. advance_veto carries the count when there is no sitting. A dark month after one veto leaves the count at one. Five dark months after three vetoes leave the count at three, and the next sitting that is held adopts. A skipped month is not a reset and it is not a fourth sitting.

Warm. The bell can miss a month. The vetoes already marked still stand until a real sitting takes them up.

### two clocks for a home-or-belonging custom — FAIL

Plain. Read-and-signed is one morning. Plus thirty days is another morning, thirty days later. In February that later morning falls after the next bell.

Reading. Proclaimed custom 11 puts a new custom in force when it is read and the signature verifies. The lessons layer, which is proposed and not a custom, makes a home-or-belonging change wait 30 days and wants a sitting id. A Leaf rule or a seat rule would be both. On the standing 5th, plus 30 days lands on the next bell in the shorter gaps and the day before it after a 31-day month. In 2027 that split is 7 before the next bell, 4 on it, and 1 after it. February 5 plus 30 days is March 7, and the March bell is March 5, so the March sitting happens while the February change is not yet in force under the delay. A bell that slips to the last day of the month is in force before the following 5th in 0 of 12 months, and not in the others. Lunch scroll E is still a draft and agrees with 'when read.' It does not close the lessons delay.

Warm. Pick the morning. A rule that is alive for the signature and not yet alive for the lessons delay will be argued about in the gap, and the gap is real.

### civic months that actually sit — PASS

Plain. With the others at nine in ten and the President showing ninety-five times in a hundred, inside the grace, a sitting happens about 93.5% of months.

Reading. Each of the six attends independently at 0.9. The chance at least four attend is 0.9841. Times 0.95 for the President, the exact rate is 0.9349. The draw of 120,000 months came out 0.9362. No veto in this draw, so adoptions match sittings: 0.9362. This attendance is a paper model, not a record of anyone's habits. Months with no sitting do not put a custom in force.

Warm. Most civic months do sit. The ones that do not are not a crisis. They are the months the rule already named.

### a majority is not the custom — FAIL

Plain. The sealed path is a signature after quorum, not a count of hands. A majority of the seven would adopt months the signature path does not.

Reading. In 60,000 civic months, one present seat vetoes with probability 0.25. The signature path adopts in 32.3% of months. A counterfactual majority of all seven, counting a veto as a no and everyone else present as a yes, would pass in 89.7%. They disagree in 60.1%. Six others and no President is the clean case: a majority can be in the room while the custom says there is no sitting. The harsh draw, others at one in two and the President sometimes past grace, sits less often. Its disagree rate is 28.9%. None of the counterfactual counts are a custom.

Warm. Do not let a tally sneak in beside the signature and pretend it was always the way. If the room wants a vote, that is a new custom, and it has to be read.

### the President past grace blocks a full room — PASS

Plain. All six others can be in the chairs, and a President thirty-one minutes late still means there is no sitting.

Reading. The civic draw keeps the President inside twenty minutes, so this collision is rare there: 0 months. The harsh draw lets the President be up to forty-five minutes late. In that draw, all six others were present and the President was past grace 281 times. Each of those months is not a bell. The custom does not offer a substitute chair.

Warm. The grace is the only softness. After it, the bell waits. I would rather the room know that than discover it on a night everyone else came.


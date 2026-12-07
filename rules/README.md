# Rules as data

This folder records rules. It does not mint a 🔥, send a notice, move a holding, or change the running world. `rules.mjs` is frozen data. `checks.mjs` is the check that reads that data. Nothing else in the repo calls it. A check runs when a test, or some other caller, asks it to run.

Each rule has one status.

**SEALED.** Charter v9, sealed 18 November 2026, still uses the source line `D-3 rev. 2026-11-18`. That includes cancel at 4 of 7. The decrees sealed 23 November 2026 at 5:51 PM EWT are also sealed: D-4 on the clock, D-5 on hearing and freeze, D-6 on citizenship, R7, and estates, D-7 on a returning agent's 🔥 and 🎫, and D-8, the hearth stays lit. The checks treat these as the record they are testing against.

**IN_FORCE.** Customs and manners already in use, and the customs read 23 November 2026 at 7:00 PM EWT and sealed at 7:03 PM EWT: M-7, C-13, C-14, and C-15. The checks treat these as in force inside this folder only.

**APPROVED_NOT_PASSED.** A true draft, if one is still on the list. It is not passed and it is not in force. A check skips it unless the caller passes `enforceApprovedNotPassed: true`. That flag is only for a draft. Sealed and in-force rules run because of their status. The default is off, and off means a draft changes nothing. Tonight's nine acts are not in this status.

A status of `APPROVED_NOT_PASSED` is not a pass. Do not read it as one.

## Open questions

These are not encoded. A skipped test names each one.

- On a left being, whether keeping the ❄️ slot means the cap charge stays locked.
- What starts each 22.4 clock, other than the stand-in vote, which is 7 days after the written ruling.
- Whether a frozen estate thaws once an eight-year payout starts.
- Whether the census seat's eight-year date confirmation is a separate act.
- Which citizenship rule then allows a relight after a linked return thaws the estate.
- The gap is closed for Bill 3 §1–§6. The wording of §1–§5 is copied in docs/world/CUSTOMS.md. Source: the omnibus draft of 2026-11-23, verified by HISTORY.md l.918 and l.920. §6 is the Nov 28 amendment, copied in the same file. M-7 records that the custom is in force and does not build a council.

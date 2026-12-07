# Agency orders of succession and delegations of authority (DRAFT)

Checked 2026-12-03 (America/Los_Angeles). Draft. On main since 2026-12-04.
Public sources only:
- **U.S. Code:** OLRC release point 119-149, in `evidence/usc/`.
- **Federal Register executive orders:** federalregister.gov API full text, in `evidence/fr/`. Each row below links its FR document.
- **FEMA Federal Continuity Directives:** read in full, in `evidence/fema/`.

Status tags: **VERIFIED** means the official text was read. **UNVERIFIED** means an open question or a source that was not found.

## 1. Who acts when an agency head is gone: three layers

1. **Department statute, if there is one.** It names who acts first:
   - **Justice:** 28 U.S.C. 508. The Deputy AG acts and is the "first assistant" for Vacancies Act purposes. If neither the AG nor the Deputy is available, the Associate AG acts. The AG may designate the Solicitor General and the Assistant AGs further down. VERIFIED.
   - **Homeland Security:** 6 U.S.C. 113(g). If neither the Secretary nor the Deputy Secretary is available, the Under Secretary for Management serves as Acting Secretary "notwithstanding chapter 33 of title 5". The Secretary may designate further officers. VERIFIED.
   - **Defense:** 10 U.S.C. 132(b)(2). The Deputy Secretary acts for the Secretary when the Secretary dies, resigns or is otherwise unable to serve. VERIFIED.
2. **The Federal Vacancies Reform Act (5 U.S.C. 3345-3349d).** VERIFIED.
   - Who acts (s.3345): by default, the first assistant. Instead, the President may pick either:
     - a Senate-confirmed (PAS) officer, or
     - a senior agency employee who served at least 90 days in the prior year at GS-15 pay or higher.
   - Time limit (s.3346): 210 days, extended while a nomination is pending.
   - Exclusivity (s.3347): these are the only ways to fill a PAS office temporarily unless another statute expressly provides one.
3. **The President's executive order of succession for each department.** These orders fill in the list after the statute's own successors. They are issued under the Vacancies Act, so they mostly bind the President's choice under s.3345(a)(2)–(3).
   - EO 13472 (Sep 11, 2008; 73 FR 53353) tells every agency to keep a written order of succession, listed **by position, not by name**, and to send proposed presidential orders to the Counsel to the President. VERIFIED.

## 2. Latest executive order of succession found, by department

The search covered the Federal Register API for executive orders titled "order of succession", with each document's full text read for its revocation clause. The search reached back to 2001; no order newer than January 2025 was found. VERIFIED unless noted.

| Department / agency | Latest EO in force (as found) | What it replaced | Notes |
|---|---|---|---|
| State | EO 13251, Dec 28, 2001 ([67 FR 1599](https://www.federalregister.gov/documents/2002/01/11/02-918/providing-an-order-of-succession-within-the-department-of-state)) | an earlier order (revocation clause present) | oldest order still in use among those found |
| Treasury | EO 13735, Aug 12, 2016 (81 FR 54709) | earlier Treasury order | **see §3: 2025 revocation chain** |
| Defense | EO 13963, Dec 10, 2020 ([85 FR 81331](https://www.federalregister.gov/documents/2020/12/15/2020-27739/providing-an-order-of-succession-within-the-department-of-defense)) | earlier DoD order | EO 14347 (2025) adds "War" only as a secondary, non-statutory title |
| Justice | EO 13787, Mar 31, 2017 (82 FR 16723); also EO 13557 (2010) | EO 13775 (Feb 9, 2017) | **see §3** |
| Interior | EO 13915, Apr 14, 2020 (85 FR 21733) | earlier Interior order | |
| Agriculture | EO 13612, May 21, 2012 (77 FR 31153) | earlier USDA order | **see §3** |
| Commerce | EO 13613, May 21, 2012 (77 FR 31155) | earlier Commerce orders | |
| Labor | EO 13755, Dec 23, 2016 (81 FR 96329) | earlier Labor order | |
| HHS | EO 13461, Feb 15, 2008 (73 FR 9437) | earlier HHS orders | |
| HUD | EO 13243, Dec 18, 2001 (66 FR 66262) | earlier HUD order | |
| Transportation | EO 13485, Jan 9, 2009 (74 FR 2287) | supersedes earlier DOT order | |
| Energy | **none found in the Federal Register** | n/a | UNVERIFIED: may rely on the statute, the Vacancies Act, or an unpublished internal order |
| Education | **none found in the Federal Register** | n/a | UNVERIFIED (same) |
| Veterans Affairs | EO 13736, Aug 12, 2016 (81 FR 54711) | several earlier VA orders | |
| Homeland Security | EO 13753, Dec 9, 2016 (81 FR 90667) | earlier DHS order | **see §3**. The statute (6 U.S.C. 113(g)) controls first |
| EPA | EO 13973, Jan 8, 2021 (86 FR 3733) | earlier EPA order | |
| OMB | EO 13615, May 21, 2012 (77 FR 31159) | earlier OMB order | **see §3** |

The full text of every order listed above is saved in `evidence/fr/`, and `evidence/fr/meta.json` holds each order's citation and URLs.

## 3. Notable finding: the January 2025 orders were made and then cancelled

1. **Jan 3, 2025.** The outgoing President signed five new orders of succession:
   - EO 14134 (USDA), revoking EO 13612.
   - EO 14135 (DHS), revoking EO 13753.
   - EO 14136 (DOJ), revoking EO 13787.
   - EO 14137 (Treasury), revoking EO 13735.
   - EO 14138 (OMB), revoking EO 13615.

   Source: each order's Sec. 3 "Revocation" in `evidence/fr/2025-005**.txt` and `2025-006**.txt`. VERIFIED.
2. **Jan 20, 2025.** EO 14148, "Initial Rescissions of Harmful Executive Orders and Actions" (90 FR 8237), revoked EOs 14134 through 14139 (items jjj–ooo). VERIFIED.
3. **What that leaves is unclear.** EO 14148 does not say whether the older orders (13612, 13753, 13787, 13735, 13615) come back into force. **No newer published order for these five agencies was found.**
   - Practical reading: the statutes still work on their own (28 U.S.C. 508 for DOJ, 6 U.S.C. 113(g) for DHS), and so does the Vacancies Act's first-assistant rule.
   - The deeper order lists for USDA, DHS, DOJ, Treasury and OMB are **UNVERIFIED as of 2026-12-03**. Whether an unpublished order or an agency designation fills the gap was not checked; agency counsel or an OLC opinion would be needed.

## 4. What the FEMA continuity directives require (read in full)

Source: FCD "Federal Executive Branch Continuity Program Management Requirements" (Aug 2024), Annex A.2–A.3, and its June 2026 checklist. VERIFIED.

- **Orders of succession must:**
  - list at least **three positions** (positions, not names);
  - set out when and how a successor takes over;
  - say how people are told;
  - be kept in essential records that every alternate site can reach;
  - be reviewed and updated periodically;
  - follow the Vacancies Act for Senate-confirmed offices.
- **Geographic spread.**
  - When possible, every order should include someone **geographically dispersed** (an "Out of Area Successor").
  - Category I and II headquarters agencies (the categories set under PPD-40) must include at least one such person when possible.
- **Review.** Agencies are encouraged to have the General Counsel review the orders. Orders must be revised and redistributed promptly.
- **Delegations of authority must be written and kept as essential records.** They state:
  - the exact authority delegated and any exceptions;
  - whether it can be re-delegated;
  - when it starts and stops;
  - how notice is given and how long it lasts;
  - its limits.

## 5. Agency-level documents (not presidential)

Agencies also issue their own internal delegations and orders, such as DHS delegations and DOJ orders. Only some are published.

- **Not gathered this round:** agency-site downloads were partly blocked (403s from several .gov sites), and the brief limited this layer to public sources.
- **28 CFR (DOJ):** the right section was not found on the first try (28 CFR 0.132 is an ATF claims rule and is not relevant). UNVERIFIED.

## Counts for this layer

- VERIFIED: 3 department statutes, 4 Vacancies Act sections, EO 13472, 15 agency order rows backed by Federal Register text, the 5+1 revocations in 2025, and the FCD requirements. That is **30 items**.
- UNVERIFIED: no published order for Energy or Education (2); the status of the USDA, DHS, DOJ, Treasury and OMB deeper lists after EO 14148 (5); unpublished agency-level delegations (1); 28 CFR (1). That is **9 items**.

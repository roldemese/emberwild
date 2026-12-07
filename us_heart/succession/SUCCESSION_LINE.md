# Presidential succession line — confirmation and eligibility check (DRAFT)

Status: draft. On main since 2026-12-04. Checked 2026-12-03 (America/Los_Angeles).
Rule: names come only from official pages; confirmations come only from Congress.gov records. Anything not shown by an official source is tagged UNVERIFIED.

## 1. The statute is unchanged

- Text: 3 U.S.C. 19, read from the Office of the Law Revision Counsel (OLRC) XML at release point **119-149** (current through Pub. L. 119-149). Saved at `evidence/usc/3usc19_119-149.txt`.
- The text matches the copy pulled earlier at release point 119-73 word for word.
- The OLRC amendment notes end with **Pub. L. 109-177 (Mar. 9, 2006)**, which added the Secretary of Homeland Security. **No later amendment is listed.** Status: VERIFIED (checked 2026-12-03).
- What §19(e) requires before a Cabinet officer can act as President:
  1. The officer must be eligible to be President under the Constitution: natural-born citizen, at least 35, and 14 years a U.S. resident (Art. II, s.1, cl.5).
  2. Cabinet officers must have been Senate-confirmed before the vacancy happens. An **acting** Secretary is skipped.
  3. The officer must not be under impeachment by the House.

## 2. The line, checked

"Confirmation" comes from the Congress.gov nomination record (PN number, date, roll-call vote).
"Eligibility" is shown only where an official page states birthplace or age. Most official bios do not, so most rows stay UNVERIFIED. That does not mean anyone is ineligible.

| # | Office (3 U.S.C. 19 order) | Holder | Senate confirmation | Constitutional eligibility |
|---|---|---|---|---|
| 1 | Vice President | JD Vance | elected (12th Amendment / Art. II); no Senate confirmation | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 2 | Speaker of the House | Mike Johnson | elected by the House; no Senate confirmation | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 3 | President pro tempore of the Senate | Chuck Grassley | elected by the Senate; no confirmation | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 4 | Secretary of State | Marco Rubio | VERIFIED: confirmed 2025-01-20, vote 99-0, [PN11-13](https://www.congress.gov/nomination/119th-congress/11/13) | PARTIAL: state.gov bio (checked 2026-12-03): "born in Miami, Florida in 1971" -> U.S.-born and over 35. 14-year residency not stated (UNVERIFIED part). |
| 5 | Secretary of the Treasury | Scott Bessent | VERIFIED: confirmed 2025-01-27, vote 68-29, [PN11-1](https://www.congress.gov/nomination/119th-congress/11/1) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 6 | Secretary of Defense (secondary title: Secretary of War, EO 14347) | Peter Hegseth | VERIFIED: confirmed 2025-01-24, vote 51-50, [PN11-7](https://www.congress.gov/nomination/119th-congress/11/7) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 7 | Attorney General | Todd Blanche | VERIFIED: confirmed 2026-08-08, vote 50-49, [PN1078](https://www.congress.gov/nomination/119th-congress/1078) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 8 | Secretary of the Interior | Douglas Burgum | VERIFIED: confirmed 2025-01-30, vote 80-17, [PN11-3](https://www.congress.gov/nomination/119th-congress/11/3) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 9 | Secretary of Agriculture | Brooke Rollins | VERIFIED: confirmed 2025-02-13, vote 72-28, [PN11-12](https://www.congress.gov/nomination/119th-congress/11/12) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 10 | Secretary of Commerce | Howard Lutnick | VERIFIED: confirmed 2025-02-18, vote 51-45, [PN11-9](https://www.congress.gov/nomination/119th-congress/11/9) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 11 | Secretary of Labor | Keith Sonderling | VERIFIED: confirmed 2026-09-30, vote 47-41, [PN1129](https://www.congress.gov/nomination/119th-congress/1129) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 12 | Secretary of Health and Human Services | Robert F. Kennedy Jr. | VERIFIED: confirmed 2025-02-13, vote 52-48, [PN11-8](https://www.congress.gov/nomination/119th-congress/11/8) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 13 | Secretary of Housing and Urban Development | Eric Turner | VERIFIED: confirmed 2025-02-05, vote 55-44, [PN11-14](https://www.congress.gov/nomination/119th-congress/11/14) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 14 | Secretary of Transportation | Sean Duffy | VERIFIED: confirmed 2025-01-28, vote 77-22, [PN11-6](https://www.congress.gov/nomination/119th-congress/11/6) | PARTIAL: whitehouse.gov cabinet page: "born and raised in Hayward, Wisconsin" (U.S. birth). Age not stated. |
| 15 | Secretary of Energy | Christopher Wright | VERIFIED: confirmed 2025-02-03, vote 59-38, [PN11-15](https://www.congress.gov/nomination/119th-congress/11/15) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 16 | Secretary of Education | Linda McMahon | VERIFIED: confirmed 2025-03-03, vote 51-45, [PN11-10](https://www.congress.gov/nomination/119th-congress/11/10) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 17 | Secretary of Veterans Affairs | Douglas Collins | VERIFIED: confirmed 2025-02-04, vote 77-23, [PN11-5](https://www.congress.gov/nomination/119th-congress/11/5) | UNVERIFIED: No official page read states birthplace, age, and residency. |
| 18 | Secretary of Homeland Security | Markwayne Mullin | VERIFIED: confirmed 2026-03-23, vote 54-45, [PN858](https://www.congress.gov/nomination/119th-congress/858) | UNVERIFIED: No official page read states birthplace, age, and residency. |

Holders for rows 1–3 come from `federal_tree/` (whitehouse.gov, house.gov, senate.gov; checked 2026-12-02). Their offices are filled by election, not by Senate confirmation.

**Counts in this table**
- Confirmations VERIFIED: 15 of 15 Cabinet rows. The remaining 3 rows are elected offices, so confirmation does not apply.
- Eligibility: 2 PARTIAL (Rubio: U.S.-born in 1971 per state.gov; Duffy: U.S.-born per whitehouse.gov, age not stated) and 16 UNVERIFIED.

## 3. Points worth knowing (plain words)

1. **All 15 Cabinet officers in the line are Senate-confirmed and none is acting**, so no seat is skipped under §19(e) today. Source: Congress.gov records listed above.
2. **Three of the 15 were confirmed in 2026 after a predecessor left:**
   - Mullin at DHS, vice Kristi Noem (PN858, 2026-03-23).
   - Blanche as Attorney General, vice Pamela Bondi (PN1078, 2026-08-08).
   - Sonderling at Labor, vice Lori Chavez-DeRemer, resigned (PN1129, 2026-09-30).
3. **"Secretary of War" is a secondary title only.** EO 14347 (Sep 5, 2025; 90 FR 43893) Sec. 2(e) says: "Statutory references to the Department of Defense, Secretary of Defense ... shall remain controlling until changed subsequently by the law." 3 U.S.C. 19 still says "Secretary of Defense" at release point 119-149, and Hegseth was confirmed as "Secretary of Defense" (PN11-7). His place in the line is not affected.
4. **Two of the last three confirmation votes were close:** Blanche 50-49 and Sonderling 47-41. Hegseth's was 51-50. These are facts from the roll-call records; no judgment is implied.
5. **When the Deputy Attorney General and Deputy Secretary of Labor moved up, those deputy seats opened.** See `VACANCY_TRACKER.md`. This does not affect the presidential line, because deputies are not in it, but it does affect who acts inside those departments.

## 4. Not done / UNVERIFIED

- Eligibility for 16 of 18 people. To close the gaps, use official bios that state birthplace and age, or Congressional Biographical Directory entries (bioguide.congress.gov) for the two congressional leaders and any former members. This round did not read them.
- Impeachment status: no impeachment of any officer in the line was found in the sources read, but no systematic check of House resolutions was run. Status: UNVERIFIED.

Machine-readable copy: `succession/succession.json`. Rebuild with `python3 succession/tools/build_succession.py`.

# Vacancy and acting-official tracker (DRAFT)

Checked 2026-12-03 (America/Los_Angeles). Draft. On main since 2026-12-04.
Sources:
- Congress.gov nomination records (119th Congress list, saved at `evidence/congress/nominations_119_subset.json`).
- Leadership pages already captured in `federal_tree/` (checked 2026-12-02).

Status tags:
- **VERIFIED**: an official record shows it.
- **PENDING**: a nomination sits in the Senate.
- **UNVERIFIED**: not shown by an official source read in this round.

## A. The presidential line (3 U.S.C. 19)

No vacancies and no acting officers. All 15 Cabinet seats in the line are held by Senate-confirmed Secretaries. See `SUCCESSION_LINE.md`. Status: **VERIFIED** (2026-12-03).

## B. Deputy (first-assistant) seats in line departments

These deputies matter because the Vacancies Act (5 U.S.C. 3345(a)(1)) and the department statutes make the first assistant the default acting head.

| Department | Deputy / first assistant | Status | Evidence |
|---|---|---|---|
| State | Deputy Secretary: Christopher Landau | VERIFIED (confirmed 2025-03-24, 60-31) | PN12-25 |
| Treasury | Deputy Secretary: Francis Brooke | VERIFIED (confirmed 2026-08-07, 51-47; vice Michael Faulkender) | PN961-1 |
| Defense | Deputy Secretary: Stephen Feinberg | VERIFIED (confirmed 2025-03-14, 59-40) | PN12-16. Also settles the title question left UNVERIFIED in federal_tree EX-47 |
| Justice | Deputy Attorney General | **UNVERIFIED / likely open**: Blanche (DAG, PN12-5) became AG on 2026-08-08. No new DAG nomination appears in the 119th Congress list. Who acts as DAG is not shown | PN12-5, PN1078 |
| Justice | Associate Attorney General: Stanley Woodward, Jr. | VERIFIED (confirmed 2025-10-07, 51-47). Third in line under 28 U.S.C. 508 | PN129-16 |
| Interior | Deputy Secretary: Katharine MacGregor | VERIFIED (confirmed 2025-05-14) | PN13-10 |
| Agriculture | Deputy Secretary: Stephen Vaden | VERIFIED (confirmed 2025-06-10) | PN12-43 |
| Commerce | Deputy Secretary: Paul Dabbar | VERIFIED (confirmed 2025-06-25) | PN26-12 |
| Labor | Deputy Secretary | **UNVERIFIED / likely open**: Sonderling (Deputy, PN12-42) became Secretary on 2026-09-30. No new Deputy nomination appears in the list | PN12-42, PN1129 |
| HHS | Deputy Secretary | **PENDING**: James O'Neill resigned (per PN1179 text "vice James O'Neill, resigned"). Gerard Klomp has been on the Executive Calendar since 2026-09-24 (Cal. No. 960) | PN12-33, PN1179 |
| HUD | Deputy Secretary: Andrew Hughes | VERIFIED (confirmed 2025-06-10) | PN26-20 |
| Transportation | Deputy Secretary: Steven Bradbury | VERIFIED (confirmed 2025-03-11) | PN13-2 |
| Energy | Deputy Secretary: James Danly | VERIFIED (confirmed 2025-05-13) | PN13-4 |
| Education | Deputy Secretary | **UNVERIFIED / likely open**: the only 119th nomination (Penny Schwinn, PN13-13) was withdrawn 2025-09-03. No later nomination found | PN13-13 |
| Veterans Affairs | Deputy Secretary: Paul Lawrence | VERIFIED (confirmed 2025-03-27) | PN13-9 |
| Homeland Security | Deputy Secretary: Troy Edgar | VERIFIED (confirmed 2025-03-06) | PN12-14 |

"Confirmed" means confirmed at that date. Whether each person still serves today was not checked for every deputy. The federal_tree leadership pages (2026-12-02) cover most of them.

## C. Other notable vacancies and acting officials

| Office | Status | Evidence |
|---|---|---|
| Commissioner of Food and Drugs | ACTING: Kyle Diamantas (hhs.gov, 2026-12-02). **PENDING**: Heidi Overton, "vice Martin Makary"; HELP hearing held 2026-09-24 | federal_tree EX-52; PN1273-17 |
| Surgeon General | VACANT (hhs.gov). **PENDING**: Nicole Saphier, on the Executive Calendar since 2026-09-30 (Cal. No. 962). An earlier nominee, Casey Means, was returned 2026-01-03 under Senate Rule XXXI(6) and withdrawn 2026-05-11 | EX-50; PN963; PN246-10; PN730-47 |
| Asst. Secretary for Mental Health and Substance Use (SAMHSA) | VACANT (hhs.gov). **PENDING**: Timothy Westlake, Executive Calendar since 2026-09-30 | EX-51; PN1180-3 |
| Director, Office of Government Ethics | ACTING: Keith Sonderling, per dol.gov (2026-12-02), while also serving as Secretary of Labor. **PENDING**: Michael Chamberlain; HSGAC hearing held 2026-11-19 | federal_tree EX-17; PN1097 |
| Secretary of the Navy | **PENDING**: Hung Cao, "vice John Phelan"; placed on the Executive Calendar 2026-12-01. Who acts now is UNVERIFIED | PN1273-4 |
| HHS General Counsel | **CONFLICT, UNVERIFIED**: Congress.gov shows Michael Stuart confirmed 2025-10-07, but the hhs.gov leadership page (footer "last reviewed February 21, 2025") showed an acting GC on 2026-12-02. One of the two is stale | PN25-52; hhs.gov |
| VA Under Secretary for Health | **CONFLICT, UNVERIFIED**: Congress.gov shows John Bartrum confirmed 2025-12-18, but va.gov showed an acting Under Secretary on 2026-12-02 | PN246-2; va.gov |
| Director of National Intelligence | VERIFIED: Walter ("Jay") Clayton confirmed 2026-07-28, 51-47, "vice Tulsi Gabbard". Settles the UNVERIFIED confirmation note in federal_tree EX-34 | PN1092 |
| Director of OMB | VERIFIED: Russell Vought confirmed 2025-02-06, 53-47 (Record Vote 37), from the congress.gov action list | PN11-22 |

## D. Clock to watch

- **Senate Rule XXXI(6).** Congress.gov shows that pending nominations were "Returned to the President under the provisions of Senate Rule XXXI, paragraph 6" on 2026-01-03 (PN246-10). The text of the rule itself was not read in this round, so its exact trigger is UNVERIFIED.
- **End of the 119th Congress.** House and Senate terms end at noon on January 3 (20th Amendment, s.1, in `constitution/constitution.md`), so the 119th Congress ends on January 3, 2027. Every PENDING nomination above (Klomp, Saphier, Westlake, Overton, Chamberlain, Cao) will be returned if the Senate does not act first. This is an inference from the rule and the dates; how the Senate handles these nominations in December is UNVERIFIED.
- **Vacancies Act time limit.** 5 U.S.C. 3346 (read at release point 119-149) has three parts:
  - Acting service is limited to 210 days from the vacancy (s.3346(a)(1)).
  - While a first or second nomination is pending, the acting official may keep serving (s.3346(a)(2)).
  - After a rejected, withdrawn or returned nomination, the acting official gets another 210 days (s.3346(b)). Vacancy start dates for the acting officials above were not found in official sources, so their 210-day clocks are UNVERIFIED. GAO publishes Vacancies Act reports, which would close this gap; they were not read in this round.

## Counts for this file

- **VERIFIED: 19.** Section A (1); 12 confirmed deputies in section B; FDA, Surgeon General, SAMHSA and OGE status from official pages (4); DNI and OMB confirmations (2).
- **PENDING: 6.** The Klomp, Overton, Saphier, Westlake, Chamberlain and Cao nominations. Each one's pending status is itself confirmed on Congress.gov.
- **UNVERIFIED: 8.**
  - Deputy seats: Deputy AG, Deputy Labor and Deputy Education (3).
  - Acting Navy Secretary (1).
  - Two source conflicts: HHS General Counsel and VA Under Secretary for Health (2).
  - Senate Rule XXXI text (1).
  - The 210-day clock start dates (1).

# 🇺🇸 US heart: DRAFT

Staged 2026-12-02 and 2026-12-03 (America/Los_Angeles). Merged to main on 2026-12-04 as the repo's 🇺🇸 heart. Its contents are still drafts.

Rules for everything here:
- Public official sources only.
- Every name and claim carries a source and a checked date.
- Anything unconfirmed is marked **UNVERIFIED**.
- Nothing is filled from memory alone.
- No private details.

## Index

| Folder / file | What it is | Verified | UNVERIFIED |
|---|---|---|---|
| `constitution/` | Full U.S. Constitution (27 amendments) from archives.gov, diffed against senate.gov and GPO. See `VERIFICATION.md` | full text | — |
| `federal_tree/` | Federal government tree with 57 entries (markdown and JSON). EX-34 (Clayton/DNI) and EX-47 (Feinberg) updated 2026-12-03 | 57 (25 VERIFIED-2, 29 VERIFIED-1, 1 ACTING, 2 VACANT) | 0 |
| `us_code/` | Current U.S. Code, **manifest only in the repo (December 3, 2026, 7:34 AM PT)**. Release point **Public Law 119-149 (November 23, 2026)**. Official URLs, per-file SHA-256, and a fetch-and-verify script are in `us_code/MANIFEST.md`. The full official XML and XHTML (about 1.13 GB) stay on the box in `us_code/xml/` and `us_code/xhtml/`, which are gitignored. | release point, 58 title files, 27 positive-law titles, 6-section govinfo spot-check | Title 50 Appendix XML stub has stale currency strings; no same-date second official publication of the whole Code; schema validation not run |
| `succession/SUCCESSION_LINE.md` and `succession.json` | 3 U.S.C. 19 line: Senate confirmation and eligibility check, plus a check that the statute has not been amended | 15 of 15 confirmations; 2 partial eligibility | 16 eligibility |
| `succession/VACANCY_TRACKER.md` | Deputy seats, acting officials, pending nominations, clocks | 19 (+6 pending nominations confirmed as pending) | 8 |
| `agency_succession/AGENCY_ORDERS.md` | Department statutes, Vacancies Act, latest executive order of succession per department, the 2025 revoke-and-cancel chain, and FCD succession and delegation rules | 30 | 9 |
| `essential_functions/ESSENTIAL_FUNCTIONS.md` | The 8 National Essential Functions and how agencies find their own, in plain words | 26 | 1 |
| `policy_stack/POLICY_STACK.md` | EO 12656 through NSPD-51, PPD-40, EO 13961, the FCDs, EO 14146/NSM-32, EO 14239 and FEMA 2026 | 11 | 5 |
| `three_branch/THREE_BRANCH_CONTINUITY.md` | Congress (quorum, House provisional quorum, Speaker list, 2 U.S.C. 8, 17th Amendment) and the courts (28 U.S.C.) | 14 | 4 |
| `california/CA_CONTINUITY.md` | CA Constitution Art. V s.10 (including Prop. 5 of 2026), Art. IV s.21, Gov. Code 12058–12059 and 8635–8644, and Cal OES continuity material | 22 | 6 |
| `evidence/` | Saved official texts: U.S. Code (release point 119-149), Federal Register executive orders, FEMA directives, House Rules, the Congress.gov nomination subset, and California texts | — | — |
| `oak_slate/` | The Ember Oak companion slate of Dec 3, 2026: 19 companion items and 17 of Arutha's picks, each in its own section with its credits. Founding texts and U.S. Code extracts are stored in `oak_slate/sources/`; the rest are dated citations | as listed in the slate (HTTP 200 checks, Dec 3, 2026) | held items are in `docs/oak-slate-2026-12-03/HELD.md` |
| `PROPOSAL_cog_package.md` | The original outline. Steps 1–6 are now built as drafts (see the status note at the end of that file) | — | — |

The `_work/` folder holds raw downloads (large U.S. Code zips, PDFs, and other scratch). It is gitignored and should **not** be committed. The unpacked U.S. Code in `us_code/xml/` and `us_code/xhtml/` is also gitignored: the full copy stays on the box.

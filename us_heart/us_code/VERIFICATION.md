# Verification of the staged U.S. Code copy (DRAFT)

Checked 2026-12-03 (America/Los_Angeles). Draft only. On main since 2026-12-04, manifest only.

As of December 3, 2026, 7:34 AM PT, the repo holds this verification note and the checksums, not the unpacked title files. Those stay on the box in `xml/` and `xhtml/`.

## 1. Where the files came from

- Official download page: https://uscode.house.gov/download.html (snapshot in `sources/download.html`).
- The page states: "All files are current through Public Law 119-149 (November 23, 2026)."
- Currency page, same statement: https://uscode.house.gov/currency.html (snapshot in `sources/currency.html`).
- I downloaded the two official all-titles zips from the release-point URLs printed on that page:
  - https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_uscAll@119-149.zip
  - https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_uscAll@119-149.zip
- Both returned HTTP 200. `unzip -t` reported "No errors detected" for each.
- Each zip contains **58** files, dated **2026-11-27**, and no Title 53 file.
- Every unpacked XML file (except the Title 50 Appendix stub discussed below) carries:
  - `<docPublicationName>Online@119-149</docPublicationName>`
  - a "Current through 119-149" note
  - `<dc:publisher>OLRC</dc:publisher>`
- Official XHTML files carry the comment `AUTHORITIES-LAWS-ENACTED-THROUGH:119-149 (11/23/2026)`.

## 2. SHA-256

Algorithm: SHA-256, computed 2026-12-03 on this box from the downloaded bytes and the unpacked title files.

Full list: `SHA256SUMS` (text) and `SHA256SUMS.json`.

Source zips (kept in `_work/us_code/`, gitignored):

| File | Bytes | SHA-256 |
|---|---|---|
| `xml_uscAll@119-149.zip` | 108,721,893 | `7ead045c77299322311192edd8c93d282af0ba1634f9721600d81128e6e7d0b0` |
| `htm_uscAll@119-149.zip` | 85,110,126 | `a9267548abe0f0f5f21b8c5cfc597ba15c1974ac828e3bb580069a157ff9a33f` |

To re-verify the unpacked titles:

```bash
sha256sum -c us_code/SHA256SUMS --ignore-missing
```

A later download from the same official URLs should match these hashes **until OLRC publishes a new release point**. A new public law after 119-149 will change the current zip and the hashes. That would not mean this copy was wrong on the day it was taken.

## 3. Completeness of the title set

- Download page lists titles 1–54, with Title 53 marked **[Reserved]** and given no download links. **VERIFIED.**
- The two all-titles zips contain files for titles 1–52 and 54, plus appendices 5, 11, 18, 28, and 50: **58 files, no Title 53.** **VERIFIED.**
- Positive-law stars on the download page and the XML `is-positive-law` property agree: **27** positive-law titles, listed in `README.md`. **VERIFIED.**
- `about_code.html` and the Detailed Guide both say the Code "currently consists of 54 titles and five appendices." That matches this file set (54 numbers, one reserved, five appendices). **VERIFIED.**

## 4. Spot-check against govinfo's USCODE collection

The brief asked for a check of a few sections against https://www.govinfo.gov/app/collection/uscode.

**These are not the same edition**, and the gap is expected:

| Collection | What official headers say | Current through |
|---|---|---|
| This OLRC copy | `Online@119-149` | Public Law 119-149, November 23, 2026 |
| govinfo `USCODE-2025` | "2024 Main Edition and Supplement I" (`2024SUPP125`) | January 23, 2026 |
| govinfo `USCODE-2024` (used only for Title 28) | "2024 Main Edition" (`2024MNED024`) | January 6, 2025 |

OLRC's about page explains why: the printed Code (which govinfo republishes) is prepared title by title after a session ends, so it lags the online release point. I did not treat a currency difference as an error in the OLRC files.

I compared the **statutory wording** of six sections, after normalizing typographic quotes, dashes, and whitespace (OLRC uses curly quotes; govinfo often uses straight quotes). Source pages and the machine log are in `sources/govinfo_spotcheck.json` and `_work/us_code/govinfo/`.

| Section | govinfo file used | Result |
|---|---|---|
| 1 U.S.C. 1 | USCODE-2025, section page | **MATCH** (identical after typography normalization) |
| 1 U.S.C. 204 | USCODE-2025, section page | **MATCH** (ratio 0.9989; leftover difference is heading run-in, e.g. "Code.-The" vs "Code.- The") |
| 3 U.S.C. 19 | USCODE-2025, section page | **MATCH** (ratio 0.9997; leftover difference is "(a) (1)" vs "(a)(1)" from XML structure) |
| 5 U.S.C. 3345 | USCODE-2025, Title 5 full HTML extract | **MATCH** (ratio 0.9997; same parenthetical spacing) |
| 9 U.S.C. 1 | USCODE-2025, section page | **MATCH** (identical after typography normalization) |
| 28 U.S.C. 1 | USCODE-2024 Title 28 full HTML extract | **MATCH** (identical after typography normalization) |

No wording mismatch was found in these six sections. I did not mark any of them UNVERIFIED.

Title 28 was not available as a USCODE-2025 HTML package on 2026-12-03 (those URLs returned govinfo's "page not found" error). The 2024 main edition of Title 28 is current through January 6, 2025. 28 U.S.C. 1 is a short, stable quorum rule; the match is still useful, with that older cutoff noted.

A govinfo `USCODE-2026` package was not found.

## 5. Items flagged UNVERIFIED or noted

1. **Title 50 Appendix XML stub has stale "current through" notes. Noted, not treated as a missing title.**
   - The official XHTML file, and the XML `<docPublicationName>`, say this is the 119-149 release.
   - The appendix has been **eliminated**. The file is a short disposition note pointing to Title 50 and Table II. That matches the heading "WAR AND NATIONAL DEFENSE [ELIMINATED]".
   - The XML body still contains leftover "Current through 114–86u1" and "Current through 115–442" strings, and `<dcterms:created>2015-11-30T11:32:48</dcterms:created>`. The official XHTML stub does not have those old currency strings.
   - Status: the **elimination note is VERIFIED** (same wording in XML and XHTML). The **old currency strings inside the XML stub are a metadata inconsistency**, recorded here so they are not mistaken for the release point of the rest of the Code.

2. **govinfo is a lagging edition, not a second copy of 119-149.** The spot-check confirms wording for six stable sections. It does **not** re-verify every title against a same-date second official publication, because no second official publication at release point 119-149 was found. Status of "the entire Code matches govinfo word for word": **UNVERIFIED**, and not expected, given the dated lag.

3. **I did not independently re-hash the files after unpacking by comparing them to a second download.** There was one official download of each zip. A second download from the same URL later would be a useful extra check if the hashes here are ever in doubt.

4. **Schema zip vs. title XML.** The title XML files declare `USLM-1.0.15.xsd`. The official `schemaandcss.zip` on the download page contains both `USLM-1.0.xsd` and `USLM-1.0.15.xsd` (both dated 2013). I saved that official zip. I did not run a full XML Schema validation of all 58 titles. Schema validation status: **UNVERIFIED**.

5. **PDF all-titles zip** was listed and sized (182.3 MB) but not downloaded, so it is not in the checksum list.

## 6. Counts for this layer

- **VERIFIED:** official source and release point; zip integrity; 58-file completeness; Title 53 reserved; 27 positive-law titles; SHA-256 of the downloaded bytes; statutory-text match on six spot-checked sections.
- **UNVERIFIED / noted:** Title 50 Appendix stale XML currency strings (noted); whole-Code comparison to govinfo (not expected to be identical, given the lag); XML Schema validation not run; PDF zip not downloaded.

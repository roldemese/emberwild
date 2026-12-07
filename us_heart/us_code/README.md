# U.S. Code (current official text) — DRAFT

Staged 2026-12-03 (America/Los_Angeles). On main since 2026-12-04, manifest only.

**Manifest only in the repo (December 3, 2026, 7:34 AM PT).** The repo should hold the manifest, checksums, and notes in this folder. The full official XML and XHTML stay on the box in `xml/` and `xhtml/`, which are listed in `us_heart/.gitignore`. To rebuild that copy, see `MANIFEST.md` or run `fetch_and_verify.sh`.

This folder documents a local copy of the **current United States Code** from its official compiler, the Office of the Law Revision Counsel (OLRC) of the U.S. House of Representatives (2 U.S.C. 285b).

It is the general and permanent laws of the United States, arranged in 54 titles. It is **not** every federal law ever enacted: temporary and special laws, appropriations for a single year, treaties, and agency regulations are outside the Code. See "Not included" below.

## Source and release point

| Item | Value |
|---|---|
| Official compiler | Office of the Law Revision Counsel, U.S. House of Representatives |
| Download page | https://uscode.house.gov/download.html |
| Currency page | https://uscode.house.gov/currency.html |
| **Release point** | **Public Law 119-149 (November 23, 2026)** |
| How the files identify themselves | Every title XML file has `<docPublicationName>Online@119-149</docPublicationName>` and a "Current through 119-149" note (see the Title 50 Appendix exception in `VERIFICATION.md`) |
| Official all-titles XML zip | https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_uscAll@119-149.zip |
| Official all-titles XHTML zip | https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_uscAll@119-149.zip |
| Date I downloaded the zips | 2026-12-03 (America/Los_Angeles) |
| Date OLRC built the zip members | 2026-11-27 (timestamps inside the zips) |

Snapshots of the official download, currency, about, and positive-law pages are in `sources/`.

## What's in the folder

| Path | What it is | Uncompressed size |
|---|---|---|
| `MANIFEST.md` | Release point, official all-titles and per-title download URLs, per-file SHA-256, and fetch-and-verify instructions. **This is the repo copy of the Code layer.** | small |
| `fetch_and_verify.sh` | Script that curls the official all-titles zips, unzips them into `xml/` and `xhtml/`, and runs `sha256sum -c SHA256SUMS`. | small |
| `xml/` | Official **USLM XML**, one file per title or appendix (`usc01.xml` … `usc54.xml`, plus `usc05A.xml`, `usc11a.xml`, `usc18a.xml`, `usc28a.xml`, `usc50A.xml`). Plus the official `usctitle.css`. **Kept on the box, gitignored.** | 665.6 MB, 58 title files |
| `xhtml/` | Official **XHTML**, the readable form (`PRELIMusc01.htm` …). Plus the official `usc.css`. **Kept on the box, gitignored.** | 461.3 MB, 58 title files |
| `TITLE_53_RESERVED.md` | Title 53 is listed as **[Reserved]** on the download page, with no file to download. A copy of this note also sits in `xml/` and `xhtml/` on the box. | tiny |
| `resources/` | Official accompanying files from the same download page: USLM schema and CSS zip, XHTML CSS zip, and the USLM User Guide PDF | ~1 MB |
| `sources/` | Saved official web pages (download, currency, about the Code, positive-law codification) and the govinfo spot-check log | tiny |
| `SHA256SUMS` and `SHA256SUMS.json` | SHA-256 of every title file and of the source zips | — |
| `title_index.json` | Per-title metadata taken from the XML headers (positive-law flag, publication name, created date, size) | — |
| `VERIFICATION.md` | Checksums, the govinfo spot-check, and items flagged UNVERIFIED | — |

The original all-titles zips are in `_work/us_code/` (gitignored), not in this folder:

- `xml_uscAll@119-149.zip` — 103.7 MB (108,721,893 bytes)
- `htm_uscAll@119-149.zip` — 81.2 MB (85,110,126 bytes)

Each zip tested clean (`unzip -t`, no errors) and contains the same 58 title files that are unpacked here.

I did **not** convert the whole Code to markdown. The official XHTML already is the readable form, and a full markdown conversion would add hundreds of megabytes. A converter can be added later if wanted.

I did **not** keep the official all-titles PDF zip here. It is 182.3 MB (over GitHub's 100 MB file limit). It is at the same release-point URL with the name `pdf_uscAll@119-149.zip` if you want it later.

## Titles included

54 title numbers, of which **53 have files** and **Title 53 is reserved**. Five titles also have a separate appendix file. That is 58 official files, matching the all-titles zips.

Appendix files are **not** enacted as part of the parent title, even when the parent is positive law. That is OLRC's own note on the download page.

## Positive-law titles (27)

A title marked with a star (٭) on the official download page, and with `<property role="is-positive-law">yes</property>` in its XML, has itself been enacted by Congress. Under 1 U.S.C. 204, a positive-law title is **legal evidence** of the law. The other titles are editorial compilations and are only **prima facie** evidence; the Statutes at Large control if the wording differs. Source: https://uscode.house.gov/codification/legislation.html (saved in `sources/positive_law_codification.html`) and the download page. The two lists match, 27 titles:

1, 3, 4, 5, 9, 10, 11, 13, 14, 17, 18, 23, 28, 31, 32, 35, 36, 37, 38, 39, 40, 41, 44, 46, 49, 51, 54.

The 26 non-positive-law titles are: 2, 6, 7, 8, 12, 15, 16, 19, 20, 21, 22, 24, 25, 26, 27, 29, 30, 33, 34, 42, 43, 45, 47, 48, 50, 52.

Title 53 is reserved. All five appendices are flagged `is-positive-law=no`.

## Repo vs. the copy on the box

**As of December 3, 2026, 7:34 AM PT, the repo is manifest-only.**

- Committable in this folder: `MANIFEST.md`, `SHA256SUMS`, `SHA256SUMS.json`, `title_index.json`, `README.md`, `VERIFICATION.md`, `TITLE_53_RESERVED.md`, `fetch_and_verify.sh`, plus the small official `resources/` and `sources/` snapshots.
- Not committable: `xml/` and `xhtml/` (the full Code, about 1.13 GB together) and the raw zips in `_work/us_code/`. Those stay on the box.
- One practical reason: the unpacked Title 42 XML file is 108.5 MB, over GitHub's 100 MB file limit.

To put the full official files back on a machine that only has the manifest, run `us_code/fetch_and_verify.sh` from `us_heart/`.

## Not included (other big bodies of federal law)

These are official, but they are not the U.S. Code, and they were **not downloaded**. Agency regulations were left out on purpose.

| Body | What it is | Official starting point |
|---|---|---|
| **Statutes at Large** | The session laws as enacted, volume by volume. This is the legal text for any provision in a non-positive-law title. | https://www.govinfo.gov/app/collection/statute |
| **Public laws (enrolled)** | Each public law as a slip law, including temporary and special laws that never enter the Code. | https://www.govinfo.gov/app/collection/plaw and https://www.congress.gov/public-laws |
| **Classification tables** | OLRC's tables showing which new public-law sections were classified to the Code. | Linked from https://uscode.house.gov/currency.html |
| **Code of Federal Regulations / eCFR** | Agency rules, not statutes. You said to let these go. | https://www.ecfr.gov and https://www.govinfo.gov/app/collection/cfr |
| **Federal Register** | Daily publication of rules, proposed rules, and presidential documents. | https://www.federalregister.gov and https://www.govinfo.gov/app/collection/fr |
| **Printed U.S. Code (GPO / govinfo)** | The bound main edition and annual supplements, which lag the OLRC online release point. Used here only for a spot-check (see `VERIFICATION.md`). | https://www.govinfo.gov/app/collection/uscode |
| Treaties, most appropriations acts, and state or D.C. law | OLRC's about page states these are outside the Code. | — |

## How to re-check

From `us_heart/`, run `us_code/fetch_and_verify.sh` to download, unpack, and verify. Or, if the files are already on the box:

```bash
# from us_heart/
sha256sum -c us_code/SHA256SUMS
unzip -t _work/us_code/xml_uscAll@119-149.zip
unzip -t _work/us_code/htm_uscAll@119-149.zip
```

The checksum file includes the two source zips under `_work/us_code/` and every unpacked title file. See `MANIFEST.md` for the official URLs and the same steps written out.

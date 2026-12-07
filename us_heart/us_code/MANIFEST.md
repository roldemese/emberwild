# U.S. Code manifest (DRAFT)

As of December 3, 2026, 7:34 AM PT (America/Los_Angeles): **the repo holds this manifest and the checksums; the full Code stays on the box.** The unpacked official files live in `us_code/xml/` and `us_code/xhtml/` and are listed in `us_heart/.gitignore`. They are not to be committed.

This is a draft. On main since 2026-12-04, manifest only.

## Release point

| Item | Value |
|---|---|
| Official compiler | Office of the Law Revision Counsel, U.S. House of Representatives |
| Download page | https://uscode.house.gov/download.html |
| Currency page | https://uscode.house.gov/currency.html |
| **Release point** | **Public Law 119-149 (November 23, 2026)** |
| How the title files identify themselves | `Online@119-149` in the XML; XHTML comments say laws enacted through 119-149 (11/23/2026) |
| Downloaded (this copy) | 2026-12-03 (America/Los_Angeles) |
| Zip member timestamps | 2026-11-27 |

Title 53 is reserved and has no file. See `TITLE_53_RESERVED.md`.

## Official all-titles zips

These two zips are the official bulk downloads for the release point. SHA-256 is of the zip bytes as downloaded on 2026-12-03. The zips themselves stay in `_work/us_code/` (also gitignored).

| Format | Official URL | Bytes | SHA-256 |
|---|---|---|---|
| USLM XML | https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_uscAll@119-149.zip | 108,721,893 | `7ead045c77299322311192edd8c93d282af0ba1634f9721600d81128e6e7d0b0` |
| XHTML | https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_uscAll@119-149.zip | 85,110,126 | `a9267548abe0f0f5f21b8c5cfc597ba15c1974ac828e3bb580069a157ff9a33f` |

The same directory also lists official all-titles PCC and PDF zips, which were not downloaded:

- https://uscode.house.gov/download/releasepoints/us/pl/119/149/pcc_uscAll@119-149.zip
- https://uscode.house.gov/download/releasepoints/us/pl/119/149/pdf_uscAll@119-149.zip (182.3 MB as of 2026-12-03)

Official accompanying files (schema, CSS, USLM user guide):

- https://uscode.house.gov/download/resources/schemaandcss.zip
- https://uscode.house.gov/download/resources/uscxhtmlcss.zip
- https://uscode.house.gov/download/resources/USLM-User-Guide.pdf

## Official per-title zips

Use these if you only need one title. Each zip contains the single official file named in the "Unpacks to" column. Title 53 has no zip.

| Title | XML zip | XHTML zip | Unpacks to (XML / XHTML) |
|---|---|---|---|
| 1 — General Provisions | [01 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc01@119-149.zip) | [01 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc01@119-149.zip) | `usc01.xml` / `PRELIMusc01.htm` |
| 2 — The Congress | [02 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc02@119-149.zip) | [02 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc02@119-149.zip) | `usc02.xml` / `PRELIMusc02.htm` |
| 3 — The President | [03 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc03@119-149.zip) | [03 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc03@119-149.zip) | `usc03.xml` / `PRELIMusc03.htm` |
| 4 — Flag and Seal, Seat of Government, and the States | [04 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc04@119-149.zip) | [04 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc04@119-149.zip) | `usc04.xml` / `PRELIMusc04.htm` |
| 5 — Government Organization and Employees | [05 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc05@119-149.zip) | [05 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc05@119-149.zip) | `usc05.xml` / `PRELIMusc05.htm` |
| 5 Appendix | [05a XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc05a@119-149.zip) | [05a XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc05a@119-149.zip) | `usc05A.xml` / `PRELIMusc05a.htm` |
| 6 — Domestic Security | [06 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc06@119-149.zip) | [06 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc06@119-149.zip) | `usc06.xml` / `PRELIMusc06.htm` |
| 7 — Agriculture | [07 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc07@119-149.zip) | [07 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc07@119-149.zip) | `usc07.xml` / `PRELIMusc07.htm` |
| 8 — Aliens and Nationality | [08 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc08@119-149.zip) | [08 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc08@119-149.zip) | `usc08.xml` / `PRELIMusc08.htm` |
| 9 — Arbitration | [09 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc09@119-149.zip) | [09 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc09@119-149.zip) | `usc09.xml` / `PRELIMusc09.htm` |
| 10 — Armed Forces | [10 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc10@119-149.zip) | [10 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc10@119-149.zip) | `usc10.xml` / `PRELIMusc10.htm` |
| 11 — Bankruptcy | [11 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc11@119-149.zip) | [11 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc11@119-149.zip) | `usc11.xml` / `PRELIMusc11.htm` |
| 11 Appendix | [11a XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc11a@119-149.zip) | [11a XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc11a@119-149.zip) | `usc11a.xml` / `PRELIMusc11a.htm` |
| 12 — Banks and Banking | [12 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc12@119-149.zip) | [12 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc12@119-149.zip) | `usc12.xml` / `PRELIMusc12.htm` |
| 13 — Census | [13 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc13@119-149.zip) | [13 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc13@119-149.zip) | `usc13.xml` / `PRELIMusc13.htm` |
| 14 — Coast Guard | [14 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc14@119-149.zip) | [14 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc14@119-149.zip) | `usc14.xml` / `PRELIMusc14.htm` |
| 15 — Commerce and Trade | [15 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc15@119-149.zip) | [15 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc15@119-149.zip) | `usc15.xml` / `PRELIMusc15.htm` |
| 16 — Conservation | [16 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc16@119-149.zip) | [16 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc16@119-149.zip) | `usc16.xml` / `PRELIMusc16.htm` |
| 17 — Copyrights | [17 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc17@119-149.zip) | [17 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc17@119-149.zip) | `usc17.xml` / `PRELIMusc17.htm` |
| 18 — Crimes and Criminal Procedure | [18 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc18@119-149.zip) | [18 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc18@119-149.zip) | `usc18.xml` / `PRELIMusc18.htm` |
| 18 Appendix | [18a XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc18a@119-149.zip) | [18a XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc18a@119-149.zip) | `usc18a.xml` / `PRELIMusc18a.htm` |
| 19 — Customs Duties | [19 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc19@119-149.zip) | [19 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc19@119-149.zip) | `usc19.xml` / `PRELIMusc19.htm` |
| 20 — Education | [20 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc20@119-149.zip) | [20 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc20@119-149.zip) | `usc20.xml` / `PRELIMusc20.htm` |
| 21 — Food and Drugs | [21 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc21@119-149.zip) | [21 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc21@119-149.zip) | `usc21.xml` / `PRELIMusc21.htm` |
| 22 — Foreign Relations and Intercourse | [22 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc22@119-149.zip) | [22 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc22@119-149.zip) | `usc22.xml` / `PRELIMusc22.htm` |
| 23 — Highways | [23 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc23@119-149.zip) | [23 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc23@119-149.zip) | `usc23.xml` / `PRELIMusc23.htm` |
| 24 — Hospitals and Asylums | [24 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc24@119-149.zip) | [24 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc24@119-149.zip) | `usc24.xml` / `PRELIMusc24.htm` |
| 25 — Indians | [25 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc25@119-149.zip) | [25 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc25@119-149.zip) | `usc25.xml` / `PRELIMusc25.htm` |
| 26 — Internal Revenue Code | [26 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc26@119-149.zip) | [26 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc26@119-149.zip) | `usc26.xml` / `PRELIMusc26.htm` |
| 27 — Intoxicating Liquors | [27 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc27@119-149.zip) | [27 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc27@119-149.zip) | `usc27.xml` / `PRELIMusc27.htm` |
| 28 — Judiciary and Judicial Procedure | [28 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc28@119-149.zip) | [28 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc28@119-149.zip) | `usc28.xml` / `PRELIMusc28.htm` |
| 28 Appendix | [28a XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc28a@119-149.zip) | [28a XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc28a@119-149.zip) | `usc28a.xml` / `PRELIMusc28a.htm` |
| 29 — Labor | [29 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc29@119-149.zip) | [29 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc29@119-149.zip) | `usc29.xml` / `PRELIMusc29.htm` |
| 30 — Mineral Lands and Mining | [30 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc30@119-149.zip) | [30 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc30@119-149.zip) | `usc30.xml` / `PRELIMusc30.htm` |
| 31 — Money and Finance | [31 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc31@119-149.zip) | [31 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc31@119-149.zip) | `usc31.xml` / `PRELIMusc31.htm` |
| 32 — National Guard | [32 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc32@119-149.zip) | [32 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc32@119-149.zip) | `usc32.xml` / `PRELIMusc32.htm` |
| 33 — Navigation and Navigable Waters | [33 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc33@119-149.zip) | [33 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc33@119-149.zip) | `usc33.xml` / `PRELIMusc33.htm` |
| 34 — Crime Control and Law Enforcement | [34 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc34@119-149.zip) | [34 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc34@119-149.zip) | `usc34.xml` / `PRELIMusc34.htm` |
| 35 — Patents | [35 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc35@119-149.zip) | [35 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc35@119-149.zip) | `usc35.xml` / `PRELIMusc35.htm` |
| 36 — Patriotic and National Observances, Ceremonies, and Organizations | [36 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc36@119-149.zip) | [36 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc36@119-149.zip) | `usc36.xml` / `PRELIMusc36.htm` |
| 37 — Pay and Allowances of the Uniformed Services | [37 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc37@119-149.zip) | [37 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc37@119-149.zip) | `usc37.xml` / `PRELIMusc37.htm` |
| 38 — Veterans' Benefits | [38 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc38@119-149.zip) | [38 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc38@119-149.zip) | `usc38.xml` / `PRELIMusc38.htm` |
| 39 — Postal Service | [39 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc39@119-149.zip) | [39 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc39@119-149.zip) | `usc39.xml` / `PRELIMusc39.htm` |
| 40 — Public Buildings, Property, and Works | [40 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc40@119-149.zip) | [40 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc40@119-149.zip) | `usc40.xml` / `PRELIMusc40.htm` |
| 41 — Public Contracts | [41 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc41@119-149.zip) | [41 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc41@119-149.zip) | `usc41.xml` / `PRELIMusc41.htm` |
| 42 — The Public Health and Welfare | [42 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc42@119-149.zip) | [42 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc42@119-149.zip) | `usc42.xml` / `PRELIMusc42.htm` |
| 43 — Public Lands | [43 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc43@119-149.zip) | [43 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc43@119-149.zip) | `usc43.xml` / `PRELIMusc43.htm` |
| 44 — Public Printing and Documents | [44 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc44@119-149.zip) | [44 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc44@119-149.zip) | `usc44.xml` / `PRELIMusc44.htm` |
| 45 — Railroads | [45 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc45@119-149.zip) | [45 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc45@119-149.zip) | `usc45.xml` / `PRELIMusc45.htm` |
| 46 — Shipping | [46 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc46@119-149.zip) | [46 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc46@119-149.zip) | `usc46.xml` / `PRELIMusc46.htm` |
| 47 — Telecommunications | [47 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc47@119-149.zip) | [47 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc47@119-149.zip) | `usc47.xml` / `PRELIMusc47.htm` |
| 48 — Territories and Insular Possessions | [48 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc48@119-149.zip) | [48 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc48@119-149.zip) | `usc48.xml` / `PRELIMusc48.htm` |
| 49 — Transportation | [49 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc49@119-149.zip) | [49 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc49@119-149.zip) | `usc49.xml` / `PRELIMusc49.htm` |
| 50 — War and National Defense | [50 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc50@119-149.zip) | [50 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc50@119-149.zip) | `usc50.xml` / `PRELIMusc50.htm` |
| 50 Appendix (eliminated; disposition stub only) | [50a XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc50a@119-149.zip) | [50a XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc50a@119-149.zip) | `usc50A.xml` / `PRELIMusc50a.htm` |
| 51 — National and Commercial Space Programs | [51 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc51@119-149.zip) | [51 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc51@119-149.zip) | `usc51.xml` / `PRELIMusc51.htm` |
| 52 — Voting and Elections | [52 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc52@119-149.zip) | [52 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc52@119-149.zip) | `usc52.xml` / `PRELIMusc52.htm` |
| 54 — National Park Service and Related Programs | [54 XML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc54@119-149.zip) | [54 XHTML](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc54@119-149.zip) | `usc54.xml` / `PRELIMusc54.htm` |
| 53 — [Reserved] | — | — | no file |

## Per-file SHA-256 (unpacked official title files)

These hashes are of the unpacked files in `us_code/xml/` and `us_code/xhtml/`. The same values are in `SHA256SUMS` and `SHA256SUMS.json`, which also cover the two all-titles zips and the official schema/CSS files. After a fresh download, run `sha256sum -c us_code/SHA256SUMS` from the `us_heart/` folder.

### XML (USLM)

| File | Bytes | SHA-256 | Official per-title zip |
|---|---|---|---|
| `us_code/xml/usc01.xml` | 284,795 | `1f9b77686bf538107fa13e0517a5d1577328f8f8b1574ad5c212a2dbd530a0ef` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc01@119-149.zip) |
| `us_code/xml/usc02.xml` | 8,758,710 | `f2e6cdad8fef54d399a5e56abc6879d17f326cf2d7c15aa3544a469acbcccd86` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc02@119-149.zip) |
| `us_code/xml/usc03.xml` | 859,812 | `e2e61d38c5c1cbe5aff1a1ee3eb064bc2f9caee5ded47f190c34027d3326927a` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc03@119-149.zip) |
| `us_code/xml/usc04.xml` | 291,119 | `fb698fb0bb1804cc4da601771d19dcf0a7ed93a1b3660cd3631e75e0827f7fa8` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc04@119-149.zip) |
| `us_code/xml/usc05.xml` | 18,954,299 | `31af7ea303c47ed5e521391fd4332983bb820bf201e7f74fd9fba3b57121fea1` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc05@119-149.zip) |
| `us_code/xml/usc05A.xml` | 1,610,407 | `d00dd15b03bc4fc258b4b246c6fef8f7ca97484f6914cc4fffb8ba3dc23560ec` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc05a@119-149.zip) |
| `us_code/xml/usc06.xml` | 6,340,022 | `945ecdc36a1ef2575bf24e113f97e9b8131149dae9013b8b84eee603ca3219cd` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc06@119-149.zip) |
| `us_code/xml/usc07.xml` | 28,769,311 | `07f7b209d13bca18928151b4b75eef19a42a0d90b5655f8940e220ff6909688e` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc07@119-149.zip) |
| `us_code/xml/usc08.xml` | 7,384,424 | `5f1b8cab47c38044b28050a3541a479ff4bc9e02f9d02cfcb5016116a2d8aefa` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc08@119-149.zip) |
| `us_code/xml/usc09.xml` | 109,532 | `25f190c12803d0f3a4be75c1a6a049c388dbf6de8eff057706bfebb1628c6c2f` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc09@119-149.zip) |
| `us_code/xml/usc10.xml` | 55,658,864 | `a364390d0804ca918034caa3fb7976aaa3c78cd547a341d439f010012e9d05f4` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc10@119-149.zip) |
| `us_code/xml/usc11.xml` | 4,377,159 | `564a95d8c9373bdb04a55ab3c90c337ba16ce9a224ae07ab465d9fdddab0179b` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc11@119-149.zip) |
| `us_code/xml/usc11a.xml` | 2,109,907 | `b34b9459f19377c8f8947d69cdc27fdc11c7d6bb7faf5adaf587a1f7f898b8bb` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc11a@119-149.zip) |
| `us_code/xml/usc12.xml` | 24,201,242 | `baa638df5e874e7360d8dab9b8189a2819661c22f9eb66bb7ba78c91beb1fd0f` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc12@119-149.zip) |
| `us_code/xml/usc13.xml` | 482,433 | `d9635df1ba59751778b22d7c4c2f8d9d80b301323fc03e9a78fa2e3c02011c61` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc13@119-149.zip) |
| `us_code/xml/usc14.xml` | 3,881,640 | `7a1c5434817981cfaffc2bdfd3698d301b9b7253904bb063a7f174242d07efce` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc14@119-149.zip) |
| `us_code/xml/usc15.xml` | 30,808,136 | `ed08f6d22da3ea2a6f1150b62879daf56e459da14818ed2a9d208e4fcd77e10c` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc15@119-149.zip) |
| `us_code/xml/usc16.xml` | 33,285,201 | `c8621fbb28d71ef9542e212a7be84956b848b878cdf8f52dd66384d3271df444` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc16@119-149.zip) |
| `us_code/xml/usc17.xml` | 2,719,872 | `6f71a34c468a0a80d0da8f5f23bb107846b4357483af03b6a627d47b369eca39` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc17@119-149.zip) |
| `us_code/xml/usc18.xml` | 12,138,748 | `ecfb2134cce62cb8975766f4f3a86e16a9b159bb30fa0ac6fcfc0bf418e0e107` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc18@119-149.zip) |
| `us_code/xml/usc18a.xml` | 2,034,700 | `6cffd9a4d1373278a00e0c89f90aa79bb76a25c0ebe719e34652842aa63c8a55` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc18a@119-149.zip) |
| `us_code/xml/usc19.xml` | 14,535,666 | `054f6677b9e32c64ceaa4e96a869ec4f9234ccddc04f6a33a857eea90899088c` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc19@119-149.zip) |
| `us_code/xml/usc20.xml` | 22,540,244 | `d87d86004d436a4d89846e6966c7c63655d0b591e7fc0df97dea264029998f96` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc20@119-149.zip) |
| `us_code/xml/usc21.xml` | 12,438,508 | `ff884aa67150c333d2d0d3a3b35d734726e5691bf9b22dd19d783fe3ae4247de` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc21@119-149.zip) |
| `us_code/xml/usc22.xml` | 29,245,166 | `1828ae07ec50c7b0975f078f944b353c2c0e997bbc0b344f94f611189274ae4a` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc22@119-149.zip) |
| `us_code/xml/usc23.xml` | 6,404,842 | `855ab5bb4d04f7349ab663c28474d05320f460d501c725a9fad015c1d5d41e8e` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc23@119-149.zip) |
| `us_code/xml/usc24.xml` | 662,264 | `94c2c1181ae96399cbc47db119daa544823cbcfc410208cc4ec7bfeca8328097` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc24@119-149.zip) |
| `us_code/xml/usc25.xml` | 10,501,729 | `8b5b9510e5fbd7e7d3af5af510051f3449da209e5be5678501c56a683d7f91a2` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc25@119-149.zip) |
| `us_code/xml/usc26.xml` | 55,905,749 | `ffe8f2bae04dcaf62d27c5f1d4ceeb480f30b4db44b417490e77320553bd692a` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc26@119-149.zip) |
| `us_code/xml/usc27.xml` | 235,323 | `fbc47ccb7adafeca651bc8925dc1a5d92be2b35d97a24bc66fdcd15f285e4c7a` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc27@119-149.zip) |
| `us_code/xml/usc28.xml` | 8,652,086 | `ceaed953c74edb0626e2dc64215b0a0e592b0a514de93b4279d1c350ec8745b9` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc28@119-149.zip) |
| `us_code/xml/usc28a.xml` | 4,667,098 | `c8c4d68606f9404deb71241eafbc61ced0c3e3670e20b334a8ae0fe5ff6e4cca` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc28a@119-149.zip) |
| `us_code/xml/usc29.xml` | 11,695,274 | `817426cc4eea5c63ead46d1caea4dde2f7bcad6354fae970f3052e6e2b280850` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc29@119-149.zip) |
| `us_code/xml/usc30.xml` | 4,348,332 | `6516ec179136a422d9187424b9bccec3ed8aadae511d47137ef09f1836169317` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc30@119-149.zip) |
| `us_code/xml/usc31.xml` | 8,813,693 | `485d242f9d80925bf0ed5e4c2d1d9fdcbdc85fd3414f18322382f400feb730e6` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc31@119-149.zip) |
| `us_code/xml/usc32.xml` | 901,984 | `068cf8b3d9fa2576646387f65f6085ceaf504e338e76d8bae5152089d36fd1ec` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc32@119-149.zip) |
| `us_code/xml/usc33.xml` | 12,712,662 | `d59389e40ba60f555e8eccc03e8c3b3d898bea6ea4c5b95219368b1b07a161cb` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc33@119-149.zip) |
| `us_code/xml/usc34.xml` | 8,874,893 | `dcec19de7d178b09f393cb3f0230d53211f3285566197c44bbfae7e733b2f96f` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc34@119-149.zip) |
| `us_code/xml/usc35.xml` | 1,855,348 | `96fdcd456a296bac134291eb132316e90c9e19bd52f5baff18904d1d81826e5f` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc35@119-149.zip) |
| `us_code/xml/usc36.xml` | 7,403,332 | `e7f38e751bfc2e676b3fff790e7aeae6e1bf4c6189970da45fe1e46f3cd072aa` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc36@119-149.zip) |
| `us_code/xml/usc37.xml` | 3,977,393 | `dfea68981fc6ccf1612c3f5fef146e3b298a8e35a9c23c98be8a6bc51edc3e41` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc37@119-149.zip) |
| `us_code/xml/usc38.xml` | 18,569,139 | `0e5d0acafcc2f9bbce4a8e17ebe053b76c1add2f9e87d68a27a237a92484bde3` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc38@119-149.zip) |
| `us_code/xml/usc39.xml` | 2,065,740 | `9f43f12ff7d4c33b2e86e9cfa8661b8ad85ec06866b8893750081bb6a808628e` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc39@119-149.zip) |
| `us_code/xml/usc40.xml` | 4,971,883 | `dc28f6710a341e2e493317e75b20ba45a6ff846411b469555cb8f51f6bab80f7` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc40@119-149.zip) |
| `us_code/xml/usc41.xml` | 3,317,745 | `258034d8cebf5e02e1ab479a0f08ad1ca519abe8e36eaa3f8c747352fbe1231c` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc41@119-149.zip) |
| `us_code/xml/usc42.xml` | 113,756,761 | `34a28c1d89bca8c224a53d69d55349a0f6c473e44f40dedd87569cea25300f20` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc42@119-149.zip) |
| `us_code/xml/usc43.xml` | 8,054,067 | `466f0b316f2a5acd679b24f34d9e4494b58a2838e871e488f7a1f04e63416749` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc43@119-149.zip) |
| `us_code/xml/usc44.xml` | 2,884,414 | `68f0fc691fd72d76f3e17ab55b7c3759be45f3115f3cb253727430d9ad8c2b20` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc44@119-149.zip) |
| `us_code/xml/usc45.xml` | 3,077,042 | `c4ed1762af84f3094edeb3bcf758093e808d736b0bac2c27d90cc17d1979dece` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc45@119-149.zip) |
| `us_code/xml/usc46.xml` | 9,810,460 | `0a09238277a51ed54a741a756894bb5a7da3d5dd18e2192cb0512b124f9c4d9b` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc46@119-149.zip) |
| `us_code/xml/usc47.xml` | 6,044,658 | `6699d70f67bc8a3915f6bcd4f330575093f96561e3b4f01158fab2b95c01390b` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc47@119-149.zip) |
| `us_code/xml/usc48.xml` | 4,650,636 | `03bef50122e69b0dd29a18c61d55a5537029cc9ed1652aac5cabcb390d768b4b` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc48@119-149.zip) |
| `us_code/xml/usc49.xml` | 26,907,950 | `bf096b43e26d6d227f16128d7b35518685a8cee3e32983ba06e8bcf1bd171c6e` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc49@119-149.zip) |
| `us_code/xml/usc50.xml` | 14,521,706 | `7d72a9a85a2242a7fff33c777234d939c02ebd5cb73a6bc663069738f95e16f0` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc50@119-149.zip) |
| `us_code/xml/usc50A.xml` | 1,627 | `3a0d5e343c66a1a7c191f3ca29ef605cdbec5e5d903df79d3950ef3751267878` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc50a@119-149.zip) |
| `us_code/xml/usc51.xml` | 2,858,124 | `46557998452adb2da4f3ff2f0689b2a3f6dfb84cabf2957b42322166c715a834` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc51@119-149.zip) |
| `us_code/xml/usc52.xml` | 1,790,311 | `b93e2a296c113b48c7d797c41b0739326421705a97af1fe205d997439ca5fe66` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc52@119-149.zip) |
| `us_code/xml/usc54.xml` | 3,239,838 | `c3cb93c0c5c2fbbbc7c88a118eb77cb545bff0f78b06340e8e7bd6302f789b2e` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/xml_usc54@119-149.zip) |

### XHTML

| File | Bytes | SHA-256 | Official per-title zip |
|---|---|---|---|
| `us_code/xhtml/PRELIMusc01.htm` | 204,952 | `a0f152988a3f2cd0097cd5c960b3340d07d42ec0582d874f5d51509375468e50` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc01@119-149.zip) |
| `us_code/xhtml/PRELIMusc02.htm` | 6,513,697 | `c7ee8086aef0454765d0c3a1caf6af59ba3c4851f76f6c4f641fd94b3480b1b4` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc02@119-149.zip) |
| `us_code/xhtml/PRELIMusc03.htm` | 634,648 | `ccb853f2926497e6596018672de24cda26561448d326ff076b81c8d42742d4d2` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc03@119-149.zip) |
| `us_code/xhtml/PRELIMusc04.htm` | 210,561 | `8b3f29f55fa6ef31780c2d00275dd3a7296234da3b5e941a98d495333fca06f7` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc04@119-149.zip) |
| `us_code/xhtml/PRELIMusc05.htm` | 12,476,300 | `92eaf095cba061cb1e9f7accf8e66357a30a20a108239050319b437b5b15856c` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc05@119-149.zip) |
| `us_code/xhtml/PRELIMusc05a.htm` | 1,425,084 | `1840709ff1c65f9a021af3e95f45071dce0c5f818091d79a79b64c0a5caf3cb1` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc05a@119-149.zip) |
| `us_code/xhtml/PRELIMusc06.htm` | 4,301,091 | `5ff3883f6b410538134aafb8d0811a31b8209382e9ecf6b1388f9d8fd7a0120f` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc06@119-149.zip) |
| `us_code/xhtml/PRELIMusc07.htm` | 19,869,636 | `e5a7ac299d150407425704c89f5a96c24d5be5cafb8504e9762d31f0d785a1f5` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc07@119-149.zip) |
| `us_code/xhtml/PRELIMusc08.htm` | 5,180,604 | `73c51c77537d03eca26f5042d1d0506d04d1b1a244eeb1d36bc27f75d1a49e13` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc08@119-149.zip) |
| `us_code/xhtml/PRELIMusc09.htm` | 87,837 | `090c3d12bd209059e520be152abede0ce7fbdd8f21d9b1116eb571add791ac62` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc09@119-149.zip) |
| `us_code/xhtml/PRELIMusc10.htm` | 37,794,150 | `707b15f436272153611cf5f7d00893339a5a0dc2fe82cffb25bbe888854f0b11` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc10@119-149.zip) |
| `us_code/xhtml/PRELIMusc11.htm` | 3,020,166 | `bdba2a8f6143d265095cf74159a987d2e7c2ed4ccdd28ae68107075f4daf6d49` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc11@119-149.zip) |
| `us_code/xhtml/PRELIMusc11a.htm` | 1,701,032 | `15c5327f4a9d4b8b18622b6f05e5a656688dedb26173731b8ab5340433f46ec6` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc11a@119-149.zip) |
| `us_code/xhtml/PRELIMusc12.htm` | 17,211,017 | `a1233ae8541f6c99bad3b42cf61c73233fc098eacee1167661405dc20911c10d` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc12@119-149.zip) |
| `us_code/xhtml/PRELIMusc13.htm` | 377,199 | `fdb64f52734eb10f44b16f10da7ca58b9176dcdd74056f342596ae110a83b17b` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc13@119-149.zip) |
| `us_code/xhtml/PRELIMusc14.htm` | 2,700,637 | `1b4613ef7f7389f5d8c4bd3857989dc3dbd652aed1573f69ad408cb96da45b01` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc14@119-149.zip) |
| `us_code/xhtml/PRELIMusc15.htm` | 21,695,627 | `3e100118bae1214e75871b42c94949b1dadf83c07e38b65c8efa11f08d7e685d` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc15@119-149.zip) |
| `us_code/xhtml/PRELIMusc16.htm` | 24,827,950 | `02de8900ccba378dc2ab47dc097fe6a104717de350f349810621c9a10ed2a3e7` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc16@119-149.zip) |
| `us_code/xhtml/PRELIMusc17.htm` | 2,059,846 | `ccb8bf22d7ca0cbe1c9c23463e498d1da8a33e4c1ba50c7b13fa5915b2655e21` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc17@119-149.zip) |
| `us_code/xhtml/PRELIMusc18.htm` | 8,988,139 | `cc333aa55b30e68ac974b097d4ad2554eed06cf9c239c1780b7335a5cf8594a9` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc18@119-149.zip) |
| `us_code/xhtml/PRELIMusc18a.htm` | 1,749,581 | `abba40bab31c5097bcfca2f5187ba7a56916074f8af7da659006ea30f9963245` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc18a@119-149.zip) |
| `us_code/xhtml/PRELIMusc19.htm` | 10,330,934 | `3e44c5d6bde2a9ebcfb590670565d1734e26a0cfc31af99b3d4e4f816726f517` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc19@119-149.zip) |
| `us_code/xhtml/PRELIMusc20.htm` | 15,498,978 | `78f3485b7ef5b34bb2a460a71b7ec7569c567002854a0e1cc2e665c967a4679a` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc20@119-149.zip) |
| `us_code/xhtml/PRELIMusc21.htm` | 8,491,095 | `144cdb36bc207ff505a6e381e36a1a38b7bdcb7dad8940552110ed70e5430e75` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc21@119-149.zip) |
| `us_code/xhtml/PRELIMusc22.htm` | 21,567,962 | `ffd8568567348479ce9abb01e3c90c1d2cbf4aaf4deb7ca45c19d25969c2db91` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc22@119-149.zip) |
| `us_code/xhtml/PRELIMusc23.htm` | 4,254,221 | `fef3fc5da266e1c8bf88f7d54d9fef8edc327e96305682fa8c1d080a01367982` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc23@119-149.zip) |
| `us_code/xhtml/PRELIMusc24.htm` | 503,348 | `c17a30dcc470ea87383c18ea10e9a2f16f15d584daa1000ed447b02d50008cea` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc24@119-149.zip) |
| `us_code/xhtml/PRELIMusc25.htm` | 7,774,016 | `e5257b4b70e878c6a74c03904c0c5dadfb58445dea6d56a63d02edb742dfa61b` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc25@119-149.zip) |
| `us_code/xhtml/PRELIMusc26.htm` | 36,464,828 | `50a60d164f7c35d1990e4cc1a0bf28a986943e3a437d50492dbb146fa1bbc15d` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc26@119-149.zip) |
| `us_code/xhtml/PRELIMusc27.htm` | 184,214 | `f558cce7290646ec11324f91c9a6b769e87cc87bdc8f6ef51822e1029ce86ca2` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc27@119-149.zip) |
| `us_code/xhtml/PRELIMusc28.htm` | 6,126,568 | `a620474f1b723ea41a4b1309659715bde2f325f9064c7fac4804c22a5c8532cc` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc28@119-149.zip) |
| `us_code/xhtml/PRELIMusc28a.htm` | 4,016,154 | `8f387469051585c0d0c7f91e89f4a11d6be69d15db6feb2da76246a710c27256` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc28a@119-149.zip) |
| `us_code/xhtml/PRELIMusc29.htm` | 7,986,173 | `d5007847137691b68cb5772d590ec4a0fe37be5801d0bf05997d224e653ecb8f` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc29@119-149.zip) |
| `us_code/xhtml/PRELIMusc30.htm` | 3,412,890 | `45b46b271369a4b2569851aadff8eb1d170a900191ce2a0354eeaad8a00d1b01` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc30@119-149.zip) |
| `us_code/xhtml/PRELIMusc31.htm` | 5,498,074 | `e6571b94215c45c6fb5d94bd411974425894cf161de94a7b7e55e29f965e8880` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc31@119-149.zip) |
| `us_code/xhtml/PRELIMusc32.htm` | 563,354 | `985c8c57d4d0597aeade3d40ecce0285420315c011047a59abdfa2ef43d74f1f` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc32@119-149.zip) |
| `us_code/xhtml/PRELIMusc33.htm` | 9,175,457 | `4581282c37207ea5362133b2d75c0526cc7fb7abb5aae3845af51808da688ce2` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc33@119-149.zip) |
| `us_code/xhtml/PRELIMusc34.htm` | 6,080,461 | `a55d18b09c78f0cc9d57e34d0ab8c5cf4e5c71860e00d9188e909504df7603aa` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc34@119-149.zip) |
| `us_code/xhtml/PRELIMusc35.htm` | 1,392,035 | `38b908ced8da511c7dfad312180dc36eb3af7e542a0b582e9ebcc7f959e3ac08` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc35@119-149.zip) |
| `us_code/xhtml/PRELIMusc36.htm` | 4,111,329 | `d3abd446693aeef829f9fe63c9020dd936d2a3d92b51c7a1958292694e59eab2` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc36@119-149.zip) |
| `us_code/xhtml/PRELIMusc37.htm` | 2,426,890 | `52e749d55cb1cd3cd13b6b51769a3c5920a48bbca54000d30a60c76b3ae3be65` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc37@119-149.zip) |
| `us_code/xhtml/PRELIMusc38.htm` | 12,837,724 | `a0188ff0a57e071a78ae377a29997f1afff3f789dd3b9d1eabab664765352b0d` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc38@119-149.zip) |
| `us_code/xhtml/PRELIMusc39.htm` | 1,278,584 | `0c7d506fde1454eea629dfacaa54fa309e23fbd4c6070c7791a8cee584167de0` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc39@119-149.zip) |
| `us_code/xhtml/PRELIMusc40.htm` | 2,944,177 | `d15d2ad685dcd25f4849e79d068cf6ed9ddfb5d51aaa1c82cb29c3ae0c4eb0e7` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc40@119-149.zip) |
| `us_code/xhtml/PRELIMusc41.htm` | 2,001,097 | `bdeb4396246e1cef962c4dbd1743ee1912e045ef218de63ff0fd075f2a35c254` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc41@119-149.zip) |
| `us_code/xhtml/PRELIMusc42.htm` | 79,242,380 | `21b848ead0c409044faf57144dea9b7e14721f466518036529d2167097a7782d` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc42@119-149.zip) |
| `us_code/xhtml/PRELIMusc43.htm` | 6,254,660 | `2aafe94a01b511ba442babb496462fae215d92e6bc9ba500805abb8225381f67` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc43@119-149.zip) |
| `us_code/xhtml/PRELIMusc44.htm` | 2,122,888 | `8d9c670f404c10ecff539aad12c0f567e6f87241689abd04996daaa81bac8f58` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc44@119-149.zip) |
| `us_code/xhtml/PRELIMusc45.htm` | 2,300,380 | `97ec7ac6730a730cf2af6fabfbd9fc6c34e2829dbc51c3e71dead212038c1a28` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc45@119-149.zip) |
| `us_code/xhtml/PRELIMusc46.htm` | 6,044,961 | `00490b2f59dfcace520b9a0c45a666e0d279465b26d6277b4ed4a555e9298cf1` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc46@119-149.zip) |
| `us_code/xhtml/PRELIMusc47.htm` | 4,161,549 | `df263b5bfb35aab1fd657fbae0932b89d8bb2b4e706a801cd61d636c16cd892b` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc47@119-149.zip) |
| `us_code/xhtml/PRELIMusc48.htm` | 3,542,300 | `3fcccfb172720651b3fc1090f06ae3208dde5a20bf2edd85d311a7604f1dd373` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc48@119-149.zip) |
| `us_code/xhtml/PRELIMusc49.htm` | 16,812,663 | `dacb1604cb85fd676ec8232f9d840efa2f031b20c46785f2f53997465536d287` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc49@119-149.zip) |
| `us_code/xhtml/PRELIMusc50.htm` | 10,260,683 | `6748dac2bcffb5718de8833c2e278079c6ea58e21f030607661b42555f71b177` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc50@119-149.zip) |
| `us_code/xhtml/PRELIMusc50a.htm` | 1,891 | `1a8c0404f5eca42f878a74c992023774168f8cdcaaaf44663fece98bae1673a1` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc50a@119-149.zip) |
| `us_code/xhtml/PRELIMusc51.htm` | 1,824,205 | `6b0fc6c57165aa90deff125ab5ef8fdd09deed59698bb1cf92d94821f32e0800` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc51@119-149.zip) |
| `us_code/xhtml/PRELIMusc52.htm` | 1,250,676 | `02d294d1e69b27a8e87dfe93de419aa5c80bcf20ff4e55065f0f785a9853a079` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc52@119-149.zip) |
| `us_code/xhtml/PRELIMusc54.htm` | 1,890,468 | `2f014d80ed32847d8f3b9be3dc6e261d6c59645faa2f44e355a7743e163a1314` | [zip](https://uscode.house.gov/download/releasepoints/us/pl/119/149/htm_usc54@119-149.zip) |

The official CSS files that sit beside the titles (not inside the all-titles zips) are:

- `us_code/xml/usctitle.css` — `2c0abf90ebf9f0e9309df9888d19d43fc55aeb0d0bd3200c4d1a9129369d12d1` (from schemaandcss.zip)
- `us_code/xhtml/usc.css` — `6997ffefbbbb592ff42e9bd267c643758e0fb234be91318b39770be9eaf7ee2d` (from uscxhtmlcss.zip)

## How to fetch and verify

From the `us_heart/` folder, you can run the script `us_code/fetch_and_verify.sh`. It does the same steps as below.

```bash
# Run from us_heart/. Needs curl, unzip, and sha256sum.
set -euo pipefail
UA="Mozilla/5.0 (compatible; US-Code-fetch/1.0)"
BASE="https://uscode.house.gov/download/releasepoints/us/pl/119/149"
mkdir -p _work/us_code us_code/xml us_code/xhtml

curl -fL -A "$UA" -o _work/us_code/xml_uscAll@119-149.zip \
  "$BASE/xml_uscAll@119-149.zip"
curl -fL -A "$UA" -o _work/us_code/htm_uscAll@119-149.zip \
  "$BASE/htm_uscAll@119-149.zip"

# Confirm the zips themselves:
echo '7ead045c77299322311192edd8c93d282af0ba1634f9721600d81128e6e7d0b0  _work/us_code/xml_uscAll@119-149.zip' | sha256sum -c
echo 'a9267548abe0f0f5f21b8c5cfc597ba15c1974ac828e3bb580069a157ff9a33f  _work/us_code/htm_uscAll@119-149.zip' | sha256sum -c

unzip -o -q _work/us_code/xml_uscAll@119-149.zip -d us_code/xml
unzip -o -q _work/us_code/htm_uscAll@119-149.zip -d us_code/xhtml

# Official CSS, from the files already in us_code/resources/:
unzip -o -q -j us_code/resources/schemaandcss.zip usctitle.css -d us_code/xml
unzip -o -q -j us_code/resources/uscxhtmlcss.zip usc.css -d us_code/xhtml

# Confirm every unpacked title file (and the zips, CSS, and schema files):
sha256sum -c us_code/SHA256SUMS
```

A matching set of hashes means you have the same Official@119-149 files that were downloaded on 2026-12-03. If OLRC publishes a later release point, the current zips and the hashes here will no longer match; that would mean the official current Code has moved, not that this manifest was wrong on the day it was taken.

To fetch a single title instead of the all-titles zip, curl the per-title URL from the table above and unzip it into `us_code/xml/` or `us_code/xhtml/`, then check that file with `sha256sum` against the row in `SHA256SUMS`.

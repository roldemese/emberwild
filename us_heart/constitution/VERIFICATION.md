# Verification — U.S. Constitution draft

Checked 2026-12-02 (America/Los_Angeles). DRAFT. On main since 2026-12-04.

## Method
1. Text pulled by script from three National Archives transcription pages (see header in `constitution.md`). Nothing retyped.
2. Diffed word-by-word (case and punctuation ignored) against two other official sources:
   - **Senate.gov** — [Constitution of the United States](https://www.senate.gov/about/origins-foundations/senate-and-constitution/constitution.htm) (fetched 2026-12-02): 7,496 of 7,623 words match in sequence; the rest are listed below.
   - **GPO/govinfo** — [House Document 110-50](https://www.govinfo.gov/content/pkg/CDOC-110hdoc50/pdf/CDOC-110hdoc50.pdf) (2007 edition, PDF text layer): all of the Constitution and amendments located; differences listed below.
3. Constitution Annotated (constitution.congress.gov) refused automated fetch (403 bot check and a fetch timeout), so it was not used. UNVERIFIED against that site.

## Differences found (none change meaning; Archives text kept)
- **Spelling modernized by Senate.gov and GPO, original kept by Archives:** defence/defense, controul/control, independance/independence, behaviour/behavior (GPO only).
- **"it's inspection Laws"** (Art. I, s.10): the Archives keeps the parchment's apostrophe; Senate and GPO print "its".
- **Art. II, s.1 and the 12th Amendment, "the Representation from each State":** Archives and GPO agree. The Senate page's Article II reads "Representatives" in one place (Senate page differs from the other two).
- **Art. III, s.2 "shall be a Party":** Archives and Senate agree; the GPO PDF text reads "will be a party" (GPO outlier).
- **1st Amendment "or the right of the people":** Archives and Senate agree; the GPO PDF text layer reads "of the right" (GPO outlier, likely a scan/OCR error).
- **22nd Amendment "a term to which some other person":** Archives and Senate agree; GPO PDF text reads "a term of which" (GPO outlier).
- Archives editorial notes (which clause an amendment changed) and the signers block are Archives-only; the Senate page uses a different layout for them.

## Count check
- Articles: 7 (I–VII). Sections: I = 10, II = 4, III = 3, IV = 4; V–VII are single-text articles. Preamble present.
- Amendments in `constitution.md`: **27** headings. In `constitution.json`: **27** records, numbered 1–27, Roman numerals checked against the number by script.
- Amendments I–X: 10 (Bill of Rights, ratified Dec 15, 1791). Amendments XI–XXVII: 17. 10 + 17 = 27.
- Amendment XVIII is included as printed (repealed by the 21st Amendment).
- 27th Amendment: Archives header "Originally proposed Sept. 25, 1789. Ratified May 7, 1992."
- Amendments with Archives "Passed by Congress / Ratified" lines: 17 of 27 (the first ten carry the single Bill of Rights ratification date, Dec 15, 1791, in the page note).

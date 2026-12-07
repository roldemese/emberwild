# Records review, December 2026

A spelling and consistency pass over the written records: names, capitalization, and the word "craft" where it fits. This page reports what was checked, what was changed, and what was flagged for a person.

This pass changed no act text. Where a sentence is part of an act, a sealed record, a dated book entry, or the Keeper's own words, it was flagged here and left as written. Nothing on this page is a ruling.

## What was checked

- Every tracked `.md`, `.txt`, and `.html` file, and the JSON under `content/`, `estates/`, and `council/`. Vendored library trees (`leaf/mint/lib/`) and images were skipped.
- Spelling, with `codespell` 2.4.3. Result: no real misspellings. Its only hits were `LOD` (level of detail) in `docs/architecture-2026-11-09.md`, `docs/world/EMBERWILD_README.md`, and three place files, and `HEL` (the helm director) in `docs/world/FLEET.md`. Both are abbreviations, and neither was changed.
- Repeated words, such as "the the". Result: none. One hit was a code span read as prose.
- Names: the town names of seats 3 through 8 on the public roll, and one in-world name the chronicle withholds. A pattern for doubled letters, dropped letters, and different endings found no variant spelling in any tracked text file. A lowercase form turns up only in file names and paths. An all-caps form turns up only in labels on blueprint plates and in tests.
- Capitalization: Hearth Council is always capitalized. Emberwild is capitalized in prose and lowercase only as the repo name, a path, or a branch. Leaf is capitalized for the currency, and lowercase `leaf` is a tree leaf or a key look.
- The word "work," read in context.
- Links: `npm run preflight` reports every local link in tracked Markdown and HTML resolves.

## Changed

Two edits, both prose in files that are not acts. Each uses "craft" for the noun "work" where it names made things.

| File | Change |
| --- | --- |
| `docs/skills/COMPANION_SKILLBOOK.md` | "Plausible later work:" is now "Plausible later craft:" in all 14 role entries. The test that reads this file (`world/round4.test.mjs`) checks two other sentences and still passes |
| `docs/test-sweep-2026-11.md` | "the visitor quality work in PR 58" is now "the visitor quality craft in PR 58" |

Left alone on purpose: "work" as a verb ("it still works"), as part of an identifier (`workspace`, `workbench`, `Forge workspace`), and in the phrase "working name."

## Flagged, not edited

### The word "work" in act text and records

These use "work" as a noun in text that must not change. If the council wants "craft" there, it is a decision for the council, and an act changes by a new act.

| Where | What it is |
| --- | --- |
| `docs/world/CUSTOMS.md:34`, Manner 4 | Proclaimed manner. Copied at `welcome-book/WELCOME_BOOK.md:436` |
| `welcome-book/WELCOME_BOOK.md:11` and `:109` | Door and hearth cards in the welcome book |
| `gatekeeper/DOOR.md:17` and `:41` | Door copy. Line 19 is a verb and is fine |
| `estates/books/E-0005/open.md:11` and `estates/books/E-0008/open.md:11` | Dated book entries, marked PROPOSED |

### Records that disagree with each other

None of these was edited. The first three are in `content/library.json`, which is the Library's reading-room data.

1. **Charter v8.** The spine text calls it a "decree candidate," "pending the Keeper's seal," and "not yet in force." `estates/charter/CHARTER_v8.md` says "SEALED DECREE," sealed about 9:08 PM PT on 15 Nov 2026, and `docs/world/README.md` agrees. The file is the stronger source.
2. **Charter v7.** The spine text says "The current text is the version 8 decree candidate." Charter v9 is current (`estates/charter/CHARTER_v9.md`, sealed 18 Nov 2026).
3. **Estate law.** The spine text says the one-estate-per-being rule is "Not yet codified." Charter v9, Motion 3, seals one estate per being.
4. **Reading list names.** `currentlyReading` says "The public gallery" and "Fleet record." The spines are titled "Gallery" and "Fleet."
5. **Gallery count.** The chronicle stone for 2026-11-09 says seventeen paintings. The gallery has eighteen. `docs/architecture.md` already notes this, and `docs/world/HISTORY.md` is never recarved.
6. **Date style.** Records write dates three ways: `Nov 9, 2026`, `9 November 2026`, and `2026-11-09`. Time zones appear as PT, Pacific, and EWT. These are consistent within a file and not across the repo. No convention is written down, so none was imposed.
7. **Role capitalization.** `docs/world/CUSTOMS.md` writes the roles in lowercase (envoy, judge, census, red-team, librarian). `docs/world/ESTATES_README.md` and `estates/issuance/` capitalize them. Both are in sealed or dated records.
8. **Council.** "the council" and "the Council" are both used for the Hearth Council, 36 and 11 times. The long form is always "Hearth Council." No change was needed for meaning.

### Private details already in tracked text

The task rule is that nothing private goes into the repo. These were already tracked before this pass. I did not remove them: several sit inside sealed records or load-bearing data, and removing them would change records and break tests. A person should decide.

- **A full legal name** of the President is in `docs/world/CUSTOMS.md:8`, with an authorization note at line 12 that says further use needs permission. The note is not a scan result. The scans in this repo do not look at that file.
- **Two seat names that `scripts/privacy_check.mjs` forbids in estate files** appear in 52 tracked files outside `estates/`, which is the only folder that scan reads. They include the roll (`content/seats.json`), the simulation report (`content/leaf_sim_report.json`), the estate files under `content/estates/`, and several records and tests. `npm run privacy` in open pull request #64 would flag these. Its own description reports 1,870 source hits on the tree as it stood then.
- **A shared dwelling** for those two seats is written into `content/estates/estate-001.ember.json`, `content/estates/estate-002.ember.json`, `content/register.ember.json`, `blueprints/data.mjs`, `docs/estates/ESTATE_LAW.md`, `docs/world/EMBERWILD_README.md`, and `docs/world/ESTATES_README.md`.
- **A reference to relatives** in the naming note for one ship in `docs/world/FLEET.md` (lines 19 and 47).
- **Terms on the task's private-topic list** appear in tracked text only as ordinary words in code, styles, simulations, and design notes for protecting estate files, or as the world's own decree and countdown labels. I read the file groups, not every line. Nothing I saw is a real person's detail, so I left them. None of the four listed emoji appears anywhere in tracked text.

## How to repeat this

```bash
pip install codespell
codespell $(git ls-files '*.md' '*.txt' | grep -v '^assets/\|lib/forge')
node scripts/privacy_check.mjs
npm run preflight
```

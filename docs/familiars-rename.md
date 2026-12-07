# Familiars rename

Sitting B, sealed at 1:04 AM PT on 2026-11-28, put the familiars wording in force. The source line is `Hearth Council Sitting B 2026-11-28, sealed 1:04 AM PT`.

The work follows the 25 November order: user-facing wording first, identifiers after. Privacy guards still match both `pet` and `familiar`. The line `No household pet` in `white-house/README.md` is unchanged. `No household pets` in `village-corners/meal-house.html` is unchanged. `docs/world/HISTORY.md` is unchanged. The sealed C-15 sentence still begins `A pet-name edit is a logged, dated entry`. M-7's sentence is unchanged. Courtroom quotes of those lines stay exact excerpts.

## What changed

`council/flags.json` turns on `familiars`, `familiarsAmendment`, `m8`, and `c16`. Every other flag stays off, including `d9`, `d10`, `d11`, `d12` (the held veto-sentence draft), `c17`, `legitimacy`, and the Q1, Q7, and Q11 options.

The register number D-12 is the Familiars read-as decree, because a number is given when an item takes effect. The held veto-sentence draft keeps D-12 as a noted old label and takes D-13 when it takes effect. C-17 stays held.

C-15's title on the shelf is now `Offices, Familiars, Names and Suggestion Box`. C-15 §2 is `Familiars per being`: up to 2 familiars per residence, shared, may be out in the public realm at one time, and the cap can change later. M-7 §6 edits one familiar's own name and does not change the category word.

Leaf stays at 0. The roll stays 8 + 0 + 134 = 142.

## Counts

Counted from `git diff` against `main` at the time of this note, over `*.mjs`, `*.md`, `*.json`, `*.html`, `*.ts`, and `*.txt`. A whole word is `pet`, `pets`, `familiar`, or `familiars`.

| Count | What it is |
| --- | --- |
| 112 files | In the full diff, including generated chronicle and welcome-book files |
| 403 | Whole words `pet` or `pets` removed |
| 182 | Whole words `pet` or `pets` added back, where the word stays on purpose |
| 505 | Whole words `familiar` or `familiars` added |
| 42 | Whole words `familiar` or `familiars` removed from older alias notes |

The added familiar words include the new in-force sentences, not only replacements.

## Left as written

| Left as written | Why |
| --- | --- |
| `white-house/README.md`, `No household pet` | Privacy line. Sitting B keeps the phrase. |
| `village-corners/meal-house.html`, `No household pets` | The same privacy line, plural. |
| C-15's pet-name sentence, and M-7's sentence, in `rules/rules.mjs` | The sitting did not replace those sentences. New clauses sit beside them. |
| `docs/world/HISTORY.md` | Not edited. A courtroom quote of the lunch-scrolls line still matches it. |
| `estates/pets.json`, `estates/pets.mjs`, `estates/PETS.md` | Shelf paths the chronicle cites. `estates/familiars.mjs` re-exports the roster module. |
| Place id `pet-store` | An address. The room title is Familiar store. |
| JSON capacity key `pets`, and `rules.pets` | Readers also accept `familiars`. The stored key stays so the generated world still validates. |
| Reason codes `pets-out-cap`, `pets-do-not-speak`, and `pet-residence` | Machine codes. The sentences a person reads say familiar. |
| Rule id `PET_NAME_EDIT`, feed kind `pet-name` | The sealed rule's id. `editFamiliarName` calls the same function. |
| `petition`, `petitions`, `Neopets` | Not this word. |

## Identifiers that moved

| Now | Still accepted |
| --- | --- |
| Wire role `familiar` (`FAMILIAR_ROLE`) | A join with `pet` is stored as `familiar`. Counts publish both `familiar` and `pet`. |
| Role option in the hearth door | The familiar fields are `#familiar-fields` and `#familiar-estate`. |
| Case id `three-familiar-stroll` | The old id is not a shelf address. |

## Privacy

`COMPANION_WORD` matches `pet`, `pets`, `familiar`, and `familiars` as whole words. A sentence that names a roster creature is dropped. A sentence that only uses the category word is kept, including `Pets do not speak.` and `A familiar waits.` The note is `[One sentence naming a pet or a familiar is not carried here.]` The deny list keeps both `pets` and `familiars`, and the check id stays `no-pet-name`.

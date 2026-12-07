# Partition plan, 4 December 2026

PLAN ONLY. This file proposes where each part of the tree would live. It does not move, rename, or delete a file. Nothing moves until the Keeper says. Leaf stays at 0.

The tree at `bb9719d` holds 1,133 tracked files in 37 top-level entries. Four partitions are proposed inside Emberwild: **council**, **records**, **library**, and **Leaf**. Two more homes are needed to hold what is not one of the four: **lands**, for the walkable map and its runtime, and the root, for the build, the tools, and the tests. The 🇺🇸 heart is not Emberwild either; it has its own home at `us_heart/`, outside the four partitions. A short list of work that is not Emberwild is named at the end, so it can move to its own tree.

## The four partitions

**council** is how rules are made, heard, and checked. Proposals, flags, the rules record, the moot court, the hearing, the clocks of a hearing, and the audits of the rules.

**records** is what happened and who holds what. The chronicle and its verifier, the estates and their books, the door and its register, the roll and the census.

**library** is what a reader reads. World lore, papers, art, blueprints, the atlas, the Welcome Book, the guest room, and the forge notes.

**Leaf** is the 🍂 ledger, the reference mint, the 🔥 mint, their rules, and the Leaf sims. The 🔥 is a separate token. It sits here because its mint shares the Leaf's guards and audits.

## Proposed layout

```
emberwild/
  README.md, package.json, package-lock.json, .gitignore, .github/
  tools/            build, serve, generate, validate, export, bench (root, unchanged)
  scripts/          preflight, packager, stress (root, unchanged)
  packages/         runtime, presence, shared (root, npm workspaces)
  us_heart/         the 🇺🇸 heart (its own home, as today)

  council/
    flags.json, flags.mjs, packet.mjs        (as today)
    proposals/, proposed/                    (as today)
    proposals/drafts/LUNCH_SCROLLS_DRAFT.md  from docs/world/
    rules/                                   from rules/
    courtroom/                               from courtroom/
    hearing/                                 from hearing/
    workbench/                               from workbench/
    watchtower/                              from watchtower/
    audit/                                   from audit-suite/
    docs/                                    from docs/council/, docs/council-flags.md, docs/familiars-rename.md
    SEAMS.md                                 from the root

  records/
    chronicle/                               from chronicle-atlas/
    verifier/                                from verifier/
    estates/                                 from estates/ (charter, books, trust, issuance, holdings, pets, familiars)
    estates/docs/                            from docs/estates/
    estates/tools/                           from tools/estates/, tools/vault/
    gatekeeper/                              from gatekeeper/ (door, register, guest log, knock, mail, drill, returning)
    census-sim/                              from census-sim/
    data/                                    from content/chronicle.json, register.ember.json, seats.json, customs-stone.json

  library/
    world-lore/                              from docs/world/ (less the draft scrolls)
    papers/                                  from docs/GUIDING_PRINCIPLE.md, docs/skills/, docs/community-lessons/
    forge-notes/                             from docs/architecture*.md, PERFORMANCE.md, quality, stress, and test-sweep passes, docs/round3/, docs/round4/
    art/reference/                           from assets/reference/ (and the root reference link)
    art/screenshots/                         from docs/screenshots/
    blueprints/                              from blueprints/
    ember-studio/                            from ember-studio/
    atlas/                                   from atlas/
    welcome-book/                            from welcome-book/
    guest-room/                              from white-house/
    librarian/                               from librarian/ (the draft index of active acts)
    content/library.json                     from content/

  leaf/
    ledger.mjs, lessons.mjs, sim.mjs, guards  (as today)
    mint/                                    (as today, Solidity reference mint)
    fire/                                    from fire/
    data/                                    from content/leaf_rules.json, lessons_rules.json, leaf_sim_report.json, leaf_sim_supply.svg
    docs/                                    from docs/LEAF_BRIDGE_PAPER.md, LEAF_SIM.md, RUG_PULL_LESSONS.md, docs/security/
    sims/                                    from sims/ (the Leaf half only, see below)
    counter/                                 from leaf-counter/

  lands/
    content/                                 from content/ (places, estates, island, map, world, rules, models)
    harbor/                                  from harbor-showcase/
    solstice/                                from solstice/
    corners/                                 from village-corners/
    paper.mjs, tour.mjs, fleet-walk.mjs      from world/
    mirrors/                                 from mirrors/
```

## Where each top-level entry goes today

| Today | Files | Proposed home |
| --- | --- | --- |
| `council/` | 17 | council |
| `rules/` | 5 | council/rules |
| `courtroom/` | 7 | council/courtroom |
| `hearing/` | 3 | council/hearing |
| `workbench/` | 5 | council/workbench |
| `watchtower/` | 9 | council/watchtower |
| `audit-suite/` | 12 | council/audit |
| `SEAMS.md` | 1 | council |
| `chronicle-atlas/` | 28 | records/chronicle |
| `verifier/` | 4 | records/verifier |
| `estates/` | 59 | records/estates |
| `gatekeeper/` | 27 | records/gatekeeper |
| `census-sim/` | 5 | records/census-sim |
| `docs/` | 105 | split across council, records, library, and Leaf |
| `assets/`, `reference` | 84 | library/art |
| `blueprints/` | 8 | library/blueprints |
| `ember-studio/` | 11 | library/ember-studio |
| `atlas/` | 3 | library/atlas |
| `welcome-book/` | 7 | library/welcome-book |
| `white-house/` | 14 | library/guest-room |
| `leaf/` | 116 | leaf |
| `fire/` | 3 | leaf/fire |
| `sims/` | 233 | leaf/sims, less the work named below |
| `content/` | 195 | lands/content, with the records and Leaf data split out |
| `harbor-showcase/` | 14 | lands/harbor |
| `solstice/` | 6 | lands/solstice |
| `village-corners/` | 6 | lands/corners |
| `world/` | 6 | lands |
| `mirrors/` | 2 | lands/mirrors |
| `packages/`, `tools/`, `scripts/`, `.github/` | 126 | root, unchanged |
| `backups/` | 7 | stays in the tree for now, see below |
| `us_heart/` | 121 | its own home, the 🇺🇸 heart |

## Not Emberwild: move out

### Citizen dividend work

A $500 per-adult credit, paid from the Treasury, with an SSI rule, a statute sentence, and payment rails at the scale of every adult citizen. This is policy work for the country. It is not Emberwild, and it does not touch the Leaf ledger. It is mixed into `sims/` file by file, so it moves file by file.

- `sims/forge3/`: layers 1 (households), 2 (treasury), 6 (slope), 7 (SSI), 8 (reserve), 12 (gap), 13 (statute), 14 (fill), 16 (old TGA), 17 (spend-down), and 19 (backstop). Also their `out/` files, `data/tga*.csv`, `GAP_PLAIN.md`, and decisions 1 to 6 in `DECISIONS.md`. Layers 3, 4, 5, 9, 10, 11, 15, 18, and 20 are Leaf inheritance, governance, and Keep work, and they stay in `leaf/sims/forge3/`. `paper.py` holds constants for both halves and has to be split.
- `sims/citizens/`: the 10,000,000-adult synthetic draw projected to 245.3 million adult citizens.
- The national identity and payment-rail runs: `sims/round3/identity.py`; `sims/round4/item01_identity.py`, `item01b_tighter.py`, `item09_attacks.py`, `priority_a.py`, and `rails_and_audit.py`, with their results (01, 01b, 02, 03, 09, 19, 22); `sims/round5/` Python runs (`matcher.py`, `near_ssn_*.py`, `hold_*.py`, `unbanked.py`); and `sims/forge2/unbanked_fast.py`. The JavaScript runs in rounds 4 and 5 test the Leaf engine and stay.
- `sims/results/`: the ACH return-rate and paid-by-day results. The Leaf reconcile and stress results stay.
- `sims/assemble.py` reads both halves and has to be split.
- `docs/skills/COMPANION_SKILLBOOK.md`: the citizen-dividend designer section.

The suggested new home is its own repository, for example `citizen-dividend`, seeded with `git mv` history from this tree.

Carol's Kitchen, the $500 envelope scene (`packages/runtime/src/companion.ts` and the two paragraphs in `docs/round4/LAYERS.md`), does not leave with it. It stays in the 3D world as a deliberate bridge between worlds: Carol is paid in the US heart and spends it in Emberwild and The Quiet Moment.

### The backup

An earlier archive is not in this preview.

### Checked and not found

- **The Quiet Moment.** It already lives in its own repository. Nothing from it is in this tree.
- **Playlists.** None.
- **Public comments.** None. The word "docket" appears only for the moot court and the first signed docket of the chronicle, which are Emberwild.

## Privacy scan

Every tracked file and the unpacked backup were scanned for the private-category list in the slate ask. Paths only were read back. Job, union, family, and the four private glyphs had no match. Bank and health matched only ordinary words: a warning against any interest-bearing Leaf savings account, and `diagnostics` in two scripts.

- **SSA.** The matches are the synthetic-SSN tooling in `sims/` (the never-issued 9xx area and `SYN-` tokens). They leave with the dividend work.
- **D-1.** The matches name the decree number in the Welcome Book and the council slate. The Welcome Book marks D-1 `NOT_RECORDED` and holds no text for it. No D-1 text is in the tree.
- **Vault.** `tools/vault/` is a decoy-only harness. Every body carries the `CANARY-DECOY-` marker. No real vault contents are in the tree. The design note is not in this preview.

## How the move would go, when it is approved

1. One partition per pull request, with `git mv`, so each file keeps its history.
2. Leaf first. `leaf/` and `fire/` are referenced by path from 62 files outside them, and `.github/workflows/mint-static.yml` filters on `leaf/mint/**`.
3. Then council, then records, then library.
4. `content/` last. It is read by path from 73 files, including `tools/generate.mjs` and the runtime build.
5. Every move updates the long `npm test` list in `package.json`, the preflight, and the verifier in the same pull request, and runs `npm test` and `npm run preflight` before it opens.
6. The dividend tree moves out before Leaf's `sims/` lands, so Leaf never carries it.

## Questions, answered 4 December 2026

1. Does Carol's Kitchen stay in the world as scenery, or leave with the dividend tree? It stays in the 3D world as a deliberate bridge between worlds. Carol is paid in the US heart and spends it in Emberwild and The Quiet Moment.
2. Does the vault design stay in `records/estates/tools/`, or leave the repository? The design and its decoy-only test harness stay. Estate 0 may deposit there one day.
3. Where should the backup go: the archive store, or nowhere? An earlier archive is not in this preview.
4. Is `world/` the right name for the walkable map, or should it sit under library? The walkable map's home is named `lands/` instead of `world/`. Plan only; nothing moves.
5. Personal notes that used to sit at the root and under `docs/` are not in this preview.

## Recount, evening of 4 December 2026

PLAN ONLY. Counted again from `git ls-files`. Nothing was moved. The tree now holds 1,350 tracked files. The morning table was taken at `bb9719d` (1,133 files). The homes below are the same proposal, with two folders the morning table did not name.

| Today | Files now | Morning count | Proposed home |
| --- | ---: | ---: | --- |
| `docs/` | 133 | 105 | split, as above |
| `us_heart/` | 163 | 121 | its own home, the 🇺🇸 heart |
| `council/` | 22 | 17 | council |
| `chronicle-atlas/` | 29 | 28 | records/chronicle |
| `packages/`, `tools/`, `scripts/`, `.github/` | 143 | 126 | root, unchanged |
| `librarian/` | 3 | not listed | library/librarian |
| `leaf-counter/` | 5 | not listed | leaf/counter |
| `backups/` | 0 | 7 | out of the current tree; see the pointer |

Every other top-level count in the morning table is unchanged.

### Still not Emberwild

Checked again by path and by name. Nothing new of this kind has a folder of its own.

- **Playlists.** None.
- **Comments archive.** None. Comment drafts, filings, and dockets are not in this tree.
- **Citizen dividend craft.** Still mixed into `sims/`, on the same files the morning plan names (`sims/citizens/`, the forge3 treasury and SSI layers, the unbanked and identity runs, and the citizen-dividend section of `docs/skills/COMPANION_SKILLBOOK.md`). It still leaves before Leaf's `sims/` would move. It was not moved tonight.
- **Art.** The paintings and the look references under `assets/reference/` are the gallery, which is Emberwild. They stay in the proposal at `library/art/`. No separate art dump, outside that gallery, was found.

`librarian/` is the draft index of active acts. It sits with the Welcome Book under library. `leaf-counter/` is the read-only paper ledger view. It sits under Leaf. Both stay where they are until the Keeper says to move them.

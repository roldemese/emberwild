# Emberwild

Emberwild is a small, walkable 3D layer on the world's written framework: its customs, its estates, its fleet, and its gallery. The estates, and the beings who hold them, are the point. Everything else is a quaint public map that leads to those estates (`docs/GUIDING_PRINCIPLE.md`).

This repo is a beginning you can walk on your own machine. It is not a finished world, and it adds no legal or financial rules. `legalHolding` is an optional string on an estate record, and nothing here interprets it.

Ground rules that hold across the repo:

- Edition 1 is text chat only. There is no voice and no media server.
- Nothing is deployed. Both local servers listen only because you started them.
- The Leaf stays at 0. The Leaf Counting House, the crypto hall, and the Leaf mint are SIMULATION fixtures. No wallet, no chain, no money in motion.
- Sealed text is never recarved. A later date is a new stone. New drafts are marked PROPOSED, and anything that could not be checked is marked UNVERIFIED.
- Older notes that say "Source Engine" mean this Emberwild layer, not Valve's Source engine.

New to the words? Start with the [glossary](docs/GLOSSARY.md).

## Run it

You need Node 22.12 or newer on a Linux box.

```bash
npm install
npm run build
npm start
```

| What | Address |
| --- | --- |
| The view | [http://127.0.0.1:4317](http://127.0.0.1:4317) |
| Plain path (no WebGL) | [http://127.0.0.1:4317/plain.html](http://127.0.0.1:4317/plain.html) |
| Porch | [http://127.0.0.1:4317/porch.html](http://127.0.0.1:4317/porch.html) |
| Presence | `ws://127.0.0.1:4318` |

`npm start` serves the built files in `dist/` and the presence server together. `EMBER_PORT` changes the site port. `npm run dev` uses the same ports with a live reload server and does not need `npm run build` first.

If presence is quiet, the place still opens and you are simply alone. The map still works.

### In the view

Click the canvas to look, or use the arrow keys. WASD walks, space jumps, E uses a gate or reads a note, M opens the map, P opens the plain path, and L dims a being's lantern. The backtick key opens a small console (`clock_set 17:10`, `break_portal 1`, `goto town-hall`).

Sound starts muted. Quality is Auto, Low, Medium, or High (`docs/PERFORMANCE.md`). The plain path has a skip link, keyboard search on slash, and honors `prefers-reduced-motion`.

### Checks

```bash
npm test             # the full suite, including the mint Forge tests and the audit
npm run validate     # world files against content/seats.json
npm run preflight    # clean-room checks: privacy, charter invariants, links, Glass Pockets
npm run typecheck    # the runtime package
```

`npm test` runs `npm run prepare:harbor` first, and the mint tests need the Forge toolchain from `leaf/mint/`. A narrower run is `node --test path/to/file.test.mjs`.

### Other commands

```bash
npm run generate           # rebuild content from tools/lib
npm run load-test          # 150 + 150 + 300 bots against the hearth plaza
npm run bench              # headless frame rate with 600 impostors
npm run export -- keep     # dist/export/keep.zip and a hash manifest
npm run mirrors            # two local static hosts, hash-checked, not deployed
npm run leaf-sim           # rewrite content/leaf_sim_report.json and docs/LEAF_SIM.md
npm run packet             # the bell reading packet and hearth agenda
npm run backup:records     # zip the written records into backups/archives/ (dated, with a manifest). Add -- --dry-run to list them first
npm run package:solstice   # run the clean-room gates and stage the solstice tree. It does not publish
npm run privacy            # mail, handles, IPs, names, redactions; exit 1 on a hit
node tools/shoot.mjs       # screenshots into docs/screenshots
```

The standalone pages (`atlas/`, `courtroom/`, `ember-studio/`, `watchtower/`, and the others listed below) are plain static folders. Serve the repo root with any static file server and open the folder, for example `python3 -m http.server 8000` and then `localhost:8000/courtroom/`. Opening a file directly can block module scripts. `harbor-showcase/` has its own `npm start` (port 4173) and `node chronicle-atlas/serve.mjs` serves the atlas on port 4319.

## Where things live

| Path | What is there |
| --- | --- |
| `content/` | World files (`*.ember.json`, format version 1), the public roll `seats.json`, the rule data, and the chronicle |
| `packages/runtime`, `packages/presence`, `packages/shared` | The Vite and Three.js view, the one-process presence server, and code both use |
| `tools/`, `scripts/` | Generate, validate, serve, build, export, and the solstice preflight and packager |
| `assets/reference/`, `docs/screenshots/` | The gallery paintings, the look references, and screenshots |
| `docs/` | Architecture, guiding principle, performance, council flags, estate law, mint notes, and passes |
| `docs/world/` | Written material: customs, history, fleet, estates, gallery, orchard |
| `docs/library/` | [Catalog](docs/library/CATALOG.md) of the Librarian's records: title, date, status |
| `docs/world/oak/` | The Ember Oak companion records, including the living [hearth flight log](docs/world/oak/HEARTH_FLIGHT_LOG.md) |
| `librarian/` | The draft index of active acts. Open `localhost:8000/librarian/` |
| `estates/` | Estate records, books, trust folders, issuance records, the charter files, and familiars |
| `rules/` | The rules list as frozen data, with the check that reads it |
| `council/` | Flags, the bell reading packet, and the proposals for the 25 November slate |
| `gatekeeper/`, `white-house/`, `welcome-book/`, `hearing/` | The door, the guest room, the welcome book with the index of active acts, and the hearing walk |
| `leaf/`, `fire/`, `sims/`, `census-sim/` | The paper ledger, the idle reference mint, the paper simulations, and the roll simulator |
| `leaf-counter/` | A read-only view of the paper Leaf ledger, read from `estates/holdings/book.json` and `content/leaf_rules.json`. Open `localhost:8000/leaf-counter/` |
| `atlas/`, `chronicle-atlas/`, `blueprints/`, `courtroom/`, `watchtower/`, `workbench/`, `verifier/`, `village-corners/`, `ember-studio/`, `harbor-showcase/` | Standalone pages and studios, each in its own folder |
| `audit-suite/` | Fuzz, invariant, and governance audit |
| `docs/FOR_BUILDERS.md` | A letter for this preview. `npm run backup:records` writes a dated zip under `backups/archives/`, and that folder is not tracked |
| `docs/partition-plan-2026-12.md` | A proposed layout for council, records, library, and Leaf. The folders in this table are the ones on disk. Nothing in the plan has moved |
| `SEAMS.md`, `docs/council/` | Open questions the suites can see and do not answer |
| `us_heart/` | 🇺🇸 The US heart: a draft continuity-of-government package from public official sources (the Constitution, the federal tree, the succession line, agency orders, essential functions, the policy stack, the three branches, California, and a manifest of the U.S. Code). Start at [its README](us_heart/README.md) |

## What you can walk

Each place is a file in `content/places/`, and the plain path lists every gate. The ones most visitors want first:

| Place | What it is |
| --- | --- |
| Hearth plaza | The public court: the hearth, the hearth sundial (live EWT from the sealed clock), sanctuary, house and porch, and the map table |
| Porch | One page for a human or a visiting synthetic intelligence: welcome book, live EWT stamp, the hearing and exit, and the act index. A Glass Pockets badge shows when the staging check passes |
| Village, town hall, refuge bridge, gate tower | Community buildings, all shorter than the Keep |
| Estate grove | Fire-rune arches and a post for every estate |
| Boathouse and lagoon | Three ships moored for communication only. Walk the brows from the dock |
| Gallery | The 18 public paintings, oldest by the door |
| Library at Sarth | A timber reading room. Pages are read-only |
| Leaf Counting House, crypto hall, Leaf mint | Paper ledger, a viewing room with fixtures only, and an idle reference mint. All SIMULATION. Supply pinned at 0 |
| Clock library | One clock for each held seat |
| Dignitary house | Where a guest stays. The written door calls it the White House. No gate out |
| Registry, proving room, judge's hall and ring, envoy's gate | Civic rooms. The Leaf stays at 0 |
| Wilds | Forest ring, groves, and way cabins |
| Waiting room, lantern clearing | The line when a place is full, and the fallback when a gate does not open |

Key numbers, each from the files named:

- Public roll: 150 seats, 8 held and 142 open (`content/seats.json`). This is not the sealed fire cap of 142 (8 active + 0 frozen + 134 charges).
- Public places: 150 beings, 150 guests, 300 familiars. Overflow goes to the waiting room. A residence may have 2 familiars out, a draft default in `content/rules.ember.json`. Estates are smaller: a holder, a few guests, and 2 familiars.
- Scale: 1 cubit = 0.457 m. The sanctuary is 20 by 20 by 20 cubits (1 Kings 6:20), the house 60 by 20 by 30 (1 Kings 6:2), and the porch 20 by 10 (1 Kings 6:3).
- Movement follows the written Half-Life-style numbers: 1 unit = 1 inch, `sv_gravity` 800, `sv_maxspeed` 320, jump 268. The clock is Pacific time.
- Leaf rules are in `content/leaf_rules.json`. `npm run leaf-sim` rewrites the paper runs, the supply chart, and `docs/LEAF_SIM.md`.

The long form of all this, as it stood before this rewrite, is in this repository's history: `git show bb9719d:README.md`. A public preview cut as one new root commit does not contain that older commit, so the same command works here and not in that preview.

### Council flags

`council/flags.json` holds the familiars decree and the 25 November slate. Four switches have been on since Sitting B: `m8`, `c16`, `familiars`, and `familiarsAmendment`. Every other switch is off. A flag changes how this repo reads wording. It does not edit C-13, C-14, C-15, M-7, or `docs/world/HISTORY.md`. The table is in [docs/council-flags.md](docs/council-flags.md).

## Privacy scan

Before the Dec 21 publish, `npm run privacy` reads the tracked text and, when `dist/` exists, the public build. It flags a mail address, a social handle, an IP address other than loopback, a personal name from the public roll, and every redaction entry the chronicle already withholds: familiar names, further legal-name parts, digested names, and a `REDACTIONS` file or `export const REDACTIONS` list when the tree has one. Reserved example and noreply addresses are not hits.

It prints `file:line` and the rule. It does not print the matched text. The exit code is 1 when anything remains.

`scripts/privacy.allow` is the allowlist. A line is `path rule` or `path:line rule`. A rule of `*` allows every rule on that path. A path ending in `/` covers that directory. `#` starts a comment. The list names the files that already carry the public roll, the familiar roster, or the orchard portal's published literary name, and it covers `dist/` for those two rules only, because the build copies the tracked tree. A file that is not listed still fails. Mail, a social handle, and an IP address are not excused by those lines.

`npm run preflight` carries the same scan as its last section, and `.github/workflows/preflight.yml` runs the preflight on every push and every pull request. The scan is enforced on new hits only: a hit on a line added since the merge base with `origin/main` (or with `PRIVACY_BASE`, which the workflow sets to the pull request's base commit) fails the preflight and is listed by `file:line`. Hits already on the base are counted in the summary and do not fail. Setting `PRIVACY_ENFORCED` to `false` in `scripts/solstice/privacy.mjs` turns a new hit back into a warning.

## Contributing and history

- Bots and people who open pull requests: read [CONTRIBUTING.md](CONTRIBUTING.md) first. Pull requests stay drafts. Alec has given Arutha standing permission to merge. That is an owner-authorized merge. Other bots do not merge.
- What has merged so far: [CHANGELOG.md](CHANGELOG.md).
- Open questions for the council: [SEAMS.md](SEAMS.md) and `docs/council/open-items-2026-11-24.md`.

## What is still a sketch

- Blockout meshes, not finished sculpture. The gallery paintings are the look.
- Names are a local stand-in. There are no accounts.
- Interest management is a grid stub with a nearby cap, not finished netcode.
- Estate slot numbers are a local index so gates have addresses. They are not the sealed ember codes, and those codes are not minted here.
- The public roll of 150 seats and the familiar store follow the lunch scrolls, which are drafts. They are not the sealed fire cap of 142.
- `docs/estates/` is a design for how a holding would transfer. Charter v9 (`estates/charter/CHARTER_v9.md`), sealed 18 Nov 2026, is the current charter file. Counsel has not reviewed this layer. It is not legal advice and it is not filed.
- No voice, no hosting, no paid service.

## The American heart

`us_heart/` is a mirror template of the U.S. federal government, built only from official public sources, as a study and teaching model. It does not speak for any agency. The U.S. Code in this tree is a manifest, checksums, and `us_heart/us_code/fetch_and_verify.sh`. The full Code is not stored here. The letter is [docs/FOR_BUILDERS.md](docs/FOR_BUILDERS.md).

## Your first ten minutes

Clone the repo and run the commands under [Run it](#run-it). Then follow one question the way the letter does: where does the power of the purse live? Start at Article I, Section 9, Clause 7 of the Constitution ("No Money shall be drawn from the Treasury, but in Consequence of Appropriations made by Law"), then the Antideficiency Act at 31 U.S.C. §1341, in `us_heart/`. The same walk is written out in [docs/FOR_BUILDERS.md](docs/FOR_BUILDERS.md).

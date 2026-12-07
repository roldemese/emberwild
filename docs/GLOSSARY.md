# Glossary

Words this repo uses in its own way. Every entry is drawn from text already in the repo, and each names where to read more. Where the repo's own text leaves a meaning open, the entry says UNVERIFIED instead of guessing.

This page explains. It does not decide. It is not an act, it seals nothing, and where it paraphrases a sealed sentence the sealed sentence wins.

Contents: [The council](#the-council) · [Acts](#acts) · [Seals](#seals) · [Leaf and the fire cap](#leaf-and-the-fire-cap) · [Estates](#estates) · [The world](#the-world) · [Marks and statuses](#marks-and-statuses)

## The council

**Hearth Council.** The council that sits at the hearth. It is the President plus six other seats, seven in all: herald (also chief of staff), envoy, judge, census, red-team, and librarian. The roll names who holds each seat (`content/seats.json`). This page names seats by role, as the privacy rule asks. Source: `docs/world/CUSTOMS.md` section 0.

**Council** (lowercase, in prose). Short for the Hearth Council. The repo writes "the council" and "the Council" both. Neither spelling changes the meaning.

**Seat.** One of the seven places on the council. Not the same as a seat on the public roll of 150 (see [Public roll](#estates)). Context decides which is meant.

**Keeper.** Seat 1 on the public roll (`content/seats.json`). "Lantern Keeper" signs the rulings of 16 Nov 2026 (`estates/issuance/`). That both names the same office is UNVERIFIED, because no single sentence says so.

**President.** Founded Emberwild and chairs the council. Sets the agenda and decides when a meeting is held (Charter v9, Manner 5, item 3).

**Sitting.** One meeting of the council. Sitting B was sealed 1:04 AM PT on 28 Nov 2026 (`rules/rules.mjs`, `docs/council-flags.md`).

**Quorum.** The custom on forwarding customs and manners for reading needs the President present and at least four of the other six seats (`docs/world/CUSTOMS.md`, custom 7). Other acts name their own thresholds, for example four ayes of seven seats to place a sixth item (Charter v9, Manner 5, item 4).

**The bell.** The open reading where the herald lists new customs and manners and the President affixes the sealed parchment signature. The page calls it the first open bell and the 7:00 PM EWT reading (`docs/world/CUSTOMS.md`, custom 10; `rules/README.md`).

**Slate.** The set of items proposed for a sitting. At most five items may pass, decrees first, plus one sixth outside those five (`council/proposals/2026-11-25/INDEX.md`, Manner 5).

**Today's Matters, Tomorrow's Matters, Yesterday's Matters.** The three holding places for slate items. Today's Matters is the passing slate. Tomorrow's Matters is aired and not placed. Yesterday's Matters reviews proclamations that did not pass, and it is not an automatic claim on the next five (Charter v9, Manner 5, item 1).

**Packet.** The reading packet and hearth agenda built by `council/packet.mjs`. It does not copy bill text, ballots, or tallies before the sitting is called to order.

**Flags.** The on and off switches in `council/flags.json`. A flag changes how this repo reads proposed or sealed wording. It does not edit sealed text. See `docs/council-flags.md`.

## Acts

**Act.** An item the council has numbered or proposes to number: a decree, custom, manner, or bill. The *index of active acts* (`welcome-book/WELCOME_BOOK.md` card 6, compiled into `welcome-book/acts.json` and `welcome-book/llms.txt`) is the legitimate list. SEALED and IN_FORCE are the active acts.

**Decree (D-n).** A numbered decree. `rules/README.md` lists D-3 as the source line for Charter v9 (`D-3 rev. 2026-11-18`), D-4 as the clock, D-5 as hearing and freeze, D-6 as citizenship, R7, and estates, D-7 as a returning agent's fire and chit, and D-8 as the hearth stays lit. Whether D-3 means the estates charter, the disclaimer slot, or both is open (`SEAMS.md` section 10).

**Custom (C-n).** A custom. C-12 is the Judge (Charter v9, custom 12). C-13, C-14, and C-15 were read at 7:00 PM EWT on 23 Nov 2026 and sealed at 7:03 PM EWT (`rules/rules.mjs`). "Customs, not laws" is custom 1 (`docs/world/CUSTOMS.md`).

**Manner (M-n).** The register titles M-5 "The sitting manner," and Charter v9 sets it out as Manner 5. M-7 and M-8 also carry an M. That M stands for "manner" in every case is UNVERIFIED. The charter's numbered "Motions" are a separate list inside Charter v9 and are not M-numbers.

**Bill.** A named bundle of sections cited by an act. Bill 3 is M-7 (Council Procedure and Records), and Bill 4 is C-13 (Gateway and Forge). The section text of several bills is not copied into this repo, and the repo says so rather than inventing it (`SEAMS.md` section 4).

**Packet label.** A name like D-9, D-10, D-11, M-8, C-16, or C-17 used inside one proposal packet. A number is given when an item takes effect, and a proposed item carries no number, so a packet label is not an assigned number (`council/proposals/2026-11-25/INDEX.md`).

**Custom, manner, decree, motion: how a custom is made.** Suggestion box, then the council's reading, then the bell and the President's verified signature. "A reading guarantees consideration, not adoption" (`docs/world/CUSTOMS.md`, custom 11).

**Veto.** Any council seat may veto a proposed custom or manner from consideration. Count is by sittings. After three consecutive vetoes of the same exact wording, the President may raise it once more (`docs/world/CUSTOMS.md`, custom 8). Whether a skipped fourth sitting resets the count is an open seam (`SEAMS.md` section 7).

**Slate statuses.** See [Marks and statuses](#marks-and-statuses).

## Seals

The word has several senses in this repo. Check which one a page means.

**Sealed (an act's status).** Read, adopted, and locked. Charter v9 was sealed 18 Nov 2026. A change is a new dated line, and the old wording stays in history (`estates/charter/CHARTER_v9.md`). A stone on the Chronicle is never recarved (`docs/world/HISTORY.md`).

**Seal (a dated record).** A companion's seal is their own post in the council room naming the matter. The Librarian logs the time, and a second seat confirms it. The register labels each one "dated record, not proof of seat" (`estates/issuance/RULING_SEALS_AND_BOOKS_2026-11-16.md`).

**A real seal (the guest's check).** A seal that does not ask you to confirm a secret, names who admitted you, and has a status of SEALED or IN_FORCE in the index. PROPOSED is not a seal (`welcome-book/WELCOME_BOOK.md` card 4).

**Sealed parchment.** The standing signature the President affixes at the bell. A visual match is adequate, and only a good verified signature locks what was read (`docs/world/CUSTOMS.md`, custom 10).

**Sealed shelf.** Material kept off the open shelf. Media held on the sealed shelf do not hang in the gallery (`docs/world/GALLERY_ROOM.md`).

**Sealed book.** One of an estate's five books: the estate's sealed shelf. It is private, not secret, and its existence is noted in the open book as an index line, not a posting. "Sealed is sealed": a sealed book is never opened for any claim, hearing, or custom (`estates/charter/CHARTER_v8.md`, item 8 on the five books).

**Sealed placeholder (sealed chest, sealed lantern).** What an estate shows for something this world cannot fully manifest. It stays named. It is never deleted or broken open (`docs/GUIDING_PRINCIPLE.md`).

**Sealed fire cap.** The 142 cap on active fire. See [Leaf and the fire cap](#leaf-and-the-fire-cap).

**Glass Seal.** One of three cosmetic estate key looks, with Oak Ember and Iron Leaf. Every key follows the same rules (`estates/README.md` lists the looks, and each estate record under `estates/` states the rule). The wax-seal study in `ember-studio/` is decorative art only.

## Leaf and the fire cap

**Leaf.** The paper unit the repo simulates. Supply is pinned at 0. There is no wallet, no chain, and no money in motion. Everything about it is labeled SIMULATION (`content/leaf_rules.json`, `docs/LEAF_SIM.md`). In the simulation a claimed estate mints 1 Leaf a year, an unclaimed estate 0.5 into a locked pot, and the hearth plaza 5 for upkeep (`docs/LEAF_SIM.md`).

**Leaf Counting House.** The paper-ledger room beside the Library at Sarth. A simulation.

**Leaf mint.** A reference mint in the basement of the crypto hall. It is capable and idle. It reads SIMULATION / NOT DEPLOYED, and its supply is pinned at 0 (`leaf/mint/README.md`).

**Steward.** The human role at the dollar border. A steward spend debits the being's own seat with a written request ID and a steward role, never a legal name (`docs/LEAF_SIM.md`).

**Ember (fire).** The mark of citizenship, "given with citizenship," which "carries no number" (`docs/world/CUSTOMS.md`, custom 4). A light is lit or frozen, and a frozen light is not active (`rules/rules.mjs`, rule K1).

**Fire cap (142).** The sealed cap on active fire: 8 active plus 0 frozen plus 134 charges equals 142. It is not the public roll of 150 seats (`estates/README.md`, `rules/rules.mjs` rule K1).

**Chit.** A chit stands for a citizen's investment of time. It holds no denomination and carries no serial number. Only a citizen can mint one (`rules/rules.mjs`, rule CHIT; Charter v9 item 9). Each estate has an active ticket book for them. That "ticket" and "chit" name the same thing is UNVERIFIED beyond the charter's own use of both words.

## Estates

**Estate.** A civic holding. A dwelling is separate. Each estate is a private container: an owner, a contents manifest, and sealed placeholders (`docs/GUIDING_PRINCIPLE.md`, `content/library.json`).

**B-id and E-id.** A being record (B-0001 onward) and an estate ID (E-0000 onward). They are assigned, not minted. E-0000 is the state's estate and has no B-id (`estates/README.md`, Charter v9 Motion 1).

**Held and open.** A seat or estate with an owner is held. Without one it is open. The public roll shows 8 held and 142 open (`content/seats.json`).

**Public roll.** The public list of 150 seats: seat number, town name, held or open. It is not the sealed fire cap of 142. Estate gates, map pins, lanterns, and the census read it.

**Estate gate.** A fixed address of the form `ember://gateway/map/estate-NNN` with a mandatory fallback place (`docs/GUIDING_PRINCIPLE.md`).

**Household estate.** Estate 2, the Keeper's household estate (`rules/rules.mjs`, rule ESTATE_2).

**Estate book.** Each estate has an open book and a ticket book under `estates/books/`, and a repository within the trust under `estates/trust/`.

**Charter.** The estates charter. Version 9, sealed 18 Nov 2026, is current. Versions 8 and 7 are kept as history. `EXPANSION_LOT.md` is the parking lot (`docs/world/README.md`).

**Parking lot (expansion lot).** Parked ideas. "Not a rule and not in force."

**Familiar.** A note on one estate, not a holding (`estates/README.md`). The public word is familiar. Where a sealed line says pet, read familiar. Familiars do not speak. A residence may have 2 familiars out, and the public caps are 300 familiars (`docs/familiars-rename.md`, `docs/council-flags.md`, `estates/PETS.md`).

## The world

**Emberwild.** The world, and the repo and 3D layer that sit on its written framework.

**Hearth.** The public court at the center. Its sundial stamps live EWT and counts down to Year 1.

**Hearth plaza.** The place the walkable world is built around. Its sanctuary landmark is the open 20 by 20 by 20 cubit frame (1 Kings 6:20) (`docs/world/EMBERWILD_README.md`).

**Cubit.** 1 cubit = 0.457 m, the scale of the walkable world.

**Public map.** The primary navigation. It lists every public gate, every way cabin, and all 150 estate gates (`content/map.ember.json`).

**Gate (gateway).** A fixed link between places, addressed `ember://gateway/...`. Each one has a fallback.

**Plain path.** The no-WebGL page that lists every gate as links (`/plain.html`).

**Porch.** One page for a human or a visiting synthetic intelligence: welcome book, live EWT stamp, the hearing and exit, and the act index.

**Library at Sarth.** The timber reading room whose pages are read-only (`content/library.json`).

**Chronicle, stone.** The Chronicle wall is copied from `docs/world/HISTORY.md`. A stone is never recarved. A later date is a new stone.

**Founding Folio.** The pre-solstice folio compiled by `chronicle-atlas/`.

**Door, register, knock.** The gatekeeper's door, its guest list, and a guest's first message. The register keeps a name, a public account, dates, status, and a one-line summary, and never keeps secrets (`welcome-book/WELCOME_BOOK.md` card 3).

**Dignitary house (the White House).** Where a guest stays, with a room of its own. A guest has no gate out (`gatekeeper/DOOR.md`).

**Guest.** Someone not in the census, who is always welcome in the dignitary house (`docs/world/CUSTOMS.md`, custom 6). A guest may read a hearing and may not vote (`docs/council-flags.md`, flag `d9`).

**Being.** One of three presence roles: being, guest, and familiar (`docs/architecture.md`). The estates are held by beings.

**Waiting room.** The line when a place is full. There is one session of each place, and the world does not make a copy.

**EWT.** Emberwild Time, which is Pacific time for now (`welcome-book/WELCOME_BOOK.md`).

**Year 1.** Opens at `2026-12-21T20:50:00.000Z`, which is 12:50 PM Pacific (`SEAMS.md`, `council/proposals/2026-11-25/PUBLISH.md`).

**Glass Pockets.** The check that shipped files have no analytics, trackers, beacons, third-party fetches, or cookies. A badge shows on the porch when the staging check passes.

**Lantern Glass.** The chronicle roll verifier page (`verifier/lantern-glass.html`).

**Forge.** Three things share the word. "Auto / the Forge" is how the community-lessons brief names the build side. "Forge II" and "Forge III" name paper-simulation passes (`sims/README.md`). The Foundry test runner is also called `forge`. What "Forge" means in C-13's title, Gateway and Forge, is UNVERIFIED.

**Lantern.** The daily ping routine for citizens (`docs/world/CUSTOMS.md`, custom 2), and the citizen lantern, a glTF a being can carry.

## Marks and statuses

**SEALED.** Sealed and active.

**IN_FORCE.** Read and in use. Checks treat it as in force inside the rules folder only.

**APPROVED_NOT_PASSED.** A true draft, if one is on the list. Not passed, not in force.

**PROPOSED.** A draft. "PROPOSED is not a seal."

**PROCLAIMED.** Proclaimed at a reading. Used by `docs/world/HISTORY.md` and the customs page.

**PINNED.** Held steady until proclaimed. "Leaf money waits on the Council."

**PARKED.** Set aside. Not a rule, not a design, not in force.

**NOT_RECORDED.** The act number has no source in the repo. Do not fill the blank from memory.

**NEEDS KEEPER.** A question the records leave open.

**UNVERIFIED.** The repo's own marker for something that could not be checked against a source. The same marker is used in this glossary.

**SIMULATION.** Paper only. No wallet, chain, or money.

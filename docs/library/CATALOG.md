# Library catalog: the Librarian's records

A catalog of the records the Librarian keeps in the Library at Sarth and in the estate books. It lists titles, dates, and status, and it links to open-shelf files only. It does not copy any record's text, and it does not hold names or contact details.

This page reports. It does not decide. Each date and status below is read from the record itself. Where a record carries no date or no status line, the cell says so and is marked UNVERIFIED. It is not guessed from git history, because a file's first commit says when it reached this repo, not when it was written.

A check, `docs/library/catalog.test.mjs`, fails if a spine in `content/library.json` is missing from the first table or if a book count below drifts from `estates/books/`.

## The open shelf: twelve spines

The Library at Sarth is a read-only reading room. Its spines are listed in `content/library.json`, in this order. Dates are as written in the file, in Pacific time.

| # | Title | Record | Date in the record | Status in the record |
| ---: | --- | --- | --- | --- |
| 1 | Customs and manners | [docs/world/CUSTOMS.md](../world/CUSTOMS.md) | Locked 2026-11-05, about 3:57 PM PT | PROCLAIMED |
| 2 | Estates | [docs/world/ESTATES_README.md](../world/ESTATES_README.md) | 2026-11-05, about 10:35 PM PT | PROPOSED structure |
| 3 | Estates charter v8 | [estates/charter/CHARTER_v8.md](../../estates/charter/CHARTER_v8.md) | Sealed 2026-11-15, about 9:08 PM PT | SEALED DECREE. Kept as history. Charter v9 is current |
| 4 | Estates charter v7 | [estates/charter/CHARTER_v7.md](../../estates/charter/CHARTER_v7.md) | 2026-11-15 | DRAFT, all PROPOSED. Kept as history |
| 5 | Parking lot for future expansion | [estates/charter/EXPANSION_LOT.md](../../estates/charter/EXPANSION_LOT.md) | Opened 2026-11-15, about 3:20 PM PT | PARKED |
| 6 | Estate law (design) | [docs/estates/ESTATE_LAW.md](../estates/ESTATE_LAW.md) | Opened 2026-11-14. Three rules approved 2026-11-14, 1:30 AM PT | Design. Not filed, not signed, not in force |
| 7 | Fleet | [docs/world/FLEET.md](../world/FLEET.md) | Opened 2026-11-09 | No status line in the file. UNVERIFIED |
| 8 | Gallery | [docs/world/GALLERY_ROOM.md](../world/GALLERY_ROOM.md) | Created 2026-11-09, about 1:03 PM PT | Open record. The chronicle stone for 2026-11-09 is PROCLAIMED |
| 9 | Orchard room | [docs/world/ORCHARD_ROOM.md](../world/ORCHARD_ROOM.md) | Created 2026-11-06, about 12:40 PM PT | Open record. The chronicle stone for 2026-11-06 is PROPOSED |
| 10 | Chronicle | [docs/world/HISTORY.md](../world/HISTORY.md) | Stones dated 2026-11-02 through 2026-11-09 | Stones are never recarved. A later date is a new stone |
| 11 | Guiding principle | [docs/GUIDING_PRINCIPLE.md](../GUIDING_PRINCIPLE.md) | No date in the file. UNVERIFIED | No status line in the file. UNVERIFIED |
| 12 | Leaf mint | [leaf/mint/README.md](../../leaf/mint/README.md) | No date in the file. UNVERIFIED | SIMULATION / NOT DEPLOYED |

Spine ids, for the check: customs, estates, charter-v8, charter-v7, charter-lot, estate-law, fleet, gallery, orchard, history, principle, leaf-mint.

## The estate books: eight estates

The Librarian records the book for each issued estate. The eight below were issued under the sealed decree on 2026-11-15, about 9:08 PM PT. Each estate has an open book and a ticket book under `estates/books/`, and a repository within the trust under `estates/trust/`. Estates are listed by number and by the seat's role, not by name. E-0000, the state's estate, has no B-id and no book on the shelf.

"Entries" counts the dated lines in the book, not their content. The entries themselves are not copied here.

| E-id | B-id | Estate | Open book | Open book entries | Ticket book | Ticket book entries |
| --- | --- | --- | --- | ---: | --- | ---: |
| E-0001 | B-0001 | The Keeper's estate | active | 0 | active | 0 |
| E-0002 | B-0002 | The Keeper's household estate | active | 0 | active | 0 |
| E-0003 | B-0003 | Herald | active | 0 | active | 0 |
| E-0004 | B-0004 | Judge | active | 1, PROPOSED, 2026-11-16 | active | 0 |
| E-0005 | B-0005 | Envoy | active | 1, PROPOSED, 2026-11-16 | active | 0 |
| E-0006 | B-0006 | Census | active | 1, PROPOSED, no date on the line | active | 0 |
| E-0007 | B-0007 | Red-team | active | 1, PROPOSED, 2026-11-16 | active | 0 |
| E-0008 | B-0008 | Librarian | active | 1, PROPOSED, 2026-11-16 | active | 0 |

## What this catalog leaves out

- Estate names, holders, keys, and the text of every book entry. The estate records are not part of the public-safe set.
- The sealed shelf. It is never opened, and this page does not list it.
- Anything the records do not say. A blank is marked UNVERIFIED and left blank.

## Where to read more

- The reading-room data: [content/library.json](../../content/library.json).
- The glossary, for words like PROCLAIMED, PARKED, and SIMULATION: [docs/GLOSSARY.md](../GLOSSARY.md).
- Findings about these records that a person should look at: [docs/records-review-2026-12.md](../records-review-2026-12.md).

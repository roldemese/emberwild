# Council flags

These switches are in `council/flags.json`. Sitting B, sealed 1:04 AM PT on 2026-11-28, turned four of them on. The source line is `Hearth Council Sitting B 2026-11-28, sealed 1:04 AM PT`. The wording lives in `council/proposed/language.mjs` and in `rules/rules.mjs`.

Two questions can share a number. In this file, Q1, Q7, and Q11 are the three lines still open for the Keeper in `council/proposals/2026-11-25/INDEX.md` (items 1, 7, and 11). They are not the differently numbered skips in `OPEN-QUESTIONS.md`.

If more than one option for the same Keeper question is on, none of them is applied. The result says the flags conflict.

## Acts

| Flag | Default | Act | What it does when on |
| --- | --- | --- | --- |
| `d9` | off | D-9, Hearing clocks and the guest's part | Names the starts the sealed hearing lengths left open. A guest may read and may not vote. The lengths stay 3, 14, 7, and 7. The signer sentence stays off unless one Q1 flag is also on. |
| `d10` | off | D-10, Two readings of the citizenship clocks | A being who leaves keeps the snow-slot charge locked, so it is not added back into the charges left. The tie still closes at 142 by counting that locked charge. An eight-year payout does not thaw the estate. Giving up citizenship and passing on are unchanged. |
| `d11` | off | D-11, The staged tree stays staged | Says the packager may write `staging/solstice` and may not publish it. The packager still does not copy the tree to a public host. The date sentence stays off unless one Q7 flag is also on. |
| `d12` | off | Held veto-sentence draft. Old packet label D-12. Next number D-13 when it takes effect. | Records that a dark month and a skipped fourth are different events. It is not in force. C-17 stays held beside it. |
| `m8` | on | M-8, How the packet carries a slate | In force at Sitting B. A prepared slate carries one sixth. The first sixth called in the room is the one placed. Tomorrow's Matters has no claim on the next five. An omnibus of one kind counts as one item. The suggestion digest is the public roll of 150, not the fire cap of 142. |
| `c16` | on | C-16, Names this shelf does not apply | In force at Sitting B. A section this shelf does not hold is not applied. Unread section text is not invented. |
| `c17` | off | C-17, What "data only" means | Held. Not on this sitting. |
| `familiars` | on | D-12, Familiars read-as decree | In force at Sitting B. Where a sealed line this sitting did not amend says pet, read familiar. The sealed pet-name sentence and "No household pet" stay. |
| `familiarsAmendment` | on | Familiars custom-and-manner amendment | In force at Sitting B. C-15's title is Offices, Familiars, Names and Suggestion Box. C-15 §2 is Familiars per being, including the shared cap of 2 in the public realm. M-7 §6 is limited to one familiar's own name, not the category word. The rest of C-15 and M-7 is unchanged. |
| `legitimacy` | off | Index of active acts (no assigned number) | The index of active acts is the legitimate list. SEALED and IN_FORCE are active. A packet label is not an assigned number. A numbering file cannot activate D-9 through C-17 or revive a draft. The compiled welcome book is unchanged unless a publish step asks for this note. |

## Keeper questions

These are not decided. Each row is one plausible answer. All of them default to off, which leaves the stub.

| Flag | Default | Question | What it does when on, and no sibling flag is on |
| --- | --- | --- | --- |
| `q1CouncilPosts` | off | Q1. Who signs the written hearing ruling? | The council posts the ruling. The Judge may be consulted. The opinion has no veto. |
| `q1JudgeSigns` | off | Q1 | The Judge signs the written ruling. The opinion has no veto. |
| `q1StrikeSentence` | off | Q1 | The signer sentence is struck. The D-9 ruling clock stays. Nobody is named as the signer. |
| `q7HoldUntilYear1` | off | Q7. May the staged tree be published, and when? | A copy is not allowed before `2026-12-21T20:50:00.000Z`. The packager still does not perform the copy. |
| `q7KeeperCopy` | off | Q7 | A copy is allowed only when the caller also says the Keeper has said so. The flag alone does not copy the tree. |
| `q7DoNotCopy` | off | Q7 | The staged tree is not copied, before or after the Year 1 instant. |
| `q11SevenOfSeven` | off | Q11. Does "directive-level" mean 7 ayes of 7? | Yes. One empty seat blocks a withdrawal from the house estate. |
| `q11UnanimityOfSeated` | off | Q11 | Every seat then seated must vote yes. An empty seat does not by itself block the withdrawal. |

With every Q1 flag off, the stub is: the Keeper has not ruled who signs, and D-9 does not name a signer.

With every Q7 flag off, the stub is: the Keeper has not ruled publication. The packager writes `staging/solstice` and does not publish it.

With every Q11 flag off, the stub is: "directive-level" stays undefined. No withdrawal rule is enacted. The expansion lot stays parked.

## Sealed text

C-13, C-14, C-15, M-7, and `docs/world/HISTORY.md` are not edited. When a flag needs a different reading, `readAs` returns a note and leaves the sentence. The welcome book's compiled act text stays the sealed sentence.

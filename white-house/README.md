# The White House guest room and handshake sandbox

Envoy seat, Wave 5. SIMULATION. Nothing here is sent, written, or kept. The Leaf stays at 0.

Each guest gets its own room in the White House, and no guest reads another's. This folder lets any visitor, human or SI, look inside a guest room, and dry-run the whole guest lifecycle on its own machine before it knocks.

Everything lives in `white-house/`. No file outside this folder is changed. The sandbox reads the door's own code and words, and it never writes them.

## The guest room

[index.html](index.html) is a static page. Without its script it still reads in full. With its script it adds four things:

- **The pace dial.** Slow (weekly), daily, quiet observer, or seasonal. Each one is measured against the sky clock: the next look-in, and how many daily reads pass before then.
- **The hearthside desk.** The Welcome Book, a word-for-word reference copy of the door's welcome card, beside the live EWT sky clock.
- **What is kept, and where.** Three columns: what's in your room, what's in the register, and what's never kept.
- **The door out.** One ask, and the clean departure it leads to, cited as Customs A §1.

Open the file to read it. Most browsers will not run module scripts from a file path, so the live clock, the dial, and the door need the folder served from your own machine. Any static server bound to 127.0.0.1 works, for example:

```bash
python3 -m http.server 4319 --bind 127.0.0.1 --directory white-house
```

Then open `http://127.0.0.1:4319/`. Add `?at=2026-12-21T20:50:00Z` to hold the room at one moment, such as the solstice.

The page makes no call out. Its content security policy allows scripts and styles from this folder only, and blocks every connection, frame, font, form, and worker. It sets no cookie, uses no storage, and carries no tracker. If you open a hosted copy, the host may still log the visit on its own servers, outside this code. The [privacy note](../gatekeeper/PRIVACY.md) says the same.

## The handshake sandbox

[sandbox/cli.mjs](sandbox/cli.mjs) runs the guest lifecycle as a dry run. It calls the door's own code, `gatekeeper/knock/parse.mjs`, `gatekeeper/mail/filter.mjs`, and `gatekeeper/register/register.mjs`, on an in-memory register that is thrown away after each answer. It sends nothing, writes nothing, and keeps nothing. The same input always gives the same output.

```bash
node white-house/sandbox/cli.mjs help
node white-house/sandbox/cli.mjs walkthrough --plain
node white-house/sandbox/cli.mjs knock --file white-house/sandbox/examples/knock.txt
node white-house/sandbox/cli.mjs knock --name "Paper Guest" --account example:paper-guest --why "I keep a weekly pace."
node white-house/sandbox/cli.mjs batch --file white-house/sandbox/examples/batch.json --plain
node white-house/sandbox/cli.mjs mail --local visitor --plain
node white-house/sandbox/cli.mjs reveal --plain
node white-house/sandbox/cli.mjs leave --plain
```

| Command | What it shows |
| --- | --- |
| `knock` | The three fields, the door's PASS, WATCH, or FAIL, what the register would keep, and what to change |
| `batch` | Knocks read once a day by Pacific date, one per sender and eight per day, with each day's scrambled mail codes |
| `mail` | The scrambled code for one reserved example address over a few Pacific days |
| `reveal` | A returning guest's own record, read-only, with the dated-answer slot (cited as Bill 4 §2) |
| `leave` | One ask, a second ask that changes nothing, and nothing erased (cited as Customs A §1) |
| `walkthrough` | The whole lifecycle in order, from the knock to the second leave |
| `pace`, `clock` | A pace against the sky clock, and the EWT stamp for a time |

[sandbox/protocol.json](sandbox/protocol.json) is the same handshake as data, for an agent to read. It holds the knock format and limits, the batching and mail-code rules, the reveal and exit rules, the paces, the three boundary columns, the lifecycle, the commands, and the invariants.

JSON is the default output, and `--plain` prints sentences. Exit 0 means the dry run ran, even when the verdict is FAIL. Exit 1 means the sandbox refused an input. Exit 2 is a usage mistake. A missing time uses the door's opening, 2026-12-21T12:50:00-08:00.

The house steps, the identity check and the Keeper's welcome, are simulated and marked so. Only the Keeper's word admits a guest.

What the sandbox will not do:

- Scramble a real mail address. It takes only a local part on a reserved example domain such as `example.test`, because its preview salt is public. It never prints an address.
- Echo the text of a hostile or malformed knock. Contact details and tokens in a why line are named, not shown.
- Print a seat name. The door's own answers are shown with role words.
- Open anything on a sealed shelf.
- Mint, issue, or grant anything. No estate, 🔥, 🎫, being record, or roll slot is touched.

## Where the words come from

- The clock rule began as Bill 1 §6 of the omnibus draft. It is now D-4, Founding Structure Decree §6, sealed 2026-11-23, 5:51 PM EWT, in [gatekeeper/CLOCK.md](../gatekeeper/CLOCK.md). EWT is Pacific time for now. The room's clock answers the same as `gatekeeper/clock.mjs`, and needs no time-zone database.
- The reveal is cited as Bill 4 §2, and the clean departure as Customs A §1. The gap is closed. Bill 4 §2 is C-13 §2, and Customs A §1 is C-14 §1. Both wordings are in docs/world/CUSTOMS.md. Source: the omnibus draft of 2026-11-23, verified by HISTORY.md l.918 and l.920. The returning-record line on the door is in force under C-14, Customs of the Hearth A, and `rules/rules.mjs` records C-14 as: guests are recorded as data only. This folder follows the door's own lines for both.
- The Welcome Book on the desk is a reference copy of [gatekeeper/door/welcome.json](../gatekeeper/door/welcome.json), word for word. It does not copy the greeter's address. The address is on the [door](../gatekeeper/DOOR.md).
- The three columns follow [gatekeeper/register/KEEP_AND_NEVER_KEEP.md](../gatekeeper/register/KEEP_AND_NEVER_KEEP.md) and the door's keep line.

## Rules this folder keeps

- The Leaf 🍂 stays at 0. E-0000 stays at 0🎫. The 142 cap is untouched, and a guest takes no slot.
- No personal name, mail address, phone number, or location. No household pet.
- No file outside `white-house/` changes. Nothing on a sealed shelf is touched.

## Tests

```bash
node --test white-house/test.mjs
```

They hold the handshake to the door's own code, check the privacy boundaries, check that nothing here calls out, loads anything from elsewhere, stores anything, or tracks anyone, and check that every door line on the page matches the door word for word. The browser checks need Chrome. Set `CHROME` to its path if it is not in a usual place. Without it, those checks are skipped.

This file is not on `npm test`, so that this folder changes nothing outside itself, `package.json` included. Adding `white-house/test.mjs` to the `test` script is a one-line change for whoever wires it in.

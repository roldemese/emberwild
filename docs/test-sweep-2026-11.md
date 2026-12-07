# Test sweep, 28 November 2026

A pass over main after the visitor quality craft in PR 58. The runner is the one the repo already uses: Node's built-in test runner, `node --test`. No new dependency. The switches in `council/flags.json` were read and left off, including `familiars`. Nothing here edits a name, a line of lore, or the look of a page. Leaf stays at 0.

The checks ran on this machine, Node v22.23.4, after `npm ci`, with headless Chrome. `npm run typecheck` passed.

## Tests added

- `tools/test/sweep.test.mjs` covers the pieces that had no direct test: where a gate puts a body, how a new body takes its first step, the plain-path arrow keys, a seat clock, the moon's age, and the tree groves. It also locks the slate, every switch off.
- `tools/test/page-sweep.test.mjs` opens the 23 public HTML pages the way the site serves them. It fails on a page error, a console error, or a response of 400 or higher. It also checks that a Sarth Gallery painting arrives, and that a search on the plain path does not arrow into a hidden row.
- `packages/presence/test/world.test.mjs` now covers the waiting line: the people in it can hear and see one another, and the room that is full cannot.

The gallery address check in `village-corners/village-corners.test.mjs` now expects `/reference/<file>`, which is the path the view already uses.

## Bugs fixed

1. **Sarth Gallery paintings.** Before, each painting's address was `../assets/reference/<file>`. From `/village-corners/sarth-gallery.html` the browser asked for `/assets/reference/<file>`. The site keeps those files at `/reference/<file>`. Chrome recorded a 404 for `2026-11-04_0130_painting_tower-watch.jpg`, and the frame stayed empty. After, the address is `/reference/<file>`. The same page load returned the JPEG, and the image had a real width.

2. **Facing after a gate, when presence is up.** Before, a move from the presence server copied the spawn's x, y, and z, and left the facing at the place's default. Way cabin 01 faces 0.35. The wilds default is π. The estate hall faces π/2. The grove default is π. A yaw of 0 would also have been dropped, because the old line treated it as missing. After, the view applies the spawn object as a whole, so the facing comes with the position, and a yaw of 0 stays 0. Offline, the view already passed the spawn name. That path still does.

3. **The waiting line.** Before, someone waiting had `queuedFor` set. Chat required that flag to be empty, and snapshots skipped anyone who had it. A sentence from the line was delivered to nobody, including the speaker. Two beings in the line did not appear in each other's snapshots, and the waiting-room count stayed 0. After, the line hears the line and sees the line. The full room does not hear that chat and does not see the people waiting. The waiting room counts the two beings. The keep still counts the two who got in.

4. **A body appearing at the origin.** Before, the first sample started at 0, 0, 0 and eased 35 percent of the way toward the real pose, so a person across the map slid in from the hearth. After, the first sample is the pose the server reported. Later samples still ease by the same 0.35.

5. **Plain-path arrows.** Before, ArrowUp and ArrowDown walked every gate, including rows the search had hidden. After, they walk the rows that are still shown. A search for Nessie, then ArrowDown, focuses a visible link whose text contains Nessie.

6. **One tree in a way-cabin clearing.** The outer ring grows from 1,450 m to 1,700 m. Way cabins 08, 09, and 10 stand in that band, and their clearings were listed only on the inner grove. Before, one of 3,100 wilds trees stood inside cabin 08's circle, about 8.8 m from its center, near 1,097.6, 964.6. After, that tree stands on the circle's edge, near 1,093.6, 961.3. The other 3,099 trees, and every height, are the same seed. The inner grove's own clearings still reject a point and try another, as they did before.

## Left alone, on purpose

- Every switch in `council/flags.json` is still off. The public word stays familiar. C-13, C-14, C-15, M-7, and `docs/world/HISTORY.md` were not edited.
- No estate record, seat name, charter sentence, or paint color was rewritten. The page type, the skip links, and the reduced-motion rules from the quality pass are unchanged.
- `/glass-pockets.json` is written when the site is assembled. Until then the porch asks for it, hides the badge when the file is missing, and the browser logs that 404. The page does not treat the miss as a failure. A favicon was not added.
- If the presence process is not running, the view still opens, and Chrome logs that the socket on port 4318 was refused. That is the quiet-presence case already described in the README.
- The oval office walls, the guest house with no gate out, `/charter.html` as the 15 November decree, the procedural stand-in textures, the dev-tooling advisories, and the older screenshots stay as the quality pass left them.
- The 29 February anniversary, the D-1 through D-8 numbering, and the M-5 / M-6 status words stay unruled. This pass did not invent a ruling.

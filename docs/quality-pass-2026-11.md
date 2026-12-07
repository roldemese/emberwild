# Quality pass, 28 November 2026

A visitor's pass over the public site: the keyboard, the screen reader, the first load, and a walk through the places. The familiars switches in `council/flags.json` stayed off. C-13, C-14, C-15, M-7, and `docs/world/HISTORY.md` were not edited. Leaf stays at 0. Nothing here phones home.

The numbers below were measured on this machine, Node v22.23.4, after `npm ci`, with headless Chrome. Before is the build of main at the start of the pass. After is the build that includes these fixes.

## What was checked

- Every public HTML page a guest can open from the porch, the plain path, or the view: skip link, visible focus, and `prefers-reduced-motion`.
- The view at 1280×720 and at a root font size of 32px, which is twice the usual 16px. The door button had to stay inside the panel, and the panel had to stay inside the window.
- Contrast of the ink, brass, and paper pairs already listed for the pages. The workbench, folio, harbor, and clock tints were checked against 4.5 to 1 as well. They already cleared it.
- Keyboard look and walk. Arrow keys, then `goto` for every place the catalog builds (30 places). A guest's Enter key.
- Load time to `window.__READY__`, bytes on the wire, the JavaScript bundle, and the files copied into `dist/`.
- The dignitary house from the published exterior camera, after the portico columns moved out of the doorway.
- Broken gate targets in the place files. None. Nodes that share a map origin are stacks (a hearth and its blaze, a floor and its furniture), not two objects in the same spot.
- Privacy. No new cookie, tracker, beacon, or third-party fetch. The Glass Pockets sentence is unchanged. The census chart region no longer says "telemetry" to a screen reader. It is a chart.

## What was measured

### First load, before anything was changed

| | |
| --- | --- |
| Time to the HTML | 322 ms |
| Time until `__READY__` | 1,207 ms |
| Bytes by then | 4,774,754 across 50 responses |
| Textures in that burst | 41 files |
| JavaScript | 781,234 bytes, 217,268 gzipped, one file |
| `dist/` | 27,728,700 bytes |
| Gallery paintings on disk, and on the wire when the hall opened | 8,824,582 bytes, 18 files |
| Tiled textures on disk | 3,916,947 bytes, 45 files |
| Look sheets copied into `dist/` and never requested | 10,161,047 bytes, 19 files |

The door waited on every tiled texture because the material module started those downloads as soon as the script loaded.

### The same measurements after the fixes

| | Before | After |
| --- | --- | --- |
| Time to the HTML | 322 ms | 290 ms |
| Time until `__READY__` | 1,207 ms | 412 ms |
| Bytes by then | 4,774,754 | 1,554,108 |
| Responses by then | 50 | 20 |
| Textures in that burst | 41 | 6 |
| Main JavaScript | 781,234 / 217,268 gzip | 769,388 / 215,023 gzip |
| All JavaScript, including bloom, which loads only when quality is not Low and the place is not the wilds | 781,234 / 217,268 gzip | 785,296 / 219,885 gzip |
| `dist/` | 27,728,700 | 9,624,418 |
| Gallery paintings in the build | 8,824,582 | 873,979 |
| Look sheets in the build | 10,161,047 | 0 |

The six textures that still arrive before the door are grass and leaf, with their normal and roughness maps. The season tint asks for them on the first frame. The rest wait until a place actually uses them. A full walk still asks for the 41 tiled maps. Those files were not recompressed. Their hashes in `assets/reference/look/textures/SHA256SUMS` are unchanged.

Bloom is five extra files, 15,908 bytes, 4,862 gzipped. A phone on Low, and the wilds, never ask for them. On High the total JavaScript is about 4 KB larger than the old single file, because the split has a little overhead. The first file the door parses is smaller.

The gallery copies are JPEGs at most 512 pixels on the long side. The originals stay in `assets/reference/` at their old size and their old hashes. The shrink runs when `ffmpeg` is on the machine that builds. If it is not, the build keeps the originals and still opens.

A being's arrow key turned the view. In the browser the yaw moved. A guest's Enter opened `guest-house`. All 30 catalog places opened from the console with no failed request and no page error.

## What was fixed

1. **Arrow keys look.** Left and right turn. Up and down pitch, and they stop at the same limit as the mouse. The page does not scroll away under them. WASD, space, and the arrows also let go of the first-visit tour, which had been holding the camera.
2. **The first screen.** A guest's button says "Enter the dignitary house" and opens that house. The note says the written door calls it the White House, and that there is no gate out. A being still enters the hearth, or the place named in the link. A familiar still enters with a residence. The public tour does not pull a guest out of the house.
3. **Focus, names, and type size.** Skip links reach the plain path and the door. The door comes before the tools in tab order. The map's Go buttons name the place. The place title, the prompt, the banner, and the chat log are live regions. The console field has a name. The door, the map, and the notes scroll inside the window, including at twice the usual type size. The coordinate readout is hidden from the screen reader so the frame rate is not announced.
4. **Pages that were missing the same three things.** The written door, the workbench, the backup map, the charter pages, and the founding folio now have a skip link, a visible focus ring, and a reduced-motion rule. The workbench controls are at least 44px. The plain path waits a minute between clock paints when reduced motion is on. Particles already in a place hide when reduced motion is on, including if the preference changes after the place was built.
5. **The dignitary house door.** The inner portico columns sat in the opening. They now stand at the jambs. The gap between them is wide enough for the body.
6. **The load.** Textures load when a material is first used. The look sheets are not copied into the site. Gallery paintings in the build are display-sized. Bloom is a later chunk.
7. **A phone shape in the last stress note.** `docs/stress-pass-2026-11.md` spelled an example number with hyphens. The preflight treats that shape as a phone and failed the live tree. The sentence now names the three groups without joining them. The spaced and parenthesized examples were already clear of the pattern.

## What was left, on purpose

- The oval office walls are painted shells. You can pass through them. Giving them collision as turned boxes would fill the room. The door gap on the east is the way in.
- A guest still has no portal. The house is a dead end by the rule, not by a missing link. The first screen now says so before you enter.
- `/charter.html` is still the 15 November decree, in full. Charter v9 is the current file and is named from the README. The v9 lines were not copied onto that page.
- The procedural stand-in textures under the photo maps are still in the material code. They do not run while a photo is registered for that name.
- `npm ci` still reports 10 advisories in dev tooling. They were not force-upgraded.
- The screenshots in `docs/screenshots/` were not reshot. The portico change is newer than `guest-house.png`.

## Tests

New checks live in `tools/test/quality-pass.test.mjs` and in `tools/test/a11y.test.mjs`. They cover the look limits, the guest door, the column gap, the page trio, the flags staying off, the smaller painting, and the door at 32px type.

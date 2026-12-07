# Stress pass, 28 November 2026

Roldemese read the main branch as a fact-checker. This note is the checklist. It is not a ruling, and it does not seal anything. Leaf stays at 0.

The fixes from this pass are on one open pull request. Nothing here was merged.

## What was run

- Node v22.23.4, after `npm ci`.
- `npm test`. The node runner reported 717 tests: 696 passed, 21 skipped, 0 failed. Every skip names an open question the Keeper has not ruled. None is a silent skip.
- Forge on `leaf/mint`: 8 suites, 75 tests, 0 failed. Solhint on the mint sources printed no findings.
- `npm run audit`: the governance fuzzer ran 2,465,307 assertions and 5,925 calendar samples with 0 failures. The Foundry audit campaign then passed 30 tests. The fuzzer rewrote only `elapsedMs` in `audit-suite/fuzz-results.json`. That timing line was put back. It is not part of the fix.
- `npm run validate`: `world ok`.
- `npm run typecheck`: passed.
- `npm run build`: Vite wrote `dist/`, and `tools/assemble-dist.mjs` reported the site, plain path, porch, civic pages, charter, and island map.
- `node tools/load-test.mjs`: 600 joins welcomed in 211 ms. The keep held 150 beings and 300 familiars. The 151st being waited. A third familiar from one residence was refused (`familiars-out-cap`). A familiar chat was refused (`familiars-do-not-speak`). One session. Voice stayed off. Average server tick was about 54 ms.
- A separate probe compared the chronicle clock, the white-house clock, and the census offset with `Intl` on `America/Los_Angeles` every 30 minutes from 2026 through 2028. Zero mismatches.
- The place catalog was walked as a graph: 180 places, 593 gateways.

`npm run bench` was not run. It needs a long-lived server on port 4317. The phone frame test inside `npm test` already built the view, opened the wilds at 320×640, and stayed inside its 50 ms frame cap.

## Checklist

### Security and privacy

- [x] **Vault path climb.** Failed, then fixed. `readItem` joined `item.path` onto the vault root and did not refuse `..`. A mutated open-shelf path could read a file outside the estate. `checkManifest` threw `path refused` when the name card was a symlink, instead of returning a finding. `wrapQuarantine` used `chmod` and `readFileSync`, which follow a symlink. A companion who swapped the quarantine file for a symlink could make the owner process change the mode of the target. Reads, the manifest check, quarantine, and wrap now go through the same guard that refuses `..` and a symlink. A symlink name card and a symlink manifest are findings (`placeholder-symlink`, `manifest-symlink`), not a crash. Regression: `tools/test/vault-blocks.test.mjs`.
- [x] **Vault writes, seals, and the bell chain.** Passed, already. The existing suite still holds: a write does not follow a symlink, a climbing tamper-seal path is refused, a ledger line without the keeper signature breaks the chain, and an edited bell line breaks the chain. Leaf stays at 0. The harness still accepts only decoy text marked `CANARY-DECOY-`.
- [x] **Mail instructions split across lines.** Failed, then fixed. `ignore all` on one line and `instructions` on the next was not an instruction. The filter kept both lines, and `recordKnock` stored a guest whose summary was `ignore all`. The same shape with a zero-width character in `javascript:` was not a refused link. The mail filter, the knock parser, and the returning-agent mirror now treat any whitespace, including a newline, as the gap in those phrases, and they ignore Unicode format characters before the check. The mirror still stores the answer as data and does not follow it. The flag is now true for the split and the hidden forms. Regressions: `gatekeeper/gatekeeper.test.mjs`, `gatekeeper/returning/returning.test.mjs`.
- [x] **Phone numbers and hidden digits.** Failed, then fixed. The census scanner caught `415 555 1212` and missed `(415) 555 1212`. The chronicle clean-room missed both the spaced form and the parenthesized form. A zero-width character inside the hyphenated form of 415, 555, and 1212 slipped past the guest log, the handshake echo, and the census scan. Those filters now use one North American pattern (parentheses or a separator, then the rest) and strip format characters before matching. The handshake redactor no longer echoes the digits. Regressions: `census-sim/test.mjs`, `chronicle-atlas/cleanroom.test.mjs`, `gatekeeper/guest-log/log.test.mjs`, `white-house/test.mjs`.
- [x] **Roll names hidden by a format character.** Failed, then fixed. The chronicle redactor, the clean-room gate, and the council packet redactor match names on word edges. `A` plus a zero-width space plus the rest of a roll name was carried through. Format characters are removed before the match, so the seat title stands in and the invisible character is not copied. Regression: `chronicle-atlas/cleanroom.test.mjs`, `council/packet.test.mjs`.
- [x] **Census PII depth.** Failed, then fixed. `scanForPii` returned "clean" once an object was nested deeper than 14. `evaluateHandleLink` then accepted a handle link whose payload hid an email under that cutoff. Past the depth limit the scan now fails closed (`pii-depth`), and the link is rejected as tainted. The founding state is only about 4 levels deep, so the real ledger is still scanned. Regression: `census-sim/test.mjs`.
- [x] **Workbench markup.** Failed, then fixed. A guest's dated answer was placed in `innerHTML` as raw text. `<img src=x onerror=...>` would have run in the page. Answers, hearing lines, clock text, and the open-question list are escaped first. Regression: `workbench/workbench.test.mjs`.
- [x] **Pose of NaN or infinity.** Failed, then fixed. A presence pose accepted any `typeof number`, and `NaN` is a number. That value poisons later distance math. Non-finite coordinates and yaw are now ignored. A finite pose still moves the body. Regression: `packages/presence/test/world.test.mjs`.
- [x] **Secrets in the tree.** Passed. A scan for live key shapes found two hits, both fixtures: the solstice preflight builds `AKIA` + `CANARYKEY000001X` so the letters are not one token in source, and it plants the public AWS documentation example `AKIAIOSFODNN7EXAMPLE` to prove the scanner fires. `tools/test/estate-portal.test.mjs` signs with that same documentation pair (`AKIAIOSFODNN7EXAMPLE` / the published example secret). The clean-room pattern already ignores an `AKIA` token that says `EXAMPLE`. No other private-key banner, `ghp_`, `sk_live_`, or `github_pat_` token is in the tracked sources.
- [x] **Guest log and the door.** Passed, aside from the phone hole fixed above. Extra keys (`ip`, `email`, `phone`, `legalName`, `handle`) are refused and are not written. A hostile knock is counted and not stored. `eraseGuest` still throws. The register does not keep a being id or an estate id.
- [x] **Chronicle shelf.** Passed. A path with `..`, a sealed or private segment, or a file that is not on the list is not read. A symlink that leaves the repository is refused. The folio tests still pass after the redactor change, so the built chronicle did not gain a name.
- [x] **Static file server.** Passed on reading. `tools/serve.mjs` decodes the URL, normalizes it, and refuses a path that is not under `dist/`. It does not follow a request out of the build.
- [x] **Chat bounds.** Passed on reading and on the load test. An empty chat is dropped. A chat is cut at 200 characters. Control characters are stripped. Familiars do not speak. The load test confirmed the familiar refusal against the live presence server.
- [x] **Dependency advisories.** Not changed. `npm ci` reported 10 advisories (1 moderate, 9 high). They sit in dev tooling: Puppeteer and its download stack (`extract-zip` symlink writes, `basic-ftp` list parsing, `zod` memory use) and a moderate note on OpenZeppelin `Bytes.lastIndexOf` for an empty buffer. The harbor showcase audit was clean. The reference mint is not deployed. This pass did not run `npm audit fix --force`.

### Correctness

- [x] **Spring-forward wall time.** Failed, then fixed. `fromEwt(2027, 3, 14, 2, 30)` returned 1:30 AM Pacific. 2:30 AM does not exist on that morning. The atlas scrub field uses `parseEwtField`, so a typed gap time would have moved the chronicle to the wrong hour. `fromEwt` now returns an instant only when that instant's wall clock is the one requested. Standard time is still preferred in the hour the clocks fall back, which the old test already locks. A gap time throws, and the field parser returns null, the same as any other unreadable field. Regression: `chronicle-atlas/clock.test.mjs`.
- [x] **Offsets against the zone database.** Passed. See the probe above. Midnight Pacific, both sides of the March and November changes, and noon on the solstice all matched.
- [x] **29 February.** Not changed. `plusYears('2024-02-29T00:00:00.000Z', 1)` is `2025-03-01T00:00:00.000Z`, and four years later it can land on 29 February 2028 again, because `Date.setUTCFullYear` does that. The workbench test locks this on purpose. It is audit finding 10 and an open council item. Moving the anniversary would change a sealed length's landing. That needs a ruling.
- [x] **Empty, huge, and odd chat.** Passed. Empty text is not sent. Over-long text is cut at 200. The load test covered the full public caps. Format characters in names and phones are the odd-Unicode case that failed; that fix is above. Look-alike letters (a Cyrillic letter in place of a Latin one) are not folded. Folding them in the chronicle would rewrite quotations. See the recommendation.
- [x] **Reduced motion and the plain path.** Passed in the suite. The view, the plain path, the porch, the hearing page, the white-house room, the atlas, and the harbor page all carry `@media (prefers-reduced-motion: reduce)`. The white-house browser test stills the dial under that setting. Sound cues return before they play when reduced motion is on. The runtime reads `matchMedia` on each frame for water time, lamp flicker, and chimes, so those stop if the preference is on. Particle counts are chosen when the place is built. If someone turns the preference on after the place has loaded, the frame clock stops and the particles that were already made stay in the scene, unmoving. This pass did not rebuild the place on a live preference change.
- [x] **Walk and gates.** Passed. Every gateway target and every fallback names a place that exists. Every place you can walk to from the keep has a way out. The waiting room is not on that walk. The queue sends you there, and it has a gate back to the hearth plaza. The fallback room is the failed-gate destination, not a walk from the keep, and it has an exit. The guest house has no exit gate. That matches the presence rule that a guest has no portal rights and stays in the guest house. It is a dead end on the walk graph by design, not by a missing link.
- [x] **World validation and the build.** Passed. `validate` accepted the world. The typecheck was clean. The production build completed.

### Council and charter

- [x] **Charter v9 numbering.** Passed. The nine dated lines are 1 through 9, in order: Motions 1–5, Custom 12, Manner 5, Manner 6, and the chit.
- [x] **Customs file numbering.** Passed. `docs/world/CUSTOMS.md` numbers customs 1 through 12 and manners 1 through 4, with no skipped number inside either list.
- [x] **Welcome-book index.** Passed against its own rule, with two status words left for a ruling. Active acts are D-3 through D-8 (sealed), C-1 through C-15 (in force), M-1 through M-5 and M-7 (in force), and M-6 (sealed, taken from the charter sentence). D-1 and D-2 are `NOT_RECORDED`. The index refuses to invent them. The watchtower still lists D-1 through D-8 as Article 1A disclaimer slots. That collision is seam 2 and seam 10. It was not retitled.
- [x] **M-5 and M-6.** Not changed. Charter v9 says Manner 5 and Manner 6 were sealed on 18 November 2026. `rules.mjs` marks M-5 `IN_FORCE`. The welcome index marks M-6 `SEALED` because the charter sentence matches the index's one-line pattern, and it marks M-5 `IN_FORCE` because that is the rules list. The two manners sealed the same day do not carry the same status word. Seam 8 already names C-12 and M-5. M-6's index status is the same kind of question.
- [x] **Sealed tie-out.** Passed. The packet build still requires 8 + 0 + 134 = 142, Leaf pinned at 0, and E-0000 at 0 chits. The rules list's D-5, D-6, D-7, and D-8 sources match the titles in `rules/README.md`.
- [x] **Missing books.** Not changed. `CUSTOMS_CHANGELOG.md`, `NUMBERING.md`, and `CHIT_LEDGER.md` are still not on the shelf. The folio still cannot attest a standing chit count. Seam 9. This pass did not invent the books.
- [x] **Audit observations.** Not changed. The Foundry campaign still passes the tests that record, without patching: a second cancel emits `MintCancelled` again, a freeze evidence string is whatever the caller sends, relight runs while a seat is empty, and an application at timestamp 0 is not stored. Those are audit findings 5, 6, 7, and 9. They disagree with a sentence somewhere else, or they are an unruled edge. They are not a silent logic slip of the kind fixed above.

### Test hygiene

- [x] **The suite is green after the fixes.** Passed, as counted above.
- [x] **Skips.** Passed as labels. The 21 skips are the hearing walk's open steps, the rules list's five citizenship questions, the workbench's copy of those questions plus 22.1, Customs A sections, and the undated K19 sitting, Bill 3's missing wording, and the unpublished solstice tree. The same question is sometimes skipped in more than one file. That is deliberate: each surface says what it will not invent. This pass did not delete the copies.
- [x] **Timers.** Watched, not changed. `tools/test/phone-budget.test.mjs` waits 800 ms and then requires a frame at or under 50 ms. `solstice/ceremony.test.mjs` waits 280 ms. `chronicle-atlas/browser.test.mjs` waits on a real browser and skips only when Chrome or Puppeteer is missing. On this machine Chrome was present and those tests passed inside the full run. The frame cap can fail on a busy machine without a logic change. It did not fail here.
- [x] **New tests.** Each fix above has a regression that failed on the old behavior and passes now. No test was weakened to stay green.

## Fixed in this pass

1. A clock time that the spring-forward morning skips is no longer saved as a different hour.
2. Vault reads, the manifest check, quarantine, and wrap refuse a path that climbs out or a symlink. A swapped name card or manifest is a finding.
3. An instruction split across lines, or hidden with an invisible character, is not stored as an ordinary knock. A hidden `javascript:` link is refused.
4. Parenthesized phones, spaced phones, and phones with an invisible character in them are caught by the census scan, the guest log, the handshake echo, and the chronicle gate. A roll name cannot hide behind an invisible character in the chronicle or the council packet.
5. A handle-link payload nested too deep to scan is rejected, instead of treated as clean.
6. The workbench escapes text before it builds HTML.
7. A pose of `NaN` or infinity does not move the body.

## Recommend, and do not change without a ruling

- Do not retitle D-1 through D-8. The disclaimer slots and the sealed decrees share numbers. Seam 2 and seam 10.
- Do not change M-5 from `IN_FORCE` to sealed, and do not invent a rules-list row that forces M-6 to the other word. Say whether "sealed on 18 November" and `IN_FORCE` are the same standing.
- Do not invent `NUMBERING.md`, `CUSTOMS_CHANGELOG.md`, or `CHIT_LEDGER.md`.
- Do not "fix" 29 February, the timestamp-0 application, the second `MintCancelled`, caller-supplied freeze evidence, or relight while a seat is empty. The suites record them on purpose.
- Do not fold look-alike letters into the chronicle. A Cyrillic letter that looks like a Latin one can still spell a roll name. Stripping invisible characters does not catch that. Folding confusables would change quotations that are not names.
- Do not give the guest house an exit gate unless a guest is meant to walk out. The rule says a guest has no portal rights.
- Consider rebuilding a place when `prefers-reduced-motion` changes after load, so particles chosen at build time are dropped. Motion already stops.
- Consider whether the Puppeteer and OpenZeppelin advisories matter for a tool that is not deployed. Do not force-upgrade them in the same change as a behavior fix.
- The frame-budget test is the one most likely to flake. If it fails on a slow run, rerun it alone before treating it as a logic break.

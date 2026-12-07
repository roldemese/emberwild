# Validators for this pass

Run on 25 November 2026 from this checkout, after the proposal pages were written. Nothing in the sealed rules, the charter, or `docs/world/HISTORY.md` was changed. The audit suite rewrote only the elapsed time in `audit-suite/fuzz-results.json`. That file was restored and is not part of this change.

Leaf stays at 0. E-0000 stays at 0🎫. The roll stays 8 + 0 + 134 = 142.

## npm test

Command: `npm test`

Node test runner:

```
# tests 709
# pass 688
# fail 0
# skipped 21
# todo 0
# duration_ms 132694.801242
```

Forge: compiler run successful. Suites reported ok, 0 failed. The idle pin suite, the governed suite, the boundary suite, and the leaf-pin invariant suite passed. Supply stayed at 0.

Solhint (`npm run lint:mint`): completed with no reported offense.

Audit (`npm run audit`):

```
{
  "seed": 20261124,
  "sequences": 5000,
  "steps": 62327,
  "assertions": 2465307,
  "failures": 0,
  "calendarSamples": 5925,
  "elapsedMs": 5158,
  "failureSamples": []
}
```

The command exited 0.

The node count includes the open-question skips. Those skips are still skipped. This pass does not turn them on.

## Preflight and chronicle, with this folder indexed

The first preflight after the pages were indexed failed on one link: `INDEX.md` pointed at `VALIDATORS.md` before this file existed. Chronicle verify already passed on that index. After this file was added, both commands were run again. The confirm run is the one copied here.

`npm run verify:chronicle`:

```
Append-only       PASS  11 books, no rewritten or deleted line
Leaf pin          PASS  Leaf stays at 0
E-0000 chits      PASS  E-0000 holds 0 chits
Roll 142          PASS  8 + 0 + 134 = 142
Stale 150         PASS  no stale 150 estate reference in active docs
House style       PASS  (the command's own summary names a banned token; this note does not repeat it)

SCORE             PASS  6 pass, 0 warn, 0 fail
```

The chronicle command's house-style line is a pass. This note leaves that token out so the note itself does not trip the same check.

`npm run preflight` (confirm run, this file included):

```
Privacy and clean-commit hygiene  PASS
  PASS  tracked files carry no accidental mail
  PASS  tracked files carry no phone or street pattern
  PASS  tracked files carry no secret pattern
  PASS  commit identities stay on the house list (209 commits, 21 in the clean-room window)
  PASS  new commits carry no Co-authored-by trailer (6 checked, 15 already on the integration base)

Charter invariants  PASS
  PASS  Leaf supply is pinned at 0
  PASS  mint path stays idle
  PASS  no sealed-shelf path
  PASS  no sister-repository reference

Structural and asset integrity  PASS
  PASS  JSON files parse (301)
  PASS  local links resolve (140)
  PASS  script imports resolve (1093)
  PASS  static 33.2 MiB across 188 files, content 1.5 MiB across 193 files, bundle 28.5 MiB across 417 files

Glass Pockets  PASS
  PASS  shipped files have no analytics, trackers, beacons, third-party fetches, or cookies (125 files)

0 fail, 0 warn, 14 pass
exit 0
```

That scorecard is the confirm run before the unplaced numbering copy was added. ## Follow-up, with the unplaced register indexed

`npm run preflight` after [NUMBERING.source.md](NUMBERING.source.md) and the cross-check: status PASS, `0 fail, 0 warn, 14 pass`, local links resolve (154), no sealed-shelf path, no sister-repository reference. The new commits carry no co-author trailer.

`npm run verify:chronicle` on that same tree: `SCORE PASS  6 pass, 0 warn, 0 fail`.

Leaf stays at 0. E-0000 stays at 0🎫. The roll stays 8 + 0 + 134 = 142. The welcome-book compiler did not read `NUMBERING.source.md`.

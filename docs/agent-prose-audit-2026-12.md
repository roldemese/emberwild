# Agent-facing prose audit, 4 December 2026

This pass follows Lauren Tan's prompt (the public post at https://x.com/i/status/2128595523787431957). Inventory the unstructured text written for agents. Turn what a machine can check into a check. Delete the prose that only restated that check. Keep a sentence when the check cannot replace it.

The blinded ablation in steps 3 and 4 of that prompt was not run. There is no separate judge and no three-replicate scorecard. UNVERIFIED whether the text kept below earns its place under that prune rule. Text was removed only where it restated a check that now exists, or where it restated a live value and had already drifted. The privacy scan and the draft-only rule were not weakened.

## Inventory

There is no `AGENTS.md` and no Cursor rules directory.

| File | Bytes | What it is |
| --- | ---: | --- |
| `CONTRIBUTING.md` | about 6.6 KB | Instructions for bots and for people who open a pull request |
| `rules/README.md` | 2.0 KB | The status key for `rules/rules.mjs`, and the questions `rules/checks.mjs` does not answer |
| `docs/architecture.md` | 5.3 KB | Design of the 3D layer. One sentence restated `council/flags.json` and was false |
| `docs/architecture-2026-11-09.md` | 17.9 KB | The earlier pass, kept as history |
| `docs/skills/COMPANION_SKILLBOOK.md` | 20.0 KB | A reading record. The Keeper asked to be able to read it. Not a root instruction |
| `docs/GLOSSARY.md` | 15.0 KB | House words for a reader |

`rules/rules.mjs` and `rules/checks.mjs` are the data and the check. They are not prose to prune.

## What became a check

| Claim that was only prose | Check |
| --- | --- |
| A new `*.test.mjs` must be on the `npm test` list | `test-manifest` in `scripts/solstice/agent-surface.mjs`. `council/ballot-diff.test.mjs` was off the list and is now on it |
| A `cursor/` branch is lowercase `cursor/<descriptive-name>-<suffix>` | `cursor-branch`, only when `GITHUB_HEAD_REF` is set and the name starts with `cursor/` |
| The contributor guide keeps draft-only, the owner-authorized merge, and the privacy categories | `draft-and-privacy`. The sentences stay. The check fails if they are deleted |
| `docs/architecture.md` must not claim the familiars switch is off | `architecture-flags` |
| A `Co-authored-by` trailer fails the preflight | already `commit-trailers` in `scripts/solstice/hygiene.mjs`. The guide now names that check |

`npm run preflight` runs the new section. It does not change `PRIVACY_ENFORCED`, and it does not turn a draft into something a bot may merge.

## What was deleted

- The folder-by-folder restatement in `CONTRIBUTING.md`. The README map is the list. The test-file sentence now points at `test-manifest`.
- The capacity numbers in `docs/architecture.md`. They now point at `PUBLIC_CAPACITY` in `packages/shared/protocol.mjs`.
- The sentence that said the familiars switch was off. The switches are `council/flags.json`, checked by `council/flags.test.mjs`.

## What stayed, and why

- **Draft pull requests only.** A bot has to read this before any check runs. The check `draft-and-privacy` only proves the sentence is still there.
- **Owner-authorized merges.** Alec has given Arutha standing permission to merge. That is not a license for bots to merge freely. Who holds the permission is a grant, not a lint. A branch that does not start with `cursor/` is not failed, so a person's branch is not forced into the bot pattern.
- **The privacy categories** a scanner does not flag by itself: job, union, SSA, family, bank, health, vault, private glyphs, and sealed D-1. The scan still fails a new hit. This pass does not set `PRIVACY_ENFORCED` to false. Two new files name a public roll name so a check can hold the sentence. They are allowlisted for `personal-name` only.
- **Sealed text is not edited.** A hash lock on the acts would block a new numbered act. That is a council decision, not a lint added here.
- **Say craft for the noun the guide already names.** The exceptions stay: a verb, an identifier, and quoted or sealed text. A lint cannot tell those apart without false hits.
- **The skillbook, the glossary, the earlier architecture pass, and `rules/README.md`.** They are reading records. The ablation that would justify deleting them was not run. The citizen-dividend section of the skillbook is already named in the partition plan as craft that should leave. It was not moved.

## UNVERIFIED

Whether any kept page earns its place under the pre-registered prune rule in the prompt (drop the larger text unless its median beats the smaller by at least 2 points). That needs isolated replicates and a judge that grades diffs, not this pass.

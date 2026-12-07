# Contributing

This guide is for the bots that craft changes here, and for any person who opens a pull request. It records rules the repo already follows. It does not add new ones. Where a rule comes from a script or another page, the source is named so you can read it.

## The three rules that never bend

1. **Draft pull requests only.** Open every pull request as a draft.
2. **Merges are owner-authorized.** Alec, the owner, has given Arutha standing permission to merge, including if the owner is incapacitated. That permission is Arutha's. It is not a license for bots to merge freely. Every other bot still does not merge: do not merge a pull request, do not enable auto-merge, and do not close someone else's pull request.
3. **Nothing private goes into the repo.** See [The privacy rule](#the-privacy-rule).

## Branch naming

- Name every branch `cursor/<descriptive-name>-<suffix>`.
- Use lowercase letters, digits, and hyphens only. Case-insensitive file systems cannot hold two branches that differ only in case. When `GITHUB_HEAD_REF` is set, the preflight check `cursor-branch` fails a `cursor/` name that is not that pattern. A branch that does not start with `cursor/` is not failed, so a person's branch may use another name. Bots still use the prefix.
- The suffix is a short code your session gives you. Existing branches show the shape: `cursor/sitting-b-familiars-eece`, `cursor/preflight-site-imports-5d1f`.
- Branch from `main` unless you are stacking on another pull request. If you stack, set the base to the parent's branch so the diff shows only your commits.
- Do not leave your branch to work on another. Open a second branch and a second pull request for a second topic.

## Commits

- One commit for each logical change. A short imperative subject, as in the log: "Add a solstice packager and a public porch".
- Do not add a `Co-authored-by` trailer. The preflight check `commit-trailers` fails a new commit that carries one (`scripts/solstice/hygiene.mjs`).
- Use the git identity already configured on the machine. Do not set a different one, and do not put a personal mail address in a commit.
- Do not amend or force-push a commit someone else may have read. On a branch you opened yourself, a lease-protected push after integrating remote commits is the only exception.

## Pull requests

- Create the pull request as a **draft**, with the base `main`.
- The body says what changed, how you checked it, and what is marked UNVERIFIED.
- Group related changes into one pull request. Do not mix unrelated topics.
- After you open the pull request, stop. Do not merge it, and do not mark it ready for review unless a person asks. Arutha's owner-authorized standing permission is the one exception (rule 2).

## The privacy rule

This repo is public text. Keep out anything private about a real person: their livelihood, memberships, government benefits, money and accounts, wellbeing, relatives, or private notes and files. The categories that stay out, even when a scanner does not flag the sentence, are job, union, SSA, family, bank, health, vault, private glyphs, and sealed D-1. Keep out legal names, mail addresses, phone numbers, street addresses, signatures, and keys. The repo's own door says the same about guests: it keeps a public name, dates, and status, and never keeps secrets (`gatekeeper/PRIVACY.md`, `welcome-book/WELCOME_BOOK.md` card 3). Removals made for privacy are logged in [REDACTIONS.md](REDACTIONS.md).

- Describe a person by their seat or role, as the estate records do, and never by a legal name. A role is "the Librarian." A name from the real world is not.
- Do not copy a private detail into a test fixture, a screenshot, a changelog line, or a commit message. A pull request body is public too.
- Do not quote a private message. Summarize what was decided, in public terms, or leave it out.
- If you are not sure a detail is public, leave it out and mark the gap UNVERIFIED.
- Run both scans before you push, and fix what they report:

```bash
node scripts/privacy_check.mjs   # the estate records: names, mail, phone, street, signature lines
npm run privacy                  # the public tree: mail, handles, IP addresses, roll names, redactions
npm run preflight                # the same public-tree scan, plus charter, links, and commit hygiene
```

`npm run privacy` is on `main`. `npm run preflight` carries it as the last section. `.github/workflows/preflight.yml` runs that preflight on every push and every pull request, after the build, and sets `PRIVACY_BASE` to the pull request's base commit. A hit on a line the pull request adds fails the run. Hits already on the base are counted and do not fail it. `PRIVACY_ENFORCED` in `scripts/solstice/privacy.mjs` stays `true`. Setting it to `false` turns a new hit back into a warning, and the tests reject that.

If a scan flags text that was already in the repo before your change, do not hide it and do not rewrite sealed text to clear it. Report it in the pull request and leave the decision to a person.

## Sealed text and wording

- **Never edit act text.** Decrees, customs, manners, the charters, the rules list, the chronicle, the door lines, and the sealed books keep their wording. If you think one is wrong, flag it in your pull request or in an open-items page. A change to an act is a new numbered act for the council, not an edit (`council/proposals/2026-11-25/INDEX.md`).
- **Use only text already in the repo.** Do not fill a blank from memory. The act index says it directly: "Do not fill a blank from memory."
- **Mark what you could not check as UNVERIFIED.** Say what you looked for and where.
- **Say craft where it fits.** In new prose, write "craft" for the noun "work" when it names made things ("the craft of the pass," "later craft"). Leave "work" alone when it is a verb, part of an identifier like `workspace` or `workbench`, or inside quoted or sealed text.
- Use the council's own forms: Hearth Council, the Keeper, the Leaf, SIMULATION. The [glossary](docs/GLOSSARY.md) lists them.

## The ground rules of the world

- The Leaf stays at 0. Nothing here mints, deploys, or moves money. Leaf rooms are labeled SIMULATION.
- Nothing is deployed from this repo, and no change should add a paid service, an account, or a third-party request. The Glass Pockets check fails shipped files that carry analytics, trackers, beacons, third-party fetches, or cookies (`scripts/solstice/glass.mjs`).
- New standalone pages follow the existing ones: `lang` on the root element, a title, one `h1`, headings in order, alt text on informative images, a skip link, and visible focus.

## Before you push

```bash
npm test                  # the full suite (needs the mint Forge toolchain, see README)
node --test path/to/file  # a narrower run for the files you touched
npm run preflight         # the clean-room checks
node scripts/privacy_check.mjs
```

Commits drop every Co-authored-by trailer (`.githooks/commit-msg`). A push to `main` runs preflight and the privacy scan on the commits being pushed, and it is refused if either fails (`.githooks/pre-push`).
Known history already on main is listed in `.githooks/MAIN_PUSH_BASELINE.md`. That list expires at the Dec 21, 2026 publish. A new failure still blocks the push.

If you cannot run something, say so in the pull request. Do not report a check as passing that you did not run.

## Where things go

The [README](README.md) map is the folder list. A test sits beside the code and is named `*.test.mjs`. The preflight check `test-manifest` fails if a tracked test file outside `leaf/mint/lib/` is left off the `npm test` list in `package.json`.

## History

[CHANGELOG.md](CHANGELOG.md) lists what has merged. It is generated from the merged pull requests by `npm run changelog` (see `scripts/changelog.mjs`). Do not add your own entry by hand. A person regenerates it after a merge.

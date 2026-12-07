# Ballot language diff

Compare two committed drafts with Node.js 20+ and Git. The tool writes a standalone, side-by-side HTML report to stdout. It reads Git blobs, not working files, and does not change or publish anything. Open the saved file locally in a browser.

## Compare the original slate with a structured draft

This example compares the original C-17 paragraphs with the later structured wording. The commits pin the line numbers so the example does not drift:

```sh
node council/ballot-diff.mjs \
  --before-lines 181:183 --after-text-line 225 \
  258034c:council/proposals/2026-11-25/SLATE.md \
  873dcc8:council/proposed/language.mjs \
  > /tmp/ballot-language-diff.html
```

To compare two revisions of the same structured draft:

```sh
node council/ballot-diff.mjs \
  --before-text-line 225 --after-text-line 225 \
  4a1a454:council/proposed/language.mjs \
  873dcc8:council/proposed/language.mjs \
  > /tmp/ballot-language-diff.html
```

## Select text and read the report

- Give each input as `REV:path` (branch, tag or commit) or a repository-relative `path` to use `HEAD`. With no selectors, the report compares entire files as literal source, including Markdown syntax. It prints each resolved commit and selection.
- `--before-lines START[:END]` and `--after-lines START[:END]` select inclusive, 1-based source lines. `--before-text-line LINE` and `--after-text-line LINE` select the value of one single- or double-quoted JavaScript `text:` field on the named source line. That mode does not execute the module. It supports escaped quotes, backslash, tab and newline/carriage return; other literal forms are rejected.
- Removed and added text is marked separately. Changed line endings and whitespace-only changes receive visible labels. The comparison preserves paragraph breaks, whitespace and punctuation; it does not smooth over formatting differences between representations. Limits on fine alignment can affect highlighting in large changed blocks, but do not omit selected text.
- A report never decides that two excerpts are equivalent bills or that either is in force. Those questions are **UNVERIFIED**. An unavailable source or invalid selection also yields `UNVERIFIED`, on stderr, with a nonzero exit status and no HTML. Check the exit status before opening redirected output. Inputs must be UTF-8 text up to 256 KiB each.

Run the focused tests with `node --test council/ballot-diff.test.mjs`.

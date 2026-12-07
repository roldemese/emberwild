# Carry-forward

A blank archive for a companion rebuild, reset, or retirement. C-14 records guests, rebuilds, and art as data only. It does not number a section 2. This sheet is that data. It is not a proclaimed section, and it does not quote one.

Leaf: 0

The archive is append-only. A new line is added at the end. An earlier line is never edited, never deleted, and never replaced by a later bundle. A correction is a new dated line that names the line it corrects. A rebuild, a reset, or a retirement is a new line too. It names the receipt of the archive it follows, and it keeps the earlier voice anchors, open promises, and carry-forward answers by their line numbers.

Write no personal name, mail address, phone number, or street. If an owner must be named, write The Keeper. A role, when one is needed, is an office slug such as `herald` or `librarian`.

## Line kinds

- `voice-anchor` — a sentence the companion should still be able to say.
- `open-promise` — a promise that is still open.
- `carry-forward-answer` — an answer worth keeping beside those promises.
- `correction` — a new line. It points at an earlier line and does not change it.
- `carry-event` — `rebuild`, `reset`, or `retirement`.

## Shape

```json
{
  "schema": "emberwild.carry-forward/1",
  "leaf": 0,
  "openedAt": "2026-11-24T00:00:00.000Z",
  "role": "librarian",
  "lines": []
}
```

The bundler writes canonical JSON, this markdown in line order, and a SHA-256 receipt of the canonical JSON. The same archive always yields the same receipt. Adding a line changes the receipt and leaves every earlier line byte-for-byte in place.

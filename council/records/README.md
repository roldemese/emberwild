# Act and bill record files

`npm run preflight` checks the existing Welcome Book act index, the `ACTS`
records in `council/proposed/language.mjs`, and individual JSON files under
`council/records/`, including subdirectories. Stage a new file so preflight can
find it in Git. For a fixture outside Git, use
`npm run preflight -- --root <fixture> --json`.

Use one record per JSON file and follow [the schema](record.schema.json).

- `schemaVersion` is `1`. For an `act`, use the existing series ID (`D`, `C`,
  or `M` with a hyphen and number) and matching `kind` (`decree`, `custom`, or
  `manner`). A `bill` uses `Bill <number>` with an optional uppercase suffix,
  such as `Bill 2A`. IDs must be unique among these JSON files; section IDs
  must be unique within a record. A bill has one `kind`, shared by its sections.
- `source` cites the record with a repository-relative `file` and a one-based
  `line`. Use `endLine` for an inclusive range. Each section also cites its
  source lines, and its `text` must match those lines exactly, using LF for
  line breaks. Cite existing public source files in the audit tree, outside
  the record directory and the generated act index. Do not copy private text
  or fill in missing wording.
- If wording or provenance is uncertain, set `status` to `UNVERIFIED` and
  `sections` to `[]`. Keep a citation or title if known; otherwise use `null`.

A malformed entry fails preflight. The finding names the file and the location
and does not print the record values. The existing JSON syntax gate for
generated inputs is unchanged.

Validation checks structure and citations; it does not seal a record or
establish that a cited source is authoritative. The existing index and
proposal module keep their own formats; a draft citation label is not a seal.

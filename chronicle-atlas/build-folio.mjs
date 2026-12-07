/**
 * Compile the public chronicle into the Founding Folio.
 *
 *   node chronicle-atlas/build-folio.mjs            write the folio and the bundle
 *   node chronicle-atlas/build-folio.mjs --check    write nothing; exit 1 if a file is stale
 *   node chronicle-atlas/build-folio.mjs --root <repo> --out <folder>
 *
 * It writes three files, all inside its own folder:
 *   folio/founding-folio.html   typeset for paper, one file, no script
 *   folio/FOUNDING_FOLIO.md     the same folio as plain text
 *   data/chronicle.json         the bundle the atlas reads
 *
 * Read-only on the shelf. The same shelf gives the same bytes: no date of
 * making, no host name, no zone. The clean-room gate runs over everything
 * before any of it is written. When the gate fails nothing is written.
 * Exit 0 when all is well. Exit 1 on a gate failure or a stale file. Exit 2 on a bad argument.
 */
import { pathToFileURL } from 'node:url'
import { BUNDLE_PATH, buildChronicle } from './compile.mjs'
import { defaultRoot, deliver, HERE, parseArgs } from './cli.mjs'
import { FOLIO_HTML, FOLIO_MD, renderFolioHtml, renderFolioMarkdown } from './folio.mjs'

/** Everything one build writes, as { path, text }, with the compile it came from. */
export async function folioOutputs(root) {
  const built = await buildChronicle(root)
  return {
    built,
    outputs: [
      { path: BUNDLE_PATH, text: built.text },
      { path: FOLIO_HTML, text: renderFolioHtml(built.bundle) },
      { path: FOLIO_MD, text: renderFolioMarkdown(built.bundle) },
    ],
  }
}

async function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  const { built, outputs } = await folioOutputs(args.root || defaultRoot())
  const code = deliver({ built, outputs, outDir: args.out || HERE, check: args.check, log: args.quiet ? () => {} : console.log })
  process.exit(code)
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}

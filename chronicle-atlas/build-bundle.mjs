/**
 * Build the chronicle bundle the atlas reads.
 *
 *   node chronicle-atlas/build-bundle.mjs            write data/chronicle.json
 *   node chronicle-atlas/build-bundle.mjs --check    write nothing; exit 1 if the file is stale
 *   node chronicle-atlas/build-bundle.mjs --root <repo> --out <folder>
 *
 * Read-only on the shelf. The same shelf gives the same bytes. The clean-room
 * gate runs first, and when it fails nothing is written.
 * Exit 0 when all is well. Exit 1 on a gate failure or a stale file. Exit 2 on a bad argument.
 */
import { pathToFileURL } from 'node:url'
import { BUNDLE_PATH, buildChronicle } from './compile.mjs'
import { defaultRoot, deliver, HERE, parseArgs } from './cli.mjs'

export async function bundleOutputs(root) {
  const built = await buildChronicle(root)
  return { built, outputs: [{ path: BUNDLE_PATH, text: built.text }] }
}

async function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(2)
  }
  const { built, outputs } = await bundleOutputs(args.root || defaultRoot())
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

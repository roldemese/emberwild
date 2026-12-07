/**
 * Hearth Council switches. The file defaults are all off.
 * A test may overlay them for one function call. The overlay does not
 * write the file.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FILE = join(dirname(fileURLToPath(import.meta.url)), 'flags.json')

export function readFlagFile() {
  return Object.freeze({ ...JSON.parse(readFileSync(FILE, 'utf8')) })
}

let overlay = null

export function flags() {
  return overlay || readFlagFile()
}

export function flag(id) {
  return flags()[id] === true
}

export function withFlags(partial, fn) {
  const prev = overlay
  const prevGlobal = globalThis.__emberwildFlags
  overlay = { ...(overlay || readFlagFile()), ...partial }
  globalThis.__emberwildFlags = overlay
  try {
    return fn()
  } finally {
    overlay = prev
    if (prevGlobal === undefined) delete globalThis.__emberwildFlags
    else globalThis.__emberwildFlags = prevGlobal
  }
}

/**
 * Display text for the familiars decree.
 * With the flag off, this returns the string it was given.
 */
import flagsFile from '../../council/flags.json' with { type: 'json' }
import { rewriteFamiliarText } from '../../council/proposed/language.mjs'

let fileFlags = { familiars: flagsFile.familiars === true }

export function bindFileFlags(next) {
  fileFlags = { familiars: next?.familiars === true }
}

function familiarsOn() {
  const live = globalThis.__emberwildFlags
  if (live && typeof live === 'object') return live.familiars === true
  return fileFlags.familiars === true
}

export function present(text, options = {}) {
  const source = String(text ?? '')
  if (options.sealed || options.history) return source
  if (!familiarsOn()) return source
  return rewriteFamiliarText(source)
}

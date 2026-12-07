/**
 * The door out, a clean departure. One ask is enough, and asking again changes nothing.
 * The register keeps the date and the status left. Nothing is erased.
 * No key, no proof, no reason, and no secret is needed. This preview sends nothing.
 */
import { pacificIso, stamp, toMs } from './sky-clock.mjs'

export const CUSTOM = 'Customs A §1'
export const LEAVE_LINE = 'You can leave whenever you like. Leaving is never held against you, and the door stays open if you come back. If you leave, the door remembers you kindly. Coming back is always allowed, unless a hearing has closed the door to you.'
export const HOW_TO_LEAVE = 'Ask once. The guest is removed from the friends list. The register keeps the date and the status left.'

/** One ask. A second ask returns the first answer with nothing changed. */
export function askToLeave(state, input) {
  if (state && state.asked) return { ...state, changed: false }
  const ms = toMs(input)
  return {
    asked: true,
    changed: true,
    custom: CUSTOM,
    line: { at: pacificIso(ms), stamp: stamp(ms), status: 'left' },
    friends_list: 'removed',
    kept: ['the date', 'the status left'],
    erased: [],
    needs: [],
    sent: false,
  }
}

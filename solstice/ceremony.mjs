/**
 * Solstice opening. Year 1 begins when the clock in gatekeeper/clock.mjs
 * reaches Y1 S1 D1. This module decides whether the ceremony is showing.
 * It does not mint, and it does not read or write a rule.
 */
import { emberwildClock, stamp, YEAR_ONE_START } from '../gatekeeper/clock.mjs'

export const PREVIEW_PARAM = 'solstice'
export const PREVIEW_VALUE = 'preview'
export const DISMISS_MARK = 'dismissed'
export const OPENING_MARK = 'Year 1, Season 1, Day 1'
export const HEARTH_REST = 1
export const HEARTH_LIT = 1.58

const OPENING_LINE = 'The solstice opening. The hearth is lit.'
const REHEARSAL_LINE = 'Rehearsal of the solstice opening.'

export function openingInstant() {
  return YEAR_ONE_START
}

export function readPreview(search) {
  const text = search instanceof URLSearchParams
    ? search.toString()
    : String(search || '').replace(/^\?/, '')
  return new URLSearchParams(text).get(PREVIEW_PARAM) === PREVIEW_VALUE
}

export function dismissedFrom(stored) {
  return stored === DISMISS_MARK
}

function toMs(now) {
  if (now instanceof Date) return now.getTime()
  if (typeof now === 'number') return now
  if (now == null) return Date.now()
  const ms = Date.parse(String(now))
  if (!Number.isFinite(ms)) throw new Error('A ceremony needs a timestamp.')
  return ms
}

export function ceremonyCopy(rehearsal, opened = false) {
  return {
    mark: OPENING_MARK,
    stamp: stamp(YEAR_ONE_START),
    line: rehearsal ? REHEARSAL_LINE : OPENING_LINE,
    soundOff: 'Hear the hearth',
    soundOn: 'Hearth quiet',
    dismiss: 'Close',
    rehearse: opened ? 'Show the opening' : 'Rehearse opening',
  }
}

/**
 * Before the solstice the ceremony stays dark unless the visitor asks
 * to rehearse (`?solstice=preview` or the rehearse toggle).
 * At the solstice instant, and after it, the ceremony is lit
 * until the visitor dismisses it.
 */
export function resolveCeremony(input = {}) {
  const ms = toMs(input.now)
  const clock = emberwildClock(ms)
  const opened = ms >= Date.parse(YEAR_ONE_START)
  const rehearsing = input.rehearsing === true
  const preview = readPreview(input.search) || rehearsing
  const dismissed = input.dismissed === true
  const active = !dismissed && (opened || preview)
  const rehearsal = active && !opened
  const copy = ceremonyCopy(rehearsal, opened)
  return {
    active,
    opened,
    preview,
    rehearsal,
    dismissed,
    rehearsing,
    clock,
    now: ms,
    search: typeof input.search === 'string' ? input.search : '',
    mark: copy.mark,
    stamp: copy.stamp,
    line: copy.line,
    lines: [copy.mark, copy.stamp, copy.line],
    copy,
    hearthScale: active ? HEARTH_LIT : HEARTH_REST,
  }
}

/** Dismiss hides the ceremony. Show brings it back. Toggle flips that. */
export function toggleCeremony(state, control = 'toggle') {
  const base = {
    now: state.now,
    search: state.search,
    dismissed: state.dismissed,
    rehearsing: state.rehearsing,
  }
  if (control === 'dismiss') {
    return resolveCeremony({ ...base, dismissed: true, rehearsing: false })
  }
  if (control === 'show') {
    if (state.opened) return resolveCeremony({ ...base, dismissed: false })
    return resolveCeremony({ ...base, dismissed: false, rehearsing: true })
  }
  if (state.active) return resolveCeremony({ ...base, dismissed: true, rehearsing: false })
  if (!state.opened) return resolveCeremony({ ...base, dismissed: false, rehearsing: true })
  return resolveCeremony({ ...base, dismissed: false })
}

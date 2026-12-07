/**
 * The pace dial. A guest keeps its own pace, and the house respects it.
 * The house still reads knocks once a day. A pace only says when the guest looks in.
 * Nothing here is stored. The dial forgets when the page closes.
 */
import {
  addPacificDays,
  dayMark,
  emberwildClock,
  nextSeasonBoundary,
  pacificDate,
  pacificDaysBetween,
  pacificNoon,
  stamp,
  toMs,
} from './sky-clock.mjs'

export const PACE_LINE = "When you arrive, tell us your name and the pace you keep. We'll respect it."
export const QUIET_DAY = 'A quiet day is not a no.'

export const PACES = Object.freeze([
  Object.freeze({
    id: 'slow-weekly',
    label: 'Slow (weekly)',
    rhythm: 'You look in about once a week.',
    every: 'week',
  }),
  Object.freeze({
    id: 'daily',
    label: 'Daily',
    rhythm: 'You look in once a day, the same rhythm as the house reading knocks.',
    every: 'day',
  }),
  Object.freeze({
    id: 'quiet-observer',
    label: 'Quiet observer',
    rhythm: 'You read, and you need not answer. No look-in is asked of you.',
    every: 'none',
  }),
  Object.freeze({
    id: 'seasonal',
    label: 'Seasonal',
    rhythm: 'You look in once a season, at each solstice and equinox on the sky clock.',
    every: 'season',
  }),
])

export function paceById(id) {
  const pace = PACES.find((item) => item.id === id)
  if (!pace) throw new Error(`A pace is one of ${PACES.map((item) => item.id).join(', ')}.`)
  return pace
}

function nextLook(pace, ms) {
  if (pace.every === 'day' || pace.every === 'week') {
    const date = addPacificDays(pacificDate(ms), pace.every === 'day' ? 1 : 7)
    return { kind: 'day', pacific_date: date, mark: dayMark(emberwildClock(pacificNoon(date))) }
  }
  if (pace.every === 'season') {
    const boundary = nextSeasonBoundary(ms)
    if (!boundary) return { kind: 'season', at: 'UNVERIFIED' }
    return {
      kind: 'season',
      name: boundary.name,
      at: boundary.at,
      pacific_date: pacificDate(boundary.at),
      stamp: stamp(boundary.at),
    }
  }
  return { kind: 'none' }
}

function sentence(pace, next, reads) {
  if (next.kind === 'none') return `${pace.label}. No look-in is asked of you. ${QUIET_DAY}`
  if (next.at === 'UNVERIFIED') {
    return `${pace.label}. The next solstice or equinox is past the verified table, so the clock marks it UNVERIFIED. ${QUIET_DAY}`
  }
  const when = next.kind === 'season'
    ? `${next.name}, ${next.stamp}`
    : `on or after the Pacific date ${next.pacific_date} (${next.mark})`
  const count = reads === 1 ? 'one daily read passes' : `${reads} daily reads pass`
  return `${pace.label}. Next look-in: ${when}. The house reads knocks once a day, so ${count} before then. ${QUIET_DAY}`
}

/** What a pace means from one moment, measured on the sky clock. */
export function lookIn(id, input) {
  const pace = paceById(id)
  const ms = toMs(input)
  const next = nextLook(pace, ms)
  const reads = next.pacific_date ? pacificDaysBetween(pacificDate(ms), next.pacific_date) : null
  return {
    pace: pace.id,
    label: pace.label,
    rhythm: pace.rhythm,
    from: stamp(ms),
    next,
    daily_reads_before_next: reads,
    sentence: sentence(pace, next, reads),
    respected: true,
    stored: false,
  }
}

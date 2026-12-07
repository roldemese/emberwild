/**
 * 🍂🔥 time for the chronicle atlas.
 *
 * Pure arithmetic. This module reads no zone database and no host clock, so the
 * same instant gives the same stamp on any machine. EWT (Emberwild Time) is
 * Pacific time for now: 8 hours behind Universal Time in standard time, and
 * 7 hours behind from the second Sunday of March to the first Sunday of
 * November. The rule and the season table come from gatekeeper/CLOCK.md, by
 * way of the bundle. A test holds this module to gatekeeper/clock.mjs.
 */

export const MINUTE_MS = 60000
export const HOUR_MS = 3600000
export const DAY_MS = 86400000

const MINUS = '\u2212'
const DOT = '\u00B7'
const STANDARD_OFFSET_MIN = -480
const DAYLIGHT_OFFSET_MIN = -420
const SEASON_NUMBER = Object.freeze({ winter: 1, spring: 2, summer: 3, autumn: 4 })
const MONTHS = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
const WEEKDAYS = Object.freeze(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])

function toMs(input) {
  const ms = typeof input === 'number' ? input : Date.parse(input)
  if (!Number.isFinite(ms)) throw new Error('A clock needs a timestamp.')
  return ms
}

/** Universal-time midnight of the nth Sunday of a month. */
function nthSunday(year, monthIndex, n) {
  const first = Date.UTC(year, monthIndex, 1)
  const toSunday = (7 - new Date(first).getUTCDay()) % 7
  return first + (toSunday + 7 * (n - 1)) * DAY_MS
}

/** Minutes to add to Universal Time to read EWT. */
export function ewtOffsetMinutes(input) {
  const ms = toMs(input)
  const year = new Date(ms + STANDARD_OFFSET_MIN * MINUTE_MS).getUTCFullYear()
  const daylightStarts = nthSunday(year, 2, 2) + 10 * HOUR_MS
  const daylightEnds = nthSunday(year, 10, 1) + 9 * HOUR_MS
  return ms >= daylightStarts && ms < daylightEnds ? DAYLIGHT_OFFSET_MIN : STANDARD_OFFSET_MIN
}

/** The EWT calendar reading of an instant. */
export function ewtParts(input) {
  const ms = toMs(input)
  const offset = ewtOffsetMinutes(ms)
  const shifted = new Date(ms + offset * MINUTE_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
    offsetMinutes: offset,
  }
}

/** The instant of an EWT calendar reading. A reading that is not on the clock throws. */
export function fromEwt(year, month, day, hour = 0, minute = 0) {
  const y = Number(year)
  const m = Number(month)
  const d = Number(day)
  const h = Number(hour)
  const min = Number(minute)
  const wall = Date.UTC(y, m - 1, d, h, min)
  const candidates = [
    wall - STANDARD_OFFSET_MIN * MINUTE_MS,
    wall - DAYLIGHT_OFFSET_MIN * MINUTE_MS,
  ]
  for (const ms of candidates) {
    const parts = ewtParts(ms)
    if (parts.year === y && parts.month === m && parts.day === d && parts.hour === h && parts.minute === min) return ms
  }
  throw new Error('That wall clock does not exist in Emberwild Time.')
}

function pad(n) {
  return String(n).padStart(2, '0')
}

/** "2026-11-23", the EWT calendar date. */
export function ewtDateKey(input) {
  const p = ewtParts(input)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

/** "2026-11-23T19:03", the EWT wall reading used by a date-and-time field. */
export function ewtFieldValue(input) {
  const p = ewtParts(input)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`
}

/** The instant of a "2026-11-23T19:03" EWT wall reading, or null. */
export function parseEwtField(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(value || ''))
  if (!match) return null
  const [year, month, day, hour, minute] = match.slice(1).map(Number)
  try {
    return fromEwt(year, month, day, hour, minute)
  } catch {
    return null
  }
}

/** "2026-11-23T19:03:00-08:00", an instant written with its EWT offset. */
export function ewtIso(input) {
  const p = ewtParts(input)
  const sign = p.offsetMinutes < 0 ? '-' : '+'
  const abs = Math.abs(p.offsetMinutes)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

/** "7:03 PM" */
export function ewtTimeLabel(input) {
  const p = ewtParts(input)
  return `${p.hour % 12 || 12}:${pad(p.minute)} ${p.hour < 12 ? 'AM' : 'PM'}`
}

/** "Mon Nov 23, 2026" */
export function ewtDateLabel(input) {
  const p = ewtParts(input)
  return `${WEEKDAYS[p.weekday]} ${MONTHS[p.month - 1]} ${p.day}, ${p.year}`
}

/** "Nov 23" */
export function ewtShortDate(input) {
  const p = ewtParts(input)
  return `${MONTHS[p.month - 1]} ${p.day}`
}

function dayIndex(ms) {
  const p = ewtParts(ms)
  return Math.round(Date.UTC(p.year, p.month - 1, p.day) / DAY_MS)
}

/**
 * A clock over one opening instant and one season table.
 * `opening` is the Year 1 instant. `seasons` is [{ at, season }], Universal Time.
 */
export function createClock({ opening, seasons }) {
  const openingMs = toMs(opening)
  const table = seasons
    .map((row) => ({ ms: toMs(row.at), at: row.at, season: row.season, number: SEASON_NUMBER[row.season] }))
    .sort((a, b) => a.ms - b.ms)
  const openingDay = dayIndex(openingMs)

  /** Negative EWT dates until the opening. The opening date before the instant is −1. Never 0. */
  function countdownDay(ms) {
    const span = openingDay - dayIndex(ms)
    return span <= 0 ? -1 : -span
  }

  function clockAt(input) {
    const ms = toMs(input)
    if (ms < openingMs) {
      return { era: 'countdown', year: null, season: null, seasonName: null, day: countdownDay(ms), nextBoundary: opening }
    }
    const open = table.filter((row) => row.ms <= ms && row.ms >= openingMs)
    if (!open.length) {
      return { era: 'beyond-table', year: null, season: null, seasonName: null, day: null, nextBoundary: 'UNVERIFIED' }
    }
    const current = open[open.length - 1]
    const following = table.find((row) => row.ms > ms)
    return {
      era: 'year',
      year: open.filter((row) => row.season === 'winter').length,
      season: current.number,
      seasonName: current.season,
      day: 1 + dayIndex(ms) - dayIndex(current.ms),
      nextBoundary: following ? following.at : 'UNVERIFIED',
    }
  }

  /** "D−28" before Year 1, and "Y1 S1 D1" after. */
  function dayMark(input) {
    const clock = clockAt(input)
    if (clock.era === 'countdown') return `D${MINUS}${Math.abs(clock.day)}`
    if (clock.era === 'year') return `Y${clock.year} S${clock.season} D${clock.day}`
    throw new Error('This clock has no stamp past the verified table.')
  }

  /** "D−28 · 7:03 PM EWT" before Year 1, and "Y1 S1 D1 · 12:50 PM EWT" after. */
  function stamp(input) {
    return `${dayMark(input)} ${DOT} ${ewtTimeLabel(input)} EWT`
  }

  /** Whole days, hours, minutes, and seconds until the opening. All zero once it has opened. */
  function countdown(input) {
    const ms = toMs(input)
    const left = Math.max(0, openingMs - ms)
    return {
      opened: ms >= openingMs,
      totalMs: left,
      days: Math.floor(left / DAY_MS),
      hours: Math.floor((left % DAY_MS) / HOUR_MS),
      minutes: Math.floor((left % HOUR_MS) / MINUTE_MS),
      seconds: Math.floor((left % MINUTE_MS) / 1000),
    }
  }

  return { openingMs, opening, clockAt, dayMark, stamp, countdown, countdownDay }
}

/**
 * The guest room's sky clock. EWT (Emberwild Time) is Pacific time for now.
 * Year 1 opens at the northern winter solstice, 21 December 2026, 20:50 UTC.
 *
 * It answers the same as gatekeeper/clock.mjs, and test.mjs holds it to that.
 * It needs no time-zone database, so the room still runs when this folder is
 * served on its own. Pacific time here is the US rule in force since 2007:
 * daylight time runs from 2:00 AM on the second Sunday in March to 2:00 AM on
 * the first Sunday in November.
 *
 * Season instants are the USNO published minutes, Universal Time.
 * The table and its sources are in gatekeeper/CLOCK.md.
 */

export const YEAR_ONE_START = '2026-12-21T20:50:00.000Z'
export const CLOCK_ORIGIN = 'Bill 1 §6, omnibus draft'
export const CLOCK_STATUS = 'D-4, Founding Structure Decree §6, sealed 2026-11-23, 5:51 PM EWT'

const MINUS = '\u2212'
const DOT = '\u00B7'
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const RULE_SINCE = 2007
const SOLSTICE_PACIFIC_DATE = '2026-12-21'
const SEASON_NUMBER = Object.freeze({ winter: 1, spring: 2, summer: 3, autumn: 4 })
const BOUNDARY_NAME = Object.freeze({
  winter: 'the winter solstice',
  spring: 'the spring equinox',
  summer: 'the summer solstice',
  autumn: 'the autumn equinox',
})

function row(at, season) {
  return Object.freeze({ at, season, seasonNumber: SEASON_NUMBER[season] })
}

/** Northern-hemisphere season starts, USNO Universal Time, minute precision. */
export const SEASON_TABLE = Object.freeze([
  row('2026-03-20T14:46:00.000Z', 'spring'),
  row('2026-06-21T08:24:00.000Z', 'summer'),
  row('2026-09-23T00:05:00.000Z', 'autumn'),
  row('2026-12-21T20:50:00.000Z', 'winter'),
  row('2027-03-20T20:25:00.000Z', 'spring'),
  row('2027-06-21T14:11:00.000Z', 'summer'),
  row('2027-09-23T06:02:00.000Z', 'autumn'),
  row('2027-12-22T02:42:00.000Z', 'winter'),
  row('2028-03-20T02:17:00.000Z', 'spring'),
  row('2028-06-20T20:02:00.000Z', 'summer'),
  row('2028-09-22T11:45:00.000Z', 'autumn'),
  row('2028-12-21T08:19:00.000Z', 'winter'),
])

export function toMs(input) {
  const ms = input instanceof Date ? input.getTime() : typeof input === 'number' ? input : Date.parse(input)
  if (!Number.isFinite(ms)) throw new Error('A clock needs a timestamp.')
  return ms
}

function sundayOfMonth(year, month, nth) {
  const weekday = new Date(Date.UTC(year, month, 1)).getUTCDay()
  return 1 + ((7 - weekday) % 7) + 7 * (nth - 1)
}

/** -7 in Pacific daylight time, -8 in Pacific standard time. */
export function pacificOffsetHours(input) {
  const ms = toMs(input)
  const year = new Date(ms).getUTCFullYear()
  if (year < RULE_SINCE) throw new Error('The room clock reads instants from 2007 on.')
  const start = Date.UTC(year, 2, sundayOfMonth(year, 2, 2), 10)
  const end = Date.UTC(year, 10, sundayOfMonth(year, 10, 1), 9)
  return ms >= start && ms < end ? -7 : -8
}

function wall(ms) {
  const offset = pacificOffsetHours(ms)
  const local = new Date(ms + offset * HOUR_MS)
  return {
    offset,
    date: local.toISOString().slice(0, 10),
    hour: local.getUTCHours(),
    minute: local.getUTCMinutes(),
    second: local.getUTCSeconds(),
  }
}

function pad(n) {
  return String(n).padStart(2, '0')
}

/** The Pacific calendar date, YYYY-MM-DD. */
export function pacificDate(input) {
  return wall(toMs(input)).date
}

/** An ISO time with the Pacific offset for that date, the form the guest register uses. */
export function pacificIso(input) {
  const at = wall(toMs(input))
  const offset = at.offset === -7 ? '-07:00' : '-08:00'
  return `${at.date}T${pad(at.hour)}:${pad(at.minute)}:${pad(at.second)}${offset}`
}

function dayIndex(date) {
  return Math.round(Date.parse(`${date}T00:00:00.000Z`) / DAY_MS)
}

export function addPacificDays(date, days) {
  return new Date((dayIndex(date) + days) * DAY_MS).toISOString().slice(0, 10)
}

export function pacificDaysBetween(fromDate, toDate) {
  return dayIndex(toDate) - dayIndex(fromDate)
}

/** Noon Pacific on a Pacific date. Noon is clear of the 2:00 AM change. */
export function pacificNoon(date) {
  const standard = Date.parse(`${date}T20:00:00.000Z`)
  return pacificOffsetHours(standard) === -7 ? standard - HOUR_MS : standard
}

function countdownDay(ms) {
  const span = dayIndex(SOLSTICE_PACIFIC_DATE) - dayIndex(pacificDate(ms))
  return span <= 0 ? -1 : -span
}

export function emberwildClock(input) {
  const ms = toMs(input)
  const yearOne = Date.parse(YEAR_ONE_START)
  if (ms < yearOne) {
    return {
      era: 'countdown',
      year: null,
      season: null,
      seasonName: null,
      day: countdownDay(ms),
      nextBoundary: YEAR_ONE_START,
    }
  }
  const open = SEASON_TABLE.filter((item) => Date.parse(item.at) <= ms && Date.parse(item.at) >= yearOne)
  const current = open[open.length - 1]
  const winters = open.filter((item) => item.season === 'winter').length
  const following = SEASON_TABLE.find((item) => Date.parse(item.at) > ms)
  return {
    era: 'year',
    year: winters,
    season: current.seasonNumber,
    seasonName: current.season,
    day: 1 + dayIndex(pacificDate(ms)) - dayIndex(pacificDate(current.at)),
    nextBoundary: following ? following.at : 'UNVERIFIED',
  }
}

/** h:mm AM or PM, Pacific. */
export function clockTime(input) {
  const at = wall(toMs(input))
  return `${at.hour % 12 || 12}:${pad(at.minute)} ${at.hour < 12 ? 'AM' : 'PM'}`
}

/** D−n before Year 1, and Yy Ss Dd after. */
export function dayMark(clock) {
  if (clock.era === 'countdown') return `D${MINUS}${Math.abs(clock.day)}`
  return `Y${clock.year} S${clock.season} D${clock.day}`
}

/** "D−27 · 8:43 PM EWT" before Year 1, and "Y1 S1 D1 · 12:50 PM EWT" after. */
export function stamp(input) {
  const ms = toMs(input)
  return `${dayMark(emberwildClock(ms))} ${DOT} ${clockTime(ms)} EWT`
}

/** The next solstice or equinox the 🍂🔥 year counts, or null past the verified table. */
export function nextSeasonBoundary(input) {
  const ms = toMs(input)
  const yearOne = Date.parse(YEAR_ONE_START)
  const next = SEASON_TABLE.find((item) => Date.parse(item.at) > ms && Date.parse(item.at) >= yearOne)
  return next ? { ...next, name: BOUNDARY_NAME[next.season] } : null
}

export function boundaryName(season) {
  return BOUNDARY_NAME[season] || null
}

/** Night, dawn, day, or dusk, by the Pacific hour. It only colors the sky. */
export function skyPhase(input) {
  const { hour } = wall(toMs(input))
  if (hour < 5 || hour >= 20) return 'night'
  if (hour < 8) return 'dawn'
  if (hour < 17) return 'day'
  return 'dusk'
}

/** Where the sun or the moon sits on the arc, from 0 in the east to 1 in the west. */
export function skyArc(input) {
  const at = wall(toMs(input))
  const minutes = at.hour * 60 + at.minute
  const sun = minutes >= 360 && minutes < 1080
  const from = sun ? 360 : 1080
  const fraction = ((((minutes - from) % 1440) + 1440) % 1440) / 720
  return { body: sun ? 'sun' : 'moon', fraction: Math.round(fraction * 1000) / 1000 }
}

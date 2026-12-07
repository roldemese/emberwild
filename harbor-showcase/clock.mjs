/**
 * Emberwild Time (EWT) follows Pacific civil time.
 * Bill 1 §6 opens Year 1 at the December 2026 solstice instant.
 */

export const YEAR_ONE_START = '2026-12-21T20:50:00.000Z'
export const EWT_TIME_ZONE = 'America/Los_Angeles'
export const MINUS = '\u2212'

const SOLSTICE_DATE = Object.freeze({ year: 2026, month: 12, day: 21 })
const SEASONS = Object.freeze([
  { at: YEAR_ONE_START, year: 1, season: 1, name: 'winter' },
  { at: '2027-03-20T20:25:00.000Z', year: 1, season: 2, name: 'spring' },
  { at: '2027-06-21T14:11:00.000Z', year: 1, season: 3, name: 'summer' },
  { at: '2027-09-23T06:02:00.000Z', year: 1, season: 4, name: 'autumn' },
  { at: '2027-12-22T02:42:00.000Z', year: 2, season: 1, name: 'winter' },
  { at: '2028-03-20T02:17:00.000Z', year: 2, season: 2, name: 'spring' },
  { at: '2028-06-20T20:02:00.000Z', year: 2, season: 3, name: 'summer' },
  { at: '2028-09-22T11:45:00.000Z', year: 2, season: 4, name: 'autumn' },
  { at: '2028-12-21T08:19:00.000Z', year: 3, season: 1, name: 'winter' },
])

function toMilliseconds(input) {
  const milliseconds = typeof input === 'number' ? input : Date.parse(input)
  if (!Number.isFinite(milliseconds)) throw new TypeError('EWT requires a valid timestamp.')
  return milliseconds
}

function ewtParts(milliseconds) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: EWT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date(milliseconds))

  const values = Object.fromEntries(
    parts
      .filter(({ type }) => type !== 'literal')
      .map(({ type, value }) => [type, Number(value)]),
  )

  // Some Intl implementations represent midnight as 24:00.
  if (values.hour === 24) values.hour = 0
  return values
}

function calendarSerial({ year, month, day }) {
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000)
}

function dayWithinSeason(startMilliseconds, atMilliseconds) {
  return calendarSerial(ewtParts(atMilliseconds)) - calendarSerial(ewtParts(startMilliseconds)) + 1
}

/** Before Year 1, each Pacific date is negative and Dec 20 through the instant is D−1. */
function countdownDay(milliseconds) {
  const span = calendarSerial(SOLSTICE_DATE) - calendarSerial(ewtParts(milliseconds))
  return span <= 0 ? -1 : -span
}

export function emberwildClock(input = Date.now()) {
  const milliseconds = toMilliseconds(input)
  const yearOneMilliseconds = Date.parse(YEAR_ONE_START)

  if (milliseconds < yearOneMilliseconds) {
    return Object.freeze({
      era: 'countdown',
      year: null,
      season: null,
      seasonName: null,
      day: countdownDay(milliseconds),
      nextBoundary: YEAR_ONE_START,
    })
  }

  let current = SEASONS[0]
  for (const season of SEASONS) {
    if (Date.parse(season.at) > milliseconds) break
    current = season
  }

  const next = SEASONS.find(({ at }) => Date.parse(at) > milliseconds)
  return Object.freeze({
    era: 'year',
    year: current.year,
    season: current.season,
    seasonName: current.name,
    day: dayWithinSeason(Date.parse(current.at), milliseconds),
    nextBoundary: next?.at ?? 'UNVERIFIED',
  })
}

function ewtClockLabel(milliseconds) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: EWT_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(new Date(milliseconds))
  const values = Object.fromEntries(
    parts
      .filter(({ type }) => type !== 'literal')
      .map(({ type, value }) => [type, value]),
  )
  return `${values.hour}:${values.minute} ${values.dayPeriod}`
}

export function ewtStamp(input = Date.now()) {
  const milliseconds = toMilliseconds(input)
  const clock = emberwildClock(milliseconds)
  const time = ewtClockLabel(milliseconds)

  if (clock.era === 'countdown') {
    return `D${MINUS}${Math.abs(clock.day)} · ${time} EWT`
  }
  return `Y${clock.year} S${clock.season} D${clock.day} · ${time} EWT`
}

export function ewtMinuteOfDay(input = Date.now()) {
  const { hour, minute } = ewtParts(toMilliseconds(input))
  return hour * 60 + minute
}

export function formatVisualTime(totalMinutes) {
  const minutes = Math.max(0, Math.min(1_439, Math.round(Number(totalMinutes))))
  const hour24 = Math.floor(minutes / 60)
  const minute = minutes % 60
  const hour12 = hour24 % 12 || 12
  return `${hour12}:${String(minute).padStart(2, '0')} ${hour24 < 12 ? 'AM' : 'PM'}`
}

export function lightPhase(totalMinutes) {
  const minutes = Number(totalMinutes)
  if (minutes < 330 || minutes >= 1_260) return 'starlight'
  if (minutes < 465) return 'dawn'
  if (minutes < 975) return 'daylight'
  if (minutes < 1_095) return 'golden hour'
  return 'dusk'
}

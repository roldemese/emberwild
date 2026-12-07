/**
 * Bill 1 §6 / D-4 real seasonal calendar across 20 full solstice years.
 *
 * Year 1 Season 1 Day 1 opens at the northern winter solstice on
 * Dec 21, 2026 12:50 PM PT / 20:50 UTC (USNO verified minute).
 *
 * Instants for 2026-2028 are pinned to the USNO published minutes in
 * gatekeeper/clock.mjs. Instants for 2029-2046 are computed via Jean Meeus,
 * Astronomical Algorithms (2nd ed., Ch. 27) with Espenak & Meeus Delta-T.
 * Pure standard ESM (runs identically in Node and modern browsers).
 */

export const YEAR_ONE_START = '2026-12-21T20:50:00.000Z'
export const YEAR_ONE_START_MS = Date.parse(YEAR_ONE_START)
export const DAY_MS = 86_400_000
export const SIM_YEARS = 20

const DOT = '\u00B7'
const MINUS = '\u2212'

export const SEASON_NAMES = Object.freeze({
  1: 'winter',
  2: 'spring',
  3: 'summer',
  4: 'autumn',
})

const SEASON_NUMBERS = Object.freeze({
  winter: 1,
  spring: 2,
  summer: 3,
  autumn: 4,
})

/**
 * USNO published minute instants (UTC) matching gatekeeper/clock.mjs.
 */
export const USNO_VERIFIED = Object.freeze({
  '2026-winter': '2026-12-21T20:50:00.000Z',
  '2027-spring': '2027-03-20T20:25:00.000Z',
  '2027-summer': '2027-06-21T14:11:00.000Z',
  '2027-autumn': '2027-09-23T06:02:00.000Z',
  '2027-winter': '2027-12-22T02:42:00.000Z',
  '2028-spring': '2028-03-20T02:17:00.000Z',
  '2028-summer': '2028-06-20T20:02:00.000Z',
  '2028-autumn': '2028-09-22T11:45:00.000Z',
  '2028-winter': '2028-12-21T08:19:00.000Z',
})

/** Meeus Astronomical Algorithms (2nd ed.) Table 27.B coefficients for years 2000-3000. */
const JDE0_COEFFS = Object.freeze({
  spring: Object.freeze([2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057]),
  summer: Object.freeze([2451716.56767, 365241.62603, 0.00325, 0.00888, -0.00030]),
  autumn: Object.freeze([2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078]),
  winter: Object.freeze([2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032]),
})

/** Meeus Table 27.C periodic terms: [A, B_deg, C_deg]. */
const PERIODIC_TERMS = Object.freeze([
  [485, 324.96, 1934.136],
  [203, 337.23, 32964.467],
  [199, 342.08, 20.186],
  [182, 27.85, 445267.112],
  [156, 73.14, 45036.886],
  [136, 171.52, 22518.443],
  [77, 222.54, 65928.934],
  [74, 296.72, 3034.906],
  [70, 243.58, 9037.513],
  [58, 119.81, 33718.147],
  [52, 297.17, 150.678],
  [50, 21.02, 2281.226],
  [45, 247.54, 29929.562],
  [44, 325.15, 31555.956],
  [29, 60.93, 4443.417],
  [18, 155.12, 67555.328],
  [17, 288.79, 4562.452],
  [16, 198.04, 62894.029],
  [14, 199.76, 31436.921],
  [12, 95.39, 14577.848],
  [12, 287.11, 31931.756],
  [12, 320.81, 34777.259],
  [9, 227.73, 1222.114],
  [8, 15.45, 16859.074],
])

const DEG_TO_RAD = Math.PI / 180

/**
 * Compute solstice/equinox instant (UTC ms, rounded to nearest minute) via Meeus Ch. 27.
 */
export function computeAstronomicalSeasonMs(gregorianYear, season) {
  const c = JDE0_COEFFS[season]
  if (!c) throw new Error(`Unknown season: ${season}`)
  const y = (gregorianYear - 2000) / 1000
  const y2 = y * y
  const y3 = y2 * y
  const y4 = y2 * y2
  const jde0 = c[0] + c[1] * y + c[2] * y2 + c[3] * y3 + c[4] * y4
  const t = (jde0 - 2451545.0) / 36525.0
  const wRad = (35999.373 * t - 2.47) * DEG_TO_RAD
  const deltaLambda = 1 + 0.0334 * Math.cos(wRad) + 0.0007 * Math.cos(2 * wRad)
  let sum = 0
  for (let i = 0; i < PERIODIC_TERMS.length; i += 1) {
    const [a, b, k] = PERIODIC_TERMS[i]
    sum += a * Math.cos((b + k * t) * DEG_TO_RAD)
  }
  const jde = jde0 + (0.00001 * sum) / deltaLambda
  // Espenak & Meeus Delta-T polynomial (seconds) for 2005-2050
  const dtYears = gregorianYear + ({ spring: 0.22, summer: 0.47, autumn: 0.73, winter: 0.97 }[season]) - 2000
  const deltaTSeconds = 62.92 + 0.32217 * dtYears + 0.005589 * dtYears * dtYears
  const jdUt = jde - deltaTSeconds / 86400.0
  const utcMs = (jdUt - 2440587.5) * DAY_MS
  return Math.round(utcMs / 60_000) * 60_000
}

/**
 * Fast, exact US Pacific Time (America/Los_Angeles) UTC offset in minutes (-480 PST, -420 PDT)
 * for post-2007 US DST rules (2nd Sunday of March 02:00 PST -> 1st Sunday of November 02:00 PDT).
 */
function nthSundayUtcDate(year, monthIndex, nth) {
  const firstDow = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay()
  const firstSunday = firstDow === 0 ? 1 : 8 - firstDow
  return firstSunday + (nth - 1) * 7
}

export function pacificOffsetMinutes(utcMs) {
  const year = new Date(utcMs).getUTCFullYear()
  const dstStartUtc = Date.UTC(year, 2, nthSundayUtcDate(year, 2, 2), 10, 0, 0) // 02:00 PST = 10:00 UTC
  const dstEndUtc = Date.UTC(year, 10, nthSundayUtcDate(year, 10, 1), 9, 0, 0) // 02:00 PDT = 09:00 UTC
  return utcMs >= dstStartUtc && utcMs < dstEndUtc ? -420 : -480
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

export function pacificDateString(utcMs) {
  const offsetMin = pacificOffsetMinutes(utcMs)
  const local = new Date(utcMs + offsetMin * 60_000)
  return `${local.getUTCFullYear()}-${pad2(local.getUTCMonth() + 1)}-${pad2(local.getUTCDate())}`
}

export function pacificTimeLabel(utcMs) {
  const offsetMin = pacificOffsetMinutes(utcMs)
  const local = new Date(utcMs + offsetMin * 60_000)
  const h24 = local.getUTCHours()
  const min = pad2(local.getUTCMinutes())
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${min} ${period}`
}

export function pacificIsoTimestamp(utcMs) {
  const offsetMin = pacificOffsetMinutes(utcMs)
  const local = new Date(utcMs + offsetMin * 60_000)
  const sign = offsetMin < 0 ? '-' : '+'
  const absMin = Math.abs(offsetMin)
  const oh = pad2(Math.floor(absMin / 60))
  const om = pad2(absMin % 60)
  return (
    `${local.getUTCFullYear()}-${pad2(local.getUTCMonth() + 1)}-${pad2(local.getUTCDate())}` +
    `T${pad2(local.getUTCHours())}:${pad2(local.getUTCMinutes())}:${pad2(local.getUTCSeconds())}` +
    `${sign}${oh}:${om}`
  )
}

function pacificWallTimeToUtcMs(pacificDate, hour, minute) {
  const [y, m, d] = pacificDate.split('-').map(Number)
  // Try PST (-8h) first; verify offset at resulting UTC instant.
  const guessPst = Date.UTC(y, m - 1, d, hour + 8, minute, 0)
  if (pacificOffsetMinutes(guessPst) === -480) return guessPst
  return Date.UTC(y, m - 1, d, hour + 7, minute, 0)
}

function addCalendarDaysToDateString(dateStr, days) {
  const base = Date.parse(`${dateStr}T00:00:00.000Z`)
  const next = new Date(base + days * DAY_MS)
  return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())}`
}

export function calendarDaysBetweenDates(startDateStr, endDateStr) {
  return Math.round((Date.parse(`${endDateStr}T00:00:00.000Z`) - Date.parse(`${startDateStr}T00:00:00.000Z`)) / DAY_MS)
}

/**
 * Add whole calendar years in UTC (matching rules/checks.mjs plusYears).
 */
export function plusYearsMs(utcMs, years) {
  const d = new Date(utcMs)
  d.setUTCFullYear(d.getUTCFullYear() + years)
  return d.getTime()
}

/**
 * Build the 20-year (plus Year 21 winter closing boundary) season table.
 * Contains 81 boundaries: Y1 S1 (Dec 21, 2026) through Y21 S1 (Dec 2046).
 */
export function buildSeasonTable(years = SIM_YEARS) {
  const rows = []
  const startGregorian = 2026
  const endGregorian = startGregorian + years
  for (let gYear = startGregorian; gYear <= endGregorian; gYear += 1) {
    const seasons = gYear === startGregorian
      ? ['winter']
      : gYear === endGregorian
        ? ['spring', 'summer', 'autumn', 'winter']
        : ['spring', 'summer', 'autumn', 'winter']
    for (const season of seasons) {
      const key = `${gYear}-${season}`
      const verifiedIso = USNO_VERIFIED[key]
      const ms = verifiedIso ? Date.parse(verifiedIso) : computeAstronomicalSeasonMs(gYear, season)
      const at = verifiedIso || new Date(ms).toISOString()
      const ptDate = pacificDateString(ms)
      rows.push(Object.freeze({
        at,
        ms,
        ptDate,
        gregorianYear: gYear,
        season,
        seasonNumber: SEASON_NUMBERS[season],
        verified: Boolean(verifiedIso),
        source: verifiedIso ? 'USNO' : 'Meeus-Ch27',
      }))
    }
  }
  return Object.freeze(rows)
}

export const SEASON_TABLE_20Y = buildSeasonTable(SIM_YEARS)

/**
 * Resolve any UTC timestamp (ms or ISO string) to its Bill 1 §6 Emberwild clock reading.
 */
export function emberwildClock20Y(input, table = SEASON_TABLE_20Y) {
  const ms = typeof input === 'number' ? input : Date.parse(input)
  if (!Number.isFinite(ms)) throw new Error('A clock needs a valid timestamp.')
  if (ms < YEAR_ONE_START_MS) {
    const span = calendarDaysBetweenDates(pacificDateString(ms), '2026-12-21')
    return {
      era: 'countdown',
      year: null,
      season: null,
      seasonName: null,
      day: span <= 0 ? -1 : -span,
      ptDate: pacificDateString(ms),
      stamp: `D${MINUS}${Math.abs(span <= 0 ? -1 : -span)} ${DOT} ${pacificTimeLabel(ms)} EWT`,
      nextBoundary: YEAR_ONE_START,
    }
  }
  let idx = 0
  for (let i = 0; i < table.length; i += 1) {
    if (table[i].ms <= ms) idx = i
    else break
  }
  const current = table[idx]
  const following = table[idx + 1] || null
  let year = 0
  for (let i = 0; i <= idx; i += 1) {
    if (table[i].season === 'winter') year += 1
  }
  const ptDate = pacificDateString(ms)
  const day = 1 + calendarDaysBetweenDates(current.ptDate, ptDate)
  return {
    era: 'year',
    year,
    season: current.seasonNumber,
    seasonName: current.season,
    day,
    ptDate,
    verified: current.verified,
    source: current.source,
    stamp: `Y${year} S${current.seasonNumber} D${day} ${DOT} ${pacificTimeLabel(ms)} EWT`,
    nextBoundary: following ? following.at : null,
  }
}

/**
 * Generate the exact day-by-day schedule for `years` full solstice years
 * starting from Year 1 Season 1 Day 1 (Dec 21, 2026 12:50 PM PT / 20:50 UTC)
 * up to the Pacific date preceding Year (years + 1) Season 1 Day 1.
 *
 * For 20 full solstice years (Y1 S1 D1 .. Y20 S4 end): 7,305 day ticks.
 */
export function buildDaySchedule(years = SIM_YEARS) {
  const table = years === SIM_YEARS ? SEASON_TABLE_20Y : buildSeasonTable(years)
  const startBoundary = table[0]
  const closingBoundary = table[table.length - 1]
  const totalDays = calendarDaysBetweenDates(startBoundary.ptDate, closingBoundary.ptDate)

  const boundaryByDate = new Map()
  for (let i = 0; i < table.length - 1; i += 1) {
    boundaryByDate.set(table[i].ptDate, table[i])
  }

  const days = new Array(totalDays)
  let currentYear = 0
  let currentSeason = 1
  let currentSeasonName = 'winter'
  let seasonStartDate = startBoundary.ptDate
  let verified = startBoundary.verified

  for (let tick = 0; tick < totalDays; tick += 1) {
    const ptDate = addCalendarDaysToDateString(startBoundary.ptDate, tick)
    const boundary = boundaryByDate.get(ptDate) || null
    const defaultMs = pacificWallTimeToUtcMs(ptDate, 12, 50)
    const utcMs = boundary ? Math.max(defaultMs, boundary.ms) : defaultMs

    let isSeasonStart = false
    let isSolstice = false
    let isEquinox = false
    let isYearStart = false

    if (boundary) {
      isSeasonStart = true
      currentSeason = boundary.seasonNumber
      currentSeasonName = boundary.season
      seasonStartDate = boundary.ptDate
      verified = boundary.verified
      if (boundary.season === 'winter') {
        currentYear += 1
        isYearStart = true
        isSolstice = true
      } else if (boundary.season === 'summer') {
        isSolstice = true
      } else {
        isEquinox = true
      }
    }

    const dayInSeason = 1 + calendarDaysBetweenDates(seasonStartDate, ptDate)

    days[tick] = {
      tick,
      utcMs,
      utcIso: new Date(utcMs).toISOString(),
      ptDate,
      ptIso: pacificIsoTimestamp(utcMs),
      year: currentYear,
      season: currentSeason,
      seasonName: currentSeasonName,
      dayInSeason,
      isSeasonStart,
      isYearStart,
      isSolstice,
      isEquinox,
      verified,
      stamp: `Y${currentYear} S${currentSeason} D${dayInSeason} ${DOT} ${pacificTimeLabel(utcMs)} EWT`,
      shortStamp: `Y${currentYear} S${currentSeason} D${dayInSeason}`,
    }
  }

  return {
    years,
    totalDays,
    startIso: days[0].utcIso,
    endIso: days[totalDays - 1].utcIso,
    closingSolsticeIso: closingBoundary.at,
    seasonTable: table,
    days,
  }
}

export const SCHEDULE_20Y = buildDaySchedule(SIM_YEARS)

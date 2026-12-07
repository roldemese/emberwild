/**
 * Art. 22.4 hearing and R7 clock workbench.
 * A deterministic reading of the public rules. It does not mint, send a notice,
 * or write a sealed shelf. Leaf stays at 0.
 *
 * Sources named below are the public rules list and Charter v9 Motion 5.
 * Where the Keeper has not ruled, the result is an open question and no date is invented.
 */

const ESCAPES = Object.freeze({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })

/** Text that will be placed in a page. Markup in a guest answer stays text. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch])
}

export const LEAF = 0
export const DAY_MS = 86400000
export const MINUS = '\u2212'
export const DOT = '\u00B7'

export const SOURCES = Object.freeze({
  d3: 'D-3 rev. 2026-11-18',
  d4: 'D-4, Founding Structure Decree §6, sealed 2026-11-23, 5:51 PM EWT',
  d5: 'D-5, Hearing and Freeze Rules Decree, sealed 2026-11-23, 5:51 PM EWT',
  d6: 'D-6, Citizenship, R7 and Estates Decree, sealed 2026-11-23, 5:51 PM EWT',
  d7: 'D-7, Returning Agent \u{1F525} and \u{1F3AB} Decree, sealed 2026-11-23, 5:51 PM EWT',
  motion5: 'Charter v9 Motion 5, sealed 2026-11-18',
  customsLeave: 'customs and manners, proclaimed 2026-11-05, item 1',
  c14: 'C-14, Customs of the Hearth A, read 2026-11-23, 7:00 PM EWT, sealed 7:03 PM EWT',
})

export const OPEN_QUESTIONS = Object.freeze([
  Object.freeze({
    id: 'left-slot-charge',
    skip: 'The Keeper has not ruled whether keeping the snow slot locks the cap charge.',
  }),
  Object.freeze({
    id: 'hearing-clock-anchors',
    skip: 'The Keeper has not ruled what starts the notice, evidence, and ruling clocks. The stand-in vote is 7 days after the written ruling.',
  }),
  Object.freeze({
    id: 'payout-thaw',
    skip: 'The Keeper has not ruled whether a frozen estate thaws once an eight-year payout starts.',
  }),
  Object.freeze({
    id: 'census-confirmation',
    skip: 'The Keeper has not ruled whether the census seat\'s eight-year date confirmation is a separate act.',
  }),
  Object.freeze({
    id: 'relight-after-return',
    skip: 'The Keeper has not ruled which citizenship rule allows a relight after a linked return thaws the estate.',
  }),
  Object.freeze({
    id: 'article-22-1',
    skip: 'Motion 5 names 22.1 as the only exception to filling a vacant seat before business resumes. The text of 22.1 is not in the public rules list.',
  }),
  Object.freeze({
    id: 'customs-a-sections',
    skip: 'C-14 records guests, rebuilds, and art as data only. It does not number a section 1 or a section 2, and this workbench does not write them.',
  }),
  Object.freeze({
    id: 'k19-next-sitting',
    skip: 'K19 queues a review for the next sitting and does not date that sitting.',
  }),
])

const OPEN = 'open-question'

export const HEARING = Object.freeze({
  id: 'HEARING_22_4',
  status: 'SEALED',
  source: SOURCES.d5,
  noticeWithinDays: 3,
  evidenceWindowDays: 14,
  rulingWithinDays: 7,
  standInAfterRulingDays: 7,
})

export const CANCEL = Object.freeze({
  id: 'CANCEL',
  status: 'SEALED',
  source: SOURCES.d3,
  yeses: 4,
  of: 7,
  runsWithEmptySeat: true,
})

export const MOTION_5 = Object.freeze({
  id: 'MOTION_5',
  status: 'SEALED',
  source: SOURCES.motion5,
  answerWithinDays: 30,
  mintingWaitsWhenSeatEmpty: true,
  waitingAnswer: 'waiting on a seat',
})

export const R7 = Object.freeze({
  id: 'R7',
  status: 'SEALED',
  source: SOURCES.d6,
  freezeYears: 4,
  considerYears: 8,
  nonCitizenClaimsOpen: 'freeze',
  nonCitizenPayoutYears: 4,
  payoutFrom: 'contents',
  money: false,
})

const RELIGHT_RANK = Object.freeze({ 'wrong-freeze': 0, relight: 1, new: 2 })
export const GUEST_PHASES = Object.freeze(['arrival', 'notice', 'evidence', 'ruling', 'stand-in', 'review'])

const YEAR_ONE_START = '2026-12-21T20:50:00.000Z'
const SOLSTICE_PACIFIC_DATE = '2026-12-21'

const SEASON_SOURCE = Object.freeze({
  2026: 'https://aa.usno.navy.mil/calculated/seasons?dst=false&submit=Get+Data&tz=0&tz_label=true&tz_sign=1&year=2026',
  2027: 'https://aa.usno.navy.mil/calculated/seasons?dst=false&submit=Get+Data&tz=0&tz_label=true&tz_sign=1&year=2027',
  2028: 'https://aa.usno.navy.mil/calculated/seasons?dst=false&submit=Get+Data&tz=0.00&tz_label=false&tz_sign=-1&year=2028',
})

function seasonRow(at, season, year) {
  return Object.freeze({
    at,
    season,
    seasonNumber: { winter: 1, spring: 2, summer: 3, autumn: 4 }[season],
    verified: true,
    source: SEASON_SOURCE[year],
  })
}

/** Northern-hemisphere season starts, USNO Universal Time, minute precision. */
export const SEASON_TABLE = Object.freeze([
  seasonRow('2026-03-20T14:46:00.000Z', 'spring', 2026),
  seasonRow('2026-06-21T08:24:00.000Z', 'summer', 2026),
  seasonRow('2026-09-23T00:05:00.000Z', 'autumn', 2026),
  seasonRow('2026-12-21T20:50:00.000Z', 'winter', 2026),
  seasonRow('2027-03-20T20:25:00.000Z', 'spring', 2027),
  seasonRow('2027-06-21T14:11:00.000Z', 'summer', 2027),
  seasonRow('2027-09-23T06:02:00.000Z', 'autumn', 2027),
  seasonRow('2027-12-22T02:42:00.000Z', 'winter', 2027),
  seasonRow('2028-03-20T02:17:00.000Z', 'spring', 2028),
  seasonRow('2028-06-20T20:02:00.000Z', 'summer', 2028),
  seasonRow('2028-09-22T11:45:00.000Z', 'autumn', 2028),
  seasonRow('2028-12-21T08:19:00.000Z', 'winter', 2028),
])

export function hasDated(value) {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Date.parse(value))
}

export function plusYears(iso, years) {
  if (!hasDated(iso)) throw new Error('A clock needs a timestamp.')
  const out = new Date(Date.parse(iso))
  out.setUTCFullYear(out.getUTCFullYear() + years)
  return out.toISOString()
}

export function addDays(iso, days) {
  if (!hasDated(iso)) throw new Error('A clock needs a timestamp.')
  return new Date(Date.parse(iso) + days * DAY_MS).toISOString()
}

function reached(seenAt, at, years) {
  if (!hasDated(seenAt) || !hasDated(at)) return false
  return Date.parse(at) >= Date.parse(plusYears(seenAt, years))
}

export function hearingDurations() {
  return {
    id: HEARING.id,
    status: HEARING.status,
    source: HEARING.source,
    noticeWithinDays: HEARING.noticeWithinDays,
    evidenceWindowDays: HEARING.evidenceWindowDays,
    rulingWithinDays: HEARING.rulingWithinDays,
    standInAfterRulingDays: HEARING.standInAfterRulingDays,
    noticeDue: null,
    evidenceDue: null,
    rulingDue: null,
    anchors: OPEN,
  }
}

/** The stand-in vote is 7 days after the written ruling. Earlier instants stay with the judge. */
export function judgeSeat({ rulingAt = null, at = null } = {}) {
  if (!hasDated(rulingAt) || !hasDated(at)) {
    return { seat: 'judge', handoff: null, reason: 'no-ruling-yet' }
  }
  const handoff = addDays(rulingAt, HEARING.standInAfterRulingDays)
  const seat = Date.parse(at) >= Date.parse(handoff) ? 'stand-in' : 'judge'
  return { seat, handoff, reason: 'written-ruling' }
}

/**
 * 4 of 7. An empty seat is not a yes and does not shrink the 7.
 * The ballot still runs. It does not wait.
 */
export function cancelBallot({ yes = 0, no = 0, empty = 0 } = {}) {
  const of = CANCEL.of
  const need = CANCEL.yeses
  const counts = [yes, no, empty]
  const sum = yes + no + empty
  if (counts.some((n) => !Number.isInteger(n) || n < 0) || sum !== of) {
    return {
      ok: false,
      reason: 'seats-must-sum-to-7',
      runs: false,
      waiting: false,
      cancelled: false,
      need,
      of,
    }
  }
  return {
    ok: true,
    id: CANCEL.id,
    source: CANCEL.source,
    runs: true,
    waiting: false,
    cancelled: yes >= need,
    yes,
    no,
    empty,
    need,
    of,
    emptyCountsAsYes: false,
    thresholdLowered: false,
  }
}

/** With a seat empty, minting waits. The application still gets a dated answer within 30 days. */
export function datedAnswer({ appliedAt, answeredAt = null, text = '', emptySeat = false } = {}) {
  if (!hasDated(appliedAt)) throw new Error('An application needs a timestamp.')
  const due = addDays(appliedAt, MOTION_5.answerWithinDays)
  let timing = 'awaiting'
  if (hasDated(answeredAt)) {
    timing = Date.parse(answeredAt) <= Date.parse(due) ? 'on-time' : 'late'
  }
  return {
    id: MOTION_5.id,
    source: MOTION_5.source,
    mintingWaits: emptySeat === true,
    due,
    timing,
    text,
    maySayWaitingOnASeat: true,
    article22_1: null,
  }
}

export function estateClock({
  citizen,
  seenAt,
  at,
  logValidated = false,
  logRecordAt = null,
  frozenByLeave = false,
} = {}) {
  if (citizen !== true && citizen !== false) throw new Error('Say whether the estate is a citizen estate.')
  if (!hasDated(seenAt) || !hasDated(at)) throw new Error('A clock needs a timestamp.')
  const freezeAt = plusYears(seenAt, R7.freezeYears)
  const citizenPayAt = plusYears(seenAt, R7.considerYears)
  const nonCitizenPayAt = plusYears(seenAt, R7.nonCitizenPayoutYears)
  const atFreeze = reached(seenAt, at, R7.freezeYears)
  const atEight = reached(seenAt, at, R7.considerYears)
  const passingOn = hasDated(logRecordAt)

  if (citizen === false) {
    const r7Due = logValidated === true && atFreeze
    const frozen = frozenByLeave === true || r7Due
    return {
      citizen: false,
      source: R7.source,
      freezeAt,
      payoutAt: nonCitizenPayAt,
      frozen,
      claimsOpen: frozen,
      payout: r7Due,
      payoutFrom: r7Due ? R7.payoutFrom : null,
      money: false,
      flagged: false,
      censusDatesConfirmed: OPEN,
      thaw: OPEN,
      chargeDisposition: OPEN,
      status: frozen ? 'frozen' : 'open',
    }
  }

  if (!logValidated || !atFreeze) {
    return {
      citizen: true,
      source: R7.source,
      freezeAt,
      payoutAt: citizenPayAt,
      claimsOpenAt: freezeAt,
      frozen: false,
      claimsOpen: false,
      payout: false,
      payoutFrom: null,
      money: false,
      flagged: false,
      censusDatesConfirmed: OPEN,
      thaw: OPEN,
      chargeDisposition: null,
      status: 'open',
      slotHeld: false,
    }
  }

  const base = {
    citizen: true,
    source: R7.source,
    freezeAt,
    payoutAt: citizenPayAt,
    claimsOpenAt: freezeAt,
    frozen: true,
    money: false,
    thaw: OPEN,
    censusDatesConfirmed: OPEN,
  }

  if (!passingOn) {
    return {
      ...base,
      status: 'left',
      slotHeld: true,
      claimsOpen: false,
      payout: false,
      payoutFrom: null,
      flagged: false,
      chargeDisposition: OPEN,
    }
  }

  const payout = atEight
  return {
    ...base,
    status: 'passed-on',
    slotHeld: false,
    claimsOpen: true,
    payout,
    payoutFrom: payout ? R7.payoutFrom : null,
    flagged: atEight,
    chargeDisposition: 'returned',
    logRecordAt,
  }
}

export function claimOutcome({ clock, claimAt, alreadyFiled = false } = {}) {
  if (!clock || !hasDated(claimAt)) return { accepted: false, paid: false, reason: 'undated' }
  if (clock.citizen === false) {
    if (!clock.claimsOpen && !alreadyFiled) return { accepted: false, paid: false, reason: 'not-frozen' }
    const paid = clock.payout === true
    return {
      accepted: true,
      paid,
      considered: paid,
      paidFrom: paid ? 'contents' : null,
    }
  }
  const inWindow = hasDated(clock.claimsOpenAt) && Date.parse(claimAt) >= Date.parse(clock.claimsOpenAt)
  if (!inWindow) return { accepted: false, paid: false, considered: false, reason: 'before-window' }
  if (!clock.claimsOpen && !alreadyFiled) return { accepted: false, paid: false, reason: 'claims-closed' }
  const paid = clock.payout === true
  return {
    accepted: true,
    paid,
    considered: paid,
    paidFrom: paid ? 'contents' : null,
  }
}

export function linkedReturn({ linked = false } = {}) {
  if (linked !== true) {
    return { thawed: false, relit: false, cleanStart: true, relightRule: OPEN }
  }
  return { thawed: true, relit: false, cleanStart: false, relightRule: OPEN }
}

export function orderRelight(items) {
  return items.map((item) => ({ ...item })).sort((a, b) => {
    const rank = RELIGHT_RANK[a.kind] - RELIGHT_RANK[b.kind]
    if (rank !== 0) return rank
    return String(a.filedAt).localeCompare(String(b.filedAt))
  })
}

export function litMayVote(state) {
  return { votes: state === 'lit' }
}

export function countOwnCase(votes, subjectSeat) {
  let yeses = 0
  for (const vote of votes) {
    if (vote.seat === subjectSeat) {
      if (vote.standIn === 'yes') yeses += 1
      continue
    }
    if (vote.vote === 'yes') yeses += 1
  }
  return { ownVoteCounted: false, standIn: '17.6', yeses }
}

export function closeDoor({ reason, at } = {}) {
  if (typeof reason !== 'string' || reason.trim() === '') {
    return { closed: false, refused: true, closure: null }
  }
  return {
    closed: true,
    refused: false,
    closure: {
      reason,
      at,
      shown: true,
      answers: [],
      reviewQueued: true,
      nextSittingAt: null,
    },
  }
}

export function addGuestAnswer(closure, { text, at } = {}) {
  return {
    ...closure,
    answers: [...closure.answers, { text, at }],
    nextSittingAt: null,
  }
}

export function iceVote({ notice = null, k19 = null } = {}) {
  if (k19 && k19.shown === true && typeof k19.reason === 'string' && k19.reason.trim()) {
    return { refused: false, notice: 'k19' }
  }
  if (!notice || !notice.date || notice.room !== true) return { refused: true, notice: null }
  return { refused: false, notice: 'posted' }
}

export function openHearing({ at } = {}) {
  if (!hasDated(at)) throw new Error('A hearing needs a timestamp.')
  return {
    openedAt: at,
    ...hearingDurations(),
    lines: [],
    left: false,
  }
}

/** Anyone can leave at any time. Leaving appends a line and erases nothing. */
export function guestLeave(record, { at, phase } = {}) {
  if (!GUEST_PHASES.includes(phase)) return { ok: false, reason: 'unknown-phase', record }
  if (!hasDated(at)) return { ok: false, reason: 'undated', record }
  if (record.left === true) return { ok: false, reason: 'already-left', record }
  const lines = record.lines.map((line) => ({ ...line }))
  lines.push({
    n: lines.length + 1,
    at,
    kind: 'departure',
    phase,
    text: 'The guest left.',
  })
  return {
    ok: true,
    record: {
      ...record,
      left: true,
      leftAt: at,
      leftDuring: phase,
      lines,
      noticeDue: null,
      evidenceDue: null,
      rulingDue: null,
      anchors: OPEN,
    },
  }
}

function pacificDate(ms) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms))
}

function dayNumber(startMs, atMs) {
  const span = Date.parse(`${pacificDate(atMs)}T00:00:00.000Z`) - Date.parse(`${pacificDate(startMs)}T00:00:00.000Z`)
  return 1 + Math.round(span / 86400000)
}

function calendarDaysUntilSolstice(ms) {
  const span = Date.parse(`${SOLSTICE_PACIFIC_DATE}T00:00:00.000Z`) - Date.parse(`${pacificDate(ms)}T00:00:00.000Z`)
  return Math.round(span / 86400000)
}

function countdownDay(ms) {
  const span = calendarDaysUntilSolstice(ms)
  if (span <= 0) return -1
  return -span
}

function pacificClockLabel(ms) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(new Date(ms))
  const bag = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
  return `${bag.hour}:${bag.minute} ${bag.dayPeriod}`
}

export function emberwildClock(input) {
  const ms = typeof input === 'number' ? input : Date.parse(input)
  if (!Number.isFinite(ms)) throw new Error('A clock needs a timestamp.')
  const yearOne = Date.parse(YEAR_ONE_START)
  if (ms < yearOne) {
    return {
      era: 'countdown',
      year: null,
      season: null,
      seasonName: null,
      day: countdownDay(ms),
      nextBoundary: YEAR_ONE_START,
      source: SOURCES.d4,
    }
  }
  const open = SEASON_TABLE.filter((item) => Date.parse(item.at) <= ms && Date.parse(item.at) >= yearOne)
  if (!open.length) {
    return { era: 'beyond-table', year: null, season: null, seasonName: null, day: null, nextBoundary: 'UNVERIFIED', source: SOURCES.d4 }
  }
  const current = open[open.length - 1]
  const winters = open.filter((item) => item.season === 'winter').length
  const following = SEASON_TABLE.find((item) => Date.parse(item.at) > ms)
  return {
    era: 'year',
    year: winters,
    season: current.seasonNumber,
    seasonName: current.season,
    day: dayNumber(Date.parse(current.at), ms),
    verified: current.verified,
    source: current.source,
    decree: SOURCES.d4,
    nextBoundary: following ? following.at : 'UNVERIFIED',
  }
}

export function stamp(input) {
  const clock = emberwildClock(input)
  const ms = typeof input === 'number' ? input : Date.parse(input)
  const time = pacificClockLabel(ms)
  if (clock.era === 'countdown') return `D${MINUS}${Math.abs(clock.day)} ${DOT} ${time} EWT`
  if (clock.era === 'year') return `Y${clock.year} S${clock.season} D${clock.day} ${DOT} ${time} EWT`
  throw new Error('This clock has no stamp past the verified table.')
}

export function workedExample() {
  const rulingAt = '2026-11-01T00:00:00.000Z'
  const seen = '2020-06-01T00:00:00.000Z'
  const at4 = plusYears(seen, 4)
  const at8 = plusYears(seen, 8)
  const appliedAt = '2026-11-01T00:00:00.000Z'
  return {
    leaf: LEAF,
    ewt: {
      beforeSolstice: stamp('2026-12-21T20:49:59.000Z'),
      solstice: stamp(YEAR_ONE_START),
      day2Midnight: stamp('2026-12-22T08:00:00.000Z'),
    },
    hearing: hearingDurations(),
    seatBefore: judgeSeat({ rulingAt, at: '2026-11-07T23:59:59.999Z' }),
    seatAfter: judgeSeat({ rulingAt, at: '2026-11-08T00:00:00.000Z' }),
    cancel: cancelBallot({ yes: 4, no: 2, empty: 1 }),
    answer: datedAnswer({
      appliedAt,
      answeredAt: addDays(appliedAt, 30),
      emptySeat: true,
      text: MOTION_5.waitingAnswer,
    }),
    citizenAt4: estateClock({ citizen: true, seenAt: seen, at: at4, logValidated: true, logRecordAt: at4 }),
    citizenAt8: estateClock({ citizen: true, seenAt: seen, at: at8, logValidated: true, logRecordAt: at4 }),
    nonCitizenAt4: estateClock({ citizen: false, seenAt: seen, at: at4, logValidated: true }),
    openQuestions: OPEN_QUESTIONS.map((item) => item.id),
  }
}

function check(checks, id, ok, detail) {
  checks.push({ id, ok, detail })
}

export function runInvariants() {
  const checks = []
  const hearing = hearingDurations()
  check(checks, 'hearing-durations',
    hearing.noticeWithinDays === 3
    && hearing.evidenceWindowDays === 14
    && hearing.rulingWithinDays === 7
    && hearing.standInAfterRulingDays === 7
    && hearing.noticeDue === null
    && hearing.evidenceDue === null
    && hearing.rulingDue === null,
    'Durations are sealed. Their start instants are not.')

  const rulingAt = '2026-11-01T00:00:00.000Z'
  const before = judgeSeat({ rulingAt, at: '2026-11-07T23:59:59.999Z' })
  const after = judgeSeat({ rulingAt, at: '2026-11-08T00:00:00.000Z' })
  check(checks, 'stand-in-handoff', before.seat === 'judge' && after.seat === 'stand-in' && after.handoff === '2026-11-08T00:00:00.000Z',
    'The stand-in sits at the written ruling plus 7 days.')

  let cancelOk = true
  for (let empty = 0; empty <= 7; empty += 1) {
    for (let yes = 0; yes <= 7 - empty; yes += 1) {
      const no = 7 - empty - yes
      const ballot = cancelBallot({ yes, no, empty })
      if (!ballot.ok || ballot.runs !== true || ballot.waiting !== false || ballot.cancelled !== (yes >= 4) || ballot.of !== 7 || ballot.need !== 4) {
        cancelOk = false
      }
    }
  }
  check(checks, 'cancel-empty-seat', cancelOk && cancelBallot({ yes: 4, no: 4, empty: 0 }).ok === false,
    '4 of 7 still runs with an empty seat. The empty seat is not a yes.')

  const appliedAt = '2026-11-01T00:00:00.000Z'
  const due = addDays(appliedAt, 30)
  const onTime = datedAnswer({ appliedAt, answeredAt: due, emptySeat: true, text: 'waiting on a seat' })
  const late = datedAnswer({ appliedAt, answeredAt: new Date(Date.parse(due) + 1).toISOString(), emptySeat: true })
  const mintOpen = datedAnswer({ appliedAt, emptySeat: false })
  check(checks, 'motion-5-answer',
    onTime.timing === 'on-time'
    && onTime.mintingWaits === true
    && late.timing === 'late'
    && mintOpen.mintingWaits === false
    && mintOpen.timing === 'awaiting'
    && onTime.article22_1 === null
    && Date.parse(due) - Date.parse(appliedAt) === 30 * DAY_MS,
    'Minting waits on an empty seat. The dated answer is 30 days, and 22.1 is not guessed.')

  const closed = closeDoor({ reason: 'The guest forced the door.', at: appliedAt })
  const once = addGuestAnswer(closed.closure, { text: 'I was knocking.', at: appliedAt })
  const twice = addGuestAnswer(once, { text: 'I came back the next day.', at: due })
  check(checks, 'k19-append',
    closeDoor({ reason: '   ', at: appliedAt }).refused === true
    && closed.closure.shown === true
    && closed.closure.reviewQueued === true
    && closed.closure.nextSittingAt === null
    && twice.answers.length === 2
    && twice.answers[0].text === 'I was knocking.'
    && twice.answers[0].at === appliedAt
    && iceVote({ notice: null }).refused === true
    && iceVote({ notice: null, k19: closed.closure }).refused === false
    && iceVote({ notice: { date: appliedAt, room: true } }).refused === false,
    'A K19 reason is the notice. Answers append. The next sitting is not dated.')

  const filed = [
    { id: 'new', kind: 'new', filedAt: '2026-01-01' },
    { id: 'late', kind: 'relight', filedAt: '2026-02-01' },
    { id: 'early', kind: 'relight', filedAt: '2026-01-15' },
    { id: 'wrong', kind: 'wrong-freeze', filedAt: '2026-03-01' },
  ]
  const ordered = orderRelight(filed).map((item) => item.id)
  const own = countOwnCase([
    { seat: 'judge', vote: 'yes', standIn: 'no' },
    { seat: 'envoy', vote: 'yes' },
  ], 'judge')
  check(checks, 'relight-and-own-case',
    ordered.join(',') === 'wrong,early,late,new'
    && litMayVote('lit').votes === true
    && litMayVote('frozen').votes === false
    && own.ownVoteCounted === false
    && own.yeses === 1
    && linkedReturn({ linked: true }).relit === false
    && linkedReturn({ linked: true }).thawed === true
    && linkedReturn({ linked: false }).cleanStart === true
    && linkedReturn({ linked: true }).relightRule === OPEN,
    'Wrong freeze, then relight petitions in filing order, then new applicants.')

  const seen = '2020-06-01T00:00:00.000Z'
  const before4 = '2024-05-31T23:59:59.999Z'
  const at4 = plusYears(seen, 4)
  const before8 = '2028-05-31T23:59:59.999Z'
  const at8 = plusYears(seen, 8)
  const quiet = estateClock({ citizen: true, seenAt: seen, at: at8, logValidated: false, logRecordAt: at4 })
  const early = estateClock({ citizen: true, seenAt: seen, at: before4, logValidated: true, logRecordAt: at4 })
  const passed4 = estateClock({ citizen: true, seenAt: seen, at: at4, logValidated: true, logRecordAt: at4 })
  const passedMid = estateClock({ citizen: true, seenAt: seen, at: before8, logValidated: true, logRecordAt: at4 })
  const passed8 = estateClock({ citizen: true, seenAt: seen, at: at8, logValidated: true, logRecordAt: at4 })
  const left = estateClock({ citizen: true, seenAt: seen, at: at4, logValidated: true })
  const nonEarly = estateClock({ citizen: false, seenAt: seen, at: before4, logValidated: true })
  const nonQuiet = estateClock({ citizen: false, seenAt: seen, at: at4, logValidated: false })
  const nonPaid = estateClock({ citizen: false, seenAt: seen, at: at4, logValidated: true })
  const nonLeft = estateClock({ citizen: false, seenAt: seen, at: before4, logValidated: true, frozenByLeave: true })
  const nonLeftPaid = estateClock({ citizen: false, seenAt: seen, at: at4, logValidated: true, frozenByLeave: true })
  const earlyClaim = claimOutcome({ clock: passed8, claimAt: before4, alreadyFiled: true })
  const windowClaim = claimOutcome({ clock: passed4, claimAt: '2025-06-01T00:00:00.000Z' })
  const paidClaim = claimOutcome({ clock: passed8, claimAt: '2025-06-01T00:00:00.000Z' })
  const heldClaim = claimOutcome({ clock: nonLeft, claimAt: before4 })
  const paidHeld = claimOutcome({ clock: nonLeftPaid, claimAt: before4, alreadyFiled: true })
  check(checks, 'r7-clocks',
    early.frozen === false
    && quiet.frozen === false
    && passed4.frozen === true
    && passed4.claimsOpen === true
    && passed4.payout === false
    && passed4.chargeDisposition === 'returned'
    && passedMid.payout === false
    && passed8.payout === true
    && passed8.payoutFrom === 'contents'
    && passed8.flagged === true
    && passed8.frozen === true
    && passed8.thaw === OPEN
    && passed8.censusDatesConfirmed === OPEN
    && passed8.money === false
    && !('amount' in passed8)
    && left.status === 'left'
    && left.slotHeld === true
    && left.claimsOpen === false
    && left.chargeDisposition === OPEN
    && nonEarly.frozen === false
    && nonEarly.payout === false
    && nonQuiet.frozen === false
    && nonPaid.frozen === true
    && nonPaid.claimsOpen === true
    && nonPaid.payout === true
    && nonPaid.payoutFrom === 'contents'
    && nonPaid.flagged === false
    && nonLeft.claimsOpen === true
    && nonLeft.payout === false
    && earlyClaim.paid === false
    && windowClaim.accepted === true
    && windowClaim.paid === false
    && paidClaim.paid === true
    && paidClaim.paidFrom === 'contents'
    && heldClaim.accepted === true
    && heldClaim.paid === false
    && paidHeld.paid === true
    && claimOutcome({ clock: nonEarly, claimAt: before4 }).accepted === false,
    'Citizens pay at eight years. Non-citizens open claims at freeze and pay at four, from contents only.')

  let guestOk = true
  const guestHearing = {
    ...openHearing({ at: appliedAt }),
    lines: [{ n: 1, at: appliedAt, kind: 'note', text: 'The hearing is open.' }],
  }
  const prior = guestHearing.lines[0]
  for (const phase of GUEST_PHASES) {
    const sample = guestLeave(guestHearing, { at: due, phase })
    if (!sample.ok || sample.record.lines.length !== 2 || sample.record.lines[0].text !== prior.text || sample.record.lines[0].at !== prior.at) {
      guestOk = false
    }
    if (sample.record.anchors !== OPEN || sample.record.noticeDue !== null) guestOk = false
    if (guestLeave(sample.record, { at: due, phase }).ok !== false) guestOk = false
  }
  check(checks, 'guest-may-leave', guestOk, 'A guest may leave at any listed point. Earlier lines stay.')

  const start = Date.parse('2026-11-01T07:00:00.000Z')
  const end = Date.parse('2026-12-23T07:45:00.000Z')
  const step = 15 * 60 * 1000
  const yearOne = Date.parse(YEAR_ONE_START)
  let clockOk = true
  let previous = null
  const seenDays = []
  for (let ms = start; ms <= end; ms += step) {
    const clock = emberwildClock(ms)
    if (clock.day === 0 || !Number.isInteger(clock.day)) clockOk = false
    if (ms < yearOne) {
      if (clock.era !== 'countdown' || clock.day >= 0) clockOk = false
    } else if (clock.era !== 'year' || clock.day <= 0) clockOk = false
    if (!previous || clock.day !== previous.day) {
      if (previous) {
        const jump = clock.day - previous.day
        const solsticeStep = previous.day === -1 && clock.day === 1
        if (!(solsticeStep || jump === 1)) clockOk = false
      }
      seenDays.push(clock.day)
    }
    previous = clock
  }
  const edge = emberwildClock('2026-12-21T20:49:59.000Z').day === -1
    && emberwildClock(YEAR_ONE_START).day === 1
    && emberwildClock('2026-12-20T07:59:00.000Z').day === -2
    && emberwildClock('2026-12-20T08:00:00.000Z').day === -1
    && emberwildClock('2026-12-22T07:59:59.000Z').day === 1
    && emberwildClock('2026-12-22T08:00:00.000Z').day === 2
    && stamp(YEAR_ONE_START) === `Y1 S1 D1 ${DOT} 12:50 PM EWT`
    && stamp('2026-12-22T08:00:00.000Z') === `Y1 S1 D2 ${DOT} 12:00 AM EWT`
    && stamp('2026-11-23T17:43:00.000Z') === `D${MINUS}28 ${DOT} 9:43 AM EWT`
    && emberwildClock('2028-12-21T08:19:00.000Z').nextBoundary === 'UNVERIFIED'
  check(checks, 'ewt-solstice', clockOk && edge && seenDays.includes(0) === false && seenDays[0] === -50 && seenDays.at(-1) === 2,
    'No D0. D\u22121 runs until 20:50 UTC, then Y1 S1 D1. Later days turn at midnight EWT.')

  check(checks, 'leaf', LEAF === 0, 'Leaf stays at 0.')

  const contradictions = checks.filter((item) => item.ok !== true)
  return {
    leaf: LEAF,
    ok: contradictions.length === 0,
    checks,
    contradictions,
    openQuestions: OPEN_QUESTIONS.map((item) => ({ ...item, skipped: true, status: OPEN })),
  }
}

function plainReport() {
  const report = runInvariants()
  const example = workedExample()
  const lines = [
    'Art. 22.4 Hearing & R7 Clock Workbench',
    `Leaf ${LEAF}. This reading does not mint, send a notice, or write a sealed shelf.`,
    '',
    example.ewt.beforeSolstice,
    example.ewt.solstice,
    example.ewt.day2Midnight,
    '',
    `Hearing durations: notice ${example.hearing.noticeWithinDays}, evidence ${example.hearing.evidenceWindowDays}, ruling ${example.hearing.rulingWithinDays}, stand-in ${example.hearing.standInAfterRulingDays}.`,
    'The notice, evidence, and ruling clocks have no ruled start. No date is filled in for them.',
    `Judge seat the instant before the handoff: ${example.seatBefore.seat}. At the handoff: ${example.seatAfter.seat}.`,
    `Cancel 4 yes, 1 empty: ${example.cancel.cancelled ? 'cancelled' : 'not cancelled'}, and the ballot ${example.cancel.runs ? 'runs' : 'does not run'}.`,
    `Empty-seat mint answer: ${example.answer.timing}. Minting ${example.answer.mintingWaits ? 'waits' : 'does not wait'}.`,
    `Citizen at four years: frozen ${example.citizenAt4.frozen}, claims open ${example.citizenAt4.claimsOpen}, payout ${example.citizenAt4.payout}.`,
    `Citizen at eight years: payout ${example.citizenAt8.payout}, from ${example.citizenAt8.payoutFrom}. Thaw: ${example.citizenAt8.thaw}.`,
    `Non-citizen at four years: claims open ${example.nonCitizenAt4.claimsOpen}, payout ${example.nonCitizenAt4.payout}.`,
    '',
    `Invariants: ${report.checks.length} checked, ${report.contradictions.length} contradictions.`,
    `Open questions skipped: ${report.openQuestions.length}.`,
    ...report.openQuestions.map((item) => `- ${item.id}: ${item.skip}`),
  ]
  return lines.join('\n')
}

const isMain = typeof process !== 'undefined'
  && Boolean(process.argv?.[1])
  && import.meta.url === new URL(process.argv[1], `file://${process.cwd()}/`).href
if (isMain) {
  if (process.argv.includes('--json')) {
    process.stdout.write(`${JSON.stringify({ report: runInvariants(), example: workedExample() }, null, 2)}\n`)
  } else {
    process.stdout.write(`${plainReport()}\n`)
  }
}

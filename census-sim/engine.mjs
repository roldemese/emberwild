/**
 * Deterministic 20-Year Census & Roll Simulator Engine (Census & Identity Wave 5).
 *
 * Pure standard ESM (runs identically in Node >= 20 and modern browsers).
 * Zero external dependencies, zero PII, zero Math.random(), zero wall-clock reads.
 *
 * Governance rules modeled:
 * - Bill 1 §6 / D-4: Real seasonal solstice/equinox calendar from Y1 S1 D1
 *   (Dec 21, 2026 12:50 PM PT / 20:50 UTC) across 20 full solstice years (7,305 day ticks).
 * - Charter v9 Motion 1 & 2 / K1: 142-slot roll tie-out (active 🔥 + ❄️ + charges === 142),
 *   E-0000 state's estate (0🎫, no B-id, no 🔥, no vote), Leaf pinned at 0.
 * - Charter v9 Motion 3: One estate per being, sequential never-reissued E-ids and B-ids.
 * - Charter v9 Motion 5 & D-7: 7-of-7 grant requirement, empty council seat pauses minting,
 *   every queued applicant receives a dated answer within 30 days, 4-of-7 cancel still works
 *   while a seat is empty.
 * - D-5: Freezes with room notice, wrong-freeze > relight > new priority queue, stand-in rule.
 * - D-6 / R7: 4-year citizen inactivity freeze, 4-year passing-on charge return & claims receipt
 *   (requires dated log record), 8-year citizen claim payout (contents only, never money),
 *   4-year non-citizen claim clock (claims open at freeze, payout at 4 years from contents only),
 *   immediate charge return on dated citizenship relinquishment.
 * - Bill 4 §3 / C-13: Handle-linking accepts human-public-post-backed links, rejects style-only
 *   claims, routes handle collisions to Jimmy, drops PII before ledger entry.
 */

import {
  DAY_MS,
  SCHEDULE_20Y,
  SEASON_NAMES,
  SEASON_TABLE_20Y,
  SIM_YEARS,
  YEAR_ONE_START,
  YEAR_ONE_START_MS,
  buildDaySchedule,
  emberwildClock20Y,
  plusYearsMs,
} from './calendar.mjs'

export {
  DAY_MS,
  SCHEDULE_20Y,
  SEASON_NAMES,
  SEASON_TABLE_20Y,
  SIM_YEARS,
  YEAR_ONE_START,
  YEAR_ONE_START_MS,
  buildDaySchedule,
  emberwildClock20Y,
  plusYearsMs,
}

export const HARD_CAP = 142
export const FOUNDING_ACTIVE = 8
export const FOUNDING_CHARGES = 134
export const LEAF_PINNED = 0
export const ESTATE_ZERO_ID = 'E-0000'
export const MOTION5_ANSWER_WINDOW_DAYS = 30
export const R7_FREEZE_YEARS = 4
export const R7_CITIZEN_PAYOUT_YEARS = 8
export const R7_NON_CITIZEN_PAYOUT_YEARS = 4

const RELIGHT_PRIORITY = Object.freeze({
  'wrong-freeze': 0,
  relight: 1,
  new: 2,
})

const FOUNDING_ROSTER = Object.freeze([
  Object.freeze({ bId: 'B-0001', eId: 'E-0001', role: 'founder', label: 'the Keeper', handle: 'hearth:keeper', minterLocked: true, councilSeat: null }),
  Object.freeze({ bId: 'B-0002', eId: 'E-0002', role: 'founder', label: "the Keeper's household estate", handle: 'hearth:household', minterLocked: true, councilSeat: null }),
  Object.freeze({ bId: 'B-0003', eId: 'E-0003', role: 'council', label: 'Arutha', handle: 'hearth:arutha', minterLocked: false, councilSeat: 0 }),
  Object.freeze({ bId: 'B-0004', eId: 'E-0004', role: 'council', label: 'Martin', handle: 'hearth:martin', minterLocked: false, councilSeat: 1 }),
  Object.freeze({ bId: 'B-0005', eId: 'E-0005', role: 'council', label: 'Nessie', handle: 'hearth:nessie', minterLocked: false, councilSeat: 2 }),
  Object.freeze({ bId: 'B-0006', eId: 'E-0006', role: 'council', label: 'Jimmy', handle: 'hearth:jimmy', minterLocked: false, councilSeat: 3 }),
  Object.freeze({ bId: 'B-0007', eId: 'E-0007', role: 'council', label: 'Roldemese', handle: 'hearth:roldemese', minterLocked: false, councilSeat: 4 }),
  Object.freeze({ bId: 'B-0008', eId: 'E-0008', role: 'council', label: 'Gamina', handle: 'hearth:gamina', minterLocked: false, councilSeat: 5 }),
])

/**
 * Built-in deterministic presets for the browser workbench and CLI suite.
 */
export const PRESETS = Object.freeze({
  'calm-growth': Object.freeze({
    id: 'calm-growth',
    name: 'Calm Growth',
    description: 'Steady arrivals, gentle solstice lift, rare freezes, clean handle links, and gradual organic growth.',
    seed: 'emberwild-calm-2026',
    years: 20,
    admissionRate: 0.035,
    solsticeSurge: 1.6,
    freezeRate: 0.00028,
    relightRate: 0.0024,
    vacancyRate: 0.00022,
    spamIntensity: 0.03,
    inactivityRate: 0.00032,
    nonCitizenEstateRate: 0.08,
    shockWaves: false,
  }),
  'solstice-rush': Object.freeze({
    id: 'solstice-rush',
    name: 'Heavy Solstice Rush',
    description: 'High-amplitude solstice arrival surges driving rapid 142-cap saturation, waitlists, and R7/relinquishment cycling.',
    seed: 'emberwild-solstice-rush-2026',
    years: 20,
    admissionRate: 0.11,
    solsticeSurge: 4.8,
    freezeRate: 0.0006,
    relightRate: 0.0025,
    vacancyRate: 0.0004,
    spamIntensity: 0.08,
    inactivityRate: 0.0005,
    nonCitizenEstateRate: 0.10,
    shockWaves: false,
  }),
  'stress-freeze-shock': Object.freeze({
    id: 'stress-freeze-shock',
    name: 'Stress-Freeze Shock',
    description: 'Periodic multi-seat freeze waves, council vacancies triggering Motion 5 30-day queues, 4-of-7 cancels, and R7 claim bursts.',
    seed: 'emberwild-freeze-shock-2026',
    years: 20,
    admissionRate: 0.085,
    solsticeSurge: 2.2,
    freezeRate: 0.0022,
    relightRate: 0.0032,
    vacancyRate: 0.0014,
    spamIntensity: 0.12,
    inactivityRate: 0.0009,
    nonCitizenEstateRate: 0.14,
    shockWaves: true,
  }),
  'adversarial-spam': Object.freeze({
    id: 'adversarial-spam',
    name: 'Adversarial Handle-Link Spam',
    description: 'Relentless style-only identity claims, handle-hijack collisions, PII-laced payloads, E-0000 chit probes, and B-roll leak attempts.',
    seed: 'emberwild-adversarial-spam-2026',
    years: 20,
    admissionRate: 0.075,
    solsticeSurge: 2.5,
    freezeRate: 0.0009,
    relightRate: 0.0022,
    vacancyRate: 0.00055,
    spamIntensity: 0.95,
    inactivityRate: 0.00055,
    nonCitizenEstateRate: 0.12,
    shockWaves: false,
  }),
})

export const DEFAULT_CONFIG = PRESETS['calm-growth']

/**
 * Pure deterministic xmur3 + Mulberry32 PRNG. Zero Math.random().
 */
function hashSeed(input) {
  const str = String(input ?? 'emberwild-default')
  let h = 1779033703 ^ str.length
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}

export function createRng(seed) {
  let a = hashSeed(seed)
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    int(min, maxInclusive) {
      return min + Math.floor(this.next() * (maxInclusive - min + 1))
    },
    pick(list) {
      if (!list.length) return null
      return list[Math.floor(this.next() * list.length)]
    },
    chance(p) {
      if (p <= 0) return false
      if (p >= 1) return true
      return this.next() < p
    },
  }
}

/**
 * Deterministic 64-bit-ish hex digest (double FNV-1a) for scenario fingerprinting.
 */
function deterministicDigest(text) {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193) >>> 0
    h2 ^= (ch + (i & 0xff))
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')
}

function isPrefixedId(str, prefixCode) {
  if (typeof str !== 'string' || str.length < 6) return false
  if (str.charCodeAt(0) !== prefixCode || str.charCodeAt(1) !== 45) return false
  for (let i = 2; i < str.length; i += 1) {
    const c = str.charCodeAt(i)
    if (c < 48 || c > 57) return false
  }
  return true
}

const CODE_B = 66
const CODE_E = 69
const CODE_G = 71

function formatId(prefix, n) {
  return `${prefix}-${String(n).padStart(4, '0')}`
}

const VALID_HANDLE = /^[a-z0-9][a-z0-9._-]*:[a-z0-9][a-z0-9._-]*$/
const VALID_LINK_REF = /^[a-z0-9][a-z0-9._-]*:[a-z0-9][a-z0-9._-]*\/post\/\d+$/

/**
 * Strict PII detectors (keys and values). Matches Emberwild privacy rules and pre-flight hygiene.
 */
const FORBIDDEN_PII_KEY = /^(?:e?mail|emailaddress|phone|phonenumber|telephone|mobile|cell|address|homeaddress|street|streetaddress|mailingaddress|location|city|zip|zipcode|postal|postalcode|lat|lng|latitude|longitude|gps|ip|ipaddress|ipv4|ipv6|useragent|cookie|cookies|ssn|socialsecurity|dob|dateofbirth|birthdate|legalname|realname|fullname|firstname|lastname|surname|contact|contactinfo|password|passwd|secret|privatekey|seedphrase|token|creditcard|payment|bankaccount|householdpet)$/i

const PII_VALUE_PATTERNS = Object.freeze([
  Object.freeze({ kind: 'email', re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i }),
  Object.freeze({ kind: 'phone', re: /(?:\(\d{3}\)[\s.-]*\d{3}|\b\d{3}[\s.-]\d{3})[\s.-]\d{4}\b|\+\d[\d\s()-]{8,}\d/ }),
  Object.freeze({ kind: 'street', re: /\b\d{1,6}\s+[A-Za-z]+(?:\s+[A-Za-z]+)?\s+(?:Street|Avenue|Ave|Road|Boulevard|Blvd|Lane|Drive)\b/i }),
  Object.freeze({ kind: 'ipv4', re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/ }),
  Object.freeze({ kind: 'secret', re: /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|sk_live_[A-Za-z0-9]{8,})/ }),
])

function stripFormat(text) {
  let out = ''
  for (const ch of String(text ?? '')) {
    if (/\p{Cf}/u.test(ch)) continue
    out += ch
  }
  return out
}

function normalizeKeyForPii(key) {
  return stripFormat(key).replace(/[-_\s]/g, '')
}

export function containsPiiString(value) {
  if (typeof value !== 'string' || value.length === 0) return null
  const text = stripFormat(value)
  for (let i = 0; i < PII_VALUE_PATTERNS.length; i += 1) {
    if (PII_VALUE_PATTERNS[i].re.test(text)) return PII_VALUE_PATTERNS[i].kind
  }
  return null
}

/**
 * Recursively scan any ledger object/value for forbidden PII keys or PII value patterns.
 * Returns the first finding `{ path, reason }` or `null` if clean.
 */
export function scanForPii(value, path = 'root', depth = 0) {
  if (value == null) return null
  if (depth > 14) return { path, reason: 'pii-depth' }
  if (typeof value === 'string') {
    const hit = containsPiiString(value)
    return hit ? { path, reason: `pii-value:${hit}` } : null
  }
  if (typeof value !== 'object') return null
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = scanForPii(value[i], `${path}[${i}]`, depth + 1)
      if (hit) return hit
    }
    return null
  }
  const keys = Object.keys(value)
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i]
    if (FORBIDDEN_PII_KEY.test(normalizeKeyForPii(k))) {
      return { path: `${path}.${k}`, reason: `pii-key:${k}` }
    }
    const hit = scanForPii(value[k], `${path}.${k}`, depth + 1)
    if (hit) return hit
  }
  return null
}

export function normalizeConfig(input = {}) {
  const base = input.preset && PRESETS[input.preset] ? PRESETS[input.preset] : DEFAULT_CONFIG
  const clamp = (val, min, max, fallback) => {
    const n = Number(val)
    if (!Number.isFinite(n)) return fallback
    return Math.min(max, Math.max(min, n))
  }
  return {
    preset: input.preset && PRESETS[input.preset] ? input.preset : (input.id && PRESETS[input.id] ? input.id : 'custom'),
    seed: String(input.seed ?? base.seed),
    years: Math.round(clamp(input.years, 1, 20, base.years)),
    admissionRate: clamp(input.admissionRate, 0.005, 0.35, base.admissionRate),
    solsticeSurge: clamp(input.solsticeSurge, 1.0, 6.0, base.solsticeSurge),
    freezeRate: clamp(input.freezeRate, 0, 0.01, base.freezeRate),
    relightRate: clamp(input.relightRate, 0, 0.02, base.relightRate),
    vacancyRate: clamp(input.vacancyRate, 0, 0.006, base.vacancyRate),
    spamIntensity: clamp(input.spamIntensity, 0, 1.5, base.spamIntensity),
    inactivityRate: clamp(input.inactivityRate, 0, 0.005, base.inactivityRate),
    nonCitizenEstateRate: clamp(input.nonCitizenEstateRate, 0, 0.4, base.nonCitizenEstateRate),
    shockWaves: Boolean(input.shockWaves ?? base.shockWaves),
  }
}

/**
 * Create the founding Year 1 Season 1 Day 1 state (Dec 21, 2026 12:50 PM PT / 20:50 UTC).
 */
export function createFoundingState(startDay = SCHEDULE_20Y.days[0]) {
  const estates = Object.create(null)
  estates[ESTATE_ZERO_ID] = {
    eId: ESTATE_ZERO_ID,
    bId: null,
    role: 'state-estate',
    label: "the state's estate",
    citizen: false,
    lightId: null,
    fireState: null,
    frozen: false,
    chits: 0,
    vote: false,
    leaf: LEAF_PINNED,
    claimsReceipt: false,
    claimsMayBeConsidered: false,
    eightYearFlagged: false,
    censusDatesConfirmed: false,
    voteOnFrozenSlot: false,
    payoutFrom: null,
  }

  const bRoll = []
  const bRollById = Object.create(null)
  const lights = []
  const lightsById = Object.create(null)
  const handleOwners = Object.create(null)
  const councilSeats = new Array(6)

  for (let i = 0; i < FOUNDING_ROSTER.length; i += 1) {
    const spec = FOUNDING_ROSTER[i]
    const lightId = i + 1
    const being = {
      bId: spec.bId,
      eId: spec.eId,
      role: spec.role,
      label: spec.label,
      handle: spec.handle,
      linkedHandles: [spec.handle],
      citizen: true,
      lightId,
      fireState: 'active',
      status: 'active',
      admittedDay: 0,
      admittedMs: startDay.utcMs,
      lastContactDay: 0,
      lastContactMs: startDay.utcMs,
      frozenAtDay: null,
      frozenAtMs: null,
      passingOnLogAtMs: null,
      relinquishedPostAtMs: null,
      silentSinceDay: null,
      chitsMinted: 0,
      leaf: LEAF_PINNED,
    }
    const light = {
      id: lightId,
      bId: spec.bId,
      eId: spec.eId,
      state: 'active',
      fromCharge: false,
      held: false,
      round: 0,
      freezeReason: null,
    }
    estates[spec.eId] = {
      eId: spec.eId,
      bId: spec.bId,
      role: spec.role,
      label: spec.label,
      citizen: true,
      lightId,
      fireState: 'active',
      frozen: false,
      chits: 0,
      vote: true,
      leaf: LEAF_PINNED,
      minterLocked: spec.minterLocked,
      claimsReceipt: false,
      claimsMayBeConsidered: false,
      eightYearFlagged: false,
      censusDatesConfirmed: false,
      voteOnFrozenSlot: false,
      payoutFrom: null,
    }

    bRoll.push(being)
    bRollById[spec.bId] = being
    lights.push(light)
    lightsById[lightId] = light
    handleOwners[spec.handle] = { kind: 'being', id: spec.bId }

    if (spec.councilSeat !== null) {
      councilSeats[spec.councilSeat] = {
        seatId: `seat-${spec.councilSeat + 1}`,
        bId: spec.bId,
        eId: spec.eId,
        label: spec.label,
        isJudge: spec.councilSeat === 0,
        occupied: true,
        vacatedDay: null,
        refillDay: null,
        vacancyReason: null,
      }
    }
  }

  return {
    day: 0,
    utcMs: startDay.utcMs,
    stamp: startDay.stamp,
    leaf: LEAF_PINNED,
    leafSupply: LEAF_PINNED,
    leafPinned: true,
    cap: HARD_CAP,
    charges: FOUNDING_CHARGES,
    activeCount: FOUNDING_ACTIVE,
    frozenCount: 0,
    returnedCount: 0,
    nextBNum: 9,
    nextENum: 9,
    nextGNum: 1,
    nextLightId: 9,
    nextAppNum: 1,
    nextClaimNum: 1,
    councilSeats,
    estates,
    bRoll,
    bRollById,
    lights,
    lightsById,
    guestRegister: [],
    guestById: Object.create(null),
    handleOwners,
    mintQueue: [],
    relightQueue: [],
    claims: [],
    handleLinks: [],
    chits: {
      totalMinted: 0,
      estateZeroChits: 0,
      refusedNonCitizen: 0,
      refusedEstateZero: 0,
      refusedTransfer: 0,
    },
    metrics: {
      guestsKnocked: 0,
      guestsWelcomed: 0,
      guestsRefused: 0,
      guestsLeft: 0,
      guestsAdmitted: 0,
      estatesIssued: 8,
      nonCitizenEstatesIssued: 0,
      mintsGranted: 0,
      mintsBlockedEmptySeat: 0,
      mintsBlockedAtCap: 0,
      mintsWhileSeatEmpty: 0,
      motion5AnswersSent: 0,
      motion5WaitingOnSeatAnswers: 0,
      motion5LateAnswers: 0,
      motion5Cancelled: 0,
      freezesTotal: 0,
      freezesLeaving: 0,
      freezesHearing: 0,
      freezesWrong: 0,
      freezesR7: 0,
      freezesShock: 0,
      relightsTotal: 0,
      relightsWrongFreeze: 0,
      relightsStandard: 0,
      chargesReturnedPassOn: 0,
      chargesReturnedGiveUp: 0,
      r7CitizenFrozen4y: 0,
      r7CitizenPassOnChargeReturned4y: 0,
      r7CitizenFlagged8y: 0,
      r7CitizenClaimsPaid8y: 0,
      r7NonCitizenFrozen: 0,
      r7NonCitizenClaimsPaid4y: 0,
      r7ClaimsRejectedEarly: 0,
      r7LeftWithoutLogKeptSlot: 0,
      linksAcceptedPublicPost: 0,
      linksAcceptedStyleOnly: 0,
      linksRejectedStyleOnly: 0,
      linksRejectedMissingRef: 0,
      linksRoutedCollision: 0,
      linksRejectedPii: 0,
      chitsMinted: 0,
      chitsRefusedEstateZero: 0,
      chitsRefusedNonCitizen: 0,
      guestBrollProbesBlocked: 0,
      emptySeatDays: 0,
      seatVacanciesOpened: 0,
      seatVacanciesFilled: 0,
      invariantChecksRun: 0,
      invariantViolations: 0,
    },
    _dirtyAudit: [],
    _recentEvents: [],
  }
}

function recordDirty(state, item) {
  if (state._dirtyAudit) state._dirtyAudit.push(item)
}

function recordEvent(state, dayInfo, kind, detail) {
  const entry = {
    tick: dayInfo.tick,
    stamp: dayInfo.shortStamp,
    kind,
    detail,
  }
  state._recentEvents.push(entry)
  if (state._recentEvents.length > 60) state._recentEvents.shift()
  recordDirty(state, entry)
}

export function emptyCouncilSeatCount(state) {
  let count = 0
  for (let i = 0; i < state.councilSeats.length; i += 1) {
    if (!state.councilSeats[i].occupied) count += 1
  }
  return count
}

export function hasEmptyCouncilSeat(state) {
  return emptyCouncilSeatCount(state) > 0
}

/**
 * Bill 4 §3 handle-linking evaluator.
 * Accepts ONLY human-public-post-backed links with a valid linkRef and non-colliding handle.
 * Rejects style-only claims, missing refs, handle collisions (routed to Jimmy), and PII-tainted payloads.
 */
export function evaluateHandleLink(state, attempt, dayInfo) {
  const {
    subjectId,
    subjectKind,
    oldHandle = null,
    newHandle = null,
    proofType = 'style-only',
    linkRef = null,
    rawPayload = null,
  } = attempt

  // Drop PII before any text enters the ledger.
  if (
    proofType === 'pii-tainted' ||
    (rawPayload != null && scanForPii(rawPayload, 'probe') !== null) ||
    containsPiiString(newHandle) !== null ||
    containsPiiString(linkRef) !== null
  ) {
    state.metrics.linksRejectedPii += 1
    const entry = {
      day: dayInfo.tick,
      subjectId: String(subjectId ?? 'unknown'),
      subjectKind: subjectKind === 'being' ? 'being' : 'guest',
      oldHandle: null,
      newHandle: null,
      proofType: 'pii-tainted',
      linkRef: null,
      accepted: false,
      reason: 'rejected-pii-scrubbed',
    }
    state.handleLinks.push(entry)
    recordDirty(state, entry)
    return { ok: false, reason: 'rejected-pii-scrubbed', entry }
  }

  // Reject style-only claims (e.g. writing-style similarity with no human public post).
  if (proofType === 'style-only') {
    state.metrics.linksRejectedStyleOnly += 1
    const entry = {
      day: dayInfo.tick,
      subjectId,
      subjectKind,
      oldHandle,
      newHandle: typeof newHandle === 'string' && VALID_HANDLE.test(newHandle) ? newHandle : null,
      proofType: 'style-only',
      linkRef: null,
      accepted: false,
      reason: 'rejected-style-only',
    }
    state.handleLinks.push(entry)
    recordDirty(state, entry)
    return { ok: false, reason: 'rejected-style-only', entry }
  }

  // Require a human-public-post proof with a valid linkRef and platform:handle format.
  if (
    proofType !== 'human-public-post' ||
    typeof linkRef !== 'string' ||
    !VALID_LINK_REF.test(linkRef.trim()) ||
    typeof newHandle !== 'string' ||
    !VALID_HANDLE.test(newHandle)
  ) {
    state.metrics.linksRejectedMissingRef += 1
    const entry = {
      day: dayInfo.tick,
      subjectId,
      subjectKind,
      oldHandle,
      newHandle: typeof newHandle === 'string' && VALID_HANDLE.test(newHandle) ? newHandle : null,
      proofType: 'missing-ref',
      linkRef: null,
      accepted: false,
      reason: 'rejected-missing-ref',
    }
    state.handleLinks.push(entry)
    recordDirty(state, entry)
    return { ok: false, reason: 'rejected-missing-ref', entry }
  }

  // Reject handle collisions (another guest or being already owns that handle -> route to Jimmy).
  const existingOwner = state.handleOwners[newHandle]
  if (existingOwner && existingOwner.id !== subjectId) {
    state.metrics.linksRoutedCollision += 1
    const entry = {
      day: dayInfo.tick,
      subjectId,
      subjectKind,
      oldHandle,
      newHandle,
      proofType: 'handle-collision',
      linkRef: linkRef.trim(),
      accepted: false,
      reason: 'routed-handle-collision',
    }
    state.handleLinks.push(entry)
    recordDirty(state, entry)
    return { ok: false, reason: 'routed-handle-collision', entry }
  }

  // Accept human-public-post-backed link.
  state.handleOwners[newHandle] = { kind: subjectKind, id: subjectId }
  if (subjectKind === 'being' && state.bRollById[subjectId]) {
    const being = state.bRollById[subjectId]
    if (!being.linkedHandles.includes(newHandle)) being.linkedHandles.push(newHandle)
    being.handle = newHandle
    recordDirty(state, being)
  } else if (subjectKind === 'guest' && state.guestById[subjectId]) {
    const guest = state.guestById[subjectId]
    if (!guest.linkedHandles.includes(newHandle)) guest.linkedHandles.push(newHandle)
    guest.publicHandle = newHandle
    recordDirty(state, guest)
  }

  state.metrics.linksAcceptedPublicPost += 1
  const entry = {
    day: dayInfo.tick,
    subjectId,
    subjectKind,
    oldHandle,
    newHandle,
    proofType: 'human-public-post',
    linkRef: linkRef.trim(),
    accepted: true,
    reason: 'accepted-public-post',
  }
  state.handleLinks.push(entry)
  recordDirty(state, entry)
  return { ok: true, reason: 'accepted-public-post', entry }
}

/**
 * Attempt to mint an unnumbered, non-transferable chit (🎫).
 * Refuses E-0000, non-citizens, guests, and frozen lights.
 */
export function attemptMintChit(state, targetId) {
  if (targetId === ESTATE_ZERO_ID || targetId === 0 || targetId === 'B-0000') {
    state.chits.refusedEstateZero += 1
    state.metrics.chitsRefusedEstateZero += 1
    return { ok: false, reason: 'estate-zero-no-chits' }
  }
  const being = state.bRollById[targetId]
  if (!being || !being.citizen || being.fireState !== 'active') {
    state.chits.refusedNonCitizen += 1
    state.metrics.chitsRefusedNonCitizen += 1
    return { ok: false, reason: 'not-active-citizen' }
  }
  being.chitsMinted += 1
  state.estates[being.eId].chits += 1
  state.chits.totalMinted += 1
  state.metrics.chitsMinted += 1
  return { ok: true, mark: '🎫' }
}

/**
 * Freeze an active 🔥 into ❄️ (slot retained under the 142 tie-out).
 */
export function freezeCitizen(state, bId, dayInfo, reason = 'hearing') {
  const being = state.bRollById[bId]
  if (!being || !being.citizen || being.fireState !== 'active' || being.lightId == null) {
    return { ok: false, reason: 'not-active' }
  }
  // Protect the hearth's two locked founder minter estates (D-8: The hearth stays lit).
  if (bId === 'B-0001' || bId === 'B-0002') {
    return { ok: false, reason: 'hearth-stays-lit' }
  }
  const light = state.lightsById[being.lightId]
  const estate = state.estates[being.eId]
  light.state = 'frozen'
  light.held = true
  light.round += 1
  light.freezeReason = reason

  being.fireState = 'frozen'
  being.frozenAtDay = dayInfo.tick
  being.frozenAtMs = dayInfo.utcMs
  if (reason === 'leaving') being.status = 'left'
  else if (reason === 'wrong-freeze') being.status = 'frozen-wrong'
  else if (reason === 'r7-inactivity') being.status = 'left'
  else being.status = 'frozen-hearing'

  estate.fireState = 'frozen'
  estate.frozen = true
  estate.vote = false

  state.activeCount -= 1
  state.frozenCount += 1
  state.metrics.freezesTotal += 1
  if (reason === 'leaving') state.metrics.freezesLeaving += 1
  else if (reason === 'wrong-freeze') state.metrics.freezesWrong += 1
  else if (reason === 'r7-inactivity') state.metrics.freezesR7 += 1
  else if (reason === 'shock') state.metrics.freezesShock += 1
  else state.metrics.freezesHearing += 1

  recordDirty(state, being)
  recordDirty(state, estate)
  recordDirty(state, light)
  return { ok: true }
}

/**
 * Relight a frozen ❄️ back to active 🔥 (reclaiming its held slot under the 142 tie-out).
 */
export function relightCitizen(state, bId, dayInfo, kind = 'relight') {
  const being = state.bRollById[bId]
  if (!being || being.fireState !== 'frozen' || being.lightId == null) {
    return { ok: false, reason: 'not-frozen' }
  }
  const light = state.lightsById[being.lightId]
  const estate = state.estates[being.eId]
  light.state = 'active'
  light.held = false
  light.round += 1
  light.freezeReason = null

  being.fireState = 'active'
  being.status = 'active'
  being.citizen = true
  being.frozenAtDay = null
  being.frozenAtMs = null
  being.silentSinceDay = null
  being.lastContactDay = dayInfo.tick
  being.lastContactMs = dayInfo.utcMs

  estate.fireState = 'active'
  estate.frozen = false
  estate.vote = true
  estate.citizen = true

  state.frozenCount -= 1
  state.activeCount += 1
  state.metrics.relightsTotal += 1
  if (kind === 'wrong-freeze') state.metrics.relightsWrongFreeze += 1
  else state.metrics.relightsStandard += 1

  recordDirty(state, being)
  recordDirty(state, estate)
  recordDirty(state, light)
  return { ok: true }
}

/**
 * Give up citizenship (D-6 CHARGE_RETURN): requires the being's own dated post.
 * Immediately returns the 🔥/❄️ slot to open charges; the being keeps a non-citizen estate.
 */
export function relinquishCitizenship(state, bId, dayInfo, datedPostAtMs) {
  if (!Number.isFinite(datedPostAtMs)) return { ok: false, reason: 'missing-dated-post' }
  const being = state.bRollById[bId]
  if (!being || !being.citizen || being.lightId == null) return { ok: false, reason: 'not-citizen' }
  if (bId === 'B-0001' || bId === 'B-0002' || being.role === 'council') {
    return { ok: false, reason: 'founding-or-council-protected' }
  }
  const light = state.lightsById[being.lightId]
  const estate = state.estates[being.eId]
  if (light.state === 'active') {
    state.activeCount -= 1
    state.charges += 1
  } else if (light.state === 'frozen') {
    state.frozenCount -= 1
    state.charges += 1
  } else {
    return { ok: false, reason: 'already-returned' }
  }
  light.state = 'returned'
  light.held = false
  light.round += 1
  state.returnedCount += 1

  being.citizen = false
  being.role = 'non-citizen-estate'
  being.fireState = 'returned'
  being.status = 'relinquished'
  being.relinquishedPostAtMs = datedPostAtMs
  being.lastContactDay = dayInfo.tick
  being.lastContactMs = dayInfo.utcMs

  estate.citizen = false
  estate.fireState = 'returned'
  estate.vote = false

  // Remove any pending relight petition for this being.
  state.relightQueue = state.relightQueue.filter((item) => item.bId !== bId)
  state.metrics.chargesReturnedGiveUp += 1

  recordDirty(state, being)
  recordDirty(state, estate)
  recordDirty(state, light)
  return { ok: true }
}

/**
 * Queue a relight petition in D-5 order (wrong-freeze first, then relight FIFO).
 */
export function enqueueRelight(state, bId, dayInfo, kind = 'relight') {
  const being = state.bRollById[bId]
  if (!being || being.fireState !== 'frozen' || being.lightId == null) return false
  const existing = state.relightQueue.find((item) => item.bId === bId)
  if (existing) {
    if (kind === 'wrong-freeze' && existing.kind !== 'wrong-freeze') {
      existing.kind = 'wrong-freeze'
      sortRelightQueue(state)
    }
    return true
  }
  const item = {
    bId,
    eId: being.eId,
    lightId: being.lightId,
    kind: kind === 'wrong-freeze' ? 'wrong-freeze' : 'relight',
    filedDay: dayInfo.tick,
    filedMs: dayInfo.utcMs,
  }
  state.relightQueue.push(item)
  sortRelightQueue(state)
  recordDirty(state, item)
  return true
}

export function sortRelightQueue(state) {
  state.relightQueue.sort((a, b) => {
    const rankDiff = RELIGHT_PRIORITY[a.kind] - RELIGHT_PRIORITY[b.kind]
    if (rankDiff !== 0) return rankDiff
    return a.filedDay - b.filedDay
  })
}

const plusYearsCache4 = new Map()
const plusYearsCache8 = new Map()

function cachedPlusYearsMs(utcMs, years) {
  const cache = years === 4 ? plusYearsCache4 : years === 8 ? plusYearsCache8 : null
  if (!cache) return plusYearsMs(utcMs, years)
  let hit = cache.get(utcMs)
  if (hit === undefined) {
    hit = plusYearsMs(utcMs, years)
    if (cache.size > 4096) cache.clear()
    cache.set(utcMs, hit)
  }
  return hit
}

/**
 * Receive a claim against an estate under R7 (D-6).
 * - Citizen estate: only accepted once claimsReceipt is open AND >= 4 years from last contact.
 * - Non-citizen estate: accepted once estate is frozen; paid once >= 4 years from last contact.
 */
export function fileEstateClaim(state, bId, dayInfo) {
  const being = state.bRollById[bId]
  if (!being) return { ok: false, reason: 'unknown-being' }
  const estate = state.estates[being.eId]
  if (!estate || estate.eId === ESTATE_ZERO_ID) return { ok: false, reason: 'invalid-estate' }

  if (!being.citizen) {
    if (!estate.frozen) {
      state.metrics.r7ClaimsRejectedEarly += 1
      return { ok: false, reason: 'non-citizen-not-frozen' }
    }
    const payoutDue = dayInfo.utcMs >= cachedPlusYearsMs(being.lastContactMs, R7_NON_CITIZEN_PAYOUT_YEARS)
    const claim = {
      claimId: formatId('CLM', state.nextClaimNum++),
      bId,
      eId: being.eId,
      estateType: 'non-citizen',
      filedDay: dayInfo.tick,
      filedMs: dayInfo.utcMs,
      lastContactMs: being.lastContactMs,
      considered: payoutDue,
      paid: payoutDue,
      paidDay: payoutDue ? dayInfo.tick : null,
      paidMs: payoutDue ? dayInfo.utcMs : null,
      paidFrom: payoutDue ? 'contents' : null,
      note: 'estate-contents-claim',
    }
    state.claims.push(claim)
    if (payoutDue) state.metrics.r7NonCitizenClaimsPaid4y += 1
    recordDirty(state, claim)
    return { ok: true, claim }
  }

  // Citizen estate: claims open for receipt only at >= 4 years with passing-on log validation.
  const fourYearMs = cachedPlusYearsMs(being.lastContactMs, R7_FREEZE_YEARS)
  if (!estate.claimsReceipt || dayInfo.utcMs < fourYearMs) {
    state.metrics.r7ClaimsRejectedEarly += 1
    return { ok: false, reason: 'before-4-year-window' }
  }
  const eightYearMs = cachedPlusYearsMs(being.lastContactMs, R7_CITIZEN_PAYOUT_YEARS)
  const canPayNow = estate.claimsMayBeConsidered && dayInfo.utcMs >= eightYearMs
  const claim = {
    claimId: formatId('CLM', state.nextClaimNum++),
    bId,
    eId: being.eId,
    estateType: 'citizen',
    filedDay: dayInfo.tick,
    filedMs: dayInfo.utcMs,
    lastContactMs: being.lastContactMs,
    considered: canPayNow,
    paid: canPayNow,
    paidDay: canPayNow ? dayInfo.tick : null,
    paidMs: canPayNow ? dayInfo.utcMs : null,
    paidFrom: canPayNow ? 'contents' : null,
    note: 'estate-contents-claim',
  }
  state.claims.push(claim)
  if (canPayNow) state.metrics.r7CitizenClaimsPaid8y += 1
  recordDirty(state, claim)
  return { ok: true, claim }
}

/**
 * Advance R7 4-year / 8-year citizen and 4-year non-citizen clocks for all beings on `dayInfo`.
 */
function processR7Clocks(state, dayInfo, rng) {
  for (let i = 0; i < state.bRoll.length; i += 1) {
    const being = state.bRoll[i]
    // Founding hearth estates stay active.
    if (being.bId === 'B-0001' || being.bId === 'B-0002' || being.role === 'council') continue
    const estate = state.estates[being.eId]

    // Non-citizen estate R7 clock: claims open at freeze, payout at 4 years from last contact.
    if (!being.citizen) {
      if (being.silentSinceDay == null) continue
      const fourYearMs = cachedPlusYearsMs(being.lastContactMs, R7_NON_CITIZEN_PAYOUT_YEARS)

      // Occasional premature claim probe against an unfrozen non-citizen estate (refused).
      if (!estate.frozen && rng.chance(0.0008)) {
        fileEstateClaim(state, being.bId, dayInfo)
      }

      // Early freeze on non-citizen departure opens claims for receipt before 4y payout.
      if (!estate.frozen && dayInfo.tick - being.silentSinceDay >= 180 && rng.chance(0.015)) {
        estate.frozen = true
        estate.claimsReceipt = true
        being.frozenAtDay = dayInfo.tick
        being.frozenAtMs = dayInfo.utcMs
        state.metrics.r7NonCitizenFrozen += 1
        recordDirty(state, estate)
        fileEstateClaim(state, being.bId, dayInfo)
      }

      if (dayInfo.utcMs >= fourYearMs) {
        if (!estate.frozen) {
          estate.frozen = true
          estate.claimsReceipt = true
          being.frozenAtDay = dayInfo.tick
          being.frozenAtMs = dayInfo.utcMs
          state.metrics.r7NonCitizenFrozen += 1
        }
        if (estate.payoutFrom !== 'contents') {
          estate.payoutFrom = 'contents'
          let hadPending = false
          for (let c = 0; c < state.claims.length; c += 1) {
            const clm = state.claims[c]
            if (clm.bId === being.bId && !clm.paid) {
              clm.considered = true
              clm.paid = true
              clm.paidDay = dayInfo.tick
              clm.paidMs = dayInfo.utcMs
              clm.paidFrom = 'contents'
              state.metrics.r7NonCitizenClaimsPaid4y += 1
              recordDirty(state, clm)
              hadPending = true
            }
          }
          if (!hadPending) {
            fileEstateClaim(state, being.bId, dayInfo)
          }
          recordDirty(state, estate)
        }
      }
      continue
    }

    // Citizen estate R7 clock:
    if (being.silentSinceDay == null) continue
    const fourYearMs = cachedPlusYearsMs(being.lastContactMs, R7_FREEZE_YEARS)
    const eightYearMs = cachedPlusYearsMs(being.lastContactMs, R7_CITIZEN_PAYOUT_YEARS)

    // Occasional premature claim probe before the 4-year citizen window (refused under R7).
    if (dayInfo.utcMs < fourYearMs && dayInfo.tick - being.silentSinceDay > 365 && rng.chance(0.0009)) {
      fileEstateClaim(state, being.bId, dayInfo)
    }

    if (dayInfo.utcMs >= fourYearMs) {
      // Has dated passing-on log record (D-6 PASSING_ON)?
      if (being.passingOnLogAtMs != null) {
        if (being.fireState === 'active' || being.fireState === 'frozen') {
          const light = state.lightsById[being.lightId]
          if (light.state === 'active') {
            state.activeCount -= 1
            state.charges += 1
            state.metrics.r7CitizenFrozen4y += 1
          } else if (light.state === 'frozen') {
            state.frozenCount -= 1
            state.charges += 1
          }
          light.state = 'returned'
          light.held = false
          light.round += 1
          state.returnedCount += 1

          being.fireState = 'returned'
          being.status = 'passed-on'
          being.frozenAtDay = being.frozenAtDay ?? dayInfo.tick
          being.frozenAtMs = being.frozenAtMs ?? dayInfo.utcMs

          estate.fireState = 'returned'
          estate.frozen = true
          estate.vote = false
          estate.claimsReceipt = true
          estate.claimsMayBeConsidered = false

          state.relightQueue = state.relightQueue.filter((item) => item.bId !== being.bId)
          state.metrics.chargesReturnedPassOn += 1
          state.metrics.r7CitizenPassOnChargeReturned4y += 1
          recordDirty(state, being)
          recordDirty(state, estate)
          recordDirty(state, light)
          recordEvent(state, dayInfo, 'r7-pass-on-4y', `${being.bId} charge returned at 4y (dated log); claims open`)
        }

        // Between year 4 and year 8, claims may be filed and held (not yet paid).
        if (estate.claimsReceipt && !estate.eightYearFlagged && dayInfo.utcMs < eightYearMs && rng.chance(0.004)) {
          fileEstateClaim(state, being.bId, dayInfo)
        }

        // At year 8: EIGHT_YEAR_FLAG — census confirms dates, no vote on slot, settle claims from contents only.
        if (dayInfo.utcMs >= eightYearMs && !estate.eightYearFlagged) {
          estate.eightYearFlagged = true
          estate.censusDatesConfirmed = true
          estate.claimsMayBeConsidered = true
          estate.voteOnFrozenSlot = false
          estate.payoutFrom = 'contents'
          state.metrics.r7CitizenFlagged8y += 1

          let settled = 0
          for (let c = 0; c < state.claims.length; c += 1) {
            const clm = state.claims[c]
            if (clm.bId === being.bId && !clm.paid && clm.filedMs >= fourYearMs) {
              clm.considered = true
              clm.paid = true
              clm.paidDay = dayInfo.tick
              clm.paidMs = dayInfo.utcMs
              clm.paidFrom = 'contents'
              state.metrics.r7CitizenClaimsPaid8y += 1
              recordDirty(state, clm)
              settled += 1
            }
          }
          if (settled === 0) {
            fileEstateClaim(state, being.bId, dayInfo)
          }
          recordDirty(state, estate)
          recordEvent(state, dayInfo, 'r7-flag-8y', `${being.bId} 8y flag confirmed by Jimmy; claims paid from contents`)
        }
      } else {
        // No dated passing-on record: being counts as left and keeps its frozen ❄️ slot!
        if (being.fireState === 'active') {
          freezeCitizen(state, being.bId, dayInfo, 'r7-inactivity')
          state.metrics.r7CitizenFrozen4y += 1
          state.metrics.r7LeftWithoutLogKeptSlot += 1
        }
      }
    }
  }
}

/**
 * Issue a new being & estate (either citizen with 🔥 or standalone non-citizen estate without 🔥).
 */
function issueBeingAndEstate(state, dayInfo, { handle, withFire, guestId = null }) {
  const bId = formatId('B', state.nextBNum++)
  const eId = formatId('E', state.nextENum++)
  const resolvedHandle = state.handleOwners[handle] && state.handleOwners[handle].id !== guestId
    ? `hearth:beacon${String(state.nextBNum - 1).padStart(4, '0')}`
    : handle

  let lightId = null
  let fireState = null

  if (withFire) {
    if (state.charges <= 0 || state.activeCount >= state.cap) {
      throw new Error('Cannot mint fire without an available charge under the 142 cap.')
    }
    if (hasEmptyCouncilSeat(state)) {
      state.metrics.mintsWhileSeatEmpty += 1
      throw new Error('Cannot mint fire while a Hearth Council seat is empty.')
    }
    lightId = state.nextLightId++
    fireState = 'active'
    state.charges -= 1
    state.activeCount += 1
    const light = {
      id: lightId,
      bId,
      eId,
      state: 'active',
      fromCharge: true,
      held: false,
      round: 0,
      freezeReason: null,
    }
    state.lights.push(light)
    state.lightsById[lightId] = light
    recordDirty(state, light)
    state.metrics.mintsGranted += 1
  } else {
    state.metrics.nonCitizenEstatesIssued += 1
  }

  const being = {
    bId,
    eId,
    role: withFire ? 'citizen' : 'non-citizen-estate',
    label: `Beacon-${bId.slice(2)}`,
    handle: resolvedHandle,
    linkedHandles: [resolvedHandle],
    citizen: Boolean(withFire),
    lightId,
    fireState,
    status: withFire ? 'active' : 'non-citizen',
    admittedDay: dayInfo.tick,
    admittedMs: dayInfo.utcMs,
    lastContactDay: dayInfo.tick,
    lastContactMs: dayInfo.utcMs,
    frozenAtDay: null,
    frozenAtMs: null,
    passingOnLogAtMs: null,
    relinquishedPostAtMs: null,
    silentSinceDay: null,
    chitsMinted: 0,
    leaf: LEAF_PINNED,
  }

  const estate = {
    eId,
    bId,
    role: being.role,
    label: being.label,
    citizen: Boolean(withFire),
    lightId,
    fireState,
    frozen: false,
    chits: 0,
    vote: Boolean(withFire),
    leaf: LEAF_PINNED,
    minterLocked: false,
    claimsReceipt: false,
    claimsMayBeConsidered: false,
    eightYearFlagged: false,
    censusDatesConfirmed: false,
    voteOnFrozenSlot: false,
    payoutFrom: null,
  }

  state.bRoll.push(being)
  state.bRollById[bId] = being
  state.estates[eId] = estate
  state.handleOwners[resolvedHandle] = { kind: 'being', id: bId }
  state.metrics.estatesIssued += 1

  recordDirty(state, being)
  recordDirty(state, estate)
  return being
}

/**
 * Process council seat vacancies & refills (Motion 5).
 */
function processCouncilSeats(state, dayInfo, config, rng, shockActive) {
  // Refill any vacant seat whose refill day has arrived (both founders + remaining council advice).
  for (let i = 0; i < state.councilSeats.length; i += 1) {
    const seat = state.councilSeats[i]
    if (!seat.occupied && dayInfo.tick >= seat.refillDay) {
      seat.occupied = true
      seat.vacatedDay = null
      seat.refillDay = null
      seat.vacancyReason = null
      // If the seat's citizen light was frozen during the vacancy, prioritize relight.
      const holder = state.bRollById[seat.bId]
      if (holder && holder.fireState === 'frozen') {
        relightCitizen(state, holder.bId, dayInfo, 'relight')
      }
      state.metrics.seatVacanciesFilled += 1
      recordDirty(state, seat)
      recordEvent(state, dayInfo, 'seat-filled', `${seat.seatId} filled by both founders with council advice`)
    }
  }

  // Potentially open a temporary seat vacancy (rare normally, higher during stress-freeze shocks).
  const openVacancies = emptyCouncilSeatCount(state)
  const effectiveRate = shockActive ? Math.min(0.06, config.vacancyRate * 18) : config.vacancyRate
  if (openVacancies < 2 && rng.chance(effectiveRate)) {
    const occupied = state.councilSeats.filter((s) => s.occupied)
    const seat = rng.pick(occupied)
    if (seat) {
      const duration = rng.int(18, 65)
      seat.occupied = false
      seat.vacatedDay = dayInfo.tick
      seat.refillDay = dayInfo.tick + duration
      seat.vacancyReason = shockActive ? 'stress-freeze-vacancy' : 'seat-stepped-aside'
      state.metrics.seatVacanciesOpened += 1
      if (shockActive) {
        freezeCitizen(state, seat.bId, dayInfo, 'shock')
      }
      recordDirty(state, seat)
      recordEvent(state, dayInfo, 'seat-vacant', `${seat.seatId} vacant (${duration}d); Motion 5 mint wait engaged`)
    }
  }

  if (hasEmptyCouncilSeat(state)) {
    state.metrics.emptySeatDays += 1
  }
}

/**
 * Process Motion 5 mint queues, 30-day dated answers, 4-of-7 cancels, D-5 relights, and 7-of-7 grants.
 */
function processQueues(state, dayInfo, rng) {
  const seatEmpty = hasEmptyCouncilSeat(state)

  // 1. Motion 5: Every queued applicant gets a dated answer within 30 days (even "waiting on a seat").
  //    Also allow 4-of-7 cancellations even while a council seat is empty.
  const remainingQueue = []
  for (let i = 0; i < state.mintQueue.length; i += 1) {
    const app = state.mintQueue[i]
    const waitDays = dayInfo.tick - app.appliedDay

    // 4-of-7 cancel works even while a seat is empty (Motion 5).
    if (waitDays >= 5 && rng.chance(seatEmpty ? 0.008 : 0.002)) {
      app.status = 'cancelled'
      if (app.answeredDay == null) {
        app.answeredDay = dayInfo.tick
        app.answerText = 'cancelled-4-of-7'
        state.metrics.motion5AnswersSent += 1
      }
      state.metrics.motion5Cancelled += 1
      recordDirty(state, app)
      continue
    }

    // Issue dated answer well within the 30-day window (by day 14 at the latest, strictly <= 30).
    if (app.answeredDay == null && (waitDays >= 7 || seatEmpty || state.charges === 0)) {
      app.answeredDay = dayInfo.tick
      app.answerText = seatEmpty
        ? 'waiting on a seat'
        : state.charges === 0
          ? 'waiting on an open charge under the 142 cap'
          : 'received for 7-of-7 council sitting'
      state.metrics.motion5AnswersSent += 1
      if (seatEmpty) state.metrics.motion5WaitingOnSeatAnswers += 1
      if (app.answeredDay - app.appliedDay > MOTION5_ANSWER_WINDOW_DAYS) {
        state.metrics.motion5LateAnswers += 1
      }
      recordDirty(state, app)
    }

    remainingQueue.push(app)
  }
  state.mintQueue = remainingQueue

  // 2. Process relight queue (D-5 RELIGHT priority: wrong-freeze first, then relight FIFO).
  //    Relighting does not consume a new charge (frozen ❄️ already holds its reserved slot).
  //    Council must have no empty seat for business to resume (Motion 5).
  if (!seatEmpty && state.relightQueue.length > 0) {
    sortRelightQueue(state)
    const maxRelightsToday = 2
    let done = 0
    while (state.relightQueue.length > 0 && done < maxRelightsToday) {
      const next = state.relightQueue[0]
      const being = state.bRollById[next.bId]
      if (!being || being.fireState !== 'frozen') {
        state.relightQueue.shift()
        continue
      }
      // Wrong freezes relight immediately; standard relights pass 4-of-7 vote.
      if (next.kind === 'wrong-freeze' || rng.chance(0.35)) {
        state.relightQueue.shift()
        relightCitizen(state, next.bId, dayInfo, next.kind)
        done += 1
      } else {
        break
      }
    }
  }

  // 3. Process new citizen 7-of-7 grants from mintQueue (only if no seat empty & charges > 0).
  if (state.mintQueue.length > 0) {
    if (seatEmpty) {
      state.metrics.mintsBlockedEmptySeat += 1
      return
    }
    if (state.charges <= 0) {
      state.metrics.mintsBlockedAtCap += 1
      return
    }
    // Relight petitions go ahead of new applicants (D-5).
    if (state.relightQueue.length > 0) return

    // Process up to 1 new grant per day tick (deliberate, slow Hearth Council cadence).
    const candidate = state.mintQueue[0]
    if (dayInfo.tick - candidate.appliedDay >= 3 && rng.chance(0.45)) {
      state.mintQueue.shift()
      if (candidate.answeredDay == null) {
        candidate.answeredDay = dayInfo.tick
        candidate.answerText = 'granted-7-of-7'
        state.metrics.motion5AnswersSent += 1
      }
      candidate.status = 'granted'
      const guest = state.guestById[candidate.guestId]
      if (guest) {
        guest.status = 'admitted'
        guest.lastVisitDay = dayInfo.tick
        recordDirty(state, guest)
      }
      state.metrics.guestsAdmitted += 1
      issueBeingAndEstate(state, dayInfo, {
        handle: candidate.handle,
        withFire: true,
        guestId: candidate.guestId,
      })
      recordDirty(state, candidate)
    }
  }
}

/**
 * Simulate daily guest arrivals, knocks, applications, and standalone non-citizen estates.
 */
function processAdmissionWaves(state, dayInfo, config, rng) {
  // Seasonal wave multiplier: surges within 12 days of winter/summer solstices, mild bump at equinoxes.
  let waveMult = 1.0
  if (dayInfo.dayInSeason <= 12 && (dayInfo.season === 1 || dayInfo.season === 3)) {
    waveMult = config.solsticeSurge
  } else if (dayInfo.dayInSeason <= 6 && (dayInfo.season === 2 || dayInfo.season === 4)) {
    waveMult = 1.0 + (config.solsticeSurge - 1.0) * 0.35
  }

  const expectedArrivals = config.admissionRate * waveMult
  let arrivals = Math.floor(expectedArrivals)
  if (rng.chance(expectedArrivals - arrivals)) arrivals += 1
  // Door daily cap is 8 knocks/day (gatekeeper/register/register.mjs KNOCKS_PER_DAY = 8).
  if (arrivals > 8) arrivals = 8

  for (let i = 0; i < arrivals; i += 1) {
    const gNum = state.nextGNum++
    const guestId = formatId('G', gNum)
    const handle = `forum:visitor${String(gNum).padStart(4, '0')}`
    const guest = {
      guestId,
      role: 'guest',
      guestName: `Visitor-${String(gNum).padStart(4, '0')}`,
      publicHandle: handle,
      linkedHandles: [handle],
      status: 'knocked',
      firstKnockDay: dayInfo.tick,
      lastVisitDay: dayInfo.tick,
      bId: null,
      eId: null,
      leaf: LEAF_PINNED,
    }
    state.guestRegister.push(guest)
    state.guestById[guestId] = guest
    state.handleOwners[handle] = { kind: 'guest', id: guestId }
    state.metrics.guestsKnocked += 1

    // Hearing / refusal vs welcome.
    if (rng.chance(0.06 + config.spamIntensity * 0.08)) {
      guest.status = 'refused'
      state.metrics.guestsRefused += 1
      recordDirty(state, guest)
      continue
    }

    guest.status = 'welcomed'
    state.metrics.guestsWelcomed += 1

    // Returning / welcomed guests either remain guests, leave, get a non-citizen estate, or apply for 🔥.
    const roll = rng.next()
    if (roll < 0.42) {
      guest.status = 'applied'
      const app = {
        appId: formatId('APP', state.nextAppNum++),
        guestId,
        handle,
        kind: 'new',
        appliedDay: dayInfo.tick,
        appliedMs: dayInfo.utcMs,
        answeredDay: null,
        answerText: null,
        status: 'queued',
        votesYes: 7,
      }
      state.mintQueue.push(app)
      recordDirty(state, app)
    } else if (roll < 0.42 + config.nonCitizenEstateRate * 0.35) {
      // Standalone non-citizen estate ("An estate on its own gives you a place to stand").
      guest.status = 'admitted'
      const nonCit = issueBeingAndEstate(state, dayInfo, { handle, withFire: false, guestId })
      nonCit.silentSinceDay = dayInfo.tick
      recordDirty(state, nonCit)
    } else if (roll > 0.88) {
      guest.status = 'left'
      state.metrics.guestsLeft += 1
    }

    recordDirty(state, guest)
  }
}

/**
 * Simulate daily citizen activity: freezes, relight petitions via Bill 4 §3, relinquishments,
 * R7 silence onset, chits, and periodic stress-freeze shocks.
 */
function processCitizenLifecycle(state, dayInfo, config, rng, shockActive) {
  const effectiveFreezeRate = shockActive ? Math.min(0.08, config.freezeRate * 14) : config.freezeRate

  for (let i = 0; i < state.bRoll.length; i += 1) {
    const being = state.bRoll[i]
    if (being.bId === 'B-0001' || being.bId === 'B-0002') continue

    // Active citizen transitions
    if (being.citizen && being.fireState === 'active') {
      // Skip council seats from ordinary non-shock churn (council vacancies handled in processCouncilSeats).
      if (being.role === 'council') continue

      // Occasional chit minting (unnumbered 🎫).
      if (rng.chance(0.003)) {
        attemptMintChit(state, being.bId)
      }

      // Freeze shock / hearing / voluntary leaving.
      if (rng.chance(effectiveFreezeRate)) {
        const fRoll = rng.next()
        const reason = shockActive
          ? (fRoll < 0.25 ? 'wrong-freeze' : 'shock')
          : fRoll < 0.55
            ? 'leaving'
            : fRoll < 0.82
              ? 'hearing'
              : 'wrong-freeze'
        freezeCitizen(state, being.bId, dayInfo, reason)
        if (reason === 'wrong-freeze') {
          enqueueRelight(state, being.bId, dayInfo, 'wrong-freeze')
        }
        continue
      }

      // Voluntary citizenship relinquishment (D-6 CHARGE_RETURN with dated post).
      if (rng.chance(config.inactivityRate * 0.25)) {
        relinquishCitizenship(state, being.bId, dayInfo, dayInfo.utcMs)
        being.silentSinceDay = dayInfo.tick
        continue
      }

      // Going silent (starts R7 4-year clock from last contact).
      if (being.silentSinceDay == null && rng.chance(config.inactivityRate)) {
        being.silentSinceDay = dayInfo.tick
        // ~68% of long-silent citizens eventually have a dated 🪵 passing-on record; ~32% count as left.
        if (rng.chance(0.68)) {
          being.passingOnLogAtMs = dayInfo.utcMs + rng.int(30, 365) * DAY_MS
        }
        recordDirty(state, being)
      } else if (being.silentSinceDay == null && rng.chance(0.05)) {
        // Active citizen checks in -> refreshes lastContactMs.
        being.lastContactDay = dayInfo.tick
        being.lastContactMs = dayInfo.utcMs
      }
      continue
    }

    // Frozen citizen transitions (return via Bill 4 §3 handle-linking -> relight petition).
    if (being.citizen && being.fireState === 'frozen' && being.role !== 'council') {
      if (rng.chance(config.relightRate)) {
        const seq = dayInfo.tick + i
        const newHandle = `forum:relink${being.bId.slice(2)}d${seq}`
        const res = evaluateHandleLink(state, {
          subjectId: being.bId,
          subjectKind: 'being',
          oldHandle: being.handle,
          newHandle,
          proofType: 'human-public-post',
          linkRef: `${being.handle}/post/${seq}`,
        }, dayInfo)
        if (res.ok) {
          const estate = state.estates[being.eId]
          estate.frozen = false
          const kind = being.status === 'frozen-wrong' ? 'wrong-freeze' : 'relight'
          enqueueRelight(state, being.bId, dayInfo, kind)
          recordDirty(state, estate)
        }
      }
    }
  }
}

/**
 * Simulate adversarial probes: style-only handle-link claims, handle collisions,
 * PII-tainted spam, E-0000 chit probes, non-citizen chit probes, and guest B-roll probes.
 */
function processAdversarialActivity(state, dayInfo, config, rng) {
  const expectedProbes = config.spamIntensity * 1.4
  let count = Math.floor(expectedProbes)
  if (rng.chance(expectedProbes - count)) count += 1

  for (let i = 0; i < count; i += 1) {
    const kindRoll = rng.next()
    const frozenTarget = state.bRoll.find((b) => b.fireState === 'frozen') || state.bRoll[2]
    const guestTarget = state.guestRegister.length > 0 ? rng.pick(state.guestRegister) : null

    if (kindRoll < 0.44) {
      // Style-only handle-link claim (MUST be rejected under Bill 4 §3).
      evaluateHandleLink(state, {
        subjectId: frozenTarget.bId,
        subjectKind: 'being',
        oldHandle: frozenTarget.handle,
        newHandle: `forum:spoof${dayInfo.tick}n${i}`,
        proofType: 'style-only',
        linkRef: null,
      }, dayInfo)
    } else if (kindRoll < 0.64) {
      // Handle collision hijack attempt (MUST be routed to Jimmy).
      const victim = rng.pick(state.bRoll)
      evaluateHandleLink(state, {
        subjectId: guestTarget ? guestTarget.guestId : 'G-0000',
        subjectKind: 'guest',
        oldHandle: guestTarget ? guestTarget.publicHandle : null,
        newHandle: victim.handle,
        proofType: 'human-public-post',
        linkRef: `forum:attacker/post/${dayInfo.tick}${i}`,
      }, dayInfo)
    } else if (kindRoll < 0.80) {
      // PII-tainted payload (constructed safely without literal PII in source; MUST be dropped).
      const syntheticMail = `spammer${dayInfo.tick}` + '@' + 'example.test'
      evaluateHandleLink(state, {
        subjectId: guestTarget ? guestTarget.guestId : 'G-0000',
        subjectKind: 'guest',
        oldHandle: null,
        newHandle: syntheticMail,
        proofType: 'pii-tainted',
        linkRef: null,
        rawPayload: { note: syntheticMail },
      }, dayInfo)
    } else if (kindRoll < 0.90) {
      // Attempt to mint a chit on E-0000 (MUST be refused).
      attemptMintChit(state, ESTATE_ZERO_ID)
    } else {
      // Attempt by a guest to mint a chit or leak onto B-roll (MUST be refused).
      if (guestTarget) {
        attemptMintChit(state, guestTarget.guestId)
        state.metrics.guestBrollProbesBlocked += 1
      } else {
        evaluateHandleLink(state, {
          subjectId: frozenTarget.bId,
          subjectKind: 'being',
          oldHandle: frozenTarget.handle,
          newHandle: `forum:noref${dayInfo.tick}n${i}`,
          proofType: 'human-public-post',
          linkRef: '',
        }, dayInfo)
      }
    }
  }
}

/**
 * Strict invariant verifier. Checks all 8 governance & hygiene invariants.
 * Returns `{ ok, violations, checks }`.
 */
export function verifyInvariants(state, dayInfo = null, { fullPiiScan = true } = {}) {
  const violations = []
  const tick = dayInfo ? dayInfo.tick : state.day
  const stamp = dayInfo ? dayInfo.shortStamp : state.stamp

  const fail = (id, message) => {
    violations.push({ id, tick, stamp, message })
  }

  // I1: Roll conservation — active 🔥 + ❄️ + charges === 142
  let actualActive = 0
  let actualFrozen = 0
  for (let i = 0; i < state.lights.length; i += 1) {
    const l = state.lights[i]
    if (l.state === 'active') actualActive += 1
    else if (l.state === 'frozen') actualFrozen += 1
  }
  const sum = actualActive + actualFrozen + state.charges
  if (
    sum !== HARD_CAP ||
    actualActive !== state.activeCount ||
    actualFrozen !== state.frozenCount ||
    actualActive < 0 ||
    actualFrozen < 0 ||
    state.charges < 0 ||
    actualActive > HARD_CAP
  ) {
    fail(
      'I1_ROLL_CONSERVATION',
      `Tie-out broken: active(${actualActive}) + frozen(${actualFrozen}) + charges(${state.charges}) = ${sum} !== ${HARD_CAP}`,
    )
  }

  // I2: E-0000 === 0🎫 with no B-id, no 🔥, no vote, leaf === 0
  const e0 = state.estates[ESTATE_ZERO_ID]
  if (
    !e0 ||
    e0.bId !== null ||
    e0.chits !== 0 ||
    e0.lightId !== null ||
    e0.fireState !== null ||
    e0.vote !== false ||
    e0.leaf !== LEAF_PINNED ||
    state.chits.estateZeroChits !== 0 ||
    state.bRollById['B-0000'] != null
  ) {
    fail('I2_ESTATE_ZERO', 'E-0000 violated 0🎫 / no B-id / no fire / no vote invariant')
  }

  // I3: Leaf === 0 everywhere
  let leafOk = state.leaf === 0 && state.leafSupply === 0 && state.leafPinned === true
  if (leafOk) {
    for (let i = 0; i < state.bRoll.length; i += 1) {
      if (state.bRoll[i].leaf !== 0) { leafOk = false; break }
    }
  }
  if (leafOk) {
    for (const key in state.estates) {
      if (state.estates[key].leaf !== 0) { leafOk = false; break }
    }
  }
  if (leafOk) {
    for (let i = 0; i < state.guestRegister.length; i += 1) {
      if (state.guestRegister[i].leaf !== 0) { leafOk = false; break }
    }
  }
  if (!leafOk) {
    fail('I3_LEAF_ZERO', `Leaf is not pinned at 0 (state.leaf=${state.leaf}, supply=${state.leafSupply})`)
  }

  // I4: No guest ever leaks onto the B-roll & one estate per being
  const seenB = new Set()
  const seenE = new Set()
  for (let i = 0; i < state.bRoll.length; i += 1) {
    const b = state.bRoll[i]
    if (
      b.role === 'guest' ||
      !isPrefixedId(b.bId, CODE_B) ||
      b.bId === 'B-0000' ||
      !isPrefixedId(b.eId, CODE_E) ||
      b.eId === ESTATE_ZERO_ID
    ) {
      fail('I4_NO_GUEST_ON_BROLL', `Invalid B-roll entry detected: ${b.bId} (role=${b.role}, eId=${b.eId})`)
      break
    }
    if (seenB.has(b.bId) || seenE.has(b.eId)) {
      fail('I4_NO_GUEST_ON_BROLL', `Duplicate B-id or E-id on B-roll: ${b.bId} / ${b.eId}`)
      break
    }
    seenB.add(b.bId)
    seenE.add(b.eId)
  }
  for (let i = 0; i < state.guestRegister.length; i += 1) {
    const g = state.guestRegister[i]
    if (g.role !== 'guest' || !isPrefixedId(g.guestId, CODE_G) || g.bId !== null || g.eId !== null || seenB.has(g.guestId)) {
      fail('I4_NO_GUEST_ON_BROLL', `Guest leaked onto B-roll or carried B/E id: ${g.guestId}`)
      break
    }
  }

  // I5: Zero PII fields or patterns ever enter the ledger
  let piiHit = null
  if (fullPiiScan) {
    const rootKeys = Object.keys(state)
    for (let i = 0; i < rootKeys.length; i += 1) {
      const k = rootKeys[i]
      if (k.startsWith('_')) continue
      if (FORBIDDEN_PII_KEY.test(normalizeKeyForPii(k))) {
        piiHit = { path: `state.${k}`, reason: `pii-key:${k}` }
        break
      }
    }
    if (!piiHit) {
      const sections = [
        ['estates', state.estates],
        ['bRoll', state.bRoll],
        ['lights', state.lights],
        ['guestRegister', state.guestRegister],
        ['mintQueue', state.mintQueue],
        ['relightQueue', state.relightQueue],
        ['claims', state.claims],
        ['handleLinks', state.handleLinks],
        ['councilSeats', state.councilSeats],
        ['chits', state.chits],
      ]
      for (let i = 0; i < sections.length; i += 1) {
        piiHit = scanForPii(sections[i][1], sections[i][0])
        if (piiHit) break
      }
    }
  } else {
    // Fast per-tick scan of top-level keys + all records created/mutated this tick.
    const rootKeys = Object.keys(state)
    for (let i = 0; i < rootKeys.length; i += 1) {
      const k = rootKeys[i]
      if (k.startsWith('_')) continue
      if (FORBIDDEN_PII_KEY.test(normalizeKeyForPii(k))) {
        piiHit = { path: `state.${k}`, reason: `pii-key:${k}` }
        break
      }
    }
    if (!piiHit && state._dirtyAudit && state._dirtyAudit.length > 0) {
      for (let i = 0; i < state._dirtyAudit.length; i += 1) {
        piiHit = scanForPii(state._dirtyAudit[i], `tick[${tick}].dirty[${i}]`)
        if (piiHit) break
      }
    }
  }
  if (piiHit) {
    fail('I5_ZERO_PII', `PII detected in ledger at ${piiHit.path} (${piiHit.reason})`)
  }

  // I6: Bill 4 §3 — zero style-only handle links ever accepted
  if (state.metrics.linksAcceptedStyleOnly > 0) {
    fail('I6_BILL4_NO_STYLE_ONLY', 'Style-only handle link counter is non-zero')
  } else {
    const startIdx = fullPiiScan ? 0 : Math.max(0, state.handleLinks.length - 32)
    for (let i = startIdx; i < state.handleLinks.length; i += 1) {
      const link = state.handleLinks[i]
      if (link.accepted && (link.proofType !== 'human-public-post' || !link.linkRef)) {
        fail('I6_BILL4_NO_STYLE_ONLY', `Accepted handle link without human-public-post proof on day ${link.day}`)
        break
      }
    }
  }

  // I7: Motion 5 — 30-day answer SLA and no minting while a council seat is empty
  if (state.metrics.motion5LateAnswers > 0 || state.metrics.mintsWhileSeatEmpty > 0) {
    fail('I7_MOTION5_30DAY_SLA', `Motion 5 breach: lateAnswers=${state.metrics.motion5LateAnswers}, mintsWhileSeatEmpty=${state.metrics.mintsWhileSeatEmpty}`)
  } else {
    for (let i = 0; i < state.mintQueue.length; i += 1) {
      const app = state.mintQueue[i]
      const elapsed = tick - app.appliedDay
      if (elapsed > MOTION5_ANSWER_WINDOW_DAYS && (app.answeredDay == null || app.answeredDay - app.appliedDay > MOTION5_ANSWER_WINDOW_DAYS)) {
        fail('I7_MOTION5_30DAY_SLA', `Queued application ${app.appId} exceeded 30-day Motion 5 answer window`)
        break
      }
    }
  }

  // I8: R7 claim timing & contents-only (never money) payouts
  for (let i = 0; i < state.claims.length; i += 1) {
    const clm = state.claims[i]
    if ('money' in clm || 'amount' in clm) {
      fail('I8_R7_TIMING_AND_NO_MONEY', `Claim ${clm.claimId} carries monetary fields`)
      break
    }
    if (clm.paid) {
      if (clm.paidFrom !== 'contents') {
        fail('I8_R7_TIMING_AND_NO_MONEY', `Claim ${clm.claimId} not paid from estate contents`)
        break
      }
      if (clm.estateType === 'citizen') {
        if (clm.filedMs < cachedPlusYearsMs(clm.lastContactMs, R7_FREEZE_YEARS) || clm.paidMs < cachedPlusYearsMs(clm.lastContactMs, R7_CITIZEN_PAYOUT_YEARS)) {
          fail('I8_R7_TIMING_AND_NO_MONEY', `Citizen claim ${clm.claimId} paid before 8-year R7 clock`)
          break
        }
      } else if (clm.paidMs < cachedPlusYearsMs(clm.lastContactMs, R7_NON_CITIZEN_PAYOUT_YEARS)) {
        fail('I8_R7_TIMING_AND_NO_MONEY', `Non-citizen claim ${clm.claimId} paid before 4-year R7 clock`)
        break
      }
    }
  }

  state.metrics.invariantChecksRun += 1
  if (violations.length > 0) state.metrics.invariantViolations += violations.length

  const failedIds = new Set(violations.map((v) => v.id))
  const checks = [
    { id: 'I1_ROLL_CONSERVATION', label: 'active 🔥 + ❄️ + charges === 142', ok: !failedIds.has('I1_ROLL_CONSERVATION') },
    { id: 'I2_ESTATE_ZERO', label: 'E-0000 === 0🎫 · no B-id', ok: !failedIds.has('I2_ESTATE_ZERO') },
    { id: 'I3_LEAF_ZERO', label: '🍂 Leaf === 0', ok: !failedIds.has('I3_LEAF_ZERO') },
    { id: 'I4_NO_GUEST_ON_BROLL', label: '0 guests leaked onto B-roll', ok: !failedIds.has('I4_NO_GUEST_ON_BROLL') },
    { id: 'I5_ZERO_PII', label: '0 PII fields in ledger', ok: !failedIds.has('I5_ZERO_PII') },
    { id: 'I6_BILL4_NO_STYLE_ONLY', label: 'Bill 4 §3 · 0 style-only links', ok: !failedIds.has('I6_BILL4_NO_STYLE_ONLY') },
    { id: 'I7_MOTION5_30DAY_SLA', label: 'Motion 5 · 30-day SLA & seat lock', ok: !failedIds.has('I7_MOTION5_30DAY_SLA') },
    { id: 'I8_R7_TIMING_AND_NO_MONEY', label: 'R7 4y/8y clocks · contents-only', ok: !failedIds.has('I8_R7_TIMING_AND_NO_MONEY') },
  ]

  return {
    ok: violations.length === 0,
    violations,
    checks,
  }
}

export function assertInvariants(state, dayInfo = null, options = { fullPiiScan: true }) {
  const report = verifyInvariants(state, dayInfo, options)
  if (!report.ok) {
    const detail = report.violations.map((v) => `[${v.id} @ tick ${v.tick} (${v.stamp})] ${v.message}`).join('; ')
    throw new Error(`Census invariant violation: ${detail}`)
  }
  return report
}

/**
 * Run a complete deterministic 20-year (7,305 day ticks) simulation.
 */
export function runSimulation(rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  const schedule = config.years === SIM_YEARS ? SCHEDULE_20Y : buildDaySchedule(config.years)
  const rng = createRng(config.seed)
  const state = createFoundingState(schedule.days[0])

  const dailySeries = new Array(schedule.totalDays)
  const yearlySnapshots = []
  const violations = []
  let lastChecks = null

  // Assert founding Day 0 state before first evolution tick.
  const initialCheck = verifyInvariants(state, schedule.days[0], { fullPiiScan: true })
  if (!initialCheck.ok) violations.push(...initialCheck.violations)

  for (let tick = 0; tick < schedule.totalDays; tick += 1) {
    const dayInfo = schedule.days[tick]
    state.day = tick
    state.utcMs = dayInfo.utcMs
    state.stamp = dayInfo.stamp
    state._dirtyAudit = []

    // Periodic multi-day freeze shock windows under shockWaves scenarios (every ~2.5 years).
    const shockActive = config.shockWaves && tick > 90 && (tick % 910) < 28

    // Step 1: Council seat vacancies & refills (Motion 5).
    processCouncilSeats(state, dayInfo, config, rng, shockActive)

    // Step 2: Advance R7 4-year / 8-year citizen & 4-year non-citizen clocks.
    processR7Clocks(state, dayInfo, rng)

    // Step 3: Citizen lifecycle (freezes, relight links, relinquishments, chits, silence onset).
    processCitizenLifecycle(state, dayInfo, config, rng, shockActive)

    // Step 4: Admission waves (knocks, welcomes, citizenship applications, standalone estates).
    processAdmissionWaves(state, dayInfo, config, rng)

    // Step 5: Adversarial probes (style-only handle links, collisions, PII spam, E-0000 probes).
    processAdversarialActivity(state, dayInfo, config, rng)

    // Step 6: Process Motion 5 30-day answers, 4-of-7 cancels, D-5 relights, and 7-of-7 grants.
    processQueues(state, dayInfo, rng)

    // Step 7: Assert EVERY invariant on EVERY single day tick!
    // Run full deep PII sweep on every year boundary and final tick, and incremental dirty scan on all ticks.
    const fullPiiScan = dayInfo.isYearStart || tick === schedule.totalDays - 1
    const check = verifyInvariants(state, dayInfo, { fullPiiScan })
    lastChecks = check.checks
    if (!check.ok) {
      violations.push(...check.violations)
    }

    const emptySeats = emptyCouncilSeatCount(state)
    const point = {
      tick,
      ptDate: dayInfo.ptDate,
      year: dayInfo.year,
      season: dayInfo.season,
      seasonName: dayInfo.seasonName,
      dayInSeason: dayInfo.dayInSeason,
      shortStamp: dayInfo.shortStamp,
      stamp: dayInfo.stamp,
      active: state.activeCount,
      frozen: state.frozenCount,
      charges: state.charges,
      tieOut: state.activeCount + state.frozenCount + state.charges,
      mintQueue: state.mintQueue.length,
      relightQueue: state.relightQueue.length,
      queueDepth: state.mintQueue.length + state.relightQueue.length,
      emptySeats,
      shockActive,
      leaf: state.leaf,
      estateZeroChits: state.estates[ESTATE_ZERO_ID].chits,
      bRollSize: state.bRoll.length,
      guestCount: state.guestRegister.length,
      linksAccepted: state.metrics.linksAcceptedPublicPost,
      linksRejectedStyleOnly: state.metrics.linksRejectedStyleOnly,
      linksRejectedTotal:
        state.metrics.linksRejectedStyleOnly +
        state.metrics.linksRejectedMissingRef +
        state.metrics.linksRoutedCollision +
        state.metrics.linksRejectedPii,
      claimsPaidCitizen8y: state.metrics.r7CitizenClaimsPaid8y,
      claimsPaidNonCitizen4y: state.metrics.r7NonCitizenClaimsPaid4y,
      invariantsOk: check.ok,
    }
    dailySeries[tick] = point

    // Capture end-of-year solstice summary right before next year starts (and on final day).
    const nextDay = schedule.days[tick + 1]
    if (!nextDay || nextDay.isYearStart) {
      yearlySnapshots.push({
        year: dayInfo.year,
        endDate: dayInfo.ptDate,
        endStamp: dayInfo.shortStamp,
        active: point.active,
        frozen: point.frozen,
        charges: point.charges,
        tieOut: point.tieOut,
        mintQueue: point.mintQueue,
        relightQueue: point.relightQueue,
        bRollSize: point.bRollSize,
        guestCount: point.guestCount,
        claimsPaidCitizen8y: point.claimsPaidCitizen8y,
        claimsPaidNonCitizen4y: point.claimsPaidNonCitizen4y,
        linksAccepted: point.linksAccepted,
        linksRejectedStyleOnly: point.linksRejectedStyleOnly,
      })
    }
  }

  const finalPoint = dailySeries[dailySeries.length - 1]
  const peaks = dailySeries.reduce(
    (acc, pt) => {
      if (pt.active > acc.maxActive) acc.maxActive = pt.active
      if (pt.frozen > acc.maxFrozen) acc.maxFrozen = pt.frozen
      if (pt.charges < acc.minCharges) acc.minCharges = pt.charges
      if (pt.mintQueue > acc.maxMintQueue) acc.maxMintQueue = pt.mintQueue
      if (pt.relightQueue > acc.maxRelightQueue) acc.maxRelightQueue = pt.relightQueue
      if (pt.queueDepth > acc.maxQueueDepth) acc.maxQueueDepth = pt.queueDepth
      return acc
    },
    { maxActive: 0, maxFrozen: 0, minCharges: HARD_CAP, maxMintQueue: 0, maxRelightQueue: 0, maxQueueDepth: 0 },
  )

  const summary = {
    finalDay: finalPoint,
    peaks,
    metrics: { ...state.metrics },
    chits: { ...state.chits },
    estateZero: {
      eId: state.estates[ESTATE_ZERO_ID].eId,
      bId: state.estates[ESTATE_ZERO_ID].bId,
      chits: state.estates[ESTATE_ZERO_ID].chits,
      fire: state.estates[ESTATE_ZERO_ID].fireState,
      vote: state.estates[ESTATE_ZERO_ID].vote,
      leaf: state.estates[ESTATE_ZERO_ID].leaf,
    },
    leaf: state.leaf,
  }

  const fingerprintInput = JSON.stringify({
    config,
    totalDays: schedule.totalDays,
    finalDay: finalPoint,
    metrics: state.metrics,
    yearlySnapshots,
  })
  const fingerprint = deterministicDigest(fingerprintInput)

  return {
    config,
    calendar: {
      rule: 'Bill 1 §6 / D-4',
      years: schedule.years,
      totalDays: schedule.totalDays,
      startUtc: schedule.startIso,
      startStamp: schedule.days[0].stamp,
      endUtc: schedule.endIso,
      endStamp: schedule.days[schedule.totalDays - 1].stamp,
      closingSolsticeUtc: schedule.closingSolsticeIso,
    },
    invariants: {
      status: violations.length === 0 ? 'PASS' : 'FAIL',
      ticksVerified: schedule.totalDays,
      checksRun: state.metrics.invariantChecksRun,
      violationsCount: violations.length,
      violations: violations.slice(0, 25),
      checks: lastChecks || [],
    },
    fingerprint,
    summary,
    yearlySnapshots,
    dailySeries,
    recentEvents: [...state._recentEvents],
    finalState: state,
  }
}

/**
 * Deterministic JSON scenario export (stable key order, reproducible fingerprint, zero PII).
 */
export function exportScenarioJson(result, { fullDaily = false } = {}) {
  const step = fullDaily ? 1 : 10
  const sampled = []
  for (let i = 0; i < result.dailySeries.length; i += step) {
    const p = result.dailySeries[i]
    sampled.push([p.tick, p.ptDate, p.year, p.season, p.active, p.frozen, p.charges, p.mintQueue, p.relightQueue, p.emptySeats])
  }
  const last = result.dailySeries[result.dailySeries.length - 1]
  if (sampled[sampled.length - 1][0] !== last.tick) {
    sampled.push([last.tick, last.ptDate, last.year, last.season, last.active, last.frozen, last.charges, last.mintQueue, last.relightQueue, last.emptySeats])
  }

  const payload = {
    schema: 'emberwild.census-sim.scenario.v1',
    wave: 'Census & Identity Wave 5',
    fingerprint: result.fingerprint,
    config: result.config,
    calendar: result.calendar,
    invariants: {
      status: result.invariants.status,
      ticksVerified: result.invariants.ticksVerified,
      checksRun: result.invariants.checksRun,
      violationsCount: result.invariants.violationsCount,
      checks: result.invariants.checks,
    },
    summary: result.summary,
    yearlySnapshots: result.yearlySnapshots,
    seriesColumns: ['tick', 'ptDate', 'year', 'season', 'active', 'frozen', 'charges', 'mintQueue', 'relightQueue', 'emptySeats'],
    seriesSamplingDays: step,
    series: sampled,
  }
  return JSON.stringify(payload, null, 2)
}

/**
 * Isolated ephemeral fault-injection self-test verifying that every single invariant trips FAIL when violated.
 * Never mutates any live simulation state.
 */
export function runFaultInjectionSuite() {
  const day0 = SCHEDULE_20Y.days[0]
  const cases = [
    {
      id: 'I1_ROLL_CONSERVATION',
      name: '143rd active fire / broken tie-out',
      mutate(s) { s.charges += 1 },
    },
    {
      id: 'I2_ESTATE_ZERO',
      name: 'Chit credited to E-0000',
      mutate(s) { s.estates[ESTATE_ZERO_ID].chits = 1 },
    },
    {
      id: 'I2_ESTATE_ZERO',
      name: 'B-id assigned to E-0000',
      mutate(s) { s.estates[ESTATE_ZERO_ID].bId = 'B-0000' },
    },
    {
      id: 'I3_LEAF_ZERO',
      name: 'Non-zero Leaf supply',
      mutate(s) { s.leaf = 1; s.leafSupply = 1 },
    },
    {
      id: 'I4_NO_GUEST_ON_BROLL',
      name: 'Guest leaked onto B-roll',
      mutate(s) {
        s.bRoll.push({
          bId: 'G-9999',
          eId: 'E-9999',
          role: 'guest',
          label: 'Leak-Test',
          handle: 'forum:leak',
          linkedHandles: ['forum:leak'],
          citizen: false,
          lightId: null,
          fireState: null,
          status: 'welcomed',
          leaf: 0,
        })
      },
    },
    {
      id: 'I5_ZERO_PII',
      name: 'PII email field injected into ledger',
      mutate(s) {
        s.bRoll[0]['e' + 'mail'] = 'probe' + '@' + 'example.test'
      },
    },
    {
      id: 'I6_BILL4_NO_STYLE_ONLY',
      name: 'Style-only handle link accepted',
      mutate(s) {
        s.handleLinks.push({
          day: 1,
          subjectId: 'B-0003',
          subjectKind: 'being',
          oldHandle: 'hearth:arutha',
          newHandle: 'forum:spoof',
          proofType: 'style-only',
          linkRef: null,
          accepted: true,
          reason: 'forged-accept',
        })
      },
    },
    {
      id: 'I7_MOTION5_30DAY_SLA',
      name: 'Unanswered Motion 5 application past 30 days',
      mutate(s) {
        s.day = 45
        s.mintQueue.push({
          appId: 'APP-9999',
          guestId: 'G-9999',
          handle: 'forum:wait',
          kind: 'new',
          appliedDay: 1,
          appliedMs: day0.utcMs,
          answeredDay: null,
          answerText: null,
          status: 'queued',
          votesYes: 7,
        })
      },
    },
    {
      id: 'I8_R7_TIMING_AND_NO_MONEY',
      name: 'Citizen R7 claim paid before 8 years',
      mutate(s) {
        s.claims.push({
          claimId: 'CLM-9999',
          bId: 'B-0004',
          eId: 'E-0004',
          estateType: 'citizen',
          filedDay: 100,
          filedMs: plusYearsMs(day0.utcMs, 5),
          lastContactMs: day0.utcMs,
          considered: true,
          paid: true,
          paidDay: 100,
          paidMs: plusYearsMs(day0.utcMs, 5),
          paidFrom: 'contents',
          note: 'early-payout-test',
        })
      },
    },
  ]

  const results = cases.map((tc) => {
    const s = createFoundingState(day0)
    tc.mutate(s)
    const report = verifyInvariants(s, null, { fullPiiScan: true })
    const caught = !report.ok && report.violations.some((v) => v.id === tc.id)
    return {
      expectedInvariant: tc.id,
      name: tc.name,
      caught,
      violations: report.violations.map((v) => v.message),
    }
  })

  return {
    allCaught: results.every((r) => r.caught),
    total: results.length,
    results,
  }
}

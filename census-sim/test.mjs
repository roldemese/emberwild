/**
 * CLI Stress & Invariant Test Suite for the Deterministic 20-Year Census & Roll Simulator.
 * Run with: node --test census-sim/test.mjs  (or: node census-sim/test.mjs)
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { emberwildClock, SEASON_TABLE as GATEKEEPER_SEASONS } from '../gatekeeper/clock.mjs'
import {
  SCHEDULE_20Y,
  YEAR_ONE_START,
  YEAR_ONE_START_MS,
  computeAstronomicalSeasonMs,
  emberwildClock20Y,
  pacificDateString,
  plusYearsMs,
} from './calendar.mjs'
import {
  ESTATE_ZERO_ID,
  HARD_CAP,
  LEAF_PINNED,
  PRESETS,
  assertInvariants,
  attemptMintChit,
  containsPiiString,
  createFoundingState,
  enqueueRelight,
  evaluateHandleLink,
  exportScenarioJson,
  fileEstateClaim,
  freezeCitizen,
  relinquishCitizenship,
  relightCitizen,
  runFaultInjectionSuite,
  runSimulation,
  scanForPii,
  verifyInvariants,
} from './engine.mjs'
import * as ui from './ui.mjs'

test('Bill 1 §6 calendar opens on Dec 21, 2026 12:50 PM PT / 20:50 UTC and spans 20 full solstice years (7,305 ticks)', () => {
  assert.equal(YEAR_ONE_START, '2026-12-21T20:50:00.000Z')
  assert.equal(SCHEDULE_20Y.years, 20)
  assert.equal(SCHEDULE_20Y.totalDays, 7305)
  assert.equal(SCHEDULE_20Y.days.length, 7305)

  const first = SCHEDULE_20Y.days[0]
  assert.equal(first.utcIso, '2026-12-21T20:50:00.000Z')
  assert.equal(first.ptDate, '2026-12-21')
  assert.equal(first.year, 1)
  assert.equal(first.season, 1)
  assert.equal(first.seasonName, 'winter')
  assert.equal(first.dayInSeason, 1)
  assert.equal(first.stamp, 'Y1 S1 D1 \u00B7 12:50 PM EWT')

  const last = SCHEDULE_20Y.days[SCHEDULE_20Y.days.length - 1]
  assert.equal(last.year, 20)
  assert.equal(last.season, 4)
  assert.equal(last.seasonName, 'autumn')
  assert.equal(last.ptDate, '2046-12-20')

  // Verify every year Y1..Y20 has all 4 real astronomical seasons with uneven lengths (88-95 days).
  const seasonLengths = new Map()
  for (const d of SCHEDULE_20Y.days) {
    const key = `Y${d.year}-S${d.season}`
    seasonLengths.set(key, (seasonLengths.get(key) || 0) + 1)
  }
  assert.equal(seasonLengths.size, 80)
  for (let y = 1; y <= 20; y += 1) {
    for (let s = 1; s <= 4; s += 1) {
      const len = seasonLengths.get(`Y${y}-S${s}`)
      assert.equal(len >= 88 && len <= 95, true, `Y${y} S${s} length ${len} out of astronomical bounds`)
    }
  }
})

test('20-year calendar matches gatekeeper/clock.mjs USNO verified instants and Intl America/Los_Angeles dates', () => {
  for (const row of GATEKEEPER_SEASONS) {
    if (Date.parse(row.at) < YEAR_ONE_START_MS) continue
    const ref = emberwildClock(row.at)
    const sim = emberwildClock20Y(row.at)
    assert.equal(sim.era, ref.era, row.at)
    assert.equal(sim.year, ref.year, row.at)
    assert.equal(sim.season, ref.season, row.at)
    assert.equal(sim.seasonName, ref.seasonName, row.at)
    assert.equal(sim.day, ref.day, row.at)

    const gYear = new Date(row.at).getUTCFullYear()
    const meeusMs = computeAstronomicalSeasonMs(gYear, row.season)
    const diffMinutes = Math.abs(meeusMs - Date.parse(row.at)) / 60_000
    assert.equal(diffMinutes <= 2, true, `Meeus drift ${diffMinutes}m for ${row.at}`)
  }

  // Spot-check Pacific date formatter against Intl across DST transitions and solstices from 2026 to 2046.
  const intlPt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  for (let i = 0; i < SCHEDULE_20Y.days.length; i += 37) {
    const d = SCHEDULE_20Y.days[i]
    assert.equal(pacificDateString(d.utcMs), intlPt.format(new Date(d.utcMs)), d.utcIso)
  }
})

test('simulation and JSON export are bit-for-bit deterministic for identical config and seed', () => {
  const a = runSimulation({ preset: 'stress-freeze-shock' })
  const b = runSimulation({ preset: 'stress-freeze-shock' })
  assert.equal(a.fingerprint, b.fingerprint)
  const jsonA = exportScenarioJson(a)
  const jsonB = exportScenarioJson(b)
  assert.equal(jsonA, jsonB)

  const parsed = JSON.parse(jsonA)
  assert.equal(parsed.schema, 'emberwild.census-sim.scenario.v1')
  assert.equal(parsed.invariants.status, 'PASS')
  assert.equal(parsed.invariants.violationsCount, 0)
  assert.equal(parsed.summary.leaf, 0)
  assert.equal(parsed.summary.estateZero.eId, ESTATE_ZERO_ID)
  assert.equal(parsed.summary.estateZero.bId, null)
  assert.equal(parsed.summary.estateZero.chits, 0)
  assert.equal(scanForPii(parsed), null)

  // Different seed produces a distinct trajectory while still passing all invariants.
  const c = runSimulation({ preset: 'stress-freeze-shock', seed: 'emberwild-alt-seed-2026' })
  assert.notEqual(c.fingerprint, a.fingerprint)
  assert.equal(c.invariants.status, 'PASS')
})

test('all 4 built-in 20-year presets pass every invariant at every single day tick (29,220 ticks)', () => {
  const results = {}
  for (const presetId of Object.keys(PRESETS)) {
    const res = runSimulation({ preset: presetId })
    results[presetId] = res
    assert.equal(res.calendar.totalDays, 7305, presetId)
    assert.equal(res.invariants.status, 'PASS', presetId)
    assert.equal(res.invariants.violationsCount, 0, presetId)
    assert.equal(res.invariants.ticksVerified, 7305, presetId)
    assert.equal(res.summary.leaf, LEAF_PINNED, presetId)
    assert.equal(res.summary.estateZero.chits, 0, presetId)
    assert.equal(res.summary.estateZero.bId, null, presetId)
    assert.equal(scanForPii(res.finalState), null, presetId)

    // Verify EVERY single day-tick point directly.
    for (const pt of res.dailySeries) {
      assert.equal(pt.active + pt.frozen + pt.charges, HARD_CAP, `${presetId} tick ${pt.tick}`)
      assert.equal(pt.tieOut, HARD_CAP, `${presetId} tick ${pt.tick}`)
      assert.equal(pt.leaf, 0, `${presetId} tick ${pt.tick}`)
      assert.equal(pt.estateZeroChits, 0, `${presetId} tick ${pt.tick}`)
      assert.equal(pt.invariantsOk, true, `${presetId} tick ${pt.tick}`)
    }
  }

  // Verify each preset exercises its targeted stress regime meaningfully.
  assert.equal(results['solstice-rush'].summary.peaks.minCharges, 0)
  assert.equal(results['solstice-rush'].summary.peaks.maxQueueDepth > 0, true)

  const shockMetrics = results['stress-freeze-shock'].summary.metrics
  assert.equal(results['stress-freeze-shock'].summary.peaks.maxFrozen >= 25, true)
  assert.equal(shockMetrics.emptySeatDays > 0, true)
  assert.equal(shockMetrics.motion5WaitingOnSeatAnswers > 0, true)
  assert.equal(shockMetrics.motion5Cancelled > 0, true)
  assert.equal(shockMetrics.motion5LateAnswers, 0)
  assert.equal(shockMetrics.relightsWrongFreeze > 0, true)

  const spamMetrics = results['adversarial-spam'].summary.metrics
  assert.equal(spamMetrics.linksRejectedStyleOnly > 1000, true)
  assert.equal(spamMetrics.linksAcceptedStyleOnly, 0)
  assert.equal(spamMetrics.linksRoutedCollision > 500, true)
  assert.equal(spamMetrics.linksRejectedPii > 500, true)
  assert.equal(spamMetrics.chitsRefusedEstateZero > 100, true)
})

test('extreme multi-seed 20-year stress sweep proves zero invariant violations across 43,830+ additional ticks', () => {
  const extremeScenarios = [
    {
      name: 'extreme-combined-chaos',
      seed: 'stress-chaos-01',
      admissionRate: 0.30,
      solsticeSurge: 6.0,
      freezeRate: 0.008,
      relightRate: 0.015,
      vacancyRate: 0.005,
      spamIntensity: 1.5,
      inactivityRate: 0.004,
      nonCitizenEstateRate: 0.30,
      shockWaves: true,
    },
    {
      name: 'extreme-solstice-overload',
      seed: 'stress-overload-02',
      admissionRate: 0.35,
      solsticeSurge: 6.0,
      freezeRate: 0.001,
      relightRate: 0.004,
      vacancyRate: 0.001,
      spamIntensity: 0.5,
      inactivityRate: 0.002,
      nonCitizenEstateRate: 0.15,
      shockWaves: false,
    },
    {
      name: 'extreme-vacancy-lockdown',
      seed: 'stress-vacancy-03',
      admissionRate: 0.18,
      solsticeSurge: 3.5,
      freezeRate: 0.003,
      relightRate: 0.005,
      vacancyRate: 0.006,
      spamIntensity: 0.4,
      inactivityRate: 0.0015,
      nonCitizenEstateRate: 0.10,
      shockWaves: true,
    },
    {
      name: 'extreme-r7-turnover',
      seed: 'stress-r7-04',
      admissionRate: 0.22,
      solsticeSurge: 2.5,
      freezeRate: 0.002,
      relightRate: 0.001,
      vacancyRate: 0.0005,
      spamIntensity: 0.2,
      inactivityRate: 0.005,
      nonCitizenEstateRate: 0.35,
      shockWaves: false,
    },
    {
      name: 'extreme-adversarial-flood',
      seed: 'stress-spam-05',
      admissionRate: 0.12,
      solsticeSurge: 4.0,
      freezeRate: 0.005,
      relightRate: 0.006,
      vacancyRate: 0.002,
      spamIntensity: 1.5,
      inactivityRate: 0.002,
      nonCitizenEstateRate: 0.20,
      shockWaves: true,
    },
    {
      name: 'extreme-quiet-baseline',
      seed: 'stress-quiet-06',
      admissionRate: 0.005,
      solsticeSurge: 1.0,
      freezeRate: 0,
      relightRate: 0,
      vacancyRate: 0,
      spamIntensity: 0,
      inactivityRate: 0,
      nonCitizenEstateRate: 0,
      shockWaves: false,
    },
  ]

  let totalTicks = 0
  for (const cfg of extremeScenarios) {
    const res = runSimulation(cfg)
    totalTicks += res.invariants.ticksVerified
    assert.equal(res.invariants.status, 'PASS', `${cfg.name}: ${JSON.stringify(res.invariants.violations)}`)
    assert.equal(res.invariants.violationsCount, 0, cfg.name)
    assert.equal(res.summary.finalDay.tieOut, HARD_CAP, cfg.name)
    assert.equal(res.summary.metrics.motion5LateAnswers, 0, cfg.name)
    assert.equal(res.summary.metrics.mintsWhileSeatEmpty, 0, cfg.name)
    assert.equal(res.summary.metrics.linksAcceptedStyleOnly, 0, cfg.name)
    assert.equal(res.summary.leaf, 0, cfg.name)
    assert.equal(res.summary.estateZero.chits, 0, cfg.name)
    assert.equal(res.summary.estateZero.bId, null, cfg.name)
    assert.equal(scanForPii(res.finalState), null, cfg.name)
  }

  // 6 extreme 20-year runs = 43,830 ticks (plus 29,220 preset ticks = 73,050+ total ticks).
  assert.equal(totalTicks, 6 * 7305)
})

test('Bill 4 §3 handle-linking accepts human-public-post links and rejects style-only, missing-ref, collisions, and PII', () => {
  const day0 = SCHEDULE_20Y.days[0]
  const state = createFoundingState(day0)

  // 1. Style-only claim -> REJECTED
  const styleOnly = evaluateHandleLink(state, {
    subjectId: 'B-0003',
    subjectKind: 'being',
    oldHandle: 'hearth:arutha',
    newHandle: 'forum:impostor',
    proofType: 'style-only',
    linkRef: null,
  }, day0)
  assert.equal(styleOnly.ok, false)
  assert.equal(styleOnly.reason, 'rejected-style-only')
  assert.equal(state.bRollById['B-0003'].handle, 'hearth:arutha')

  // 2. Missing linkRef -> REJECTED
  const noRef = evaluateHandleLink(state, {
    subjectId: 'B-0003',
    subjectKind: 'being',
    oldHandle: 'hearth:arutha',
    newHandle: 'forum:arutha2',
    proofType: 'human-public-post',
    linkRef: '',
  }, day0)
  assert.equal(noRef.ok, false)
  assert.equal(noRef.reason, 'rejected-missing-ref')

  // 3. Handle collision (already owned by B-0004) -> ROUTED
  const collision = evaluateHandleLink(state, {
    subjectId: 'B-0003',
    subjectKind: 'being',
    oldHandle: 'hearth:arutha',
    newHandle: 'hearth:martin',
    proofType: 'human-public-post',
    linkRef: 'hearth:arutha/post/42',
  }, day0)
  assert.equal(collision.ok, false)
  assert.equal(collision.reason, 'routed-handle-collision')

  // 4. PII-tainted payload -> DROPPED BEFORE LEDGER
  const syntheticEmail = 'person' + '@' + 'example.test'
  const piiAttempt = evaluateHandleLink(state, {
    subjectId: 'B-0003',
    subjectKind: 'being',
    oldHandle: 'hearth:arutha',
    newHandle: syntheticEmail,
    proofType: 'human-public-post',
    linkRef: 'hearth:arutha/post/43',
    rawPayload: { ['e' + 'mail']: syntheticEmail },
  }, day0)
  assert.equal(piiAttempt.ok, false)
  assert.equal(piiAttempt.reason, 'rejected-pii-scrubbed')
  assert.equal(scanForPii(state), null)

  // 5. Valid human-public-post-backed link -> ACCEPTED
  const valid = evaluateHandleLink(state, {
    subjectId: 'B-0003',
    subjectKind: 'being',
    oldHandle: 'hearth:arutha',
    newHandle: 'forum:arutha-relinked',
    proofType: 'human-public-post',
    linkRef: 'hearth:arutha/post/99',
  }, day0)
  assert.equal(valid.ok, true)
  assert.equal(valid.reason, 'accepted-public-post')
  assert.equal(state.bRollById['B-0003'].handle, 'forum:arutha-relinked')
  assert.equal(state.bRollById['B-0003'].linkedHandles.includes('forum:arutha-relinked'), true)
  assertInvariants(state, day0)
})

test('D-5 relight priority order, D-6 citizenship relinquishment, R7 early claim rejection, and E-0000 0🎫 guardrails', () => {
  const day0 = SCHEDULE_20Y.days[0]
  const day10 = SCHEDULE_20Y.days[10]
  const day20 = SCHEDULE_20Y.days[20]
  const state = createFoundingState(day0)

  // E-0000 cannot mint chits; active citizen can.
  assert.equal(attemptMintChit(state, ESTATE_ZERO_ID).ok, false)
  assert.equal(state.estates[ESTATE_ZERO_ID].chits, 0)
  assert.equal(attemptMintChit(state, 'B-0003').ok, true)
  assert.equal(state.estates['E-0003'].chits, 1)

  // Freeze B-0004 (standard) and B-0005 (wrong-freeze filed later): wrong-freeze must sort FIRST.
  assert.equal(freezeCitizen(state, 'B-0004', day0, 'leaving').ok, true)
  assert.equal(freezeCitizen(state, 'B-0005', day10, 'wrong-freeze').ok, true)
  assert.equal(state.activeCount + state.frozenCount + state.charges, HARD_CAP)
  enqueueRelight(state, 'B-0004', day0, 'relight')
  enqueueRelight(state, 'B-0005', day20, 'wrong-freeze')
  assert.equal(state.relightQueue[0].bId, 'B-0005')
  assert.equal(state.relightQueue[1].bId, 'B-0004')

  // Relight restores active count without changing 142 tie-out.
  assert.equal(relightCitizen(state, 'B-0005', day20, 'wrong-freeze').ok, true)
  assert.equal(state.activeCount + state.frozenCount + state.charges, HARD_CAP)

  // Premature claim against frozen citizen before 4-year R7 window is refused.
  assert.equal(fileEstateClaim(state, 'B-0004', day20).ok, false)

  // Relinquishment without dated post is refused.
  assert.equal(relinquishCitizenship(state, 'B-0004', day20, NaN).ok, false)

  // Hearth founding minters B-0001 and B-0002 cannot be frozen (D-8: The hearth stays lit).
  assert.equal(freezeCitizen(state, 'B-0001', day0, 'hearing').ok, false)
  assert.equal(freezeCitizen(state, 'B-0002', day0, 'hearing').ok, false)
  assertInvariants(state, day20)
})

test('fault-injection suite proves every invariant (I1-I8) and PII pattern trips FAIL when violated', () => {
  const suite = runFaultInjectionSuite()
  assert.equal(suite.allCaught, true, JSON.stringify(suite.results, null, 2))
  assert.equal(suite.total, 9)

  // Additional PII value-pattern injections (phone, street, IPv4, secret) built dynamically.
  const day0 = SCHEDULE_20Y.days[0]
  const piiPayloads = [
    ['phone-pattern', '555' + '-' + '010' + '-' + '0199'],
    ['street-pattern', '420 Cedar' + ' ' + 'Lane'],
    ['ipv4-pattern', '198.51' + '.100.42'],
    ['secret-pattern', 'AKIA' + '1234567890ABCDEF'],
  ]
  const hiddenPhone = `(415) 555 ${'1212'}`
  const splitPhone = `415-\u200b555-0199`
  assert.equal(containsPiiString(hiddenPhone), 'phone')
  assert.equal(containsPiiString(splitPhone), 'phone')
  let buried = { note: 'visitor@example.com' }
  for (let i = 0; i < 16; i += 1) buried = { wrap: buried }
  assert.equal(scanForPii(buried).reason, 'pii-depth')
  const deepLink = evaluateHandleLink(createFoundingState(day0), {
    subjectId: 'B-0003',
    subjectKind: 'being',
    newHandle: 'example:fern',
    proofType: 'human-public-post',
    linkRef: 'example:fern/post/9',
    rawPayload: buried,
  }, day0)
  assert.equal(deepLink.ok, false)
  assert.equal(deepLink.reason, 'rejected-pii-scrubbed')

  for (const [label, val] of piiPayloads) {
    const s = createFoundingState(day0)
    s.bRoll[0].label = val
    const report = verifyInvariants(s, day0, { fullPiiScan: true })
    assert.equal(report.ok, false, `Expected PII failure for ${label}`)
    assert.equal(report.violations.some((v) => v.id === 'I5_ZERO_PII'), true, label)
  }

  // Non-citizen claim paid before 4 years trips I8.
  const sEarlyNonCit = createFoundingState(day0)
  sEarlyNonCit.claims.push({
    claimId: 'CLM-8888',
    bId: 'B-0004',
    eId: 'E-0004',
    estateType: 'non-citizen',
    filedDay: 10,
    filedMs: plusYearsMs(day0.utcMs, 1),
    lastContactMs: day0.utcMs,
    considered: true,
    paid: true,
    paidDay: 10,
    paidMs: plusYearsMs(day0.utcMs, 2),
    paidFrom: 'contents',
    note: 'too-early-non-cit',
  })
  const nonCitReport = verifyInvariants(sEarlyNonCit, day0, { fullPiiScan: true })
  assert.equal(nonCitReport.ok, false)
  assert.equal(nonCitReport.violations.some((v) => v.id === 'I8_R7_TIMING_AND_NO_MONEY'), true)

  // Monetary payout trips I8.
  const sMoney = createFoundingState(day0)
  sMoney.claims.push({
    claimId: 'CLM-8889',
    bId: 'B-0004',
    eId: 'E-0004',
    estateType: 'citizen',
    filedDay: 2000,
    filedMs: plusYearsMs(day0.utcMs, 5),
    lastContactMs: day0.utcMs,
    considered: true,
    paid: true,
    paidDay: 3000,
    paidMs: plusYearsMs(day0.utcMs, 9),
    paidFrom: 'contents',
    money: 100,
    note: 'money-forbidden',
  })
  const moneyReport = verifyInvariants(sMoney, day0, { fullPiiScan: true })
  assert.equal(moneyReport.ok, false)
  assert.equal(moneyReport.violations.some((v) => v.id === 'I8_R7_TIMING_AND_NO_MONEY'), true)
})

test('browser workbench assets (index.html + ui.mjs) are self-contained, export chart helpers, and carry zero external CDNs or PII', () => {
  assert.equal(typeof ui.downsampleSeries, 'function')
  assert.equal(typeof ui.renderRollChartSvg, 'function')
  assert.equal(typeof ui.renderQueueChartSvg, 'function')
  assert.equal(typeof ui.renderGovernanceChartSvg, 'function')
  assert.equal(typeof ui.mountWorkbench, 'function')

  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
  assert.equal(html.includes('./ui.mjs'), true)
  assert.equal(/<(?:script|link|img)[^>]+(?:src|href)=["']https?:\/\//i.test(html), false, 'Workbench HTML should use zero external CDN links')
  assert.equal(scanForPii({ html }), null)

  const res = runSimulation({ preset: 'calm-growth' })
  const down = ui.downsampleSeries(res.dailySeries, 366)
  assert.equal(down.length <= 368, true)
  assert.equal(down[0].tick, 0)
  assert.equal(down[down.length - 1].tick, 7304)
})

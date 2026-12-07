import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  CANCEL,
  DAY_MS,
  GUEST_PHASES,
  HEARING,
  LEAF,
  MINUS,
  OPEN_QUESTIONS,
  R7,
  addDays,
  addGuestAnswer,
  cancelBallot,
  claimOutcome,
  closeDoor,
  countOwnCase,
  datedAnswer,
  emberwildClock,
  escapeHtml,
  estateClock,
  guestLeave,
  hearingDurations,
  iceVote,
  judgeSeat,
  linkedReturn,
  litMayVote,
  openHearing,
  orderRelight,
  plusYears,
  runInvariants,
  stamp,
  workedExample,
} from './clock-sim.mjs'
import {
  appendLine,
  bundle,
  carryForward,
  emptyArchive,
  readArchive,
  renderMarkdown,
} from './carry-forward.mjs'

const SEEN = '2020-06-01T00:00:00.000Z'
const BEFORE_4 = '2024-05-31T23:59:59.999Z'
const AT_4 = plusYears(SEEN, 4)
const AT_5 = plusYears(SEEN, 5)
const BEFORE_8 = '2028-05-31T23:59:59.999Z'
const AT_8 = plusYears(SEEN, 8)
const RULING = '2026-11-01T00:00:00.000Z'
const YEAR_ONE = '2026-12-21T20:50:00.000Z'

test('hearing durations are sealed and their starts are not dated', () => {
  const hearing = hearingDurations()
  assert.equal(hearing.noticeWithinDays, 3)
  assert.equal(hearing.evidenceWindowDays, 14)
  assert.equal(hearing.rulingWithinDays, 7)
  assert.equal(hearing.standInAfterRulingDays, 7)
  assert.equal(hearing.noticeDue, null)
  assert.equal(hearing.evidenceDue, null)
  assert.equal(hearing.rulingDue, null)
  assert.equal(hearing.anchors, 'open-question')
  assert.equal(HEARING.status, 'SEALED')
})

test('the stand-in vote comes seven days after the written ruling', () => {
  assert.equal(judgeSeat().seat, 'judge')
  assert.equal(judgeSeat({ rulingAt: RULING, at: '2026-11-07T23:59:59.999Z' }).seat, 'judge')
  const handoff = judgeSeat({ rulingAt: RULING, at: '2026-11-08T00:00:00.000Z' })
  assert.equal(handoff.seat, 'stand-in')
  assert.equal(handoff.handoff, '2026-11-08T00:00:00.000Z')
  assert.equal(Date.parse(handoff.handoff) - Date.parse(RULING), 7 * DAY_MS)
})

test('a 4-of-7 cancel still runs when a seat is empty, and the empty seat is not a yes', () => {
  assert.equal(CANCEL.yeses, 4)
  assert.equal(CANCEL.of, 7)
  const withEmpty = cancelBallot({ yes: 4, no: 2, empty: 1 })
  assert.equal(withEmpty.ok, true)
  assert.equal(withEmpty.cancelled, true)
  assert.equal(withEmpty.runs, true)
  assert.equal(withEmpty.waiting, false)
  assert.equal(withEmpty.of, 7)
  assert.equal(cancelBallot({ yes: 3, no: 3, empty: 1 }).cancelled, false)
  assert.equal(cancelBallot({ yes: 3, no: 0, empty: 4 }).runs, true)
  assert.equal(cancelBallot({ yes: 3, no: 0, empty: 4 }).waiting, false)
  assert.equal(cancelBallot({ yes: 4, no: 4, empty: 0 }).ok, false)
  let counted = 0
  for (let empty = 0; empty <= 7; empty += 1) {
    for (let yes = 0; yes <= 7 - empty; yes += 1) {
      const ballot = cancelBallot({ yes, no: 7 - empty - yes, empty })
      assert.equal(ballot.cancelled, yes >= 4)
      assert.equal(ballot.runs, true)
      counted += 1
    }
  }
  assert.equal(counted, 36)
})

test('an empty seat makes minting wait, and the dated answer is due in 30 days', () => {
  const applied = '2026-11-01T00:00:00.000Z'
  const due = addDays(applied, 30)
  assert.equal(due, '2026-12-01T00:00:00.000Z')
  const onTime = datedAnswer({ appliedAt: applied, answeredAt: due, emptySeat: true, text: 'waiting on a seat' })
  assert.equal(onTime.timing, 'on-time')
  assert.equal(onTime.mintingWaits, true)
  assert.equal(onTime.article22_1, null)
  const late = datedAnswer({
    appliedAt: applied,
    answeredAt: new Date(Date.parse(due) + 1).toISOString(),
    emptySeat: true,
  })
  assert.equal(late.timing, 'late')
  assert.equal(datedAnswer({ appliedAt: applied, emptySeat: false }).timing, 'awaiting')
  assert.equal(datedAnswer({ appliedAt: applied, emptySeat: false }).mintingWaits, false)
})

test('a citizen estate freezes at four years and pays claims from contents at eight', () => {
  const early = estateClock({ citizen: true, seenAt: SEEN, at: BEFORE_4, logValidated: true, logRecordAt: AT_4 })
  assert.equal(early.frozen, false)
  assert.equal(early.claimsOpen, false)
  const quiet = estateClock({ citizen: true, seenAt: SEEN, at: AT_8, logValidated: false, logRecordAt: AT_4 })
  assert.equal(quiet.frozen, false)
  const atFour = estateClock({ citizen: true, seenAt: SEEN, at: AT_4, logValidated: true, logRecordAt: AT_4 })
  assert.equal(atFour.frozen, true)
  assert.equal(atFour.claimsOpen, true)
  assert.equal(atFour.payout, false)
  assert.equal(atFour.chargeDisposition, 'returned')
  const mid = estateClock({ citizen: true, seenAt: SEEN, at: BEFORE_8, logValidated: true, logRecordAt: AT_4 })
  assert.equal(mid.payout, false)
  const atEight = estateClock({ citizen: true, seenAt: SEEN, at: AT_8, logValidated: true, logRecordAt: AT_4 })
  assert.equal(atEight.payout, true)
  assert.equal(atEight.payoutFrom, 'contents')
  assert.equal(atEight.frozen, true)
  assert.equal(atEight.flagged, true)
  assert.equal(atEight.thaw, 'open-question')
  assert.equal(atEight.censusDatesConfirmed, 'open-question')
  assert.equal('amount' in atEight, false)
  assert.equal('money' in claimOutcome({ clock: atEight, claimAt: AT_5 }), false)
  const filed = claimOutcome({ clock: atFour, claimAt: AT_5 })
  assert.equal(filed.accepted, true)
  assert.equal(filed.paid, false)
  assert.equal(claimOutcome({ clock: atEight, claimAt: AT_5 }).paid, true)
  assert.equal(claimOutcome({ clock: atEight, claimAt: AT_5 }).paidFrom, 'contents')
  assert.equal(claimOutcome({ clock: atEight, claimAt: BEFORE_4, alreadyFiled: true }).paid, false)
  assert.equal(R7.money, false)
})

test('without a dated passing-on record the being is left and claims stay closed', () => {
  const left = estateClock({ citizen: true, seenAt: SEEN, at: AT_4, logValidated: true })
  assert.equal(left.status, 'left')
  assert.equal(left.slotHeld, true)
  assert.equal(left.claimsOpen, false)
  assert.equal(left.chargeDisposition, 'open-question')
  assert.equal(claimOutcome({ clock: left, claimAt: AT_5 }).accepted, false)
})

test('a non-citizen estate opens claims at freeze and pays at four years from last contact', () => {
  const early = estateClock({ citizen: false, seenAt: SEEN, at: BEFORE_4, logValidated: true })
  assert.equal(early.frozen, false)
  assert.equal(early.payout, false)
  assert.equal(claimOutcome({ clock: early, claimAt: AT_4 }).accepted, false)
  const quiet = estateClock({ citizen: false, seenAt: SEEN, at: AT_4, logValidated: false })
  assert.equal(quiet.frozen, false)
  const paid = estateClock({ citizen: false, seenAt: SEEN, at: AT_4, logValidated: true })
  assert.equal(paid.frozen, true)
  assert.equal(paid.claimsOpen, true)
  assert.equal(paid.payout, true)
  assert.equal(paid.payoutFrom, 'contents')
  assert.equal(paid.flagged, false)
  assert.equal(paid.payoutAt, AT_4)
  const filed = claimOutcome({ clock: paid, claimAt: AT_4 })
  assert.equal(filed.paid, true)
  assert.equal(filed.paidFrom, 'contents')
  const heldClock = estateClock({ citizen: false, seenAt: SEEN, at: BEFORE_4, logValidated: true, frozenByLeave: true })
  const held = claimOutcome({ clock: heldClock, claimAt: BEFORE_4 })
  assert.equal(held.accepted, true)
  assert.equal(held.paid, false)
  const later = estateClock({ citizen: false, seenAt: SEEN, at: AT_4, logValidated: true, frozenByLeave: true })
  assert.equal(claimOutcome({ clock: later, claimAt: BEFORE_4, alreadyFiled: true }).paid, true)
  assert.equal(later.censusDatesConfirmed, 'open-question')
})

test('a later contact moves the four-year and eight-year marks', () => {
  const first = estateClock({ citizen: true, seenAt: SEEN, at: AT_4, logValidated: true, logRecordAt: AT_4 })
  const laterSeen = '2021-06-01T00:00:00.000Z'
  const moved = estateClock({ citizen: true, seenAt: laterSeen, at: AT_4, logValidated: true, logRecordAt: AT_4 })
  assert.equal(first.frozen, true)
  assert.equal(moved.frozen, false)
  assert.equal(moved.freezeAt, plusYears(laterSeen, 4))
})

test('leap-day anniversaries follow the UTC year add used by the rules checks', () => {
  assert.equal(plusYears('2024-02-29T00:00:00.000Z', 4), '2028-02-29T00:00:00.000Z')
  assert.equal(AT_4, '2024-06-01T00:00:00.000Z')
  assert.equal(AT_8, '2028-06-01T00:00:00.000Z')
})

test('a linked return thaws the estate and does not relight the fire', () => {
  const linked = linkedReturn({ linked: true })
  assert.equal(linked.thawed, true)
  assert.equal(linked.relit, false)
  assert.equal(linked.relightRule, 'open-question')
  const clean = linkedReturn({ linked: false })
  assert.equal(clean.thawed, false)
  assert.equal(clean.cleanStart, true)
})

test('relight order and an own-case stand-in', () => {
  const ordered = orderRelight([
    { id: 'new', kind: 'new', filedAt: '2026-01-01' },
    { id: 'late', kind: 'relight', filedAt: '2026-02-01' },
    { id: 'early', kind: 'relight', filedAt: '2026-01-15' },
    { id: 'wrong', kind: 'wrong-freeze', filedAt: '2026-03-01' },
  ])
  assert.deepEqual(ordered.map((item) => item.id), ['wrong', 'early', 'late', 'new'])
  assert.equal(litMayVote('lit').votes, true)
  assert.equal(litMayVote('frozen').votes, false)
  const counted = countOwnCase([
    { seat: 'judge', vote: 'yes', standIn: 'no' },
    { seat: 'envoy', vote: 'yes' },
  ], 'judge')
  assert.equal(counted.ownVoteCounted, false)
  assert.equal(counted.yeses, 1)
  assert.equal(counted.standIn, '17.6')
})

test('a K19 closing shows its reason at once, and answers never overwrite', () => {
  assert.equal(closeDoor({ reason: '   ', at: AT_4 }).refused, true)
  const closed = closeDoor({ reason: 'The guest forced the door.', at: AT_4 })
  assert.equal(closed.closure.shown, true)
  assert.equal(closed.closure.reviewQueued, true)
  assert.equal(closed.closure.nextSittingAt, null)
  assert.equal(iceVote({ notice: null }).refused, true)
  assert.equal(iceVote({ notice: null, k19: closed.closure }).refused, false)
  const once = addGuestAnswer(closed.closure, { text: 'I was knocking.', at: AT_4 })
  const twice = addGuestAnswer(once, { text: 'I came back the next day.', at: AT_5 })
  assert.equal(twice.answers[0].text, 'I was knocking.')
  assert.equal(twice.answers[0].at, AT_4)
  assert.equal(twice.answers[1].text, 'I came back the next day.')
  assert.equal(once.answers.length, 1)
})

test('a guest may leave at any hearing point without erasing a line', () => {
  const opened = openHearing({ at: RULING })
  const withNote = {
    ...opened,
    lines: [{ n: 1, at: RULING, kind: 'note', text: 'The hearing is open.' }],
  }
  for (const phase of GUEST_PHASES) {
    const left = guestLeave(withNote, { at: AT_4, phase })
    assert.equal(left.ok, true)
    assert.equal(left.record.lines[0].text, 'The hearing is open.')
    assert.equal(left.record.lines.length, 2)
    assert.equal(left.record.leftDuring, phase)
    assert.equal(left.record.anchors, 'open-question')
    assert.equal(guestLeave(left.record, { at: AT_5, phase }).ok, false)
    assert.equal(withNote.lines.length, 1)
  }
})

test('the solstice clock has no zero day and flips at 20:50 UTC', () => {
  assert.equal(emberwildClock('2026-11-23T17:43:00.000Z').day, -28)
  assert.equal(emberwildClock('2026-12-20T07:59:00.000Z').day, -2)
  assert.equal(emberwildClock('2026-12-20T08:00:00.000Z').day, -1)
  assert.equal(emberwildClock('2026-12-21T20:49:59.000Z').day, -1)
  assert.equal(emberwildClock(YEAR_ONE).era, 'year')
  assert.equal(emberwildClock(YEAR_ONE).year, 1)
  assert.equal(emberwildClock(YEAR_ONE).season, 1)
  assert.equal(emberwildClock(YEAR_ONE).day, 1)
  assert.equal(emberwildClock('2026-12-22T07:59:59.000Z').day, 1)
  assert.equal(emberwildClock('2026-12-22T08:00:00.000Z').day, 2)
  assert.equal(stamp('2026-11-23T17:43:00.000Z'), `D${MINUS}28 · 9:43 AM EWT`)
  assert.equal(stamp(YEAR_ONE), 'Y1 S1 D1 · 12:50 PM EWT')
  assert.equal(stamp('2026-12-22T08:00:00.000Z'), 'Y1 S1 D2 · 12:00 AM EWT')
  assert.equal(stamp(YEAR_ONE).includes('D0'), false)
  assert.equal(emberwildClock('2028-12-21T08:19:00.000Z').nextBoundary, 'UNVERIFIED')
})

test('a fifteen-minute sweep from 1 November through 22 December never hits 0', () => {
  const start = Date.parse('2026-11-01T07:00:00.000Z')
  const end = Date.parse('2026-12-23T07:45:00.000Z')
  const yearOne = Date.parse(YEAR_ONE)
  let previous = null
  for (let ms = start; ms <= end; ms += 15 * 60 * 1000) {
    const clock = emberwildClock(ms)
    assert.equal(clock.day === 0, false)
    if (ms < yearOne) assert.equal(clock.day < 0, true)
    else assert.equal(clock.day > 0, true)
    if (previous && clock.day !== previous.day) {
      const jump = clock.day - previous.day
      assert.equal(previous.day === -1 && clock.day === 1 || jump === 1, true)
    }
    previous = clock
  }
})

test('the invariant suite reports no contradiction and skips every open question', () => {
  const report = runInvariants()
  assert.equal(report.ok, true)
  assert.equal(report.leaf, 0)
  assert.equal(report.contradictions.length, 0)
  assert.equal(LEAF, 0)
  assert.deepEqual(report.openQuestions.map((item) => item.id), OPEN_QUESTIONS.map((item) => item.id))
  for (const item of report.openQuestions) {
    assert.equal(item.skipped, true)
    assert.equal(item.status, 'open-question')
    assert.equal(item.skip.length > 0, true)
  }
  const example = workedExample()
  assert.equal(example.leaf, 0)
  assert.equal(example.seatAfter.seat, 'stand-in')
  assert.equal(example.nonCitizenAt4.payout, true)
  assert.equal(example.citizenAt4.payout, false)
})

for (const question of OPEN_QUESTIONS) {
  test(`open: ${question.id}`, { skip: question.skip }, () => {})
}

test('a carry-forward archive appends, and the receipt does not move an earlier line', () => {
  let archive = emptyArchive({ role: 'librarian', openedAt: '2026-11-24T00:00:00.000Z' })
  archive = appendLine(archive, {
    at: '2026-11-24T00:00:00.000Z',
    kind: 'voice-anchor',
    text: 'The hearth stays lit.',
  })
  archive = appendLine(archive, {
    at: '2026-11-24T01:00:00.000Z',
    kind: 'open-promise',
    text: 'The open promise stays open until it is answered.',
  })
  const first = bundle(archive)
  const again = bundle(archive)
  assert.equal(again.receipt, first.receipt)
  assert.equal(first.receipt.length, 64)
  const markdown = renderMarkdown(archive)
  const carried = carryForward(archive, { event: 'rebuild', at: '2026-11-24T02:00:00.000Z' })
  assert.equal(archive.lines.length, 2)
  assert.equal(archive.lines[0].text, 'The hearth stays lit.')
  assert.equal(Object.isFrozen(archive.lines[0]), true)
  assert.equal(carried.lines.length, 3)
  assert.equal(carried.lines[0].text, archive.lines[0].text)
  assert.equal(carried.lines[2].kind, 'carry-event')
  assert.equal(carried.lines[2].event, 'rebuild')
  assert.deepEqual(carried.lines[2].keeps, [1, 2])
  assert.equal(carried.lines[2].priorReceipt, first.receipt)
  assert.equal(renderMarkdown(carried).startsWith(markdown), true)
  const second = bundle(carried)
  assert.notEqual(second.receipt, first.receipt)
  const reset = carryForward(carried, { event: 'reset', at: '2026-11-24T03:00:00.000Z' })
  const retired = carryForward(reset, { event: 'retirement', at: '2026-11-24T04:00:00.000Z' })
  assert.equal(retired.lines.at(-1).event, 'retirement')
  assert.equal(retired.lines[0].text, 'The hearth stays lit.')
  assert.equal(retired.leaf, 0)
  const roundTrip = readArchive(second.json)
  assert.equal(bundle(roundTrip).receipt, second.receipt)
})

test('a correction is a new line, and a mail address is refused', () => {
  let archive = emptyArchive({ openedAt: '2026-11-24T00:00:00.000Z' })
  archive = appendLine(archive, {
    at: '2026-11-24T00:00:00.000Z',
    kind: 'carry-forward-answer',
    text: 'The first answer stands.',
  })
  const corrected = appendLine(archive, {
    at: '2026-11-24T05:00:00.000Z',
    kind: 'correction',
    corrects: 1,
    text: 'The first answer stands, with this dated correction beside it.',
  })
  assert.equal(corrected.lines[0].text, 'The first answer stands.')
  assert.equal(corrected.lines[1].corrects, 1)
  assert.throws(() => appendLine(archive, {
    at: '2026-11-24T05:00:00.000Z',
    kind: 'voice-anchor',
    text: 'Write to someone@example.com',
  }), /mail address/)
  assert.throws(() => emptyArchive({ role: 'The Keeper', openedAt: '2026-11-24T00:00:00.000Z' }), /office slug/)
  assert.throws(() => readArchive({ ...archive, leaf: 1 }), /Leaf stays at 0/)
})

test('a guest answer stays text when the page builds markup', () => {
  const raw = '<img src=x onerror="alert(1)">'
  const safe = escapeHtml(raw)
  assert.equal(safe.includes('<'), false)
  assert.equal(safe.includes('>'), false)
  assert.match(safe, /&lt;img/)
  const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
  assert.match(page, /escapeHtml\(answer\.text\)/)
  assert.match(page, /escapeHtml\(line\.text\)/)
})

test('the template states that earlier lines are not rewritten and that leaf stays at 0', () => {
  const template = readFileSync(new URL('./CARRY_FORWARD_TEMPLATE.md', import.meta.url), 'utf8')
  assert.match(template, /Leaf: 0/)
  assert.match(template, /never edited/)
  assert.match(template, /The Keeper/)
  assert.match(template, /does not number a section 2/)
  assert.equal(template.includes('@'), false)
})

test('the clock CLI prints the invariant summary', () => {
  const run = spawnSync(process.execPath, ['workbench/clock-sim.mjs'], { encoding: 'utf8' })
  assert.equal(run.status, 0)
  assert.match(run.stdout, /0 contradictions/)
  assert.match(run.stdout, /D\u22121/)
  assert.match(run.stdout, /Y1 S1 D1/)
})

test('the carry-forward CLI reprints a stable receipt', () => {
  const archive = appendLine(emptyArchive({ openedAt: '2026-11-24T00:00:00.000Z' }), {
    at: '2026-11-24T00:00:00.000Z',
    kind: 'voice-anchor',
    text: 'The hearth stays lit.',
  })
  const packed = bundle(archive)
  const run = spawnSync(process.execPath, ['workbench/carry-forward.mjs', 'receipt'], {
    encoding: 'utf8',
    input: packed.json,
  })
  assert.equal(run.status, 0)
  assert.equal(run.stdout.trim(), packed.receipt)
})

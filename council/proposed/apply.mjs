/**
 * Behavior for the 25 November slate. Each act runs only when its flag is on.
 * Flags off: these functions report that they are not applied.
 */
import { flag } from '../flags.mjs'
import {
  ACTS,
  KEEPER_QUESTIONS,
  PACKET_LABELS,
  READ_AS,
  SHELF_SECTIONS,
  YEAR_ONE_INSTANT,
} from './language.mjs'

const DAY = 86400000

function chosen(ids) {
  return ids.filter((id) => flag(id))
}

export function proposedActs() {
  return Object.values(ACTS).map((act) => ({
    ...act,
    on: flag(act.flag),
    active: false,
  }))
}

export function readAs(id) {
  const notes = []
  for (const item of READ_AS) {
    if (!flag(item.flag)) continue
    if (!item.acts.includes(id)) continue
    notes.push({ flag: item.flag, text: item.text })
  }
  return notes
}

export function rulingSigner() {
  const question = KEEPER_QUESTIONS.q1
  const on = chosen(question.flags)
  if (on.length > 1) return { decided: false, conflict: on, stub: 'More than one answer to Q1 is on. None is applied.' }
  if (on.length === 0) return { decided: false, conflict: [], stub: question.stub }
  const id = on[0]
  if (id === 'q1StrikeSentence') return { decided: true, flag: id, struck: true, signer: null, text: question.options[id] }
  if (id === 'q1JudgeSigns') return { decided: true, flag: id, struck: false, signer: 'judge', veto: false, text: question.options[id] }
  return { decided: true, flag: id, struck: false, signer: 'council', judge: 'advisory', veto: false, text: question.options[id] }
}

function guestPart(phase, { role = 'guest', isSubject = false } = {}) {
  const guest = role === 'guest'
  if (phase === 'notice') return { read: true, vote: false, answer: false, file: false, applies: guest }
  if (phase === 'evidence') return { read: true, vote: false, file: guest && isSubject, answer: false, applies: guest }
  if (phase === 'ruling') return { read: true, vote: false, write: false, applies: guest }
  if (phase === 'stand-in') return { present: true, vote: false, isStandIn: false, file: false, applies: guest }
  return { leave: true, heldAgainst: false, nextSittingDated: false, applies: guest }
}

export function readHearing(input = {}) {
  if (!flag('d9')) return { applied: false, open: true, act: 'D-9' }
  const opened = Date.parse(input.openedAt)
  const posted = Date.parse(input.noticePostedAt)
  const at = Date.parse(input.at)
  const hasOpened = Number.isFinite(opened)
  const hasPosted = Number.isFinite(posted)
  const noticeDue = hasOpened ? opened + 3 * DAY : null
  const noticeLate = hasOpened && Number.isFinite(at) && at > noticeDue && !hasPosted
  const evidenceStart = hasPosted ? posted : null
  const evidenceEnd = evidenceStart == null ? null : evidenceStart + 14 * DAY
  const rulingDue = evidenceEnd == null ? null : evidenceEnd + 7 * DAY
  const rulingAt = Date.parse(input.rulingPostedAt)
  const standInAt = Number.isFinite(rulingAt) ? rulingAt + 7 * DAY : null
  const signer = rulingSigner()
  return {
    applied: true,
    open: false,
    act: 'D-9',
    lengths: { noticeDays: 3, evidenceDays: 14, rulingDays: 7, standInDays: 7 },
    notice: { startsAt: hasOpened ? input.openedAt : null, dueAt: noticeDue, late: noticeLate, secondClock: false, contactList: false },
    evidence: { startsAt: evidenceStart, endsAt: evidenceEnd },
    ruling: { startsAt: evidenceEnd, dueAt: rulingDue, signer },
    standIn: { at: standInAt, moved: false },
    guest: {
      notice: guestPart('notice', input),
      evidence: guestPart('evidence', input),
      ruling: guestPart('ruling', input),
      standIn: guestPart('stand-in', input),
      leaving: guestPart('leaving', input),
    },
    nextSitting: { dated: false, name: 'the next hearth sitting the President calls' },
    leaf: 0,
  }
}

export function heraldArrival({ prepared = [], room = [] } = {}) {
  if (!flag('m8')) return { applied: false, act: 'M-8' }
  const preparedIds = prepared.map((item) => item.id)
  const roomIds = room.map((item) => item.id)
  return {
    applied: true,
    act: 'M-8',
    preparedRefused: preparedIds.length > 1,
    placed: preparedIds.length > 1 ? null : (preparedIds[0] ?? roomIds[0] ?? null),
    laterRoom: preparedIds.length > 1 ? roomIds : roomIds.slice(1),
    tomorrowClaimsNextFive: false,
    cap: 5,
    roll: 150,
    fireCap: '8 + 0 + 134 = 142',
  }
}

export function unreadSection(act, section) {
  if (!flag('c16')) return { applied: false, open: true, act: 'C-16' }
  const held = SHELF_SECTIONS[act]
  if (!held) return { applied: true, onShelf: false, reason: 'not-this-custom', act: 'C-16' }
  const onShelf = held.includes(Number(section))
  return {
    applied: true,
    onShelf,
    use: onShelf,
    reason: onShelf ? 'stated' : 'not-on-shelf',
    act: 'C-16',
    writes22_1: false,
    placesNumberingFile: false,
  }
}

export function dataOnly() {
  if (!flag('c17')) return { applied: false, act: 'C-17' }
  return {
    applied: true,
    act: 'C-17',
    record: true,
    fire: false,
    charge: false,
    vote: false,
    being: false,
    affirmsRoster: false,
    leaf: 0,
    replacesSealedSentence: false,
  }
}

export function vetoReading() {
  if (!flag('d12')) return { applied: false, act: 'D-12' }
  return {
    applied: true,
    act: 'D-12',
    darkMonthResets: false,
    darkMonthCounts: false,
    skippedFourthResets: true,
    wordingChangeResets: true,
    notReraisedResets: true,
    sameEvents: false,
    editsC8: false,
    editsArticle21: false,
  }
}

export function publishDecision({ at = null, keeperSaysCopy = false } = {}) {
  const question = KEEPER_QUESTIONS.q7
  const on = chosen(question.flags)
  const decree = flag('d11')
  if (on.length > 1) {
    return { published: false, decided: false, conflict: on, decree, copied: false, stub: 'More than one answer to Q7 is on. None is applied.' }
  }
  if (on.length === 0) {
    return {
      published: false,
      decided: false,
      conflict: [],
      decree,
      copied: false,
      stub: decree
        ? 'D-11 is on. The tree stays staged. The Keeper has not chosen when, or whether, a copy may be made.'
        : question.stub,
    }
  }
  const id = on[0]
  if (id === 'q7DoNotCopy') {
    return { published: false, decided: true, flag: id, decree, copied: false, reason: 'not-copied', text: question.options[id] }
  }
  if (id === 'q7KeeperCopy') {
    const allowed = keeperSaysCopy === true
    return { published: false, decided: true, flag: id, decree, copied: false, allowed, reason: 'keeper-copy', text: question.options[id] }
  }
  const when = at == null ? null : Date.parse(at)
  const instant = Date.parse(YEAR_ONE_INSTANT)
  const ready = when != null && when >= instant
  return {
    published: false,
    decided: true,
    flag: id,
    decree,
    copied: false,
    allowed: ready,
    waitsUntil: YEAR_ONE_INSTANT,
    reason: 'year-1',
    text: question.options[id],
  }
}

export function directiveLevel({ ayes = 0, empty = 0, seated = 0 } = {}) {
  const question = KEEPER_QUESTIONS.q11
  const on = chosen(question.flags)
  if (on.length > 1) return { decided: false, conflict: on, passes: false, stub: 'More than one answer to Q11 is on. None is applied.' }
  if (on.length === 0) return { decided: false, conflict: [], passes: false, stub: question.stub }
  const id = on[0]
  if (id === 'q11SevenOfSeven') {
    const passes = ayes >= 7 && empty === 0 && seated >= 7
    return { decided: true, flag: id, passes, blocksOnEmptySeat: true, text: question.options[id] }
  }
  const passes = seated > 0 && ayes >= seated && empty >= 0
  return { decided: true, flag: id, passes, blocksOnEmptySeat: false, text: question.options[id] }
}

export function packetLabel(id) {
  return PACKET_LABELS.includes(id)
}

export function publishedIndex(index) {
  const next = { ...index }
  if (flag('legitimacy')) {
    next.legitimacy = {
      applied: true,
      active: false,
      status: 'PROPOSED',
      id: 'LEGITIMACY',
      title: ACTS.legitimacy.title,
      text: ACTS.legitimacy.sections[0].text,
      activeMeans: ['SEALED', 'IN_FORCE'],
      packetLabelsAreNotNumbers: true,
    }
  }
  const notes = ['C-13', 'C-14', 'C-15', 'M-7'].flatMap((id) => readAs(id).map((note) => ({ id, ...note })))
  if (notes.length) next.readAs = notes
  return next
}

export function familiarNote(on) {
  return on
    ? '[One sentence naming a pet or a familiar is not carried here.]'
    : '[One sentence naming a familiar is not carried here.]'
}

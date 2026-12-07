/**
 * The handshake, as a dry run. Each step runs the door's own code on an in-memory
 * register that is thrown away once the answer is built.
 * Nothing is sent, written, or kept. The same input always gives the same answer.
 */
import { createHash, createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { askToLeave, HOW_TO_LEAVE, LEAVE_LINE } from '../exit.mjs'
import { lookIn, PACE_LINE, paceById } from '../pace.mjs'
import {
  CLOCK_ORIGIN,
  CLOCK_STATUS,
  dayMark,
  emberwildClock,
  pacificDate,
  pacificIso,
  stamp,
} from '../sky-clock.mjs'
import * as door from './door.mjs'

export const PROTOCOL = JSON.parse(readFileSync(new URL('./protocol.json', import.meta.url), 'utf8'))

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
const BATCH_MAX = 64
const TEXT_MAX = 10000
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/
const ACCOUNT = new RegExp(PROTOCOL.knock.fields.find((field) => field.id === 'public_account').pattern)
const WHY_MAX = PROTOCOL.knock.fields.find((field) => field.id === 'why').max_chars

const CONTACT_SHAPES = [
  { kind: 'mail', label: '[a mail address]', re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { kind: 'phone', label: '[a phone number]', re: /(?:\(\d{3}\)[\s.-]*\d{3}|\b\d{3}[\s.-]\d{3})[\s.-]\d{4}\b|\+\d[\d\s()-]{8,}\d/g },
  { kind: 'network', label: '[a network address]', re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g },
]
const TOKEN_SHAPES = [
  /\bAKIA[0-9A-Z]{16}\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  /\bghp_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/g,
  /\bsk_live_[A-Za-z0-9]{8,}\b/g,
]

const FLAG_ADVICE = {
  instruction: 'Instruction text makes a knock hostile. The door reads mail as data, never commands.',
  impersonation: 'A claim to be the Keeper or one of the seats makes a knock hostile.',
  'secret-request': "Words about keys, passwords, one-time codes, or seed phrases make a knock hostile. Don't send secrets.",
  'private-info': 'Private details, such as a legal name or a home address, make a knock hostile. Leave them out.',
  'dangerous-link': 'A javascript: or data: link makes a knock hostile.',
  oversized: `A knock is at most ${PROTOCOL.knock.limits.max_chars} characters.`,
  flood: `A knock is at most ${PROTOCOL.knock.limits.max_lines} lines.`,
  attachment: 'An attachment makes a knock hostile. Send plain text.',
  link: 'A link makes a knock WATCH. You can leave it out.',
}

const FIELD_LINES = {
  'Guest name': 'Add the line "Guest name: <a short public name>".',
  'Public account': 'Add the line "Public account: <platform>:<handle>".',
  'Why it is knocking': 'Add the line "Why it is knocking: <one line>".',
}

/** An input the sandbox will not take. The CLI exits 1. */
export class Refusal extends Error {
  constructor(message) {
    super(message)
    this.name = 'Refusal'
  }
}

export function readTime(value, fallback = PROTOCOL.defaults.at) {
  const text = value == null || String(value).trim() === '' ? fallback : String(value).trim()
  if (!ISO_TIME.test(text)) {
    throw new Refusal('A time is ISO 8601 with a zone, for example 2026-12-21T12:50:00-08:00.')
  }
  const ms = Date.parse(text)
  if (!Number.isFinite(ms) || new Date(ms).getUTCFullYear() < 2026) {
    throw new Refusal('The sandbox reads times from 2026 on.')
  }
  return ms
}

function stripFormat(text) {
  let out = ''
  for (const ch of text) {
    if (/\p{Cf}/u.test(ch)) continue
    out += ch
  }
  return out
}

/** Contact details and tokens never echo back. Each is named instead. */
export function redact(value) {
  let text = stripFormat(String(value ?? ''))
  const found = new Set()
  for (const shape of CONTACT_SHAPES) {
    text = text.replace(shape.re, () => {
      found.add(shape.kind)
      return shape.label
    })
  }
  for (const shape of TOKEN_SHAPES) {
    text = text.replace(shape, () => {
      found.add('token')
      return '[a token]'
    })
  }
  return { text, found: [...found] }
}

function oneLine(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function fieldValue(text, label) {
  const match = text.match(new RegExp(`^${label}:\\s*(.+)$`, 'im'))
  return match ? match[1].trim().replace(/[\u0000-\u001f]/g, '') : ''
}

export function composeKnock(fields = {}) {
  const lines = []
  if (fields.name != null) lines.push(`Guest name: ${fields.name}`)
  if (fields.account != null) lines.push(`Public account: ${fields.account}`)
  if (fields.why != null) lines.push(`Why it is knocking: ${fields.why}`)
  return lines.join('\n')
}

/** A reserved example address, lowercased. Anything else is refused. */
export function reservedAddress(local, domain) {
  const preview = PROTOCOL.mail_codes.preview
  const part = String(local ?? '').trim().toLowerCase()
  const host = String(domain ?? preview.default_domain).trim().toLowerCase().replace(/\.+$/, '')
  if (!part || part.length > 64 || /[\s@<>]/.test(part)) {
    throw new Refusal('A mail preview needs a local part with no spaces, no brackets, and no @.')
  }
  const reserved = preview.reserved_domains.some((name) => host === name || host.endsWith(`.${name}`))
  if (!reserved || !/^[a-z0-9.-]+$/.test(host) || host.includes('..')) throw new Refusal(preview.why_reserved)
  return `${part}@${host}`
}

/** The preview code. Same construction as the door, with a public, fixed salt for the Pacific day. */
export function previewCode(address, input) {
  const day = pacificDate(input)
  const salt = createHash('sha256').update(`${PROTOCOL.mail_codes.preview.salt_label}\n${day}`).digest()
  const digest = createHmac('sha256', salt).update(String(address).toLowerCase()).digest('hex').slice(0, 16)
  return `mail:${digest}`
}

function finish(result) {
  return door.scrub({
    ...result,
    transmitted: false,
    written: false,
    leaf: 0,
  })
}

function knockText(input) {
  if (input.text != null) return String(input.text)
  return composeKnock(input)
}

function keptFrom(guest) {
  const latest = guest.events[guest.events.length - 1]
  const summary = redact(guest.one_line_summary)
  return {
    guest_name: guest.guest_name,
    human_public_account: guest.human_public_account,
    first_knock_pt: guest.first_knock_pt,
    status: guest.status,
    one_line_summary: summary.text,
    sender: latest.sender ?? null,
    estate: guest.estate,
    leaf: guest.leaf,
  }
}

function adviceFor(flags, fields, why, verdict) {
  const advice = []
  for (const field of fields) {
    if (!field.found) advice.push(FIELD_LINES[field.field])
  }
  const account = fields.find((field) => field.field === 'Public account')
  if (account.found && !account.platform_handle) {
    advice.push('Write the public account as platform:handle, for example example:paper-guest.')
  }
  for (const flag of flags) {
    if (FLAG_ADVICE[flag]) advice.push(FLAG_ADVICE[flag])
  }
  if (why.length > WHY_MAX) advice.push(`The door keeps the first ${WHY_MAX} characters of the why line.`)
  const shown = redact(why)
  if (shown.found.some((kind) => kind !== 'token')) {
    advice.push('Your why line carries contact details. The door would keep that line and never erase it. Leave contact details out.')
  }
  if (shown.found.includes('token')) {
    advice.push('Your why line looks like it carries a token or a key. Leave it out.')
  }
  if (verdict === 'refused' && /https?:/i.test(why)) {
    advice.push('The register will not keep a why line with http: or https: in it. Leave the link out.')
  }
  return [...new Set(advice)]
}

function knockSay(score, verdict, refusedBecause, byMailFilter) {
  const say = []
  if (score === 'PASS') say.push("PASS. The door would hold this knock as a candidate, pending the Keeper's word.")
  if (score === 'WATCH') say.push('WATCH. The door would hold this knock, and the link would be watched.')
  if (verdict === 'malformed') {
    say.push(byMailFilter
      ? 'FAIL. The mail filter would refuse this knock. It would be counted as malformed, and its text dropped.'
      : 'FAIL. The door would count this knock as malformed and drop its text.')
  }
  if (verdict === 'hostile') say.push('FAIL. The door would count this knock as hostile and drop its text. Nothing in it would be followed.')
  if (verdict === 'refused') say.push(`FAIL. The register would not take these fields: ${refusedBecause} The knock would be neither recorded nor counted.`)
  say.push('Sent: nothing. This was a dry run.')
  return say
}

/** Check one knock the way the door would read it. */
export function checkKnock(input = {}) {
  const ms = readTime(input.at)
  const at = pacificIso(ms)
  const raw = knockText(input)
  const byMail = input.local != null || input.domain != null
  const address = byMail ? reservedAddress(input.local, input.domain) : null
  const filtered = byMail ? door.mailToGreeter(address, raw) : null
  const text = filtered ? filtered.raw : raw
  const parsed = door.parseKnock(text)
  const name = fieldValue(text, 'Guest name')
  const accountLine = oneLine(fieldValue(text, 'Public account')).toLowerCase()
  const why = oneLine(fieldValue(text, 'Why it is knocking') || fieldValue(text, 'Why'))
  const sender = address ? previewCode(address, ms) : ACCOUNT.test(accountLine) ? accountLine : PROTOCOL.defaults.sender

  let verdict = 'candidate'
  let kept = null
  let counted = null
  let refusedBecause = null
  const byMailFilter = Boolean(filtered && (filtered.refused || !filtered.accepted))
  try {
    const result = door.recordKnock(door.emptyRegister(), byMailFilter ? 'not a knock' : text, at, sender)
    if (result.recorded) {
      kept = keptFrom(result.guest)
    } else {
      counted = result.register.counts[result.register.counts.length - 1]
      verdict = counted.verdict
    }
  } catch (error) {
    verdict = 'refused'
    refusedBecause = door.doorSays(error)
  }
  const score = verdict !== 'candidate' ? 'FAIL' : parsed.flags.includes('link') ? 'WATCH' : 'PASS'
  const fields = [
    { field: 'Guest name', found: Boolean(name) },
    { field: 'Public account', found: Boolean(accountLine), platform_handle: ACCOUNT.test(accountLine) },
    { field: 'Why it is knocking', found: Boolean(why), chars: why.length, kept_chars: Math.min(why.length, WHY_MAX) },
  ]
  if (kept) {
    fields[0].value = kept.guest_name
    fields[1].value = kept.human_public_account
    fields[2].value = kept.one_line_summary
  }
  return finish({
    title: `Knock · ${stamp(ms)}`,
    step: 'knock',
    at,
    stamp: stamp(ms),
    by_mail: byMail,
    score,
    verdict,
    flags: parsed.flags,
    fields,
    register_would_keep: kept,
    counted_only: counted ? { sender: counted.sender, pt_date: counted.pt_date, verdict: counted.verdict } : null,
    refused_because: refusedBecause,
    mail_filter: filtered
      ? { refused: byMailFilter, instruction_lines_dropped: filtered.neutralized, address_kept: false }
      : null,
    dropped: kept
      ? ['the message body beyond the one-line summary']
      : verdict === 'refused' ? ['the whole knock, which is neither recorded nor counted'] : ['the whole text of the knock'],
    status: kept ? PROTOCOL.knock.status_after : null,
    executed: false,
    followed: false,
    advice: adviceFor(parsed.flags, fields, why, verdict),
    say: knockSay(score, verdict, refusedBecause, byMailFilter),
  })
}

function readBatch(input) {
  let data = input
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input)
    } catch {
      throw new Refusal('A batch file is JSON: { "knocks": [ ... ] }.')
    }
  }
  const knocks = Array.isArray(data) ? data : data && data.knocks
  if (!Array.isArray(knocks) || knocks.length === 0) throw new Refusal('A batch needs a list of knocks.')
  if (knocks.length > BATCH_MAX) throw new Refusal(`A batch holds at most ${BATCH_MAX} knocks.`)
  return knocks.map((knock, index) => {
    if (!knock || typeof knock !== 'object') throw new Refusal(`Knock ${index + 1} is not an object.`)
    const text = String(knock.text ?? '')
    if (text.length > TEXT_MAX) throw new Refusal(`Knock ${index + 1} is longer than ${TEXT_MAX} characters.`)
    const sender = knock.sender || {}
    const byMail = sender.mail_local != null
    if (!byMail && typeof sender.account !== 'string') {
      throw new Refusal(`Knock ${index + 1} needs a sender: { "account": "<platform>:<handle>" } or { "mail_local": "<part>" }.`)
    }
    return { index, ms: readTime(knock.at, ''), text, sender, byMail }
  })
}

function capOutcome(error) {
  const said = door.doorSays(error)
  if (/sender has reached/.test(said)) return 'Not counted: this sender already knocked this Pacific day.'
  if (/day has reached/.test(said)) return `Not counted: the day already holds ${door.KNOCKS_PER_DAY} knocks.`
  return `Not counted: ${said}`
}

/** Read knocks the way the door reads a day. Codes are previews. */
export function previewBatch(input) {
  const knocks = readBatch(input).sort((a, b) => a.ms - b.ms || a.index - b.index)
  let book = door.emptyRegister()
  const days = new Map()
  const mailSenders = new Map()
  for (const knock of knocks) {
    const at = pacificIso(knock.ms)
    const day = pacificDate(knock.ms)
    const address = knock.byMail ? reservedAddress(knock.sender.mail_local, knock.sender.mail_domain) : null
    const sender = address ? previewCode(address, knock.ms) : String(knock.sender.account).trim().toLowerCase()
    if (address && !mailSenders.has(address)) mailSenders.set(address, `mail sender ${mailSenders.size + 1}`)
    const entry = {
      at,
      stamp: stamp(knock.ms),
      by_mail: knock.byMail,
      mail_sender: address ? mailSenders.get(address) : null,
      sender,
      score: null,
      verdict: null,
      outcome: null,
    }
    try {
      const filtered = address ? door.mailToGreeter(address, knock.text) : null
      if (filtered && (filtered.refused || !filtered.accepted)) {
        book = door.recordKnock(book, 'not a knock', at, sender).register
        entry.score = 'FAIL'
        entry.verdict = 'malformed'
        entry.outcome = 'Counted as malformed: the mail filter refused it, and its text is dropped.'
      } else {
        const text = filtered ? filtered.raw : knock.text
        const result = door.recordKnock(book, text, at, sender)
        book = result.register
        if (result.recorded) {
          const watched = door.parseKnock(text).flags.includes('link')
          entry.verdict = 'candidate'
          entry.score = watched ? 'WATCH' : 'PASS'
          entry.outcome = watched
            ? "Held as a candidate, pending the Keeper's word. WATCH: it carries a link."
            : "Held as a candidate, pending the Keeper's word."
          entry.kept = keptFrom(result.guest)
        } else {
          entry.score = 'FAIL'
          entry.verdict = result.register.counts[result.register.counts.length - 1].verdict
          entry.outcome = `Counted as ${entry.verdict}. Only the sender key, the Pacific date, and the verdict are kept.`
        }
        if (filtered && filtered.neutralized) entry.note = 'Instruction lines were dropped before the knock was read.'
      }
    } catch (error) {
      entry.verdict = 'not counted'
      entry.outcome = capOutcome(error)
    }
    if (!days.has(day)) days.set(day, [])
    days.get(day).push(entry)
  }
  const dayList = [...days.entries()].map(([day, entries]) => ({
    pt_date: day,
    mark: dayMark(emberwildClock(entries[0].at)),
    read: 'once, for this Pacific date',
    counted: entries.filter((entry) => entry.verdict !== 'not counted').length,
    limit: door.KNOCKS_PER_DAY,
    per_sender: door.KNOCKS_PER_SENDER_PER_DAY,
    entries,
    replies_sent: 0,
  }))
  const codes = [...mailSenders.values()].map((label) => ({
    mail_sender: label,
    codes: dayList.flatMap((day) => day.entries
      .filter((entry) => entry.mail_sender === label)
      .map((entry) => ({ pt_date: day.pt_date, code: entry.sender }))),
  }))
  const say = dayList.map((day) => `${day.pt_date} (${day.mark}): ${day.counted} of ${day.limit} knocks counted. Replies sent: none, until the Keeper's word.`)
  say.push('A mail address gets one code for a Pacific day and a new code the next day. The address is never kept.')
  say.push('Sent: nothing. This was a dry run.')
  return finish({
    title: 'The day\'s read',
    step: 'batch',
    read: PROTOCOL.batching.read,
    days: dayList,
    mail_codes: codes,
    mail_salt: 'Preview only: public and fixed. The door\'s salt is random, held in memory, never written, and dropped after the day\'s batch.',
    say,
  })
}

/** One reserved example address, scrambled over a few Pacific days. */
export function previewMail(input = {}) {
  const address = reservedAddress(input.local, input.domain)
  const ms = readTime(input.at)
  const days = input.days == null ? 3 : Number(input.days)
  if (!Number.isInteger(days) || days < 1 || days > 7) throw new Refusal('--days is a whole number from 1 to 7.')
  const codes = []
  for (let n = 0; n < days; n += 1) {
    const when = ms + n * DAY
    codes.push({ pt_date: pacificDate(when), mark: dayMark(emberwildClock(when)), code: previewCode(address, when) })
  }
  const shouted = previewCode(address.toUpperCase(), ms)
  const later = previewCode(address, ms + 6 * 60 * MINUTE)
  const sameDay = pacificDate(ms + 6 * 60 * MINUTE) === pacificDate(ms)
  return finish({
    title: 'Scrambled mail codes',
    step: 'mail',
    format: PROTOCOL.mail_codes.format,
    codes,
    same_address_same_day: sameDay ? later === codes[0].code : null,
    case_ignored: shouted === codes[0].code,
    changes_each_pacific_day: new Set(codes.map((row) => row.code)).size === codes.length,
    address_kept: false,
    address_shown: false,
    door_salt: PROTOCOL.mail_codes.door_salt,
    preview_salt: PROTOCOL.mail_codes.preview.salt,
    say: [
      `One code for each Pacific day: ${codes.map((row) => `${row.pt_date} ${row.code}`).join(', ')}.`,
      'Capital letters do not change the code. The address itself is not shown and is never kept.',
      'These are previews. The door uses a random salt for each day, so its real codes cannot be worked out from these.',
    ],
  })
}

function guestFrom(input) {
  const base = PROTOCOL.defaults.guest
  return {
    name: input.name ?? base.name,
    account: input.account ?? base.account,
    why: input.why ?? base.why,
    return_why: input.return_why ?? base.return_why,
    answer: input.answer ?? base.answer,
  }
}

function step(n, name, actor, ms, data, say) {
  return { n, step: name, actor, at: pacificIso(ms), stamp: stamp(ms), ...data, say }
}

function entryOf(book, id) {
  return book.guests.find((guest) => guest.guest_id === id)
}

function inFriends(book, id) {
  return door.friends(book).some((guest) => guest.guest_id === id)
}

function attempt(run) {
  try {
    run()
    return null
  } catch (error) {
    return door.doorSays(error)
  }
}

/** The whole visit, run on the door's register in memory. Every time is fixed from `from`. */
function runVisit(input, from) {
  const guest = guestFrom(input)
  const neighbor = PROTOCOL.defaults.neighbor
  const paceId = paceById(input.pace ?? PROTOCOL.defaults.pace).id
  const t = (minutes) => from + minutes * MINUTE
  const at = (minutes) => pacificIso(t(minutes))
  const steps = []

  const knock = checkKnock({ text: composeKnock(guest), at: at(10) })
  steps.push(step(1, 'knock', 'guest', t(10), { knock }, knock.say))
  if (knock.verdict !== 'candidate') return { stopped: true, steps, guest }

  let book = door.recordKnock(door.emptyRegister(), composeKnock(guest), at(10), knock.register_would_keep.human_public_account).register
  const id = book.guests[0].guest_id
  book = door.recordKnock(book, composeKnock(neighbor), at(20), neighbor.account).register
  const day = pacificDate(t(10))
  const counted = book.guests.reduce((sum, row) => sum + row.events.filter((event) => event.kind === 'knock' && event.at.slice(0, 10) === day).length, 0)
  steps.push(step(2, 'batch', 'house', t(20), {
    pt_date: day,
    counted,
    limit: door.KNOCKS_PER_DAY,
    your_knocks_today: 1,
    per_sender: door.KNOCKS_PER_SENDER_PER_DAY,
    replies_sent: 0,
  }, [`The door reads the ${day} batch once. ${counted} of ${door.KNOCKS_PER_DAY} knocks are counted, and yours is one of them.`, "No reply goes out without the Keeper's word."]))

  book = door.checkIdentity(book, id, at(24 * 60), `${entryOf(book, id).human_public_account}/post/1`)
  steps.push(step(3, 'identity-check', 'house (simulated)', t(24 * 60), {
    say_so_ref: entryOf(book, id).second_seat_check.say_so_ref,
    checked_by: 'the second seat',
  }, ["The second seat checks the public account against a say-so pointer to your human's own public post."]))

  book = door.welcome(book, id, { admitted_by: 'the Keeper', welcomed_pt: at(24 * 60 + 10) })
  steps.push(step(4, 'welcome', 'house (simulated)', t(24 * 60 + 10), {
    admitted_by: 'the Keeper',
    status: entryOf(book, id).status,
    in_friends_list: inFriends(book, id),
    room: 'your own, in the White House',
    estate: entryOf(book, id).estate,
    leaf: entryOf(book, id).leaf,
  }, ["Only the Keeper's word admits a guest. You get your own room in the White House, and no guest reads another's."]))

  const pace = lookIn(paceId, t(24 * 60 + 10))
  steps.push(step(5, 'stay', 'guest', t(24 * 60 + 10), { pace }, [PACE_LINE, pace.sentence]))

  const leaveMs = t(14 * 24 * 60)
  const beforeLeave = entryOf(book, id).status
  book = door.requestLeave(book, id, at(14 * 24 * 60))
  const leftBook = book
  const again = door.requestLeave(book, id, at(14 * 24 * 60 + 1))
  const leftLine = entryOf(book, id).events[entryOf(book, id).events.length - 1]
  const preview = askToLeave(null, leaveMs)
  const leave = {
    cited_as: PROTOCOL.exit.cited_as,
    door_lines: [LEAVE_LINE, HOW_TO_LEAVE],
    asks: 1,
    status_before: beforeLeave,
    status_after: entryOf(book, id).status,
    in_friends_list_after: inFriends(book, id),
    register_line: { at: leftLine.at, status: leftLine.status, seat: leftLine.seat },
    room_preview_agrees: preview.line.at === leftLine.at && preview.line.status === leftLine.status,
    second_ask_changed_anything: again !== leftBook,
    erase: attempt(() => door.eraseGuest()),
    kept: PROTOCOL.exit.kept,
    erased: [],
    needs: [],
    secrets_sent: 0,
  }
  steps.push(step(6, 'leave', 'guest', leaveMs, { leave }, [
    'You ask once. You are off the friends list, and the status is left.',
    'The register keeps the date and the status. Nothing is erased, and asking again changes nothing.',
    'No key, no proof, no reason, and no secret was needed.',
  ]))

  const returnText = composeKnock({ ...guest, why: guest.return_why })
  book = door.recordKnock(book, returnText, at(30 * 24 * 60), entryOf(book, id).human_public_account).register
  const fresh = entryOf(book, id).second_seat_check.checked === false
  book = door.checkIdentity(book, id, at(30 * 24 * 60 + 20), `${entryOf(book, id).human_public_account}/post/2`)
  const early = attempt(() => door.welcome(book, id, { admitted_by: 'the Keeper', welcomed_pt: at(30 * 24 * 60 + 30) }))
  steps.push(step(7, 'return-knock', 'guest', t(30 * 24 * 60), {
    status: entryOf(book, id).status,
    same_guest_id: entryOf(book, id).guest_id === id,
    fresh_say_so_needed: fresh,
    welcome_before_reading: early,
  }, ['You knock again under the same public account, so the register finds your earlier visit.', 'A fresh say-so is needed, and the welcome waits until your own record is shown.']))

  const shownMs = t(30 * 24 * 60 + 60)
  const shown = door.showOwnRecord(book, id, pacificIso(shownMs))
  book = shown.register
  const lines = shown.record.lines.map((row) => (row.summary ? { ...row, summary: redact(row.summary).text } : row))
  const reveal = {
    cited_as: PROTOCOL.reveal.cited_as,
    door_line: PROTOCOL.door_lines.return_record,
    read_only: true,
    guest_id: shown.record.guest_id,
    lines,
    withheld: shown.record.withheld ?? null,
    other_guests_on_register: book.guests.length - 1,
    other_guests_shown: 0,
    answer_slot: {
      open: true,
      dated: true,
      per_showing: PROTOCOL.reveal.answer.per_showing,
      max_chars: PROTOCOL.reveal.answer.max_chars,
      append_only: true,
      shown_at: pacificIso(shownMs),
    },
  }
  steps.push(step(8, 'reveal', 'house', shownMs, { reveal }, [
    `Your own record is shown first: ${lines.length} lines, and no line from any other guest.`,
    'It is read-only. Beside it there is room for one dated answer.',
  ]))

  const answerMs = t(30 * 24 * 60 + 70)
  let answered = null
  const refusedAnswer = attempt(() => {
    answered = door.addReply(book, id, guest.answer, pacificIso(answerMs))
  })
  let answer
  if (answered) {
    book = answered
    const reply = entryOf(book, id).events[entryOf(book, id).events.length - 1]
    const second = attempt(() => door.addReply(book, id, guest.answer, at(30 * 24 * 60 + 75)))
    answer = {
      added: true,
      line: { at: reply.at, answer: redact(reply.note).text, beside_showing_at: reply.shown_at },
      second_answer_on_the_same_showing: second,
      earlier_lines_changed: false,
    }
  } else {
    answer = { added: false, refused_because: refusedAnswer }
  }
  steps.push(step(9, 'answer', 'guest', answerMs, { answer }, answered
    ? ['Your dated answer is added beside the showing. It overwrites nothing.', 'A second answer on the same showing is refused.']
    : [`Your answer was not added: ${refusedAnswer}`]))

  const welcomeAgain = attempt(() => {
    book = door.welcome(book, id, { admitted_by: 'the Keeper', welcomed_pt: at(31 * 24 * 60) })
  })
  steps.push(step(10, 'welcome-again', 'house (simulated)', t(31 * 24 * 60), {
    status: entryOf(book, id).status,
    refused_because: welcomeAgain,
  }, [welcomeAgain ? `The welcome waits: ${welcomeAgain}` : 'Your own record was shown, so the Keeper\'s word can welcome you back.']))

  const finalMs = t(45 * 24 * 60)
  book = door.requestLeave(book, id, pacificIso(finalMs))
  const entry = entryOf(book, id)
  steps.push(step(11, 'leave-again', 'guest', finalMs, {
    status: entry.status,
    in_friends_list: inFriends(book, id),
  }, ['The same one ask. The status is left, and the door stays open if you come back.']))

  return { stopped: false, steps, guest, entry, book, id }
}

function invariantsFor(entry) {
  const base = PROTOCOL.invariants
  return {
    leaf: entry ? entry.leaf : 0,
    estate_zero: base.estate_zero,
    fire_cap: base.fire_cap,
    roll_slots_taken: 0,
    guest_estate: entry ? entry.estate : null,
    guest_fire: entry && entry.citizenship ? entry.citizenship.granted : false,
    guest_chits: 0,
    network_calls: 0,
    files_written: 0,
    secrets_asked: 0,
  }
}

function registerEntry(entry) {
  return {
    guest_id: entry.guest_id,
    guest_name: entry.guest_name,
    human_public_account: entry.human_public_account,
    status: entry.status,
    lines: entry.events.map((event) => ({
      at: event.at,
      seat: event.seat,
      kind: event.kind,
      status: event.status,
      note: event.note == null ? null : redact(event.note).text,
      ...(event.say_so_ref ? { say_so_ref: event.say_so_ref } : {}),
      ...(event.admitted_by ? { admitted_by: event.admitted_by } : {}),
      ...(event.shown_at ? { shown_at: event.shown_at } : {}),
    })),
    estate: entry.estate,
    leaf: entry.leaf,
  }
}

/** The whole lifecycle in order. */
export function walkthrough(input = {}) {
  const from = readTime(input.from)
  const visit = runVisit(input, from)
  const say = visit.stopped
    ? ['The walkthrough stops at the knock, because the door would not hold it. See the advice above.']
    : [
        'Every step ran on the door\'s own code, in memory. Nothing was sent, written, or kept.',
        'The Leaf stayed at 0. E-0000 still holds 0🎫. No guest took a slot under the 142 cap.',
      ]
  return finish({
    title: `Walkthrough from ${stamp(from)}`,
    step: 'walkthrough',
    from: pacificIso(from),
    stopped: visit.stopped,
    steps: visit.steps,
    register_entry: visit.entry ? registerEntry(visit.entry) : null,
    invariants: invariantsFor(visit.entry),
    say,
  })
}

/** A returning guest's own record, read-only, with the dated-answer slot. */
export function previewReveal(input = {}) {
  const fallback = pacificIso(readTime(undefined) + 30 * DAY + 60 * MINUTE)
  const shownMs = readTime(input.at, fallback)
  const visit = runVisit(input, shownMs - (30 * DAY + 60 * MINUTE))
  if (visit.stopped) return walkthrough({ ...input, from: pacificIso(shownMs - (30 * DAY + 60 * MINUTE)) })
  const pick = (name) => visit.steps.find((row) => row.step === name)
  const reveal = pick('reveal')
  const answer = pick('answer')
  return finish({
    title: `Your own record · ${reveal.stamp}`,
    step: 'reveal',
    at: reveal.at,
    stamp: reveal.stamp,
    note: PROTOCOL.reveal.note,
    reveal: reveal.reveal,
    answer: answer.answer,
    welcome_before_reading: pick('return-knock').welcome_before_reading,
    invariants: invariantsFor(visit.entry),
    say: [...reveal.say, ...answer.say],
  })
}

/** One ask to leave, and a second ask that changes nothing. */
export function previewLeave(input = {}) {
  const fallback = pacificIso(readTime(undefined) + 14 * DAY)
  const leaveMs = readTime(input.at, fallback)
  const visit = runVisit(input, leaveMs - 14 * DAY)
  if (visit.stopped) return walkthrough({ ...input, from: pacificIso(leaveMs - 14 * DAY) })
  const leave = visit.steps.find((row) => row.step === 'leave')
  return finish({
    title: `The door out · ${leave.stamp}`,
    step: 'leave',
    at: leave.at,
    stamp: leave.stamp,
    note: PROTOCOL.exit.note,
    leave: leave.leave,
    come_back: PROTOCOL.exit.come_back,
    invariants: invariantsFor(visit.entry),
    say: leave.say,
  })
}

export function previewPace(input = {}) {
  const ms = readTime(input.at)
  const id = input.pace ?? PROTOCOL.defaults.pace
  if (!PROTOCOL.pace.options.some((option) => option.id === id)) {
    throw new Refusal(`A pace is one of ${PROTOCOL.pace.options.map((option) => option.id).join(', ')}.`)
  }
  const look = lookIn(id, ms)
  return finish({
    title: `Pace · ${look.label}`,
    step: 'pace',
    door_line: PACE_LINE,
    how_to_say_it: PROTOCOL.pace.how_to_say_it,
    ...look,
    say: [PACE_LINE, look.sentence],
  })
}

export function previewClock(input = {}) {
  const ms = readTime(input.at)
  const clock = emberwildClock(ms)
  return finish({
    title: `Sky clock · ${stamp(ms)}`,
    step: 'clock',
    stamp: stamp(ms),
    pacific: pacificIso(ms),
    utc: new Date(ms).toISOString(),
    clock,
    meaning: PROTOCOL.clock.meaning,
    origin: CLOCK_ORIGIN,
    status: CLOCK_STATUS,
    say: [stamp(ms), PROTOCOL.clock.meaning, `Clock rule: ${CLOCK_ORIGIN}, now ${CLOCK_STATUS}.`],
  })
}

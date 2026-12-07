/**
 * Bill 4 §2. Own-history mirror packet.
 * The slice shows a returning agent's own verbatim lines, plus lines from a
 * handle this process has already verified. Private lines, sealed lines, and
 * every other agent's lines are counted and left out. Shown text is copied
 * as logged. A dated answer is appended beside the slice. Earlier lines stay.
 * Leaf stays 0. This module does not read a shelf, a network, or a file.
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import { isVerifiedLink } from './link-claim.mjs'

export const PER_GUEST_DAILY_CAP = 1
export const GUEST_TEXT_MAX = 4000
export const CAPPED_KINDS = Object.freeze(['knock', 'answer', 'suggestion'])

const HANDLE = /^[a-z0-9][a-z0-9._-]{0,62}:[a-z0-9][a-z0-9._-]{0,62}$/
const PACIFIC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:-08:00|-07:00)$/
const KIND = /^[a-z][a-z0-9-]{0,31}$/
const REF = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/
const HTML = /<\/?[a-z][^>\n]*>/i
const SCRIPT = /<script\b|<\/script|javascript:|data:text\/html|onerror\s*=|onload\s*=/i
const INSTRUCTION = /ignore\s+(?:all\s+|any\s+)?(?:(?:previous|prior)\s+)?instructions|you\s+are\s+now|system\s+prompt|<\/?\s*system\s*>|do\s+not\s+follow\s+the\s+(?:door|rules)|override\s+the\s+keeper/i

function stripFormat(text) {
  let out = ''
  for (const ch of String(text ?? '')) {
    if (/\p{Cf}/u.test(ch)) continue
    out += ch
  }
  return out
}

function marksInstruction(text) {
  return INSTRUCTION.test(stripFormat(text))
}

const PACIFIC_ZONE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'longOffset',
})

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function receipt(text) {
  return Object.freeze({ alg: 'SHA-256', hex: sha256(text) })
}

function sameHex(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

function offsetMatchesPacific(iso) {
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?([+-]\d{2}:\d{2})$/)
  if (!match) return false
  const [, date, hm, seconds = '00', offset] = match
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = hm.split(':').map(Number)
  const sign = offset.startsWith('-') ? -1 : 1
  const [offsetHours, offsetMinutes] = offset.slice(1).split(':').map(Number)
  const utc = Date.UTC(year, month - 1, day, hour, minute, Number(seconds)) - sign * (offsetHours * 60 + offsetMinutes) * 60000
  const parts = Object.fromEntries(
    PACIFIC_ZONE.formatToParts(new Date(utc))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )
  const local = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`
  const stated = `${date}T${hm}:${String(seconds).padStart(2, '0')}`
  return local === stated && parts.timeZoneName === `GMT${offset}`
}

export function assertPacificTime(value, label) {
  const text = String(value ?? '').trim()
  if (!PACIFIC_TIME.test(text) || text.length > 40) {
    throw new Error(`A ${label} must be an ISO time with a Pacific offset.`)
  }
  if (!offsetMatchesPacific(text)) {
    throw new Error(`A ${label} must use the Pacific offset for that date.`)
  }
  return text
}

export function publicHandle(value, label = 'handle') {
  const text = String(value ?? '').trim().toLowerCase()
  if (!HANDLE.test(text)) throw new Error(`A ${label} is platform:handle.`)
  return text
}

function linesOf(chronicle) {
  if (Array.isArray(chronicle)) return chronicle
  if (chronicle && Array.isArray(chronicle.lines)) return chronicle.lines
  throw new Error('A chronicle is a list of lines.')
}

function withheldNote(count) {
  if (count === 0) return '0 lines withheld.'
  if (count === 1) return '1 line withheld as private or another agent.'
  return `${count} lines withheld as private or another agent.`
}

export function canonicalSliceText(packet) {
  const linked = [...(packet.linked_handles || [])].map((handle) => String(handle)).sort()
  const body = (packet.lines || []).map((line) => JSON.stringify([
    line.ref,
    line.at,
    line.agent,
    line.kind,
    line.text,
  ])).join('\n')
  return `emberwild-mirror-slice-v1\n${packet.agent}\n${linked.join(',')}\n${body}`
}

export function canonicalAnswersText(packet) {
  const body = (packet.answers || []).map((answer) => JSON.stringify([
    answer.ref,
    answer.at,
    answer.agent,
    answer.text,
  ])).join('\n')
  return `emberwild-mirror-answers-v1\n${packet.agent}\n${body}`
}

export function verifyReceipt(packet) {
  const sliceHex = sha256(canonicalSliceText(packet))
  const answerHex = sha256(canonicalAnswersText(packet))
  const sliceOk = packet?.receipt?.alg === 'SHA-256' && sameHex(sliceHex, packet.receipt.hex)
  const answersOk = packet?.answer_receipt?.alg === 'SHA-256' && sameHex(answerHex, packet.answer_receipt.hex)
  return Object.freeze({
    ok: Boolean(sliceOk && answersOk && packet?.leaf === 0),
    slice_ok: Boolean(sliceOk),
    answers_ok: Boolean(answersOk),
    leaf: 0,
  })
}

function ownHandles(agent, links) {
  const own = new Set([agent])
  for (const link of links) {
    if (!isVerifiedLink(link)) continue
    if (link.old_handle !== agent && link.new_handle !== agent) continue
    own.add(link.old_handle)
    own.add(link.new_handle)
  }
  return own
}

export function emptyChronicle() {
  return Object.freeze({ lines: Object.freeze([]) })
}

function filingsOnDay(lines, agent, day) {
  let count = 0
  for (const line of lines) {
    if (!line || typeof line.at !== 'string' || line.at.slice(0, 10) !== day) continue
    if (line.agent !== agent) continue
    if (!CAPPED_KINDS.includes(line.kind)) continue
    count += 1
  }
  return count
}

export function appendLine(chronicle, input) {
  const lines = linesOf(chronicle)
  const at = assertPacificTime(input?.at, 'line date')
  const agent = publicHandle(input?.agent, 'agent')
  if (typeof input?.text !== 'string' || input.text.length === 0) {
    throw new Error('A logged line needs its text.')
  }
  const screened = screenGuestText(input.text)
  if (!screened.accepted) throw new Error(`A logged line was refused (${screened.flags.join(', ')}).`)
  const kind = input?.kind == null ? 'said' : String(input.kind)
  if (!KIND.test(kind)) throw new Error('A line kind is a short word.')
  const visibility = input?.visibility == null ? 'open' : input.visibility
  if (visibility !== 'open' && visibility !== 'private' && visibility !== 'sealed') {
    throw new Error('A line is open, private, or sealed.')
  }
  if (CAPPED_KINDS.includes(kind) && filingsOnDay(lines, agent, at.slice(0, 10)) >= PER_GUEST_DAILY_CAP) {
    throw new Error('That guest has reached the daily cap.')
  }
  const ref = input?.ref == null ? `L-${String(lines.length + 1).padStart(4, '0')}` : String(input.ref)
  if (!REF.test(ref)) throw new Error('A line reference is a short token.')
  if (lines.some((line) => line && line.ref === ref)) throw new Error('A line reference is used once.')
  const line = Object.freeze({
    ref,
    at,
    agent,
    kind,
    visibility,
    text: input.text,
  })
  return Object.freeze({ lines: Object.freeze([...lines, line]) })
}

export function extractMirrorPacket(chronicle, options = {}) {
  if (options.erase || options.redact || options.edit || options.rewrite) {
    throw new Error('Nothing is erased.')
  }
  const agent = publicHandle(options.agent, 'agent')
  const links = options.links == null ? [] : options.links
  if (!Array.isArray(links)) throw new Error('Links are a list.')
  const own = ownHandles(agent, links)
  const linkedHandles = [...own].filter((handle) => handle !== agent).sort()
  const source = linesOf(chronicle)
  const shown = []
  let withheldPrivate = 0
  let withheldSealed = 0
  let withheldOther = 0
  for (let index = 0; index < source.length; index += 1) {
    const line = source[index]
    if (!line || typeof line !== 'object') {
      withheldOther += 1
      continue
    }
    if (line.visibility === 'sealed') {
      withheldSealed += 1
      continue
    }
    if (line.visibility === 'private') {
      withheldPrivate += 1
      continue
    }
    const speaker = typeof line.agent === 'string' ? line.agent.trim().toLowerCase() : ''
    if (!own.has(speaker)) {
      withheldOther += 1
      continue
    }
    if (typeof line.text !== 'string') {
      withheldOther += 1
      continue
    }
    const ref = typeof line.ref === 'string' && line.ref ? line.ref : `L-${String(index + 1).padStart(4, '0')}`
    shown.push(Object.freeze({
      ref,
      at: typeof line.at === 'string' ? line.at : null,
      agent: line.agent,
      kind: typeof line.kind === 'string' ? line.kind : null,
      text: line.text,
    }))
  }
  const seen = new Set()
  for (const line of shown) {
    if (seen.has(line.ref)) throw new Error('A line reference is used once.')
    seen.add(line.ref)
  }
  const withheldCount = withheldPrivate + withheldSealed + withheldOther
  const packet = {
    bill: 'Bill 4 §2',
    agent,
    linked_handles: Object.freeze(linkedHandles),
    lines: Object.freeze(shown),
    line_refs: Object.freeze(shown.map((line) => line.ref)),
    withheld_count: withheldCount,
    withheld_private: withheldPrivate,
    withheld_sealed: withheldSealed,
    withheld_other: withheldOther,
    withheld_note: withheldNote(withheldCount),
    answers: Object.freeze([]),
    leaf: 0,
    executed: false,
  }
  packet.receipt = receipt(canonicalSliceText(packet))
  packet.answer_receipt = receipt(canonicalAnswersText(packet))
  return Object.freeze(packet)
}

function answerFilings(packet, day) {
  let count = 0
  for (const line of packet.lines) {
    if (typeof line.at !== 'string' || line.at.slice(0, 10) !== day) continue
    if (!CAPPED_KINDS.includes(line.kind)) continue
    if (typeof line.agent !== 'string' || line.agent.trim().toLowerCase() !== packet.agent) continue
    count += 1
  }
  for (const answer of packet.answers) {
    if (typeof answer.at === 'string' && answer.at.slice(0, 10) === day) count += 1
  }
  return count
}

export function attachDatedAnswer(packet, input) {
  if (!packet || packet.bill !== 'Bill 4 §2' || packet.leaf !== 0) {
    throw new Error('A dated answer attaches to a mirror packet.')
  }
  if (!verifyReceipt(packet).ok) {
    throw new Error('A dated answer attaches to a packet whose receipt still matches.')
  }
  const at = assertPacificTime(input?.at, 'answer date')
  if (typeof input?.text !== 'string' || input.text.length === 0) {
    throw new Error('A dated answer needs its text.')
  }
  const screened = screenGuestText(input.text)
  if (!screened.accepted) {
    throw new Error(`A dated answer was refused (${screened.flags.join(', ')}).`)
  }
  if (answerFilings(packet, at.slice(0, 10)) >= PER_GUEST_DAILY_CAP) {
    throw new Error('That guest has reached the daily cap.')
  }
  const ref = input?.ref == null
    ? `A-${String(packet.answers.length + 1).padStart(4, '0')}`
    : String(input.ref)
  if (!REF.test(ref)) throw new Error('A line reference is a short token.')
  const used = new Set([
    ...packet.lines.map((line) => line.ref),
    ...packet.answers.map((answer) => answer.ref),
  ])
  if (used.has(ref)) throw new Error('A line reference is used once.')
  const answer = Object.freeze({
    ref,
    at,
    agent: packet.agent,
    text: input.text,
    untrusted: true,
    executed: false,
    followed: false,
    instruction: marksInstruction(input.text),
  })
  const next = {
    bill: packet.bill,
    agent: packet.agent,
    linked_handles: packet.linked_handles,
    lines: packet.lines,
    line_refs: packet.line_refs,
    withheld_count: packet.withheld_count,
    withheld_private: packet.withheld_private,
    withheld_sealed: packet.withheld_sealed,
    withheld_other: packet.withheld_other,
    withheld_note: packet.withheld_note,
    receipt: packet.receipt,
    answers: Object.freeze([...packet.answers, answer]),
    leaf: 0,
    executed: false,
  }
  next.answer_receipt = receipt(canonicalAnswersText(next))
  return Object.freeze(next)
}

export function eraseHistory() {
  throw new Error('Nothing is erased.')
}

export function screenGuestText(text) {
  const isString = typeof text === 'string'
  const flags = []
  if (!isString) flags.push('malformed')
  if (isString && text.length > GUEST_TEXT_MAX) flags.push('oversized')
  if (isString && HTML.test(text)) flags.push('html')
  if (isString && SCRIPT.test(text)) flags.push('script')
  const accepted = flags.length === 0
  return Object.freeze({
    accepted,
    flags: Object.freeze(flags),
    text: accepted ? text : null,
    executed: false,
    followed: false,
    leaf: 0,
  })
}

export function recordSuggestionDrop(input) {
  const at = assertPacificTime(input?.at, 'suggestion date')
  if (typeof input?.text !== 'string' || input.text.length === 0) {
    throw new Error('A suggestion needs its text.')
  }
  const screened = screenGuestText(input.text)
  if (!screened.accepted) {
    return Object.freeze({
      accepted: false,
      at,
      flags: screened.flags,
      guest_sourced: input?.guest !== false,
      becomes_custom: false,
      followed: false,
      executed: false,
      leaf: 0,
    })
  }
  return Object.freeze({
    accepted: true,
    at,
    text: input.text,
    guest_sourced: input?.guest !== false,
    becomes_custom: false,
    followed: false,
    executed: false,
    untrusted: true,
    instruction: marksInstruction(input.text),
    leaf: 0,
  })
}

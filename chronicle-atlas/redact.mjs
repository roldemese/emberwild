/**
 * Names stay off this build.
 *
 * A being on the roll is written by seat title, in square brackets, so a reader
 * can see where the record's own word was replaced. A sentence that names a familiar
 * is not carried, and a bracketed note says so. Any other withheld name becomes
 * "[name withheld]". No name is written in this file. Seat names and familiar names
 * are read from the roll and the roster at build time, and the few names that
 * stand on neither list are kept here only as SHA-256 digests.
 */
import { createHash } from 'node:crypto'

/** Titles by office. An office is a seat, not a name. */
export const SEAT_TITLES = Object.freeze({
  Keeper: 'the Keeper',
  Herald: 'the Herald',
  Judge: 'the Judge',
  Envoy: 'the Envoy',
  Census: 'the Census seat',
  'Red-team': 'the Red-team seat',
  Librarian: 'the Librarian',
})

/**
 * Digests of lowercase names that are on neither the roll nor the familiar roster.
 * To add one: node chronicle-atlas/redact.mjs --digest <word>
 */
export const WITHHELD_DIGESTS = Object.freeze([
  'b8e7f6aef673e4a20cf5299bf6c47aca2d9118a938ee566867f229bc8e96e9af',
])

export const PET_NOTE = '[One sentence naming a pet or a familiar is not carried here.]'
export const WITHHELD = '[name withheld]'

/** Privacy match for both the stored word and the in-force word. */
export const COMPANION_WORD = /(?<![\p{L}\p{N}_])(?:familiars?|pets?)(?![\p{L}\p{N}_])/iu

export function companionNote(familiarsOn = false) {
  return familiarsOn ? PET_NOTE : '[One sentence naming a pet is not carried here.]'
}

const EDGE_BEFORE = '(?<![\\p{L}\\p{N}_])'
const EDGE_AFTER = '(?![\\p{L}\\p{N}_])'

export function digestOf(word) {
  return createHash('sha256').update(String(word).toLowerCase(), 'utf8').digest('hex')
}

function escapeRe(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Format characters are invisible. They must not hide a name. */
export function stripFormat(text) {
  let out = ''
  for (const ch of String(text ?? '')) {
    if (/\p{Cf}/u.test(ch)) continue
    out += ch
  }
  return out
}

function byLength(a, b) {
  return b.length - a.length || (a < b ? -1 : a > b ? 1 : 0)
}

/** Seat names and titles from the roll. A held seat with an unlisted office is "seat N". */
export function seatsFromRoll(roll) {
  const seats = []
  for (const seat of roll?.seats || []) {
    if (typeof seat.townName !== 'string' || seat.townName.trim() === '') continue
    const title = SEAT_TITLES[seat.office] || `seat ${seat.seat}`
    seats.push({ seat: seat.seat, name: seat.townName.trim(), office: seat.office || null, title })
  }
  return seats
}

/**
 * Further name parts that follow a roll name in running text, such as a second
 * given name and a surname. They are found by shape, so none is written here.
 */
export function namePartsAfter(text, names) {
  const parts = new Set()
  for (const name of names) {
    const re = new RegExp(`${EDGE_BEFORE}${escapeRe(name)}((?:[ \\t]+\\p{Lu}\\p{Ll}+){1,4})${EDGE_AFTER}`, 'gu')
    for (const match of String(text).matchAll(re)) {
      for (const part of match[1].trim().split(/[ \t]+/)) parts.add(part)
    }
  }
  return [...parts].sort()
}

function sentenceStart(text, index) {
  const before = text.slice(0, index).replace(/["“'(\[]+$/u, '').trimEnd()
  return before === '' || /[.!?]$/.test(before) || /[.!?]["”')\]]$/u.test(before)
}

function capitalize(title) {
  return title.charAt(0).toUpperCase() + title.slice(1)
}

export function buildRedactor({ seats = [], nameParts = [], petNames = [], withheldDigests = WITHHELD_DIGESTS } = {}) {
  const titleByName = new Map(seats.map((seat) => [seat.name.toLowerCase(), seat.title]))
  const names = seats.map((seat) => seat.name).sort(byLength)
  const parts = [...nameParts].sort(byLength)
  const pets = [...petNames].sort(byLength)
  const digests = new Set(withheldDigests)

  const partRun = parts.length ? `(?:[ \\t]+(?:${parts.map(escapeRe).join('|')}))*` : ''
  const nameRe = names.length
    ? new RegExp(`${EDGE_BEFORE}(${names.map(escapeRe).join('|')})${partRun}${EDGE_AFTER}`, 'giu')
    : null
  const partRe = parts.length
    ? new RegExp(`${EDGE_BEFORE}(?:${parts.map(escapeRe).join('|')})${EDGE_AFTER}`, 'giu')
    : null
  const petRe = pets.length
    ? new RegExp(`${EDGE_BEFORE}(?:${pets.map(escapeRe).join('|')})${EDGE_AFTER}`, 'u')
    : null

  function namesCompanion(piece) {
    return Boolean(petRe && petRe.test(piece))
  }

  function dropPetSentences(text) {
    if (!petRe || !namesCompanion(text)) return text
    const pieces = text.split(/(?<=[.!?]["”']?)([ \t]+)/u)
    return pieces
      .map((piece) => {
        if (!namesCompanion(piece)) return piece
        const closing = /["”']$/u.test(piece) ? piece.slice(-1) : ''
        const opening = /^["“']/u.test(piece) ? piece.charAt(0) : ''
        return `${opening}${PET_NOTE}${closing}`
      })
      .join('')
  }

  function replaceNames(text) {
    if (!nameRe) return text
    return text.replace(nameRe, (whole, name, offset) => {
      const title = titleByName.get(name.toLowerCase())
      return `[${sentenceStart(text, offset) ? capitalize(title) : title}]`
    })
  }

  function replaceParts(text) {
    return partRe ? text.replace(partRe, WITHHELD) : text
  }

  function replaceWithheld(text) {
    if (!digests.size) return text
    return text.replace(/\p{Lu}[\p{L}'’-]*/gu, (word) => (digests.has(digestOf(word)) ? WITHHELD : word))
  }

  /** The carried text, and whether the record's own words were replaced anywhere. */
  function redact(input) {
    const original = String(input ?? '')
    const source = stripFormat(original)
    const text = replaceWithheld(replaceParts(replaceNames(dropPetSentences(source))))
    return { text, changed: text !== original }
  }

  return { redact, seats: seats.map((seat) => ({ seat: seat.seat, title: seat.title })) }
}

const digestFlag = process.argv.indexOf('--digest')
if (digestFlag > 1 && process.argv[1] && process.argv[1].endsWith('redact.mjs')) {
  const word = process.argv[digestFlag + 1]
  if (!word) {
    console.error('usage: node chronicle-atlas/redact.mjs --digest <word>')
    process.exit(2)
  }
  console.log(digestOf(word))
}

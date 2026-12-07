/**
 * The door's own code, read-only. The sandbox calls it so a dry run answers the way the door would.
 * Every register here is in memory and is thrown away after the answer is built.
 * Seat names in the door's answers become role words before anything is shown.
 */
import { HOSTILE_FLAGS, parseKnock } from '../../gatekeeper/knock/parse.mjs'
import { filterMail, GREETER } from '../../gatekeeper/mail/filter.mjs'
import {
  addReply,
  checkIdentity,
  emptyRegister,
  eraseGuest,
  friends,
  KNOCKS_PER_DAY,
  KNOCKS_PER_SENDER_PER_DAY,
  RECORDER,
  recordKnock,
  requestLeave,
  SEATS,
  SECOND_SEAT,
  showOwnRecord,
  STATUSES,
  welcome,
} from '../../gatekeeper/register/register.mjs'

export {
  addReply,
  checkIdentity,
  emptyRegister,
  eraseGuest,
  friends,
  HOSTILE_FLAGS,
  KNOCKS_PER_DAY,
  KNOCKS_PER_SENDER_PER_DAY,
  parseKnock,
  recordKnock,
  requestLeave,
  showOwnRecord,
  STATUSES,
  welcome,
}

export const DOOR_FILES = Object.freeze([
  'gatekeeper/knock/parse.mjs',
  'gatekeeper/mail/filter.mjs',
  'gatekeeper/register/register.mjs',
])

const KEEPER = 'the Keeper'
const ROLES = new Map([
  [RECORDER, 'the recorder seat'],
  [SECOND_SEAT, 'the second seat'],
])
for (const seat of SEATS) {
  if (seat !== KEEPER && !ROLES.has(seat)) ROLES.set(seat, 'a council seat')
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const NAMES = new RegExp(`\\b(?:${[...ROLES.keys()].map(escapeRegExp).join('|')})\\b`, 'g')

function roleWords(text) {
  return String(text).replace(NAMES, (name) => ROLES.get(name)).split(GREETER).join('the greeter')
}

/** Seat names become role words, all the way down. */
export function scrub(value) {
  if (typeof value === 'string') return roleWords(value)
  if (Array.isArray(value)) return value.map(scrub)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, scrub(item)]))
  }
  return value
}

/** The door's own words for a refusal, with seat names as role words. */
export function doorSays(error) {
  const text = roleWords(error && error.message ? error.message : String(error))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** True when the text still holds a seat name or the greeter's address. */
export function holdsNameOrAddress(text) {
  const value = String(text)
  NAMES.lastIndex = 0
  const named = NAMES.test(value)
  NAMES.lastIndex = 0
  return named || value.toLowerCase().includes(GREETER.toLowerCase())
}

/** A knock by mail, sent to the greeter, read through the door's mail filter. */
export function mailToGreeter(from, text) {
  return filterMail({ from, to: GREETER, text })
}

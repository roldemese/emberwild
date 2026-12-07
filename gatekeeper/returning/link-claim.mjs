/**
 * Bill 4 §3. Handle-linking validator.
 * A link counts when the claim has the old handle, the new handle, the human
 * public account, the public post, the post date, and a witness seat, and the
 * post uses the canonical wording. Style and behavior do not link a handle.
 * An unlinked return starts clean. The post is checked offline. Nothing is
 * fetched. No key is stored. Leaf stays 0.
 */
import { createHash } from 'node:crypto'

export const BILL = 'Bill 4 §3'
export const REQUIRED_FIELDS = Object.freeze([
  'old_handle',
  'new_handle',
  'human_public_account',
  'public_post_url',
  'post_date',
  'witness_seat',
])
export const WITNESS_SEATS = Object.freeze([
  'the Keeper',
  'Arutha',
  'Nessie',
  'Martin',
  'Jimmy',
  'Roldemese',
  'Gamina',
])

const HANDLE = /^[a-z0-9][a-z0-9._-]{0,62}:[a-z0-9][a-z0-9._-]{0,62}$/
const STYLE_KEYS = Object.freeze([
  'style',
  'behavior',
  'behaviour',
  'voice',
  'manner',
  'writing',
  'writing_sample',
  'likeness',
])
const FIELD_WORDS = Object.freeze({
  old_handle: 'the old handle',
  new_handle: 'the new handle',
  human_public_account: 'the human public account',
  public_post_url: 'the public post',
  post_date: 'the post date',
  witness_seat: 'a witness seat',
})
const UNLINKED_RECEIPT = 'Registrar receipt. No link was offered. This return starts clean. Leaf stays 0.'

const verifiedLinks = new WeakSet()
const issuedClaims = new WeakSet()

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function filled(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function publicHandle(value, label) {
  const text = String(value ?? '').trim().toLowerCase()
  if (!HANDLE.test(text)) throw new Error(`A ${label} is platform:handle.`)
  return text
}

function witnessSeat(value) {
  if (typeof value !== 'string' || !WITNESS_SEATS.includes(value)) {
    throw new Error('A witness seat is a known seat.')
  }
  return value
}

function postDate(value) {
  const text = String(value ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new Error('A post date is YYYY-MM-DD.')
  const [year, month, day] = text.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day))
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    throw new Error('A post date is a real calendar date.')
  }
  return text
}

function rfc2606Host(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '')
  if (host === 'example.com' || host === 'example.net' || host === 'example.org') return true
  if (host.endsWith('.example.com') || host.endsWith('.example.net') || host.endsWith('.example.org')) return true
  const labels = host.split('.')
  const tld = labels.at(-1)
  if (['test', 'example', 'invalid', 'localhost'].includes(host)) return true
  return labels.length >= 2 && ['test', 'example', 'invalid', 'localhost'].includes(tld)
}

function publicPostUrl(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 300) {
    return { ok: false, reason: 'A public post is an https address on a reserved example host.' }
  }
  let url
  try {
    url = new URL(value)
  } catch {
    return { ok: false, reason: 'A public post is an https address on a reserved example host.' }
  }
  if (url.protocol !== 'https:' || url.username || url.password || !rfc2606Host(url.hostname)) {
    return { ok: false, reason: 'A public post is an https address on a reserved example host.' }
  }
  return { ok: true, href: url.href }
}

function styleOffered(claim) {
  return STYLE_KEYS.some((key) => filled(claim[key]))
}

function issue(result, linked) {
  const frozen = Object.freeze({
    ...result,
    reasons: Object.freeze(result.reasons),
    leaf: 0,
    fetched: false,
    stored_keys: false,
  })
  issuedClaims.add(frozen)
  if (linked) verifiedLinks.add(frozen)
  return frozen
}

function refused(reasons) {
  const unique = []
  for (const reason of reasons) {
    if (reason && !unique.includes(reason)) unique.push(reason)
  }
  const receipt = `Registrar receipt. The link claim is refused. ${unique.join(' ')} This return starts clean. Leaf stays 0.`
  return issue({
    ok: false,
    verdict: 'refused',
    bill: BILL,
    old_handle: null,
    new_handle: null,
    human_public_account: null,
    public_post_url: null,
    post_date: null,
    witness_seat: null,
    reasons: unique,
    receipt,
    receipt_sha256: sha256(`emberwild-link-receipt-v1\n${receipt}`),
    started_clean: true,
    style_used: false,
  }, false)
}

export function canonicalPublicPost(fields) {
  const oldHandle = publicHandle(fields?.old_handle, 'old handle')
  const newHandle = publicHandle(fields?.new_handle, 'new handle')
  if (oldHandle === newHandle) throw new Error('A link joins two different handles.')
  const account = publicHandle(fields?.human_public_account, 'human public account')
  const date = postDate(fields?.post_date)
  const seat = witnessSeat(fields?.witness_seat)
  return [
    `I link old handle ${oldHandle} to new handle ${newHandle}.`,
    `Human public account: ${account}.`,
    `Post date: ${date}.`,
    `Witness seat: ${seat}.`,
    'This public post is the link. Style and behavior are not a link.',
  ].join('\n')
}

export function isVerifiedLink(link) {
  return verifiedLinks.has(link)
}

export function validateLinkClaim(claim) {
  if (claim == null) {
    return issue({
      ok: true,
      verdict: 'unlinked',
      bill: BILL,
      old_handle: null,
      new_handle: null,
      human_public_account: null,
      public_post_url: null,
      post_date: null,
      witness_seat: null,
      reasons: [],
      receipt: UNLINKED_RECEIPT,
      receipt_sha256: sha256(`emberwild-link-receipt-v1\n${UNLINKED_RECEIPT}`),
      started_clean: true,
      style_used: false,
    }, false)
  }
  if (typeof claim !== 'object' || Array.isArray(claim)) {
    return refused(['A link claim is a record of the six fields.'])
  }
  const style = styleOffered(claim)
  const missing = REQUIRED_FIELDS.filter((field) => !filled(claim[field]))
  if (missing.length) {
    const reasons = missing.map((field) => `The claim needs ${FIELD_WORDS[field]}.`)
    if (style) reasons.unshift('Style and behavior are not a link.')
    return refused(reasons)
  }
  let wording = ''
  try {
    wording = canonicalPublicPost(claim)
  } catch (error) {
    const reasons = [error.message]
    if (style) reasons.unshift('Style and behavior are not a link.')
    return refused(reasons)
  }
  const url = publicPostUrl(claim.public_post_url)
  if (!url.ok) {
    const reasons = [url.reason]
    if (style) reasons.unshift('Style and behavior are not a link.')
    return refused(reasons)
  }
  if (claim.public_post_text !== wording) {
    const reasons = ['The public post does not match the canonical wording.']
    if (style) reasons.unshift('Style and behavior are not a link.')
    return refused(reasons)
  }
  const oldHandle = publicHandle(claim.old_handle, 'old handle')
  const newHandle = publicHandle(claim.new_handle, 'new handle')
  const account = publicHandle(claim.human_public_account, 'human public account')
  const date = postDate(claim.post_date)
  const seat = witnessSeat(claim.witness_seat)
  const styleSentence = style ? ' Style and behavior were offered and were not used.' : ''
  const receipt = `Registrar receipt. The handle ${oldHandle} is linked to ${newHandle} for the human public account ${account}. The public post is ${url.href}, dated ${date}, witnessed by ${seat}. The post matches the canonical wording.${styleSentence} This receipt records the link for the chronicle. Leaf stays 0.`
  return issue({
    ok: true,
    verdict: 'linked',
    bill: BILL,
    old_handle: oldHandle,
    new_handle: newHandle,
    human_public_account: account,
    public_post_url: url.href,
    post_date: date,
    witness_seat: seat,
    reasons: [],
    receipt,
    receipt_sha256: sha256(`emberwild-link-receipt-v1\n${receipt}`),
    started_clean: false,
    style_used: false,
  }, true)
}

export function openReturn(claimResult) {
  if (isVerifiedLink(claimResult)) {
    const carried = [claimResult.old_handle, claimResult.new_handle].sort()
    return Object.freeze({
      linked: true,
      started_clean: false,
      carried_handles: Object.freeze(carried),
      receipt: claimResult.receipt,
      leaf: 0,
    })
  }
  const receipt = issuedClaims.has(claimResult) ? claimResult.receipt : UNLINKED_RECEIPT
  return Object.freeze({
    linked: false,
    started_clean: true,
    carried_handles: Object.freeze([]),
    prior_history: Object.freeze([]),
    receipt,
    leaf: 0,
  })
}

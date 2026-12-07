/**
 * Privacy and clean-commit hygiene.
 * Findings name a file or a short hash. They do not repeat the matched text.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CLEAN_ROOM_SINCE, check, gitTop, harmlessEmail, rollup } from './common.mjs'

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const PHONE = /\b\d{3}[-.]\d{3}[-.]\d{4}\b/g
const STREET = /\b\d{1,6}\s+\p{L}+(?:\s+\p{L}+)?\s+(?:Street|Avenue|Ave|Road|Boulevard|Blvd|Lane|Drive)\b/gu

const SECRET_RULES = [
  { id: 'access-key', re: /\bAKIA(?![A-Z0-9]*EXAMPLE)[0-9A-Z]{16}\b/g },
  { id: 'private-key', re: /-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----/g },
  { id: 'github-token', re: /\bghp_[A-Za-z0-9]{20,}\b/g },
  { id: 'github-pat', re: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { id: 'slack-token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/g },
  { id: 'live-secret', re: /\bsk_live_[A-Za-z0-9]{8,}\b/g },
]

const TRAILER = /^[ \t]*co-authored-by\s*:/im

/**
 * Main at the fourteen-branch integration (#49).
 * That published commit carries a Co-authored-by trailer. Rewriting it
 * would replay main, so the published commit stays inside this tip.
 * A trailer on any commit that is not already in this tip still fails,
 * unless its full id is listed in TRAILER_ALLOWLIST.
 */
export const TRAILER_BASELINE = '651fd44314be82c1cc3ba3a8cc6bf488ec1ac231'

/** Exact commits the trailers check allows after the integration tip. */
export const TRAILER_ALLOWLIST = '.githooks/TRAILER_ALLOWLIST.md'

export function isNewCommit(commit) {
  const time = Date.parse(commit.date)
  return Number.isFinite(time) && time >= Date.parse(CLEAN_ROOM_SINCE)
}

export function parseCommitLog(raw) {
  const commits = []
  for (const record of raw.split('\x1e')) {
    const trimmed = record.replace(/^\n+/, '').replace(/\n+$/, '')
    if (!trimmed) continue
    const parts = trimmed.split('\x1f')
    if (parts.length < 4) continue
    const [hash, date, authorEmail, committerEmail, ...bodyParts] = parts
    commits.push({
      hash,
      date,
      authorEmail,
      committerEmail,
      body: bodyParts.join('\x1f'),
    })
  }
  return commits
}

export function readCommits(root, range) {
  if (!gitTop(root)) return []
  const args = ['log', '--format=%H%x1f%aI%x1f%aE%x1f%cE%x1f%B%x1e']
  if (range) args.push(range)
  const raw = execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
  return parseCommitLog(raw)
}

function domainOf(address) {
  const at = address.lastIndexOf('@')
  return at < 0 ? 'unknown' : address.slice(at + 1).toLowerCase()
}

/** A fresh expression, so two scans can run without sharing lastIndex. */
function findAll(re, text) {
  return text.match(new RegExp(re.source, re.flags)) || []
}

function hasMatch(re, text) {
  return new RegExp(re.source, re.flags).test(text)
}

function uniquePush(list, line) {
  if (!list.includes(line)) list.push(line)
}

export function scanFileHygiene(docs) {
  const mail = []
  const contact = []
  const secrets = []
  for (const doc of docs) {
    for (const email of findAll(EMAIL, doc.text)) {
      if (!harmlessEmail(email)) uniquePush(mail, `${doc.rel}: mail at ${domainOf(email)}`)
    }
    if (hasMatch(PHONE, doc.text)) uniquePush(contact, `${doc.rel}: phone pattern`)
    if (hasMatch(STREET, doc.text)) uniquePush(contact, `${doc.rel}: street pattern`)
    for (const rule of SECRET_RULES) {
      if (hasMatch(rule.re, doc.text)) uniquePush(secrets, `${doc.rel}: ${rule.id}`)
    }
  }
  return { mail, contact, secrets }
}

/** Full commit ids written in the dated main-push baseline. */
export function parseBaselineShas(text) {
  return [...String(text).matchAll(/\b[0-9a-f]{40}\b/g)].map((match) => match[0])
}

export function loadTrailerBaseline(root) {
  const allowed = new Set()
  if (gitTop(root)) {
    try {
      const out = execFileSync('git', ['rev-list', TRAILER_BASELINE], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
      for (const sha of out.split('\n')) {
        if (sha) allowed.add(sha)
      }
    } catch {
      // The integration tip is not in this clone.
    }
  }
  const file = join(root, TRAILER_ALLOWLIST)
  if (existsSync(file)) {
    for (const sha of parseBaselineShas(readFileSync(file, 'utf8'))) allowed.add(sha)
  }
  return allowed
}

export function scanCommitHygiene(commits, trailerBaseline = new Set()) {
  const identity = []
  const freshMail = []
  const trailers = []
  let recent = 0
  let baseline = 0
  for (const commit of commits) {
    const short = commit.hash.slice(0, 7)
    for (const field of [commit.authorEmail, commit.committerEmail]) {
      if (field && !harmlessEmail(field)) uniquePush(identity, `${short}: identity mail at ${domainOf(field)}`)
    }
    if (!isNewCommit(commit)) continue
    recent += 1
    if (trailerBaseline.has(commit.hash)) baseline += 1
    else if (TRAILER.test(commit.body || '')) uniquePush(trailers, `${short}: Co-authored-by trailer`)
    const emails = findAll(EMAIL, commit.body || '')
    for (const email of emails) {
      if (!harmlessEmail(email)) uniquePush(freshMail, `${short}: mail at ${domainOf(email)}`)
    }
  }
  return { identity, freshMail, trailers, recent, baseline, total: commits.length }
}

export function checkHygiene(docs, commits, trailerBaseline = new Set()) {
  const files = scanFileHygiene(docs)
  const history = scanCommitHygiene(commits, trailerBaseline)
  const checks = [
    files.mail.length
      ? check('file-mail', 'fail', `tracked files carry accidental mail (${files.mail.length})`, files.mail)
      : check('file-mail', 'pass', 'tracked files carry no accidental mail'),
    files.contact.length
      ? check('file-contact', 'fail', `tracked files carry a phone or street pattern (${files.contact.length})`, files.contact)
      : check('file-contact', 'pass', 'tracked files carry no phone or street pattern'),
    files.secrets.length
      ? check('file-secrets', 'fail', `tracked files carry a secret pattern (${files.secrets.length})`, files.secrets)
      : check('file-secrets', 'pass', 'tracked files carry no secret pattern'),
    history.identity.length || history.freshMail.length
      ? check(
          'commit-mail',
          'fail',
          `commit metadata carries accidental mail (${history.identity.length + history.freshMail.length})`,
          [...history.identity, ...history.freshMail],
        )
      : check('commit-mail', 'pass', `commit identities stay on the house list (${history.total} commits, ${history.recent} in the clean-room window)`),
    history.trailers.length
      ? check('commit-trailers', 'fail', `new commits carry a Co-authored-by trailer (${history.trailers.length})`, history.trailers)
      : check(
          'commit-trailers',
          'pass',
          history.baseline
            ? `new commits carry no Co-authored-by trailer (${history.recent - history.baseline} checked, ${history.baseline} already on the integration base)`
            : `new commits carry no Co-authored-by trailer (${history.recent} in the window)`,
        ),
  ]
  const rolled = rollup(checks)
  return {
    id: 'hygiene',
    title: 'Privacy and clean-commit hygiene',
    status: rolled.status,
    checks,
  }
}

/**
 * The Lantern Glass. A client-side wax-seal and quote check.
 * The manifest is the committed rules and the chronicle stones.
 * This file uses no network, no cookie, and no personal field.
 */
import { stamp } from '../gatekeeper/clock.mjs'
import chronicle from '../content/chronicle.json' with { type: 'json' }
import { RULES } from '../rules/rules.mjs'

const INSTANTS = new Map()

const KNOWN_HOURS = new Map([
  ['D-3 rev. 2026-11-18', { date: '2026-11-18', hour: 12, minute: 0 }],
  ['customs and manners, proclaimed 2026-11-05', { date: '2026-11-05', hour: 15, minute: 57 }],
  ['manner, 2026-11-11', { date: '2026-11-11', hour: 12, minute: 0 }],
])

export function pacificParts(ms) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms))
  const bag = {}
  for (const part of parts) {
    if (part.type !== 'literal') bag[part.type] = part.value
  }
  if (bag.hour === '24') bag.hour = '00'
  return bag
}

/** Pacific wall time for a calendar date. Offset is 7 or 8 hours depending on the season. */
export function pacificInstant(isoDate, hour24, minute) {
  const key = `${isoDate}-${hour24}-${minute}`
  if (INSTANTS.has(key)) return INSTANTS.get(key)
  const [year, month, day] = isoDate.split('-').map(Number)
  const hour = String(hour24).padStart(2, '0')
  const min = String(minute).padStart(2, '0')
  for (const offset of [8, 7]) {
    const ms = Date.UTC(year, month - 1, day, hour24 + offset, minute, 0)
    const bag = pacificParts(ms)
    const date = `${bag.year}-${bag.month}-${bag.day}`
    const gotHour = String(bag.hour).padStart(2, '0')
    const gotMin = String(bag.minute).padStart(2, '0')
    if (date === isoDate && gotHour === hour && gotMin === min) {
      const iso = new Date(ms).toISOString()
      INSTANTS.set(key, iso)
      return iso
    }
  }
  INSTANTS.set(key, null)
  return null
}

export function instantFromSource(source) {
  if (KNOWN_HOURS.has(source)) {
    const known = KNOWN_HOURS.get(source)
    return pacificInstant(known.date, known.hour, known.minute)
  }
  const clocks = [...String(source).matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)\s+EWT/gi)]
  if (!clocks.length) {
    const date = String(source).match(/\d{4}-\d{2}-\d{2}/)
    return date ? pacificInstant(date[0], 12, 0) : null
  }
  const last = clocks.at(-1)
  const before = String(source).slice(0, last.index)
  const dates = [...before.matchAll(/\d{4}-\d{2}-\d{2}/g)]
  const date = dates.at(-1)?.[0]
  if (!date) return null
  let hour = Number(last[1]) % 12
  if (last[3].toUpperCase() === 'PM') hour += 12
  return pacificInstant(date, hour, Number(last[2]))
}

export function normalizeSpace(text) {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim()
}

export function squash(text) {
  return normalizeSpace(text).replace(/\s+/g, ' ').trim()
}

export function buildActs(rules = RULES, stones = chronicle.stones || []) {
  const acts = []
  for (const rule of rules) {
    if (rule.status !== 'SEALED' && rule.status !== 'IN_FORCE') continue
    const at = instantFromSource(rule.source)
    acts.push({
      id: rule.id,
      title: rule.title,
      status: rule.status,
      source: rule.source,
      file: 'rules/rules.mjs',
      at,
      ewt: at ? stamp(at) : '',
      text: rule.text,
      kind: 'rule',
    })
  }
  const perDay = new Map()
  for (const stone of stones) {
    const n = (perDay.get(stone.date) || 0) + 1
    perDay.set(stone.date, n)
    const at = pacificInstant(stone.date, 12, 0)
    acts.push({
      id: `STONE-${stone.date}-${n}`,
      title: stone.tag,
      status: stone.tag,
      source: `content/chronicle.json · ${stone.date}`,
      file: 'content/chronicle.json',
      at,
      ewt: at ? stamp(at) : '',
      text: stone.text,
      kind: 'chronicle',
    })
  }
  return acts
}

export const ACTS = buildActs()

export function formatSeal(act) {
  return [
    'EMBERWILD SEAL',
    `act: ${act.id}`,
    `status: ${act.status}`,
    `source: ${act.source}`,
    `ewt: ${act.ewt}`,
    '---',
    act.text,
  ].join('\n')
}

export function parseClaim(input) {
  const raw = String(input ?? '').replace(/\r\n/g, '\n').trim()
  if (!raw) return { id: '', status: '', source: '', ewt: '', body: '' }
  const parts = raw.split(/\n---\n/)
  const head = parts[0]
  if (parts.length > 1 && /^EMBERWILD SEAL\b/m.test(head)) {
    const field = (name) => {
      const match = head.match(new RegExp(`^${name}:\\s*(.*)$`, 'mi'))
      return match ? match[1].trim() : ''
    }
    return {
      id: field('act'),
      status: field('status'),
      source: field('source'),
      ewt: field('ewt'),
      body: parts.slice(1).join('\n---\n').trim(),
    }
  }
  return { id: '', status: '', source: '', ewt: '', body: raw }
}

function tokenize(text) {
  return squash(text).split(/(\s+)/).filter((part) => part.length)
}

export function wordDiff(expected, actual) {
  const a = tokenize(expected)
  const b = tokenize(actual)
  const n = a.length
  const m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const tokens = []
  const push = (op, text) => {
    const last = tokens.at(-1)
    if (last && last.op === op) last.text += text
    else tokens.push({ op, text })
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('equal', a[i])
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push('delete', a[i])
      i += 1
    } else {
      push('insert', b[j])
      j += 1
    }
  }
  while (i < n) push('delete', a[i++])
  while (j < m) push('insert', b[j++])
  return tokens
}

export function formatDiff(tokens) {
  if (!tokens?.length) return ''
  return tokens.map((token) => {
    if (token.op === 'delete') return `[-${token.text}-]`
    if (token.op === 'insert') return `{+${token.text}+}`
    return token.text
  }).join('')
}

function wordsOf(text) {
  return squash(text).split(/\s+/).filter(Boolean)
}

function dice(leftText, rightText) {
  const left = wordsOf(leftText).map((word) => word.toLowerCase())
  const right = wordsOf(rightText).map((word) => word.toLowerCase())
  if (!left.length || !right.length) return 0
  const bag = new Map()
  for (const word of left) bag.set(word, (bag.get(word) || 0) + 1)
  let hit = 0
  for (const word of right) {
    const count = bag.get(word) || 0
    if (!count) continue
    bag.set(word, count - 1)
    hit += 1
  }
  return (2 * hit) / (left.length + right.length)
}

function closeEnough(score, words) {
  if (words >= 8 && score >= 0.58) return true
  if (words >= 4 && score >= 0.72) return true
  return false
}

function metaDiff(claim, act) {
  const rows = [
    ['act', claim.id, act.id],
    ['status', claim.status, act.status],
    ['source', claim.source, act.source],
    ['ewt', claim.ewt, act.ewt],
  ]
  const tokens = []
  for (const [name, got, want] of rows) {
    if (!got || got === want) continue
    if (tokens.length) tokens.push({ op: 'equal', text: '\n' })
    tokens.push({ op: 'equal', text: `${name}: ` })
    tokens.push({ op: 'delete', text: got })
    tokens.push({ op: 'insert', text: ` ${want}` })
  }
  return tokens
}

function exactAct(body, acts) {
  const wanted = squash(body)
  if (!wanted) return null
  return acts.find((act) => squash(act.text) === wanted) || null
}

function bestClose(body, acts) {
  const words = wordsOf(body).length
  const flat = squash(body)
  let best = null
  let bestScore = 0
  for (const act of acts) {
    const actFlat = squash(act.text)
    const covered = flat.length >= 40 && (actFlat.includes(flat) || flat.includes(actFlat))
    const score = dice(act.text, body)
    const rank = covered ? Math.max(score, 0.8) : score
    if (rank > bestScore) {
      bestScore = rank
      best = act
    }
  }
  if (!best) return null
  if (closeEnough(bestScore, words) || (flat.length >= 40 && squash(best.text).includes(flat))) return best
  return null
}

export function verifyClaim(input, acts = ACTS) {
  const claim = parseClaim(input)
  const none = { verdict: 'Not in the Books', act: null, diff: null }
  if (!claim.body && !claim.id) return none
  const exact = exactAct(claim.body, acts)
  if (exact) {
    const diff = metaDiff(claim, exact)
    if (diff.length) return { verdict: 'Modified', act: exact, diff }
    return { verdict: 'Exact Match', act: exact, diff: null }
  }
  if (claim.id) {
    const named = acts.find((act) => act.id === claim.id)
    if (!named) return none
    return { verdict: 'Modified', act: named, diff: wordDiff(named.text, claim.body) }
  }
  const near = bestClose(claim.body, acts)
  if (!near) return none
  return { verdict: 'Modified', act: near, diff: wordDiff(near.text, claim.body) }
}

export function inspectPockets({ cookie = '', href, fields = [], resources = [], net = {} }) {
  const page = new URL(href)
  const external = resources.filter((value) => {
    try {
      const url = new URL(value, href)
      if (url.protocol === 'data:' || url.protocol === 'blob:') return false
      if (url.protocol === 'file:' && page.protocol === 'file:') return false
      return url.host !== page.host
    } catch {
      return true
    }
  })
  const calls = (net.fetch || 0) + (net.xhr || 0) + (net.beacon || 0) + (net.socket || 0)
  const pii = /email|e-mail|phone|tel\b|street|postal|ssn|passport/i
  const piiFields = fields.filter((field) => pii.test(`${field.name || ''} ${field.id || ''} ${field.autocomplete || ''} ${field.label || ''} ${field.placeholder || ''}`)).length
  const cookies = String(cookie).split(';').map((part) => part.trim()).filter(Boolean).length
  return {
    cookies,
    trackers: external.length,
    externalCalls: external.length + calls,
    piiFields,
  }
}

function fieldSnapshot(element) {
  return {
    name: element.getAttribute('name') || '',
    id: element.id || '',
    autocomplete: element.getAttribute('autocomplete') || '',
    label: element.getAttribute('aria-label') || '',
    placeholder: element.getAttribute('placeholder') || '',
  }
}

export function readPockets(doc, net = {}) {
  const resources = []
  for (const node of doc.querySelectorAll('script[src], img[src], iframe[src], link[href]')) {
    resources.push(node.src || node.href)
  }
  if (doc.defaultView?.performance?.getEntriesByType) {
    for (const entry of doc.defaultView.performance.getEntriesByType('resource')) resources.push(entry.name)
  }
  const fields = [...doc.querySelectorAll('input, textarea, select')].map(fieldSnapshot)
  return inspectPockets({
    cookie: doc.cookie || '',
    href: doc.location?.href || doc.baseURI || 'file:///lantern-glass.html',
    fields,
    resources,
    net,
  })
}

function sealNet(win) {
  const net = { fetch: 0, xhr: 0, beacon: 0, socket: 0 }
  if (!win || win.__lanternNet) return win?.__lanternNet || net
  const block = (key) => () => {
    net[key] += 1
    return Promise.reject(new Error('Glass Pockets'))
  }
  if (typeof win.fetch === 'function') win.fetch = block('fetch')
  if (win.XMLHttpRequest) {
    const Native = win.XMLHttpRequest
    win.XMLHttpRequest = function WrappedXHR(...args) {
      net.xhr += 1
      return new Native(...args)
    }
  }
  if (win.navigator?.sendBeacon) {
    win.navigator.sendBeacon = () => {
      net.beacon += 1
      return false
    }
  }
  if (win.WebSocket) {
    const NativeSocket = win.WebSocket
    win.WebSocket = function WrappedSocket(...args) {
      net.socket += 1
      return new NativeSocket(...args)
    }
  }
  win.__lanternNet = net
  return net
}

function fill(node, text) {
  node.textContent = text
}

export function mount(doc = document) {
  const claim = doc.getElementById('claim')
  const acts = doc.getElementById('acts')
  const hold = doc.getElementById('hold')
  const verdict = doc.getElementById('verdict')
  if (!claim || !acts || !verdict) return
  const net = sealNet(doc.defaultView)
  const byStatus = new Map()
  for (const act of ACTS) {
    const groupName = act.kind === 'chronicle' ? 'Chronicle' : act.status === 'SEALED' ? 'Sealed' : 'In force'
    if (!byStatus.has(groupName)) byStatus.set(groupName, [])
    byStatus.get(groupName).push(act)
  }
  for (const name of ['Sealed', 'In force', 'Chronicle']) {
    const group = byStatus.get(name)
    if (!group?.length) continue
    const box = doc.createElement('optgroup')
    box.label = name
    for (const act of group) {
      const option = doc.createElement('option')
      option.value = act.id
      option.textContent = `${act.id} · ${act.title}`
      box.appendChild(option)
    }
    acts.appendChild(box)
  }
  const count = doc.getElementById('act-count')
  if (count) fill(count, String(ACTS.length))

  const show = (result) => {
    verdict.dataset.verdict = result.verdict
    fill(doc.getElementById('verdict-name'), result.verdict)
    const act = result.act
    fill(doc.getElementById('act-id'), act ? act.id : '—')
    fill(doc.getElementById('act-status'), act ? act.status : '—')
    fill(doc.getElementById('act-ewt'), act ? act.ewt : '—')
    fill(doc.getElementById('act-source'), act ? act.source : '—')
    const diff = doc.getElementById('diff')
    const diffWrap = doc.getElementById('diff-wrap')
    diff.replaceChildren()
    if (result.verdict === 'Modified' && result.diff?.length) {
      diffWrap.hidden = false
      result.diff.forEach((token, index) => {
        const prev = result.diff[index - 1]
        if (prev && token.op !== 'equal' && prev.op !== 'equal' && prev.op !== token.op && !prev.text.endsWith(' ') && !token.text.startsWith(' ')) {
          const gap = doc.createElement('span')
          gap.className = 'equal'
          gap.textContent = ' '
          diff.appendChild(gap)
        }
        const span = doc.createElement('span')
        span.className = token.op
        span.textContent = token.text
        diff.appendChild(span)
      })
    } else {
      diffWrap.hidden = true
    }
    paintPockets(doc, net)
  }

  const run = () => show(verifyClaim(claim.value))
  hold.addEventListener('click', run)
  claim.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) run()
  })
  acts.addEventListener('change', () => {
    const act = ACTS.find((item) => item.id === acts.value)
    if (!act) return
    claim.value = formatSeal(act)
    run()
  })
  paintPockets(doc, net)
}

function paintPockets(doc, net) {
  const pockets = readPockets(doc, net)
  const map = {
    'pocket-cookies': pockets.cookies,
    'pocket-trackers': pockets.trackers,
    'pocket-network': pockets.externalCalls,
    'pocket-pii': pockets.piiFields,
  }
  let clean = true
  for (const [id, value] of Object.entries(map)) {
    const node = doc.getElementById(id)
    if (!node) continue
    fill(node, String(value))
    if (value !== 0) clean = false
  }
  const strip = doc.getElementById('pockets')
  if (strip) strip.dataset.clean = clean ? 'yes' : 'no'
}

if (typeof document !== 'undefined' && document.getElementById('claim')) mount(document)

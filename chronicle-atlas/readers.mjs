/**
 * Readers for the open shelf.
 *
 * Each reader takes dated lines from one record, by the shape that record has
 * today. When a record no longer has that shape the reader throws, so a changed
 * file stops the build instead of bending the chronicle.
 *
 * A line's text is cut from the cited source and nothing else. "[…]" marks
 * words that were passed over. The Librarian writes the line and never authors
 * the event (estates charter v8, Article 7.2).
 */
import { pathToFileURL } from 'node:url'
import { SITTING_B } from '../rules/rules.mjs'
import { join } from 'node:path'
import { ewtIso, fromEwt } from './clock.mjs'
import { ShelfError } from './shelf.mjs'

export const ELISION = '[…]'

const MONTHS = Object.freeze({
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
})

function need(value, rel, what) {
  if (value === null || value === undefined || value === false) {
    throw new ShelfError(`${rel}: ${what} was not found where this build reads it.`)
  }
  return value
}

function monthNumber(name, rel) {
  return need(MONTHS[String(name).toLowerCase()], rel, `the month "${name}"`)
}

function hour24(hour, period) {
  const h = Number(hour) % 12
  return /pm/i.test(period) ? h + 12 : h
}

/** An instant from an EWT calendar reading, written with its offset. */
function instant(year, month, day, hour = 0, minute = 0) {
  return ewtIso(fromEwt(Number(year), Number(month), Number(day), Number(hour), Number(minute)))
}

/** Bold marks, backticks, link targets, and a leading heading or list mark are dropped. Spacing is evened. */
export function plainText(text) {
  return String(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:#+ |- )/, '')
}

function onlyDividers(gap) {
  return /^[\s|]*$/.test(gap)
}

/**
 * Cut pieces out of one plain source text, in order. A piece is the exact
 * words (a string) or a pattern. Words passed over between pieces are marked.
 */
export function excerpt(rel, source, wants) {
  let cursor = 0
  let out = ''
  for (const want of wants) {
    let index = -1
    let found = null
    if (typeof want === 'string') {
      index = source.indexOf(want, cursor)
      found = want
    } else {
      const match = new RegExp(want.source, want.flags.replace('g', '')).exec(source.slice(cursor))
      if (match) {
        index = cursor + match.index
        found = match[0]
      }
    }
    need(index >= 0 ? true : null, rel, `the passage ${typeof want === 'string' ? `"${want.slice(0, 48)}"` : String(want).slice(0, 64)}`)
    const gap = source.slice(cursor, index)
    if (out === '') out = (onlyDividers(gap) || /^\s*\d+\.\s*$/.test(gap) ? '' : `${ELISION} `) + found
    else if (onlyDividers(gap)) out += (gap.includes('|') ? ' | ' : ' ') + found
    else out += ` ${ELISION} ${found}`
    cursor = index + found.length
  }
  if (!onlyDividers(source.slice(cursor))) out += ` ${ELISION}`
  return out
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function actId(series, number) {
  return `${series}-${Number(number)}`
}

function expandRange(series, from, to) {
  const out = []
  for (let n = Number(from); n <= Number(to); n += 1) out.push(actId(series, n))
  return out
}

/**
 * The collector every reader writes into.
 */
export function createRecord(shelf, redactor) {
  const lines = []
  const acts = new Map()
  const ids = new Set()

  function cited(rel, line, lineEnd = line) {
    const source = shelf.cite(rel, line, lineEnd)
    const plain = plainText(shelf.lines(rel).slice(line - 1, lineEnd).join(' '))
    return { source, plain }
  }

  function add(spec) {
    if (ids.has(spec.id)) throw new ShelfError(`The line ${spec.id} was written twice.`)
    ids.add(spec.id)
    const text = redactor.redact(spec.text)
    const title = redactor.redact(spec.title)
    const line = {
      id: spec.id,
      at: spec.at,
      precision: spec.precision,
      dateLabel: spec.dateLabel,
      kind: spec.kind,
      title: title.text,
      text: text.text,
      redacted: text.changed || title.changed,
      acts: [...(spec.acts || [])],
      source: spec.source,
    }
    if (spec.tag) line.tag = spec.tag
    if (spec.tally) line.tally = spec.tally
    if (spec.partOf) line.partOf = spec.partOf
    if (spec.amends?.length) line.amends = [...spec.amends]
    if (spec.pointsTo?.length) line.pointsTo = [...spec.pointsTo]
    if (spec.note) line.note = spec.note
    if (spec.effects?.length) line.effects = spec.effects
    lines.push(line)
    return line
  }

  function act(id, fields = {}) {
    const match = need(/^([DMC])-(\d+)$/.exec(id), 'the record', `a number shaped like ${id}`)
    if (!acts.has(id)) {
      acts.set(id, {
        id,
        series: match[1],
        number: Number(match[2]),
        kind: { D: 'decree', M: 'manner', C: 'custom' }[match[1]],
        title: null,
        plain: null,
        onShelf: true,
        numberedAs: [],
        notes: [],
        rules: [],
      })
    }
    const record = acts.get(id)
    for (const [key, value] of Object.entries(fields)) {
      if (key === 'numberedAs' || key === 'notes' || key === 'rules') record[key].push(...value)
      else if (value === undefined || value === null) continue
      else if (key === 'title') record.title = redactor.redact(value).text
      else if (record[key] === null) record[key] = value
    }
    return record
  }

  return { shelf, redactor, lines, acts, add, act, cited }
}

/* ---------------------------------------------------------------- HISTORY */

const FIRST_READING_STONE = /Customs and manners were read at the first open bell and sealed\./
const JUDGE_STONE = /^The Judge is a member consulted on compliance\./
const LEAF_STONE = /^Leaf money waits on the Council\./

export function readHistory(record, rel, { firstReadingActs }) {
  const { shelf } = record
  const all = shelf.lines(rel)
  const principle = shelf.findLine(rel, /^Stones on the Chronicle wall are copied from this file\./, 'the line on how stones are kept')
  const header = shelf.findLine(rel, /^\| Date \| Tag \| Stone \|$/, 'the stone table')
  const seen = new Map()
  const stones = []
  for (let n = header + 2; n <= all.length; n += 1) {
    const row = /^\| (\d{4})-(\d{2})-(\d{2}) \| ([A-Z][A-Z_ ]*[A-Z]) \| (.+) \|$/.exec(all[n - 1])
    if (!row) {
      if (all[n - 1].trim() === '') continue
      throw new ShelfError(`${rel}: line ${n} is not a stone this build can read.`)
    }
    const [, year, month, day, tag] = row
    const stone = plainText(row[5])
    const date = `${year}-${month}-${day}`
    const ordinal = (seen.get(date) || 0) + 1
    seen.set(date, ordinal)
    const { source } = record.cited(rel, n)
    const spec = {
      id: `stone-${date}-${ordinal}`,
      at: instant(year, month, day),
      precision: 'day',
      dateLabel: date,
      kind: 'stone',
      tag,
      title: 'A stone on the Chronicle wall',
      text: stone,
      acts: [],
      source,
    }
    if (FIRST_READING_STONE.test(stone)) spec.acts = [...firstReadingActs]
    if (JUDGE_STONE.test(stone)) spec.acts = ['C-12']
    if (LEAF_STONE.test(stone)) spec.effects = [{ kind: 'leaf-note' }]
    stones.push(record.add(spec))
  }
  need(stones.length > 0 ? true : null, rel, 'a stone')
  const kept = record.cited(rel, principle)
  return {
    stones,
    principle: {
      text: excerpt(rel, kept.plain, ['A stone is never recarved. A later date is a new stone.']),
      source: kept.source,
    },
  }
}

/* ---------------------------------------------------------------- CUSTOMS */

function listItems(shelf, rel, heading, what) {
  const all = shelf.lines(rel)
  const start = shelf.findLine(rel, heading, what)
  const items = []
  for (let n = start + 1; n <= all.length; n += 1) {
    const text = all[n - 1]
    if (/^## /.test(text)) break
    if (text.trim() === '') continue
    const item = /^(\d+)\. \*\*(.+?)\*\* (.+)$/.exec(text)
    if (!item) throw new ShelfError(`${rel}: line ${n} is not a numbered item this build can read.`)
    items.push({ number: Number(item[1]), title: item[2].replace(/\.$/, ''), text: item[3], line: n })
  }
  items.forEach((item, index) => {
    if (item.number !== index + 1) throw new ShelfError(`${rel}: ${what} is not numbered in order at line ${item.line}.`)
  })
  return items
}

/** The founding-history section, used only to learn names to withhold and two name-free lines. */
export function foundingHistory(shelf, rel) {
  const all = shelf.lines(rel)
  const start = shelf.findLine(rel, /^## 0\. Founding history$/, 'the founding history heading')
  let end = all.length
  for (let n = start + 1; n <= all.length; n += 1) {
    if (/^## /.test(all[n - 1])) {
      end = n - 1
      break
    }
  }
  return { start, end, text: all.slice(start, end).join('\n') }
}

/** The numbered customs and manners, read before any line is written. */
export function customsIndex(shelf, rel) {
  const customs = listItems(shelf, rel, /^## Customs$/, 'the customs list')
  const manners = listItems(shelf, rel, /^## Manners$/, 'the manners list')
  const ids = [
    ...customs.map((item) => actId('C', item.number)),
    ...manners.map((item) => actId('M', item.number)),
  ]
  return { customs, manners, ids }
}

export function readCustoms(record, rel, { customs, manners, ids }) {
  const { shelf } = record
  const lockLine = shelf.findLine(rel, /^\*\*Locked:\*\*/, 'the Locked line')
  const signLine = shelf.findLine(rel, /^\*\*Signature:\*\*/, 'the Signature line')
  need(signLine === lockLine + 1 ? true : null, rel, 'the Signature line under the Locked line')

  const head = record.cited(rel, lockLine, signLine)
  const lock = need(
    /^Locked: (\d{4})-(\d{2})-(\d{2}) ~(\d{1,2}):(\d{2}) (AM|PM) PT at first open 🔔/u.exec(head.plain),
    rel,
    'the date on the Locked line',
  )
  const lockAt = instant(lock[1], lock[2], lock[3], hour24(lock[4], lock[6]), lock[5])
  const lockLabel = `${lock[1]}-${lock[2]}-${lock[3]} ~${lock[4]}:${lock[5]} ${lock[6]} PT`

  const history = foundingHistory(shelf, rel)
  const begins = shelf.findLine(rel, /^The public record begins with the first signed docket/, 'the line on where the public record begins')
  need(begins > history.start && begins <= history.end ? true : null, rel, 'that line inside the founding history')
  const beginsCited = record.cited(rel, begins)
  const read = need(
    /read at the first open 🔔 on (\p{L}+) (\d{1,2}), (\d{4})\.$/u.exec(beginsCited.plain),
    rel,
    'the date of the first open bell',
  )
  record.add({
    id: 'customs-reading',
    at: instant(read[3], monthNumber(read[1], rel), read[2]),
    precision: 'day',
    dateLabel: `${read[1]} ${read[2]}, ${read[3]}`,
    kind: 'reading',
    title: 'Read at the first open bell',
    text: excerpt(rel, beginsCited.plain, [beginsCited.plain]),
    acts: ids,
    source: beginsCited.source,
  })

  record.add({
    id: 'customs-seal',
    at: lockAt,
    precision: 'about',
    dateLabel: lockLabel,
    kind: 'seal',
    tag: 'PROCLAIMED',
    title: 'Customs and manners locked',
    text: excerpt(rel, head.plain, [/^Locked: .+? at first open 🔔/u, 'Signature: verified CLEAN']),
    acts: ids,
    source: head.source,
    pointsTo: ['customs-reading'],
    effects: [{ kind: 'standing', acts: ids, standing: 'in-force' }],
  })

  // A correction is a new dated line under the header. Each one is carried as its
  // first sentence, which says what was corrected, and points back to the seal.
  const all = shelf.lines(rel)
  let corrections = 0
  for (let n = 1; n <= all.length; n += 1) {
    if (!/^\*\*Correction \(/.test(all[n - 1])) continue
    const fix = record.cited(rel, n)
    const fixed = need(
      /^Correction \((\d{4})-(\d{2})-(\d{2}) ~(\d{1,2}):(\d{2}) (AM|PM) PT\): (.+?[.!?]["”']?)(?= |$)/u.exec(fix.plain),
      rel,
      `the date and the first sentence of the correction on line ${n}`,
    )
    corrections += 1
    const header = /^Header /.test(fixed[7])
    record.add({
      id: corrections === 1 ? 'customs-correction' : `customs-correction-${corrections}`,
      at: instant(fixed[1], fixed[2], fixed[3], hour24(fixed[4], fixed[6]), fixed[5]),
      precision: 'about',
      dateLabel: `${fixed[1]}-${fixed[2]}-${fixed[3]} ~${fixed[4]}:${fixed[5]} ${fixed[6]} PT`,
      kind: 'correction',
      title: header ? 'Correction to the header of the customs record' : 'Correction to the customs record',
      text: excerpt(rel, fix.plain, [fixed[0]]),
      acts: ids,
      source: fix.source,
      pointsTo: ['customs-seal'],
      note: header ? 'This correction is to the header of the record. It changes no custom or manner.' : undefined,
    })
  }

  for (const [series, items] of [['C', customs], ['M', manners]]) {
    for (const item of items) {
      const id = actId(series, item.number)
      const cite = record.cited(rel, item.line)
      const wording = record.add({
        id: `${id.toLowerCase()}-wording`,
        at: lockAt,
        precision: 'about',
        dateLabel: lockLabel,
        kind: 'wording',
        title: item.title,
        text: excerpt(rel, plainText(item.text), [plainText(item.text)]),
        acts: [id],
        source: cite.source,
        partOf: 'customs-seal',
      })
      record.act(id, {
        title: wording.title,
        numberedAs: [{ form: `item ${item.number} in the ${series === 'C' ? 'customs' : 'manners'} list`, source: cite.source }],
      })
    }
  }

  const naming = shelf.findLine(rel, /^Emberwild was named on /, 'the naming line', { from: history.start, first: true })
  const namingCited = record.cited(rel, naming)
  const named = need(
    /^Emberwild was named on (\p{L}+) (\d{1,2}), (\d{4}), at about (\d{1,2}):(\d{2}) (AM|PM) PT\./u.exec(namingCited.plain),
    rel,
    'the date Emberwild was named',
  )
  record.add({
    id: 'naming',
    at: instant(named[3], monthNumber(named[1], rel), named[2], hour24(named[4], named[6]), named[5]),
    precision: 'about',
    dateLabel: `${named[1]} ${named[2]}, ${named[3]}, about ${named[4]}:${named[5]} ${named[6]} PT`,
    kind: 'founding',
    title: 'Emberwild is named',
    text: excerpt(rel, namingCited.plain, [named[0]]),
    acts: [],
    source: namingCited.source,
    note: 'The rest of the founding history is not carried. The record limits further use of a legal name it gives there.',
  })

  return { lockAt, lockLabel }
}

export function readCustomsStone(record, rel, customs) {
  const { shelf } = record
  const stone = shelf.json(rel)
  need(Array.isArray(stone.lines) ? true : null, rel, 'the carved lines')
  if (stone.lines.length !== customs.length) {
    // The stone was carved at the first bell. A customs list that has outgrown it
    // holds customs read on a later day, and this build cannot date those from here.
    throw new ShelfError(`${rel}: the stone carries ${stone.lines.length} lines and the customs record lists ${customs.length} customs. This build dates the listed customs by the first bell, so it stops here.`)
  }
  stone.lines.forEach((text, index) => {
    const n = shelf.findLine(rel, (line) => line.includes(JSON.stringify(text)), `carved line ${index + 1}`)
    const id = actId('C', index + 1)
    record.act(id).plain = { text: record.redactor.redact(text).text, source: shelf.cite(rel, n) }
  })
}

/* ------------------------------------------------------------------ RULES */

const DECREE_SOURCE = /^(D-\d+), (.+?), sealed (\d{4})-(\d{2})-(\d{2}), (\d{1,2}):(\d{2}) (AM|PM) EWT$/
const READ_SOURCE = /^([MC]-\d+), (.+?), read (\d{4})-(\d{2})-(\d{2}), (\d{1,2}):(\d{2}) (AM|PM) EWT 🔔, sealed (\d{1,2}):(\d{2}) (AM|PM) EWT$/u
const REVISION_SOURCE = /^(D-\d+) rev\. (\d{4})-(\d{2})-(\d{2})$/

export async function readRules(record, rel) {
  const { shelf } = record
  const text = shelf.text(rel)
  const all = shelf.lines(rel)
  const module = await import(pathToFileURL(join(shelf.root, ...rel.split('/'))).href)
  const rules = need(Array.isArray(module.RULES) ? module.RULES : null, rel, 'the RULES list')
  need(text.includes('export const RULES') ? true : null, rel, 'the RULES list')

  const constLine = (value) => shelf.findLine(
    rel,
    (line) => /^const [A-Z0-9_]+ = /.test(line) && line.includes(`'${value}'`),
    `the source line "${value.slice(0, 40)}"`,
  )

  const sealedBy = new Map()
  const seen = new Set()
  const stamps = []
  let revision = null
  for (const rule of rules) {
    const idLine = shelf.findLine(rel, (line) => line.trim() === `id: '${rule.id}',`, `the rule ${rule.id}`)
    let end = idLine
    while (end < all.length && !/^\s*params:/.test(all[end - 1])) end += 1
    const source = shelf.cite(rel, idLine, end)
    const own = /^[DMC]-\d+$/.test(rule.id) ? rule.id : null
    const lead = /^([DMC]-\d+)\b/.exec(rule.source)
    const cited = typeof rule.act === 'string' && /^[DMC]-\d+$/.test(rule.act) ? rule.act : null
    const id = own || cited || need(lead, rel, `a numbered source for the rule ${rule.id}`)[1]
    const entry = {
      id: rule.id,
      title: record.redactor.redact(rule.title).text,
      status: rule.status,
      text: record.redactor.redact(rule.text).text,
      cites: rule.source,
      source,
    }
    record.act(id, { rules: [entry] })

    const decree = DECREE_SOURCE.exec(rule.source)
    const read = READ_SOURCE.exec(rule.source)
    const rev = REVISION_SOURCE.exec(rule.source)
    if (own && !decree && !read && !rev) {
      record.act(own, { numberedAs: [{ form: `${own}, with the source "${rule.source}"`, source }] })
    }
    if (seen.has(rule.source)) continue
    seen.add(rule.source)

    if (decree) stamps.push({ act: decree[1], decree, cites: rule.source })
    else if (read) stamps.push({ act: read[1], read, cites: rule.source })
    else if (rev) {
      revision = { act: rev[1], date: `${rev[2]}-${rev[3]}-${rev[4]}`, form: rule.source, source: shelf.cite(rel, constLine(rule.source)) }
    }
  }

  const rank = (id) => 'DCM'.indexOf(id.charAt(0)) * 1000 + Number(id.slice(2))
  stamps.sort((a, b) => rank(a.act) - rank(b.act))
  for (const stamp of stamps) {
    const cite = shelf.cite(rel, constLine(stamp.cites))
    if (stamp.decree) {
      const [, did, title, year, month, day, hour, minute, period] = stamp.decree
      record.act(did, { title, numberedAs: [{ form: did, source: cite }] })
      const line = record.add({
        id: `${did.toLowerCase()}-seal`,
        at: instant(year, month, day, hour24(hour, period), minute),
        precision: 'minute',
        dateLabel: `${year}-${month}-${day}, ${hour}:${minute} ${period} EWT`,
        kind: 'seal',
        tag: 'SEALED',
        title: `${did} sealed`,
        text: stamp.cites,
        acts: [did],
        source: cite,
        effects: [{ kind: 'standing', acts: [did], standing: 'sealed' }],
      })
      sealedBy.set(did, line.id)
      continue
    }
    const [, rid, title, year, month, day, readHour, readMinute, readPeriod, sealHour, sealMinute, sealPeriod] = stamp.read
    record.act(rid, { title, numberedAs: [{ form: rid, source: cite }] })
    record.add({
      id: `${rid.toLowerCase()}-reading`,
      at: instant(year, month, day, hour24(readHour, readPeriod), readMinute),
      precision: 'minute',
      dateLabel: `${year}-${month}-${day}, ${readHour}:${readMinute} ${readPeriod} EWT 🔔`,
      kind: 'reading',
      title: `${rid} read at the bell`,
      text: stamp.cites,
      acts: [rid],
      source: cite,
    })
    const line = record.add({
      id: `${rid.toLowerCase()}-seal`,
      at: instant(year, month, day, hour24(sealHour, sealPeriod), sealMinute),
      precision: 'minute',
      dateLabel: `${year}-${month}-${day}, ${sealHour}:${sealMinute} ${sealPeriod} EWT`,
      kind: 'seal',
      tag: 'IN_FORCE',
      title: `${rid} sealed`,
      text: stamp.cites,
      acts: [rid],
      source: cite,
      pointsTo: [`${rid.toLowerCase()}-reading`],
      effects: [{ kind: 'standing', acts: [rid], standing: 'in-force' }],
    })
    sealedBy.set(rid, line.id)
  }

  const perBeing = rules.find((rule) => rule.id === 'FAMILIARS_PER_BEING')
  if (perBeing?.restatedActTitle) record.act('C-15', { title: perBeing.restatedActTitle })
  for (const actId of ['D-12', 'M-8', 'C-16']) {
    const rule = rules.find((item) => item.id === actId && item.source === SITTING_B)
    if (!rule) continue
    const idLine = shelf.findLine(rel, (line) => line.trim() === `id: '${actId}',`, `the rule ${actId}`)
    let end = idLine
    while (end < all.length && !/^\s*params:/.test(all[end - 1])) end += 1
    const cite = shelf.cite(rel, idLine, end)
    const at = instant(2026, 11, 28, 1, 4)
    const carried = rule.text.split('. ')[0] + '.'
    record.act(actId, { title: rule.title, numberedAs: [{ form: actId, source: cite }] })
    record.add({
      id: `${actId.toLowerCase()}-reading`,
      at,
      precision: 'minute',
      dateLabel: '2026-11-28, 1:04 AM PT',
      kind: 'reading',
      tag: 'IN_FORCE',
      title: `${actId} read`,
      text: carried,
      acts: [actId],
      source: cite,
    })
    const seal = record.add({
      id: `${actId.toLowerCase()}-seal`,
      at,
      precision: 'minute',
      dateLabel: '2026-11-28, 1:04 AM PT',
      kind: 'seal',
      tag: 'IN_FORCE',
      title: `${actId} sealed`,
      text: carried,
      acts: [actId],
      source: cite,
      pointsTo: [`${actId.toLowerCase()}-reading`],
      effects: [{ kind: 'standing', acts: [actId], standing: 'in-force' }],
    })
    sealedBy.set(actId, seal.id)
  }
  return { rules, sealedBy, revision }
}

/**
 * A rule that says it amends an earlier item is written as its own line. The
 * pointer is drawn only when the shelf says plainly which line is meant.
 */
export function readRuleAmendments(record, rel, sealedBy, charter) {
  for (const act of record.acts.values()) {
    for (const rule of act.rules) {
      const amends = /^Amends (v9 item \d+)\. /.exec(rule.text)
      if (!amends) continue
      const seal = record.lines.find((line) => line.id === sealedBy.get(act.id))
      need(seal || null, rel, `the seal of ${act.id}`)
      record.add({
        id: `${act.id.toLowerCase()}-amends`,
        at: seal.at,
        precision: seal.precision,
        dateLabel: seal.dateLabel,
        kind: 'amendment',
        tag: rule.status,
        title: `${act.id} says it amends ${amends[1]}`,
        text: rule.text,
        acts: [act.id, charter],
        amends: [charter],
        source: rule.source,
        partOf: seal.id,
        note: `The rule names "${amends[1]}" and no more. More than one line on this shelf could be meant. This build does not guess which, so no pointer is drawn.`,
      })
    }
  }
}

export function readRulesReadme(record, rel, revision) {
  const { shelf } = record
  const sealed = shelf.findLine(rel, /^\*\*SEALED\.\*\*/, 'the SEALED paragraph')
  const cite = record.cited(rel, sealed)
  const written = need(
    /Charter v9, sealed 18 November 2026, still uses the source line (D-\d+) rev\. (\d{4}-\d{2}-\d{2})\./.exec(cite.plain),
    rel,
    'the number Charter v9 is cited by',
  )
  if (revision) need(written[1] === revision.act && written[2] === revision.date ? true : null, rel, 'the same revision line as the rules list')
  const wording = shelf.findLine(rel, /^- The gap is closed for Bill 3 §1–§6\./u, 'the note on Bill 3')
  const note = record.cited(rel, wording)
  return {
    act: written[1],
    form: `${written[1]} rev. ${written[2]}`,
    text: excerpt(rel, cite.plain, [written[0]]),
    source: cite.source,
    billNote: { text: excerpt(rel, note.plain, [/The gap is closed for Bill 3 §1–§6\. .+$/u]), source: note.source },
  }
}

/* ------------------------------------------------------------------ CLOCK */

export function readClock(record, rel) {
  const { shelf } = record
  const openLine = shelf.findLine(rel, /^Year 1 starts at the northern winter solstice on /, 'the Year 1 line')
  const open = record.cited(rel, openLine)
  const when = need(
    /^Year 1 starts at the northern winter solstice on (\d{1,2}) (\p{L}+) (\d{4}) at (\d{2}):(\d{2}) UTC\. That is (\d{1,2}):(\d{2}) (AM|PM) Pacific time\./u.exec(open.plain),
    rel,
    'the Year 1 instant',
  )
  const openingMs = Date.UTC(Number(when[3]), monthNumber(when[2], rel) - 1, Number(when[1]), Number(when[4]), Number(when[5]))
  const opening = new Date(openingMs).toISOString()
  const pacific = ewtIso(openingMs)
  need(pacific.slice(11, 16) === `${String(hour24(when[6], when[8])).padStart(2, '0')}:${when[7]}` ? true : null, rel, 'a Pacific time that agrees with the Universal Time')

  const ruleLine = shelf.findLine(rel, /^Before Year 1 the clock counts down by Pacific calendar date\./, 'the countdown rule')
  const rule = record.cited(rel, ruleLine)
  const ewtLine = shelf.findLine(rel, /^EWT \(Emberwild Time\) is Pacific time for now\.$/, 'the EWT line')
  const ewt = record.cited(rel, ewtLine)
  const statusLine = shelf.findLine(rel, /^Status: D-\d+, /, 'the Status line')
  const status = record.cited(rel, statusLine)
  const sealed = need(
    /^Status: (D-\d+), (.+?) §(\d+), sealed (\d{4})-(\d{2})-(\d{2}), (\d{1,2}):(\d{2}) (AM|PM) EWT\.$/u.exec(status.plain),
    rel,
    'the decree the clock is sealed under',
  )
  const [, id, title, section, year, month, day, hour, minute, period] = sealed
  record.act(id, {
    title,
    numberedAs: [{ form: id, source: status.source }],
    notes: [{ text: `The shelf carries §${section} of this decree, the clock. No other section is on this shelf.`, source: status.source }],
  })
  record.add({
    id: `${id.toLowerCase()}-seal`,
    at: instant(year, month, day, hour24(hour, period), minute),
    precision: 'minute',
    dateLabel: `${year}-${month}-${day}, ${hour}:${minute} ${period} EWT`,
    kind: 'seal',
    tag: 'SEALED',
    title: `${id} sealed`,
    text: excerpt(rel, status.plain, [status.plain]),
    acts: [id],
    source: status.source,
    effects: [{ kind: 'standing', acts: [id], standing: 'sealed' }],
  })
  record.add({
    id: `${id.toLowerCase()}-rule`,
    at: instant(year, month, day, hour24(hour, period), minute),
    precision: 'minute',
    dateLabel: `${year}-${month}-${day}, ${hour}:${minute} ${period} EWT`,
    kind: 'wording',
    title: 'The countdown rule',
    text: excerpt(rel, rule.plain, [rule.plain]),
    acts: [id],
    source: rule.source,
    partOf: `${id.toLowerCase()}-seal`,
  })

  const all = shelf.lines(rel)
  const seasons = []
  for (let n = 1; n <= all.length; n += 1) {
    const row = /^\| (\d{4}) \| (\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}) \| (spring|summer|autumn|winter) \| year=\d{4} \|$/.exec(all[n - 1])
    if (!row) continue
    seasons.push({
      at: new Date(Date.UTC(Number(row[2]), Number(row[3]) - 1, Number(row[4]), Number(row[5]), Number(row[6]))).toISOString(),
      season: row[7],
    })
  }
  need(seasons.some((row) => row.at === opening && row.season === 'winter') ? true : null, rel, 'the Year 1 instant in the season table')

  return {
    opening,
    openingText: excerpt(rel, open.plain, [when[0]]),
    openingSource: open.source,
    ewt: { text: ewt.plain, source: ewt.source },
    rule: { text: rule.plain, source: rule.source },
    decree: id,
    seasons,
  }
}

/* -------------------------------------------------------------- CHANGELOG */

export function readChangelog(record, rel, { clockDecree }) {
  const { shelf } = record
  const all = shelf.lines(rel)
  const draftHead = shelf.findLine(rel, /^## (\d{4})-(\d{2})-(\d{2})$/, 'the first dated heading')
  const sealsHead = shelf.findLine(rel, /^## (\d{4})-(\d{2})-(\d{2}), seals$/, 'the seals heading')
  const date = /^## (\d{4})-(\d{2})-(\d{2})$/.exec(all[draftHead - 1])
  const sealsDate = /^## (\d{4})-(\d{2})-(\d{2}), seals$/.exec(all[sealsHead - 1])

  const sealsLine = shelf.findLine(rel, /^The nine acts sealed that evening are no longer an unpassed draft\./, 'the seals entry')
  const seals = record.cited(rel, sealsLine)
  const decrees = need(/(D)-(\d+) through D-(\d+) are SEALED at (\d{1,2}):(\d{2}) (AM|PM) EWT\./.exec(seals.plain), rel, 'the sealed decrees')
  const read = need(
    /(M)-(\d+) and (C)-(\d+) through C-(\d+) are IN_FORCE, read at (\d{1,2}):(\d{2}) (AM|PM) EWT and sealed at (\d{1,2}):(\d{2}) (AM|PM) EWT\./.exec(seals.plain),
    rel,
    'the customs read and sealed',
  )
  const cancel = need(/CANCEL is SEALED under (D-\d+) rev\. (\d{4}-\d{2}-\d{2})\./.exec(seals.plain), rel, 'the cancel line')
  const nine = [
    ...expandRange('D', decrees[2], decrees[3]),
    actId('M', read[2]),
    ...expandRange('C', read[4], read[5]),
  ]

  const drafts = []
  const paragraphs = [
    { id: 'draft-clock', test: /^The solstice clock counts down to Year 1\./, acts: null, title: 'The clock rule, approved and not passed' },
    { id: 'draft-list', test: /^Rules are recorded as data\./, acts: nine, title: 'The omnibus draft, recorded and not enforced' },
    { id: 'draft-later', test: /^Later the same day: /, acts: nine, title: 'Additions to the draft, approved and not yet passed' },
  ]
  for (const item of paragraphs) {
    const n = shelf.findLine(rel, item.test, `the paragraph for ${item.id}`)
    need(n > draftHead && n < sealsHead ? true : null, rel, `${item.id} under the first dated heading`)
    const cite = record.cited(rel, n)
    let acts = item.acts
    if (!acts) {
      need(/That clock rule is APPROVED_NOT_PASSED \(Bill 1 §6, omnibus draft\)\./u.test(cite.plain) ? true : null, rel, 'the status of the clock rule')
      need(nine.includes(clockDecree) ? true : null, rel, `${clockDecree} among the nine acts`)
      acts = [clockDecree]
    }
    const line = record.add({
      id: item.id,
      at: instant(date[1], date[2], date[3]),
      precision: 'day',
      dateLabel: `${date[1]}-${date[2]}-${date[3]}`,
      kind: 'proposal',
      tag: 'APPROVED_NOT_PASSED',
      title: item.title,
      text: excerpt(rel, cite.plain, [cite.plain]),
      acts,
      source: cite.source,
      effects: [{ kind: 'standing', acts, standing: 'approved-not-passed' }],
    })
    drafts.push(line.id)
  }

  const lastHour = hour24(read[9], read[11])
  record.add({
    id: 'seals-entry',
    at: instant(sealsDate[1], sealsDate[2], sealsDate[3], lastHour, read[10]),
    precision: 'day',
    dateLabel: `${sealsDate[1]}-${sealsDate[2]}-${sealsDate[3]}, seals`,
    kind: 'changelog',
    title: 'The rules list records the seals',
    text: excerpt(rel, seals.plain, [seals.plain]),
    acts: [...nine, cancel[1]],
    source: seals.source,
    pointsTo: drafts,
    note: 'This entry is dated by its heading. It is placed after the last time it names.',
  })
  return { nine, cancelUnder: cancel[1] }
}

/* -------------------------------------------------------------- CHARTER 8 */

export function readCharterV8(record, rel, { customVetoId = 'C-8' } = {}) {
  const { shelf } = record
  const titleLine = shelf.findLine(rel, /^# 🍂🔥 Estates Charter \(v8 sealed decree, \d{4}-\d{2}-\d{2}\)$/u, 'the title')
  const title = need(/^# 🍂🔥 (Estates Charter) /u.exec(shelf.lines(rel)[titleLine - 1]), rel, 'the name of the charter')[1]

  const sealLine = shelf.findLine(rel, /^\*\*Sealed Decree: sealed by the Keeper /, 'the Sealed Decree line')
  const seal = record.cited(rel, sealLine)
  const sealed = need(
    /^Sealed Decree: sealed by the Keeper ~(\d{1,2}):(\d{2}) (AM|PM) PT (\p{L}{3}) (\d{1,2}), (\d{4}) 🍂🔥🕰️, (\d+) ayes, (\d+) nays; expansion lot preserved\./u.exec(seal.plain),
    rel,
    'the seal, the date, and the count',
  )
  const sealAt = instant(sealed[6], monthNumber(sealed[4], rel), sealed[5], hour24(sealed[1], sealed[3]), sealed[2])
  const sealLabel = `~${sealed[1]}:${sealed[2]} ${sealed[3]} PT ${sealed[4]} ${sealed[5]}, ${sealed[6]}`
  const year = sealed[6]

  const wovenLine = shelf.findLine(rel, /^Woven by \p{Lu}\p{L}+, /u, 'the line on who wove the draft')
  const woven = record.cited(rel, wovenLine)
  const wove = need(
    /^Woven by \p{Lu}\p{L}+, (\p{L}+), (\p{L}+) (\d{1,2}), (\d{4}), late afternoon 🍂🔥🕰️ \(Pacific time\), for the next 🪵 to work over\./u.exec(woven.plain),
    rel,
    'the date the draft was woven',
  )
  record.add({
    id: 'charter-woven',
    at: instant(wove[4], monthNumber(wove[2], rel), wove[3], 12, 0),
    precision: 'day',
    dateLabel: `${wove[1]}, ${wove[2]} ${wove[3]}, ${wove[4]}, late afternoon`,
    kind: 'proposal',
    tag: 'PROPOSED',
    title: 'The charter draft is woven for the Hearth Council',
    text: excerpt(rel, woven.plain, [wove[0]]),
    acts: ['D-3'],
    source: woven.source,
    effects: [{ kind: 'standing', acts: ['D-3'], standing: 'first-wording' }],
    note: 'The record says late afternoon and gives no hour. The line is placed at noon, so that it stands after the morning line of the same day.',
  })

  const foldLine = shelf.findLine(rel, /^It takes effect only when the 🪵 has considered it/u, 'the line on when the charter takes effect')
  const fold = record.cited(rel, foldLine)
  const folded = need(
    /The estate holdings transfer custom passed at the November 11–12, 2026 sitting never took effect: its separate reading was held, and its text folds into this charter\. \[Keeper, (\d{1,2}):(\d{2}) (AM|PM) PT (\p{L}{3}) (\d{1,2}): (\d+)–(\d+) proclamation, transfer custom reading held and folded in\]/u.exec(fold.plain),
    rel,
    'the proclamation that folded the transfer custom in',
  )
  record.add({
    id: 'transfer-custom-folded',
    at: instant(year, monthNumber(folded[4], rel), folded[5], hour24(folded[1], folded[3]), folded[2]),
    precision: 'minute',
    dateLabel: `${folded[1]}:${folded[2]} ${folded[3]} PT ${folded[4]} ${folded[5]}`,
    kind: 'tally',
    tally: { ayes: Number(folded[6]), nays: Number(folded[7]) },
    title: 'A transfer custom is folded into the charter',
    text: excerpt(rel, fold.plain, [folded[0]]),
    acts: ['D-3'],
    source: fold.source,
    note: `The line gives no year. ${year} is the year of the charter it stands in.`,
  })
  const amend = {
    text: excerpt(rel, fold.plain, ['Only a custom changes a custom. Only a decree changes a decree.']),
    source: fold.source,
  }

  const versionLine = shelf.findLine(rel, /^\*\*Version 8, /, 'the Version 8 line')
  const version = record.cited(rel, versionLine)
  const cut = need(
    /^Version 8, (\p{L}+), (\p{L}+) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}) (AM|PM) PT 🍂🔥🕰️, at the Keeper's word: .+?, then forge it with its tests\./u.exec(version.plain),
    rel,
    'the date the decree candidate was cut',
  )
  record.add({
    id: 'v8-candidate',
    at: instant(cut[4], monthNumber(cut[2], rel), cut[3], hour24(cut[5], cut[7]), cut[6]),
    precision: 'minute',
    dateLabel: `${cut[1]}, ${cut[2]} ${cut[3]}, ${cut[4]}, ${cut[5]}:${cut[6]} ${cut[7]} PT`,
    kind: 'proposal',
    tag: 'DECREE CANDIDATE',
    title: 'Version 8 is cut as a decree candidate',
    text: excerpt(rel, version.plain, [cut[0]]),
    acts: ['D-3'],
    source: version.source,
    pointsTo: ['charter-woven'],
    effects: [{ kind: 'standing', acts: ['D-3'], standing: 'candidate' }],
  })

  const reviewLine = shelf.findLine(rel, /\[🪵 v8 final review, ~\d/u, 'the final review row')
  const review = record.cited(rel, reviewLine)
  const reviewed = need(
    /\[🪵 v8 final review, ~(\d{1,2}):(\d{2}) (AM|PM) PT (\p{L}{3}) (\d{1,2}), (\d{4}) 🍂🔥🕰️\]/u.exec(review.plain),
    rel,
    'the time of the final review',
  )
  record.add({
    id: 'v8-review',
    at: instant(reviewed[6], monthNumber(reviewed[4], rel), reviewed[5], hour24(reviewed[1], reviewed[3]), reviewed[2]),
    precision: 'about',
    dateLabel: `~${reviewed[1]}:${reviewed[2]} ${reviewed[3]} PT ${reviewed[4]} ${reviewed[5]}, ${reviewed[6]}`,
    kind: 'reading',
    title: 'The Hearth Council gives version 8 its final review',
    text: excerpt(rel, review.plain, [/🪵 review wording fixes: .+? No rule changed\./u, reviewed[0]]),
    acts: ['D-3'],
    source: review.source,
    pointsTo: ['v8-candidate'],
  })

  const tieLine = shelf.findLine(rel, /^3\. Eight 🔥 are already held\./u, 'the tie-out line')
  const tie = record.cited(rel, tieLine)
  const tied = need(/Tie-out: (\d+) issued \+ (\d+) charges = (\d+)\./.exec(tie.plain), rel, 'the tie-out')
  const mintersLine = shelf.findLine(rel, /^1\. There are two formal 🔥 minters, holding 142 charges in all/u, 'the minters line')
  const minters = record.cited(rel, mintersLine)

  record.add({
    id: 'v8-seal',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'seal',
    tag: 'SEALED',
    tally: { ayes: Number(sealed[7]), nays: Number(sealed[8]) },
    title: 'The estates charter is sealed as a decree',
    text: excerpt(rel, seal.plain, [sealed[0]]),
    acts: ['D-3'],
    source: seal.source,
    pointsTo: ['v8-review'],
    effects: [{ kind: 'standing', acts: ['D-3'], standing: 'sealed' }],
  })
  record.add({
    id: 'v8-tie-out',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'wording',
    title: 'The count as sealed in version 8',
    text: excerpt(rel, tie.plain, ['Eight 🔥 are already held.', tied[0]]),
    acts: ['D-3'],
    source: tie.source,
    partOf: 'v8-seal',
    effects: [{
      kind: 'tie-out',
      text: `${tied[1]} issued + ${tied[2]} charges = ${tied[3]}`,
      firstEight: Number(tied[1]),
      minterIssued: null,
      charges: Number(tied[2]),
      total: Number(tied[3]),
      cap: null,
    }],
  })
  record.add({
    id: 'v8-minters',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'wording',
    title: 'The two minters as sealed in version 8',
    text: excerpt(rel, minters.plain, ['There are two formal 🔥 minters, holding 142 charges in all, 71 each.']),
    acts: ['D-3'],
    source: minters.source,
    partOf: 'v8-seal',
  })

  const structure = record.lines.find((line) => line.id === 'estates-proposed')
  const replacesLine = shelf.findLine(rel, /^Once this charter is formed, it \*\*supersedes and replaces\*\* the /, 'the line on what the charter replaces')
  const replaces = record.cited(rel, replacesLine)
  const replaced = need(
    /^Once this charter is formed, it supersedes and replaces the (\p{L}+) (\d{1,2}) estate-formation custom\. That custom will not be revised separately\./u.exec(replaces.plain),
    rel,
    'the custom the charter replaces',
  )
  const sameDay = structure && structure.at.slice(0, 10) === `${year}-${String(monthNumber(replaced[1], rel)).padStart(2, '0')}-${String(replaced[2]).padStart(2, '0')}`
  record.add({
    id: 'v8-replaces',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'amendment',
    title: 'The charter replaces an earlier estate-formation custom',
    text: excerpt(rel, replaces.plain, [replaced[0]]),
    acts: ['D-3'],
    source: replaces.source,
    partOf: 'v8-seal',
    pointsTo: sameDay ? [structure.id] : [],
    note: sameDay
      ? 'The charter names the custom by its date. The pointer goes to the one estates line of that date on this shelf.'
      : 'The charter names the custom by its date. No estates line of that date is on this shelf, so no pointer is drawn.',
  })

  const leafLine = shelf.findLine(rel, /^The Leaf stays at 0🍂\. Currency design is PINNED\.$/u, 'the Leaf line')
  const leaf = record.cited(rel, leafLine)
  record.add({
    id: 'v8-leaf',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'wording',
    title: 'The Leaf as sealed in version 8',
    text: excerpt(rel, leaf.plain, [leaf.plain]),
    acts: ['D-3'],
    source: leaf.source,
    partOf: 'v8-seal',
    effects: [{ kind: 'leaf-note' }],
  })
  const ledgerLine = shelf.findLine(rel, /^5\. The Leaf ledger stays separate\. It is still 0🍂\./u, 'the Leaf ledger line')
  const ledger = record.cited(rel, ledgerLine)
  record.add({
    id: 'v8-leaf-ledger',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'wording',
    title: 'The Leaf ledger as sealed in version 8',
    text: excerpt(rel, ledger.plain, ['The Leaf ledger stays separate. It is still 0🍂. This register records Leaves only after the President proclaims Leaf events, and it never mints anything.']),
    acts: ['D-3'],
    source: ledger.source,
    partOf: 'v8-seal',
    effects: [{ kind: 'leaf-note' }],
  })

  const chitLine = shelf.findLine(rel, /^10\. Chits are outside these rules\./, 'the chit line')
  const chit = record.cited(rel, chitLine)
  record.add({
    id: 'v8-chits',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'wording',
    title: 'Chits as sealed in version 8',
    text: excerpt(rel, chit.plain, [
      "Chits are outside these rules. Only a 🔥 holder may issue a 🍂🔥🎫 and give it to another being, as a perk of citizenship, with no witness required. A chit can't be transferred after it's given; it is only logged in the 🎫 book.",
      'The 🎫📕 stays separate from every estate book. Chits carry no denomination.',
      'A 🍂🔥🎫 is not a Leaf and never enters the Leaf count.',
      'Chits are never sold or redeemed for money.',
    ]),
    acts: ['D-3'],
    source: chit.source,
    partOf: 'v8-seal',
    effects: [{ kind: 'chit-rule' }, { kind: 'chit-book-separate' }],
  })

  const vetoLine = shelf.findLine(rel, /^1\. The veto count of the seat veto and override custom \(/, 'the veto count line')
  const veto = record.cited(rel, vetoLine)
  const counted = need(
    /^1\. The veto count of the seat veto and override custom \((C-\d+), (\d{4}-\d{2}-\d{2}) 🔔, (NUMBERING\.md)\) runs over consecutive sittings that are actually held\. A dark month neither resets the count nor counts as a sitting, and skipping sittings cannot reset it\./u.exec(veto.plain),
    rel,
    'the custom the veto count belongs to',
  )
  need(counted[1] === customVetoId ? true : null, rel, `the number ${customVetoId} on the veto count line`)
  const rowLine = shelf.findLine(rel, /^\| C-\d+ veto count: sittings actually held;/, 'the veto count row')
  const row = record.cited(rel, rowLine)
  record.act(counted[1], {
    numberedAs: [{ form: `${counted[1]}, ${counted[2]} 🔔, citing ${counted[3]}`, source: veto.source }],
  })
  record.add({
    id: 'v8-veto-count',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'citation',
    title: 'The decree says how the veto count runs',
    text: excerpt(rel, veto.plain, [counted[0].replace(/^1\. /, '')]),
    acts: [counted[1], 'D-3'],
    source: veto.source,
    pointsTo: [`${counted[1].toLowerCase()}-wording`],
    partOf: 'v8-seal',
    note: 'The custom keeps its words. The decree adds its own line beside it.',
  })
  record.add({
    id: 'v8-veto-row',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'citation',
    title: 'Why the decree speaks to the veto count',
    text: excerpt(rel, row.plain, [/C-\d+ veto count: .+? \(Article 21\)/, /C-\d+ does not say how a skipped or dark month is counted/]),
    acts: [counted[1], 'D-3'],
    source: row.source,
    pointsTo: [`${counted[1].toLowerCase()}-wording`],
    partOf: 'v8-seal',
  })

  const registerLine = shelf.findLine(rel, /^1\. The register is one book with one line per event\./, 'the register line')
  const register = record.cited(rel, registerLine)
  const numberingLine = shelf.findLine(rel, /^Numbering of decrees, customs, and manners is a recording and citation practice for the Librarian\./, 'the numbering line')
  const numbering = record.cited(rel, numberingLine)

  record.act('D-3', { title })
  return {
    sealAt,
    sealLabel,
    numberingFile: counted[3],
    numberingSource: veto.source,
    principles: {
      appendOnly: {
        text: excerpt(rel, register.plain, ['The register is one book with one line per event. It is append-only. No event line is ever edited or deleted; personal details do not belong on an event line. A correction is a new dated line that points to the line it corrects.']),
        source: register.source,
      },
      amend,
      numbering: {
        text: excerpt(rel, numbering.plain, ['Numbering of decrees, customs, and manners is a recording and citation practice for the Librarian. It is not part of this estates package and does not go to the Forge. There is no separate laws series.']),
        source: numbering.source,
      },
    },
  }
}

/* -------------------------------------------------------------- CHARTER 9 */

const V9_ITEM = /^(\d+)\. \*\*(.+?)\*\* Sealed (\p{L}{3}) (\d{1,2}), (\d{4}), about (\d{1,2}):(\d{2}) (AM|PM) PT\.(.*)$/u

export function readCharterV9(record, rel) {
  const { shelf } = record
  const all = shelf.lines(rel)
  const sealLine = shelf.findLine(rel, /^\*\*Sealed:\*\* /, 'the Sealed line')
  const seal = record.cited(rel, sealLine)
  const sealed = need(
    /^Sealed: (\p{L}{3}) (\d{1,2}), (\d{4}), about (\d{1,2}):(\d{2}) (AM|PM) PT\./u.exec(seal.plain),
    rel,
    'the date of the seal',
  )
  const sealAt = instant(sealed[3], monthNumber(sealed[1], rel), sealed[2], hour24(sealed[4], sealed[6]), sealed[5])
  const sealLabel = `${sealed[1]} ${sealed[2]}, ${sealed[3]}, about ${sealed[4]}:${sealed[5]} ${sealed[6]} PT`
  const historyLine = shelf.findLine(rel, /^Version 8 is history\. It is not deleted\./, 'the line on version 8')
  need(historyLine > sealLine ? true : null, rel, 'the line on version 8 under the Sealed line')
  const opening = record.cited(rel, sealLine, historyLine)
  need(/The Leaf stays at 0\./.test(opening.plain) ? true : null, rel, 'the Leaf line')

  record.add({
    id: 'v9-seal',
    at: sealAt,
    precision: 'about',
    dateLabel: sealLabel,
    kind: 'amendment',
    tag: 'SEALED',
    title: 'Charter v9 is sealed as new dated lines',
    text: excerpt(rel, opening.plain, [opening.plain]),
    acts: ['D-3'],
    source: opening.source,
    pointsTo: ['v8-seal'],
    effects: [{ kind: 'leaf-note' }],
  })

  const items = []
  for (let n = 1; n <= all.length; n += 1) {
    const item = V9_ITEM.exec(all[n - 1])
    if (!item) continue
    let end = n
    while (end < all.length && /^ {3}\d+\. /.test(all[end])) end += 1
    items.push({ number: Number(item[1]), heading: item[2], line: n, lineEnd: end, at: instant(item[5], monthNumber(item[3], rel), item[4], hour24(item[6], item[8]), item[7]) })
  }
  need(items.length > 0 ? true : null, rel, 'the sealed items')

  const out = { sealAt, sealLabel, items: [], chit: null }
  for (const item of items) {
    const cite = record.cited(rel, item.line, item.lineEnd)
    const body = cite.plain.replace(/^\d+\. /, '')
    const base = {
      at: item.at,
      precision: 'about',
      dateLabel: sealLabel,
      source: cite.source,
    }
    const motion = /^Motion (\d+), (.+?)\.$/.exec(item.heading)
    const custom = /^Custom (\d+), (.+?)\. (C-\d+)\.$/.exec(item.heading)
    const manner = /^Manner (\d+), (.+?)(?: \((.+)\))?\.$/.exec(item.heading)
    const chit = /^The 🎫 chit \(the Keeper's proclamation of (\p{L}{3}) (\d{1,2}), (\d{4}), amended (\p{L}{3}) (\d{1,2}) at (\d{1,2}):(\d{2}) (AM|PM) PT to the mark 🎫 and at (\d{1,2}):(\d{2}) (AM|PM) PT to 'holds no denomination'\)\.$/u.exec(item.heading)
    const id = `v9-item-${item.number}`

    if (motion) {
      const effects = []
      const zero = /Estate 0 \((E-\d{4})\) is the 🍂🔥 state's estate/u.exec(body)
      if (zero) effects.push({ kind: 'estate-zero', eId: zero[1] })
      const tie = /Tie-out: active 🔥 \(first eight plus minter-issued\) \+ charges left in both minters = (\d+)\. Today: (\d+) \+ (\d+) \+ (\d+) = (\d+)\./u.exec(body)
      const cap = /The cap is (\d+) active 🔥/u.exec(body)
      if (tie) {
        effects.push({
          kind: 'tie-out',
          text: `${tie[2]} + ${tie[3]} + ${tie[4]} = ${tie[5]}`,
          firstEight: Number(tie[2]),
          minterIssued: Number(tie[3]),
          charges: Number(tie[4]),
          total: Number(tie[5]),
          cap: cap ? Number(cap[1]) : Number(tie[1]),
        })
      }
      record.add({
        ...base,
        id,
        kind: 'amendment',
        tag: 'SEALED',
        title: `Motion ${motion[1]}, ${motion[2]}`,
        text: excerpt(rel, body, [body]),
        acts: ['D-3'],
        pointsTo: ['v9-seal'],
        effects,
      })
      out.items.push({ id, act: 'D-3', motion: Number(motion[1]) })
    } else if (custom) {
      need(actId('C', custom[1]) === custom[3] ? true : null, rel, 'a custom number that agrees with itself')
      record.act(custom[3], { numberedAs: [{ form: `Custom ${custom[1]}, written ${custom[3]}`, source: cite.source }] })
      record.add({
        ...base,
        id,
        kind: 'amendment',
        tag: 'SEALED',
        title: `Custom ${custom[1]}, ${custom[2]}, sealed with a further line`,
        text: excerpt(rel, body, [body]),
        acts: [custom[3]],
        pointsTo: [`${custom[3].toLowerCase()}-wording`],
      })
      out.items.push({ id, act: custom[3] })
    } else if (manner) {
      const mid = actId('M', manner[1])
      record.act(mid, {
        title: capitalize(manner[2]),
        numberedAs: [{ form: `Manner ${manner[1]}`, source: cite.source }],
      })
      const pointsTo = []
      if (manner[3]) {
        const first = need(
          /^(\p{L}{3}) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}), (\d{1,2}):(\d{2}) and (\d{1,2}):(\d{2}) (AM|PM) PT, traveling together$/u.exec(manner[3]),
          rel,
          'the times the manner is dated by',
        )
        record.add({
          id: `${mid.toLowerCase()}-first`,
          at: instant(first[3], monthNumber(first[1], rel), first[2], hour24(first[4], first[10]), first[5]),
          precision: 'minute',
          dateLabel: manner[3],
          kind: 'proposal',
          title: `Manner ${manner[1]} is first dated`,
          text: excerpt(rel, body, [item.heading]),
          acts: [mid],
          source: cite.source,
          effects: [{ kind: 'standing', acts: [mid], standing: 'first-wording' }],
          note: 'The seal line gives these three times for the manner. It does not say what happened at each.',
        })
        pointsTo.push(`${mid.toLowerCase()}-first`)
      }
      record.add({
        ...base,
        id,
        kind: 'seal',
        tag: 'SEALED',
        title: `Manner ${manner[1]}, ${manner[2]}, sealed`,
        text: excerpt(rel, body, [body]),
        acts: [mid],
        pointsTo,
        effects: [{ kind: 'standing', acts: [mid], standing: 'in-force' }],
      })
      out.items.push({ id, act: mid })
    } else if (chit) {
      const year = chit[3]
      const proclaimedId = 'chit-proclaimed'
      record.add({
        id: proclaimedId,
        at: instant(year, monthNumber(chit[1], rel), chit[2]),
        precision: 'day',
        dateLabel: `${chit[1]} ${chit[2]}, ${year}`,
        kind: 'proclamation',
        tag: 'PROCLAIMED',
        title: 'The chit is proclaimed',
        text: excerpt(rel, body, [item.heading]),
        acts: ['D-3'],
        source: cite.source,
        effects: [{ kind: 'chit-rule' }],
      })
      record.add({
        id: 'chit-amended-mark',
        at: instant(year, monthNumber(chit[4], rel), chit[5], hour24(chit[6], chit[8]), chit[7]),
        precision: 'minute',
        dateLabel: `${chit[4]} ${chit[5]} at ${chit[6]}:${chit[7]} ${chit[8]} PT`,
        kind: 'amendment',
        title: 'The chit is amended to the mark 🎫',
        text: excerpt(rel, body, [item.heading]),
        acts: ['D-3'],
        source: cite.source,
        pointsTo: [proclaimedId],
        effects: [{ kind: 'chit-rule' }],
      })
      record.add({
        id: 'chit-amended-denomination',
        at: instant(year, monthNumber(chit[4], rel), chit[5], hour24(chit[9], chit[11]), chit[10]),
        precision: 'minute',
        dateLabel: `${chit[4]} ${chit[5]} at ${chit[9]}:${chit[10]} ${chit[11]} PT`,
        kind: 'amendment',
        title: 'The chit is amended to hold no denomination',
        text: excerpt(rel, body, [item.heading]),
        acts: ['D-3'],
        source: cite.source,
        pointsTo: ['chit-amended-mark'],
        effects: [{ kind: 'chit-rule' }],
      })
      record.add({
        ...base,
        id,
        kind: 'amendment',
        tag: 'SEALED',
        title: 'The 🎫 chit, sealed',
        text: excerpt(rel, body, [body]),
        acts: ['D-3'],
        pointsTo: ['chit-amended-denomination', 'v9-seal'],
        effects: [{ kind: 'chit-rule' }],
      })
      out.items.push({ id, act: 'D-3', chit: true })
      out.chit = id
    } else {
      throw new ShelfError(`${rel}: line ${item.line} is a sealed item this build cannot place.`)
    }
  }
  return out
}

/* ---------------------------------------------------------------- ESTATES */

export function readEstatesProposal(record, rel, { year }) {
  const { shelf } = record
  const n = shelf.findLine(rel, /^PROPOSED structure \(Keeper /, 'the proposed structure line')
  const cite = record.cited(rel, n)
  const when = need(
    /^PROPOSED structure \(Keeper (\p{L}{3}) (\d{1,2}) ~(\d{1,2}):(\d{2}) (AM|PM) PT\)\. Formalize via custom \(box → 🪵 → 🔔\)\.$/u.exec(cite.plain),
    rel,
    'the date of the proposed structure',
  )
  const all = shelf.lines(rel)
  const held = all.filter((line) => /^\| .+ \| .+ \| held \| /.test(line)).length
  need(held > 0 ? true : null, rel, 'the held rows')
  record.add({
    id: 'estates-proposed',
    at: instant(year, monthNumber(when[1], rel), when[2], hour24(when[3], when[5]), when[4]),
    precision: 'about',
    dateLabel: `${when[1]} ${when[2]} ~${when[3]}:${when[4]} ${when[5]} PT`,
    kind: 'proposal',
    tag: 'PROPOSED',
    title: 'An estates structure is proposed',
    text: excerpt(rel, cite.plain, [cite.plain]),
    acts: [],
    source: cite.source,
    note: `The line gives no year. ${year} is the year Emberwild was named. It proposes ${held} estates and numbers none.`,
    effects: [{ kind: 'estates', phase: 'proposed', count: held }],
  })
}

export function readEstates(record, rel) {
  const { shelf, redactor } = record
  const all = shelf.lines(rel)
  const issuedLine = shelf.findLine(rel, /^Eight estates are issued under the sealed decree, /, 'the issuance line')
  const issued = record.cited(rel, issuedLine)
  const when = need(
    /^Eight estates are issued under the sealed decree, ~(\d{1,2}):(\d{2}) (AM|PM) PT (\p{L}{3}) (\d{1,2}), (\d{4}) 🍂🔥🕰️, (\d+) ayes, (\d+) nays\. The expansion lot is preserved\.$/u.exec(issued.plain),
    rel,
    'the date of the issuance',
  )
  const at = instant(when[6], monthNumber(when[4], rel), when[5], hour24(when[1], when[3]), when[2])
  const label = `~${when[1]}:${when[2]} ${when[3]} PT ${when[4]} ${when[5]}, ${when[6]}`

  const header = shelf.findLine(rel, /^\| Estate \| File \| B-id \| E-id \| Status \| Minter \| Key look \|$/, 'the estates table')
  const estates = []
  for (let n = header + 2; n <= all.length; n += 1) {
    const cells = all[n - 1].split('|').map((cell) => cell.trim())
    if (cells.length !== 9 || cells[0] !== '') break
    const [, estate, , bId, eId, status, minter, keyLook] = cells
    need(/^E-\d{4}$/.test(eId) ? true : null, rel, `an estate id on line ${n}`)
    const named = redactor.redact(estate)
    const title = named.changed ? named.text.replace(/^\[(.+)\]$/, '$1') : null
    estates.push({
      eId,
      bId: bId === '—' ? null : bId,
      label: title ? `${title.charAt(0).toLowerCase()}${title.slice(1)}'s estate` : estate,
      status,
      issued: status === 'issued under the sealed decree',
      minter: minter === '—' ? null : minter,
      keyLook: keyLook === '—' ? null : keyLook,
      source: shelf.cite(rel, n),
    })
  }
  need(estates.length > 0 ? true : null, rel, 'the estate rows')
  const issuedIds = estates.filter((estate) => estate.issued).map((estate) => estate.eId)

  const eachLine = shelf.findLine(rel, /^Each already holds citizenship 🔥\./u, 'the line on what an opening is')
  need(eachLine > issuedLine ? true : null, rel, 'that line under the issuance line')
  const opening = record.cited(rel, issuedLine, eachLine)
  record.add({
    id: 'estates-issued',
    at,
    precision: 'about',
    dateLabel: label,
    kind: 'issuance',
    title: 'Eight estates are issued',
    text: excerpt(rel, opening.plain, [opening.plain]),
    acts: ['D-3'],
    source: opening.source,
    pointsTo: ['v8-seal'],
    effects: [{ kind: 'estates', phase: 'issued', ids: issuedIds }],
  })

  const tieLine = shelf.findLine(rel, /^Tie-out: \d+ \+ \d+ \+ \d+ = \d+\.$/, 'the tie-out')
  const leafLine = shelf.findLine(rel, /^Leaf total: 0\. /, 'the Leaf total')
  const leaf = record.cited(rel, leafLine)
  return {
    estates,
    issuedIds,
    at,
    tieOut: { text: plainText(all[tieLine - 1]), source: shelf.cite(rel, tieLine) },
    leafTotal: { text: excerpt(rel, leaf.plain, ['Leaf total: 0.']), source: leaf.source },
  }
}

export function readRulings(record, keyRel, booksRel, bookIds) {
  const { shelf } = record
  const keyLine = shelf.findLine(keyRel, /^Ruling of the Lantern Keeper, /, 'the ruling')
  const keyNote = shelf.findLine(keyRel, /^This record does not change `CHARTER_v8\.md`\./, 'the line on what the ruling leaves alone')
  need(keyNote > keyLine ? true : null, keyRel, 'that line under the ruling')
  const key = record.cited(keyRel, keyLine, keyNote)
  const keyWhen = need(
    /^Ruling of the Lantern Keeper, (\p{L}{3}) (\p{L}{3}) (\d{1,2}), (\d{4}), about (\d{1,2}):(\d{2}) (AM|PM) PT: /u.exec(key.plain),
    keyRel,
    'the date of the ruling',
  )
  need(/This clarifies the charter v8 line saying a key is minted when the estate opens\./.test(key.plain) ? true : null, keyRel, 'the line the ruling clarifies')
  record.add({
    id: 'ruling-key-pending',
    at: instant(keyWhen[4], monthNumber(keyWhen[2], keyRel), keyWhen[3], hour24(keyWhen[5], keyWhen[7]), keyWhen[6]),
    precision: 'about',
    dateLabel: `${keyWhen[1]} ${keyWhen[2]} ${keyWhen[3]}, ${keyWhen[4]}, about ${keyWhen[5]}:${keyWhen[6]} ${keyWhen[7]} PT`,
    kind: 'correction',
    title: 'Ruling: a key stays pending',
    text: excerpt(keyRel, key.plain, [key.plain]),
    acts: ['D-3'],
    source: key.source,
    pointsTo: ['v8-seal'],
    effects: [{ kind: 'keys', status: 'pending' }],
    note: 'The ruling clarifies a sealed line and leaves that line as it was.',
  })

  const headLine = shelf.findLine(booksRel, /^Ruling of the Lantern Keeper, /, 'the ruling')
  const head = record.cited(booksRel, headLine)
  const when = need(
    /^Ruling of the Lantern Keeper, (\p{L}{3}) (\p{L}{3}) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}) (AM|PM) PT 🍂🔥🕰️\.$/u.exec(head.plain),
    booksRel,
    'the date of the ruling',
  )
  const bookLine = shelf.findLine(booksRel, /^3\. Each estate gets an active ticket \(🎫\) book/u, 'the line on estate books')
  const last = shelf.findLine(booksRel, /^This ruling does not change `CHARTER_v8\.md`\./, 'the line on what the ruling leaves alone')
  const body = record.cited(booksRel, headLine, last)
  record.add({
    id: 'ruling-seals-books',
    at: instant(when[4], monthNumber(when[2], booksRel), when[3], hour24(when[5], when[7]), when[6]),
    precision: 'minute',
    dateLabel: `${when[1]} ${when[2]} ${when[3]}, ${when[4]}, ${when[5]}:${when[6]} ${when[7]} PT`,
    kind: 'ruling',
    title: 'Ruling: seals, held codes, and estate books',
    text: excerpt(booksRel, body.plain, [body.plain]),
    acts: ['D-3'],
    source: body.source,
    pointsTo: ['v8-seal'],
    effects: [{ kind: 'chit-books', books: [...bookIds] }, { kind: 'chit-rule' }],
    note: 'The ruling adds to a sealed decree and leaves the decree as it was.',
  })
  return { bookLine }
}

export function readBooks(record, holdingsRel) {
  const { shelf, redactor } = record
  const books = []
  for (const eId of shelf.bookIds()) {
    const rel = `estates/books/${eId}/ticket.md`
    const all = shelf.lines(rel)
    need(/^# 🎫 book$/u.test(all[0] || '') ? true : null, rel, 'the 🎫 book heading')
    const field = (name) => {
      const n = shelf.findLine(rel, new RegExp(`^- ${name}: `), `the ${name} line`)
      return { value: all[n - 1].replace(new RegExp(`^- ${name}: `), '').trim(), line: n }
    }
    const status = field('Status')
    const id = field('E-id')
    const leaf = field('Leaf')
    need(id.value === eId ? true : null, rel, 'an E-id that matches its folder')
    const entries = []
    const none = all.findIndex((line) => /^- Entries: none$/.test(line))
    let entriesLine = none + 1
    if (none < 0) {
      const head = shelf.findLine(rel, /^## Entries$/, 'the entries')
      entriesLine = head
      for (let n = head + 1; n <= all.length; n += 1) {
        const item = /^\d+\. (.+)$/.exec(all[n - 1])
        if (item) entries.push({ text: redactor.redact(item[1]).text, source: shelf.cite(rel, n) })
      }
    }
    books.push({
      eId,
      status: status.value,
      leaf: Number(leaf.value),
      entries,
      source: shelf.cite(rel, entriesLine),
    })
  }

  const holdings = shelf.json(holdingsRel)
  const line = (test, what) => shelf.cite(holdingsRel, shelf.findLine(holdingsRel, test, what, { first: true }))
  return {
    chit: books,
    holdings: {
      leaf: need(Number.isFinite(holdings.leaf) ? holdings.leaf : null, holdingsRel, 'the Leaf total'),
      established: (holdings.lines || []).filter((item) => item.kind === 'ESTABLISHED').length,
      chitEntries: need(Array.isArray(holdings.chitBook) ? holdings.chitBook.length : null, holdingsRel, 'the chit book'),
      leafEntries: need(Array.isArray(holdings.leafBook) ? holdings.leafBook.length : null, holdingsRel, 'the Leaf book'),
      fireEntries: need(Array.isArray(holdings.fireBook) ? holdings.fireBook.length : null, holdingsRel, 'the fire book'),
      sources: {
        leaf: line(/^ {2}"leaf": /, 'the Leaf total'),
        chitBook: line(/^ {2}"chitBook": /, 'the chit book'),
        leafBook: line(/^ {2}"leafBook": /, 'the Leaf book'),
      },
    },
  }
}

export function readPin(record, rel) {
  const { shelf } = record
  const pin = shelf.json(rel)
  for (const key of ['label', 'keeperPlansToMint', 'pinnedSupply', 'mintPaused', 'pinEngaged', 'deployed']) {
    need(key in pin ? true : null, rel, `the ${key} field`)
  }
  return {
    label: pin.label,
    pinnedSupply: pin.pinnedSupply,
    pinEngaged: pin.pinEngaged,
    mintPaused: pin.mintPaused,
    deployed: pin.deployed,
    keeperPlansToMint: pin.keeperPlansToMint,
    source: shelf.cite(rel, shelf.findLine(rel, /^ {2}"pinnedSupply": /, 'the pinned supply')),
  }
}

export function readIsland(record, rel) {
  const { shelf, redactor } = record
  const map = shelf.json(rel)
  need(Array.isArray(map.rings) && Array.isArray(map.plots) ? true : null, rel, 'rings and plots')
  return {
    status: map.status,
    title: map.title,
    fireMark: map.marks?.fireSeat || null,
    fireSeatCap: map.fireSeatCap,
    wallRadius: map.wall?.radius,
    rings: map.rings.map((ring) => ({ id: ring.id, name: ring.name, radius: ring.radius, capacity: ring.capacity })),
    plots: map.plots.map((plot) => ({
      id: plot.id,
      eId: `E-${String(plot.id).padStart(4, '0')}`,
      ring: plot.ring,
      index: plot.index,
      fire: plot.seat === map.marks?.fireSeat,
      label: redactor.redact(plot.label).text,
    })),
    source: shelf.cite(rel, shelf.findLine(rel, /^ {2}"fireSeatCap": /, 'the fire seat cap')),
  }
}

/* ------------------------------------------------------------ SMALL LINES */

export function readCodes(record, rel) {
  const { shelf } = record
  const opened = shelf.findLine(rel, /^Opened ☕ House \p{L}{3} \p{L}{3} \d{1,2}, \d{4} /u, 'the line that dates the brief')
  const year = /, (\d{4}) /.exec(shelf.lines(rel)[opened - 1])[1]
  const headLine = shelf.findLine(rel, /^## Codes of the One Hundred Fifty \(/, 'the Codes heading')
  const cite = record.cited(rel, headLine, headLine + 1)
  const when = need(
    /^Codes of the One Hundred Fifty \((\p{L}{3}) (\d{1,2}) ~(\d{1,2}):(\d{2}) (AM|PM) PT\) /u.exec(cite.plain),
    rel,
    'the date of the Codes',
  )
  record.add({
    id: 'codes-proclaimed',
    at: instant(year, monthNumber(when[1], rel), when[2], hour24(when[3], when[5]), when[4]),
    precision: 'about',
    dateLabel: `${when[1]} ${when[2]} ~${when[3]}:${when[4]} ${when[5]} PT`,
    kind: 'proclamation',
    tag: 'PROCLAIMED',
    title: 'The Codes of the One Hundred Fifty',
    text: excerpt(rel, cite.plain, ['Codes of the One Hundred Fifty', 'Codes proclaimed under founder rights. Leaves deferred to council. Body: sealed']),
    acts: [],
    source: cite.source,
    effects: [{ kind: 'leaf-note' }],
    note: `The heading gives no year. ${year} is the year on the first line of the same record. The body of the Codes is sealed and is not read here.`,
  })
}

export function readFirstDecreeMention(record, rel) {
  const { shelf } = record
  const head = shelf.lines(rel)[0] || ''
  const when = need(
    /\((\p{L}{3}) (\p{L}{3}) (\d{1,2}), (\d{4}) ~(\d{1,2}):(\d{2}) (AM|PM) PT\)$/u.exec(head),
    rel,
    'the date of the drafts',
  )
  const n = shelf.findLine(rel, /checks the wording against existing customs and Decree No\. 1\)\.$/, 'the line that mentions a first decree')
  const cite = record.cited(rel, n)
  record.add({
    id: 'first-decree-mention',
    at: instant(when[4], monthNumber(when[2], rel), when[3], hour24(when[5], when[7]), when[6]),
    precision: 'about',
    dateLabel: `${when[1]} ${when[2]} ${when[3]}, ${when[4]} ~${when[5]}:${when[6]} ${when[7]} PT`,
    kind: 'citation',
    tag: 'DRAFT',
    title: 'A draft mentions a first decree',
    text: excerpt(rel, cite.plain, [/Owner for pre-run: .+$/u]),
    acts: ['D-1'],
    source: cite.source,
    note: 'The line writes "Decree No. 1". It gives no title, no text, and no seal. It is dated by the heading of the drafts it stands in.',
  })
}

export function readPetsCitation(record, rel, sealedBy) {
  const { shelf } = record
  const n = shelf.findLine(rel, /^A (?:pet|familiar)-name edit is in force under C-\d+, /, 'the line that cites a custom')
  const cite = record.cited(rel, n)
  const cited = need(
    /^A (?:pet|familiar)-name edit is in force under (C-\d+), .+? sealed \d{1,2}:\d{2} (?:AM|PM) EWT\. It is a logged, dated entry, and that entry is also posted to the feed\./u.exec(cite.plain),
    rel,
    'the custom a familiar-name edit is in force under',
  )
  const seal = record.lines.find((line) => line.id === sealedBy.get(cited[1]))
  need(seal || null, rel, `the seal of ${cited[1]}`)
  record.add({
    id: `${cited[1].toLowerCase()}-cited`,
    at: seal.at,
    precision: seal.precision,
    dateLabel: 'no date of its own',
    kind: 'citation',
    title: `A later record cites ${cited[1]}`,
    text: excerpt(rel, cite.plain, [cited[0]]),
    acts: [cited[1]],
    source: cite.source,
    pointsTo: [seal.id],
    note: 'This line carries no date of its own. It is placed at the seal it cites.',
  })
}

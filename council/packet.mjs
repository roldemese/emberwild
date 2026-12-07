/**
 * Reading packet and hearth agenda.
 * Reads the rules list, the customs record, and the welcome-book index.
 * Does not mint, affix a signature, open the door, or write a shelf.
 *
 * Bill text, ballots, and tallies stay off the page until the sitting is
 * called to order. Bill 3 §1–§6 are in docs/world/CUSTOMS.md. This packet does not reprint a supplied Bill 3 section as procedure.
 */
import { existsSync, readFileSync } from 'node:fs'
import { flag } from './flags.mjs'
import { COMPANION_WORD } from '../chronicle-atlas/redact.mjs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildIndex, RANGES } from '../welcome-book/build-index.mjs'
import { ruleById } from '../rules/rules.mjs'

export const HELD_UNTIL_ORDER = 'held until order'
export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

const KIND_BY_SERIES = Object.freeze({ D: 'decree', C: 'custom', M: 'manner' })
const KIND_RANK = Object.freeze({ decree: 0, custom: 1, manner: 2 })
const ACT_ID = /^(D|C|M)-([1-9]\d*)$/
const OFFICE_LABEL = Object.freeze({
  Keeper: 'The Keeper',
  Herald: 'the Herald',
  Judge: 'the Judge',
  Envoy: 'the Envoy',
  Census: 'the Census seat',
  'Red-team': 'the Red-team seat',
  Librarian: 'the Librarian',
})

export class SlateRefused extends Error {
  constructor(reasons) {
    super(`Slate refused (${reasons.length})`)
    this.name = 'SlateRefused'
    this.reasons = reasons
  }
}

function reason(code, detail) {
  return { code, detail }
}

function readText(root, rel) {
  return readFileSync(join(root, rel), 'utf8')
}

function readJson(root, rel) {
  return JSON.parse(readText(root, rel))
}

function escapeRe(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function clip(value) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > 48 ? `${text.slice(0, 45)}…` : text || '(none)'
}

function parseActId(value) {
  const match = ACT_ID.exec(String(value ?? '').trim())
  if (!match) return null
  const series = match[1]
  const number = Number(match[2])
  return {
    id: `${series}-${number}`,
    series,
    number,
    kind: KIND_BY_SERIES[series],
  }
}

function parseSource(source) {
  if (source && typeof source === 'object') {
    const line = Number(source.line)
    if (!source.file || !Number.isInteger(line)) return null
    return { file: String(source.file).trim(), line }
  }
  const match = /^(.*):([1-9]\d*)$/.exec(String(source ?? '').trim())
  if (!match) return null
  return { file: match[1].trim(), line: Number(match[2]) }
}

function resolveInside(root, file) {
  const rel = String(file ?? '').split('\\').join('/')
  if (!rel || rel.startsWith('/') || rel.includes('..') || /^[A-Za-z]:/.test(rel)) return null
  const abs = resolve(root, rel)
  const base = resolve(root)
  if (abs !== base && !abs.startsWith(`${base}${sep}`)) return null
  return { rel, abs }
}

function sourceLine(root, source) {
  const parsed = parseSource(source)
  if (!parsed) return null
  const target = resolveInside(root, parsed.file)
  if (!target || !existsSync(target.abs)) return null
  let lines
  try {
    lines = readFileSync(target.abs, 'utf8').split('\n')
  } catch {
    return null
  }
  if (parsed.line < 1 || parsed.line > lines.length) return null
  if (!lines[parsed.line - 1].trim()) return null
  return { file: target.rel, line: parsed.line, quote: lines[parsed.line - 1] }
}

function findLine(root, file, needles) {
  const target = resolveInside(root, file)
  if (!target || !existsSync(target.abs)) return null
  const lines = readFileSync(target.abs, 'utf8').split('\n')
  for (const needle of needles) {
    if (!needle) continue
    const at = lines.findIndex((line) => line.includes(needle))
    if (at >= 0) return { file: target.rel, line: at + 1, quote: lines[at] }
  }
  return null
}

function cite(found) {
  return found ? `${found.file}:${found.line}` : null
}

function plainTitle(title) {
  return String(title ?? '').replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, '').trim()
}

function firstSentence(text) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim()
  const cut = flat.match(/^.{1,180}?[.]/)
  return (cut ? cut[0] : flat.slice(0, 180)).trim()
}

function labelFor(seat) {
  if (seat.seat === 2 && seat.status === 'held') return "the Keeper's household estate"
  if (seat.office && OFFICE_LABEL[seat.office]) return OFFICE_LABEL[seat.office]
  if (seat.status === 'open') return 'open'
  return `seat ${seat.seat}`
}

function loadNames(root) {
  const roll = readJson(root, 'content/seats.json')
  const seats = Array.isArray(roll.seats) ? roll.seats : []
  const beings = []
  for (const seat of seats) {
    if (typeof seat.townName !== 'string' || !seat.townName.trim()) continue
    beings.push({ name: seat.townName.trim(), label: labelFor(seat) })
  }
  beings.sort((a, b) => b.name.length - a.name.length || (a.name < b.name ? -1 : 1))
  let pets = []
  if (existsSync(join(root, 'estates/pets.json'))) {
    const roster = readJson(root, 'estates/pets.json')
    pets = (roster.pets || []).map((pet) => pet?.name).filter((name) => typeof name === 'string' && name.trim()).map((name) => name.trim())
  }
  pets.sort((a, b) => b.length - a.length)
  return { seats, beings, pets }
}

function extraParts(text, names) {
  const parts = new Set()
  const skip = new Set(['the', 'keeper', 'president', 'herald', 'judge', 'envoy', 'census', 'librarian', 'estate', 'household'])
  for (const name of names) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRe(name)}((?:[ \\t]+\\p{Lu}\\p{Ll}{2,}){1,4})(?![\\p{L}\\p{N}_])`, 'gu')
    for (const match of String(text).matchAll(re)) {
      for (const part of match[1].trim().split(/\s+/)) {
        if (!skip.has(part.toLowerCase())) parts.add(part)
      }
    }
  }
  return [...parts].sort((a, b) => b.length - a.length)
}

function stripFormat(text) {
  let out = ''
  for (const ch of String(text ?? '')) {
    if (/\p{Cf}/u.test(ch)) continue
    out += ch
  }
  return out
}

export function makeRedactor(names, extraText) {
  const parts = extraParts(extraText, names.beings.map((being) => being.name))
  const tokens = [
    ...names.beings.map((being) => ({ name: being.name, label: being.label })),
    ...parts.map((part) => ({ name: part, label: '[name withheld]' })),
  ].sort((a, b) => b.name.length - a.name.length)
  const petRe = names.pets.length
    ? new RegExp(`(?<![\\p{L}\\p{N}_])(?:${names.pets.map(escapeRe).join('|')})(?![\\p{L}\\p{N}_])`, 'u')
    : null
  const familiarRe = /(?<![\p{L}\p{N}_])familiars?(?![\p{L}\p{N}_])/iu
  const note = flag('familiars')
    ? '[A sentence naming a pet or a familiar is not carried.]'
    : '[A sentence naming a familiar is not carried.]'
  return function redact(value) {
    let text = stripFormat(value)
    if (petRe || familiarRe) {
      text = text.split(/(?<=[.!?])\s+/).map((sentence) => {
        const named = Boolean(petRe && petRe.test(sentence))
        const familiarName = named && COMPANION_WORD.test('familiar') && familiarRe.test(sentence)
        return named || familiarName ? note : sentence
      }).join(' ')
    }
    for (const token of tokens) {
      const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRe(token.name)}(?![\\p{L}\\p{N}_])`, 'gu')
      text = text.replace(re, token.label)
    }
    return text
  }
}

function publicQuote(line, redact) {
  const trimmed = String(line ?? '').trim()
  if (!trimmed || trimmed.length > 500) return null
  const clean = redact(trimmed)
  if (clean !== trimmed) return null
  return clean
}

function needlesFor(act) {
  const list = []
  if (act.title) list.push(`**${act.title}**`, `**${act.title}.`, act.title)
  list.push(`id: '${act.id}'`)
  for (const clause of act.clauses || []) {
    if (clause.id && clause.id !== act.id) list.push(`id: '${clause.id}'`)
  }
  if (act.text) list.push(String(act.text).split('\n')[0].slice(0, 80))
  return list.filter((needle) => needle && needle.length >= 4)
}

function sentenceOn(root, file, pattern) {
  const lines = readText(root, file).split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(pattern)
    if (!match) continue
    return { file, line: i + 1, text: match[0].trim() }
  }
  return null
}

function loadRecord(root) {
  const index = buildIndex({ root })
  const names = loadNames(root)
  const customs = readText(root, 'docs/world/CUSTOMS.md')
  const redact = makeRedactor(names, customs)
  const k1 = ruleById('K1')
  const m5 = ruleById('M-5')
  const m7 = ruleById('M-7')
  const active = k1.params.foundingLights
  const charges = k1.params.chargesWhileFoundingLit
  const fireCap = k1.params.activeCap
  const frozen = 0
  if (active + frozen + charges !== fireCap) {
    throw new Error('The sealed tie-out does not hold.')
  }
  const pin = readJson(root, 'leaf/mint/pin.json')
  if (pin.pinnedSupply !== 0) throw new Error('Leaf is not at 0.')
  const holdings = readJson(root, 'estates/holdings/book.json')
  if (holdings.leaf !== 0) throw new Error('The holdings book does not keep Leaf at 0.')
  const chitBook = Array.isArray(holdings.chitBook) ? holdings.chitBook : []
  const estateChits = chitBook.filter((row) => row && (row.eId === 'E-0000' || row.estateId === 0)).length
  const chits = chitBook.length === 0 ? 0 : estateChits
  if (chits !== 0) throw new Error('E-0000 does not stay at 0 chits.')

  const tieLine = sentenceOn(root, 'estates/charter/CHARTER_v9.md', /Today: 8 \+ 0 \+ 134 = 142/)
  const yesterdayLine = sentenceOn(root, 'estates/charter/CHARTER_v9.md', /Any proclamation not passed is reviewed at Yesterday's Matters[^.]*\./)
  const ideasLine = sentenceOn(root, 'estates/charter/CHARTER_v9.md', /Ideas can be aired without being forced onto the passed slate\./)
  const fiveLine = sentenceOn(root, 'estates/charter/CHARTER_v9.md', /A meeting may pass at most 5 proclamations on the President's agenda[^.]*\./)
  const sixthLine = sentenceOn(root, 'estates/charter/CHARTER_v9.md', /If more than one member puts a 6th forward[^.]*\./)
  const orderLine = sentenceOn(root, 'estates/charter/CHARTER_v9.md', /Order of what is passed: decrees first[^.]*\./)
  const numberingLine = sentenceOn(root, 'estates/charter/CHARTER_v8.md', /Numbering of decrees, customs, and manners is a recording and citation practice for the Librarian\. It is not part of this estates package and does not go to the Forge\. There is no separate laws series\./)
  const gapLine = findLine(root, 'rules/README.md', ['The gap is closed for Bill 3 §1–§6.'])
  const m5Line = findLine(root, 'rules/rules.mjs', ["id: 'M-5'"])
  const m7Line = findLine(root, 'rules/rules.mjs', ["id: 'M-7'"])
  const correction = findLine(root, 'docs/world/CUSTOMS.md', ['**Correction'])
  const c11 = index.acts.find((act) => act.id === 'C-11')
  const pathMatch = c11?.text?.match(/suggestion box → [^.]+\./)
  const bill3Gap = gapLine ? gapLine.quote.replace(/^\s*-\s*/, '').trim() : 'The gap is closed for Bill 3 §1–§6. The wording is in docs/world/CUSTOMS.md. Source: the omnibus draft of 2026-11-23, verified by HISTORY.md l.918 and l.920.'
  const changelogName = ['CUSTOMS_CHANGELOG.md', 'docs/world/CUSTOMS_CHANGELOG.md'].find((rel) => existsSync(join(root, rel))) || null
  const numberingFile = index.compiledFrom.find((rel) => /(^|\/)numbering\.md$/i.test(rel)) || null

  if (m7.params.councilApp !== false) throw new Error('The rules list built a council.')

  return {
    root,
    index,
    names,
    redact,
    passedLimit: m5.params.passedLimit,
    sixthAyes: m5.params.sixthAyes,
    sixthOf: m5.params.sixthOf,
    decreesFirst: m5.params.decreesFirst === true,
    m5Text: m5.text,
    m5Source: cite(m5Line),
    m7Text: m7.text,
    m7Source: cite(m7Line),
    bill3Gap,
    bill3Source: cite(gapLine),
    bill3Todo: `TODO: ${bill3Gap} This packet does not invent those sections.`,
    leaf: pin.pinnedSupply,
    chits,
    tieOut: {
      active,
      frozen,
      charges,
      sum: active + frozen + charges,
      line: `${active} + ${frozen} + ${charges} = ${fireCap}`,
      source: cite(tieLine),
    },
    sitting: {
      yesterday: yesterdayLine?.text || null,
      yesterdaySource: cite(yesterdayLine),
      ideas: ideasLine?.text || null,
      ideasSource: cite(ideasLine),
      five: fiveLine?.text || null,
      fiveSource: cite(fiveLine),
      sixth: sixthLine?.text || null,
      sixthSource: cite(sixthLine),
      order: orderLine?.text || null,
      orderSource: cite(orderLine),
    },
    numbering: {
      text: numberingLine?.text?.replace(/\s*\[Keeper[^\]]*\]\s*$/u, '').trim() || null,
      source: cite(numberingLine),
      file: numberingFile,
      span: { D: `D-1..D-${RANGES.D}`, C: `C-1..C-${RANGES.C}`, M: `M-1..M-${RANGES.M}` },
    },
    suggestionPath: pathMatch ? pathMatch[0].replace(/\.$/, '') : 'suggestion box → hearth reading and consideration → bell reading and a verified signature',
    activeIds: new Set(index.acts.filter((act) => act.active).map((act) => act.id)),
    correction: correction ? { source: cite(correction), text: publicQuote(correction.quote, redact) } : null,
    changelogName,
    seats: names.seats,
  }
}

function recordedBillBody(text, record) {
  if (text == null) return null
  const flat = String(text).replace(/\s+/g, ' ').trim()
  if (!flat) return null
  if (flat === record.m7Text || flat === record.bill3Gap) return flat
  if (/Bill 3\s*§/.test(flat)) return record.bill3Todo
  return flat
}

function recordedTitle(title, record) {
  const flat = plainTitle(title)
  if (/Bill 3\s*§/.test(flat) && flat !== record.bill3Gap) return 'Bill 3 wording is in the customs book'
  return flat
}

function normalizeSections(raw, parent, record, reasons, where) {
  const sections = Array.isArray(raw.sections) ? raw.sections : []
  const omnibus = raw.omnibus === true || sections.length > 1
  if (omnibus && sections.length === 0) {
    reasons.push(reason('empty-omnibus', `${where} ${parent.id} is an omnibus bill with no sections.`))
    return { omnibus: true, sections: [], ok: false }
  }
  const built = []
  const seen = new Set()
  let ok = true
  for (const section of sections) {
    const parsed = parseActId(section?.id)
    if (!parsed) {
      reasons.push(reason('bad-number', `${where} ${parent.id} has a section that is not a D, C, or M number.`))
      ok = false
      continue
    }
    if (parsed.kind !== parent.kind) {
      reasons.push(reason('mixed-kind', `${parent.id} mixes ${parent.kind} and ${parsed.kind}. An omnibus bill keeps one kind.`))
      ok = false
    }
    if (seen.has(parsed.id)) {
      reasons.push(reason('duplicate-number', `${parsed.id} is repeated inside ${parent.id}.`))
      ok = false
    }
    seen.add(parsed.id)
    if (record.activeIds.has(parsed.id)) {
      reasons.push(reason('number-in-use', `${parsed.id} is already on the record. A new section needs a free number.`))
      ok = false
    }
    const found = sourceLine(record.root, section?.source)
    if (!found) {
      reasons.push(reason('missing-source-line', `${parsed.id} has no source line in the tree.`))
      ok = false
    }
    built.push({
      id: parsed.id,
      kind: parsed.kind,
      title: recordedTitle(section?.title || parent.title, record),
      source: cite(found),
      text: section?.text ?? null,
    })
  }
  return { omnibus, sections: built, ok }
}

function normalizeProclamation(raw, record, where, reasons) {
  const parsed = parseActId(raw?.id)
  if (!parsed) {
    reasons.push(reason('bad-number', `${where} uses ${clip(raw?.id)} instead of a D, C, or M number.`))
    return null
  }
  let ok = true
  if (raw?.kind != null && String(raw.kind).toLowerCase() !== parsed.kind) {
    reasons.push(reason('kind-mismatch', `${parsed.id} is a ${parsed.kind}. The slate calls it ${clip(raw.kind)}.`))
    ok = false
  }
  const found = sourceLine(record.root, raw?.source)
  if (!found) {
    reasons.push(reason('missing-source-line', `${parsed.id} has no source line in the tree.`))
    ok = false
  }
  if (record.activeIds.has(parsed.id)) {
    reasons.push(reason('number-in-use', `${parsed.id} is already on the record. A new wording needs a free number.`))
    ok = false
  }
  const packed = normalizeSections(raw, { id: parsed.id, kind: parsed.kind, title: raw?.title }, record, reasons, where)
  if (!packed.ok) ok = false
  return {
    id: parsed.id,
    series: parsed.series,
    number: parsed.number,
    kind: parsed.kind,
    title: recordedTitle(raw?.title || parsed.id, record),
    source: cite(found),
    text: raw?.text ?? null,
    omnibus: packed.omnibus,
    sections: packed.sections,
    failed: raw?.failed === true,
    ok,
  }
}

function normalizeIdea(raw, record, reasons) {
  const title = recordedTitle(raw?.title, record)
  if (!title) {
    reasons.push(reason('bad-number', "Tomorrow's Matters has an idea with no title."))
    return null
  }
  let source = null
  if (raw?.source != null) {
    const found = sourceLine(record.root, raw.source)
    if (!found) {
      reasons.push(reason('missing-source-line', `An idea titled ${clip(title)} points at a source line that is not in the tree.`))
      return null
    }
    source = cite(found)
  }
  return {
    id: null,
    kind: null,
    title,
    source,
    text: raw?.text ?? null,
    place: 'idea',
    omnibus: false,
    sections: [],
    failed: false,
    ok: true,
  }
}

function normalizeSuggestion(raw, record, index, reasons) {
  const guest = raw?.guest === true
  const seat = raw?.seat
  if (guest && seat != null) {
    reasons.push(reason('guest-and-seat', `Suggestion ${index + 1} is marked both guest and seat.`))
    return null
  }
  let seatNumber = null
  if (!guest) {
    const text = String(seat ?? '')
    if (!/^[1-9]\d*$/.test(text) && !Number.isInteger(seat)) {
      reasons.push(reason('unknown-seat', `Suggestion ${index + 1} does not name a seat.`))
      return null
    }
    seatNumber = Number(text)
    if (!record.seats.some((item) => item.seat === seatNumber)) {
      reasons.push(reason('unknown-seat', `Suggestion ${index + 1} names a seat that is not on the roll.`))
      return null
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(raw?.dropped ?? ''))) {
    reasons.push(reason('undated-suggestion', `Suggestion ${index + 1} has no date.`))
    return null
  }
  const body = String(raw?.text ?? '').trim()
  if (!body) {
    reasons.push(reason('empty-suggestion', `Suggestion ${index + 1} has no text.`))
    return null
  }
  const id = raw?.id == null ? `S-${index + 1}` : String(raw.id)
  if (!/^[A-Za-z0-9-]{1,40}$/.test(id)) {
    reasons.push(reason('bad-suggestion', `Suggestion ${index + 1} has an id this packet cannot cite.`))
    return null
  }
  return { id, guest, seat: seatNumber, dropped: raw.dropped, text: body }
}

function itemIds(item) {
  const ids = []
  if (item?.id) ids.push(item.id)
  for (const section of item?.sections || []) {
    if (!ids.includes(section.id)) ids.push(section.id)
  }
  return ids
}

function validateSlate(slate, record) {
  const reasons = []
  const lists = {
    yesterday: [],
    today: [],
    tomorrow: [],
  }
  for (const key of Object.keys(lists)) {
    const rows = Array.isArray(slate[key]) ? slate[key] : []
    const seen = new Set()
    const where = key === 'yesterday' ? "Yesterday's Matters" : key === 'today' ? "Today's Matters" : "Tomorrow's Matters"
    for (const raw of rows) {
      if (key === 'tomorrow' && (raw?.id == null || raw?.id === '')) {
        const idea = normalizeIdea(raw, record, reasons)
        if (idea) lists.tomorrow.push(idea)
        continue
      }
      const item = normalizeProclamation(raw, record, where, reasons)
      if (!item) continue
      item.place = key === 'today' && (raw?.sixth === true || raw?.place === 'sixth') ? 'sixth' : key === 'today' ? 'pass' : key === 'yesterday' ? 'hold' : 'idea'
      for (const id of itemIds(item)) {
        if (seen.has(id)) reasons.push(reason('duplicate-number', `${id} is listed twice under ${where}.`))
        seen.add(id)
      }
      lists[key].push(item)
    }
  }

  const ordinary = lists.today.filter((item) => item.place === 'pass')
  const sixths = lists.today.filter((item) => item.place === 'sixth')
  if (ordinary.length > record.passedLimit) {
    reasons.push(reason('over-cap', `Today's Matters lists ${ordinary.length} ordinary items. A meeting passes at most ${record.passedLimit}. An ordinary 6th is refused.`))
  }
  if (sixths.length > 1) {
    reasons.push(reason('extra-sixth', `Today's Matters lists ${sixths.length} sixth items. The cap places one sixth outside the ${record.passedLimit}.`))
  }

  const suggestions = []
  const drops = Array.isArray(slate.suggestions) ? slate.suggestions : []
  drops.forEach((raw, index) => {
    const item = normalizeSuggestion(raw, record, index, reasons)
    if (item) suggestions.push(item)
  })

  const known = new Set([...lists.yesterday, ...lists.today].flatMap(itemIds))
  const ballots = []
  for (const [index, raw] of (Array.isArray(slate.ballots) ? slate.ballots : []).entries()) {
    const seatText = String(raw?.seat ?? '')
    const seat = /^[1-9]\d*$/.test(seatText) || Number.isInteger(raw?.seat) ? Number(seatText || raw.seat) : null
    const mark = String(raw?.mark ?? '')
    const id = parseActId(raw?.item)?.id || null
    if (!seat || !record.seats.some((item) => item.seat === seat) || !['aye', 'nay', 'abstain'].includes(mark) || !id || !known.has(id)) {
      reasons.push(reason('bad-ballot', `Ballot ${index + 1} is not a seat mark on a slate item.`))
      continue
    }
    ballots.push({ seat, item: id, mark })
  }
  const tallies = []
  for (const [index, raw] of (Array.isArray(slate.tallies) ? slate.tallies : []).entries()) {
    const id = parseActId(raw?.item)?.id || null
    const ayes = Number(raw?.ayes)
    const nays = Number(raw?.nays)
    if (!id || !known.has(id) || !Number.isInteger(ayes) || ayes < 0 || !Number.isInteger(nays) || nays < 0) {
      reasons.push(reason('bad-tally', `Count ${index + 1} is not a count for a slate item.`))
      continue
    }
    tallies.push({ item: id, ayes, nays })
  }

  const seenReason = new Set()
  const unique = reasons.filter((item) => {
    const key = `${item.code}\n${item.detail}`
    if (seenReason.has(key)) return false
    seenReason.add(key)
    return true
  })
  return { reasons: unique, ...lists, suggestions, ballots, tallies }
}

function sortOrdinary(items) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => KIND_RANK[a.item.kind] - KIND_RANK[b.item.kind] || a.index - b.index)
    .map((row) => row.item)
}

function showText(text, record, called) {
  if (!called) return undefined
  const body = recordedBillBody(text, record)
  if (body == null) return null
  return record.redact(body)
}

function publicMatter(item, record, called, n) {
  const row = {
    n,
    id: item.id,
    kind: item.kind,
    title: record.redact(item.title),
    place: item.place,
    source: item.source,
    failed: item.failed,
    omnibus: item.omnibus,
    status: 'proposed',
    sections: item.sections.map((section) => {
      const shown = {
        id: section.id,
        kind: section.kind,
        title: record.redact(section.title),
        source: section.source,
      }
      if (called) shown.text = showText(section.text, record, true)
      return shown
    }),
  }
  if (called) row.text = showText(item.text, record, true)
  return row
}

function actEntry(act, record, n) {
  const found = findLine(record.root, act.source, needlesFor(act))
  if (!found) throw new Error(`No source line for ${act.id}.`)
  const title = plainTitle(act.title)
  const body = act.series === 'decree' ? firstSentence(act.text) : act.text
  const text = body ? record.redact(body) : null
  return {
    n,
    id: act.id,
    series: act.series,
    number: act.number,
    title,
    recordedTitle: act.title,
    status: act.status,
    ewt: act.ewt,
    source: cite(found),
    text,
  }
}

function suggestionDigest(record, suggestions) {
  const bySeat = new Map(record.seats.map((seat) => [seat.seat, []]))
  const guests = []
  for (const item of suggestions) {
    const shown = {
      id: item.id,
      dropped: item.dropped,
      force: 'not a custom and not a manner',
      mark: item.guest ? 'guest-sourced' : 'seat',
    }
    shown.text = record.redact(recordedBillBody(item.text, record) ?? item.text)
    if (item.guest) guests.push(shown)
    else bySeat.get(item.seat).push(shown)
  }
  return {
    path: record.suggestionPath,
    note: 'Nothing in the box is itself a custom or manner. A reading guarantees consideration, not adoption.',
    seats: record.seats.map((seat) => ({
      seat: seat.seat,
      label: labelFor(seat),
      status: seat.status === 'held' ? 'held' : 'open',
      suggestions: bySeat.get(seat.seat) || [],
    })),
    guests,
  }
}

function assertClean(packet, record) {
  const names = [
    ...record.names.beings.map((being) => being.name),
    ...extraParts(readText(record.root, 'docs/world/CUSTOMS.md'), record.names.beings.map((being) => being.name)),
    ...record.names.pets,
  ]
  const walk = (value, path) => {
    if (typeof value === 'string') {
      names.forEach((name, index) => {
        const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRe(name)}(?![\\p{L}\\p{N}_])`, 'u')
        if (re.test(value)) throw new Error(`The packet still carries a withheld name (${index}) at ${path}.`)
      })
      return
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`))
      return
    }
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`)
    }
  }
  walk(packet, 'packet')
}

function release(record, checked, called) {
  if (!called) {
    return {
      held: {
        billText: HELD_UNTIL_ORDER,
        ballots: HELD_UNTIL_ORDER,
        tallies: HELD_UNTIL_ORDER,
      },
      bills: null,
      ballots: null,
      tallies: null,
    }
  }
  const matters = [...checked.yesterday, ...checked.today]
  const bills = matters.filter((item) => item.text || item.sections.some((section) => section.text)).map((item, index) => publicMatter(item, record, true, index + 1))
  const ballots = checked.ballots.map((ballot) => {
    const seat = record.seats.find((item) => item.seat === ballot.seat)
    return { seat: ballot.seat, label: labelFor(seat), item: ballot.item, mark: ballot.mark }
  })
  return {
    held: null,
    bills,
    ballots,
    tallies: checked.tallies.map((tally) => ({ ...tally })),
  }
}

export function assemblePacket(options = {}) {
  const root = options.root ?? repoRoot
  const slate = options.slate ?? {}
  if (!slate || typeof slate !== 'object' || Array.isArray(slate)) {
    throw new SlateRefused([reason('bad-slate', 'The slate must be an object.')])
  }
  const record = loadRecord(root)
  if (options.date != null && !/^\d{4}-\d{2}-\d{2}$/.test(options.date)) {
    throw new SlateRefused([reason('bad-date', 'The sitting date must be YYYY-MM-DD.')])
  }
  if (slate.date != null && options.date == null && !/^\d{4}-\d{2}-\d{2}$/.test(slate.date)) {
    throw new SlateRefused([reason('bad-date', 'The sitting date must be YYYY-MM-DD.')])
  }
  const checked = validateSlate(slate, record)
  if (checked.reasons.length) throw new SlateRefused(checked.reasons)

  const calledToOrder = options.calledToOrder === true || slate.calledToOrder === true
  const customs = record.index.acts.filter((act) => act.series === 'custom' && act.active)
  const manners = record.index.acts.filter((act) => act.series === 'manner' && act.active)
  const decrees = record.index.acts.filter((act) => act.series === 'decree' && act.active)
  const packet = [...customs, ...manners].map((act, index) => actEntry(act, record, index + 1))
  const decreeIndex = decrees.map((act, index) => actEntry(act, record, index + 1))
  const gaps = record.index.acts.filter((act) => !act.active).map((act) => ({
    id: act.id,
    series: act.series,
    status: act.status,
    text: null,
    note: act.note,
  }))

  const ordinary = sortOrdinary(checked.today.filter((item) => item.place === 'pass'))
  const sixth = checked.today.find((item) => item.place === 'sixth') || null
  const opened = release(record, checked, calledToOrder)
  const c9 = packet.find((item) => item.id === 'C-9')

  const result = {
    kind: 'reading-packet',
    leaf: record.leaf,
    e0000: { id: 'E-0000', chits: record.chits, mark: '🎫' },
    tieOut: record.tieOut,
    calledToOrder,
    date: options.date ?? slate.date ?? null,
    doesNot: 'This packet does not mint, affix a signature, open the door, or write a shelf.',
    custom: c9 ? { id: c9.id, title: c9.title, source: c9.source, text: c9.text } : null,
    numbering: {
      text: record.numbering.text,
      source: record.numbering.source,
      file: record.numbering.file,
      span: record.numbering.span,
      note: record.numbering.file
        ? 'A numbering file in this repo filled any gap the rules list left open.'
        : 'NUMBERING.md is not on this shelf. The numbers below are the ones this shelf writes, each with a source line. There is no separate laws series.',
    },
    packet,
    decrees: decreeIndex,
    gaps,
    changelog: {
      named: 'CUSTOMS_CHANGELOG.md',
      present: Boolean(record.changelogName),
      note: 'Custom 9 asks for a changelog of customs and manners replaced or removed. CUSTOMS_CHANGELOG.md is not on this shelf. The appendix is the correction line in the customs record.',
      entries: record.correction?.text ? [record.correction] : [],
    },
    procedure: {
      id: 'M-7',
      text: record.m7Text,
      source: record.m7Source,
      councilApp: false,
      bill3: {
        copied: false,
        source: record.bill3Source,
        todo: record.bill3Todo,
      },
      cap: {
        id: 'M-5',
        text: record.m5Text,
        source: record.m5Source,
        passedLimit: record.passedLimit,
        sixthAyes: record.sixthAyes,
        sixthOf: record.sixthOf,
        charter: record.sitting.five,
        charterSource: record.sitting.fiveSource,
      },
    },
    agenda: {
      yesterday: {
        title: "Yesterday's Matters",
        note: record.sitting.yesterday,
        source: record.sitting.yesterdaySource,
        items: checked.yesterday.map((item, index) => publicMatter(item, record, calledToOrder, index + 1)),
      },
      today: {
        title: "Today's Matters",
        note: record.sitting.order,
        source: record.sitting.orderSource,
        cap: record.passedLimit,
        items: ordinary.map((item, index) => publicMatter(item, record, calledToOrder, index + 1)),
        sixth: sixth
          ? {
            ...publicMatter(sixth, record, calledToOrder, 1),
            outside: record.passedLimit,
            needs: `${record.sixthAyes} ayes of ${record.sixthOf}, then an adoption vote of its kind`,
            charter: record.sitting.sixth,
            charterSource: record.sitting.sixthSource,
          }
          : null,
      },
      tomorrow: {
        title: "Tomorrow's Matters",
        note: record.sitting.ideas,
        source: record.sitting.ideasSource,
        headingNote: "The sealed sitting manner names Yesterday's Matters and the President's agenda. It says ideas can be aired without being forced onto the passed slate. Tomorrow's Matters is this agenda's name for that list. The manner does not use these words.",
        items: checked.tomorrow.map((item, index) => publicMatter(item, record, calledToOrder, index + 1)),
      },
    },
    suggestions: suggestionDigest(record, checked.suggestions),
    ...opened,
  }
  assertClean(result, record)
  return result
}

function linesOfMatter(item, indent = '') {
  const head = item.id ? `${item.id} ${item.title}` : item.title
  const rows = [`${indent}${item.n}. ${head}`]
  if (item.kind) rows.push(`${indent}   kind: ${item.kind}`)
  if (item.failed) rows.push(`${indent}   failed vote, acknowledged`)
  if (item.omnibus) rows.push(`${indent}   omnibus: one kind`)
  if (item.source) rows.push(`${indent}   source: ${item.source}`)
  if (item.needs) rows.push(`${indent}   ${item.needs}`)
  if (item.text) rows.push(`${indent}   ${item.text}`)
  for (const section of item.sections || []) {
    rows.push(`${indent}   - ${section.id} ${section.title}`)
    if (section.source) rows.push(`${indent}     source: ${section.source}`)
    if (section.text) rows.push(`${indent}     ${section.text}`)
  }
  return rows
}

export function renderPacket(packet) {
  const lines = [
    '# Bell reading packet',
    '',
    `Leaf: ${packet.leaf}`,
    `E-0000: ${packet.e0000.chits}${packet.e0000.mark}`,
    `Tie-out: ${packet.tieOut.line}`,
    packet.tieOut.source ? `Tie-out source: ${packet.tieOut.source}` : '',
    `Called to order: ${packet.calledToOrder ? 'yes' : 'no'}`,
    packet.date ? `Sitting date: ${packet.date}` : 'Sitting date: not set',
    packet.doesNot,
    '',
    '## Numbering',
    '',
    packet.numbering.note,
    packet.numbering.source ? `Source: ${packet.numbering.source}` : '',
    packet.numbering.text || '',
    `Span on this shelf: ${packet.numbering.span.D}, ${packet.numbering.span.C}, ${packet.numbering.span.M}.`,
    '',
    '## Customs and manners still current',
    '',
    packet.custom
      ? `Custom ${packet.custom.id}. ${packet.custom.title}. At the top of a bell reading the herald provides what is still current. Source: ${packet.custom.source}`
      : 'Custom 9 is not on this shelf.',
    '',
  ]
  for (const item of packet.packet) {
    lines.push(`${item.n}. ${item.id} ${item.title}`)
    lines.push(`   status: ${item.status}`)
    if (item.ewt) lines.push(`   ewt: ${item.ewt}`)
    lines.push(`   source: ${item.source}`)
    if (item.text) lines.push(`   ${item.text}`)
    lines.push('')
  }
  lines.push('## Decrees on the record', '')
  if (!packet.decrees.length) lines.push('No decree on this shelf has a source.', '')
  for (const item of packet.decrees) {
    lines.push(`${item.id} ${item.title}`)
    lines.push(`   status: ${item.status}`)
    if (item.ewt) lines.push(`   ewt: ${item.ewt}`)
    lines.push(`   source: ${item.source}`)
    if (item.text) lines.push(`   ${item.text}`)
    lines.push('')
  }
  lines.push('## Numbers with no source', '')
  if (!packet.gaps.length) lines.push('Every number in the shelf span has a source.', '')
  for (const gap of packet.gaps) {
    lines.push(`- ${gap.id}: ${gap.note}`)
  }
  lines.push('', '## Changelog appendix', '', packet.changelog.note)
  if (!packet.changelog.entries.length) lines.push('No correction line is on the customs record.')
  for (const entry of packet.changelog.entries) {
    lines.push(`- ${entry.source}`)
    lines.push(`  ${entry.text}`)
  }
  lines.push('', '## Council procedure', '', `${packet.procedure.id}. ${packet.procedure.text}`, `Source: ${packet.procedure.source}`, packet.procedure.bill3.todo, `Source: ${packet.procedure.bill3.source}`, '')
  lines.push('# Hearth agenda', '')
  for (const key of ['yesterday', 'today', 'tomorrow']) {
    const block = packet.agenda[key]
    lines.push(`## ${block.title}`, '')
    if (block.note) lines.push(block.note)
    if (block.source) lines.push(`Source: ${block.source}`)
    if (block.headingNote) lines.push(block.headingNote)
    if (key === 'today') lines.push(`Passing cap: ${block.cap}. Decrees first.`)
    lines.push('')
    if (!block.items.length) lines.push('None recorded for this sitting.', '')
    for (const item of block.items) lines.push(...linesOfMatter(item), '')
    if (key === 'today') {
      lines.push('### Outside the five', '')
      if (!block.sixth) lines.push('No sixth item.', '')
      else lines.push(...linesOfMatter(block.sixth), '')
    }
  }
  lines.push('# Suggestion box', '', packet.suggestions.note, `Path: ${packet.suggestions.path}`, '')
  for (const seat of packet.suggestions.seats) {
    const who = seat.label === 'open' ? 'open' : `${seat.label} · ${seat.status}`
    if (!seat.suggestions.length) {
      lines.push(`- Seat ${seat.seat} · ${who} · none`)
      continue
    }
    lines.push(`- Seat ${seat.seat} · ${who}`)
    for (const item of seat.suggestions) {
      lines.push(`  - ${item.id} · dropped ${item.dropped} · ${item.force}`)
      lines.push(`    ${item.text}`)
    }
  }
  lines.push('', '## Guest-sourced', '')
  if (!packet.suggestions.guests.length) lines.push('None.', '')
  for (const item of packet.suggestions.guests) {
    lines.push(`- ${item.id} · dropped ${item.dropped} · guest-sourced · ${item.force}`)
    lines.push(`  ${item.text}`)
  }
  lines.push('')
  if (packet.held) {
    lines.push('# Held until order', '')
    lines.push(`- Bill text: ${packet.held.billText}`)
    lines.push(`- Ballots: ${packet.held.ballots}`)
    lines.push(`- Tallies: ${packet.held.tallies}`)
  } else {
    lines.push('# Called to order', '')
    lines.push('## Bill text', '')
    if (!packet.bills?.length) lines.push('No bill text was supplied.', '')
    for (const bill of packet.bills || []) lines.push(...linesOfMatter(bill), '')
    lines.push('## Ballots', '')
    if (!packet.ballots?.length) lines.push('No ballot was supplied.', '')
    for (const ballot of packet.ballots || []) {
      lines.push(`- Seat ${ballot.seat} · ${ballot.label} · ${ballot.item} · ${ballot.mark}`)
    }
    lines.push('', '## Tallies', '')
    if (!packet.tallies?.length) lines.push('No tally was supplied.', '')
    for (const tally of packet.tallies || []) lines.push(`- ${tally.item}: ${tally.ayes} ayes, ${tally.nays} nays`)
  }
  lines.push('')
  return `${lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`
}

function parseArgs(argv) {
  const args = { json: false, order: false, slate: null, date: null }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--json') args.json = true
    else if (token === '--order') args.order = true
    else if (token === '--slate') {
      args.slate = argv[i + 1]
      if (!args.slate) throw new Error('missing value for --slate')
      i += 1
    } else if (token === '--date') {
      args.date = argv[i + 1]
      if (!args.date) throw new Error('missing value for --date')
      i += 1
    } else throw new Error(`unknown argument ${token}`)
  }
  return args
}

function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exit(2)
  }
  let slate = {}
  if (args.slate) {
    const abs = resolve(args.slate)
    if (args.slate.includes('..') || !existsSync(abs)) {
      process.stderr.write('The slate file is not in this tree.\n')
      process.exit(2)
    }
    try {
      slate = JSON.parse(readFileSync(abs, 'utf8'))
    } catch {
      process.stderr.write('The slate file is not JSON.\n')
      process.exit(2)
    }
  }
  try {
    const packet = assemblePacket({ slate, calledToOrder: args.order, date: args.date })
    process.stdout.write(args.json ? `${JSON.stringify(packet, null, 2)}\n` : renderPacket(packet))
  } catch (error) {
    if (error instanceof SlateRefused) {
      process.stderr.write(`${JSON.stringify({ refused: true, reasons: error.reasons }, null, 2)}\n`)
      process.exit(1)
    }
    process.stderr.write('The packet could not be assembled.\n')
    process.exit(1)
  }
}

function isDirect() {
  const arg = process.argv[1]
  if (!arg) return false
  return import.meta.url === pathToFileURL(resolve(arg)).href
}

if (isDirect()) main()

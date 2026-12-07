/**
 * Compile the public chronicle from the open shelf.
 *
 * The same shelf always gives the same bundle. Nothing here reads the host
 * clock, the host zone, the network, or the environment. The bundle carries
 * the digest of every file it was made from.
 */
import { buildRedactor, namePartsAfter, seatsFromRoll } from './redact.mjs'
import { attest, denyList, gate } from './cleanroom.mjs'
import { NAMED_SOURCES, openShelf, sha256, ShelfError } from './shelf.mjs'
import {
  createRecord,
  customsIndex,
  foundingHistory,
  plainText,
  readBooks,
  readChangelog,
  readCharterV8,
  readCharterV9,
  readClock,
  readCodes,
  readCustoms,
  readCustomsStone,
  readEstates,
  readEstatesProposal,
  readFirstDecreeMention,
  readHistory,
  readIsland,
  readPetsCitation,
  readPin,
  readRuleAmendments,
  readRules,
  readRulesReadme,
  readRulings,
} from './readers.mjs'

export const FORMAT = 1
export const TITLE = 'The Living Chronicle & Solstice Observatory'
export const BUNDLE_PATH = 'data/chronicle.json'

const RULES_PATH = 'rules/rules.mjs'

const SERIES = Object.freeze(['D', 'C', 'M'])
const KIND = Object.freeze({ D: 'decree', C: 'custom', M: 'manner' })

const ABSENT_NOTES = Object.freeze({
  'CUSTOMS_CHANGELOG.md': 'Custom 9 calls for a changelog of customs and manners replaced or removed. That record is not here. This build reads dated changes from the correction line in the customs record, the dated lines of Charter v9, and the rules changelog.',
  'NUMBERING.md': 'The estates charter cites this record for the number of a custom (Article 21). It is not here. The numbers in this build are the ones this shelf writes, each with its source. A number this shelf never writes is listed as not on this shelf.',
  'CHIT_LEDGER.md': 'Charter v8 keeps one chit book apart from every estate book. That book is not here, so this build attests no standing chit count. It reads the 🎫 book of each issued estate as it stands.',
})

function place(shelf, name) {
  const named = NAMED_SOURCES.find((item) => item.name === name)
  return named.places.find((rel) => shelf.has(rel)) || null
}

function sentences(text) {
  return plainText(text).split(/(?<=[.!?]["”')]?)\s+/u).map((part) => part.trim()).filter(Boolean)
}

function gapsFrom(manifest) {
  return manifest.named
    .filter((item) => item.status !== 'read')
    .map((item) => ({
      name: item.name,
      holds: item.holds,
      status: item.status,
      note: item.status === 'absent'
        ? ABSENT_NOTES[item.name] || 'This record is not here, and nothing stands in for it.'
        : `On this shelf at ${item.path}. This build has no reader for it yet, so nothing is taken from it.`,
    }))
}

function assembleActs(record, lines, rulesPath) {
  const max = { D: 0, C: 0, M: 0 }
  const mentioned = new Map()
  for (const act of record.acts.values()) max[act.series] = Math.max(max[act.series], act.number)
  for (const line of lines) {
    for (const id of line.acts) {
      const match = /^([DMC])-(\d+)$/.exec(id)
      if (!match) throw new ShelfError(`The line ${line.id} names ${id}, which is not a number this build can read.`)
      max[match[1]] = Math.max(max[match[1]], Number(match[2]))
      if (!record.acts.has(id)) mentioned.set(id, (mentioned.get(id) || 0) + 1)
    }
  }

  const acts = []
  for (const series of SERIES) {
    for (let number = 1; number <= max[series]; number += 1) {
      const id = `${series}-${number}`
      const own = lines.filter((line) => line.acts.includes(id)).map((line) => line.id)
      const found = record.acts.get(id)
      if (!found) {
        const notes = [{ text: `No record on this shelf carries the number ${id}.` }]
        if (mentioned.has(id)) notes.push({ text: 'One line on this shelf may speak of it. That line is shown below, as it is written.' })
        acts.push({ id, series, number, kind: KIND[series], title: null, onShelf: false, plain: null, numberedAs: [], notes, rules: [], lines: own })
        continue
      }
      const notes = [...found.notes]
      // The wording is on the shelf when a line carries it from the record itself,
      // and not only as a rule restated in the rules list.
      const hasWording = lines.some((line) => line.acts.includes(id) && (
        line.kind === 'wording'
        || ((line.kind === 'seal' || line.kind === 'amendment') && line.source.path !== rulesPath)
      ))
      if (!hasWording && found.rules.length) {
        notes.push({ text: 'This shelf carries this act as rules recorded as data. The wording that was read or sealed is not on this shelf.' })
      }
      acts.push({
        id,
        series,
        number,
        kind: found.kind,
        title: found.title,
        onShelf: true,
        plain: found.plain,
        numberedAs: found.numberedAs,
        notes,
        rules: found.rules,
        lines: own,
      })
    }
  }
  return acts
}

export async function compileChronicle(root) {
  const shelf = openShelf(root)
  const historyRel = place(shelf, 'HISTORY.md')
  const customsRel = place(shelf, 'CUSTOMS.md')
  if (!historyRel) throw new ShelfError('HISTORY.md: the Chronicle wall is not on this shelf, and the chronicle is compiled from it.')
  if (!customsRel) throw new ShelfError('CUSTOMS.md: the customs record is not on this shelf, and the chronicle is compiled from it.')

  const roll = shelf.json('content/seats.json')
  const seats = seatsFromRoll(roll)
  const roster = shelf.json('estates/pets.json')
  const petNames = (roster.familiars || roster.pets || []).map((familiar) => familiar.name).filter((name) => typeof name === 'string' && name.trim() !== '')
  const founding = foundingHistory(shelf, customsRel)
  const nameParts = namePartsAfter(founding.text, seats.map((seat) => seat.name))
  const redactor = buildRedactor({ seats, nameParts, petNames })
  const deny = denyList({ beingNames: seats.map((seat) => seat.name), nameParts, petNames })

  const record = createRecord(shelf, redactor)
  const index = customsIndex(shelf, customsRel)
  const history = readHistory(record, historyRel, { firstReadingActs: index.ids })
  readCustoms(record, customsRel, index)
  readCustomsStone(record, 'content/customs-stone.json', index.customs)
  readCodes(record, 'docs/world/citizen_ember_lantern.md')
  readFirstDecreeMention(record, 'docs/world/LUNCH_SCROLLS_DRAFT.md')
  const naming = record.lines.find((line) => line.id === 'naming')
  readEstatesProposal(record, 'docs/world/ESTATES_README.md', { year: naming.at.slice(0, 4) })
  const v8 = readCharterV8(record, 'estates/charter/CHARTER_v8.md')
  const estates = readEstates(record, 'estates/README.md')
  const books = readBooks(record, 'estates/holdings/book.json')
  readRulings(
    record,
    'estates/issuance/RULING_KEY_PENDING_2026-11-16.md',
    'estates/issuance/RULING_SEALS_AND_BOOKS_2026-11-16.md',
    books.chit.map((book) => book.eId),
  )
  readCharterV9(record, 'estates/charter/CHARTER_v9.md')
  const clock = readClock(record, 'gatekeeper/CLOCK.md')
  const rules = await readRules(record, RULES_PATH)
  const numbering = readRulesReadme(record, 'rules/README.md', rules.revision)
  readRuleAmendments(record, RULES_PATH, rules.sealedBy, numbering.act)
  readChangelog(record, 'rules/CHANGELOG.md', { clockDecree: clock.decree })
  readPetsCitation(record, 'estates/PETS.md', rules.sealedBy)
  const pin = readPin(record, 'leaf/mint/pin.json')
  const map = readIsland(record, 'content/island/mont-saint-michel.ember.json')

  const leafAtZero = pin.pinnedSupply === 0
    && pin.pinEngaged === true
    && pin.mintPaused === true
    && pin.deployed === false
    && books.holdings.leaf === 0
    && books.holdings.leafEntries === 0
    && books.chit.every((book) => book.leaf === 0)
  if (!leafAtZero) {
    throw new ShelfError('The shelf does not hold the Leaf at 0, pinned and idle. This build attests a Leaf only at 0, so it stops here.')
  }

  record.act(numbering.act, {
    numberedAs: [{ form: numbering.form, source: numbering.source }],
    notes: [{
      text: `The shelf writes this number as “${numbering.form}”, for Charter v9. Charter v9 is new dated lines over the sealed decree of ${v8.sealLabel.replace(/^~\S+ \S+ PT /, '')}. This build sets both under ${numbering.act}.`,
      source: numbering.source,
    }],
  })
  if (rules.revision) record.act(rules.revision.act, { numberedAs: [{ form: rules.revision.form, source: rules.revision.source }] })
  for (const act of record.acts.values()) {
    if (act.rules.some((rule) => /Bill 3 §1–§6/u.test(rule.text))) act.notes.push({ text: numbering.billNote.text, source: numbering.billNote.source })
  }

  const known = new Set(record.lines.map((line) => line.id))
  for (const line of record.lines) {
    for (const target of [...(line.pointsTo || []), ...(line.partOf ? [line.partOf] : [])]) {
      if (!known.has(target)) throw new ShelfError(`The line ${line.id} points to ${target}, which was never written.`)
    }
  }
  const lines = record.lines
    .map((line, order) => ({ line, order, ms: Date.parse(line.at) }))
    .sort((a, b) => a.ms - b.ms || a.order - b.order)
    .map(({ line }, seq) => ({ seq: seq + 1, ...line }))
  const when = new Map(lines.map((line) => [line.id, Date.parse(line.at)]))
  for (const line of lines) {
    for (const target of line.pointsTo || []) {
      if (when.get(target) > when.get(line.id)) throw new ShelfError(`The line ${line.id} points forward in time to ${target}.`)
    }
  }

  const acts = assembleActs(record, lines, RULES_PATH)
  for (const act of acts) {
    const seals = lines.filter((line) => line.kind === 'seal' && line.acts.includes(act.id))
    if (seals.length > 1) {
      throw new ShelfError(`${act.id} carries ${seals.length} seals on this shelf (${seals.map((line) => line.id).join(', ')}). An act is sealed once, and a later change is a new dated line, so this build stops here.`)
    }
  }
  const manifest = shelf.manifest()
  manifest.fingerprint = sha256(manifest.files.map((file) => `${file.sha256}  ${file.path}\n`).join(''))
  const last = lines[lines.length - 1]
  const held = (roll.seats || []).filter((seat) => seat.status === 'held').length
  const open = (roll.seats || []).filter((seat) => seat.status === 'open').length

  const bundle = {
    format: FORMAT,
    title: TITLE,
    record: {
      begins: naming.at,
      beginsLine: naming.id,
      ends: last.at,
      endsLine: last.id,
      opening: clock.opening,
    },
    clock: {
      opening: clock.opening,
      openingText: clock.openingText,
      openingSource: clock.openingSource,
      ewt: clock.ewt,
      rule: clock.rule,
      decree: clock.decree,
      seasons: clock.seasons,
    },
    principles: {
      stones: history.principle,
      appendOnly: v8.principles.appendOnly,
      amend: v8.principles.amend,
      numbering: v8.principles.numbering,
    },
    gaps: gapsFrom(manifest),
    withheld: {
      seats: redactor.seats,
      counts: deny.counts,
    },
    roll: {
      seats: (roll.seats || []).length,
      held,
      open,
      source: { path: 'content/seats.json' },
    },
    acts,
    lines,
    estates: estates.estates,
    ledger: {
      leaf: {
        pin,
        holdings: { total: books.holdings.leaf, entries: books.holdings.leafEntries, source: books.holdings.sources.leaf, bookSource: books.holdings.sources.leafBook },
        estatesTotal: estates.leafTotal,
      },
      chit: {
        books: books.chit,
        holdingsEntries: books.holdings.chitEntries,
        holdingsSource: books.holdings.sources.chitBook,
        separateBook: { named: 'CHIT_LEDGER.md', status: manifest.named.find((item) => item.name === 'CHIT_LEDGER.md').status },
      },
      established: books.holdings.established,
      tieOut: estates.tieOut,
    },
    map,
    sources: manifest,
  }

  const carried = new Set(lines.map((line) => line.text))
  const withheldPassages = []
  for (const sentence of sentences(founding.text)) {
    if ([...carried].some((text) => text.includes(sentence))) continue
    withheldPassages.push(sentence)
    const stood = redactor.redact(sentence).text
    if (stood !== sentence) withheldPassages.push(stood)
  }

  return { bundle, deny, manifest, withheldPassages, root: shelf.root }
}

/** The bundle as the bytes that are written. */
export function serialize(bundle) {
  return `${JSON.stringify(bundle, null, 2)}\n`
}

/**
 * Compile, pass the bundle through the clean-room gate, and record what the
 * gate found. The caller runs the gate once more over everything it writes.
 */
export async function buildChronicle(root) {
  const compiled = await compileChronicle(root)
  const report = gate({
    root: compiled.root,
    manifest: compiled.manifest,
    outputs: [{ path: BUNDLE_PATH, text: serialize(compiled.bundle) }],
    deny: compiled.deny,
    withheldPassages: compiled.withheldPassages,
  })
  const bundle = { ...compiled.bundle, cleanRoom: attest(report) }
  return { ...compiled, bundle, text: serialize(bundle) }
}

/**
 * What moved between two bundles, by line. A line that is still there with a
 * different digest had its cited text changed in place: a stone was recarved.
 */
export function compareBundles(before, after) {
  const old = new Map((before.lines || []).map((line) => [line.id, line]))
  const now = new Map((after.lines || []).map((line) => [line.id, line]))
  const added = []
  const recarved = []
  const moved = []
  for (const [id, line] of now) {
    const was = old.get(id)
    if (!was) added.push(id)
    else if (was.source.sha256 !== line.source.sha256) recarved.push(id)
    else if (was.source.path !== line.source.path || was.source.line !== line.source.line || was.at !== line.at) moved.push(id)
  }
  const removed = [...old.keys()].filter((id) => !now.has(id))
  return { added, recarved, moved, removed }
}

/** The gate over a set of outputs made from one compile. */
export function gateOutputs(built, outputs) {
  return gate({
    root: built.root,
    manifest: built.manifest,
    outputs,
    deny: built.deny,
    withheldPassages: built.withheldPassages,
  })
}

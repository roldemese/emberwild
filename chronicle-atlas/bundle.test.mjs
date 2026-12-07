import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { RULES } from '../rules/rules.mjs'
import { bundleOutputs } from './build-bundle.mjs'
import { createClock, DAY_MS, HOUR_MS, MINUTE_MS } from './clock.mjs'
import { BUNDLE_PATH, buildChronicle, compileChronicle, serialize } from './compile.mjs'
import { lineageOf, MARKS } from './lineage.mjs'
import { ELISION, plainText } from './readers.mjs'
import { PET_NOTE, WITHHELD } from './redact.mjs'
import { indexBundle, stateAt, stepMark } from './state.mjs'
import { HERE, read, REPO } from './test-helpers.mjs'

const onDisk = readFileSync(join(HERE, BUNDLE_PATH), 'utf8')
const bundle = JSON.parse(onDisk)
const index = indexBundle(bundle)
const clock = createClock(bundle.clock)

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function citedLines(source) {
  const lines = read(source.path).split('\n')
  return lines.slice(source.line - 1, source.lineEnd || source.line)
}

test('the same shelf gives the same bundle, byte for byte', async () => {
  const first = await buildChronicle(REPO)
  const second = await buildChronicle(REPO)
  assert.equal(first.text, second.text)
  assert.equal(serialize(JSON.parse(first.text)), first.text)
  const { outputs } = await bundleOutputs(REPO)
  assert.equal(outputs.length, 1)
  assert.equal(outputs[0].path, BUNDLE_PATH)
  assert.equal(outputs[0].text, first.text)
})

test('the bundle on disk is the one the shelf gives today', async () => {
  const { text } = await buildChronicle(REPO)
  assert.equal(onDisk === text, true, 'data/chronicle.json is stale. Run: node chronicle-atlas/build-folio.mjs')
})

test('the two named records on the shelf are read, and the three that are not are said to be absent', () => {
  const named = Object.fromEntries(bundle.sources.named.map((item) => [item.name, item]))
  assert.deepEqual(Object.keys(named), ['HISTORY.md', 'CUSTOMS.md', 'CUSTOMS_CHANGELOG.md', 'NUMBERING.md', 'CHIT_LEDGER.md'])
  assert.equal(named['HISTORY.md'].status, 'read')
  assert.equal(named['HISTORY.md'].path, 'docs/world/HISTORY.md')
  assert.equal(named['CUSTOMS.md'].status, 'read')
  assert.equal(named['CUSTOMS.md'].path, 'docs/world/CUSTOMS.md')
  for (const name of ['CUSTOMS_CHANGELOG.md', 'NUMBERING.md', 'CHIT_LEDGER.md']) {
    assert.equal(named[name].status, 'absent', name)
    assert.equal(named[name].path, null)
    const gap = bundle.gaps.find((item) => item.name === name)
    assert.ok(gap, name)
    assert.equal(gap.status, 'absent')
    assert.match(gap.note, / (?:is|It is) not here[.,]/)
  }
  assert.equal(bundle.gaps.length, 3)
  assert.equal(bundle.ledger.chit.separateBook.status, 'absent')
})

test('every file read is listed with a digest that matches the file', () => {
  assert.ok(bundle.sources.files.length >= 20)
  for (const file of bundle.sources.files) {
    const text = read(file.path)
    assert.equal(sha256(text.replace(/^\uFEFF/, '')), file.sha256, file.path)
    assert.equal(Buffer.byteLength(text, 'utf8'), file.bytes, file.path)
  }
  const paths = bundle.sources.files.map((file) => file.path)
  assert.deepEqual(paths, [...paths].sort())
  assert.equal(bundle.sources.fingerprint, sha256(bundle.sources.files.map((file) => `${file.sha256}  ${file.path}\n`).join('')))
})

test('every line cites its source, and the digest is of exactly the cited text', () => {
  assert.ok(bundle.lines.length >= 60)
  for (const line of bundle.lines) {
    assert.ok(line.source && line.source.path && Number.isInteger(line.source.line), line.id)
    assert.equal(sha256(citedLines(line.source).join('\n')), line.source.sha256, line.id)
    assert.equal(bundle.sources.files.some((file) => file.path === line.source.path), true, line.id)
  }
})

test('every carried word is cut from the cited source, and a passed-over stretch is marked', () => {
  const swap = new RegExp(`\\[(?:[Tt]he [^\\]]+)\\]|${WITHHELD.replace(/[[\]]/g, '\\$&')}|${PET_NOTE.replace(/[[\].]/g, '\\$&')}`, 'u')
  for (const line of bundle.lines) {
    let source = plainText(citedLines(line.source).join(' '))
    if (line.source.path.endsWith('.mjs')) source = source.replace(/\\'/g, "'")
    const pieces = line.text.split(ELISION).map((part) => part.trim()).filter(Boolean)
    assert.ok(pieces.length > 0, line.id)
    for (const piece of pieces) {
      if (!line.redacted) {
        assert.ok(source.includes(piece), `${line.id}: "${piece.slice(0, 60)}" is not in ${line.source.path}:${line.source.line}`)
        continue
      }
      let cursor = 0
      for (const fragment of piece.split(swap).filter((part) => part.length > 0)) {
        const found = source.indexOf(fragment, cursor)
        assert.ok(found >= 0, `${line.id}: "${fragment.slice(0, 60)}" is not in ${line.source.path}:${line.source.line}`)
        cursor = found + fragment.length
      }
    }
    if (line.redacted) assert.ok(swap.test(`${line.text} ${line.title}`), `${line.id} is marked as changed and shows no bracket`)
  }
  const changed = bundle.lines.filter((line) => line.redacted).map((line) => line.id)
  assert.ok(changed.includes('stone-2026-11-02-1'))
  assert.ok(changed.includes('v9-item-1'))
  assert.equal(index.byId.get('v9-item-1').text.includes(PET_NOTE), true)
  assert.equal(index.byId.get('stone-2026-11-06-1').text.includes(WITHHELD), true)
})

test('the lines stand in the order they were written, and a pointer never runs forward in time', () => {
  const ids = new Set()
  let before = -Infinity
  bundle.lines.forEach((line, i) => {
    assert.equal(line.seq, i + 1)
    assert.equal(ids.has(line.id), false, line.id)
    ids.add(line.id)
    const ms = Date.parse(line.at)
    assert.ok(Number.isFinite(ms), line.id)
    assert.ok(ms >= before, line.id)
    before = ms
    assert.match(line.at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00-08:00$/, line.id)
    assert.ok(['day', 'about', 'minute'].includes(line.precision), line.id)
    if (line.precision === 'day' && !line.note) assert.match(line.at, /T00:00:00-08:00$/, line.id)
  })
  for (const line of bundle.lines) {
    for (const target of [...(line.pointsTo || []), ...(line.partOf ? [line.partOf] : [])]) {
      assert.equal(ids.has(target), true, `${line.id} points to ${target}`)
      assert.ok(index.byId.get(target).ms <= index.byId.get(line.id).ms, `${line.id} points forward to ${target}`)
      assert.notEqual(target, line.id)
    }
  }
  assert.equal(bundle.record.begins, index.byId.get('naming').at)
  assert.equal(bundle.record.ends, bundle.lines[bundle.lines.length - 1].at)
})

test('a correction is a new dated line that points back, and the line it corrects still stands', () => {
  const corrections = bundle.lines.filter((line) => line.kind === 'correction')
  assert.ok(corrections.length >= 2)
  for (const line of corrections) {
    assert.ok(line.pointsTo && line.pointsTo.length > 0, line.id)
    for (const target of line.pointsTo) {
      const earlier = index.byId.get(target)
      assert.ok(earlier.ms <= index.byId.get(line.id).ms)
      assert.equal(sha256(citedLines(earlier.source).join('\n')), earlier.source.sha256, `${target} still reads as cited`)
    }
  }
  const header = index.byId.get('customs-correction')
  assert.deepEqual(header.pointsTo, ['customs-seal'])
  assert.match(header.text, /^Correction \(2026-11-05 ~4:00 PM PT\): Header previously named/)
  const key = index.byId.get('ruling-key-pending')
  assert.deepEqual(key.pointsTo, ['v8-seal'])
  assert.match(key.text, /This record does not change CHARTER_v8\.md\./)
  const v9 = index.byId.get('v9-seal')
  assert.deepEqual(v9.pointsTo, ['v8-seal'])
  assert.match(v9.text, /Version 8 is history\. It is not deleted\./)
  assert.match(v9.text, /Each change below is a new dated line\. The v8 wording stays in history\./)
})

test('the acts are D-1 to D-12, C-1 to C-16, and M-1 to M-8, and each number is sourced or said to be absent', () => {
  const ids = bundle.acts.map((act) => act.id)
  const want = [
    ...Array.from({ length: 12 }, (_, i) => `D-${i + 1}`),
    ...Array.from({ length: 16 }, (_, i) => `C-${i + 1}`),
    ...Array.from({ length: 8 }, (_, i) => `M-${i + 1}`),
  ]
  assert.deepEqual(ids, want)
  const absent = bundle.acts.filter((act) => !act.onShelf).map((act) => act.id)
  assert.deepEqual(absent, ['D-1', 'D-2', 'D-9', 'D-10', 'D-11'])
  for (const act of bundle.acts) {
    if (!act.onShelf) {
      assert.equal(act.title, null)
      assert.equal(act.numberedAs.length, 0)
      assert.match(act.notes[0].text, new RegExp(`^No record on this shelf carries the number ${act.id}\\.$`))
      continue
    }
    assert.ok(act.title && act.title.length > 2, act.id)
    assert.ok(act.numberedAs.length > 0, act.id)
    for (const numbered of act.numberedAs) {
      assert.equal(sha256(citedLines(numbered.source).join('\n')), numbered.source.sha256, act.id)
    }
    assert.ok(act.lines.length > 0, act.id)
  }
  assert.equal(index.acts.get('D-3').title, 'Estates Charter')
  assert.equal(index.acts.get('D-3').numberedAs.every((item) => item.form === 'D-3 rev. 2026-11-18'), true)
  assert.equal(index.acts.get('C-8').numberedAs.some((item) => item.form.includes('NUMBERING.md')), true)
})

test('the titles and the rules are the ones the shelf writes', () => {
  const customs = read('docs/world/CUSTOMS.md')
  for (const act of bundle.acts.filter((item) => item.onShelf && item.series !== 'D' && item.number <= (item.series === 'C' ? 12 : 4))) {
    assert.equal(customs.includes(`${act.number}. **${act.title}.**`), true, act.id)
  }
  const stone = JSON.parse(read('content/customs-stone.json'))
  for (let n = 1; n <= 12; n += 1) assert.equal(index.acts.get(`C-${n}`).plain.text, stone.lines[n - 1])
  const carried = bundle.acts.flatMap((act) => act.rules.map((rule) => ({ act: act.id, ...rule })))
  assert.equal(carried.length, RULES.length)
  for (const rule of RULES) {
    const own = carried.find((item) => item.id === rule.id)
    assert.ok(own, rule.id)
    assert.equal(own.text, rule.text)
    assert.equal(own.status, rule.status)
    assert.equal(own.cites, rule.source)
    const lead = /^[DMC]-\d+$/.test(rule.id) ? rule.id : (rule.act || /^([DMC]-\d+)\b/.exec(rule.source)[1])
    assert.equal(own.act, lead, rule.id)
  }
  for (const [id, title] of [
    ['D-4', 'Founding Structure Decree'],
    ['D-5', 'Hearing and Freeze Rules Decree'],
    ['D-6', 'Citizenship, R7 and Estates Decree'],
    ['D-8', 'The Hearth Stays Lit'],
    ['M-7', 'Council Procedure and Records'],
    ['C-13', 'Gateway and Forge'],
    ['C-14', 'Customs of the Hearth A'],
    ['C-15', 'Offices, Familiars, Names and Suggestion Box'],
  ]) {
    assert.equal(index.acts.get(id).title, title)
  }
})

test('every act has its four marks, filled only from a line on the shelf', () => {
  for (const act of bundle.acts) {
    const lineage = lineageOf(index, act.id)
    assert.deepEqual(lineage.marks.map((mark) => mark.key), MARKS.map((mark) => mark.key))
    for (const mark of lineage.marks) {
      if (mark.line) assert.equal(act.lines.includes(mark.line.id), true, `${act.id} ${mark.key}`)
      else assert.match(mark.missing, /on this shelf\.$/)
    }
    const seal = lineage.marks.find((mark) => mark.key === 'seal')
    assert.equal(Boolean(seal.line), act.onShelf, act.id)
    for (const pointer of lineage.pointers) assert.ok(index.byId.get(pointer.to).ms <= index.byId.get(pointer.from).ms)
    const shown = lineage.nodes.flatMap((node) => [node.line.id, ...node.parts.map((part) => part.id)])
    assert.deepEqual([...shown].sort(), [...act.lines].sort(), act.id)
  }
  const d3 = lineageOf(index, 'D-3')
  assert.equal(d3.marks[0].line.id, 'charter-woven')
  assert.equal(d3.pointers.some((pointer) => pointer.from === 'v8-replaces' && pointer.to === 'estates-proposed' && pointer.inThread === false), true)
  assert.deepEqual(d3.marks[1].line.tally, { ayes: 7, nays: 0 })
  assert.equal(d3.marks[1].line.id, 'v8-seal')
  assert.equal(d3.marks[2].line.id, 'v8-review')
  assert.equal(d3.marks[3].line.id, 'v8-seal')
  const c8 = lineageOf(index, 'C-8')
  assert.equal(c8.marks[0].line, null)
  assert.equal(c8.marks[1].line, null)
  assert.equal(c8.marks[2].line.id, 'customs-reading')
  assert.equal(c8.marks[3].line.id, 'customs-seal')
  assert.equal(c8.pointers.some((pointer) => pointer.from === 'v8-veto-count' && pointer.to === 'c-8-wording'), true)
  const c15 = lineageOf(index, 'C-15')
  assert.equal(c15.marks[2].line.id, 'c-15-reading')
  assert.equal(c15.marks[3].line.id, 'c-15-seal')
  const d1 = lineageOf(index, 'D-1')
  assert.equal(d1.marks.every((mark) => mark.line === null), true)
  assert.equal(d1.nodes.length, 1)
  assert.equal(d1.nodes[0].line.kind, 'citation')
})

test('an act the shelf carries only as rules says so, and an act whose wording is on the shelf does not', () => {
  const dataOnly = bundle.acts
    .filter((act) => act.notes.some((note) => /^This shelf carries this act as rules recorded as data\./.test(note.text)))
    .map((act) => act.id)
  assert.deepEqual(dataOnly, ['D-5', 'D-6', 'D-7', 'D-8', 'D-12', 'C-13', 'C-14', 'C-15', 'C-16', 'M-7', 'M-8'])
  assert.match(index.byId.get('v9-item-7').text, /A meeting may pass at most 5 proclamations on the President's agenda/)
  assert.match(index.byId.get('v9-item-8').text, /lent access to the roof of the keep/)
  assert.match(index.byId.get('d-4-rule').text, /^Before Year 1 the clock counts down by Pacific calendar date\./)
  assert.equal(index.acts.get('M-7').notes.some((note) => /The gap is closed for Bill 3 §1–§6\./u.test(note.text)), true)
})

test('a rule that names an item it amends is carried as written, and no pointer is guessed', () => {
  const line = index.byId.get('d-6-amends')
  assert.ok(line)
  assert.match(line.text, /^Amends v9 item 5\. /)
  assert.equal(line.pointsTo, undefined)
  assert.match(line.note, /does not guess/)
  assert.deepEqual(line.acts, ['D-6', 'D-3'])
  assert.deepEqual(line.amends, ['D-3'])
  assert.equal(lineageOf(index, 'D-6').amendments.length, 0)
  assert.equal(lineageOf(index, 'D-3').amendments.some((item) => item.id === 'd-6-amends'), true)
})

test('the Leaf is 0 at every moment on the scrubber', () => {
  for (let ms = index.begins; ms <= index.opening; ms += 30 * MINUTE_MS) {
    const state = stateAt(index, ms)
    assert.equal(state.leaf.balance, 0)
    assert.equal(state.leaf.entries, 0)
  }
  assert.equal(bundle.ledger.leaf.pin.pinnedSupply, 0)
  assert.equal(bundle.ledger.leaf.pin.pinEngaged, true)
  assert.equal(bundle.ledger.leaf.pin.mintPaused, true)
  assert.equal(bundle.ledger.leaf.pin.deployed, false)
  assert.equal(bundle.ledger.leaf.pin.keeperPlansToMint, false)
  assert.equal(bundle.ledger.leaf.holdings.total, 0)
  assert.equal(bundle.ledger.chit.books.every((book) => book.leaf === 0), true)
  const pinned = structuredClone(bundle)
  pinned.ledger.leaf.pin.pinnedSupply = 1
  assert.throws(() => indexBundle(pinned), /Leaf at 0/)
  const booked = structuredClone(bundle)
  booked.ledger.leaf.holdings.total = 5
  assert.throws(() => indexBundle(booked), /Leaf at 0/)
})

test('E-0000 holds no fire and no chit at any moment, and it keeps no chit book', () => {
  assert.equal(bundle.ledger.chit.books.some((book) => book.eId === 'E-0000'), false)
  assert.deepEqual(bundle.ledger.chit.books.map((book) => book.eId), ['E-0001', 'E-0002', 'E-0003', 'E-0004', 'E-0005', 'E-0006', 'E-0007', 'E-0008'])
  let seenZero = false
  for (let ms = index.begins; ms <= index.opening; ms += 30 * MINUTE_MS) {
    const state = stateAt(index, ms)
    const zero = state.estates.list.find((estate) => estate.eId === 'E-0000')
    assert.equal(zero.fire, false)
    assert.equal(zero.chitBook, false)
    assert.equal(zero.chitEntries, 0)
    assert.equal(state.chit.books.includes('E-0000'), false)
    if (zero.here) {
      seenZero = true
      assert.equal(zero.state, 'sealed-no-fire')
      assert.equal(state.estates.issued.includes('E-0000'), false)
    }
  }
  assert.equal(seenZero, true)
  const sealed = index.byId.get('v9-item-1')
  assert.equal(stateAt(index, sealed.ms - 1).estates.zero, null)
  assert.equal(stateAt(index, sealed.ms).estates.zero.eId, 'E-0000')
})

test('the 142 holds: active fires and charges tie out, and nothing passes the cap', () => {
  assert.equal(bundle.roll.seats, 150)
  assert.equal(bundle.roll.held, 8)
  assert.equal(bundle.roll.open, 142)
  assert.equal(bundle.map.fireSeatCap, 142)
  const v9 = index.byId.get('v9-item-2').ms
  for (let ms = index.begins; ms <= index.opening; ms += 30 * MINUTE_MS) {
    const state = stateAt(index, ms)
    const fires = state.estates.list.filter((estate) => estate.fire).length
    assert.ok(fires <= 142)
    const tie = state.estates.tieOut
    if (!tie) {
      assert.equal(fires, 0)
      continue
    }
    assert.equal(fires, tie.firstEight + (tie.minterIssued || 0))
    assert.equal(tie.firstEight + (tie.minterIssued || 0) + tie.charges, tie.total)
    if (ms >= v9) {
      assert.equal(tie.text, '8 + 0 + 134 = 142')
      assert.equal(tie.total, 142)
      assert.equal(state.estates.cap, 142)
      assert.deepEqual(state.estates.earlierTieOuts.map((old) => old.text), ['8 issued + 142 charges = 150'])
    } else {
      assert.equal(tie.text, '8 issued + 142 charges = 150')
      assert.equal(state.estates.cap, null)
    }
  }
  assert.equal(bundle.ledger.tieOut.text, 'Tie-out: 8 + 0 + 134 = 142.')
})

test('the chit books are read as they stand, and no standing count is made up', () => {
  const end = stateAt(index, index.ends)
  assert.equal(end.chit.booksOpen, true)
  assert.equal(end.chit.books.length, 8)
  assert.equal(end.chit.entries, 0)
  assert.equal(bundle.ledger.chit.holdingsEntries, 0)
  assert.equal(end.chit.separateBook.status, 'absent')
  assert.equal(end.chit.separateBook.named, 'CHIT_LEDGER.md')
  for (const book of bundle.ledger.chit.books) {
    assert.equal(book.status, 'active')
    assert.deepEqual(book.entries, [])
    assert.match(read(`estates/books/${book.eId}/ticket.md`), /^- Entries: none$/m)
  }
  assert.equal(end.chit.entries, bundle.ledger.chit.books.reduce((sum, book) => sum + book.entries.length, 0))
  assert.deepEqual(Object.keys(bundle.ledger.chit).sort(), ['books', 'holdingsEntries', 'holdingsSource', 'separateBook'])
  assert.deepEqual(Object.keys(bundle.ledger.chit.separateBook).sort(), ['named', 'status'])
  const opened = index.byId.get('ruling-seals-books')
  assert.equal(stateAt(index, opened.ms - 1).chit.booksOpen, false)
  assert.equal(stateAt(index, opened.ms).chit.booksOpen, true)
  assert.equal(stateAt(index, index.byId.get('chit-proclaimed').ms - 1).chit.rules.length, 0)
  assert.deepEqual(end.chit.rules, ['chit-proclaimed', 'chit-amended-mark', 'chit-amended-denomination', 'v8-chits', 'ruling-seals-books', 'v9-item-9'])
})

test('the state at each moment is what the lines dated by then say', () => {
  const at = (iso) => stateAt(index, iso)
  const standing = (state, id) => state.acts.find((act) => act.id === id).standing
  const naming = at(bundle.record.begins)
  assert.equal(naming.linesSoFar, 2)
  assert.equal(naming.acts.every((act) => !act.active), true)
  assert.equal(naming.estates.phase, 'none')

  const lock = index.byId.get('customs-seal').ms
  assert.equal(standing(stateAt(index, lock - 1), 'C-1'), 'none')
  const locked = stateAt(index, lock)
  for (let n = 1; n <= 12; n += 1) assert.equal(standing(locked, `C-${n}`), 'in-force')
  for (let n = 1; n <= 4; n += 1) assert.equal(standing(locked, `M-${n}`), 'in-force')
  assert.equal(standing(locked, 'C-13'), 'none')
  assert.equal(locked.counts.C.active, 12)
  assert.equal(locked.counts.M.active, 4)
  assert.equal(locked.counts.D.active, 0)

  const mid = at('2026-11-12T09:00:00-08:00')
  assert.equal(standing(mid, 'D-3'), 'none')
  assert.equal(standing(mid, 'M-5'), 'first-wording')
  assert.equal(mid.estates.phase, 'proposed')
  assert.equal(mid.estates.proposedCount, 8)
  assert.equal(mid.estates.list.every((estate) => !estate.here), true)
  assert.equal(standing(at('2026-11-14T11:59:00-08:00'), 'D-3'), 'none')
  assert.equal(standing(at('2026-11-14T12:00:00-08:00'), 'D-3'), 'first-wording')
  assert.ok(index.byId.get('transfer-custom-folded').ms < index.byId.get('charter-woven').ms)
  assert.equal(standing(at('2026-11-15T19:51:00-08:00'), 'D-3'), 'candidate')

  const seal = index.byId.get('v8-seal').ms
  assert.equal(standing(stateAt(index, seal - 1), 'D-3'), 'candidate')
  const sealed = stateAt(index, seal)
  assert.equal(standing(sealed, 'D-3'), 'sealed')
  assert.deepEqual(sealed.estates.issued, ['E-0001', 'E-0002', 'E-0003', 'E-0004', 'E-0005', 'E-0006', 'E-0007', 'E-0008'])
  assert.equal(sealed.estates.keys, null)
  assert.equal(at('2026-11-16T11:02:00-08:00').estates.keys.status, 'pending')

  const v9 = at('2026-11-18T12:00:00-08:00')
  assert.equal(standing(v9, 'M-5'), 'in-force')
  assert.equal(standing(v9, 'M-6'), 'in-force')

  const draft = at('2026-11-23T12:00:00-08:00')
  for (const id of ['D-4', 'D-5', 'D-6', 'D-7', 'D-8', 'M-7', 'C-13', 'C-14', 'C-15']) assert.equal(standing(draft, id), 'approved-not-passed')
  const decrees = at('2026-11-23T17:51:00-08:00')
  for (const id of ['D-4', 'D-5', 'D-6', 'D-7', 'D-8']) assert.equal(standing(decrees, id), 'sealed')
  assert.equal(standing(decrees, 'C-13'), 'approved-not-passed')
  assert.equal(standing(at('2026-11-23T19:02:59-08:00'), 'C-13'), 'approved-not-passed')

  const end = at(bundle.record.ends)
  assert.equal(end.linesSoFar, bundle.lines.length)
  assert.deepEqual(end.counts.D, { active: 7, pending: 0, notYet: 0, absent: 5, total: 12 })
  assert.deepEqual(end.counts.C, { active: 16, pending: 0, notYet: 0, absent: 0, total: 16 })
  assert.deepEqual(end.counts.M, { active: 8, pending: 0, notYet: 0, absent: 0, total: 8 })
  assert.equal(standing(end, 'D-1'), 'absent')
  assert.equal(clock.dayMark(end.ms), 'D\u221223')

  const opening = at(bundle.record.opening)
  assert.equal(opening.pastRecord, true)
  assert.equal(opening.opened, true)
  assert.deepEqual(opening.counts, end.counts)
  assert.deepEqual(opening.estates.tieOut, end.estates.tieOut)
})

test('scrubbing never loses a line, and an act once in force stays in force', () => {
  let lines = 0
  const active = new Set()
  for (let ms = index.begins; ms <= index.opening; ms += HOUR_MS) {
    const state = stateAt(index, ms)
    assert.ok(state.linesSoFar >= lines)
    lines = state.linesSoFar
    for (const act of state.acts) {
      if (active.has(act.id)) assert.equal(act.active, true, `${act.id} at ${new Date(ms).toISOString()}`)
      if (act.active) active.add(act.id)
    }
  }
  assert.equal(lines, bundle.lines.length)
  assert.equal(active.size, 31)
})

test('stepping from line to line visits every dated instant once', () => {
  const seen = []
  let ms = index.begins - DAY_MS
  for (;;) {
    const next = stepMark(index, ms, 1)
    if (next === null) break
    seen.push(next)
    ms = next
  }
  assert.deepEqual(seen, index.marks)
  assert.equal(stepMark(index, index.marks[0], -1), null)
  assert.equal(stepMark(index, index.ends + 1, -1), index.ends)
})

test('the compile reads only listed files and writes nothing', async () => {
  const { manifest, bundle: fresh } = await compileChronicle(REPO)
  assert.deepEqual(manifest.files.map((file) => file.path), bundle.sources.files.map((file) => file.path))
  assert.equal(fresh.cleanRoom, undefined)
  assert.equal(bundle.cleanRoom.status, 'PASS')
  assert.equal(bundle.cleanRoom.checks.every((check) => check.status === 'pass'), true)
})

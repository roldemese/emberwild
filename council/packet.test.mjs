import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { namePartsAfter } from '../chronicle-atlas/redact.mjs'
import { ruleById } from '../rules/rules.mjs'
import {
  HELD_UNTIL_ORDER,
  SlateRefused,
  assemblePacket,
  makeRedactor,
  renderPacket,
  repoRoot,
} from './packet.mjs'

const read = (rel) => readFileSync(join(repoRoot, rel), 'utf8')
const seats = JSON.parse(read('content/seats.json')).seats
const pets = JSON.parse(read('estates/pets.json')).pets.map((pet) => pet.name)
const rulesLines = read('rules/rules.mjs').split('\n')
const sourceAt = rulesLines.findIndex((line) => line.includes("id: 'M-5'")) + 1
const source = `rules/rules.mjs:${sourceAt}`
const blankAt = rulesLines.findIndex((line) => line.trim() === '') + 1

function item(id, extra = {}) {
  return { id, title: `Plain ${id}`, source, ...extra }
}

function codes(slate) {
  try {
    assemblePacket({ slate })
    return []
  } catch (error) {
    assert.equal(error instanceof SlateRefused, true)
    return error.reasons.map((reason) => reason.code)
  }
}

function hash(rel) {
  return createHash('sha256').update(readFileSync(join(repoRoot, rel))).digest('hex')
}

test('the default packet is a numbered reading of the current customs and manners', () => {
  const first = assemblePacket()
  const second = assemblePacket()
  assert.deepEqual(first, second)
  assert.equal(renderPacket(first), renderPacket(second))
  assert.equal(first.leaf, 0)
  assert.equal(first.e0000.chits, 0)
  assert.equal(first.e0000.mark, '🎫')
  assert.equal(first.tieOut.line, '8 + 0 + 134 = 142')
  assert.equal(first.tieOut.active, ruleById('K1').params.foundingLights)
  assert.equal(first.tieOut.charges, ruleById('K1').params.chargesWhileFoundingLit)
  assert.equal(first.tieOut.sum, 142)
  assert.equal(first.calledToOrder, false)
  assert.equal(first.procedure.councilApp, false)
  assert.equal(first.procedure.text, ruleById('M-7').text)
  assert.equal(first.procedure.cap.passedLimit, ruleById('M-5').params.passedLimit)
  assert.equal(first.procedure.bill3.copied, false)
  assert.match(first.procedure.bill3.todo, /^TODO: The gap is closed for Bill 3 §1–§6\./)
  assert.deepEqual(first.gaps.map((gap) => gap.id), ['D-1', 'D-2', 'D-9', 'D-10', 'D-11'])
  for (const gap of first.gaps) assert.equal(gap.text, null)
  assert.equal(first.packet.length, 24)
  assert.deepEqual(first.packet.map((row) => row.n), first.packet.map((_, index) => index + 1))
  assert.deepEqual(first.packet.map((row) => row.id), [
    ...Array.from({ length: 16 }, (_, index) => `C-${index + 1}`),
    ...Array.from({ length: 8 }, (_, index) => `M-${index + 1}`),
  ])
  const c9 = first.packet.find((row) => row.id === 'C-9')
  assert.equal(c9.title, 'Reading packet and changelog')
  assert.match(c9.text, /herald provides/)
  assert.match(c9.source, /^docs\/world\/CUSTOMS\.md:\d+$/)
  for (const row of [...first.packet, ...first.decrees]) {
    const [file, line] = row.source.split(':')
    const cited = read(file).split('\n')[Number(line) - 1]
    assert.equal(Boolean(cited && cited.trim()), true)
  }
  assert.equal(first.changelog.present, false)
  assert.match(first.changelog.note, /CUSTOMS_CHANGELOG\.md/)
  assert.match(first.changelog.entries[0].text, /Correction/)
  assert.equal(first.numbering.file, null)
  assert.match(first.numbering.text, /no separate laws series/)
  assert.equal(first.held.billText, HELD_UNTIL_ORDER)
  assert.equal(first.held.ballots, HELD_UNTIL_ORDER)
  assert.equal(first.held.tallies, HELD_UNTIL_ORDER)
  assert.equal(first.bills, null)
  assert.equal(first.ballots, null)
  assert.equal(first.tallies, null)
  const rendered = renderPacket(first)
  assert.equal((rendered.match(/held until order/g) || []).length, 3)
  assert.match(rendered, /Yesterday's Matters/)
  assert.match(rendered, /Today's Matters/)
  assert.match(rendered, /Tomorrow's Matters/)
  assert.match(rendered, /Passing cap: 5/)
  assert.match(rendered, /The manner does not use these words/)
})

test('the suggestion digest includes every seat and keeps names off the page', () => {
  const founded = read('docs/world/CUSTOMS.md').split('\n').find((line) => line.includes('founded Emberwild'))
  const parts = namePartsAfter(founded, seats.map((seat) => seat.townName).filter(Boolean))
  const herald = seats.find((seat) => seat.office === 'Herald')
  const packet = assemblePacket({
    slate: {
      suggestions: [
        { seat: herald.seat, dropped: '2026-11-24', text: `A note from ${herald.townName}.` },
        { guest: true, dropped: '2026-11-24', text: 'A guest asks for a quieter bell.' },
        { seat: 9, dropped: '2026-11-24', text: `Please do not carry ${pets[0]}.` },
      ],
    },
  })
  assert.equal(packet.suggestions.seats.length, seats.length)
  assert.deepEqual(packet.suggestions.seats.map((seat) => seat.seat), seats.map((seat) => seat.seat))
  assert.equal(packet.suggestions.seats[0].label, 'The Keeper')
  assert.equal(packet.suggestions.seats[1].label, "the Keeper's household estate")
  assert.equal(packet.suggestions.seats[herald.seat - 1].suggestions[0].text.includes(herald.townName), false)
  assert.match(packet.suggestions.seats.find((seat) => seat.seat === herald.seat).suggestions[0].text, /the Herald/)
  assert.equal(packet.suggestions.guests[0].mark, 'guest-sourced')
  assert.match(packet.suggestions.seats.find((seat) => seat.seat === 9).suggestions[0].text, /not carried/)
  const blob = JSON.stringify(packet) + renderPacket(packet)
  for (const part of parts) assert.equal(blob.includes(part), false)
  for (const seat of seats) {
    if (seat.townName) assert.equal(blob.includes(seat.townName), false)
  }
  for (const name of pets) assert.equal(blob.includes(name), false)
  assert.equal(/[^\s@]+@[^\s@]+\.[^\s@]+/.test(blob), false)
  const own = read('council/packet.mjs') + read('council/packet.test.mjs')
  for (const seat of seats) {
    if (seat.townName) assert.equal(own.includes(seat.townName), false)
  }
  for (const name of pets) assert.equal(own.includes(name), false)
  for (const part of parts) assert.equal(own.includes(part), false)
})

test('bill text, ballots, and tallies stay held until the sitting is called to order', () => {
  const slate = {
    yesterday: [item('D-9', { failed: true, text: 'PACKET-CANARY-YESTERDAY' })],
    today: [item('C-19', { text: 'PACKET-CANARY-BILL' }), item('D-10', { title: 'Later decree' })],
    tomorrow: [{ title: 'An idea aired and not numbered', text: 'PACKET-CANARY-IDEA' }],
    ballots: [{ seat: 1, item: 'C-19', mark: 'aye' }],
    tallies: [{ item: 'D-9', ayes: 3, nays: 2 }],
  }
  const held = assemblePacket({ slate })
  const heldBlob = JSON.stringify(held)
  assert.equal(heldBlob.includes('PACKET-CANARY-BILL'), false)
  assert.equal(heldBlob.includes('PACKET-CANARY-YESTERDAY'), false)
  assert.equal(heldBlob.includes('PACKET-CANARY-IDEA'), false)
  assert.equal(held.ballots, null)
  assert.equal(held.tallies, null)
  assert.equal(held.agenda.today.items.map((row) => row.id).join(','), 'D-10,C-19')
  assert.equal(held.agenda.yesterday.items[0].failed, true)
  assert.equal(held.agenda.today.items.some((row) => row.id === 'D-9'), false)
  assert.equal(held.agenda.tomorrow.items[0].id, null)
  assert.match(renderPacket(held), /failed vote, acknowledged/)

  const ordered = assemblePacket({ slate, calledToOrder: true })
  assert.equal(ordered.held, null)
  assert.equal(ordered.calledToOrder, true)
  const orderedBlob = JSON.stringify(ordered)
  assert.equal(orderedBlob.includes('PACKET-CANARY-BILL'), true)
  assert.equal(ordered.ballots[0].mark, 'aye')
  assert.equal(ordered.ballots[0].label, 'The Keeper')
  assert.deepEqual(ordered.tallies[0], { item: 'D-9', ayes: 3, nays: 2 })
  assert.match(renderPacket(ordered), /# Called to order/)
  assert.equal(renderPacket(ordered).includes('held until order'), false)
})

test('a supplied Bill 3 section is not printed as procedure', () => {
  const ordered = assemblePacket({
    calledToOrder: true,
    slate: {
      today: [item('C-19', { text: 'Bill 3 §1 says PACKET-CANARY-BILL3 one voice may pass.' })],
    },
  })
  const blob = JSON.stringify(ordered) + renderPacket(ordered)
  assert.equal(blob.includes('PACKET-CANARY-BILL3'), false)
  assert.equal(blob.includes('one voice may pass'), false)
  assert.match(blob, /TODO: The gap is closed for Bill 3 §1–§6\./)
  assert.equal(ordered.procedure.bill3.copied, false)
})

test('Bill 3 §1 through §6 are applied as council procedure', {
  skip: 'The gap is closed. Bill 3 §1–§6 are in docs/world/CUSTOMS.md. Source: the omnibus draft of 2026-11-23, verified by HISTORY.md l.918 and l.920, and the Nov 28 amendment for §6. This packet still does not apply those sections as procedure.',
}, () => {
  throw new Error('Bill 3 wording is not in the tree.')
})

test('the slate refuses a broken cap and keeps a lawful one', () => {
  const five = ['D-9', 'D-10', 'C-19', 'C-17', 'M-10'].map((id) => item(id))
  assert.deepEqual(codes({ today: five }), [])
  const kept = assemblePacket({ slate: { today: [item('C-19'), item('D-9'), item('M-10')] } })
  assert.deepEqual(kept.agenda.today.items.map((row) => row.id), ['D-9', 'C-19', 'M-10'])

  assert.deepEqual(codes({ today: [...five, item('M-9')] }), ['over-cap'])
  const withSixth = assemblePacket({
    slate: { today: [...five, item('C-18', { sixth: true, title: 'A council sixth' })] },
  })
  assert.equal(withSixth.agenda.today.items.length, 5)
  assert.equal(withSixth.agenda.today.sixth.id, 'C-18')
  assert.match(withSixth.agenda.today.sixth.needs, /4 ayes of 7/)
  assert.deepEqual(codes({ today: [item('C-19', { sixth: true }), item('C-17', { sixth: true })] }), ['extra-sixth'])
  assert.deepEqual(codes({
    today: [item('C-19', {
      omnibus: true,
      sections: [
        { id: 'C-19', title: 'One', source },
        { id: 'M-10', title: 'Other', source },
      ],
    })],
  }), ['mixed-kind'])
  const omnibus = assemblePacket({
    slate: {
      today: [item('C-19', {
        omnibus: true,
        sections: [
          { id: 'C-19', title: 'One', source },
          { id: 'C-20', title: 'Two', source },
          { id: 'C-21', title: 'Three', source },
          { id: 'C-22', title: 'Four', source },
          { id: 'C-23', title: 'Five', source },
          { id: 'C-24', title: 'Six', source },
        ],
      })],
    },
  })
  assert.equal(omnibus.agenda.today.items.length, 1)
  assert.equal(omnibus.agenda.today.items[0].sections.length, 6)
  assert.deepEqual(codes({ today: [{ id: 'C-19', title: 'Plain' }] }), ['missing-source-line'])
  assert.deepEqual(codes({ today: [{ id: 'C-19', title: 'Plain', source: `rules/rules.mjs:${blankAt}` }] }), ['missing-source-line'])
  assert.deepEqual(codes({ today: [{ id: 'C-19', title: 'Plain', source: 'rules/rules.mjs:999999' }] }), ['missing-source-line'])
  assert.deepEqual(codes({ today: [{ id: 'C-19', title: 'Plain', source: '../package.json:1' }] }), ['missing-source-line'])
  assert.deepEqual(codes({ today: [item('L-1')] }), ['bad-number'])
  assert.deepEqual(codes({ today: [item('C-01')] }), ['bad-number'])
  assert.deepEqual(codes({ today: [item('D-0')] }), ['bad-number'])
  assert.deepEqual(codes({ today: [item('C-7')] }), ['number-in-use'])
  assert.deepEqual(codes({ today: [item('D-9', { kind: 'custom' })] }), ['kind-mismatch'])
  assert.deepEqual(codes({ today: five, yesterday: [item('D-11', { failed: true })] }), [])
  assert.deepEqual(codes({ suggestions: [{ guest: true, text: 'A guest note.' }] }), ['undated-suggestion'])
  assert.deepEqual(codes({ suggestions: [{ seat: 999, dropped: '2026-11-24', text: 'Nowhere.' }] }), ['unknown-seat'])
  const watched = ['rules/rules.mjs', 'docs/world/CUSTOMS.md', 'estates/charter/CHARTER_v9.md', 'docs/world/HISTORY.md', 'leaf/mint/pin.json']
  const before = Object.fromEntries(watched.map((rel) => [rel, hash(rel)]))
  assemblePacket({ slate: { today: five, yesterday: [item('D-11', { failed: true })] } })
  for (const rel of watched) assert.equal(hash(rel), before[rel])
})

test('the packet command prints the held packet and refuses a broken slate', () => {
  const script = JSON.parse(read('package.json')).scripts
  assert.equal(script.packet, 'node council/packet.mjs')
  assert.match(script.test, /council\/packet\.test\.mjs/)
  const ok = spawnSync(process.execPath, ['council/packet.mjs'], { cwd: repoRoot, encoding: 'utf8' })
  assert.equal(ok.status, 0)
  assert.match(ok.stdout, /Leaf: 0/)
  assert.match(ok.stdout, /E-0000: 0🎫/)
  assert.match(ok.stdout, /Tie-out: 8 \+ 0 \+ 134 = 142/)
  assert.match(ok.stdout, /held until order/)
  assert.equal(ok.stdout.includes('PACKET-CANARY-BILL'), false)
  const bad = spawnSync(process.execPath, ['council/packet.mjs', '--nope'], { cwd: repoRoot, encoding: 'utf8' })
  assert.equal(bad.status, 2)
  const dir = mkdtempSync(join(tmpdir(), 'emberwild-packet-'))
  const slatePath = join(dir, 'slate.json')
  writeFileSync(slatePath, JSON.stringify({
    today: [item('D-9'), item('D-10'), item('C-19'), item('C-17'), item('M-10'), item('M-9')],
  }))
  const refused = spawnSync(process.execPath, ['council/packet.mjs', '--slate', slatePath], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  assert.equal(refused.status, 1)
  assert.equal(refused.stdout, '')
  assert.match(refused.stderr, /over-cap/)
  writeFileSync(slatePath, JSON.stringify({
    calledToOrder: true,
    today: [item('D-9', { text: 'PACKET-CANARY-BILL' })],
  }))
  const ordered = spawnSync(process.execPath, ['council/packet.mjs', '--json', '--slate', slatePath], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  assert.equal(ordered.status, 0)
  assert.equal(ordered.stdout.includes('PACKET-CANARY-BILL'), true)
  assert.equal(ordered.stdout.includes(HELD_UNTIL_ORDER), false)
})

test('a format character cannot hide a roll name in a packet quote', () => {
  const seat = seats.find((row) => typeof row.townName === 'string' && row.townName.trim())
  const name = seat.townName.trim()
  const redact = makeRedactor({ beings: [{ name, label: 'the Keeper' }], pets: [] }, '')
  const hidden = `${name.slice(0, 1)}\u200b${name.slice(1)}`
  const out = redact(`Hello ${hidden} today.`)
  assert.equal(out.includes(name), false)
  assert.equal(out.includes('\u200b'), false)
  assert.match(out, /the Keeper/)
})

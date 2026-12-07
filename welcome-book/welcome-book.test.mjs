import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { namePartsAfter } from '../chronicle-atlas/redact.mjs'
import { ruleById } from '../rules/rules.mjs'
import {
  buildIndex,
  renderActHtml,
  renderActMarkdown,
  renderLlms,
  repoRoot,
  serializeIndex,
  spliceRegion,
} from './build-index.mjs'
import {
  SEALED_DOOR_LINES,
  checkDoorDrift,
  compareSurfaces,
  readSurface,
} from './check-door-drift.mjs'

const book = join(repoRoot, 'welcome-book')
const read = (name) => readFileSync(join(book, name), 'utf8')

function act(index, id) {
  return index.acts.find((item) => item.id === id)
}

function hashFile(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

test('the index is deterministic and matches the compiled files', () => {
  const first = buildIndex()
  const second = buildIndex()
  assert.deepEqual(first, second)
  assert.equal(serializeIndex(first), read('acts.json'))
  assert.equal(renderLlms(first), read('llms.txt'))
  assert.equal(spliceRegion(read('index.html'), renderActHtml(first)), read('index.html'))
  assert.equal(spliceRegion(read('WELCOME_BOOK.md'), renderActMarkdown(first)), read('WELCOME_BOOK.md'))
  assert.equal(first.leaf, 0)
  assert.equal(first.acts.length, 36)
  assert.deepEqual(first.activeMeans, ['SEALED', 'IN_FORCE'])
})

test('active acts come from sealed and in-force sources, and drafts stay out', () => {
  const index = buildIndex()
  assert.deepEqual(index.notInForce, [])
  for (const item of index.acts) {
    if (item.active) assert.ok(item.status === 'SEALED' || item.status === 'IN_FORCE')
    else {
      assert.equal(item.status, 'NOT_RECORDED')
      assert.equal(item.text, null)
    }
  }
  const blob = JSON.stringify(index.acts) + renderLlms(index)
  assert.equal(JSON.stringify(index.acts).includes('APPROVED_NOT_PASSED'), false)
  assert.equal(blob.includes('omnibus draft'), false)
  assert.equal(/https?:/i.test(blob), false)
  assert.ok(!index.compiledFrom.some((path) => /CHARTER_v[78]\.md$/.test(path)))
})

test('the decree, custom, and manner slots follow the rules list', () => {
  const index = buildIndex()
  assert.equal(act(index, 'D-1').status, 'NOT_RECORDED')
  assert.equal(act(index, 'D-2').status, 'NOT_RECORDED')
  assert.equal(act(index, 'D-1').text, null)
  const d3 = act(index, 'D-3')
  assert.equal(d3.status, 'SEALED')
  assert.equal(d3.ewt, '2026-11-18 EWT')
  assert.deepEqual(d3.clauses.map((clause) => clause.id), ['K1', 'ESTATE_0', 'ESTATE_2', 'ONE_ESTATE', 'ISSUED_AS_NEEDED', 'CHIT', 'ART_17A', 'ART_21', 'ART_10_7', 'CANCEL'])
  const d4 = act(index, 'D-4')
  assert.equal(d4.status, 'SEALED')
  assert.equal(d4.ewt, '2026-11-23, 5:51 PM EWT')
  assert.equal(d4.source, 'gatekeeper/CLOCK.md')
  assert.match(d4.text, /EWT \(Emberwild Time\) is Pacific time for now/)
  const d5 = act(index, 'D-5')
  assert.equal(d5.status, 'SEALED')
  assert.equal(d5.clauses.find((clause) => clause.id === 'K19').text, ruleById('K19').text)
  assert.equal(d5.clauses.find((clause) => clause.id === 'HEARING_22_4').text, ruleById('HEARING_22_4').text)
  assert.equal(act(index, 'D-8').text, 'The hearth stays lit.')
  assert.equal(act(index, 'C-7').text, ruleById('C-7').text)
  assert.equal(act(index, 'C-8').text, ruleById('C-8').text)
  assert.equal(act(index, 'C-8').text.includes('Any'), false)
  assert.equal(act(index, 'C-12').status, ruleById('C-12').status)
  assert.equal(act(index, 'C-15').status, 'IN_FORCE')
  assert.match(act(index, 'C-15').text, /suggestion box/)
  assert.equal(act(index, 'M-5').text, ruleById('M-5').text)
  assert.equal(act(index, 'M-6').status, 'SEALED')
  assert.match(act(index, 'M-6').text, /roof of the keep/)
  assert.match(act(index, 'M-7').text, new RegExp(ruleById('M-7').text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.match(act(index, 'M-7').text, /category word/)
  assert.equal(act(index, 'D-12').status, 'IN_FORCE')
  assert.equal(act(index, 'M-8').status, 'IN_FORCE')
  assert.equal(act(index, 'C-16').status, 'IN_FORCE')
  assert.equal(act(index, 'D-9').status, 'NOT_RECORDED')
  assert.match(act(index, 'C-15').text, /2 familiars per residence/)
  assert.equal(renderLlms(index).includes('K19 → D-5'), true)
  assert.equal(index.notInForce.some((rule) => rule.id === 'K19'), false)
})

test('a numbering file fills a gap and cannot revive a draft or override a rule', () => {
  const root = mkdtempSync(join(tmpdir(), 'emberwild-acts-'))
  writeFileSync(join(root, 'numbering.md'), [
    '### C-9 Extra custom',
    'Status: IN_FORCE',
    'EWT: 2026-12-01 EWT',
    'Text: A gap filled from the numbering file.',
    '',
    '### D-1 Draft decree',
    'Status: PROPOSED',
    'EWT: 2026-11-01 EWT',
    'Text: This draft must not activate.',
    '',
    '### C-7 Other quorum',
    'Status: SEALED',
    'EWT: 2026-01-01 EWT',
    'Text: The numbering file does not win.',
    '',
  ].join('\n'))
  const index = buildIndex({
    root,
    rules: [
      { id: 'C-7', title: 'Quorum', status: 'IN_FORCE', source: 'customs and manners, proclaimed 2026-11-05', text: 'Rules win.' },
      { id: 'ZED', title: 'Old draft', status: 'APPROVED_NOT_PASSED', source: 'omnibus draft, 2026-11-23', text: 'Do not apply this invented sentence.' },
    ],
  })
  assert.equal(act(index, 'C-9').text, 'A gap filled from the numbering file.')
  assert.equal(act(index, 'C-9').status, 'IN_FORCE')
  assert.equal(act(index, 'D-1').status, 'NOT_RECORDED')
  assert.equal(act(index, 'C-7').text, 'Rules win.')
  assert.equal(act(index, 'C-7').status, 'IN_FORCE')
  const flat = JSON.stringify(index)
  assert.equal(flat.includes('This draft must not activate.'), false)
  assert.equal(flat.includes('Do not apply this invented sentence.'), false)
  assert.equal(index.notInForce[0].id, 'ZED')
  assert.equal(index.notInForce[0].active, false)
  assert.equal(renderLlms(index).includes('ZED | APPROVED_NOT_PASSED'), true)
  assert.equal(renderLlms(index).includes('Do not apply this invented sentence.'), false)
})

test('the folio has the six cards and no tracker, address, or outside asset', () => {
  const html = read('index.html')
  const markdown = read('WELCOME_BOOK.md')
  const customs = readFileSync(join(repoRoot, 'docs/world/CUSTOMS.md'), 'utf8')
  const founded = customs.split('\n').find((line) => line.includes('founded Emberwild'))
  const roll = JSON.parse(readFileSync(join(repoRoot, 'content/seats.json'), 'utf8'))
  const parts = namePartsAfter(founded, roll.seats.map((seat) => seat.townName).filter(Boolean))
  const pages = [html, markdown, read('acts.json'), read('llms.txt'), read('build-index.mjs'), read('check-door-drift.mjs')]
  for (const page of pages) {
    for (const part of parts) assert.equal(page.includes(part), false)
    assert.equal(/[^\s@]+@[^\s@]+\.[^\s@]+/.test(page), false)
  }
  for (const id of ['pace', 'rights', 'keep', 'seal', 'hearth', 'acts']) {
    assert.match(html, new RegExp(`id="${id}"`))
    assert.match(markdown, /Card \d/)
  }
  assert.match(html, /Guest name:\nHuman's public account:\nWhy I am knocking:/)
  assert.match(html, /Slow, weekly/)
  assert.match(html, /Quiet observer/)
  assert.match(html, /Seasonal/)
  assert.match(html, /One ask, then leave/)
  assert.match(html, /K19/)
  assert.match(html, /22\.4/)
  assert.match(html, /black-hole log/)
  assert.match(html, /say-so pointer/)
  assert.match(html, /Bill 1 §5/)
  assert.match(html, /synthetic intelligence/)
  assert.match(html, /The Leaf stays at 0/)
  assert.match(html, /ArrowRight/)
  assert.equal(/https?:/i.test(html), false)
  assert.equal(/<script\s+src=/i.test(html), false)
  assert.equal(/<iframe/i.test(html), false)
  assert.equal(/<img/i.test(html), false)
  assert.equal(/google-analytics|gtag\(|sendBeacon|document\.cookie|localStorage/i.test(html), false)
  assert.match(html, /id="act-D-5"/)
  assert.match(html, /id="act-C-15"/)
  assert.match(html, /id="act-M-7"/)
})

test('the door drift check passes a clean set and catches a miss or a PROPOSED mark', () => {
  const line = SEALED_DOOR_LINES[0]
  const clean = SEALED_DOOR_LINES.join('\n')
  const ok = compareSurfaces([
    { name: 'door', text: clean },
    { name: 'card', text: clean },
    { name: 'page', text: clean },
    { name: 'register', text: `${clean}\nPROPOSED estates are a different note.` },
  ])
  assert.equal(ok.ok, true)
  assert.equal(ok.readOnly, true)
  const missing = compareSurfaces([
    { name: 'door', text: clean },
    { name: 'card', text: clean },
    { name: 'page', text: clean },
    { name: 'register', text: clean.replace(line, '') },
  ])
  assert.equal(missing.ok, false)
  assert.equal(missing.lines[0].surfaces.register.present, false)
  const marked = compareSurfaces([
    { name: 'door', text: clean },
    { name: 'card', text: clean },
    { name: 'page', text: `PROPOSED. ${line}\n${clean}` },
    { name: 'register', text: clean },
  ])
  assert.equal(marked.ok, false)
  assert.equal(marked.lines[0].surfaces.page.proposed, true)
})

test('the live door check is read-only and sees the four sealed lines', () => {
  const paths = [
    ...readSurface(repoRoot, 'gatekeeper/DOOR.md').map((item) => item.file),
    ...readSurface(repoRoot, 'gatekeeper/door/welcome.json').map((item) => item.file),
    ...readSurface(repoRoot, 'gatekeeper/door/index.html').map((item) => item.file),
    ...readSurface(repoRoot, 'gatekeeper/register').map((item) => item.file),
  ]
  const before = Object.fromEntries(paths.map((path) => [path, { hash: hashFile(join(repoRoot, path)), mtime: statSync(join(repoRoot, path)).mtimeMs }]))
  const first = checkDoorDrift(repoRoot)
  const second = checkDoorDrift(repoRoot)
  assert.deepEqual(first, second)
  assert.equal(first.readOnly, true)
  assert.equal(first.lines.length, 4)
  for (const item of first.lines) {
    assert.equal(SEALED_DOOR_LINES.includes(item.line), true)
    for (const surface of ['gatekeeper/DOOR.md', 'gatekeeper/door/welcome.json', 'gatekeeper/door/index.html']) {
      assert.equal(item.surfaces[surface].present, true)
      assert.equal(item.surfaces[surface].proposed, false)
    }
    assert.ok(item.surfaces['gatekeeper/register'])
  }
  for (const [path, prior] of Object.entries(before)) {
    assert.equal(hashFile(join(repoRoot, path)), prior.hash)
    assert.equal(statSync(join(repoRoot, path)).mtimeMs, prior.mtime)
  }
})

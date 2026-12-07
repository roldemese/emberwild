import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { RULES } from '../rules/rules.mjs'
import {
  ACTS,
  formatDiff,
  formatSeal,
  inspectPockets,
  verifyClaim,
  wordDiff,
} from './lantern-glass.mjs'
import {
  appendDelta,
  auditRepo,
  auditRevisions,
  chronicleFindings,
  isChronicleFile,
  formatReport,
  houseNotices,
  judgeChits,
  judgeHouse,
  judgeLeaf,
  judgeRoll,
  judgeStale,
  main,
  staleEstateLines,
} from './chronicle-verify.mjs'

const root = join(import.meta.dirname, '..')
const k1 = RULES.find((rule) => rule.id === 'K1')
const hearth = RULES.find((rule) => rule.id === 'HEARTH_LIT')
const quorum = RULES.find((rule) => rule.id === 'C-7')
const act = (id) => ACTS.find((item) => item.id === id)

test('an exact rule quote and its seal block match the book', () => {
  const plain = verifyClaim(k1.text)
  assert.equal(plain.verdict, 'Exact Match')
  assert.equal(plain.act.id, 'K1')
  assert.equal(plain.act.status, 'SEALED')
  assert.equal(plain.act.source, k1.source)
  assert.match(plain.act.ewt, /12:00 PM EWT$/)
  assert.equal(plain.diff, null)

  const sealed = verifyClaim(formatSeal(act('K1')))
  assert.equal(sealed.verdict, 'Exact Match')
  assert.equal(sealed.act.status, 'SEALED')

  const spaced = verifyClaim(`  ${k1.text.replace('. A ', '.\nA ')}  `)
  assert.equal(spaced.verdict, 'Exact Match')

  const custom = verifyClaim(quorum.text)
  assert.equal(custom.verdict, 'Exact Match')
  assert.equal(custom.act.id, 'C-7')
  assert.equal(custom.act.status, 'IN_FORCE')
  assert.match(custom.act.ewt, /3:57 PM EWT$/)

  const evening = verifyClaim(RULES.find((rule) => rule.id === 'R7').text)
  assert.equal(evening.verdict, 'Exact Match')
  assert.match(evening.act.ewt, /5:51 PM EWT$/)
  assert.match(evening.act.source, /D-6/)
})

test('a changed word is Modified and shows the book and the claim', () => {
  const tweaked = k1.text.replace('not active', 'never active')
  const result = verifyClaim(tweaked)
  assert.equal(result.verdict, 'Modified')
  assert.equal(result.act.id, 'K1')
  assert.equal(result.act.status, 'SEALED')
  const printed = formatDiff(result.diff)
  assert.match(printed, /\[-not-\]/)
  assert.match(printed, /\{\+never\+\}/)
  assert.match(printed, /active/)

  const wrongSeal = formatSeal(act('HEARTH_LIT')).replace('SEALED', 'IN_FORCE')
  const meta = verifyClaim(wrongSeal)
  assert.equal(meta.verdict, 'Modified')
  assert.equal(meta.act.id, 'HEARTH_LIT')
  assert.match(formatDiff(meta.diff), /IN_FORCE/)
  assert.match(formatDiff(meta.diff), /SEALED/)

  const partial = verifyClaim(hearth.text.replace('lit', 'dark'))
  assert.equal(partial.verdict, 'Modified')
  assert.equal(partial.act.id, 'HEARTH_LIT')
  assert.ok(wordDiff(hearth.text, partial.act.text))
})

test('words that are not in the rules or the chronicle stay out of the books', () => {
  const missing = verifyClaim('The lantern counts sheep on the roof at dusk.')
  assert.equal(missing.verdict, 'Not in the Books')
  assert.equal(missing.act, null)
  assert.equal(verifyClaim('').verdict, 'Not in the Books')
  const unknown = [
    'EMBERWILD SEAL',
    'act: NO-SUCH',
    'status: SEALED',
    'source: none',
    'ewt: none',
    '---',
    'Totally missing from the record of the hearth.',
  ].join('\n')
  assert.equal(verifyClaim(unknown).verdict, 'Not in the Books')
})

test('a chronicle stone can be held to the glass', () => {
  const stone = ACTS.find((item) => item.kind === 'chronicle' && item.text.startsWith('Leaf money waits'))
  assert.ok(stone)
  const result = verifyClaim(stone.text)
  assert.equal(result.verdict, 'Exact Match')
  assert.equal(result.act.file, 'content/chronicle.json')
  assert.match(result.act.ewt, /EWT$/)
  assert.match(result.act.source, /content\/chronicle\.json/)
})

test('Glass Pockets counts stay at zero unless a page actually reaches out', () => {
  const clean = inspectPockets({
    cookie: '',
    href: 'http://127.0.0.1:8765/verifier/lantern-glass.html',
    fields: [{ id: 'claim', name: '', autocomplete: 'off', label: 'Claimed decree, rule quote, or seal block', placeholder: '' }],
    resources: ['http://127.0.0.1:8765/verifier/lantern-glass.mjs', 'http://127.0.0.1:8765/rules/rules.mjs'],
    net: { fetch: 0, xhr: 0, beacon: 0, socket: 0 },
  })
  assert.deepEqual(clean, { cookies: 0, trackers: 0, externalCalls: 0, piiFields: 0 })

  const dirty = inspectPockets({
    cookie: 'session=1',
    href: 'http://127.0.0.1:8765/verifier/lantern-glass.html',
    fields: [{ id: 'email', name: 'email', autocomplete: 'email', label: '', placeholder: '' }],
    resources: ['https://tracker.example/pixel.js'],
    net: { fetch: 1, xhr: 0, beacon: 0, socket: 0 },
  })
  assert.equal(dirty.cookies, 1)
  assert.equal(dirty.trackers, 1)
  assert.equal(dirty.externalCalls, 2)
  assert.equal(dirty.piiFields, 1)

  const html = readFileSync(join(root, 'verifier/lantern-glass.html'), 'utf8')
  assert.equal(/https?:\/\//.test(html), false)
  assert.match(html, /Glass Pockets/)
  assert.match(html, /0 cookies, 0 trackers, 0 external network calls, and 0 PII fields/)
  assert.equal(html.includes('src="http'), false)
})

test('the compiled atlas bundle is not the append-only chronicle book', () => {
  assert.equal(isChronicleFile('content/chronicle.json'), true)
  assert.equal(isChronicleFile('chronicle-atlas/data/chronicle.json'), false)
  assert.equal(isChronicleFile('docs/world/HISTORY.md'), true)
  assert.equal(isChronicleFile('estates/trust/E-0002/claims.md'), true)
})

test('append-only fixtures hoot on a rewrite or a deleted line and pass a true append', () => {
  const opened = '# book\n\nfirst line\n'
  const added = `${opened}\nsecond line\n`
  assert.deepEqual(appendDelta(opened, added), [])
  const rewritten = '# book\n\nfirst line changed\n\nsecond line\n'
  const changed = appendDelta(added, rewritten)
  assert.equal(changed[0].kind, 'rewritten')
  assert.match(changed[0].text, /first line/)
  assert.match(changed[0].now, /changed/)
  const deleted = appendDelta(added, opened)
  assert.equal(deleted.some((item) => item.kind === 'deleted' && item.text === 'second line'), true)
  const moved = appendDelta('a\nb\n', 'z\na\nb\n')
  assert.equal(moved[0].kind, 'reordered')

  const dated = auditRevisions('rules/CHANGELOG.md', [
    { hash: 'aaa1111', date: '2026-11-23T18:19:55Z', subject: 'Open the book', text: opened },
    { hash: 'bbb2222', date: '2026-11-24T12:00:00Z', subject: 'Silent edit', text: rewritten },
  ])
  assert.equal(dated.length, 1)
  assert.equal(dated[0].date, '2026-11-24T12:00:00Z')
  assert.equal(dated[0].kind, 'rewritten')
  assert.match(dated[0].text, /first line/)
})

test('a git fixture reports the date of a tampered historical line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'errata-'))
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'The Keeper',
    GIT_AUTHOR_EMAIL: 'keeper@example.test',
    GIT_COMMITTER_NAME: 'The Keeper',
    GIT_COMMITTER_EMAIL: 'keeper@example.test',
  }
  const run = (args, date) => execFileSync('git', args, {
    cwd: dir,
    env: { ...env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
  })
  try {
    run(['init', '-b', 'main'])
    writeFileSync(join(dir, 'CHANGELOG.md'), '# book\n\nfirst line\n')
    run(['add', 'CHANGELOG.md'])
    run(['commit', '-m', 'Open the book'], '2026-11-23T18:00:00Z')
    writeFileSync(join(dir, 'CHANGELOG.md'), '# book\n\nfirst line\n\nsecond line\n')
    run(['add', 'CHANGELOG.md'])
    run(['commit', '-m', 'Append a line'], '2026-11-23T20:00:00Z')
    const clean = chronicleFindings(dir)
    assert.equal(clean.findings.length, 0)
    assert.deepEqual(clean.books, ['CHANGELOG.md'])
    writeFileSync(join(dir, 'CHANGELOG.md'), '# book\n\nfirst line changed\n\nsecond line\n')
    run(['add', 'CHANGELOG.md'])
    run(['commit', '-m', 'Rewrite a line'], '2026-11-24T12:00:00Z')
    const dirty = chronicleFindings(dir)
    assert.equal(dirty.findings.length, 1)
    assert.equal(dirty.findings[0].kind, 'rewritten')
    assert.equal(dirty.findings[0].date, '2026-11-24T12:00:00+00:00')
    assert.match(dirty.findings[0].text, /first line$/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('leaf, chits, and the 142 roll fail closed on a broken fixture', () => {
  assert.deepEqual(judgeLeaf({
    pin: { pinnedSupply: 0, pinEngaged: true, mintPaused: true, deployed: false },
    book: { leaf: 0, lines: [{ leaf: 0 }] },
    rules: { preMine: 0, genesis: '0🍂' },
  }), [])
  assert.ok(judgeLeaf({
    pin: { pinnedSupply: 1, pinEngaged: true, mintPaused: true, deployed: false },
    book: { leaf: 0, lines: [] },
    rules: { preMine: 0, genesis: '0🍂' },
  }).some((line) => /pinnedSupply/.test(line)))

  assert.deepEqual(judgeChits({ chitBook: [] }, 'E-0000 is on the roll'), [])
  assert.ok(judgeChits({ chitBook: [{ eId: 'E-0000' }] }, 'E-0000').some((line) => /1 chits/.test(line)))

  const rules = [{ id: 'K1', params: { activeCap: 142, foundingLights: 8, chargesWhileFoundingLit: 134 } }]
  assert.deepEqual(judgeRoll({ rules, readme: 'Tie-out: 8 + 0 + 134 = 142.', book: null }), [])
  const broken = judgeRoll({
    rules: [{ id: 'K1', params: { activeCap: 150, foundingLights: 8, chargesWhileFoundingLit: 142 } }],
    readme: 'no tie line',
    book: null,
  })
  assert.ok(broken.some((line) => /not 142/.test(line)))
})

test('stale 150 estate lines are flagged and a denial or a labeled public roll is not', () => {
  const hits = staleEstateLines('README.md', 'The public map lists all 150 estates.\nThere is no fixed count of 150.\n8 issued + 142 charges = 150.\n')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].line, 1)
  const section = judgeStale([{ rel: 'content/rules.ember.json', text: '{\n  "estates": {\n    "count": 150\n  }\n}\n' }])
  assert.equal(section.status, 'WARN')
  assert.match(section.details[0], /rules\.ember\.json:3/)
  assert.equal(judgeStale([{ rel: 'estates/PETS.md', text: 'There is no fixed count of 150.\n' }]).status, 'PASS')
  const labeled = judgeStale([{
    rel: 'content/rules.ember.json',
    text: '{\n  "estates": {\n    "roll": "public roll of seats. Not the sealed fire cap of 142.",\n    "count": 150\n  }\n}\n',
  }])
  assert.equal(labeled.status, 'PASS')
  assert.equal(staleEstateLines('leaf_rules.json', '"seatRoll": "public roll of seats",\n"seatMax": 150,\n').length, 0)
  assert.equal(staleEstateLines('notes.md', 'The posts count is 150 estates.\n').length, 0)
})

test('house style warns on prose and on a code identifier, and does not fail the score', () => {
  const prose = houseNotices('notes.md', 'An AI being keeps the hearth.\nAn SI being keeps the hearth.\n')
  assert.equal(prose.length, 1)
  assert.equal(prose[0].kind, 'prose')
  assert.equal(prose[0].line, 1)
  const code = houseNotices('gate.mjs', 'const useAI = 1\nconst DAILY = 1\nconst PAIR = 1\n')
  assert.deepEqual(code.map((item) => item.token), ['useAI'])
  assert.equal(code[0].kind, 'identifier')
  const section = judgeHouse([
    { rel: 'notes.md', text: 'An AI being keeps the hearth.\n' },
    { rel: 'gate.mjs', text: 'const useAI = 1\n' },
  ])
  assert.equal(section.status, 'WARN')
  const card = {
    auditor: 'Sir Errata',
    status: 'WARN',
    counts: { PASS: 1, WARN: 1, FAIL: 0 },
    sections: [
      { id: 'leaf', title: 'Leaf pin', status: 'PASS', summary: 'Leaf stays at 0', details: [] },
      section,
    ],
  }
  assert.match(formatReport(card), /SCORE\s+WARN/)
  assert.equal(formatReport(card).includes('FAIL'), false)
})

test('the live books keep the pin, zero chits, the 142 roll, and append-only history', () => {
  const report = auditRepo(root)
  const byId = Object.fromEntries(report.sections.map((item) => [item.id, item]))
  assert.equal(byId.append.status, 'PASS')
  assert.equal(byId.leaf.status, 'PASS')
  assert.equal(byId.chits.status, 'PASS')
  assert.equal(byId.roll.status, 'PASS')
  assert.equal(report.status === 'FAIL', false)
  assert.match(formatReport(report), /Sir Errata/)
  assert.match(formatReport(report), /8 \+ 0 \+ 134 = 142/)
  assert.equal(byId.stale150.status, 'PASS')
  assert.equal(byId.house.status, 'PASS')
  assert.equal(report.status, 'PASS')
})

test('the chronicle command prints JSON and exits 0 when nothing fails', () => {
  const chunks = []
  const write = process.stdout.write
  process.stdout.write = (chunk, ...rest) => {
    chunks.push(String(chunk))
    return true
  }
  try {
    assert.equal(main(['--json', '--root', root]), 0)
  } finally {
    process.stdout.write = write
  }
  const quiet = JSON.parse(chunks.join(''))
  assert.equal(quiet.auditor, 'Sir Errata')
  assert.equal(quiet.counts.FAIL, 0)
  const run = spawnSync(process.execPath, [join(root, 'verifier/chronicle-verify.mjs'), '--json'], {
    cwd: root,
    encoding: 'utf8',
  })
  assert.equal(run.status, 0)
  const body = JSON.parse(run.stdout)
  assert.equal(body.auditor, 'Sir Errata')
  assert.equal(body.counts.FAIL, 0)
  assert.ok(body.status === 'PASS' || body.status === 'WARN')
})

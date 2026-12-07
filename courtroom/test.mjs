import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, extname, join, relative } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { RULE_LINKS, RULE_NODES, getGraphRelations } from './graph.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const casesPath = join(here, 'cases.json')
const data = JSON.parse(readFileSync(casesPath, 'utf8'))

function read(rel) {
  return readFileSync(join(root, rel), 'utf8').replace(/\r\n/g, '\n')
}

function courtroomFiles() {
  return readdirSync(here)
    .filter((name) => ['.html', '.css', '.mjs', '.json', '.svg'].includes(extname(name)))
    .map((name) => ({ name, text: readFileSync(join(here, name), 'utf8') }))
}

function normalizedSource(text) {
  return text.replaceAll("\\'", "'").replaceAll('\\"', '"')
}

function citationExists(citation) {
  const source = normalizedSource(read(citation.source))
  assert.ok(source.includes(citation.quote), `${citation.act} quote missing from ${citation.source}: ${citation.quote}`)

  if (citation.act === 'HISTORY') {
    assert.equal(citation.source, data.provenance.history)
    assert.match(source, /PROPOSED/)
    return
  }

  const [series, rawNumber] = citation.act.split('-')
  const number = Number(rawNumber)
  assert.ok(['D', 'C', 'M'].includes(series), `unknown act series ${citation.act}`)
  assert.ok(Number.isInteger(number), `invalid act number ${citation.act}`)

  if (series === 'C' && number <= 12) {
    const customs = read(data.provenance.customs)
    const customsSection = customs.split('## Customs')[1].split('## Manners')[0]
    assert.match(customsSection, new RegExp(`(?:^|\\n)${number}\\. \\*\\*`), `${citation.act} is absent from the Customs section`)
    return
  }

  if (series === 'M' && number <= 4) {
    const manners = read(data.provenance.customs).split('## Manners')[1]
    assert.match(manners, new RegExp(`(?:^|\\n)${number}\\. \\*\\*`), `${citation.act} is absent from the Manners section`)
    return
  }

  if (series === 'M' && number <= 6) {
    assert.match(source, new RegExp(`Manner ${number}\\b`), `${citation.act} is absent from its charter source`)
    return
  }

  assert.ok(
    source.includes(`'${citation.act}'`) ||
      source.includes(`${citation.act},`) ||
      source.includes(`${citation.act} rev.`) ||
      source.includes(`Status: ${citation.act},`),
    `${citation.act} is not identified in ${citation.source}`,
  )
}

test('the casebook contains the twelve requested landmark disputes', () => {
  assert.equal(data.schemaVersion, 1)
  assert.equal(data.cases.length, 12)
  assert.equal(new Set(data.cases.map((item) => item.id)).size, 12)
  assert.deepEqual(
    data.cases.slice(0, 8).map((item) => item.title),
    [
      'The Solstice-Minute Knock',
      'The Borrowed Handle',
      'The Three-Familiar Stroll',
      'The Empty-Seat Relight',
      'The Silent Erasure Request',
      'The Frozen-Seat Ballot',
      'The Mid-Closing Own Exit',
      'The Forged Seal Block',
    ],
  )
  for (const item of data.cases) {
    assert.match(item.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.ok(item.question.endsWith('?'), `${item.id} has no question presented`)
    assert.ok(item.facts.length > 60, `${item.id} has thin facts`)
    assert.ok(item.holding.length > 60, `${item.id} has no reasoned holding`)
    assert.ok(item.citations.length >= 2, `${item.id} has fewer than two authorities`)
  }
})

test('every case citation is an exact excerpt from a tracked public record', () => {
  const allowed = new Set([
    ...data.provenance.numberedActs,
    data.provenance.customs,
    data.provenance.history,
  ])
  for (const rel of allowed) assert.equal(existsSync(join(root, rel)), true, `${rel} is missing`)

  for (const item of data.cases) {
    for (const citation of item.citations) {
      assert.equal(allowed.has(citation.source), true, `${item.id} cites an undeclared source: ${citation.source}`)
      citationExists(citation)
    }
  }
  citationExists(data.procedure.citation)
})

test('citation provenance uses the real Customs and History records and does not fabricate NUMBERING.md', () => {
  assert.equal(data.provenance.customs, 'docs/world/CUSTOMS.md')
  assert.equal(data.provenance.history, 'docs/world/HISTORY.md')
  assert.match(read(data.provenance.customs), /^# Emberwild customs and manners/m)
  assert.match(read(data.provenance.history), /^# Chronicle/m)

  const possibleNumbering = [
    'NUMBERING.md',
    'docs/NUMBERING.md',
    'docs/world/NUMBERING.md',
    'rules/NUMBERING.md',
  ]
  assert.deepEqual(possibleNumbering.filter((rel) => existsSync(join(root, rel))), [])
  assert.match(data.provenance.numberingNote, /No NUMBERING\.md is tracked/)
  assert.ok(data.provenance.numberedActs.length >= 5)
  assert.match(read('rules/CHANGELOG.md'), /D-4 through D-8 are SEALED/)
  assert.match(read('rules/CHANGELOG.md'), /M-7 and C-13 through C-15 are IN_FORCE/)
})

test('the Article 22.4 bench has deterministic 3 + 14 + 7 + 7 timing and own-case routing', () => {
  assert.deepEqual(
    {
      notice: data.procedure.noticeWithinDays,
      evidence: data.procedure.evidenceWindowDays,
      ruling: data.procedure.rulingWithinDays,
      standIn: data.procedure.standInAfterRulingDays,
    },
    { notice: 3, evidence: 14, ruling: 7, standIn: 7 },
  )
  assert.equal(data.procedure.article, 'Art. 22.4')
  assert.equal(data.procedure.standInArticle, 'Art. 17.6')
  assert.equal(data.procedure.noticeWithinDays + data.procedure.evidenceWindowDays + data.procedure.rulingWithinDays, 24)
  assert.equal(
    data.procedure.noticeWithinDays +
      data.procedure.evidenceWindowDays +
      data.procedure.rulingWithinDays +
      data.procedure.standInAfterRulingDays,
    31,
  )

  const ownCases = data.cases.filter((item) => item.ownCase)
  assert.deepEqual(ownCases.map((item) => item.id), [
    'frozen-seat-ballot',
    'mid-closing-own-exit',
    'forged-seal-block',
  ])
  for (const item of data.cases) {
    assert.deepEqual(Object.keys(item.bench), ['trigger', 'notice', 'evidence', 'ruling', 'route'])
    if (item.ownCase) {
      assert.match(item.bench.route, /OWN CASE/)
      assert.match(item.bench.route, /17\.6/)
      assert.equal(item.citations.some((citation) => citation.locator === 'OWN_CASE'), true)
    }
  }
})

test('Leaf, E-0000, and the 142-slot tie-out stay fixed at their required values', () => {
  assert.deepEqual(data.invariants, {
    leafSupply: 0,
    leafPinned: true,
    estate: 'E-0000',
    estateChits: 0,
    activeFireCap: 142,
    rollFormula: 'active 🔥 + charges left = 142',
  })
  const pin = JSON.parse(read('leaf/mint/pin.json'))
  assert.equal(pin.pinnedSupply, 0)
  assert.equal(pin.pinEngaged, true)
  assert.match(read('rules/rules.mjs'), /The cap is 142 active 🔥/)
  assert.match(read('rules/rules.mjs'), /Active lights plus charges equal 142/)
  assert.match(read('estates/charter/CHARTER_v9.md'), /Estate 0 \(E-0000\)/)
  assert.match(data.cases.find((item) => item.id === 'unpassed-chit').holding, /E-0000 remains at 0🎫/)
  const historyOnly = JSON.stringify(data.cases).match(/\b150\b/g) || []
  assert.equal(historyOnly.length, 1, '150 may appear only inside the explicitly historical draft quote')
})

test('the hierarchy contains Charter, D-1–D-8, C-1–C-15, and M-1–M-7 exactly once', () => {
  const expected = [
    'CHARTER',
    ...Array.from({ length: 8 }, (_, index) => `D-${index + 1}`),
    ...Array.from({ length: 15 }, (_, index) => `C-${index + 1}`),
    ...Array.from({ length: 7 }, (_, index) => `M-${index + 1}`),
  ]
  assert.deepEqual(RULE_NODES.map((node) => node.id), expected)
  assert.equal(new Set(RULE_NODES.map((node) => node.id)).size, 31)
  for (const node of RULE_NODES) {
    assert.equal(existsSync(join(root, node.source)), true, `${node.id} source is missing`)
  }
})

test('the constitutional graph is a directed acyclic reading graph with complete relations', () => {
  const ids = new Set(RULE_NODES.map((node) => node.id))
  for (const link of RULE_LINKS) {
    assert.equal(ids.has(link.source), true, `missing source ${link.source}`)
    assert.equal(ids.has(link.target), true, `missing target ${link.target}`)
    assert.notEqual(link.source, link.target)
  }
  assert.equal(new Set(RULE_LINKS.map((link) => `${link.source}>${link.target}`)).size, RULE_LINKS.length)

  const seen = new Set()
  const active = new Set()
  const visit = (id) => {
    assert.equal(active.has(id), false, `cycle reaches ${id}`)
    if (seen.has(id)) return
    active.add(id)
    for (const link of RULE_LINKS.filter((item) => item.source === id)) visit(link.target)
    active.delete(id)
    seen.add(id)
  }
  visit('CHARTER')
  assert.deepEqual(seen, ids)

  const manner = getGraphRelations('M-7')
  assert.ok(manner.outrankedBy.includes('CHARTER'))
  assert.ok(manner.outrankedBy.includes('C-12'))
  assert.deepEqual(manner.dependents, [])
  const decree = getGraphRelations('D-5')
  assert.ok(decree.dependents.includes('C-12'))
  assert.ok(decree.dependents.includes('M-7'))
})

test('the static courtroom has no remote assets, CDN, tracker, or network write path', () => {
  const files = courtroomFiles().filter(({ name }) => name !== 'test.mjs')
  const html = files.find(({ name }) => name === 'index.html').text
  const css = files.find(({ name }) => name === 'styles.css').text
  const app = files.find(({ name }) => name === 'app.mjs').text

  const refs = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)].map((match) => match[1])
  assert.ok(refs.length >= 4)
  for (const ref of refs) {
    assert.equal(/^(?:https?:)?\/\//i.test(ref), false, `remote HTML reference: ${ref}`)
    assert.equal(ref.startsWith('data:'), false, `embedded remote-like reference: ${ref}`)
  }
  assert.equal(/@import\b/i.test(css), false)
  assert.equal(/\burl\s*\(/i.test(css), false)
  assert.match(html, /connect-src 'self'/)
  assert.doesNotMatch(app, /\bfetch\s*\(\s*['"`](?!\.\/cases\.json)/)

  const publicText = files.map(({ text }) => text).join('\n')
  for (const signature of [
    /googletagmanager/i,
    /google-analytics/i,
    /mixpanel/i,
    /hotjar/i,
    /segment\.com/i,
    /plausible\.io/i,
    /\bsendBeacon\b/,
    /\bdocument\.cookie\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
  ]) {
    assert.equal(signature.test(publicText), false, `tracking signature ${signature} is present`)
  }
  assert.doesNotMatch(publicText.replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\//, 'only the SVG namespace may use an absolute URI')
  assert.match(read('courtroom/graph.mjs'), /http:\/\/www\.w3\.org\/2000\/svg/)
})

test('the casebook payload carries no contact data, personal identifiers, or real animal profiles', () => {
  const payload = read('courtroom/cases.json')
  assert.doesNotMatch(payload, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)
  assert.doesNotMatch(payload, /\b\d{3}[-.]\d{3}[-.]\d{4}\b/)
  assert.doesNotMatch(payload, /\b(?:email|phone|street address|ip address)\b/i)
  assert.equal(Object.keys(data.invariants).some((key) => /person|contact|address|location/i.test(key)), false)

  const companionCase = data.cases.find((item) => item.id === 'three-familiar-stroll')
  assert.match(companionCase.facts, /abstract companion markers/)
  assert.match(companionCase.facts, /not animals/)
  assert.match(companionCase.facts, /no personal names/)
  const rewriteCase = data.cases.find((item) => item.id === 'rewritten-companion-line')
  assert.match(rewriteCase.holding, /without storing an animal, a personal name, or private detail/)
})

test('all implementation files are contained in the isolated courtroom folder', () => {
  const expected = ['app.mjs', 'cases.json', 'favicon.svg', 'graph.mjs', 'index.html', 'styles.css', 'test.mjs']
  assert.deepEqual(readdirSync(here).sort(), expected)
  for (const name of expected) {
    assert.equal(relative(root, join(here, name)).startsWith('courtroom/'), true)
  }
  assert.match(read('courtroom/index.html'), /<script type="module" src="\.\/app\.mjs"><\/script>/)
  assert.match(read('courtroom/app.mjs'), /from '\.\/graph\.mjs'/)
})

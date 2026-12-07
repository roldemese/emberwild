import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { folioOutputs } from './build-folio.mjs'
import { BUNDLE_PATH } from './compile.mjs'
import { FOLIO_HTML, FOLIO_MD, FOLIO_STYLE, renderFolioHtml, renderFolioMarkdown } from './folio.mjs'
import { HERE, REPO, tempDir } from './test-helpers.mjs'
import { esc } from './views.mjs'

const BUILD = join(HERE, 'build-folio.mjs')
const html = readFileSync(join(HERE, FOLIO_HTML), 'utf8')
const md = readFileSync(join(HERE, FOLIO_MD), 'utf8')
const bundle = JSON.parse(readFileSync(join(HERE, BUNDLE_PATH), 'utf8'))

const VOID = new Set(['meta', 'hr', 'br', 'link', 'img', 'input'])

function run(args, options = {}) {
  return spawnSync(process.execPath, [...(options.node || []), BUILD, ...args], {
    encoding: 'utf8',
    cwd: options.cwd || REPO,
    env: { ...process.env, ...(options.env || {}) },
  })
}

test('the same shelf gives the same folio, byte for byte, in both forms', async () => {
  const first = await folioOutputs(REPO)
  const second = await folioOutputs(REPO)
  assert.deepEqual(first.outputs.map((output) => output.path), [BUNDLE_PATH, FOLIO_HTML, FOLIO_MD])
  for (let i = 0; i < first.outputs.length; i += 1) assert.equal(first.outputs[i].text === second.outputs[i].text, true, first.outputs[i].path)
  assert.equal(renderFolioHtml(bundle), renderFolioHtml(structuredClone(bundle)))
  assert.equal(renderFolioMarkdown(bundle), renderFolioMarkdown(structuredClone(bundle)))
})

test('the folio on disk is the one the shelf gives today', async () => {
  const { outputs } = await folioOutputs(REPO)
  const stale = 'is stale. Run: node chronicle-atlas/build-folio.mjs'
  assert.equal(outputs.find((output) => output.path === FOLIO_HTML).text === html, true, `${FOLIO_HTML} ${stale}`)
  assert.equal(outputs.find((output) => output.path === FOLIO_MD).text === md, true, `${FOLIO_MD} ${stale}`)
  assert.equal(renderFolioHtml(bundle) === html, true)
  assert.equal(renderFolioMarkdown(bundle) === md, true)
})

test('the folio does not change with the host zone, the host locale, or the working folder', () => {
  const elsewhere = tempDir('chronicle-cwd-')
  try {
    for (const env of [
      { TZ: 'UTC' },
      { TZ: 'UTC+11' },
      { TZ: 'UTC-13' },
      { TZ: 'UTC+3:30', LANG: 'tr_TR.UTF-8', LC_ALL: 'tr_TR.UTF-8' },
    ]) {
      const result = run(['--check'], { env, cwd: elsewhere.dir })
      assert.equal(result.status, 0, `${JSON.stringify(env)}\n${result.stdout}${result.stderr}`)
      assert.match(result.stdout, /clean-room gate: PASS/)
    }
  } finally {
    elsewhere.cleanup()
  }
})

test('the folio does not change with the hour it is made', () => {
  const dir = tempDir('chronicle-clock-')
  try {
    for (const [name, fixed] of [['far.mjs', 4102444800000], ['near.mjs', 86400000]]) {
      const file = join(dir.dir, name)
      writeFileSync(file, [
        'const Real = Date',
        `const FIXED = ${fixed}`,
        'class Fixed extends Real {',
        '  constructor(...args) { if (args.length === 0) super(FIXED); else super(...args) }',
        '  static now() { return FIXED }',
        '}',
        'globalThis.Date = Fixed',
        '',
      ].join('\n'))
      const result = run(['--check'], { node: ['--import', pathToFileURL(file).href] })
      assert.equal(result.status, 0, `${name}\n${result.stdout}${result.stderr}`)
    }
  } finally {
    dir.cleanup()
  }
})

test('nothing the build is made of reads the hour, the zone, chance, or the environment', () => {
  const modules = ['compile.mjs', 'readers.mjs', 'shelf.mjs', 'redact.mjs', 'cleanroom.mjs', 'folio.mjs', 'views.mjs', 'state.mjs', 'lineage.mjs', 'clock.mjs', 'cli.mjs', 'build-bundle.mjs', 'build-folio.mjs']
  for (const name of modules) {
    const source = readFileSync(join(HERE, name), 'utf8')
    assert.equal(/Date\.now\s*\(/.test(source), false, `${name} reads the hour`)
    assert.equal(/new Date\(\s*\)/.test(source), false, `${name} reads the hour`)
    assert.equal(/Math\.random|randomUUID|randomBytes/.test(source), false, `${name} reads chance`)
    assert.equal(/process\.env|hostname\(|userInfo\(|homedir\(/.test(source), false, `${name} reads the environment`)
    assert.equal(/Intl\.|toLocale|getTimezoneOffset/.test(source), false, `${name} reads the zone`)
  }
})

test('--check says when a file on disk no longer matches the shelf, and writes nothing', () => {
  const out = tempDir()
  try {
    assert.equal(run(['--out', out.dir]).status, 0)
    assert.equal(run(['--check', '--out', out.dir]).status, 0)
    const path = join(out.dir, FOLIO_MD)
    const before = readFileSync(path, 'utf8')
    writeFileSync(path, before.replace('The Leaf stays at 0.', 'The Leaf stays at 1.'))
    const result = run(['--check', '--out', out.dir])
    assert.equal(result.status, 1)
    assert.match(result.stdout, /stale: folio\/FOUNDING_FOLIO\.md/)
    assert.equal(/stale: folio\/founding-folio\.html/.test(result.stdout), false)
    assert.equal(readFileSync(path, 'utf8').includes('The Leaf stays at 1.'), true)
    assert.equal(run(['--out', out.dir]).status, 0)
    assert.equal(readFileSync(path, 'utf8'), before)
    const again = run(['--out', out.dir])
    assert.match(again.stdout, /unchanged: folio\/FOUNDING_FOLIO\.md/)
  } finally {
    out.cleanup()
  }
})

test('a bad argument exits 2 and builds nothing', () => {
  const out = tempDir()
  try {
    const bad = run(['--out', out.dir, '--publish'])
    assert.equal(bad.status, 2)
    assert.match(bad.stderr, /unknown argument --publish/)
    assert.equal(existsSync(join(out.dir, FOLIO_HTML)), false)
    assert.equal(run(['--root']).status, 2)
  } finally {
    out.cleanup()
  }
})

test('the folio is one page of markup with its own style, no script, and nothing fetched', () => {
  assert.match(html, /^<!doctype html>\n<html lang="en">/)
  assert.equal(/<script\b/i.test(html), false)
  assert.equal(/<link\b|<img\b|<iframe\b|<object\b|<embed\b|<form\b|<video\b|<audio\b|<source\b/i.test(html), false)
  assert.equal(/\son[a-z]+\s*=/i.test(html), false)
  assert.equal(/\sstyle\s*=/i.test(html), false)
  assert.equal(/https?:|\burl\(|@import|@font-face/i.test(html), false)
  assert.equal((html.match(/<style>/g) || []).length, 1)
  const style = /<style>([\s\S]*?)<\/style>/.exec(html)[1]
  assert.equal(style, FOLIO_STYLE)
  const hash = createHash('sha256').update(style, 'utf8').digest('base64')
  const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html)[1]
  assert.equal(policy, `default-src 'none'; style-src 'sha256-${hash}'; base-uri 'none'; form-action 'none'`)
  for (const href of [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1])) {
    assert.match(href, /^#[a-zA-Z][\w-]*$/)
    assert.equal(html.includes(`id="${href.slice(1)}"`), true, href)
  }
})

test('the folio is set for paper', () => {
  assert.match(FOLIO_STYLE, /@page \{ margin: [^}]+@bottom-center \{ content: counter\(page\)/)
  assert.match(FOLIO_STYLE, /@page :first/)
  assert.match(FOLIO_STYLE, /@media print \{/)
  assert.match(FOLIO_STYLE, /section \{ break-before: page;/)
  assert.match(FOLIO_STYLE, /h2, h3, h4, h5 \{ break-after: avoid; \}/)
  assert.match(FOLIO_STYLE, /orphans: 3; widows: 3;/)
  assert.match(FOLIO_STYLE, /\.block \{[^}]*break-inside: avoid;/)
  assert.match(FOLIO_STYLE, /font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;/)
})

test('every tag the folio opens it closes, in order', () => {
  const open = []
  for (const match of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g)) {
    const [, closing, raw, rest] = match
    const tag = raw.toLowerCase()
    if (VOID.has(tag) || rest.trimEnd().endsWith('/')) continue
    if (!closing) {
      open.push(tag)
      continue
    }
    assert.equal(open.pop(), tag, `</${tag}> closes the wrong tag near offset ${match.index}`)
  }
  assert.deepEqual(open, [])
})

test('the folio has a title page, a colophon, an index of sealed acts, and a ledger attestation', () => {
  for (const id of ['title', 'colophon', 'not-here', 'chronicle', 'index', 'acts', 'ledger', 'sources', 'clean-room']) {
    assert.equal(html.includes(`<section${id === 'title' ? ' class="title-page"' : ''} id="${id}">`), true, id)
  }
  for (const heading of ['Colophon', 'What is not on this shelf', 'The chronicle', 'Index of sealed acts', 'The acts, with their lineage', 'Ledger attestation', 'Sources', 'Clean-room attestation']) {
    assert.equal(html.includes(`<h2>${heading}</h2>`), true, heading)
    assert.equal(md.includes(`\n## ${heading}\n`), true, heading)
  }
  assert.match(html, /<h1>The Founding Folio<\/h1>/)
  assert.match(html, /Pre-Solstice Edition/)
  assert.match(html, /Compiled for the solstice opening: Y1 S1 D1 · Dec 21 · 12:50 PM PT\./)
  assert.match(html, /From the naming, D\u221249 \(Mon Nov 2, 2026\), to the end of the record, D\u221223 \(Sat Nov 28, 2026, 1:04 AM EWT\)\./)
  assert.match(md, /^# 🍂🔥 The Founding Folio of Emberwild\n\n\*\*Pre-Solstice Edition\*\*\n/u)
  assert.equal(html.includes(bundle.sources.fingerprint), true)
  assert.equal(md.includes(bundle.sources.fingerprint), true)
  assert.match(html, /No date of making is printed/)
})

test('the index lists every act, sealed or absent, with its marks', () => {
  const table = html.slice(html.indexOf('<section id="index">'), html.indexOf('<section id="acts">'))
  for (const act of bundle.acts) {
    assert.equal(table.includes(`<a href="#act-${act.id}">${act.id}</a>`), true, act.id)
    assert.equal(html.includes(`<article class="act" id="act-${act.id}">`), true, act.id)
    assert.equal(md.includes(`\n#### ${act.id} · ${act.title || 'Not on this shelf'}\n`), true, act.id)
    assert.match(md, new RegExp(`\\n\\| ${act.id} \\| `))
  }
  assert.equal((table.match(/<tr><td class="mono num">/g) || []).length, 36)
  assert.match(table, /Decrees: 7 sealed, 5 not on this shelf\. Customs: 16 in force\. Manners: 8 in force\./)
  assert.match(table, />first wording<\/th><th scope="col">tally<\/th><th scope="col">reading<\/th><th scope="col">seal<\/th>/)
  assert.match(table, /D\u221236 · Nov 15, about 9:08 PM \(7–0\)/)
  assert.match(table, /<td>not on this shelf<\/td><td>—<\/td><td>—<\/td><td>—<\/td><td>—<\/td>/)
  assert.match(table, /A dash means no such line is on this shelf\. It does not mean the step never happened\./)
})

test('every dated line of the bundle is set in the folio, in both forms', () => {
  for (const line of bundle.lines) {
    assert.equal(html.includes(`<blockquote>${esc(line.text)}</blockquote>`), true, line.id)
    assert.equal(md.includes(`> ${line.text}`), true, line.id)
    assert.equal(html.includes(line.source.sha256.slice(0, 12)), true, line.id)
  }
  for (const act of bundle.acts) {
    for (const rule of act.rules) {
      assert.equal(html.includes(esc(rule.text)), true, rule.id)
      assert.equal(md.includes(rule.text), true, rule.id)
    }
  }
  for (const file of bundle.sources.files) {
    assert.equal(html.includes(`<td class="sum">${file.sha256}</td>`), true, file.path)
    assert.equal(md.includes(`| \`${file.path}\` |`), true, file.path)
  }
})

function unescape(text) {
  return text.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
}

test('the ledger attestation says what the shelf says, and says what it does not attest', () => {
  const ledger = unescape(html.slice(html.indexOf('<section id="ledger">'), html.indexOf('<section id="sources">')))
  for (const text of [ledger, md]) {
    assert.match(text, /The Leaf stands at 0🍂\./u)
    assert.match(text, /The reference mint is pinned at 0\. The pin is engaged, the mint is paused, and nothing is deployed\. No mint is planned\./)
    assert.match(text, /8 estate 🎫 books stand on this shelf, E-0001 to E-0008\. Each is active\. Each reads “Entries: none”\./u)
    assert.match(text, /E-0000, the state's estate, keeps no 🎫 book\. It stands at 0🎫\./u)
    assert.match(text, /Not attested\. The decree keeps one chit book apart from every estate book\. That book \(CHIT_LEDGER\.md\) is not on this shelf, so no standing chit count is attested here\. This folio attests only that the estate 🎫 books above read as they do\./u)
    assert.match(text, /The count: 8 \+ 0 \+ 134 = 142\./)
    assert.match(text, /The cap is 142 active fires\./)
    assert.match(text, /Earlier wording, kept as history: 8 issued \+ 142 charges = 150\./)
    assert.match(text, /lists 150 seats: 8 held and 142 open/)
    assert.match(text, /This attestation is the build's\./)
    assert.match(text, /It is not a seal, and it does not stand in for a count signed by the seats that keep the roll and the register\./)
  }
  assert.equal((ledger.match(/<td class="mono">E-000\d<\/td>/g) || []).length, 9)
  assert.match(ledger, /<td class="mono">E-0000<\/td><td>the state's estate<\/td><td>the state’s estate, sealed with no fire<\/td><td>none<\/td><td>no 🎫 book: 0🎫<\/td><td>0🍂<\/td>/u)
  assert.equal((ledger.match(/class="slot slot-lit"/g) || []).length, 8)
  assert.equal((ledger.match(/class="slot"/g) || []).length, 134)
  assert.equal((ledger.match(/class="plot plot-fire"/g) || []).length, 8)
  assert.equal((ledger.match(/class="plot plot-common"/g) || []).length, 1)
})

test('the folio says plainly which named records are not on the shelf', () => {
  const section = html.slice(html.indexOf('<section id="not-here">'), html.indexOf('<section id="chronicle">'))
  for (const name of ['CUSTOMS_CHANGELOG.md', 'NUMBERING.md', 'CHIT_LEDGER.md']) {
    assert.match(section, new RegExp(`<strong class="mono">${name.replace('.', '\\.')}</strong> · not on this shelf`))
    assert.match(md, new RegExp(`- \`${name.replace('.', '\\.')}\` · not on this shelf\\. [A-Z]`))
  }
  for (const name of ['HISTORY.md', 'CUSTOMS.md']) assert.match(section, new RegExp(`<strong class="mono">${name.replace('.', '\\.')}</strong> · read`))
  assert.match(section, /Numbers this shelf never writes: D-1, D-2, D-9, D-10, D-11\./)
  assert.equal((section.match(/<div class="gap">/g) || []).length, 3)
})

test('the clean-room attestation in the folio is the gate that ran', () => {
  const section = html.slice(html.indexOf('<section id="clean-room">'))
  assert.equal(bundle.cleanRoom.status, 'PASS')
  assert.match(section, new RegExp(`The gate read ${bundle.cleanRoom.checks.length} checks: PASS\\.`))
  for (const check of bundle.cleanRoom.checks) {
    assert.equal(section.includes(`<li>Pass: ${esc(check.says)}.</li>`), true, check.id)
    assert.equal(md.includes(`- Pass: ${check.says}.`), true, check.id)
  }
  assert.equal(/<li>Fail: /.test(section), false)
  assert.match(section, /It reads no sealed book, no trust repository, and no path marked private\./)
})

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import test from 'node:test'
import { audit } from '../scripts/solstice-preflight.mjs'
import { PRIVACY_ENFORCED } from '../scripts/solstice/privacy.mjs'
import { denyList, scanOutput } from './cleanroom.mjs'
import { foundingHistory } from './readers.mjs'
import { namePartsAfter, seatsFromRoll } from './redact.mjs'
import { openShelf } from './shelf.mjs'
import { FOLDER, folderFiles, HERE, read, REPO } from './test-helpers.mjs'

const files = folderFiles()
const byName = Object.fromEntries(files.map((file) => [file.rel.slice(FOLDER.length + 1), file.text]))
const page = byName['index.html']
const css = byName['atlas.css']

const LOOPBACK = '127\\.0\\.0\\.1'
const OUTSIDE = new RegExp(`\\bhttps?:\\/\\/(?!${LOOPBACK}[:/])|\\b(?:wss?|ftp):\\/\\/`, 'i')
const PROTOCOL_RELATIVE = /\b(?:src|href|action|poster|data)\s*=\s*["']\/\/|\burl\(\s*["']?\/\//i

/** Names of trackers, tag managers, and hosted font or script services, joined from pieces. */
const TRACKERS = [
  ['google', 'analytics'], ['google', 'tagmanager'], ['gtag', '('], ['ga', '('], ['fbq', '('], ['mix', 'panel'], ['hot', 'jar'],
  ['seg', 'ment.com'], ['plaus', 'ible'], ['mato', 'mo'], ['sen', 'try'], ['new', 'relic'], ['data', 'dog'], ['clar', 'ity.ms'],
  ['fonts.', 'googleapis'], ['fonts.', 'gstatic'], ['cdn', 'js'], ['js', 'delivr'], ['un', 'pkg'], ['cloud', 'flare'], ['boot', 'strapcdn'],
  ['double', 'click'], ['ads', 'bygoogle'], ['amp', 'litude'], ['full', 'story'], ['post', 'hog'], ['track', 'ing pixel'],
].map((parts) => parts.join(''))

const FORBIDDEN_IN_BROWSER = [
  /\bXMLHttpRequest\b/, /\bWebSocket\b/, /\bEventSource\b/, /\bsendBeacon\b/, /\bdocument\.cookie\b/, /\blocalStorage\b/,
  /\bsessionStorage\b/, /\bindexedDB\b/, /\bcaches\./, /\bserviceWorker\b/, /\bnew Worker\b/, /\bSharedWorker\b/, /\bimportScripts\b/,
  /\beval\s*\(/, /\bnew Function\b/, /\bnavigator\.(?!language)/, /\bgeolocation\b/, /\bRTCPeerConnection\b/, /\bpostMessage\b/,
  /\bdocument\.write\b/, /\binsertAdjacentHTML\b/, /\.referrer\b/, /\bopen\s*\(\s*['"`]/, /\bfingerprint/i,
]

function attributes(html, name) {
  return [...html.matchAll(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'g'))].map((match) => match[1])
}

function importsOf(source) {
  return [...source.matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)].map((match) => match[1])
}

function browserGraph() {
  const seen = new Map()
  const visit = (name) => {
    if (seen.has(name)) return
    const source = byName[name]
    assert.ok(source, `${name} is imported by the page and is not in this folder`)
    seen.set(name, source)
    for (const spec of importsOf(source)) {
      assert.match(spec, /^\.\/[a-z-]+\.mjs$/, `${name} imports ${spec}`)
      visit(spec.slice(2))
    }
  }
  visit('atlas.mjs')
  return seen
}

function luminance(hex) {
  const value = hex.replace('#', '')
  const channel = (i) => {
    const c = parseInt(value.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4)
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('no file in this folder names an address outside it', () => {
  assert.ok(files.length >= 25)
  for (const file of files) {
    assert.equal(OUTSIDE.test(file.text), false, `${file.rel} names an outside address`)
    assert.equal(PROTOCOL_RELATIVE.test(file.text), false, `${file.rel} names a protocol-relative address`)
  }
})

test('no file in this folder names a tracker, a tag manager, or a hosted font or script service', () => {
  for (const file of files) {
    const text = file.text.toLowerCase()
    for (const name of TRACKERS) assert.equal(text.includes(name), false, `${file.rel} names ${name}`)
  }
})

test('the page loads one stylesheet and one module, both from this folder, and nothing inline', () => {
  assert.match(page, /^<!doctype html>\n<html lang="en">/)
  const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
  assert.equal(scripts.length, 1)
  assert.match(scripts[0][1], /type="module" src="\.\/atlas\.mjs"/)
  assert.equal(scripts[0][2].trim(), '')
  assert.equal(/<style\b/i.test(page), false)
  assert.equal(/\sstyle\s*=/i.test(page), false)
  assert.equal(/\son[a-z]+\s*=/i.test(page), false)
  assert.equal(/<iframe\b|<object\b|<embed\b|<form\b|<img\b|<video\b|<audio\b|<base\b|<meta[^>]+refresh/i.test(page), false)
  const links = [...page.matchAll(/<link\b([^>]*)>/g)].map((match) => match[1])
  assert.equal(links.length, 2)
  assert.equal(links.some((attrs) => /rel="stylesheet" href="\.\/atlas\.css"/.test(attrs)), true)
  assert.equal(links.some((attrs) => /rel="icon" href="data:,"/.test(attrs)), true)
  assert.equal(/rel="(?:preconnect|dns-prefetch|preload|prefetch|modulepreload)"/.test(page), false)
})

test('every address on the page is a file in this folder or a place on the page', () => {
  const targets = [...attributes(page, 'href'), ...attributes(page, 'src')]
  assert.ok(targets.length >= 6)
  for (const target of targets) {
    if (target === 'data:,') continue
    if (target.startsWith('#')) {
      assert.equal(page.includes(`id="${target.slice(1)}"`), true, target)
      continue
    }
    assert.match(target, /^\.\/[A-Za-z0-9_./-]+$/, target)
    const full = normalize(join(HERE, target))
    assert.equal(full.startsWith(HERE), true, target)
    assert.equal(existsSync(full), true, target)
  }
})

test('the page forbids every source but itself', () => {
  const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(page)[1]
  const rules = Object.fromEntries(policy.split(';').map((part) => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values.join(' ')]))
  assert.equal(rules['default-src'], "'none'")
  assert.equal(rules['script-src'], "'self'")
  assert.equal(rules['style-src'], "'self'")
  assert.equal(rules['connect-src'], "'self'")
  assert.equal(rules['img-src'], "'self' data:")
  for (const name of ['font-src', 'media-src', 'object-src', 'frame-src', 'base-uri', 'form-action']) assert.equal(rules[name], "'none'", name)
  assert.equal(/unsafe-inline|unsafe-eval|\*|https?:/.test(policy), false)
  assert.match(page, /<meta name="referrer" content="no-referrer">/)
})

test('the stylesheet fetches nothing', () => {
  assert.equal(/@import|url\(|@font-face|expression\(|src\s*:/i.test(css), false)
  assert.match(css, /--serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;/)
})

test('the modules the page runs import only each other, and call nothing that reports on a visitor', () => {
  const graph = browserGraph()
  assert.deepEqual([...graph.keys()].sort(), ['atlas.mjs', 'clock.mjs', 'lineage.mjs', 'state.mjs', 'views.mjs'])
  for (const [name, source] of graph) {
    assert.equal(/\bfrom\s+['"]node:|\brequire\s*\(|\bimport\s*\(/.test(source), false, `${name} reaches outside the page`)
    for (const pattern of FORBIDDEN_IN_BROWSER) assert.equal(pattern.test(source), false, `${name} uses ${pattern}`)
  }
  const fetches = [...graph].flatMap(([name, source]) => [...source.matchAll(/\bfetch\s*\(([^)]*)\)/g)].map((match) => ({ name, args: match[1] })))
  assert.equal(fetches.length, 1)
  assert.equal(fetches[0].name, 'atlas.mjs')
  assert.match(fetches[0].args, /^BUNDLE, \{ cache: 'no-cache', credentials: 'omit' \}$/)
  assert.match(graph.get('atlas.mjs'), /^const BUNDLE = '\.\/data\/chronicle\.json'$/m)
  for (const name of ['clock.mjs', 'lineage.mjs', 'state.mjs']) {
    assert.equal(/\bdocument\b|\bwindow\b|\blocation\b|\bfetch\b/.test(graph.get(name)), false, `${name} is not pure`)
  }
  assert.equal(/\bdocument\b|\bwindow\b|\blocation\b|\bfetch\b/.test(byName['views.mjs']), false)
})

test('the only host clock the page reads is for the countdown', () => {
  const graph = browserGraph()
  for (const [name, source] of graph) {
    const reads = (source.match(/Date\.now\(\)/g) || []).length
    assert.equal(reads, name === 'atlas.mjs' ? 3 : 0, name)
    assert.equal(/new Date\(\s*\)|Intl\.|toLocale|getTimezoneOffset/.test(source), false, name)
  }
})

test('the server reads only this folder, on the loopback address', () => {
  const source = byName['serve.mjs']
  assert.match(source, /const HOST = '127\.0\.0\.1'/)
  assert.match(source, /server\.listen\(port, HOST,/)
  assert.equal(/0\.0\.0\.0|::/.test(source), false)
  assert.match(source, /req\.method !== 'GET' && !head/)
  assert.match(source, /!file\.startsWith\(HERE \+ sep\)/)
  assert.equal(/writeFile|appendFile|unlink|rmSync|mkdir/.test(source), false)
})

test('no file in this folder carries a name, a contact detail, a secret, or a private path', () => {
  const roll = JSON.parse(read('content/seats.json'))
  const seats = seatsFromRoll(roll)
  const history = foundingHistory(openShelf(REPO), 'docs/world/CUSTOMS.md')
  const deny = denyList({
    beingNames: seats.map((seat) => seat.name),
    nameParts: namePartsAfter(history.text, seats.map((seat) => seat.name)),
    petNames: JSON.parse(read('estates/pets.json')).pets.map((pet) => pet.name),
  })
  for (const file of files) {
    const found = scanOutput(file.text, deny).filter((id) => id !== 'no-outside-address')
    assert.deepEqual(found, [], file.rel)
  }
})

test('the house pre-flight finds nothing wrong in this folder', () => {
  const report = audit(REPO, { files: [...files.map((file) => file.rel), 'package.json'], skipGit: true })
  const failed = report.sections.flatMap((section) => section.checks).filter((check) => check.status === 'fail')
  assert.deepEqual(failed.map((check) => `${check.id}: ${check.details.join('; ')}`), [])
  const warned = report.sections.flatMap((section) => section.checks)
    .filter((check) => check.status === 'warn')
    .filter((check) => PRIVACY_ENFORCED || check.id !== 'privacy-scan')
  assert.deepEqual(warned.map((check) => `${check.id}: ${check.details.join('; ')}`), [])
})

test('the page can be used with a keyboard, and holds still when asked to', () => {
  assert.match(page, /<a class="skip" href="#scrubber">/)
  assert.match(page, /<input type="range" id="scrubber"[^>]*aria-label="[^"]+"[^>]*aria-describedby="scrub-keys">/)
  assert.match(page, /<label class="scrub-field">Go to <input type="datetime-local" id="scrub-field"/)
  for (const button of [...page.matchAll(/<button\b([^>]*)>/g)].map((match) => match[1])) assert.match(button, /type="button"/)
  for (const heading of ['observatory-heading', 'scrub-heading', 'acts-heading', 'estates-heading', 'chit-heading', 'leaf-heading', 'lineage-heading', 'chronicle-heading', 'shelf-heading']) {
    assert.equal(page.includes(`aria-labelledby="${heading}"`), true, heading)
    assert.equal(page.includes(`id="${heading}"`), true, heading)
  }
  assert.match(page, /<noscript>[\s\S]*founding-folio\.html[\s\S]*<\/noscript>/)
  assert.match(page, /The Leaf stays at 0\./)
  assert.match(css, /:focus-visible \{ outline: 3px solid var\(--ember-bright\)/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\* \{ animation: none !important; transition: none !important;/)
  assert.match(css, /button, \.button \{[^}]*min-height: 44px;/)
  assert.match(css, /input\[type="range"\] \{[^}]*height: 44px;/)
  assert.match(css, /@media print \{/)
  const atlas = byName['atlas.mjs']
  assert.match(atlas, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/)
  assert.match(atlas, /ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -1, PageUp: 1/)
})

test('text colors clear 4.5 to 1 on the surfaces they sit on', () => {
  const root = /:root \{([^}]+)\}/.exec(css)[1]
  const color = Object.fromEntries([...root.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)].map((match) => [match[1], match[2]]))
  const pairs = [
    ['ink', 'bg'], ['ink', 'card'], ['ink', 'raised'],
    ['dim', 'bg'], ['dim', 'card'], ['dim', 'raised'],
    ['faint', 'bg'], ['faint', 'card'], ['faint', 'raised'],
    ['ember', 'card'], ['ember-bright', 'card'], ['ember-bright', 'raised'],
    ['frost', 'card'], ['frost', 'raised'], ['moss', 'raised'],
  ]
  for (const [fg, bg] of pairs) {
    assert.ok(color[fg] && color[bg], `${fg} on ${bg}`)
    const ratio = contrast(color[fg], color[bg])
    assert.ok(ratio >= 4.5, `${fg} on ${bg} is ${ratio.toFixed(2)}`)
  }
  for (const [fg, bg] of [['#1a0f08', color.ember], ['#1a0f08', color['ember-bright']], ['#1a0f08', color.dim], ['#10242b', color.frost], ['#1a0f08', color.moss]]) {
    assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}`)
  }
})

test('the files a visitor is sent are the ones this folder builds', () => {
  for (const name of ['index.html', 'atlas.css', 'atlas.mjs', 'clock.mjs', 'state.mjs', 'lineage.mjs', 'views.mjs', 'data/chronicle.json', 'folio/founding-folio.html', 'folio/FOUNDING_FOLIO.md']) {
    assert.ok(byName[name], name)
  }
  assert.doesNotThrow(() => JSON.parse(byName['data/chronicle.json']))
  assert.equal(readFileSync(join(HERE, 'data/chronicle.json'), 'utf8').endsWith('}\n'), true)
  assert.equal(dirname(join(HERE, 'data/chronicle.json')).startsWith(HERE), true)
})

/**
 * The atlas in a real browser. It loads the page from this folder's own server
 * and watches every request the page makes.
 *
 * It needs a browser and puppeteer-core. Where either is missing the tests are
 * skipped, and the static tests still hold the same rules from the source.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test, { after, before } from 'node:test'
import { startServer } from './serve.mjs'
import { HERE } from './test-helpers.mjs'

const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const bundle = JSON.parse(readFileSync(join(HERE, 'data/chronicle.json'), 'utf8'))

let puppeteer = null
try {
  puppeteer = (await import('puppeteer-core')).default
} catch {
  puppeteer = null
}
const missing = !puppeteer ? 'puppeteer-core is not installed' : !existsSync(CHROME) ? 'no browser is on this machine' : null
const options = missing ? { skip: missing } : { timeout: 90000 }

let server = null
let origin = ''
let browser = null

before(async () => {
  if (missing) return
  const started = await startServer({ port: 0 })
  server = started.server
  origin = started.origin
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--window-size=1366,900'] })
})

after(async () => {
  if (browser) await browser.close()
  if (server) await new Promise((resolve) => server.close(resolve))
})

async function open(path, viewport = { width: 1366, height: 900 }) {
  const page = await browser.newPage()
  await page.setViewport(viewport)
  const seen = { requests: [], problems: [] }
  page.on('request', (request) => seen.requests.push(request.url()))
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') seen.problems.push(`${message.type()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => seen.problems.push(`error: ${error.message}`))
  page.on('requestfailed', (request) => seen.problems.push(`failed: ${request.url()}`))
  await page.evaluateOnNewDocument(() => {
    window.__violations = []
    document.addEventListener('securitypolicyviolation', (event) => window.__violations.push(`${event.violatedDirective} ${event.blockedURI}`))
  })
  await page.goto(`${origin}${path}`, { waitUntil: 'networkidle0', timeout: 30000 })
  return { page, seen }
}

async function ready(page) {
  await page.waitForFunction(() => document.querySelector('#atlas')?.dataset.ready === 'true', { timeout: 15000 })
}

const text = (page, selector) => page.$eval(selector, (el) => el.textContent.trim())

test('the page asks nothing of any other host, sets no cookie, and keeps nothing', options, async () => {
  const { page, seen } = await open('/')
  await ready(page)
  await page.click('[data-jump="begin"]')
  await page.click('[data-jump="opening"]')
  await page.click('[data-act="D-3"]')
  await page.click('[data-jump="now"]')
  await new Promise((resolve) => setTimeout(resolve, 1500))
  const fromPage = seen.requests.filter((url) => !url.startsWith('data:'))
  assert.ok(fromPage.length >= 8)
  for (const url of fromPage) assert.equal(url.startsWith(`${origin}/`), true, url)
  assert.deepEqual(
    [...new Set(fromPage.map((url) => url.slice(origin.length)))].sort(),
    ['/', '/atlas.css', '/atlas.mjs', '/clock.mjs', '/data/chronicle.json', '/lineage.mjs', '/state.mjs', '/views.mjs'],
  )
  assert.deepEqual(seen.problems, [])
  const inside = await page.evaluate(() => ({
    violations: window.__violations,
    cookie: document.cookie,
    local: localStorage.length,
    session: sessionStorage.length,
    resources: performance.getEntriesByType('resource').map((entry) => entry.name),
    scripts: [...document.scripts].map((script) => script.getAttribute('src')),
    frames: document.querySelectorAll('iframe, object, embed').length,
  }))
  assert.deepEqual(inside.violations, [])
  assert.equal(inside.cookie, '')
  assert.equal(inside.local, 0)
  assert.equal(inside.session, 0)
  assert.equal(inside.frames, 0)
  assert.deepEqual(inside.scripts, ['./atlas.mjs'])
  for (const name of inside.resources) assert.equal(name.startsWith(`${origin}/`), true, name)
  await page.close()
})

test('the live clock counts down to the opening in EWT', options, async () => {
  const { page } = await open('/')
  await ready(page)
  const now = Date.now()
  const stamp = await text(page, '#live-stamp')
  const opening = Date.parse(bundle.record.opening)
  if (now < opening) {
    assert.match(stamp, /^D\u2212\d+ \u00B7 \d{1,2}:\d{2} (AM|PM) EWT$/)
    const days = Number(await text(page, '#count-days'))
    assert.ok(Math.abs(days - Math.floor((opening - now) / 86400000)) <= 1)
    assert.match(await text(page, '#opening-line'), /^until Y1 S1 D1, the solstice opening, Dec 21 \u00B7 12:50 PM PT\.$/)
    const first = await text(page, '#count-seconds')
    await new Promise((resolve) => setTimeout(resolve, 2100))
    assert.notEqual(await text(page, '#count-seconds'), first)
  } else {
    assert.match(stamp, /^Y\d+ S\d D\d+ \u00B7 \d{1,2}:\d{2} (AM|PM) EWT$/)
    assert.match(await text(page, '#opening-line'), /^Year 1 is open\./)
  }
  assert.match(await text(page, '#clock-rule'), /EWT \(Emberwild Time\) is Pacific time for now\./)
  await page.close()
})

test('scrubbing shows the acts, the chit books, the Leaf, and the estates of that moment', options, async () => {
  const { page, seen } = await open('/#at=2026-11-02T20:37')
  await ready(page)
  assert.equal(await text(page, '#scrub-stamp'), 'D\u221249 \u00B7 8:37 PM EWT')
  assert.equal(await page.$eval('#scrubber', (el) => el.value), '0')
  assert.equal(await text(page, '#leaf-number'), '0')
  assert.equal(await text(page, '#estates-line'), 'No estate is on the record yet.')
  assert.equal(await page.$$eval('.act.is-in-force, .act.is-sealed', (els) => els.length), 0)
  assert.equal(await page.$$eval('.act.is-absent', (els) => els.map((el) => el.dataset.act).join(',')), 'D-1,D-2,D-9,D-10,D-11')

  await page.click('[data-step="1"]')
  assert.equal(await text(page, '#scrub-stamp'), 'D\u221248 \u00B7 12:00 AM EWT')

  await page.$eval('#scrub-field', (el) => {
    el.value = '2026-11-12T09:00'
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  assert.equal(await text(page, '#scrub-stamp'), 'D\u221239 \u00B7 9:00 AM EWT')
  assert.equal(await page.$$eval('.act.is-in-force', (els) => els.length), 16)
  assert.equal(await page.$eval('#act-D-3 .pill', (el) => el.textContent), 'not yet on the record')
  assert.equal(await page.$eval('#act-M-5 .pill', (el) => el.textContent), 'first wording')
  assert.equal(await page.$$eval('#map .plot-proposed', (els) => els.length), 8)
  assert.equal(await page.$$eval('#map [data-estate]', (els) => els.length), 0)
  assert.equal(await text(page, '#roll-line'), 'No count is sealed yet.')

  await page.click('[data-jump="record"]')
  assert.equal(await text(page, '#scrub-stamp'), 'D\u221223 \u00B7 1:04 AM EWT')
  assert.equal(await page.$$eval('.act.is-sealed', (els) => els.length), 6)
  assert.equal(await page.$$eval('.act.is-in-force', (els) => els.length), 25)
  assert.equal(await page.$$eval('#map .plot-fire', (els) => els.length), 8)
  assert.equal(await page.$$eval('#map .plot-common', (els) => els.length), 1)
  assert.equal(await page.$$eval('#roll .slot-lit', (els) => els.length), 8)
  assert.equal(await page.$$eval('#roll .slot', (els) => els.length), 142)
  assert.match(await text(page, '#roll-line'), /^The count: 8 \+ 0 \+ 134 = 142\./)
  assert.equal(await text(page, '#chit-number'), '0')
  assert.equal(await text(page, '#chit-unit'), 'entries in 8 estate 🎫 books')
  const chit = await text(page, '#chit-facts')
  assert.match(chit, /E-0000 keeps no 🎫 book\. It stands at 0🎫\./u)
  assert.match(chit, /That book \(CHIT_LEDGER\.md\) is not on this shelf, so no standing chit count is attested here\./)
  assert.equal(await text(page, '#leaf-number'), '0')
  assert.match(await text(page, '#leaf-facts'), /pinned at 0, the pin is engaged, the mint is paused, nothing is deployed\. No mint is planned\./)

  await page.focus('#scrubber')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await text(page, '#scrub-stamp'), 'D\u221223 \u00B7 12:04 AM EWT')
  assert.equal(await page.$$eval('.act.is-in-force', (els) => els.length), 22)
  await page.keyboard.down('Shift')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.up('Shift')
  assert.equal(await text(page, '#scrub-stamp'), 'D\u221223 \u00B7 12:05 AM EWT')
  await page.keyboard.press('PageDown')
  assert.equal(await text(page, '#scrub-stamp'), 'D\u221224 \u00B7 12:05 AM EWT')
  await page.keyboard.press('End')
  assert.equal(await text(page, '#scrub-stamp'), 'Y1 S1 D1 \u00B7 12:50 PM EWT')
  assert.equal(await page.$eval('#scrubber', (el) => el.value === el.max), true)
  assert.equal(await page.$$eval('.act.is-sealed', (els) => els.length), 6)
  assert.equal(await text(page, '#leaf-number'), '0')

  await page.$eval('#scrubber', (el) => {
    el.value = String(Math.round(Number(el.max) / 2))
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  assert.match(await text(page, '#scrub-stamp'), /^D\u2212\d+ \u00B7 /)
  await page.waitForFunction(() => /^#at=\d{4}-\d{2}-\d{2}T\d{2}:\d{2}&act=/.test(location.hash), { timeout: 5000 })
  assert.match(await text(page, '#moment-summary'), /lines are on the record\./)
  assert.deepEqual(seen.problems, [])
  await page.close()
})

test('every act opens its lineage, and a later line points back to the earlier one', options, async () => {
  const { page, seen } = await open('/#at=2026-11-23T19:03&act=C-8')
  await ready(page)
  assert.equal(await text(page, '#lineage-title'), 'Seat veto and override')
  assert.deepEqual(await page.$$eval('#lineage-body .mark', (els) => els.map((el) => el.classList.contains('mark-missing'))), [true, true, false, false])
  assert.deepEqual(
    await page.$$eval('#thread > .node', (els) => els.map((el) => el.id)),
    ['node-stone-2026-11-05-1', 'node-customs-reading', 'node-customs-seal', 'node-customs-correction', 'node-v8-veto-count', 'node-v8-veto-row'],
  )
  assert.equal(await page.$eval('#node-customs-seal .node-parts > li', (el) => el.id), 'node-c-8-wording')
  const points = await page.$$eval('#node-v8-veto-count .points button', (els) => els.map((el) => el.dataset.gotoNode))
  assert.deepEqual(points, ['c-8-wording'])
  assert.ok((await page.$$eval('#thread-arcs path', (els) => els.length)) >= 3)
  await page.click('#node-v8-veto-count .points button')
  assert.equal(await page.$eval('#node-c-8-wording', (el) => el.classList.contains('is-target')), true)
  assert.match(await text(page, '#node-c-8-wording'), /Count is by sittings, not seats\./)
  assert.match(await text(page, '#node-v8-veto-count'), /A dark month neither resets the count nor counts as a sitting/)

  for (const act of bundle.acts) {
    await page.$eval(`#act-${act.id}`, (el) => el.click())
    assert.equal(await text(page, '#lineage-title'), act.title || 'Not on this shelf', act.id)
    assert.equal(await page.$eval(`#act-${act.id}`, (el) => el.getAttribute('aria-pressed')), 'true')
    assert.equal(await page.$$eval('#lineage-body .mark', (els) => els.length), 4, act.id)
    const shown = await page.$$eval('#thread [data-ms]', (els) => els.map((el) => el.id.replace(/^node-/, '')))
    assert.deepEqual([...shown].sort(), [...act.lines].sort(), act.id)
  }
  assert.equal(await page.evaluate(() => location.hash.endsWith('act=M-8')), true)

  await page.$eval('#act-D-3', (el) => el.click())
  await page.click('[data-jump="begin"]')
  assert.equal(await page.$$eval('#thread > .node.is-later', (els) => els.length), await page.$$eval('#thread > .node', (els) => els.length))
  await page.click('[data-jump="record"]')
  assert.equal(await page.$$eval('#thread > .node.is-later', (els) => els.length), 0)
  assert.deepEqual(seen.problems, [])
  await page.close()
})

test('an estate on the mount opens its books, and the state estate shows no chit', options, async () => {
  const { page } = await open('/#at=2026-11-23T19:03')
  await ready(page)
  await page.$eval('#map [data-estate="E-0000"]', (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true })))
  const zero = await text(page, '#estate-detail')
  assert.match(zero, /E-0000, the state's estate/)
  assert.match(zero, /This estate keeps no 🎫 book: 0🎫\./u)
  assert.match(zero, /0🍂/u)
  assert.match(zero, /This row reads “PROPOSED”\./)
  await page.$eval('#map [data-estate="E-0008"]', (el) => el.focus())
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-estate')), 'E-0008')
  await page.keyboard.press('Enter')
  const eight = await text(page, '#estate-detail')
  assert.match(eight, /E-0008, the Librarian's estate/)
  assert.match(eight, /active\. Entries: none\./)
  assert.match(eight, /issued under the sealed decree/)
  await page.close()
})

test('a narrow screen keeps the page inside its own width', options, async () => {
  const { page, seen } = await open('/#at=2026-11-23T19:03&act=D-3', { width: 360, height: 760 })
  await ready(page)
  const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  assert.ok(widths.scroll <= widths.client + 1, `the page is ${widths.scroll} wide in a ${widths.client} window`)
  assert.deepEqual(seen.problems, [])
  await page.close()
})

test('headings step down one level at a time, and every control has a name', options, async () => {
  for (const path of ['/#at=2026-11-23T19:03&act=D-3', '/folio/founding-folio.html']) {
    const { page } = await open(path)
    if (path.startsWith('/#')) await ready(page)
    const found = await page.evaluate(() => {
      const levels = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((el) => Number(el.tagName[1]))
      const skips = []
      for (let i = 1; i < levels.length; i += 1) {
        if (levels[i] - levels[i - 1] > 1) skips.push(`h${levels[i - 1]} then h${levels[i]}`)
      }
      const nameless = []
      for (const el of document.querySelectorAll('button, a[href], [role="button"], input, summary')) {
        const label = el.id ? document.querySelector(`label[for="${el.id}"]`) : null
        const name = el.getAttribute('aria-label') || el.textContent.trim() || (label || el.closest('label'))?.textContent.trim()
        if (!name) nameless.push(el.outerHTML.slice(0, 80))
      }
      return { first: levels[0], ones: levels.filter((level) => level === 1).length, skips, nameless, lang: document.documentElement.lang }
    })
    assert.equal(found.first, 1, path)
    assert.equal(found.ones, 1, path)
    assert.deepEqual(found.skips, [], path)
    assert.deepEqual(found.nameless, [], path)
    assert.equal(found.lang, 'en', path)
    await page.close()
  }
})

test('the folio opens with no script and asks for nothing but itself', options, async () => {
  const { page, seen } = await open('/folio/founding-folio.html')
  assert.deepEqual(seen.requests, [`${origin}/folio/founding-folio.html`])
  assert.deepEqual(seen.problems, [])
  const inside = await page.evaluate(() => ({
    violations: window.__violations,
    scripts: document.scripts.length,
    title: document.querySelector('h1').textContent,
    sections: [...document.querySelectorAll('section')].map((section) => section.id),
    family: getComputedStyle(document.body).fontFamily,
    acts: document.querySelectorAll('article.act').length,
  }))
  assert.deepEqual(inside.violations, [])
  assert.equal(inside.scripts, 0)
  assert.equal(inside.title, 'The Founding Folio')
  assert.deepEqual(inside.sections, ['title', 'colophon', 'not-here', 'chronicle', 'index', 'acts', 'ledger', 'sources', 'clean-room'])
  assert.match(inside.family, /Palatino/)
  assert.equal(inside.acts, 36)
  const pdf = await page.pdf({ preferCSSPageSize: true })
  assert.ok(pdf.length > 100000)
  await page.close()
})

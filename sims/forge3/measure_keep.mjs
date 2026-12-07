import puppeteer from 'puppeteer-core'
import { pathToFileURL } from 'node:url'

const root = new URL('../../packages/runtime/', import.meta.url)
const chrome = process.env.CHROME || '/usr/local/bin/google-chrome'
const viewports = [
  { name: 'phone-390', width: 390, height: 844, coarse: true },
  { name: 'phone-360', width: 360, height: 740, coarse: true },
  { name: 'phone-320', width: 320, height: 568, coarse: true },
  { name: 'desk-1280', width: 1280, height: 720, coarse: false },
]
const selectors = [
  '.skip', '#minimap', '#map-button', '#plain-link', '#mute', '#quality-label',
  '#calm-label', '#chat', '#coords', '#walk', '#place-title', '#clock', '#principle', 'canvas#view',
]

function overlaps(a, b) {
  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  if (x <= 1 || y <= 1) return 0
  return x * y
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

async function measure(file, view, prepare) {
  const page = await browser.newPage()
  await page.setViewport({
    width: view.width,
    height: view.height,
    isMobile: view.coarse,
    hasTouch: view.coarse,
  })
  const client = await page.createCDPSession()
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: view.coarse, maxTouchPoints: 1 })
  await page.goto(pathToFileURL(file).href, { waitUntil: 'domcontentloaded', timeout: 20000 })
  if (prepare) await prepare(page)
  const result = await page.evaluate((sels) => {
    function box(el) {
      const r = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return {
        tag: el.tagName,
        text: (el.innerText || '').slice(0, 40),
        left: r.left, top: r.top, right: r.right, bottom: r.bottom,
        width: r.width, height: r.height,
        display: style.display,
        visibility: style.visibility,
        fontSize: style.fontSize,
        color: style.color,
        background: style.backgroundColor,
      }
    }
    const found = {}
    for (const sel of sels) {
      const el = document.querySelector(sel)
      found[sel] = el ? box(el) : null
    }
    return {
      title: document.title,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      narrow: matchMedia('(max-width: 720px)').matches,
      pointer: matchMedia('(pointer: coarse)').matches ? 'coarse' : 'fine',
      canvases: document.querySelectorAll('canvas').length,
      seatLinks: document.querySelectorAll('a[id^="seat-"]').length,
      skip: document.querySelector('.skip, a[href="#gates"]') ? true : false,
      boxes: found,
    }
  }, selectors)
  await page.close()
  return result
}

const index = new URL('index.html', root).pathname
const plain = new URL('plain.html', root).pathname
const views = []
for (const view of viewports) {
  const hud = await measure(index, view)
  const pairs = []
  const entries = Object.entries(hud.boxes).filter(([, box]) => box && box.display !== 'none' && box.width > 0 && box.height > 0)
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const [sa, a] = entries[i]
      const [sb, b] = entries[j]
      if (sa === 'canvas#view' || sb === 'canvas#view') continue
      const area = overlaps(a, b)
      if (area > 0) pairs.push({ a: sa, b: sb, area: Math.round(area) })
    }
  }
  const off = entries.filter(([, box]) => box.right > view.width + 1 || box.bottom > view.height + 1 || box.left < -1)
    .map(([sel, box]) => ({ sel, right: box.right, bottom: box.bottom, width: box.width, height: box.height }))
  views.push({ view: view.name, width: view.width, height: view.height, pairs, offscreen: off, hud })
}
const plainView = await measure(plain, viewports[0])
const longTitle = await measure(index, viewports[0], async (page) => {
  await page.evaluate(() => {
    document.querySelector('#place-title').textContent = 'USS Dean · bridge'
    document.querySelector('#coords').textContent = '120, 4, 18'
  })
})
const reducedPage = await browser.newPage()
await reducedPage.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
await reducedPage.goto(pathToFileURL(index).href, { waitUntil: 'domcontentloaded' })
const reduced = await reducedPage.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
await browser.close()
console.log(JSON.stringify({ views, plain: plainView, longTitle, reducedMedia: reduced }))

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import puppeteer from 'puppeteer-core'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.md': 'text/plain; charset=utf-8',
  '.gltf': 'model/gltf+json',
  '.ico': 'image/x-icon',
}

const pages = [
  '/plain.html',
  '/porch.html',
  '/island.html',
  '/charter.html',
  '/charter-v7.html',
  '/parking-lot.html',
  '/welcome-book/index.html',
  '/librarian/index.html',
  '/verifier/lantern-glass.html',
  '/atlas/index.html',
  '/workbench/index.html',
  '/village-corners/meal-house.html',
  '/village-corners/sarth-gallery.html',
  '/chronicle-atlas/index.html',
  '/chronicle-atlas/folio/founding-folio.html',
  '/white-house/index.html',
  '/courtroom/index.html',
  '/blueprints/index.html',
  '/ember-studio/index.html',
  '/watchtower/index.html',
  '/census-sim/index.html',
  '/harbor-showcase/index.html',
  '/gatekeeper/door/index.html',
  '/hearing/index.html',
]

const ignored = new Set(['/favicon.ico', '/glass-pockets.json'])

function siteFile(urlPath) {
  const exact = {
    '/plain.html': join(root, 'packages/runtime/plain.html'),
    '/porch.html': join(root, 'packages/runtime/porch.html'),
    '/island.html': join(root, 'packages/runtime/island.html'),
    '/charter.html': join(root, 'packages/runtime/charter.html'),
    '/charter-v7.html': join(root, 'packages/runtime/charter-v7.html'),
    '/parking-lot.html': join(root, 'packages/runtime/parking-lot.html'),
    '/island/island-map.mjs': join(root, 'gatekeeper/island-map.mjs'),
    '/island/clock.mjs': join(root, 'gatekeeper/clock.mjs'),
    '/rules/rules.mjs': join(root, 'rules/rules.mjs'),
    '/shared/plain-nav.mjs': join(root, 'packages/shared/plain-nav.mjs'),
  }
  if (exact[urlPath]) return exact[urlPath]
  const dirs = [
    ['/content/', join(root, 'content')],
    ['/reference/', join(root, 'assets/reference')],
    ['/welcome-book/', join(root, 'welcome-book')],
    ['/librarian/', join(root, 'librarian')],
    ['/verifier/', join(root, 'verifier')],
    ['/atlas/', join(root, 'atlas')],
    ['/workbench/', join(root, 'workbench')],
    ['/village-corners/', join(root, 'village-corners')],
    ['/chronicle-atlas/', join(root, 'chronicle-atlas')],
    ['/white-house/', join(root, 'white-house')],
    ['/courtroom/', join(root, 'courtroom')],
    ['/blueprints/', join(root, 'blueprints')],
    ['/ember-studio/', join(root, 'ember-studio')],
    ['/watchtower/', join(root, 'watchtower')],
    ['/census-sim/', join(root, 'census-sim')],
    ['/harbor-showcase/', join(root, 'harbor-showcase')],
    ['/gatekeeper/', join(root, 'gatekeeper')],
    ['/hearing/', join(root, 'hearing')],
  ]
  for (const [prefix, dir] of dirs) {
    if (!urlPath.startsWith(prefix)) continue
    let rel = decodeURIComponent(urlPath.slice(prefix.length))
    if (rel === '' || rel.endsWith('/')) rel += 'index.html'
    if (rel.includes('..')) return null
    const file = normalize(join(dir, rel))
    if (file !== dir && !file.startsWith(dir + sep)) return null
    return file
  }
  return null
}

function listen() {
  const server = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const file = siteFile(url.pathname)
    if (!file || !existsSync(file) || !statSync(file).isFile()) {
      res.statusCode = 404
      res.end('not found')
      return
    }
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
    res.end(readFileSync(file))
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}

test('public pages open without a console error or a dead asset', async () => {
  const server = await listen()
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--window-size=1280,720'],
  })
  const problems = []
  try {
    for (const path of pages) {
      const page = await browser.newPage()
      const errors = []
      const missed = []
      page.on('pageerror', (err) => errors.push(String(err)))
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return
        if (msg.text().startsWith('Failed to load resource')) return
        errors.push(msg.text())
      })
      page.on('response', (res) => {
        if (res.status() < 400) return
        const pathname = new URL(res.url()).pathname
        if (ignored.has(pathname)) return
        missed.push(`${res.status()} ${pathname}`)
      })
      try {
        await page.goto(base + path, { waitUntil: 'networkidle0', timeout: 20000 })
      } catch (err) {
        errors.push(err.message)
      }
      if (path === '/village-corners/sarth-gallery.html') {
        const art = await page.$eval('#work', (img) => ({
          src: img.getAttribute('src'),
          width: img.naturalWidth,
        }))
        if (!art.src?.startsWith('/reference/') || art.src.includes('/assets/')) {
          errors.push(`gallery src ${art.src}`)
        }
        if (!(art.width > 0)) errors.push('gallery painting did not load')
      }
      if (path === '/plain.html') {
        await page.$eval('#find', (el) => {
          el.value = 'Nessie'
          el.dispatchEvent(new Event('input'))
        })
        await page.focus('#find')
        await page.keyboard.press('ArrowDown')
        const focused = await page.evaluate(() => {
          const node = document.activeElement
          return {
            tag: node?.tagName,
            text: node?.textContent || '',
            hidden: node?.parentElement?.hidden === true,
          }
        })
        const hidden = await page.$$eval('#gates a', (links) => links.filter((link) => link.parentElement.hidden).length)
        if (focused.tag !== 'A' || focused.hidden || !/nessie/i.test(focused.text) || hidden < 1) {
          errors.push(`plain arrows ${JSON.stringify(focused)} hidden ${hidden}`)
        }
      }
      if (errors.length || missed.length) problems.push(`${path}: ${[...errors, ...missed].join(' | ')}`)
      await page.close()
    }
  } finally {
    await browser.close()
    await new Promise((resolve) => server.close(resolve))
  }
  assert.deepEqual(problems, [])
})

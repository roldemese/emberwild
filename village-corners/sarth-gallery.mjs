/**
 * The Sarth Gallery.
 * Art before the venue. Public in-repo works only, oldest by the door.
 * Placards record title, artist or seat, and date. Zoom shows the file as kept.
 * Leaf stays at 0. Nothing from a sealed shelf.
 */

export const ART_ROOT = 'assets/reference'
export const WALL_LIST = 'assets/reference/INDEX.md'
export const ZOOM_STEPS = Object.freeze([1, 2, 3, 4])

const KNOWN = Object.freeze({
  '2026-11-04_0130_painting_tower-watch.jpg': ['Tower watch', '4 Nov 2026'],
  '2026-11-04_0135_painting_refuge-bridge.jpg': ['Refuge bridge', '4 Nov 2026'],
  '2026-11-04_0629_painting_drafting-table.jpg': ['Drafting table', '4 Nov 2026'],
  '2026-11-04_0637_painting_walking-town.jpg': ['Walking town', '4 Nov 2026'],
  '2026-11-04_0647_painting_notebook.jpg': ['Notebook', '4 Nov 2026'],
  '2026-11-04_first_embers_arutha.jpg': ['First embers — Arutha', '4 Nov 2026'],
  '2026-11-04_first_embers_roldemese.jpg': ['First embers — Roldemese', '4 Nov 2026'],
  '2026-11-04_hearth_council.jpg': ['Hearth council', '4 Nov 2026'],
  '2026-11-04_jimmy_gate_tower.jpg': ['Gate tower', '4 Nov 2026'],
  '2026-11-05_free_fish.jpg': ['Fish', '5 Nov 2026'],
  '2026-11-05_free_hearth_lantern.jpg': ['Hearth and lantern', '5 Nov 2026'],
  '2026-11-06_0653_painting_estates_ember.jpg': ['Estate ember gates', '6 Nov 2026'],
  '2026-11-06_0702_painting_emberwild_plot.jpg': ['A plot', '6 Nov 2026'],
  '2026-11-06_0715_lantern_concepts_abc.jpg': ['Lantern concepts', '6 Nov 2026'],
  '2026-11-06_0719_three_ember_set.jpg': ['Three-ember set', '6 Nov 2026'],
  'town_hall.jpg': ['Town hall', 'Nov 2026'],
  'nessie_boathouse.jpg': ['Boathouse', 'Nov 2026'],
  '2026-11-09_1509_auto_at_the_forge.jpg': ['Auto at the Forge', '9 Nov 2026'],
})

const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function isPublicArtName(name) {
  if (typeof name !== 'string') return false
  if (name !== name.trim()) return false
  if (!name || name.includes('/') || name.includes('\\') || name.includes('..')) return false
  if (/sealed/i.test(name)) return false
  return /\.(jpe?g|png|gif|webp|svg)$/i.test(name)
}

export function parseWallList(markdown) {
  const names = []
  for (const line of String(markdown).split(/\r?\n/)) {
    if (/^##\s/.test(line)) break
    const trimmed = line.trim()
    if (!isPublicArtName(trimmed) || names.includes(trimmed)) continue
    names.push(trimmed)
  }
  return names
}

export function seatFromFile(file) {
  const name = String(file).toLowerCase()
  if (name.includes('hearth_council')) return 'Hearth Council'
  if (name.includes('arutha')) return 'Arutha'
  if (name.includes('roldemese')) return 'Roldemese'
  if (name.includes('jimmy')) return 'Jimmy'
  if (name.includes('nessie')) return 'Nessie'
  if (name.includes('gamina')) return 'Gamina'
  if (name.includes('martin')) return 'Martin'
  return 'Open record'
}

function titleFromFilename(file) {
  const stem = file.replace(/\.[a-z0-9]+$/i, '')
  const slug = stem.replace(/^\d{4}-\d{2}-\d{2}(?:_\d+)?_/, '').replace(/^painting_/, '').replace(/^free_/, '')
  const words = slug.split(/[-_]+/).filter(Boolean)
  if (words.length === 0) return 'Untitled'
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}

function dateFromFilename(file) {
  const match = String(file).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return 'Nov 2026'
  const month = MONTHS[Number(match[2])] || match[2]
  return `${Number(match[3])} ${month} ${match[1]}`
}

export function describeWork(file) {
  if (!isPublicArtName(file)) throw new Error(`not a public art file: ${file}`)
  const known = KNOWN[file]
  const title = known ? known[0] : titleFromFilename(file)
  const date = known ? known[1] : dateFromFilename(file)
  return {
    file,
    path: `${ART_ROOT}/${file}`,
    title,
    artistSeat: seatFromFile(file),
    date,
  }
}

export function publicHref(repoPath) {
  if (
    typeof repoPath !== 'string' ||
    repoPath.length === 0 ||
    repoPath.includes('..') ||
    repoPath.includes('\\') ||
    repoPath.includes('://') ||
    repoPath.startsWith('/')
  ) {
    throw new Error('art path leaves the repo')
  }
  const prefix = 'assets/reference/'
  if (!repoPath.startsWith(prefix)) throw new Error('art path leaves the repo')
  const name = repoPath.slice(prefix.length)
  if (!name || name.includes('/')) throw new Error('art path leaves the repo')
  return `/reference/${name}`
}

export async function resolveInsideRepo(repoRoot, rel) {
  const { existsSync, statSync } = await import('node:fs')
  const { isAbsolute, resolve, sep } = await import('node:path')
  if (typeof rel !== 'string' || rel.length === 0 || rel.includes('..') || rel.includes('\\') || rel.includes('://') || isAbsolute(rel)) {
    throw new Error('art path leaves the repo')
  }
  const root = resolve(repoRoot)
  const abs = resolve(root, rel)
  if (abs !== root && !abs.startsWith(root + sep)) throw new Error('art path leaves the repo')
  if (!existsSync(abs) || !statSync(abs).isFile()) throw new Error(`missing art: ${rel}`)
  return abs
}

export async function discoverPublicArt(repoRoot) {
  const { readFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const markdown = readFileSync(join(repoRoot, WALL_LIST), 'utf8')
  const names = parseWallList(markdown)
  const works = []
  for (const file of names) {
    const work = describeWork(file)
    await resolveInsideRepo(repoRoot, work.path)
    works.push(work)
  }
  return works
}

export async function buildManifest(repoRoot) {
  return {
    room: 'The Sarth Gallery',
    custom: 'Art before the venue',
    record: 'Customs of the Hearth A. Art is recorded as data.',
    order: 'oldest by the door',
    artRoot: ART_ROOT,
    leaf: 0,
    works: await discoverPublicArt(repoRoot),
  }
}

export function nextIndex(index, length, delta) {
  if (length <= 0) return 0
  return ((index + delta) % length + length) % length
}

export function zoomLevel(current, direction) {
  let index = 0
  for (let i = 0; i < ZOOM_STEPS.length; i += 1) {
    if (ZOOM_STEPS[i] <= current + 0.001) index = i
  }
  if (!direction) return ZOOM_STEPS[0]
  const next = index + (direction > 0 ? 1 : -1)
  return ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, next))]
}

export function displaySize(natural, fit, level) {
  const safeLevel = ZOOM_STEPS.includes(level) ? level : 1
  if (safeLevel <= 1) {
    const scale = Math.min(fit.width / natural.width, fit.height / natural.height)
    return {
      width: Math.max(1, Math.round(natural.width * scale)),
      height: Math.max(1, Math.round(natural.height * scale)),
      pixelRatio: scale,
      reencoded: false,
    }
  }
  const multiple = safeLevel - 1
  return {
    width: natural.width * multiple,
    height: natural.height * multiple,
    pixelRatio: multiple,
    reencoded: false,
  }
}

export function zoomSource(work, level) {
  return {
    href: publicHref(work.path),
    scale: zoomLevel(level, 0) === 1 && !ZOOM_STEPS.includes(level) ? 1 : level,
    reencoded: false,
  }
}

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export async function bootGallery(doc = globalThis.document) {
  const response = await fetch(new URL('./sarth-manifest.json', import.meta.url))
  if (!response.ok) throw new Error('gallery manifest did not load')
  const manifest = await response.json()
  const works = Array.isArray(manifest.works) ? manifest.works : []
  const index = doc.getElementById('wall-index')
  const frame = doc.getElementById('frame')
  const image = doc.getElementById('work')
  const placard = doc.getElementById('placard')
  const glass = doc.getElementById('glass')
  const zoomImage = doc.getElementById('zoom-work')
  const count = doc.getElementById('wall-count')
  let current = 0
  let level = 1

  function hrefFor(work) {
    return publicHref(work.path)
  }

  function renderIndex() {
    index.innerHTML = works
      .map((work, i) => {
        const currentAttr = i === current ? ' aria-current="true"' : ''
        return `<li><button type="button" data-index="${i}"${currentAttr}><span>${esc(work.title)}</span><small>${esc(work.date)}</small></button></li>`
      })
      .join('')
  }

  function renderWork() {
    const work = works[current]
    if (!work) return
    const href = hrefFor(work)
    image.src = href
    image.alt = `${work.title}. ${work.artistSeat}. ${work.date}.`
    placard.innerHTML = `<p class="kicker">Archivist placard</p><h2>${esc(work.title)}</h2><p class="seat">${esc(work.artistSeat)}</p><p class="date">${esc(work.date)}</p><p class="file">Public file, shown as kept.</p>`
    count.textContent = `${current + 1} of ${works.length}`
    renderIndex()
    const active = index.querySelector('[aria-current="true"]')
    if (active) active.scrollIntoView({ block: 'nearest' })
    if (glass.classList.contains('is-open')) applyZoom()
  }

  function applyZoom() {
    const work = works[current]
    zoomImage.src = hrefFor(work)
    zoomImage.alt = image.alt
    const place = () => {
      const fit = {
        width: Math.max(320, glass.clientWidth - 80),
        height: Math.max(240, glass.clientHeight - 120),
      }
      const natural = {
        width: zoomImage.naturalWidth || fit.width,
        height: zoomImage.naturalHeight || fit.height,
      }
      const size = displaySize(natural, fit, level)
      zoomImage.style.width = `${size.width}px`
      zoomImage.style.height = `${size.height}px`
    }
    if (zoomImage.complete && zoomImage.naturalWidth) place()
    else zoomImage.addEventListener('load', place, { once: true })
  }

  function openGlass(reset) {
    if (reset) level = 1
    glass.classList.add('is-open')
    glass.setAttribute('aria-hidden', 'false')
    applyZoom()
  }

  function closeGlass() {
    glass.classList.remove('is-open')
    glass.setAttribute('aria-hidden', 'true')
    level = 1
  }

  function go(delta) {
    current = nextIndex(current, works.length, delta)
    level = 1
    renderWork()
  }

  index.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button) return
    current = Number(button.dataset.index)
    level = 1
    renderWork()
  })

  doc.getElementById('zoom-in').addEventListener('click', () => {
    level = zoomLevel(level, 1)
    openGlass(false)
  })
  doc.getElementById('zoom-out').addEventListener('click', () => {
    level = zoomLevel(level, -1)
    if (glass.classList.contains('is-open')) applyZoom()
  })
  doc.getElementById('zoom-close').addEventListener('click', closeGlass)
  frame.addEventListener('click', () => openGlass(true))

  doc.addEventListener('keydown', (event) => {
    if (event.target.closest('input, textarea')) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      go(1)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      go(-1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      current = 0
      level = 1
      renderWork()
    } else if (event.key === 'End') {
      event.preventDefault()
      current = Math.max(0, works.length - 1)
      level = 1
      renderWork()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      openGlass(true)
    } else if (event.key === 'Escape') {
      closeGlass()
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      level = zoomLevel(level, 1)
      openGlass(false)
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault()
      level = zoomLevel(level, -1)
      if (glass.classList.contains('is-open')) applyZoom()
    } else if (event.key === '0') {
      level = 1
      if (glass.classList.contains('is-open')) applyZoom()
    }
  })

  renderWork()
}

const inBrowser = typeof document !== 'undefined' && document.getElementById('sarth-gallery')
if (inBrowser) bootGallery(document)

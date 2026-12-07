// Browser wiring for the Emberwild studio. Everything runs
// locally in this page: no network calls, no trackers, no storage
// of personal data. State lives in the URL hash so a seed link
// can be shared by copying the address bar.

import { SEAL_GENERATOR_ID } from './constants.mjs'
import { buildExportFilename } from './export.mjs'
import { drawArtwork } from './render.mjs'
import { ASPECTS, generateArtwork, listGenerators, PALETTES } from './studio.mjs'

const canvas = document.querySelector('#stage')
const ctx = canvas.getContext('2d')
const seedInput = document.querySelector('#seed-input')
const mottoInput = document.querySelector('#motto-input')
const paletteSelect = document.querySelector('#palette-select')
const metaLine = document.querySelector('#art-meta')
const sealBanner = document.querySelector('#seal-banner')
const pngButton = document.querySelector('#download-png')
const svgButton = document.querySelector('#download-svg')
const copyButton = document.querySelector('#copy-link')
const randomButton = document.querySelector('#random-seed')
const generatorButtons = [...document.querySelectorAll('[data-generator]')]
const aspectButtons = [...document.querySelectorAll('[data-aspect]')]

const state = {
  generatorId: 'oak-tapestry',
  seed: 'emberwild-hearth',
  paletteId: 'hearth-amber',
  aspectId: 'wallpaper-16-9',
  motto: 'ROOTED IN HEARTHLIGHT',
  artwork: null,
}

function readHash() {
  try {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    if (params.get('seed')) state.seed = params.get('seed').slice(0, 80)
    if (params.get('palette') && PALETTES.some((p) => p.id === params.get('palette'))) state.paletteId = params.get('palette')
    if (params.get('aspect') && ASPECTS.some((a) => a.id === params.get('aspect'))) state.aspectId = params.get('aspect')
    if (params.get('gen') && listGenerators().some((g) => g.id === params.get('gen'))) state.generatorId = params.get('gen')
    if (params.get('motto')) state.motto = params.get('motto').slice(0, 64)
  } catch {
    // A malformed hash simply leaves the defaults in place.
  }
}

function writeHash() {
  try {
    const params = new URLSearchParams({
      seed: state.seed,
      gen: state.generatorId,
      palette: state.paletteId,
      aspect: state.aspectId,
      motto: state.motto,
    })
    window.history.replaceState(null, '', `#${params.toString()}`)
  } catch {
    // Sharing via the address bar is a convenience, never required.
  }
}

function syncControls() {
  seedInput.value = state.seed
  mottoInput.value = state.motto
  paletteSelect.value = state.paletteId
  for (const button of generatorButtons) {
    const active = button.dataset.generator === state.generatorId
    button.classList.toggle('is-active', active)
    button.setAttribute('aria-pressed', String(active))
  }
  for (const button of aspectButtons) {
    const active = button.dataset.aspect === state.aspectId
    button.classList.toggle('is-active', active)
    button.setAttribute('aria-pressed', String(active))
  }
}

function render() {
  const artwork = generateArtwork({
    generatorId: state.generatorId,
    seed: state.seed,
    paletteId: state.paletteId,
    aspectId: state.aspectId,
    motto: state.motto,
  })
  state.artwork = artwork
  canvas.width = artwork.width
  canvas.height = artwork.height
  canvas.setAttribute('aria-label', `${artwork.title}, seed ${artwork.seed}, ${artwork.width} by ${artwork.height}`)
  drawArtwork(ctx, artwork)
  sealBanner.hidden = artwork.id !== SEAL_GENERATOR_ID
  metaLine.textContent = `${artwork.title} · ${artwork.paletteLabel} · ${artwork.width}×${artwork.height} · Seed “${artwork.seed}” · ${artwork.elements.length} elements · Leaf 🍂 0`
  writeHash()
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 800)
}

pngButton.addEventListener('click', () => {
  if (!state.artwork) return
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, buildExportFilename(state.artwork, 'png'))
  }, 'image/png')
})

svgButton.addEventListener('click', () => {
  if (!state.artwork) return
  const blob = new Blob([state.artwork.svg], { type: 'image/svg+xml;charset=utf-8' })
  downloadBlob(blob, buildExportFilename(state.artwork, 'svg'))
})

randomButton.addEventListener('click', () => {
  const bytes = new Uint8Array(6)
  window.crypto.getRandomValues(bytes)
  state.seed = `ember-${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`
  syncControls()
  render()
})

copyButton.addEventListener('click', async () => {
  writeHash()
  const original = copyButton.textContent
  try {
    await window.navigator.clipboard.writeText(window.location.href)
    copyButton.textContent = 'Link copied'
  } catch {
    seedInput.focus()
    seedInput.select()
    copyButton.textContent = 'Copy the address bar'
  }
  window.setTimeout(() => {
    copyButton.textContent = original
  }, 1600)
})

seedInput.addEventListener('change', () => {
  state.seed = seedInput.value.trim() || 'emberwild-hearth'
  render()
})
seedInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    state.seed = seedInput.value.trim() || 'emberwild-hearth'
    render()
  }
})

let mottoTimer = null
mottoInput.addEventListener('input', () => {
  window.clearTimeout(mottoTimer)
  mottoTimer = window.setTimeout(() => {
    state.motto = mottoInput.value
    render()
  }, 140)
})

paletteSelect.addEventListener('change', () => {
  state.paletteId = paletteSelect.value
  render()
})

for (const button of generatorButtons) {
  button.addEventListener('click', () => {
    state.generatorId = button.dataset.generator
    syncControls()
    render()
  })
}
for (const button of aspectButtons) {
  button.addEventListener('click', () => {
    state.aspectId = button.dataset.aspect
    syncControls()
    render()
  })
}

readHash()
syncControls()
render()

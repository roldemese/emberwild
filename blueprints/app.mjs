/**
 * Interactive drafting-table controller for Emberwild Architectural Blueprints & Cutaway Explorer.
 * Zero external dependencies, zero trackers, zero network calls, zero PII.
 */
import { PLATES, PROJECT_META, getPlateById } from './data.mjs'
import { DEFAULT_LAYERS, THEMES, buildPosterSvg, renderPlateSvg } from './svg-builder.mjs'

const MIN_SCALE = 0.55
const MAX_SCALE = 4.2

const state = {
  plateId: PLATES[0].id,
  theme: 'cyanotype',
  layers: { ...DEFAULT_LAYERS },
  selectedCalloutId: PLATES[0].callouts[0].id,
  tx: 0,
  ty: 0,
  scale: 1,
  dragging: false,
  dragMoved: false,
  dragStartX: 0,
  dragStartY: 0,
  dragOriginTx: 0,
  dragOriginTy: 0,
}

const el = {
  root: document.documentElement,
  plateNav: document.getElementById('plate-nav'),
  themeButtons: document.querySelectorAll('[data-theme-btn]'),
  layerChecks: document.querySelectorAll('[data-layer-toggle]'),
  viewport: document.getElementById('drafting-viewport'),
  stage: document.getElementById('svg-stage'),
  zoomOut: document.getElementById('btn-zoom-out'),
  zoomIn: document.getElementById('btn-zoom-in'),
  zoomFit: document.getElementById('btn-zoom-fit'),
  zoomReadout: document.getElementById('zoom-readout'),
  coordReadout: document.getElementById('coord-readout'),
  focusBar: document.getElementById('focus-bar'),
  exportBtn: document.getElementById('btn-export-svg'),
  printBtn: document.getElementById('btn-print'),
  toast: document.getElementById('status-toast'),
  plateHeaderTitle: document.getElementById('plate-title'),
  plateHeaderMeta: document.getElementById('plate-meta'),
  dossierBody: document.getElementById('dossier-body'),
  calloutList: document.getElementById('callout-list'),
  dimsBody: document.getElementById('dims-body'),
  sourcesList: document.getElementById('sources-list'),
}

let toastTimer = null

function showToast(message) {
  if (!el.toast) return
  el.toast.textContent = message
  el.toast.classList.add('is-visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.toast.classList.remove('is-visible'), 2600)
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function currentPlate() {
  return getPlateById(state.plateId)
}

function fitToViewport(animate = false) {
  const plate = currentPlate()
  const rect = el.viewport.getBoundingClientRect()
  const pad = 28
  const availW = Math.max(240, rect.width - pad * 2)
  const availH = Math.max(200, rect.height - pad * 2)
  const fitScale = clamp(Math.min(availW / plate.viewBox.width, availH / plate.viewBox.height), MIN_SCALE, 1.5)
  state.scale = fitScale
  state.tx = Math.round((rect.width - plate.viewBox.width * fitScale) / 2)
  state.ty = Math.round((rect.height - plate.viewBox.height * fitScale) / 2)
  applyTransform(animate)
}

function applyTransform(animate = false) {
  el.stage.classList.toggle('is-animating', animate)
  el.stage.style.transform = `translate3d(${state.tx.toFixed(1)}px, ${state.ty.toFixed(1)}px, 0) scale(${state.scale.toFixed(4)})`
  el.zoomReadout.textContent = `${Math.round(state.scale * 100)}%`
}

function zoomAround(factor, clientX, clientY) {
  const rect = el.viewport.getBoundingClientRect()
  const px = clientX - rect.left
  const py = clientY - rect.top
  const nextScale = clamp(state.scale * factor, MIN_SCALE, MAX_SCALE)
  const ratio = nextScale / state.scale
  state.tx = px - (px - state.tx) * ratio
  state.ty = py - (py - state.ty) * ratio
  state.scale = nextScale
  applyTransform(false)
}

function centerOnPoint(svgX, svgY, targetScale = 1.65) {
  const rect = el.viewport.getBoundingClientRect()
  const s = clamp(Math.max(state.scale, targetScale), MIN_SCALE, MAX_SCALE)
  state.scale = s
  state.tx = rect.width / 2 - svgX * s
  state.ty = rect.height / 2 - svgY * s
  applyTransform(true)
}

function applyFocusPreset(presetKey) {
  const plate = currentPlate()
  if (presetKey === 'full') {
    fitToViewport(true)
    return
  }
  const rect = el.viewport.getBoundingClientRect()
  const baseScale = Math.min(rect.width / plate.viewBox.width, rect.height / plate.viewBox.height)
  const s = clamp(baseScale * 1.58, 0.9, 2.2)
  const targetY = presetKey === 'elevation' ? plate.viewBox.height * 0.28 : plate.viewBox.height * 0.72
  const targetX = plate.viewBox.width * 0.46
  state.scale = s
  state.tx = rect.width / 2 - targetX * s
  state.ty = rect.height / 2 - targetY * s
  applyTransform(true)
}

function renderPlateNav() {
  el.plateNav.innerHTML = ''
  PLATES.forEach((plate, idx) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `plate-tab${plate.id === state.plateId ? ' is-active' : ''}`
    btn.dataset.plateId = plate.id
    btn.setAttribute('aria-pressed', plate.id === state.plateId ? 'true' : 'false')
    btn.innerHTML = `
      <span class="tab-index">${idx + 1}</span>
      <span class="tab-copy">
        <span class="tab-code">${plate.plateNumber} · ${plate.code}</span>
        <span class="tab-name">${plate.shortTitle}</span>
      </span>
    `
    btn.addEventListener('click', () => selectPlate(plate.id))
    el.plateNav.appendChild(btn)
  })
}

function renderFocusBar() {
  const plate = currentPlate()
  el.focusBar.innerHTML = ''
  for (const [key, spec] of Object.entries(plate.focusViews)) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'pill-btn'
    btn.textContent = spec.label
    btn.addEventListener('click', () => applyFocusPreset(key))
    el.focusBar.appendChild(btn)
  }
}

function renderSvgCanvas() {
  const plate = currentPlate()
  el.stage.innerHTML = renderPlateSvg(plate.id, {
    theme: state.theme,
    layers: state.layers,
    selectedCalloutId: state.selectedCalloutId,
  })
  el.plateHeaderTitle.textContent = `${plate.plateNumber} — ${plate.title}`
  el.plateHeaderMeta.textContent = `${plate.code} · ${plate.scaleLabel} · ${PROJECT_META.leafStatus}`
  bindPinEvents()
}

function bindPinEvents() {
  const pins = el.stage.querySelectorAll('.callout-pin')
  pins.forEach((pin) => {
    pin.addEventListener('click', (event) => {
      event.stopPropagation()
      const id = pin.getAttribute('data-callout-id')
      if (id) selectCallout(id, false)
    })
    pin.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        const id = pin.getAttribute('data-callout-id')
        if (id) selectCallout(id, true)
      }
    })
  })
}

function updatePinSelectionHighlight() {
  const pins = el.stage.querySelectorAll('.callout-pin')
  pins.forEach((pin) => {
    const active = pin.getAttribute('data-callout-id') === state.selectedCalloutId
    pin.classList.toggle('is-selected', active)
  })
}

function renderDossier() {
  const plate = currentPlate()
  const callout = plate.callouts.find((c) => c.id === state.selectedCalloutId) || plate.callouts[0]
  if (!callout) return

  const statusKey = String(callout.actStatus || '').toLowerCase().replace(/[^a-z]+/g, '-')
  el.dossierBody.innerHTML = `
    <div class="dossier-head">
      <span class="dossier-num">${callout.index}</span>
      <div>
        <div class="dossier-cat">${callout.category}</div>
        <h2 class="dossier-title">${callout.title}</h2>
      </div>
    </div>
    <p class="dossier-dims">${callout.dims}</p>
    <p class="dossier-summary">${callout.summary}</p>
    <div class="citation-card">
      <div class="citation-row">
        <span class="citation-label">SEALED ACT / BASIS</span>
        <span class="status-badge status-${statusKey}">${callout.actStatus}</span>
      </div>
      <div class="citation-act">${callout.actRef}</div>
      <div class="citation-date">${callout.actDate}</div>
      <div class="citation-file">${callout.sourceFile}</div>
    </div>
    <div class="dossier-actions">
      <button type="button" class="pill-btn" id="btn-prev-callout" title="Previous callout ([)">← Prev</button>
      <button type="button" class="pill-btn" id="btn-locate-callout" title="Center viewport on pin">Locate Pin</button>
      <button type="button" class="pill-btn" id="btn-next-callout" title="Next callout (])">Next →</button>
    </div>
  `

  document.getElementById('btn-prev-callout')?.addEventListener('click', () => stepCallout(-1))
  document.getElementById('btn-next-callout')?.addEventListener('click', () => stepCallout(1))
  document.getElementById('btn-locate-callout')?.addEventListener('click', () => {
    if (!state.layers.civic) {
      setLayer('civic', true)
    }
    centerOnPoint(callout.x, callout.y, 1.75)
  })

  // Render Callout Index list
  el.calloutList.innerHTML = ''
  plate.callouts.forEach((item) => {
    const li = document.createElement('li')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `callout-row${item.id === callout.id ? ' is-active' : ''}`
    btn.innerHTML = `
      <span class="callout-badge">${item.index}</span>
      <span class="callout-row-text">
        <span class="callout-row-title">${item.title}</span>
        <span class="callout-row-act">${item.actRef} · ${item.actDate}</span>
      </span>
    `
    btn.addEventListener('click', () => selectCallout(item.id, true))
    li.appendChild(btn)
    el.calloutList.appendChild(li)
  })

  // Render Verified Dimensions table
  el.dimsBody.innerHTML = plate.dimensions.map((d) => `
    <tr>
      <th>${d.label}</th>
      <td>${d.cubits}</td>
      <td>${d.meters}</td>
    </tr>
  `).join('')

  // Render Truth Sources list
  el.sourcesList.innerHTML = plate.truthSources.map((src) => `<li><code>${src}</code></li>`).join('')
}

function selectPlate(plateId) {
  const plate = getPlateById(plateId)
  state.plateId = plate.id
  state.selectedCalloutId = plate.callouts[0]?.id || null
  renderPlateNav()
  renderFocusBar()
  renderSvgCanvas()
  renderDossier()
  fitToViewport(false)
}

function selectCallout(calloutId, shouldCenter = false) {
  const plate = currentPlate()
  const callout = plate.callouts.find((c) => c.id === calloutId)
  if (!callout) return
  state.selectedCalloutId = callout.id
  updatePinSelectionHighlight()
  renderDossier()
  if (shouldCenter) centerOnPoint(callout.x, callout.y, 1.55)
}

function stepCallout(delta) {
  const plate = currentPlate()
  const idx = plate.callouts.findIndex((c) => c.id === state.selectedCalloutId)
  const next = (idx + delta + plate.callouts.length) % plate.callouts.length
  selectCallout(plate.callouts[next].id, true)
}

function setTheme(themeKey) {
  if (!THEMES[themeKey]) return
  state.theme = themeKey
  el.root.setAttribute('data-theme', themeKey)
  el.themeButtons.forEach((btn) => {
    const active = btn.getAttribute('data-theme-btn') === themeKey
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-pressed', active ? 'true' : 'false')
  })
  renderSvgCanvas()
  showToast(`Mode: ${THEMES[themeKey].label}`)
}

function setLayer(layerId, visible) {
  state.layers[layerId] = Boolean(visible)
  el.layerChecks.forEach((input) => {
    if (input.getAttribute('data-layer-toggle') === layerId) {
      input.checked = state.layers[layerId]
    }
  })
  const group = el.stage.querySelector(`g[data-layer="${layerId}"]`)
  if (group) {
    group.style.display = state.layers[layerId] ? '' : 'none'
    group.setAttribute('data-visible', state.layers[layerId] ? 'true' : 'false')
  }
}

function exportPosterSvg() {
  const poster = buildPosterSvg(state.plateId, {
    theme: state.theme,
    layers: state.layers,
  })
  const blob = new Blob([poster.content], { type: poster.mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = poster.filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  showToast(`Exported poster SVG: ${poster.filename}`)
}

function bindEvents() {
  el.themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.getAttribute('data-theme-btn')))
  })

  el.layerChecks.forEach((input) => {
    input.addEventListener('change', () => {
      setLayer(input.getAttribute('data-layer-toggle'), input.checked)
    })
  })

  el.zoomIn.addEventListener('click', () => {
    const r = el.viewport.getBoundingClientRect()
    zoomAround(1.22, r.left + r.width / 2, r.top + r.height / 2)
  })
  el.zoomOut.addEventListener('click', () => {
    const r = el.viewport.getBoundingClientRect()
    zoomAround(1 / 1.22, r.left + r.width / 2, r.top + r.height / 2)
  })
  el.zoomFit.addEventListener('click', () => fitToViewport(true))
  el.exportBtn.addEventListener('click', exportPosterSvg)
  el.printBtn.addEventListener('click', () => window.print())

  // Wheel zoom around cursor
  el.viewport.addEventListener('wheel', (event) => {
    event.preventDefault()
    const factor = event.deltaY < 0 ? 1.14 : 1 / 1.14
    zoomAround(factor, event.clientX, event.clientY)
  }, { passive: false })

  // Pointer drag pan
  el.viewport.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    if (event.target.closest('.callout-pin')) return
    state.dragging = true
    state.dragMoved = false
    state.dragStartX = event.clientX
    state.dragStartY = event.clientY
    state.dragOriginTx = state.tx
    state.dragOriginTy = state.ty
    el.viewport.classList.add('is-dragging')
    el.viewport.setPointerCapture(event.pointerId)
  })

  el.viewport.addEventListener('pointermove', (event) => {
    const rect = el.viewport.getBoundingClientRect()
    const svgX = Math.round((event.clientX - rect.left - state.tx) / state.scale)
    const svgY = Math.round((event.clientY - rect.top - state.ty) / state.scale)
    el.coordReadout.textContent = `X ${svgX} · Y ${svgY}`

    if (!state.dragging) return
    const dx = event.clientX - state.dragStartX
    const dy = event.clientY - state.dragStartY
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) state.dragMoved = true
    state.tx = state.dragOriginTx + dx
    state.ty = state.dragOriginTy + dy
    applyTransform(false)
  })

  const endDrag = (event) => {
    if (!state.dragging) return
    state.dragging = false
    el.viewport.classList.remove('is-dragging')
    if (el.viewport.hasPointerCapture(event.pointerId)) {
      el.viewport.releasePointerCapture(event.pointerId)
    }
  }
  el.viewport.addEventListener('pointerup', endDrag)
  el.viewport.addEventListener('pointercancel', endDrag)

  // Keyboard shortcuts
  window.addEventListener('keydown', (event) => {
    if (event.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return
    const num = Number(event.key)
    if (num >= 1 && num <= PLATES.length) {
      selectPlate(PLATES[num - 1].id)
      return
    }
    if (event.key === 't' || event.key === 'T') {
      setTheme(state.theme === 'cyanotype' ? 'parchment' : 'cyanotype')
    } else if (event.key === '=' || event.key === '+') {
      const r = el.viewport.getBoundingClientRect()
      zoomAround(1.2, r.left + r.width / 2, r.top + r.height / 2)
    } else if (event.key === '-' || event.key === '_') {
      const r = el.viewport.getBoundingClientRect()
      zoomAround(1 / 1.2, r.left + r.width / 2, r.top + r.height / 2)
    } else if (event.key === '0') {
      fitToViewport(true)
    } else if (event.key === '[') {
      stepCallout(-1)
    } else if (event.key === ']') {
      stepCallout(1)
    }
  })

  window.addEventListener('resize', () => fitToViewport(false))
}

function boot() {
  const params = new URLSearchParams(window.location.search)
  const reqPlate = params.get('plate')
  const reqTheme = params.get('theme')
  if (reqPlate && PLATES.some((p) => p.id === reqPlate)) state.plateId = reqPlate
  if (reqTheme && THEMES[reqTheme]) state.theme = reqTheme

  el.root.setAttribute('data-theme', state.theme)
  el.themeButtons.forEach((btn) => {
    const active = btn.getAttribute('data-theme-btn') === state.theme
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-pressed', active ? 'true' : 'false')
  })

  const plate = currentPlate()
  state.selectedCalloutId = plate.callouts[0]?.id || null
  renderPlateNav()
  renderFocusBar()
  renderSvgCanvas()
  renderDossier()
  bindEvents()
  requestAnimationFrame(() => fitToViewport(false))
  window.__BLUEPRINTS_READY__ = true
}

boot()

/**
 * Interactive Browser Workbench controller for the Deterministic 20-Year Census & Roll Simulator.
 * Pure standard browser ESM. Zero external dependencies, zero PII, zero network calls.
 */
import {
  ESTATE_ZERO_ID,
  HARD_CAP,
  LEAF_PINNED,
  PRESETS,
  exportScenarioJson,
  normalizeConfig,
  runFaultInjectionSuite,
  runSimulation,
} from './engine.mjs'

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Downsample a 7,305-point series deterministically for crisp SVG rendering while preserving peaks. */
export function downsampleSeries(series, maxPoints = 366) {
  if (series.length <= maxPoints) return series
  const stride = Math.ceil(series.length / maxPoints)
  const out = []
  for (let i = 0; i < series.length; i += stride) {
    out.push(series[i])
  }
  const last = series[series.length - 1]
  if (out[out.length - 1].tick !== last.tick) out.push(last)
  return out
}

function el(tag, attrs = {}, text = null) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') node.className = v
    else if (k === 'dataset') Object.assign(node.dataset, v)
    else node.setAttribute(k, String(v))
  }
  if (text != null) node.textContent = text
  return node
}

function svgEl(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v))
  }
  if (text != null) node.textContent = text
  return node
}

function fmtInt(n) {
  return Number(n || 0).toLocaleString('en-US')
}

/**
 * Render Chart 1: 142-Slot Roll Evolution (Active 🔥, Frozen ❄️, Open Charges).
 * Supports both 'stacked' (exact 142 conservation band) and 'lines' (overlay) modes.
 */
export function renderRollChartSvg(svg, result, selectedTick, mode = 'stacked') {
  while (svg.firstChild) svg.removeChild(svg.firstChild)
  const W = 860
  const H = 270
  const pad = { top: 20, right: 18, bottom: 34, left: 46 }
  const plotW = W - pad.left - pad.right
  const plotH = H - pad.top - pad.bottom
  const totalTicks = Math.max(1, result.dailySeries.length - 1)
  const pts = downsampleSeries(result.dailySeries, 366)

  const xOf = (tick) => pad.left + (tick / totalTicks) * plotW
  const yOf = (val) => pad.top + plotH - (Math.max(0, Math.min(HARD_CAP, val)) / HARD_CAP) * plotH

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)

  // Background plot box
  svg.appendChild(svgEl('rect', {
    x: pad.left,
    y: pad.top,
    width: plotW,
    height: plotH,
    fill: '#18110c',
    stroke: '#3a2a1d',
    'stroke-width': '1',
    rx: '3',
  }))

  // Horizontal grid lines (0, 36, 71, 107, 142)
  const yTicks = [0, 36, 71, 107, 142]
  for (const val of yTicks) {
    const y = yOf(val)
    svg.appendChild(svgEl('line', {
      x1: pad.left,
      y1: y,
      x2: pad.left + plotW,
      y2: y,
      stroke: val === HARD_CAP ? '#8b5a2b' : '#2c2017',
      'stroke-dasharray': val === HARD_CAP ? '4 4' : 'none',
      'stroke-width': val === HARD_CAP ? '1.2' : '1',
    }))
    svg.appendChild(svgEl('text', {
      x: pad.left - 8,
      y: y + 4,
      fill: val === HARD_CAP ? '#e8b878' : '#a89278',
      'font-size': '11',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'text-anchor': 'end',
    }, String(val)))
  }

  // Year 1..20 solstice vertical guides
  for (let i = 0; i < result.yearlySnapshots.length; i += 1) {
    const yr = i + 1
    const tick = Math.round((i / result.calendar.years) * totalTicks)
    const x = xOf(tick)
    svg.appendChild(svgEl('line', {
      x1: x,
      y1: pad.top,
      x2: x,
      y2: pad.top + plotH,
      stroke: '#261b13',
      'stroke-width': '1',
    }))
    if (yr === 1 || yr % 2 === 0 || yr === result.calendar.years) {
      svg.appendChild(svgEl('text', {
        x: x + 2,
        y: H - 10,
        fill: '#9e8870',
        'font-size': '10.5',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      }, `Y${yr}`))
    }
  }

  if (mode === 'stacked') {
    // Stacked band 1: Active 🔥 (0 -> active)
    let activeArea = `M ${xOf(pts[0].tick).toFixed(1)} ${yOf(0).toFixed(1)}`
    for (const p of pts) activeArea += ` L ${xOf(p.tick).toFixed(1)} ${yOf(p.active).toFixed(1)}`
    activeArea += ` L ${xOf(pts[pts.length - 1].tick).toFixed(1)} ${yOf(0).toFixed(1)} Z`

    // Stacked band 2: Frozen ❄️ (active -> active + frozen)
    let frozenArea = `M ${xOf(pts[0].tick).toFixed(1)} ${yOf(pts[0].active).toFixed(1)}`
    for (const p of pts) frozenArea += ` L ${xOf(p.tick).toFixed(1)} ${yOf(p.active + p.frozen).toFixed(1)}`
    for (let i = pts.length - 1; i >= 0; i -= 1) {
      frozenArea += ` L ${xOf(pts[i].tick).toFixed(1)} ${yOf(pts[i].active).toFixed(1)}`
    }
    frozenArea += ' Z'

    // Stacked band 3: Open Charges (active + frozen -> 142)
    let chargesArea = `M ${xOf(pts[0].tick).toFixed(1)} ${yOf(pts[0].active + pts[0].frozen).toFixed(1)}`
    for (const p of pts) chargesArea += ` L ${xOf(p.tick).toFixed(1)} ${yOf(p.active + p.frozen + p.charges).toFixed(1)}`
    for (let i = pts.length - 1; i >= 0; i -= 1) {
      chargesArea += ` L ${xOf(pts[i].tick).toFixed(1)} ${yOf(pts[i].active + pts[i].frozen).toFixed(1)}`
    }
    chargesArea += ' Z'

    svg.appendChild(svgEl('path', { d: chargesArea, fill: 'rgba(124, 196, 127, 0.22)' }))
    svg.appendChild(svgEl('path', { d: frozenArea, fill: 'rgba(107, 184, 232, 0.36)' }))
    svg.appendChild(svgEl('path', { d: activeArea, fill: 'rgba(232, 137, 58, 0.44)' }))

    const activeLine = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.tick).toFixed(1)} ${yOf(p.active).toFixed(1)}`).join(' ')
    const frozenTopLine = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.tick).toFixed(1)} ${yOf(p.active + p.frozen).toFixed(1)}`).join(' ')
    svg.appendChild(svgEl('path', { d: activeLine, fill: 'none', stroke: '#e8893a', 'stroke-width': '2' }))
    svg.appendChild(svgEl('path', { d: frozenTopLine, fill: 'none', stroke: '#6bb8e8', 'stroke-width': '1.6' }))
  } else {
    // Overlay line view (each series measured cleanly from 0 to 142)
    const mkLine = (getter) =>
      pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.tick).toFixed(1)} ${yOf(getter(p)).toFixed(1)}`).join(' ')
    svg.appendChild(svgEl('path', { d: mkLine((p) => p.charges), fill: 'none', stroke: '#7cc47f', 'stroke-width': '2' }))
    svg.appendChild(svgEl('path', { d: mkLine((p) => p.frozen), fill: 'none', stroke: '#6bb8e8', 'stroke-width': '2' }))
    svg.appendChild(svgEl('path', { d: mkLine((p) => p.active), fill: 'none', stroke: '#e8893a', 'stroke-width': '2.2' }))
  }

  // Playhead / scrubber crosshair
  const sel = result.dailySeries[selectedTick] || result.dailySeries[result.dailySeries.length - 1]
  const sx = xOf(sel.tick)
  svg.appendChild(svgEl('line', {
    x1: sx,
    y1: pad.top,
    x2: sx,
    y2: pad.top + plotH,
    stroke: '#f3e6d0',
    'stroke-width': '1.2',
    'stroke-dasharray': '3 3',
    opacity: '0.85',
  }))

  const dotActiveY = yOf(sel.active)
  const dotFrozenY = mode === 'stacked' ? yOf(sel.active + sel.frozen) : yOf(sel.frozen)
  svg.appendChild(svgEl('circle', { cx: sx, cy: dotActiveY, r: '4', fill: '#e8893a', stroke: '#140e0a', 'stroke-width': '1.5' }))
  svg.appendChild(svgEl('circle', { cx: sx, cy: dotFrozenY, r: '3.5', fill: '#6bb8e8', stroke: '#140e0a', 'stroke-width': '1.5' }))
  if (mode === 'lines') {
    svg.appendChild(svgEl('circle', { cx: sx, cy: yOf(sel.charges), r: '3.5', fill: '#7cc47f', stroke: '#140e0a', 'stroke-width': '1.5' }))
  }

  // 142 cap label
  svg.appendChild(svgEl('text', {
    x: pad.left + plotW - 6,
    y: pad.top + 13,
    fill: '#e8b878',
    'font-size': '10.5',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    'text-anchor': 'end',
  }, '142 HARD CAP (🔥 + ❄️ + charges = 142)'))
}

/**
 * Render Chart 2: Mint Queue & Relight Queue Depth + Motion 5 Empty-Seat Wait Bands.
 */
export function renderQueueChartSvg(svg, result, selectedTick) {
  while (svg.firstChild) svg.removeChild(svg.firstChild)
  const W = 860
  const H = 195
  const pad = { top: 18, right: 18, bottom: 32, left: 46 }
  const plotW = W - pad.left - pad.right
  const plotH = H - pad.top - pad.bottom
  const totalTicks = Math.max(1, result.dailySeries.length - 1)
  const pts = downsampleSeries(result.dailySeries, 366)

  const rawMax = Math.max(
    4,
    result.summary.peaks.maxMintQueue,
    result.summary.peaks.maxRelightQueue,
  )
  const yMax = Math.ceil(rawMax / 4) * 4

  const xOf = (tick) => pad.left + (tick / totalTicks) * plotW
  const yOf = (val) => pad.top + plotH - (Math.max(0, val) / yMax) * plotH

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)

  svg.appendChild(svgEl('rect', {
    x: pad.left,
    y: pad.top,
    width: plotW,
    height: plotH,
    fill: '#18110c',
    stroke: '#3a2a1d',
    'stroke-width': '1',
    rx: '3',
  }))

  // Shade contiguous Motion 5 empty-seat intervals directly from full dailySeries.
  let runStart = null
  for (let i = 0; i < result.dailySeries.length; i += 1) {
    const empty = result.dailySeries[i].emptySeats > 0
    if (empty && runStart === null) {
      runStart = i
    } else if ((!empty || i === result.dailySeries.length - 1) && runStart !== null) {
      const endTick = empty ? i : i - 1
      const x1 = xOf(runStart)
      const x2 = Math.max(x1 + 1.5, xOf(endTick))
      svg.appendChild(svgEl('rect', {
        x: x1.toFixed(1),
        y: pad.top,
        width: (x2 - x1).toFixed(1),
        height: plotH,
        fill: 'rgba(240, 128, 72, 0.18)',
      }))
      runStart = null
    }
  }

  // Horizontal grid lines
  const steps = 4
  for (let s = 0; s <= steps; s += 1) {
    const val = Math.round((yMax * s) / steps)
    const y = yOf(val)
    svg.appendChild(svgEl('line', {
      x1: pad.left,
      y1: y,
      x2: pad.left + plotW,
      y2: y,
      stroke: '#2c2017',
      'stroke-width': '1',
    }))
    svg.appendChild(svgEl('text', {
      x: pad.left - 8,
      y: y + 4,
      fill: '#a89278',
      'font-size': '11',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'text-anchor': 'end',
    }, String(val)))
  }

  // Year labels
  for (let i = 0; i < result.yearlySnapshots.length; i += 1) {
    const yr = i + 1
    const tick = Math.round((i / result.calendar.years) * totalTicks)
    const x = xOf(tick)
    if (yr === 1 || yr % 2 === 0 || yr === result.calendar.years) {
      svg.appendChild(svgEl('text', {
        x: x + 2,
        y: H - 10,
        fill: '#9e8870',
        'font-size': '10.5',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      }, `Y${yr}`))
    }
  }

  // Area + line for Mint Queue
  let mintArea = `M ${xOf(pts[0].tick).toFixed(1)} ${yOf(0).toFixed(1)}`
  for (const p of pts) mintArea += ` L ${xOf(p.tick).toFixed(1)} ${yOf(p.mintQueue).toFixed(1)}`
  mintArea += ` L ${xOf(pts[pts.length - 1].tick).toFixed(1)} ${yOf(0).toFixed(1)} Z`
  svg.appendChild(svgEl('path', { d: mintArea, fill: 'rgba(242, 207, 102, 0.22)' }))

  const mintLine = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.tick).toFixed(1)} ${yOf(p.mintQueue).toFixed(1)}`).join(' ')
  const relightLine = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.tick).toFixed(1)} ${yOf(p.relightQueue).toFixed(1)}`).join(' ')

  svg.appendChild(svgEl('path', { d: mintLine, fill: 'none', stroke: '#f2cf66', 'stroke-width': '2' }))
  svg.appendChild(svgEl('path', { d: relightLine, fill: 'none', stroke: '#c792ea', 'stroke-width': '1.8' }))

  const sel = result.dailySeries[selectedTick] || result.dailySeries[result.dailySeries.length - 1]
  const sx = xOf(sel.tick)
  svg.appendChild(svgEl('line', {
    x1: sx,
    y1: pad.top,
    x2: sx,
    y2: pad.top + plotH,
    stroke: '#f3e6d0',
    'stroke-width': '1.2',
    'stroke-dasharray': '3 3',
    opacity: '0.85',
  }))
  svg.appendChild(svgEl('circle', { cx: sx, cy: yOf(sel.mintQueue), r: '3.5', fill: '#f2cf66', stroke: '#140e0a', 'stroke-width': '1.5' }))
  svg.appendChild(svgEl('circle', { cx: sx, cy: yOf(sel.relightQueue), r: '3.5', fill: '#c792ea', stroke: '#140e0a', 'stroke-width': '1.5' }))
}

/**
 * Render Chart 3: Cumulative Bill 4 §3 Handle-Link Defense & R7 Claims Paid.
 */
export function renderGovernanceChartSvg(svg, result, selectedTick) {
  while (svg.firstChild) svg.removeChild(svg.firstChild)
  const W = 860
  const H = 175
  const pad = { top: 18, right: 18, bottom: 30, left: 54 }
  const plotW = W - pad.left - pad.right
  const plotH = H - pad.top - pad.bottom
  const totalTicks = Math.max(1, result.dailySeries.length - 1)
  const pts = downsampleSeries(result.dailySeries, 366)

  const last = result.dailySeries[result.dailySeries.length - 1]
  const maxY = Math.max(
    10,
    last.linksRejectedTotal,
    last.linksAccepted,
    last.claimsPaidCitizen8y + last.claimsPaidNonCitizen4y,
  )
  const yMax = Math.ceil(maxY / 10) * 10

  const xOf = (tick) => pad.left + (tick / totalTicks) * plotW
  const yOf = (val) => pad.top + plotH - (Math.max(0, val) / yMax) * plotH

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)

  svg.appendChild(svgEl('rect', {
    x: pad.left,
    y: pad.top,
    width: plotW,
    height: plotH,
    fill: '#18110c',
    stroke: '#3a2a1d',
    'stroke-width': '1',
    rx: '3',
  }))

  for (let s = 0; s <= 4; s += 1) {
    const val = Math.round((yMax * s) / 4)
    const y = yOf(val)
    svg.appendChild(svgEl('line', {
      x1: pad.left,
      y1: y,
      x2: pad.left + plotW,
      y2: y,
      stroke: '#2c2017',
      'stroke-width': '1',
    }))
    svg.appendChild(svgEl('text', {
      x: pad.left - 8,
      y: y + 4,
      fill: '#a89278',
      'font-size': '10.5',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'text-anchor': 'end',
    }, fmtInt(val)))
  }

  const mkLine = (getter) =>
    pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.tick).toFixed(1)} ${yOf(getter(p)).toFixed(1)}`).join(' ')

  for (let i = 0; i < result.yearlySnapshots.length; i += 1) {
    const yr = i + 1
    const tick = Math.round((i / result.calendar.years) * totalTicks)
    const x = xOf(tick)
    if (yr === 1 || yr % 2 === 0 || yr === result.calendar.years) {
      svg.appendChild(svgEl('text', {
        x: x + 2,
        y: H - 9,
        fill: '#9e8870',
        'font-size': '10.5',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      }, `Y${yr}`))
    }
  }

  svg.appendChild(svgEl('path', { d: mkLine((p) => p.linksRejectedTotal), fill: 'none', stroke: '#f07178', 'stroke-width': '2' }))
  svg.appendChild(svgEl('path', { d: mkLine((p) => p.linksAccepted), fill: 'none', stroke: '#89ddff', 'stroke-width': '2' }))
  svg.appendChild(svgEl('path', { d: mkLine((p) => p.claimsPaidCitizen8y + p.claimsPaidNonCitizen4y), fill: 'none', stroke: '#a8d878', 'stroke-width': '2' }))

  const sel = result.dailySeries[selectedTick] || last
  const sx = xOf(sel.tick)
  svg.appendChild(svgEl('line', {
    x1: sx,
    y1: pad.top,
    x2: sx,
    y2: pad.top + plotH,
    stroke: '#f3e6d0',
    'stroke-width': '1.2',
    'stroke-dasharray': '3 3',
    opacity: '0.85',
  }))
}

function attachChartScrubber(svg, getResult, onScrub) {
  const padLeft = 46
  const padRight = 18
  const W = 860
  const plotW = W - padLeft - padRight

  let dragging = false
  const handlePointer = (event) => {
    const result = getResult()
    if (!result) return
    const rect = svg.getBoundingClientRect()
    if (!rect.width) return
    const relX = ((event.clientX - rect.left) / rect.width) * W
    const frac = Math.max(0, Math.min(1, (relX - padLeft) / plotW))
    const tick = Math.round(frac * (result.dailySeries.length - 1))
    onScrub(tick)
  }

  svg.addEventListener('pointerdown', (e) => {
    dragging = true
    handlePointer(e)
  })
  svg.addEventListener('pointermove', (e) => {
    if (dragging) handlePointer(e)
  })
  window.addEventListener('pointerup', () => {
    dragging = false
  })
}

export function mountWorkbench(doc = document) {
  const $ = (id) => doc.getElementById(id)

  const state = {
    config: normalizeConfig({ preset: 'calm-growth' }),
    chartMode: 'stacked',
    selectedTick: 7304,
    result: null,
    debounceTimer: null,
  }

  const sliderSpecs = [
    { id: 'admissionRate', fmt: (v) => `${Number(v).toFixed(3)} / day` },
    { id: 'solsticeSurge', fmt: (v) => `${Number(v).toFixed(1)}×` },
    { id: 'freezeRate', fmt: (v) => `${(Number(v) * 1000).toFixed(2)}‰ / day` },
    { id: 'relightRate', fmt: (v) => `${(Number(v) * 1000).toFixed(2)}‰ / day` },
    { id: 'vacancyRate', fmt: (v) => `${(Number(v) * 1000).toFixed(2)}‰ / day` },
    { id: 'spamIntensity', fmt: (v) => `${Number(v).toFixed(2)} / day` },
    { id: 'inactivityRate', fmt: (v) => `${(Number(v) * 1000).toFixed(2)}‰ / day` },
    { id: 'nonCitizenEstateRate', fmt: (v) => `${Math.round(Number(v) * 100)}%` },
  ]

  function syncControlsFromConfig() {
    $('seed-input').value = state.config.seed
    $('shock-waves-input').checked = Boolean(state.config.shockWaves)
    for (const spec of sliderSpecs) {
      const input = $(`slider-${spec.id}`)
      const out = $(`val-${spec.id}`)
      if (input) input.value = String(state.config[spec.id])
      if (out) out.textContent = spec.fmt(state.config[spec.id])
    }
    const buttons = doc.querySelectorAll('[data-preset]')
    for (const btn of buttons) {
      const active = btn.dataset.preset === state.config.preset
      btn.classList.toggle('is-active', active)
      btn.setAttribute('aria-pressed', active ? 'true' : 'false')
    }
  }

  function readConfigFromControls(presetOverride = 'custom') {
    const next = {
      preset: presetOverride,
      seed: $('seed-input').value.trim() || 'emberwild-seed',
      years: 20,
      shockWaves: $('shock-waves-input').checked,
    }
    for (const spec of sliderSpecs) {
      const input = $(`slider-${spec.id}`)
      if (input) next[spec.id] = Number(input.value)
    }
    state.config = normalizeConfig(next)
  }

  function renderSelectedDay() {
    const res = state.result
    if (!res) return
    const pt = res.dailySeries[state.selectedTick] || res.dailySeries[res.dailySeries.length - 1]
    const m = res.summary.metrics

    $('day-scrubber').max = String(res.dailySeries.length - 1)
    $('day-scrubber').value = String(pt.tick)
    $('scrubber-stamp').textContent = `${pt.stamp} (${pt.ptDate}) · Day ${fmtInt(pt.tick + 1)} / ${fmtInt(res.dailySeries.length)}`
    $('scrubber-tieout').textContent =
      `${pt.active} 🔥 + ${pt.frozen} ❄️ + ${pt.charges} charges = ${pt.tieOut} · ${ESTATE_ZERO_ID}: ${pt.estateZeroChits}🎫 · 🍂 ${pt.leaf} · Council ${6 - pt.emptySeats}/6`

    $('kpi-active').textContent = String(pt.active)
    $('kpi-active-sub').textContent = `Peak ${res.summary.peaks.maxActive} / ${HARD_CAP}`

    $('kpi-frozen').textContent = String(pt.frozen)
    $('kpi-frozen-sub').textContent = `Peak ${res.summary.peaks.maxFrozen} · ${fmtInt(m.relightsTotal)} relights`

    $('kpi-charges').textContent = String(pt.charges)
    $('kpi-charges-sub').textContent = `Tie-out ${pt.tieOut} === ${HARD_CAP} (min ${res.summary.peaks.minCharges})`

    $('kpi-queue').textContent = String(pt.queueDepth)
    $('kpi-queue-sub').textContent = `Mint ${pt.mintQueue} · Relight ${pt.relightQueue} (peak ${res.summary.peaks.maxQueueDepth})`

    $('kpi-r7').textContent = fmtInt(pt.claimsPaidCitizen8y + pt.claimsPaidNonCitizen4y)
    $('kpi-r7-sub').textContent = `8y cit ${fmtInt(pt.claimsPaidCitizen8y)} · 4y non-cit ${fmtInt(pt.claimsPaidNonCitizen4y)}`

    $('kpi-links').textContent = fmtInt(pt.linksRejectedStyleOnly)
    $('kpi-links-sub').textContent = `Style-only blocked · ${fmtInt(pt.linksAccepted)} post-linked`

    renderRollChartSvg($('chart-roll'), res, pt.tick, state.chartMode)
    renderQueueChartSvg($('chart-queue'), res, pt.tick)
    renderGovernanceChartSvg($('chart-gov'), res, pt.tick)
  }

  function renderFullResult() {
    const res = state.result
    if (!res) return
    const m = res.summary.metrics

    // Live Invariant Lamp
    const pass = res.invariants.status === 'PASS'
    const lamp = $('invariant-lamp')
    lamp.classList.toggle('is-pass', pass)
    lamp.classList.toggle('is-fail', !pass)
    $('invariant-lamp-state').textContent = pass ? 'PASS' : 'FAIL'
    $('invariant-lamp-meta').textContent = pass
      ? `0 violations across ${fmtInt(res.invariants.ticksVerified)} day-ticks`
      : `${res.invariants.violationsCount} violation(s) detected`
    $('fingerprint-badge').textContent = `fp:${res.fingerprint}`

    // Invariant Checklist
    const list = $('invariant-list')
    while (list.firstChild) list.removeChild(list.firstChild)
    for (const chk of res.invariants.checks) {
      const li = el('li', { className: `inv-row ${chk.ok ? 'is-pass' : 'is-fail'}` })
      li.appendChild(el('span', { className: 'inv-dot', 'aria-hidden': 'true' }))
      li.appendChild(el('span', { className: 'inv-label' }, chk.label))
      li.appendChild(el('span', { className: 'inv-tag' }, chk.ok ? 'PASS' : 'FAIL'))
      list.appendChild(li)
    }

    // Governance Breakdown Cards
    $('gov-motion5').innerHTML = ''
    const m5Rows = [
      ['Empty-seat days (mint paused)', fmtInt(m.emptySeatDays)],
      ['Seat vacancies (opened / filled)', `${m.seatVacanciesOpened} / ${m.seatVacanciesFilled}`],
      ['30-day dated answers sent', fmtInt(m.motion5AnswersSent)],
      ['"Waiting on a seat" answers', fmtInt(m.motion5WaitingOnSeatAnswers)],
      ['4-of-7 queued mint cancels', fmtInt(m.motion5Cancelled)],
      ['Answers past 30-day SLA', String(m.motion5LateAnswers)],
    ]
    for (const [k, v] of m5Rows) {
      const row = el('div', { className: 'stat-row' })
      row.appendChild(el('span', {}, k))
      row.appendChild(el('strong', {}, v))
      $('gov-motion5').appendChild(row)
    }

    $('gov-r7').innerHTML = ''
    const r7Rows = [
      ['Citizen 4y inactivity freezes', fmtInt(m.r7CitizenFrozen4y)],
      ['4y passing-on charge returns (🪵)', fmtInt(m.r7CitizenPassOnChargeReturned4y)],
      ['Citizen 8y flagged & confirmed', fmtInt(m.r7CitizenFlagged8y)],
      ['Citizen 8y claims paid (contents)', fmtInt(m.r7CitizenClaimsPaid8y)],
      ['Non-citizen 4y claims paid (contents)', fmtInt(m.r7NonCitizenClaimsPaid4y)],
      ['Early claims refused / left kept ❄️', `${fmtInt(m.r7ClaimsRejectedEarly)} / ${fmtInt(m.r7LeftWithoutLogKeptSlot)}`],
    ]
    for (const [k, v] of r7Rows) {
      const row = el('div', { className: 'stat-row' })
      row.appendChild(el('span', {}, k))
      row.appendChild(el('strong', {}, v))
      $('gov-r7').appendChild(row)
    }

    $('gov-bill4').innerHTML = ''
    const b4Rows = [
      ['Public-post handle links accepted', fmtInt(m.linksAcceptedPublicPost)],
      ['Style-only claims rejected', fmtInt(m.linksRejectedStyleOnly)],
      ['Handle collisions routed to Jimmy', fmtInt(m.linksRoutedCollision)],
      ['PII payloads dropped pre-ledger', fmtInt(m.linksRejectedPii)],
      ['E-0000 chit probes refused (0🎫)', fmtInt(m.chitsRefusedEstateZero)],
      ['Guests vs B-roll (0 leaks)', `${fmtInt(res.summary.finalDay.guestCount)} G / ${fmtInt(res.summary.finalDay.bRollSize)} B`],
    ]
    for (const [k, v] of b4Rows) {
      const row = el('div', { className: 'stat-row' })
      row.appendChild(el('span', {}, k))
      row.appendChild(el('strong', {}, v))
      $('gov-bill4').appendChild(row)
    }

    // Export JSON preview
    const jsonText = exportScenarioJson(res, { fullDaily: false })
    $('json-preview').textContent = jsonText

    // Render charts & scrubber
    state.selectedTick = Math.min(state.selectedTick, res.dailySeries.length - 1)
    renderSelectedDay()
  }

  function executeSimulation() {
    const t0 = performance.now()
    state.result = runSimulation(state.config)
    const elapsed = (performance.now() - t0).toFixed(0)
    $('run-timing').textContent = `Computed 7,305 ticks in ${elapsed} ms · Leaf === ${LEAF_PINNED}`
    renderFullResult()
  }

  function scheduleRun() {
    if (state.debounceTimer) clearTimeout(state.debounceTimer)
    state.debounceTimer = setTimeout(() => {
      state.debounceTimer = null
      executeSimulation()
    }, 45)
  }

  // Wire preset buttons
  for (const btn of doc.querySelectorAll('[data-preset]')) {
    btn.addEventListener('click', () => {
      const presetId = btn.dataset.preset
      if (!PRESETS[presetId]) return
      state.config = normalizeConfig({ preset: presetId })
      syncControlsFromConfig()
      executeSimulation()
    })
  }

  // Wire sliders
  for (const spec of sliderSpecs) {
    const input = $(`slider-${spec.id}`)
    if (!input) continue
    input.addEventListener('input', () => {
      $(`val-${spec.id}`).textContent = spec.fmt(input.value)
      readConfigFromControls('custom')
      syncControlsFromConfig()
      scheduleRun()
    })
  }

  $('shock-waves-input').addEventListener('change', () => {
    readConfigFromControls('custom')
    syncControlsFromConfig()
    executeSimulation()
  })

  $('seed-input').addEventListener('change', () => {
    readConfigFromControls(state.config.preset)
    executeSimulation()
  })

  $('btn-run').addEventListener('click', () => {
    readConfigFromControls(state.config.preset)
    executeSimulation()
  })

  $('day-scrubber').addEventListener('input', (e) => {
    state.selectedTick = Number(e.target.value)
    renderSelectedDay()
  })

  // Chart mode toggle
  for (const btn of doc.querySelectorAll('[data-chart-mode]')) {
    btn.addEventListener('click', () => {
      state.chartMode = btn.dataset.chartMode
      for (const b of doc.querySelectorAll('[data-chart-mode]')) {
        const active = b.dataset.chartMode === state.chartMode
        b.classList.toggle('is-active', active)
        b.setAttribute('aria-pressed', active ? 'true' : 'false')
      }
      renderSelectedDay()
    })
  }

  // Pointer scrubbing on all 3 SVGs
  const onScrub = (tick) => {
    state.selectedTick = tick
    renderSelectedDay()
  }
  attachChartScrubber($('chart-roll'), () => state.result, onScrub)
  attachChartScrubber($('chart-queue'), () => state.result, onScrub)
  attachChartScrubber($('chart-gov'), () => state.result, onScrub)

  // Deterministic JSON export download
  $('btn-export-json').addEventListener('click', () => {
    if (!state.result) return
    const text = exportScenarioJson(state.result, { fullDaily: false })
    const blob = new Blob([text], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = doc.createElement('a')
    a.href = url
    a.download = `emberwild-census-20y-${state.config.preset}-${state.result.fingerprint}.json`
    doc.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    $('export-status').textContent = `Downloaded deterministic JSON (fp:${state.result.fingerprint})`
  })

  $('btn-copy-json').addEventListener('click', async () => {
    if (!state.result) return
    const text = exportScenarioJson(state.result, { fullDaily: false })
    try {
      await navigator.clipboard.writeText(text)
      $('export-status').textContent = `Copied deterministic JSON (fp:${state.result.fingerprint})`
    } catch {
      $('export-status').textContent = 'JSON ready in the preview panel below.'
    }
  })

  // Fault-injection self-test button
  $('btn-fault-test').addEventListener('click', () => {
    const report = runFaultInjectionSuite()
    const box = $('fault-test-output')
    box.hidden = false
    while (box.firstChild) box.removeChild(box.firstChild)
    box.appendChild(el('div', { className: 'fault-summary' },
      report.allCaught
        ? `Guardrail Self-Test PASS: ${report.total}/${report.total} injected invariant breaches caught & halted.`
        : 'Guardrail Self-Test WARNING: an injected breach escaped detection.',
    ))
    const ul = el('ul', { className: 'fault-list' })
    for (const r of report.results) {
      const li = el('li', { className: r.caught ? 'is-pass' : 'is-fail' })
      li.textContent = `[${r.caught ? 'CAUGHT' : 'MISSED'}] ${r.name} → ${r.expectedInvariant}`
      ul.appendChild(li)
    }
    box.appendChild(ul)
  })

  syncControlsFromConfig()
  executeSimulation()
  return state
}

if (typeof document !== 'undefined' && document.readyState !== 'loading') {
  if (document.getElementById('workbench-root')) mountWorkbench(document)
} else if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('workbench-root')) mountWorkbench(document)
  })
}

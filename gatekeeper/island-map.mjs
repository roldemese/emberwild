/**
 * PROPOSED backup map. The causeway reads the 🍂🔥 clock.
 * Season instants stay in clock.mjs. This module does not recompute them.
 * Live ids stay the source of truth. This view does not replace the live map.
 */
import { emberwildClock } from './clock.mjs'

const CX = 468
const CY = 392
const SCALE = 2.05

function round(n) {
  return Math.round(n * 100) / 100
}

export function plotPoint(radius, index, count) {
  const angle = Math.PI / 2 + (2 * Math.PI * index) / count
  return {
    x: round(radius * Math.cos(angle)),
    y: round(radius * Math.sin(angle)),
  }
}

export function liveShopIds(places, rule) {
  const ids = []
  const exclude = new Set(rule?.exclude || [])
  const tokens = (rule?.match || []).map((token) => String(token).toLowerCase()).filter(Boolean)
  const hit = (id, text) => {
    if (exclude.has(id)) return false
    const blob = `${id}\n${text}`.toLowerCase()
    return tokens.some((token) => blob.includes(token))
  }
  for (const place of places || []) {
    if (hit(place.id, `${place.title || ''}\n${place.summary || ''}`)) {
      ids.push(place.id)
      continue
    }
    for (const node of place.nodes || []) {
      if (node.kind !== 'sign' || !node.text) continue
      if (hit(node.id, String(node.text).split('\n')[0])) ids.push(`${place.id}/${node.id}`)
    }
  }
  return ids
}

function estateNumber(id) {
  const match = /^estate-(\d+)$/.exec(String(id || ''))
  return match ? Number(match[1]) : null
}

function issuedSet(fold) {
  return new Set((fold?.issued || []).filter((id) => Number.isInteger(id) && id >= 0))
}

export function growIssuedEstate(map, fold, estateNumber, options = {}) {
  if (!Number.isInteger(estateNumber) || estateNumber < 0) {
    throw new Error('An estate number is required.')
  }
  const nextMap = structuredClone(map)
  const nextFold = structuredClone(fold)
  if (!Array.isArray(nextFold.issued)) nextFold.issued = []
  if (!nextFold.issued.includes(estateNumber)) nextFold.issued.push(estateNumber)
  if (estateNumber !== 0) {
    const id = `estate-${String(estateNumber).padStart(3, '0')}`
    nextFold.estates[id] = estateNumber
    nextFold.seats[String(estateNumber)] = estateNumber
  }
  if (!nextMap.plots.some((plot) => plot.id === estateNumber)) {
    const ring = nextMap.rings.find((item) => item.plotIds.length < item.capacity) || nextMap.rings.at(-1)
    const fires = nextMap.plots.filter((plot) => plot.seat === nextMap.marks.fireSeat).length
    const wantsFire = options.fire === true
    if (wantsFire && fires >= nextMap.fireSeatCap) throw new Error('The active fire cap is full.')
    ring.plotIds.push(estateNumber)
    nextMap.plots.push({
      id: estateNumber,
      ring: ring.id,
      index: ring.plotIds.length - 1,
      label: estateNumber === 0 ? "the state's estate" : `plot ${estateNumber}`,
      seat: wantsFire ? nextMap.marks.fireSeat : nextMap.marks.common,
      status: 'PROPOSED',
      callout: false,
    })
  }
  return { map: nextMap, fold: nextFold }
}

export function foldGaps(fold, live, plots = []) {
  const gaps = []
  const used = new Map()
  const issued = issuedSet(fold)
  const state = fold?.stateEstate
  if (state?.plot != null) {
    if (state.fire === true || state.vote === true) gaps.push({ kind: 'estate', id: state.id || 'estate-000' })
    else used.set(state.plot, state.id || 'estate-000')
  }
  for (const row of live?.estates || []) {
    const number = estateNumber(row.id)
    if (number == null || !issued.has(number)) continue
    const plot = fold?.estates?.[row.id]
    if (plot == null || used.has(plot)) gaps.push({ kind: 'estate', id: row.id })
    else used.set(plot, row.id)
  }
  for (const plot of plots) {
    if (!used.has(plot.id)) gaps.push({ kind: 'plot', id: plot.id })
  }
  for (const seat of live?.seats || []) {
    if (!issued.has(Number(seat.seat))) continue
    if (fold?.seats?.[String(seat.seat)] == null) gaps.push({ kind: 'seat', id: String(seat.seat) })
  }
  for (const place of live?.places || []) {
    const entry = fold?.places?.[place.id]
    if (!entry) gaps.push({ kind: 'place', id: place.id })
    else if (entry.folded === true) {
      if (entry.placeholder !== 'folded') gaps.push({ kind: 'place', id: place.id })
    } else if (!entry.landmark) gaps.push({ kind: 'place', id: place.id })
  }
  for (const id of live?.mapTargets || []) {
    const number = estateNumber(id)
    if (number != null && !issued.has(number)) continue
    if (fold?.estates?.[id] == null && !fold?.places?.[id]) gaps.push({ kind: 'map', id })
  }
  for (const id of liveShopIds(live?.places || [], fold?.shopKind)) {
    if (fold?.shops?.[id] !== fold?.combined?.id) gaps.push({ kind: 'shop', id })
  }
  return gaps
}

export function tideFor(map, input) {
  const clock = emberwildClock(input)
  const rule = map.causeway.tide
  if (!rule?.states || !rule.spanDays || rule.openDays == null) {
    throw new Error('The causeway tide rule is incomplete.')
  }
  let key
  if (clock.era !== 'year' || typeof clock.day !== 'number') {
    key = rule.whenNoYear
  } else {
    const index = ((clock.day - 1) % rule.spanDays + rule.spanDays) % rule.spanDays
    key = index < rule.openDays ? rule.openKey : rule.closedKey
  }
  const state = rule.states[key]
  if (!state) throw new Error('The tide table has no state for this clock.')
  return { clock, key, ...state }
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  }[ch]))
}

function screen(x, y) {
  return [round(CX + x * SCALE), round(CY + y * SCALE)]
}

function clockLine(clock) {
  if (clock.era === 'year') return `Year ${clock.year} · ${clock.seasonName} · day ${clock.day}`
  if (clock.era === 'countdown') return `D\u2212${Math.abs(clock.day)}`
  if (clock.era === 'beyond-table') return 'Beyond the verified table'
  return String(clock.era)
}

function wrap(text, maxChars) {
  const lines = []
  let line = ''
  for (const word of String(text).split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (next.length > maxChars && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

function blob(cx, cy, rx, ry) {
  const pts = []
  const phases = [[3, 0.035, 0.4], [5, 0.025, 1.2], [8, 0.018, 2.4]]
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2
    let w = 1
    for (const [freq, amp, phase] of phases) w += amp * Math.sin(a * freq + phase)
    pts.push(`${round(cx + Math.cos(a) * rx * w)},${round(cy + Math.sin(a) * ry * w)}`)
  }
  return `M ${pts.join(' L ')} Z`
}

export function renderIslandSvg(map, input, extras) {
  const tide = tideFor(map, input)
  const switching = extras?.switchLive === true
  const gaps = switching ? foldGaps(extras.fold, extras.live, map.plots) : []
  const estateForPlot = new Map()
  if (switching) {
    for (const [id, plot] of Object.entries(extras.fold?.estates || {})) estateForPlot.set(Number(plot), id)
  }
  const open = tide.flatsOpen === true
  const rings = new Map(map.rings.map((ring) => [ring.id, ring]))
  const counts = new Map()
  for (const plot of map.plots) counts.set(plot.seat, (counts.get(plot.seat) || 0) + 1)
  const fire = counts.get(map.marks.fireSeat) || 0
  const parts = []
  const bay = open ? 'bay-open' : 'bay-in'
  const ink = '#f3e6d0'
  const dim = '#cbb89a'
  const ember = '#e8893a'

  const switched = switching ? ` data-switch="live" data-fold-gaps="${gaps.length}"` : ''
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" font-family="Palatino, Georgia, serif" data-causeway="${esc(tide.causeway)}" data-passage="${esc(tide.passage)}" data-flats-open="${open ? 'true' : 'false'}" data-era="${esc(tide.clock.era)}" data-fire-seats="${fire}" data-fire-cap="${esc(map.fireSeatCap)}" data-role="${esc(map.role || '')}" data-kind="${esc(map.kind || '')}"${switched}>`)
  parts.push(`<title>${esc(map.title)}. ${esc(map.status)}</title>`)
  parts.push(`<defs>
    <radialGradient id="sky" cx="42%" cy="38%" r="75%">
      <stop offset="0%" stop-color="#2a2018"/>
      <stop offset="55%" stop-color="#161410"/>
      <stop offset="100%" stop-color="#0c1014"/>
    </radialGradient>
    <radialGradient id="bay-open" cx="50%" cy="45%" r="68%">
      <stop offset="0%" stop-color="#e6d3a4"/>
      <stop offset="70%" stop-color="#c4a36a"/>
      <stop offset="100%" stop-color="#8d6a3e"/>
    </radialGradient>
    <radialGradient id="bay-in" cx="50%" cy="42%" r="70%">
      <stop offset="0%" stop-color="#1d5870"/>
      <stop offset="62%" stop-color="#12384a"/>
      <stop offset="100%" stop-color="#071820"/>
    </radialGradient>
    <radialGradient id="rock" cx="48%" cy="40%" r="62%">
      <stop offset="0%" stop-color="#b08968"/>
      <stop offset="58%" stop-color="#6e5644"/>
      <stop offset="100%" stop-color="#3a2c22"/>
    </radialGradient>
  </defs>`)
  parts.push('<rect width="1280" height="720" fill="url(#sky)"/>')
  parts.push(`<ellipse cx="${CX}" cy="${CY + 36}" rx="390" ry="268" fill="url(#${bay})"/>`)
  if (open) {
    for (const [dx, dy, rx, ry] of [[-80, 40, 70, 24], [60, 90, 90, 28], [-20, 150, 120, 22]]) {
      parts.push(`<ellipse cx="${CX + dx}" cy="${CY + dy}" rx="${rx}" ry="${ry}" fill="#b89258" opacity="0.35"/>`)
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const y = 210 + i * 78
      parts.push(`<path d="M 40 ${y} Q 160 ${y - 10} 280 ${y} T 520 ${y}" fill="none" stroke="#7eb4c8" stroke-opacity="0.28" stroke-width="1.4"/>`)
    }
  }

  const [gx, gy] = screen(map.gate.x, map.gate.y)
  const [fx, fy] = screen(map.causeway.from.x, map.causeway.from.y)
  const span = fy - gy
  parts.push(`<g data-place="${esc(map.causeway.id)}">`)
  if (open) {
    parts.push(`<line x1="${gx}" y1="${gy}" x2="${fx}" y2="${fy}" stroke="#e7d7b4" stroke-width="22" stroke-linecap="square"/>`)
    parts.push(`<line x1="${gx}" y1="${gy}" x2="${fx}" y2="${fy}" stroke="#7a5a38" stroke-width="22" stroke-linecap="butt" opacity="0.35"/>`)
    for (let i = 1; i < 8; i++) {
      const y = round(gy + (span * i) / 8)
      parts.push(`<line x1="${gx - 10}" y1="${y}" x2="${gx + 10}" y2="${y}" stroke="#7a5a38" stroke-opacity="0.45" stroke-width="1"/>`)
    }
  } else {
    parts.push(`<line x1="${gx}" y1="${gy}" x2="${fx}" y2="${fy}" stroke="#0a2430" stroke-width="16" stroke-linecap="square" opacity="0.55"/>`)
    for (let i = 1; i <= 4; i++) {
      const y = round(gy + (span * i) / 5)
      parts.push(`<path d="M ${gx - 18} ${y} Q ${gx} ${y - 7} ${gx + 18} ${y}" fill="none" stroke="#9fd0e0" stroke-width="1.6" stroke-opacity="0.8"/>`)
    }
  }
  parts.push('</g>')

  const wallR = map.wall.radius * SCALE
  parts.push(`<ellipse cx="${CX}" cy="${CY + 16}" rx="${round(wallR + 18)}" ry="${round(wallR * 0.92)}" fill="#000" opacity="0.28"/>`)
  parts.push(`<path d="${blob(CX, CY, wallR * 0.98, wallR * 0.98)}" fill="url(#rock)"/>`)
  const terrace = [...map.rings].sort((a, b) => b.radius - a.radius)
  for (const ring of terrace) {
    const r = ring.radius * SCALE
    parts.push(`<circle cx="${CX}" cy="${CY}" r="${round(r)}" fill="none" stroke="#f0e2c8" stroke-opacity="0.28" stroke-width="1.25"/>`)
  }
  parts.push(`<circle cx="${CX}" cy="${CY}" r="${round(wallR)}" fill="none" stroke="#f3e6d0" stroke-width="7"/>`)
  parts.push(`<circle cx="${CX}" cy="${CY}" r="${round(wallR - 5)}" fill="none" stroke="#6b5344" stroke-width="1.5"/>`)
  for (let i = 0; i < 56; i++) {
    const rad = (i / 56) * Math.PI * 2
    let delta = Math.abs(rad - Math.PI / 2)
    if (delta > Math.PI) delta = Math.PI * 2 - delta
    if (delta < 0.26) continue
    const x = CX + Math.cos(rad) * wallR
    const y = CY + Math.sin(rad) * wallR
    const deg = rad * 180 / Math.PI + 90
    parts.push(`<rect x="-3.1" y="-8" width="6.2" height="8" fill="#f3e6d0" transform="translate(${round(x)} ${round(y)}) rotate(${round(deg)})"/>`)
  }

  const drawn = [...map.plots].sort((a, b) => {
    const ra = rings.get(a.ring)?.radius || 0
    const rb = rings.get(b.ring)?.radius || 0
    return rb - ra
  })
  for (const plot of drawn) {
    const ring = rings.get(plot.ring)
    const count = ring.plotIds.length
    const point = plotPoint(ring.radius, plot.index, count)
    const [x, y] = screen(point.x, point.y)
    const style = map.styles[plot.seat] || { fill: '#8a7560', stroke: '#3a2e24' }
    const deg = round(Math.atan2(point.y, point.x) * 180 / Math.PI + 90)
    const s = plot.callout ? 1.7 : 1
    if (plot.callout) {
      parts.push(`<circle cx="${x}" cy="${y}" r="12" fill="none" stroke="#ffb15a" stroke-width="1.6"/>`)
    }
    const liveEstate = estateForPlot.has(plot.id) ? ` data-live-estate="${esc(estateForPlot.get(plot.id))}"` : ''
    parts.push(`<g data-plot="${plot.id}"${liveEstate} transform="translate(${x} ${y}) rotate(${deg})">`)
    parts.push(`<title>${esc(plot.label)}</title>`)
    parts.push(`<polygon points="${-3.4 * s},${-1.1 * s} ${3.4 * s},${-1.1 * s} 0,${-4.8 * s}" fill="${style.stroke}"/>`)
    parts.push(`<rect x="${-2.7 * s}" y="${-1.1 * s}" width="${5.4 * s}" height="${3.8 * s}" fill="${style.fill}" stroke="${style.stroke}" stroke-width="0.7"/>`)
    parts.push('</g>')
  }

  const [hx, hy] = screen(map.hearth.x, map.hearth.y)
  parts.push(`<g data-place="${esc(map.hearth.id)}" data-site="${esc(map.hearth.site)}" transform="translate(${hx} ${hy})">`)
  parts.push('<circle r="15" fill="#24160f" stroke="#e8893a" stroke-width="2"/>')
  parts.push('<path d="M0,-18 C5,-14 7,-10 4,-6 C8,-8 9,-2 4,2 C2,0 1,-2 0,2 C-1,-2 -2,0 -4,2 C-9,-2 -8,-8 -4,-6 C-7,-10 -5,-14 0,-18 Z" fill="#ffb15a"/>')
  parts.push('<path d="M0,-14 C3,-11 4,-8 2,-5 C3,-6 4,-3 2,0 C0,-2 -2,0 -2,-5 C-4,-8 -3,-11 0,-14 Z" fill="#e8893a"/>')
  parts.push('</g>')

  parts.push(`<g data-place="${esc(map.gate.id)}" data-site="${esc(map.gate.site)}" transform="translate(${gx} ${gy})">`)
  parts.push('<path d="M-18,10 L-18,-8 Q0,-30 18,-8 L18,10 Z" fill="#f3e6d0" stroke="#6b5344" stroke-width="1.6"/>')
  parts.push('<path d="M-8,10 L-8,-2 Q0,-14 8,-2 L8,10 Z" fill="#2a2118"/>')
  parts.push(`<text x="-34" y="6" text-anchor="end" fill="${ink}" stroke="#140e0a" stroke-width="3" paint-order="stroke" font-size="13">${esc(map.gate.label)}</text>`)
  parts.push('</g>')

  const [wx, wy] = screen(map.whiteHouse.x, map.whiteHouse.y)
  parts.push(`<g data-place="${esc(map.whiteHouse.id)}" data-site="${esc(map.whiteHouse.site)}" transform="translate(${wx} ${wy})">`)
  parts.push('<polygon points="-22,-4 0,-24 22,-4" fill="#6b3a1c"/>')
  parts.push('<rect x="-18" y="-4" width="36" height="26" fill="#f7f3ea" stroke="#6b5344" stroke-width="1.2"/>')
  parts.push('<rect x="-4" y="8" width="8" height="14" fill="#6b3a1c"/>')
  parts.push('<rect x="-14" y="2" width="7" height="7" fill="#d7ecf5" stroke="#6b5344" stroke-width="0.6"/>')
  parts.push('<rect x="7" y="2" width="7" height="7" fill="#d7ecf5" stroke="#6b5344" stroke-width="0.6"/>')
  parts.push(`<text x="26" y="8" text-anchor="start" fill="${ink}" stroke="#140e0a" stroke-width="3" paint-order="stroke" font-size="13">${esc(map.whiteHouse.label)}</text>`)
  parts.push('</g>')
  if (map.marketHall) {
    const [mx, my] = screen(map.marketHall.x, map.marketHall.y)
    parts.push(`<g data-landmark="${esc(map.marketHall.id)}" transform="translate(${mx} ${my})">`)
    parts.push('<polygon points="-28,-6 0,-24 28,-6" fill="#6b3a1c"/>')
    parts.push('<rect x="-26" y="-6" width="52" height="28" fill="#d7b56a" stroke="#3e3228" stroke-width="1.2"/>')
    parts.push('<rect x="-16" y="2" width="8" height="8" fill="#f3e6d0" stroke="#3e3228" stroke-width="0.6"/>')
    parts.push('<rect x="2" y="2" width="8" height="8" fill="#f3e6d0" stroke="#3e3228" stroke-width="0.6"/>')
    parts.push('<rect x="-5" y="8" width="10" height="14" fill="#2a2118"/>')
    parts.push(`<text x="-32" y="8" text-anchor="end" fill="${ink}" stroke="#140e0a" stroke-width="3" paint-order="stroke" font-size="13">${esc(map.marketHall.label)}</text>`)
    parts.push('</g>')
  }
  if (map.lagoon) {
    const [lx, ly] = screen(map.lagoon.x, map.lagoon.y)
    parts.push(`<g data-landmark="${esc(map.lagoon.id)}" transform="translate(${lx} ${ly})">`)
    parts.push('<ellipse rx="46" ry="28" fill="#1a4d66" stroke="#9fd0e0" stroke-width="1.4"/>')
    parts.push(`<text y="-34" text-anchor="middle" fill="${ink}" stroke="#140e0a" stroke-width="3" paint-order="stroke" font-size="13">${esc(map.lagoon.label)}</text>`)
    parts.push('</g>')
  }

  const banner = map.kind ? `${map.status} · ${map.kind}` : map.status
  parts.push(`<g transform="translate(18 78)">`)
  parts.push('<rect width="228" height="248" rx="10" fill="#140e0a" fill-opacity="0.9" stroke="#6a5344"/>')
  parts.push(`<text x="114" y="22" text-anchor="middle" fill="${ember}" font-size="11" letter-spacing="0.08em">${esc(banner)}</text>`)
  parts.push(`<text x="114" y="40" text-anchor="middle" fill="${ink}" font-size="11">${esc(map.hearth.mark)} ${esc(map.hearth.label)}</text>`)
  parts.push('<path d="M114,58 C118,66 120,72 116,78 C122,74 124,84 116,90 C114,86 112,86 112,90 C104,84 108,74 114,78 C110,72 112,66 114,58 Z" fill="#ffb15a"/>')
  parts.push('<path d="M96,148 L114,78 L132,148 Z" fill="#e7d3b0" stroke="#6b5344" stroke-width="1"/>')
  parts.push('<rect x="92" y="148" width="44" height="22" fill="#8a7060" stroke="#3e3228"/>')
  parts.push('<rect x="78" y="170" width="72" height="14" fill="#7a6254"/>')
  parts.push('<rect x="64" y="184" width="100" height="12" fill="#6e5948"/>')
  parts.push('<path d="M28,210 H96 L96,196 H132 L132,210 H200" fill="none" stroke="#f3e6d0" stroke-width="4"/>')
  parts.push('<path d="M100,210 L100,198 Q114,186 128,198 L128,210" fill="#2a2118"/>')
  const ground = open ? '#c4a36a' : '#12384a'
  parts.push(`<rect x="8" y="210" width="212" height="28" fill="${ground}"/>`)
  parts.push(`<rect x="108" y="210" width="12" height="28" fill="${open ? '#e7d7b4' : '#0e3040'}" stroke="${open ? '#7a5a38' : '#7eb4c8'}" stroke-width="0.8"/>`)
  parts.push(`<text x="114" y="236" text-anchor="middle" fill="${ink}" font-size="11">${esc(map.gate.label)}</text>`)
  parts.push('</g>')

  parts.push('<rect x="792" y="20" width="468" height="680" rx="12" fill="#140e0a" stroke="#6a5344"/>')
  let y = 52
  const text = (str, size, fill, step, extra = '') => {
    parts.push(`<text x="816" y="${y}" fill="${fill}" font-size="${size}" ${extra}>${esc(str)}</text>`)
    y += step
  }
  text(map.status, 12, ember, 28, 'letter-spacing="0.16em"')
  text(map.title, 30, ink, 28)
  for (const line of wrap(map.subtitle, 42)) text(line, 15, dim, 20)
  y += 8
  text('🍂🔥 clock', 12, ember, 22, 'letter-spacing="0.08em"')
  text(clockLine(tide.clock), 18, ink, 28)
  for (const line of wrap(tide.line, 40)) text(line, 16, ink, 22)
  y += 10
  text(`${map.plots.length} plots on ${map.rings.length} rings`, 15, ink, 24)
  for (const seat of [map.marks.fireSeat, map.marks.reserve, map.marks.common]) {
    const style = map.styles[seat] || { fill: '#8a7560', stroke: '#3a2e24' }
    const n = counts.get(seat) || 0
    parts.push(`<rect x="816" y="${y - 12}" width="16" height="12" fill="${style.fill}" stroke="${style.stroke}"/>`)
    parts.push(`<text x="840" y="${y}" fill="${ink}" font-size="15">${esc(`${n} ${seat}`)}</text>`)
    y += 22
  }
  text(`cap ${map.fireSeatCap}`, 14, dim, 26)
  for (const plot of map.plots) {
    if (!plot.callout) continue
    text(`plot ${plot.id}`, 12, ember, 18)
    for (const line of wrap(plot.label, 36)) text(line, 16, ink, 20)
  }
  y += 6
  text(map.whiteHouse.label, 15, ink, 18)
  for (const line of wrap(map.whiteHouse.note, 42)) text(line, 13, dim, 18)
  text(`${map.gate.label} · ${map.gate.site}`, 15, ink, 18)
  text(`${map.wall.label} along the edge`, 13, dim, 22)
  if (map.marketHall) text(map.marketHall.label, 15, ink, 20)

  const flavorY = 548
  parts.push(`<g data-flavor="${map.lift.flavor ? 'true' : 'false'}" transform="translate(816 ${flavorY})">`)
  parts.push('<rect x="-8" y="-8" width="420" height="132" rx="8" fill="none" stroke="#6a5344" stroke-dasharray="4 4"/>')
  parts.push(`<text y="12" fill="${ember}" font-size="12" letter-spacing="0.08em">${esc(map.lift.status)} · flavor</text>`)
  parts.push(`<g data-lift="${esc(map.lift.rocket.id)}" transform="translate(28 62)">`)
  parts.push('<path d="M0,-20 C7,-20 9,-10 9,-2 L9,8 L-9,8 L-9,-2 C-9,-10 -7,-20 0,-20 Z" fill="#e7d3b0" stroke="#6b5344"/>')
  parts.push('<path d="M-9,4 L-16,14 L-9,10 Z" fill="#e8893a"/>')
  parts.push('<path d="M9,4 L16,14 L9,10 Z" fill="#e8893a"/>')
  parts.push('<circle cy="-6" r="2.4" fill="#e8893a"/>')
  parts.push('</g>')
  parts.push(`<g data-lift="${esc(map.lift.magnetCore.id)}" transform="translate(92 64)">`)
  parts.push('<path d="M-10,10 L-10,-4 C-10,-16 10,-16 10,-4 L10,10" fill="none" stroke="#e8893a" stroke-width="5" stroke-linecap="butt"/>')
  parts.push('<rect x="-13" y="8" width="6" height="8" fill="#f3e6d0"/>')
  parts.push('<rect x="7" y="8" width="6" height="8" fill="#f3e6d0"/>')
  parts.push('</g>')
  let noteY = 36
  parts.push(`<g transform="translate(140 28)">`)
  for (const line of wrap(map.lift.note, 34)) {
    parts.push(`<text y="${noteY}" fill="${dim}" font-size="13">${esc(line)}</text>`)
    noteY += 16
  }
  parts.push('</g></g>')
  if (switching) {
    for (const place of extras.live?.places || []) {
      const entry = extras.fold?.places?.[place.id]
      const how = entry?.folded === true ? 'folded' : (entry?.landmark || '')
      parts.push(`<g data-live-place="${esc(place.id)}" data-fold="${esc(how)}"></g>`)
    }
  }
  parts.push('</svg>')
  return parts.join('')
}

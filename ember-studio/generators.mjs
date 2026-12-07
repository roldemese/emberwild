// Four procedural generators. Each is a pure function from
// (rng, palette, width, height, motto) to a flat list of drawing
// elements. The same element list renders to Canvas and to SVG,
// so both exports always show the identical seeded composition.

import { SEAL_DISCLAIMER, SEAL_GENERATOR_ID, SEAL_STUDY_NOTE } from './constants.mjs'

const SERIF = "Georgia, 'Times New Roman', serif"

function r2(n) {
  return Math.round(n * 100) / 100
}

function circle(cx, cy, r, fill, opacity = 1, extra = {}) {
  return { type: 'circle', cx: r2(cx), cy: r2(cy), r: r2(r), fill, opacity: r2(opacity), ...extra }
}

function ellipse(cx, cy, rx, ry, fill, opacity = 1, rotate = 0) {
  return { type: 'ellipse', cx: r2(cx), cy: r2(cy), rx: r2(rx), ry: r2(ry), rotate: r2(rotate), fill, opacity: r2(opacity) }
}

function rect(x, y, width, height, fill, opacity = 1, extra = {}) {
  return { type: 'rect', x: r2(x), y: r2(y), width: r2(width), height: r2(height), fill, opacity: r2(opacity), ...extra }
}

function line(x1, y1, x2, y2, stroke, strokeWidth, opacity = 1) {
  return {
    type: 'line', x1: r2(x1), y1: r2(y1), x2: r2(x2), y2: r2(y2),
    stroke, strokeWidth: r2(strokeWidth), opacity: r2(opacity), lineCap: 'round',
  }
}

function path(d, { fill = 'none', stroke = 'none', strokeWidth = 1, opacity = 1, lineCap = 'round', lineJoin = 'round' } = {}) {
  return { type: 'path', d, fill, stroke, strokeWidth: r2(strokeWidth), opacity: r2(opacity), lineCap, lineJoin }
}

function polygon(points, fill, opacity = 1, extra = {}) {
  return { type: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), fill, opacity: r2(opacity), ...extra }
}

function text(x, y, value, { fontSize = 24, fill = '#ffffff', opacity = 1, anchor = 'middle', fontWeight = 'normal', letterSpacing = 0 } = {}) {
  return {
    type: 'text', x: r2(x), y: r2(y), text: String(value), fontSize: r2(fontSize),
    fill, opacity: r2(opacity), anchor, fontFamily: SERIF, fontWeight, letterSpacing: r2(letterSpacing),
  }
}

function pointsToPath(points, close = false) {
  const body = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${r2(x)} ${r2(y)}`).join(' ')
  return close ? `${body} Z` : body
}

function wavePath(x0, x1, baseY, ampA, freqA, phaseA, ampB, freqB, phaseB, steps = 28) {
  const points = []
  for (let i = 0; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * i) / steps
    const y = baseY + Math.sin(x * freqA + phaseA) * ampA + Math.sin(x * freqB + phaseB) * ampB
    points.push([x, y])
  }
  return pointsToPath(points)
}

function starPoints(cx, cy, outer, inner, count = 5, rotation = -Math.PI / 2) {
  const points = []
  for (let i = 0; i < count * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner
    const angle = rotation + (i * Math.PI) / count
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius])
  }
  return points
}

function quad(p0, p1, p2, t) {
  const a = (1 - t) * (1 - t)
  const b = 2 * (1 - t) * t
  const c = t * t
  return [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]]
}

function frameElements(palette, w, h) {
  const els = []
  const inset = Math.max(14, Math.min(w, h) * 0.018)
  els.push(rect(inset, inset, w - inset * 2, h - inset * 2, 'none', 0.9, { stroke: palette.metal, strokeWidth: 3 }))
  els.push(rect(inset * 1.7, inset * 1.7, w - inset * 3.4, h - inset * 3.4, 'none', 0.45, { stroke: palette.paper, strokeWidth: 1.5 }))
  const s = Math.min(w, h) * 0.016
  for (const [cx, cy] of [[inset * 1.7, inset * 1.7], [w - inset * 1.7, inset * 1.7], [inset * 1.7, h - inset * 1.7], [w - inset * 1.7, h - inset * 1.7]]) {
    els.push(polygon([[cx, cy - s], [cx + s, cy], [cx, cy + s], [cx - s, cy]], palette.metal, 0.9))
  }
  return els
}

function seedCaption(palette, w, h, seed, label, fill = palette.paper) {
  return text(w / 2, h - Math.min(w, h) * 0.045, `${label} · Seed ${seed}`, {
    fontSize: Math.max(13, Math.min(w, h) * 0.02), fill, opacity: 0.72, letterSpacing: 2,
  })
}

// Picks paper or ink text so titles stay legible on light palettes.
function inkOn(palette, stopIndex) {
  const hex = palette.gradient[stopIndex] ?? palette.gradient[0]
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.55 ? palette.ink : palette.paper
}

// ---------------------------------------------------------------- oak

function oakTapestry({ rng, palette, width: w, height: h, seed }) {
  const els = []
  const horizon = h * 0.88

  for (let i = 0; i < 70; i += 1) {
    els.push(circle(rng.range(0, w), rng.range(0, h * 0.4), rng.range(0.8, 2.2), palette.paper, rng.range(0.15, 0.6)))
  }

  const hillFar = []
  const hillNear = []
  for (let i = 0; i <= 10; i += 1) {
    const x = (w * i) / 10
    hillFar.push([x, horizon - h * 0.1 + Math.sin(i * 1.3 + rng.range(0, 0.4)) * h * 0.02])
    hillNear.push([x, horizon - h * 0.03 + Math.sin(i * 0.9 + rng.range(0, 0.4)) * h * 0.015])
  }
  els.push(polygon([...hillFar, [w, h], [0, h]], palette.accents[4], 0.55))
  els.push(polygon([...hillNear, [w, h], [0, h]], palette.ink, 0.5))
  els.push(rect(0, horizon, w, h - horizon, palette.ink, 0.35))

  function leafCluster(x, y, scale) {
    const count = rng.int(3, 5)
    for (let i = 0; i < count; i += 1) {
      els.push(ellipse(
        x + rng.range(-1, 1) * scale * 1.6,
        y + rng.range(-1, 1) * scale * 1.2,
        rng.range(0.5, 1.1) * scale,
        rng.range(0.25, 0.55) * scale,
        rng.pick(palette.foliage),
        rng.range(0.65, 0.98),
        rng.range(0, 180),
      ))
    }
  }

  function branch(x, y, angle, length, width, depth) {
    const x2 = x + Math.cos(angle) * length
    const y2 = y + Math.sin(angle) * length
    const midX = (x + x2) / 2 + rng.range(-1, 1) * length * 0.06
    const midY = (y + y2) / 2 + rng.range(-1, 1) * length * 0.06
    els.push(path(`M ${r2(x)} ${r2(y)} Q ${r2(midX)} ${r2(midY)} ${r2(x2)} ${r2(y2)}`, {
      stroke: palette.bark, strokeWidth: Math.max(1, width), lineCap: 'round',
    }))
    if (depth <= 0 || length < h * 0.014) {
      leafCluster(x2, y2, Math.min(w, h) * 0.02)
      return
    }
    if (depth <= 3 && rng.chance(0.7)) leafCluster(x2, y2, Math.min(w, h) * 0.016)
    const spread = rng.range(0.28, 0.52)
    const forks = rng.chance(0.14) && depth > 3 ? 3 : 2
    for (let i = 0; i < forks; i += 1) {
      const t = forks === 1 ? 0 : i / (forks - 1) - 0.5
      branch(x2, y2, angle + t * 2 * spread + rng.range(-0.08, 0.08), length * rng.range(0.68, 0.8), width * 0.68, depth - 1)
    }
  }

  const trunkX = w / 2 + rng.range(-w * 0.05, w * 0.05)
  branch(trunkX, horizon + h * 0.02, -Math.PI / 2 + rng.range(-0.07, 0.07), h * 0.19, Math.max(7, Math.min(w, h) * 0.014), 7)

  for (let i = 0; i < 42; i += 1) {
    els.push(ellipse(rng.range(w * 0.06, w * 0.94), rng.range(h * 0.3, h * 0.96), rng.range(4, 12), rng.range(2, 6), rng.pick(palette.foliage), rng.range(0.35, 0.8), rng.range(0, 180)))
  }
  for (let i = 0; i < 90; i += 1) {
    const x = rng.range(0, w)
    const y = rng.range(h * 0.08, h * 0.95)
    const radius = rng.range(1, 3.6)
    els.push(circle(x, y, radius * 2.6, palette.glow, 0.08))
    els.push(circle(x, y, radius, rng.pick([palette.glow, palette.accents[1], palette.accents[2]]), rng.range(0.5, 0.98)))
  }

  els.push(...frameElements(palette, w, h))
  els.push(seedCaption(palette, w, h, seed, 'Autumn Oak & Ember Tapestry'))
  return els
}

// -------------------------------------------------------------- lagoon

function lagoonRipples({ rng, palette, width: w, height: h, seed }) {
  const els = []
  const horizon = h * 0.54
  const beaconX = w * rng.range(0.62, 0.74)
  const beaconY = h * rng.range(0.2, 0.3)

  for (let i = 0; i < 130; i += 1) {
    els.push(circle(rng.range(0, w), rng.range(0, horizon * 0.92), rng.range(0.7, 2.1), palette.paper, rng.range(0.25, 0.9)))
  }

  els.push(circle(beaconX, beaconY, Math.min(w, h) * 0.16, palette.glow, 0.07))
  els.push(circle(beaconX, beaconY, Math.min(w, h) * 0.1, palette.glow, 0.12))
  els.push(circle(beaconX, beaconY, Math.min(w, h) * 0.055, palette.glow, 0.28))
  els.push(circle(beaconX, beaconY, Math.min(w, h) * 0.032, palette.paper, 0.95))

  const lanternX = w * 0.18
  const lanternY = horizon - h * 0.02
  els.push(line(lanternX, lanternY, lanternX, lanternY - h * 0.16, palette.ink, Math.max(3, w * 0.005)))
  els.push(line(lanternX - w * 0.03, lanternY - h * 0.16, lanternX + w * 0.05, lanternY - h * 0.16, palette.ink, Math.max(3, w * 0.004)))
  els.push(circle(lanternX + w * 0.038, lanternY - h * 0.135, Math.min(w, h) * 0.05, palette.glow, 0.16))
  els.push(circle(lanternX + w * 0.038, lanternY - h * 0.135, Math.min(w, h) * 0.02, palette.glow, 0.95))
  els.push(rect(lanternX + w * 0.026, lanternY - h * 0.155, w * 0.024, h * 0.04, 'none', 0.9, { stroke: palette.paper, strokeWidth: 2 }))

  els.push(rect(0, horizon, w, h - horizon, palette.water[0], 0.55))
  els.push(line(0, horizon, w, horizon, palette.paper, 2, 0.5))

  const rows = 30
  for (let row = 0; row < rows; row += 1) {
    const t = row / (rows - 1)
    const y = horizon + t * (h - horizon) * 0.97 + h * 0.01
    const amp = 1.5 + t * Math.min(w, h) * 0.008
    els.push(path(wavePath(0, w, y, amp, rng.range(0.004, 0.007), rng.range(0, 6.28), amp * 0.6, rng.range(0.011, 0.02), rng.range(0, 6.28)), {
      stroke: rng.pick(palette.water), strokeWidth: 1 + t * 3.2, opacity: 0.25 + t * 0.55, lineCap: 'round',
    }))
  }

  for (let i = 0; i < 42; i += 1) {
    const t = i / 42
    const y = horizon + h * 0.02 + t * (h - horizon) * 0.9
    const spread = (1 - t * 0.4) * w * 0.02 + t * w * 0.05
    els.push(line(beaconX + rng.range(-spread, spread), y, beaconX + rng.range(-spread, spread) + rng.range(w * 0.01, w * 0.045), y, palette.glow, rng.range(1, 3), rng.range(0.25, 0.8)))
  }
  for (let i = 0; i < 60; i += 1) {
    els.push(ellipse(rng.range(0, w), rng.range(horizon + 6, h * 0.97), rng.range(2, 7), rng.range(0.7, 1.6), palette.paper, rng.range(0.12, 0.45)))
  }

  const shoreLeft = [[0, h], [0, h * 0.82], [w * 0.2, h * 0.9], [w * 0.3, h]]
  const shoreRight = [[w, h], [w, h * 0.84], [w * 0.8, h * 0.92], [w * 0.68, h]]
  els.push(polygon(shoreLeft, palette.ink, 0.75))
  els.push(polygon(shoreRight, palette.ink, 0.75))

  els.push(...frameElements(palette, w, h))
  els.push(seedCaption(palette, w, h, seed, 'Lantern Light & Lagoon Ripples'))
  return els
}

// ------------------------------------------------------------ heraldry

function shieldOutline(cx, top, sw, sh) {
  const left = cx - sw / 2
  const right = cx + sw / 2
  const bottom = top + sh
  const points = [[left, top], [right, top], [right, top + sh * 0.52]]
  for (let i = 1; i <= 6; i += 1) points.push(quad([right, top + sh * 0.52], [right, top + sh * 0.86], [cx, bottom], i / 6))
  for (let i = 1; i <= 6; i += 1) points.push(quad([cx, bottom], [left, top + sh * 0.86], [left, top + sh * 0.52], i / 6))
  return points
}

function emblemElements(kind, cx, cy, s, primary, secondary, rng, palette) {
  const els = []
  if (kind === 'keep') {
    els.push(rect(cx - s * 0.3, cy - s * 0.28, s * 0.6, s * 0.72, primary, 1))
    for (let i = 0; i < 3; i += 1) els.push(rect(cx - s * 0.3 + i * s * 0.24, cy - s * 0.46, s * 0.14, s * 0.18, primary, 1))
    els.push(path(`M ${r2(cx - s * 0.11)} ${r2(cy + s * 0.44)} L ${r2(cx - s * 0.11)} ${r2(cy + s * 0.08)} Q ${r2(cx)} ${r2(cy - s * 0.08)} ${r2(cx + s * 0.11)} ${r2(cy + s * 0.08)} L ${r2(cx + s * 0.11)} ${r2(cy + s * 0.44)} Z`, { fill: secondary }))
    els.push(circle(cx, cy - s * 0.08, s * 0.07, secondary, 1))
  } else if (kind === 'wave') {
    for (let row = 0; row < 3; row += 1) {
      els.push(path(wavePath(cx - s * 0.52, cx + s * 0.52, cy - s * 0.28 + row * s * 0.28, s * 0.09, 0.055, row * 1.4, s * 0.05, 0.09, row, 20), { stroke: primary, strokeWidth: s * 0.09, lineCap: 'round' }))
    }
  } else if (kind === 'lantern') {
    els.push(polygon([[cx, cy - s * 0.52], [cx + s * 0.34, cy], [cx, cy + s * 0.52], [cx - s * 0.34, cy]], 'none', 1, { stroke: primary, strokeWidth: s * 0.07 }))
    els.push(circle(cx, cy, s * 0.3, palette.glow, 0.3))
    els.push(circle(cx, cy, s * 0.15, primary, 1))
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI) / 3 + 0.3
      els.push(line(cx + Math.cos(angle) * s * 0.42, cy + Math.sin(angle) * s * 0.42, cx + Math.cos(angle) * s * 0.58, cy + Math.sin(angle) * s * 0.58, primary, s * 0.05, 0.9))
    }
  } else if (kind === 'oak') {
    els.push(path(`M ${r2(cx)} ${r2(cy + s * 0.52)} Q ${r2(cx - s * 0.06)} ${r2(cy)} ${r2(cx)} ${r2(cy - s * 0.3)}`, { stroke: primary, strokeWidth: s * 0.09, lineCap: 'round' }))
    for (let i = 0; i < 9; i += 1) {
      const angle = -Math.PI / 2 + (i - 4) * 0.34
      els.push(ellipse(cx + Math.cos(angle) * s * 0.3, cy - s * 0.26 + Math.sin(angle) * s * 0.24, s * 0.13, s * 0.065, primary, 0.95, rng.range(0, 180)))
    }
  } else if (kind === 'ship') {
    els.push(polygon([[cx - s * 0.55, cy + s * 0.18], [cx + s * 0.55, cy + s * 0.18], [cx + s * 0.38, cy + s * 0.48], [cx - s * 0.38, cy + s * 0.48]], primary, 1))
    els.push(line(cx, cy + s * 0.18, cx, cy - s * 0.55, primary, s * 0.06))
    els.push(polygon([[cx, cy - s * 0.55], [cx, cy + s * 0.08], [cx + s * 0.42, cy + s * 0.08]], secondary, 1, { stroke: primary, strokeWidth: s * 0.03 }))
    els.push(polygon([[cx, cy - s * 0.4], [cx, cy + s * 0.08], [cx - s * 0.34, cy + s * 0.08]], primary, 0.85))
    els.push(path(wavePath(cx - s * 0.55, cx + s * 0.55, cy + s * 0.62, s * 0.05, 0.07, 0.5, s * 0.03, 0.12, 2, 16), { stroke: primary, strokeWidth: s * 0.05, lineCap: 'round' }))
  } else {
    els.push(polygon(starPoints(cx, cy, s * 0.55, s * 0.24, 5), primary, 1))
    els.push(circle(cx, cy, s * 0.09, secondary, 1))
  }
  return els
}

function heraldryBanner({ rng, palette, width: w, height: h, seed, motto }) {
  const els = []
  const cx = w / 2
  const sw = Math.min(w * 0.5, h * 0.44)
  const sh = sw * 1.22
  const top = h * 0.13
  const bottom = top + sh
  const fieldA = rng.pick(palette.accents)
  let fieldB = rng.pick(palette.accents)
  if (fieldB === fieldA) fieldB = palette.accents[(palette.accents.indexOf(fieldA) + 2) % palette.accents.length]
  const division = rng.pick(['per-pale', 'per-fess', 'chevron', 'chief'])
  const emblem = rng.pick(['keep', 'wave', 'lantern', 'oak', 'star', 'ship'])

  for (let i = 0; i < 26; i += 1) {
    els.push(polygon(starPoints(rng.range(w * 0.06, w * 0.94), rng.range(h * 0.05, h * 0.95), rng.range(4, 9), rng.range(2, 4), 4), palette.metal, rng.range(0.12, 0.35)))
  }

  const outline = shieldOutline(cx, top, sw, sh)
  els.push(polygon(outline, fieldA, 1, { stroke: palette.ink, strokeWidth: Math.max(3, sw * 0.014) }))

  if (division === 'per-pale') {
    els.push(polygon([[cx, top], [cx + sw / 2, top], [cx + sw / 2, top + sh * 0.52], ...outline.slice(3, 9)], fieldB, 1))
  } else if (division === 'per-fess') {
    els.push(polygon([[cx - sw / 2, top], [cx + sw / 2, top], [cx + sw / 2, top + sh * 0.46], [cx - sw / 2, top + sh * 0.46]], fieldB, 1))
  } else if (division === 'chevron') {
    els.push(path(pointsToPath([
      [cx - sw / 2, top + sh * 0.62], [cx, top + sh * 0.3], [cx + sw / 2, top + sh * 0.62],
      [cx + sw / 2, top + sh * 0.8], [cx, top + sh * 0.48], [cx - sw / 2, top + sh * 0.8],
    ], true), { fill: fieldB }))
  } else {
    els.push(polygon([[cx - sw / 2, top], [cx + sw / 2, top], [cx + sw / 2, top + sh * 0.3], [cx - sw / 2, top + sh * 0.3]], fieldB, 1))
  }

  els.push(polygon(outline, 'none', 1, { stroke: palette.paper, strokeWidth: Math.max(1.5, sw * 0.006) }))
  const inner = shieldOutline(cx, top + sh * 0.035, sw * 0.92, sh * 0.93)
  els.push(polygon(inner, 'none', 0.8, { stroke: palette.metal, strokeWidth: Math.max(1.5, sw * 0.008) }))

  const emblemCy = division === 'chief' ? top + sh * 0.62 : top + sh * 0.48
  const emblemS = sw * 0.52
  els.push(circle(cx, emblemCy, emblemS * 0.82, palette.paper, 0.94, { stroke: palette.metal, strokeWidth: Math.max(2, sw * 0.01) }))
  els.push(...emblemElements(emblem, cx, emblemCy, emblemS, fieldB === palette.paper ? fieldA : palette.ink, fieldA, rng, palette))

  const ribbonY = bottom + h * 0.035
  const ribbonW = Math.min(w * 0.78, sw * 1.65)
  const ribbonH = Math.max(44, Math.min(w, h) * 0.075)
  els.push(polygon([[cx - ribbonW / 2 - ribbonH * 0.7, ribbonY + ribbonH * 0.25], [cx - ribbonW / 2, ribbonY + ribbonH * 0.12], [cx - ribbonW / 2, ribbonY + ribbonH * 0.88], [cx - ribbonW / 2 - ribbonH * 0.7, ribbonY + ribbonH * 0.75], [cx - ribbonW / 2 - ribbonH * 0.35, ribbonY + ribbonH * 0.5]], fieldB, 1, { stroke: palette.ink, strokeWidth: 2 }))
  els.push(polygon([[cx + ribbonW / 2 + ribbonH * 0.7, ribbonY + ribbonH * 0.25], [cx + ribbonW / 2, ribbonY + ribbonH * 0.12], [cx + ribbonW / 2, ribbonY + ribbonH * 0.88], [cx + ribbonW / 2 + ribbonH * 0.7, ribbonY + ribbonH * 0.75], [cx + ribbonW / 2 + ribbonH * 0.35, ribbonY + ribbonH * 0.5]], fieldB, 1, { stroke: palette.ink, strokeWidth: 2 }))
  els.push(rect(cx - ribbonW / 2, ribbonY, ribbonW, ribbonH, palette.paper, 1, { stroke: palette.ink, strokeWidth: 2.5 }))

  const mottoText = String(motto || 'ROOTED IN HEARTHLIGHT').toUpperCase()
  const mottoSize = Math.max(13, Math.min(ribbonH * 0.42, (ribbonW * 0.92) / Math.max(8, mottoText.length * 0.62)))
  els.push(text(cx, ribbonY + ribbonH * 0.52, mottoText, { fontSize: mottoSize, fill: palette.ink, fontWeight: 'bold', letterSpacing: 2 }))
  els.push(text(cx, ribbonY + ribbonH + Math.min(w, h) * 0.045, 'EMBERWILD · PROCEDURAL ESTATE BANNER', {
    fontSize: Math.max(12, Math.min(w, h) * 0.019), fill: inkOn(palette, 2), opacity: 0.85, letterSpacing: 3,
  }))
  els.push(text(cx, top - Math.min(w, h) * 0.045, 'Estate Heraldry Banner', {
    fontSize: Math.max(16, Math.min(w, h) * 0.032), fill: inkOn(palette, 0), opacity: 0.95, letterSpacing: 3,
  }))

  els.push(...frameElements(palette, w, h))
  els.push(seedCaption(palette, w, h, seed, 'Estate Heraldry', inkOn(palette, 3)))
  return els
}

// -------------------------------------------------------------- seal

function waxSealStudy({ rng, palette, width: w, height: h }) {
  const els = []
  const cx = w / 2
  const cy = h * 0.44
  const radius = Math.min(w, h) * 0.27
  const emblem = rng.pick(['lantern', 'oak', 'star', 'keep'])

  for (let i = 0; i < 160; i += 1) {
    els.push(circle(rng.range(0, w), rng.range(0, h), rng.range(0.7, 2), palette.ink, rng.range(0.04, 0.12)))
  }
  els.push(ellipse(cx, cy + radius * 1.06, radius * 1.15, radius * 0.16, palette.ink, 0.22))

  const blob = []
  const lobes = 18
  for (let i = 0; i < lobes; i += 1) {
    const angle = (i / lobes) * Math.PI * 2
    const rr = radius * rng.range(0.93, 1.08)
    blob.push([cx + Math.cos(angle) * rr, cy + Math.sin(angle) * rr])
  }
  els.push(polygon(blob, palette.wax, 1, { stroke: palette.ink, strokeWidth: Math.max(2, radius * 0.012) }))
  for (let i = 0; i < 6; i += 1) {
    const angle = rng.range(0, Math.PI * 2)
    els.push(circle(cx + Math.cos(angle) * radius * rng.range(0.95, 1.12), cy + Math.sin(angle) * radius * rng.range(0.95, 1.12), rng.range(radius * 0.03, radius * 0.07), palette.wax, 0.95))
  }
  els.push(circle(cx, cy, radius * 0.8, 'none', 1, { stroke: palette.paper, strokeWidth: Math.max(2, radius * 0.02), opacity: 0.55 }))
  els.push(circle(cx, cy, radius * 0.78, palette.glow, 0.14))
  els.push(circle(cx, cy, radius * 0.62, 'none', 1, { stroke: palette.paper, strokeWidth: Math.max(1.5, radius * 0.012), opacity: 0.7 }))

  els.push(...emblemElements(emblem, cx, cy, radius * 0.95, palette.paper, palette.wax, rng, palette))

  els.push(text(cx, cy - radius - Math.min(w, h) * 0.075, 'Decorative Wax-Seal Study', {
    fontSize: Math.max(17, Math.min(w, h) * 0.034), fill: inkOn(palette, 0), letterSpacing: 2,
  }))
  els.push(text(cx, cy + radius + Math.min(w, h) * 0.07, SEAL_STUDY_NOTE, {
    fontSize: Math.max(13, Math.min(w, h) * 0.021), fill: inkOn(palette, 2), opacity: 0.88,
  }))

  const bannerW = Math.min(w * 0.94, Math.min(w, h) * 1.55)
  const bannerH = Math.max(52, Math.min(w, h) * 0.085)
  const bannerY = h - bannerH - Math.min(w, h) * 0.055
  els.push(rect(cx - bannerW / 2, bannerY, bannerW, bannerH, palette.ink, 0.94, { stroke: palette.glow, strokeWidth: 2 }))
  const disclaimerSize = Math.max(12, Math.min(bannerH * 0.34, (bannerW * 0.94) / (SEAL_DISCLAIMER.length * 0.56)))
  els.push(text(cx, bannerY + bannerH * 0.52, SEAL_DISCLAIMER, {
    fontSize: disclaimerSize, fill: palette.glow, fontWeight: 'bold', letterSpacing: 1,
  }))

  els.push(...frameElements(palette, w, h))
  return els
}

// ------------------------------------------------------------- registry

export const GENERATOR_DEFS = [
  {
    id: 'oak-tapestry',
    title: 'Autumn Oak & Ember Tapestry',
    description: 'Procedural fractal oak branches, fallen leaves, and drifting embers over a warm dusk.',
    create: oakTapestry,
  },
  {
    id: 'lagoon-ripples',
    title: 'Lantern Light & Lagoon Ripples',
    description: 'Beacon glow and a shore lantern doubled in interference ripples under a starfield.',
    create: lagoonRipples,
  },
  {
    id: 'heraldry-banner',
    title: 'Estate Heraldry Banner',
    description: 'Geometric shield, seeded field division, keep and maritime emblems, and a custom motto line.',
    create: heraldryBanner,
  },
  {
    id: SEAL_GENERATOR_ID,
    title: 'Decorative Wax-Seal Study',
    description: 'A watermarked decorative art study. Never an official seal.',
    create: waxSealStudy,
  },
]

const BY_ID = new Map(GENERATOR_DEFS.map((def) => [def.id, def]))

export function getGenerator(id) {
  return BY_ID.get(id) ?? GENERATOR_DEFS[0]
}

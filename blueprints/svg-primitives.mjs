/**
 * Reusable SVG architectural drafting primitives for crisp cutaway plates.
 * Pure string-building functions (browser + Node safe, zero DOM or external deps).
 */

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  }[ch]))
}

export function round(n, decimals = 2) {
  const factor = 10 ** decimals
  return Math.round(n * factor) / factor
}

/** Architectural dimension line with extension ticks, end arrows, and centered label. */
export function dimLine(x1, y1, x2, y2, label, options = {}) {
  const offset = options.offset ?? 0
  const vertical = Math.abs(x2 - x1) < Math.abs(y2 - y1)
  const tick = options.tick ?? 6
  const cls = options.className ? `dim-line ${options.className}` : 'dim-line'
  const parts = [`<g class="${cls}">`]

  if (vertical) {
    const x = round(x1 + offset)
    const dir = offset >= 0 ? 1 : -1
    const extStart = round(x1 + dir * 3)
    const extEnd = round(x + dir * tick)
    const my = round((y1 + y2) / 2)
    parts.push(`<line x1="${extStart}" y1="${round(y1)}" x2="${extEnd}" y2="${round(y1)}" class="dim-ext"/>`)
    parts.push(`<line x1="${extStart}" y1="${round(y2)}" x2="${extEnd}" y2="${round(y2)}" class="dim-ext"/>`)
    parts.push(`<line x1="${x}" y1="${round(y1)}" x2="${x}" y2="${round(y2)}" class="dim-shaft" marker-start="url(#tick-mark)" marker-end="url(#tick-mark)"/>`)
    const lx = round(x + dir * (options.labelOffset ?? 11))
    const rot = dir >= 0 ? 90 : -90
    parts.push(`<text x="${lx}" y="${my}" class="dim-text" text-anchor="middle" dominant-baseline="central" transform="rotate(${rot} ${lx} ${my})">${esc(label)}</text>`)
  } else {
    const y = round(y1 + offset)
    const dir = offset >= 0 ? 1 : -1
    const extStart = round(y1 + dir * 3)
    const extEnd = round(y + dir * tick)
    const mx = round((x1 + x2) / 2)
    parts.push(`<line x1="${round(x1)}" y1="${extStart}" x2="${round(x1)}" y2="${extEnd}" class="dim-ext"/>`)
    parts.push(`<line x1="${round(x2)}" y1="${extStart}" x2="${round(x2)}" y2="${extEnd}" class="dim-ext"/>`)
    parts.push(`<line x1="${round(x1)}" y1="${y}" x2="${round(x2)}" y2="${y}" class="dim-shaft" marker-start="url(#tick-mark)" marker-end="url(#tick-mark)"/>`)
    const ly = round(y + (options.labelOffset ?? (dir < 0 ? -7 : 12)))
    parts.push(`<text x="${mx}" y="${ly}" class="dim-text" text-anchor="middle">${esc(label)}</text>`)
  }

  parts.push('</g>')
  return parts.join('')
}

/** Masonry or timber cutaway wall rectangle filled with section cross-hatch. */
export function sectionRect(x, y, w, h, material = 'stone', extraClass = '') {
  const pattern = material === 'timber' ? 'url(#hatch-timber)' : material === 'earth' ? 'url(#hatch-earth)' : 'url(#hatch-stone)'
  const cls = ['cut-wall', `mat-${material}`, extraClass].filter(Boolean).join(' ')
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" fill="${pattern}" class="${cls}"/>`
}

/** Structural outline rectangle (elevation face or floorplate). */
export function structRect(x, y, w, h, className = 'struct-fill') {
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" class="${className}"/>`
}

/** Sightline vector with optional directional arrow and mid-line badge. */
export function sightline(x1, y1, x2, y2, label = '', options = {}) {
  const arrow = options.arrow !== false ? ' marker-end="url(#sight-arrow)"' : ''
  const cls = options.secondary ? 'sight-ray sight-secondary' : 'sight-ray'
  const out = [`<line x1="${round(x1)}" y1="${round(y1)}" x2="${round(x2)}" y2="${round(y2)}" class="${cls}"${arrow}/>`]
  if (label) {
    const t = options.t ?? 0.5
    const lx = round(x1 + (x2 - x1) * t + (options.dx ?? 0))
    const ly = round(y1 + (y2 - y1) * t + (options.dy ?? -6))
    out.push(`<text x="${lx}" y="${ly}" class="sight-label" text-anchor="${options.anchor || 'middle'}">${esc(label)}</text>`)
  }
  return out.join('')
}

/** Ground datum line with earth hatching below. */
export function groundDatum(x1, x2, y, label = 'GROUND DATUM ±0.00 m') {
  const w = round(x2 - x1)
  return [
    `<g class="ground-datum">`,
    `<rect x="${round(x1)}" y="${round(y)}" width="${w}" height="12" fill="url(#hatch-earth)" class="earth-band"/>`,
    `<line x1="${round(x1)}" y1="${round(y)}" x2="${round(x2)}" y2="${round(y)}" class="datum-line"/>`,
    label ? `<text x="${round(x2 - 4)}" y="${round(y - 5)}" class="datum-label" text-anchor="end">${esc(label)}</text>` : '',
    `</g>`,
  ].join('')
}

/** Architectural stair run in plan view. */
export function planStairs(x, y, w, h, steps = 6, horizontal = true) {
  const out = [`<g class="stair-plan">`, `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" class="struct-light"/>`]
  if (horizontal) {
    const step = w / steps
    for (let i = 1; i < steps; i++) {
      const sx = round(x + i * step)
      out.push(`<line x1="${sx}" y1="${round(y)}" x2="${sx}" y2="${round(y + h)}" class="struct-thin"/>`)
    }
    out.push(`<line x1="${round(x + 3)}" y1="${round(y + h / 2)}" x2="${round(x + w - 3)}" y2="${round(y + h / 2)}" class="struct-thin" marker-end="url(#small-arrow)"/>`)
  } else {
    const step = h / steps
    for (let i = 1; i < steps; i++) {
      const sy = round(y + i * step)
      out.push(`<line x1="${round(x)}" y1="${sy}" x2="${round(x + w)}" y2="${sy}" class="struct-thin"/>`)
    }
    out.push(`<line x1="${round(x + w / 2)}" y1="${round(y + h - 3)}" x2="${round(x + w / 2)}" y2="${round(y + 3)}" class="struct-thin" marker-end="url(#small-arrow)"/>`)
  }
  out.push('</g>')
  return out.join('')
}

/** Hearth emblem in plan or elevation. */
export function hearthGlyph(cx, cy, r = 13) {
  const x = round(cx)
  const y = round(cy)
  return [
    `<g class="hearth-glyph" transform="translate(${x} ${y})">`,
    `<circle r="${round(r + 4)}" class="hearth-halo"/>`,
    `<circle r="${round(r)}" class="hearth-ring"/>`,
    `<path d="M0,${round(-r * 0.72)} C${round(r * 0.34)},${round(-r * 0.36)} ${round(r * 0.42)},${round(r * 0.08)} ${round(r * 0.16)},${round(r * 0.36)} C${round(r * 0.34)},${round(r * 0.2)} ${round(r * 0.38)},${round(r * 0.56)} 0,${round(r * 0.66)} C${round(-r * 0.38)},${round(r * 0.56)} ${round(-r * 0.34)},${round(r * 0.2)} ${round(-r * 0.16)},${round(r * 0.36)} C${round(-r * 0.42)},${round(r * 0.08)} ${round(-r * 0.34)},${round(-r * 0.36)} 0,${round(-r * 0.72)} Z" class="hearth-flame"/>`,
    `</g>`,
  ].join('')
}

/** Warm lantern symbol (solid star + glow halo). */
export function lanternGlyph(cx, cy, r = 5, alwaysLit = false) {
  const cls = alwaysLit ? 'lantern-node lantern-always' : 'lantern-node'
  return [
    `<g class="${cls}" transform="translate(${round(cx)} ${round(cy)})">`,
    `<circle r="${round(r * 2.1)}" class="lantern-glow"/>`,
    `<circle r="${round(r)}" class="lantern-core"/>`,
    `<line x1="${round(-r * 1.5)}" y1="0" x2="${round(r * 1.5)}" y2="0" class="lantern-ray"/>`,
    `<line x1="0" y1="${round(-r * 1.5)}" x2="0" y2="${round(r * 1.5)}" class="lantern-ray"/>`,
    `</g>`,
  ].join('')
}

/** Architectural tree crown symbol in plan. */
export function planTree(cx, cy, r = 11) {
  const x = round(cx)
  const y = round(cy)
  return [
    `<g class="tree-plan" transform="translate(${x} ${y})">`,
    `<circle r="${round(r)}" class="struct-light"/>`,
    `<circle r="${round(r * 0.65)}" class="struct-dashed"/>`,
    `<circle r="1.8" class="struct-dot"/>`,
    `</g>`,
  ].join('')
}

/** Architectural compass rose for floorplans. */
export function compassRose(cx, cy, r = 24) {
  const x = round(cx)
  const y = round(cy)
  return [
    `<g class="compass-rose" transform="translate(${x} ${y})">`,
    `<circle r="${r}" class="compass-ring"/>`,
    `<circle r="${round(r * 0.72)}" class="compass-inner"/>`,
    `<polygon points="0,${-r + 2} 4.5,-2 0,-6 -4.5,-2" class="compass-north"/>`,
    `<polygon points="0,${r - 2} 4.5,2 0,6 -4.5,2" class="compass-south"/>`,
    `<line x1="${-r - 4}" y1="0" x2="${r + 4}" y2="0" class="compass-axis"/>`,
    `<line x1="0" y1="${-r - 4}" x2="0" y2="${r + 4}" class="compass-axis"/>`,
    `<text x="0" y="${-r - 7}" class="compass-label" text-anchor="middle">N</text>`,
    `<text x="${r + 8}" y="3" class="compass-sub" text-anchor="start">E</text>`,
    `<text x="${-r - 8}" y="3" class="compass-sub" text-anchor="end">W</text>`,
    `<text x="0" y="${r + 12}" class="compass-sub" text-anchor="middle">S</text>`,
    `</g>`,
  ].join('')
}

/** Dual cubit / meter graphic scale bar. */
export function scaleBar(x, y, widthPx, unitsLabel, metersLabel) {
  const seg = widthPx / 4
  const out = [
    `<g class="scale-bar" transform="translate(${round(x)} ${round(y)})">`,
    `<text x="0" y="-6" class="scale-caption">GRAPHIC SCALE · ${esc(unitsLabel)} (${esc(metersLabel)})</text>`,
  ]
  for (let i = 0; i < 4; i++) {
    out.push(`<rect x="${round(i * seg)}" y="0" width="${round(seg)}" height="6" class="${i % 2 === 0 ? 'scale-seg-fill' : 'scale-seg-open'}"/>`)
  }
  out.push(`<text x="0" y="16" class="scale-tick">0</text>`)
  out.push(`<text x="${round(widthPx / 2)}" y="16" class="scale-tick" text-anchor="middle">½</text>`)
  out.push(`<text x="${round(widthPx)}" y="16" class="scale-tick" text-anchor="end">${esc(unitsLabel)}</text>`)
  out.push('</g>')
  return out.join('')
}

/** Section header strip inside a drawing zone (e.g. "A — LONGITUDINAL CUTAWAY ELEVATION"). */
export function panelHeader(x, y, tag, title, note = '') {
  return [
    `<g class="panel-header" transform="translate(${round(x)} ${round(y)})">`,
    `<circle cx="10" cy="0" r="10" class="panel-tag-ring"/>`,
    `<text x="10" y="0.5" class="panel-tag-text" text-anchor="middle" dominant-baseline="central">${esc(tag)}</text>`,
    `<text x="27" y="1" class="panel-title" dominant-baseline="central">${esc(title)}</text>`,
    note ? `<text x="27" y="15" class="panel-note">${esc(note)}</text>` : '',
    `</g>`,
  ].join('')
}

/** Clickable architectural callout pin. */
export function calloutPin(callout, isSelected = false) {
  const cls = isSelected ? 'callout-pin is-selected' : 'callout-pin'
  const x = round(callout.x)
  const y = round(callout.y)
  return [
    `<g class="${cls}" data-callout-id="${esc(callout.id)}" data-plate-view="${esc(callout.view)}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="Callout ${callout.index}: ${esc(callout.title)}">`,
    `<title>${callout.index}. ${esc(callout.title)} — ${esc(callout.actRef)} (${esc(callout.actDate)})</title>`,
    `<circle r="17" class="pin-hit"/>`,
    `<circle r="13.5" class="pin-pulse"/>`,
    `<circle r="10.5" class="pin-body"/>`,
    `<text x="0" y="0.5" class="pin-num" text-anchor="middle" dominant-baseline="central">${callout.index}</text>`,
    `</g>`,
  ].join('')
}

/** Classical architectural drafting border, marginal coordinate grid, and title block. */
export function sheetFrame(plate, options = {}) {
  const w = plate.viewBox.width
  const h = options.height ?? plate.viewBox.height
  const pad = 22
  const inner = 30
  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']
  const rows = ['1', '2', '3', '4', '5', '6']
  const gridParts = ['<g class="sheet-grid-lines">']

  const innerW = w - inner * 2
  const innerH = plate.viewBox.height - inner * 2
  const stepX = innerW / cols.length
  const stepY = innerH / rows.length

  // Fine subgrid (every 20 units)
  for (let gx = inner; gx <= w - inner; gx += 20) {
    gridParts.push(`<line x1="${round(gx)}" y1="${inner}" x2="${round(gx)}" y2="${plate.viewBox.height - inner}" class="grid-minor"/>`)
  }
  for (let gy = inner; gy <= plate.viewBox.height - inner; gy += 20) {
    gridParts.push(`<line x1="${inner}" y1="${round(gy)}" x2="${w - inner}" y2="${round(gy)}" class="grid-minor"/>`)
  }
  // Major zone lines + margin labels
  cols.forEach((col, i) => {
    const x0 = inner + i * stepX
    if (i > 0) {
      gridParts.push(`<line x1="${round(x0)}" y1="${inner}" x2="${round(x0)}" y2="${plate.viewBox.height - inner}" class="grid-major"/>`)
    }
    const cx = round(x0 + stepX / 2)
    gridParts.push(`<text x="${cx}" y="${pad + 5}" class="grid-coord" text-anchor="middle">${col}</text>`)
    gridParts.push(`<text x="${cx}" y="${plate.viewBox.height - pad + 1}" class="grid-coord" text-anchor="middle">${col}</text>`)
  })
  rows.forEach((row, i) => {
    const y0 = inner + i * stepY
    if (i > 0) {
      gridParts.push(`<line x1="${inner}" y1="${round(y0)}" x2="${w - inner}" y2="${round(y0)}" class="grid-major"/>`)
    }
    const cy = round(y0 + stepY / 2)
    gridParts.push(`<text x="${pad + 3}" y="${cy}" class="grid-coord" text-anchor="middle" dominant-baseline="central">${row}</text>`)
    gridParts.push(`<text x="${w - pad - 3}" y="${cy}" class="grid-coord" text-anchor="middle" dominant-baseline="central">${row}</text>`)
  })
  gridParts.push('</g>')

  const borderParts = [
    `<g class="sheet-border">`,
    `<rect x="${pad}" y="${pad}" width="${w - pad * 2}" height="${h - pad * 2}" class="frame-outer"/>`,
    `<rect x="${inner}" y="${inner}" width="${w - inner * 2}" height="${h - inner * 2}" class="frame-inner"/>`,
    `</g>`,
  ].join('')

  // Architectural Title Block (bottom-right inside the sheet)
  const tbW = 290
  const tbH = 128
  const tbX = w - inner - tbW - 10
  const tbY = plate.viewBox.height - inner - tbH - 10

  const titleBlock = [
    `<g class="title-block" transform="translate(${tbX} ${tbY})">`,
    `<rect x="0" y="0" width="${tbW}" height="${tbH}" class="tb-bg"/>`,
    `<line x1="0" y1="24" x2="${tbW}" y2="24" class="tb-rule"/>`,
    `<line x1="0" y1="68" x2="${tbW}" y2="68" class="tb-rule"/>`,
    `<line x1="0" y1="98" x2="${tbW}" y2="98" class="tb-rule"/>`,
    `<line x1="150" y1="68" x2="150" y2="98" class="tb-rule"/>`,
    `<line x1="196" y1="98" x2="196" y2="${tbH}" class="tb-rule"/>`,
    `<text x="10" y="16" class="tb-kicker">EMBERWILD ARCHITECTURAL ARCHIVE · ${esc(plate.plateNumber)}</text>`,
    `<text x="${tbW - 10}" y="16" class="tb-code" text-anchor="end">${esc(plate.code)}</text>`,
    `<text x="10" y="44" class="tb-title">${esc(plate.title)}</text>`,
    `<text x="10" y="59" class="tb-sub">${esc(plate.elevationDatum.slice(0, 62))}</text>`,
    `<text x="10" y="80" class="tb-meta-k">SCALE</text>`,
    `<text x="10" y="92" class="tb-meta-v">${esc(plate.scaleLabel.split('·')[0].trim())}</text>`,
    `<text x="160" y="80" class="tb-meta-k">CAP / LEAF</text>`,
    `<text x="160" y="92" class="tb-meta-v">142 🔥 CAP · LEAF = 0</text>`,
    `<text x="10" y="110" class="tb-meta-k">TRUTH BASIS</text>`,
    `<text x="10" y="122" class="tb-meta-v">${esc(plate.truthSources[0])}</text>`,
    `<text x="206" y="110" class="tb-meta-k">STATUS</text>`,
    `<text x="206" y="122" class="tb-meta-v">PUBLIC · SEALED</text>`,
    `</g>`,
  ].join('')

  return { gridSvg: gridParts.join(''), borderSvg: borderParts, titleBlockSvg: titleBlock }
}

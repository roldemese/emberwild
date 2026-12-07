// SVG serialization and export safeguards.
// The decorative wax-seal disclaimer is enforced here, at the
// export boundary, so no code path can emit a seal study without
// it — in visible text, in the description, and in metadata.

import {
  ARTWORK_ORIGIN,
  LEAF_PIN_LABEL,
  LEAF_PINNED_SUPPLY,
  SEAL_DISCLAIMER,
  SEAL_GENERATOR_ID,
} from './constants.mjs'

export function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function attrs(pairs) {
  return pairs
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([name, value]) => ` ${name}="${escapeXml(value)}"`)
    .join('')
}

function paintAttrs(el) {
  const pairs = []
  if (el.fill && el.fill !== 'none') pairs.push(['fill', el.fill])
  else pairs.push(['fill', 'none'])
  if (el.stroke && el.stroke !== 'none') {
    pairs.push(['stroke', el.stroke])
    pairs.push(['stroke-width', el.strokeWidth ?? 1])
  }
  if (el.opacity !== undefined && el.opacity !== 1) pairs.push(['opacity', el.opacity])
  if (el.lineCap) pairs.push(['stroke-linecap', el.lineCap])
  if (el.lineJoin) pairs.push(['stroke-linejoin', el.lineJoin])
  return attrs(pairs)
}

export function elementToSvg(el) {
  if (el.type === 'circle') {
    return `<circle cx="${el.cx}" cy="${el.cy}" r="${el.r}"${paintAttrs(el)}/>`
  }
  if (el.type === 'ellipse') {
    const transform = el.rotate ? ` transform="rotate(${el.rotate} ${el.cx} ${el.cy})"` : ''
    return `<ellipse cx="${el.cx}" cy="${el.cy}" rx="${el.rx}" ry="${el.ry}"${paintAttrs(el)}${transform}/>`
  }
  if (el.type === 'rect') {
    return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}"${paintAttrs(el)}/>`
  }
  if (el.type === 'line') {
    return `<line x1="${el.x1}" y1="${el.y1}" x2="${el.x2}" y2="${el.y2}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" opacity="${el.opacity}"/>`
  }
  if (el.type === 'polygon') {
    const points = el.points.map(([x, y]) => `${x},${y}`).join(' ')
    return `<polygon points="${points}"${paintAttrs(el)}/>`
  }
  if (el.type === 'path') {
    return `<path d="${escapeXml(el.d)}"${paintAttrs(el)}/>`
  }
  if (el.type === 'text') {
    const anchor = el.anchor === 'middle' ? 'middle' : el.anchor === 'end' ? 'end' : 'start'
    const spacing = el.letterSpacing ? ` letter-spacing="${el.letterSpacing}"` : ''
    return `<text x="${el.x}" y="${el.y}" font-family="${escapeXml(el.fontFamily)}" font-size="${el.fontSize}" font-weight="${escapeXml(el.fontWeight ?? 'normal')}" fill="${escapeXml(el.fill)}" opacity="${el.opacity}" text-anchor="${anchor}" dominant-baseline="middle"${spacing}>${escapeXml(el.text)}</text>`
  }
  return ''
}

export function artworkMetadataText(artwork) {
  const lines = [
    `origin: ${ARTWORK_ORIGIN}`,
    `generator: ${artwork.id}`,
    `title: ${artwork.title}`,
    `seed: ${artwork.seed}`,
    `palette: ${artwork.paletteId}`,
    `aspect: ${artwork.aspectId}`,
    `size: ${artwork.width}x${artwork.height}`,
    `leaf-supply: ${LEAF_PINNED_SUPPLY} (${LEAF_PIN_LABEL} pinned)`,
  ]
  if (artwork.id === SEAL_GENERATOR_ID) lines.push(`disclaimer: ${SEAL_DISCLAIMER}`)
  return lines.join('\n')
}

export function artworkToSvg(artwork) {
  const isSeal = artwork.id === SEAL_GENERATOR_ID
  const title = isSeal ? `${artwork.title} — ${SEAL_DISCLAIMER}` : artwork.title
  const description = isSeal
    ? `${artwork.title}. Seed ${artwork.seed}. ${SEAL_DISCLAIMER}. A procedural art study with no official standing.`
    : `${artwork.title}. Seed ${artwork.seed}. Palette ${artwork.paletteId}. Procedural art from the Emberwild studio. Leaf supply pinned at ${LEAF_PINNED_SUPPLY}.`
  const stops = artwork.backgroundStops
    .map((stop) => `<stop offset="${stop.offset}" stop-color="${escapeXml(stop.color)}"/>`)
    .join('')
  const body = artwork.elements.map(elementToSvg).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${artwork.width}" height="${artwork.height}" viewBox="0 0 ${artwork.width} ${artwork.height}" role="img" aria-label="${escapeXml(title)}" data-generator="${escapeXml(artwork.id)}" data-seed="${escapeXml(artwork.seed)}" data-palette="${escapeXml(artwork.paletteId)}" data-leaf-supply="${LEAF_PINNED_SUPPLY}"><title>${escapeXml(title)}</title><desc>${escapeXml(description)}</desc><metadata>${escapeXml(artworkMetadataText(artwork))}</metadata><defs><linearGradient id="studio-bg" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs><rect x="0" y="0" width="${artwork.width}" height="${artwork.height}" fill="url(#studio-bg)"/>${body}</svg>`
}

const SEAL_TEXT_PATTERN = /<text[^>]*>[^<]*DECORATIVE ART ONLY/

export function ensureSealDisclaimer(svg) {
  const source = String(svg)
  if (!source.includes(`data-generator="${SEAL_GENERATOR_ID}"`)) return source
  let out = source

  if (!out.includes('<metadata>') || !out.slice(out.indexOf('<metadata>'), out.indexOf('</metadata>')).includes(SEAL_DISCLAIMER)) {
    const metadata = `<metadata>disclaimer: ${escapeXml(SEAL_DISCLAIMER)}; classification: decorative art only; official: no</metadata>`
    if (out.includes('</desc>')) out = out.replace('</desc>', `</desc>${metadata}`)
    else if (out.includes('</title>')) out = out.replace('</title>', `</title>${metadata}`)
  }

  if (!SEAL_TEXT_PATTERN.test(out)) {
    const viewBox = out.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
    const w = viewBox ? Number.parseFloat(viewBox[1]) : 1600
    const h = viewBox ? Number.parseFloat(viewBox[2]) : 1600
    const fontSize = Math.max(12, Math.min(30, (w * 0.94) / (SEAL_DISCLAIMER.length * 0.56)))
    const banner = `<g id="decorative-seal-disclaimer"><rect x="${Math.round(w * 0.03)}" y="${Math.round(h - fontSize * 3.2)}" width="${Math.round(w * 0.94)}" height="${Math.round(fontSize * 2.1)}" fill="#14100c" opacity="0.94"/><text x="${Math.round(w / 2)}" y="${Math.round(h - fontSize * 2.1)}" font-family="Georgia, 'Times New Roman', serif" font-size="${Math.round(fontSize)}" font-weight="bold" fill="#ffd98a" text-anchor="middle" dominant-baseline="middle">${escapeXml(SEAL_DISCLAIMER)}</text></g>`
    out = out.replace('</svg>', `${banner}</svg>`)
  }
  return out
}

export function finalizeSvgExport(svg, artwork) {
  if (artwork && artwork.id !== SEAL_GENERATOR_ID && !String(svg).includes(`data-generator="${SEAL_GENERATOR_ID}"`)) {
    return String(svg)
  }
  return ensureSealDisclaimer(svg)
}

function slug(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'art'
}

export function buildExportFilename(artwork, extension) {
  const ext = String(extension).replace(/^\./, '').toLowerCase()
  const prefix = artwork.id === SEAL_GENERATOR_ID ? 'emberwild-decorative-art-only-seal' : `emberwild-${slug(artwork.id)}`
  return `${prefix}-${slug(artwork.seed)}-${slug(artwork.paletteId)}-${artwork.width}x${artwork.height}.${ext}`
}

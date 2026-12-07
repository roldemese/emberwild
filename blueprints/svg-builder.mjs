/**
 * Unified architectural SVG sheet renderer & print-to-poster SVG exporter.
 * Supports Cyanotype Blueprint mode and Warm Archivist Parchment mode,
 * live layer toggling (structure, sightlines, civic, grid), and clean poster export.
 */
import { getPlateById } from './data.mjs'
import { buildGateTowerLayers, buildKeepLayers, buildLibraryLayers } from './plates-keep-library-gate.mjs'
import { buildEstateRingLayers, buildLagoonFleetLayers, buildWatchtowerLayers } from './plates-watchtower-fleet-ring.mjs'
import { calloutPin, esc, round, sheetFrame } from './svg-primitives.mjs'

export const LAYER_IDS = Object.freeze(['grid', 'structure', 'sightlines', 'civic'])

export const DEFAULT_LAYERS = Object.freeze({
  grid: true,
  structure: true,
  sightlines: true,
  civic: true,
})

export const THEMES = Object.freeze({
  cyanotype: Object.freeze({
    id: 'cyanotype',
    label: 'Cyanotype Blueprint',
    paper: '#0d2b4e',
    paperEdge: '#081d36',
    ink: '#eef7ff',
    inkSoft: '#b6d8f7',
    inkDim: '#7eb2de',
    gridMinor: 'rgba(130, 198, 255, 0.11)',
    gridMajor: 'rgba(142, 208, 255, 0.28)',
    fillPrimary: 'rgba(30, 88, 148, 0.42)',
    fillSoft: 'rgba(18, 56, 98, 0.46)',
    fillLight: 'rgba(92, 168, 235, 0.14)',
    roofFill: 'rgba(108, 184, 248, 0.24)',
    hatchStone: '#9bd2ff',
    hatchTimber: '#73bdf5',
    hatchEarth: '#5ba4df',
    hatchPrivate: 'rgba(246, 186, 84, 0.34)',
    accent: '#f7b955',
    accentSoft: 'rgba(247, 185, 85, 0.22)',
    sight: '#6be5ff',
    sightCone: 'rgba(107, 229, 255, 0.11)',
    water: '#6be5ff',
    cardBg: 'rgba(8, 28, 52, 0.86)',
    pinBg: '#f7b955',
    pinText: '#0a1f38',
    pinSelectedBg: '#ffffff',
    pinSelectedStroke: '#f7b955',
    snow: '#ffffff',
  }),
  parchment: Object.freeze({
    id: 'parchment',
    label: 'Warm Archivist Parchment',
    paper: '#f5ecda',
    paperEdge: '#e6d7ba',
    ink: '#241b13',
    inkSoft: '#4f3d2d',
    inkDim: '#6b5340',
    gridMinor: 'rgba(84, 62, 38, 0.09)',
    gridMajor: 'rgba(84, 62, 38, 0.24)',
    fillPrimary: 'rgba(182, 152, 114, 0.28)',
    fillSoft: 'rgba(218, 198, 164, 0.32)',
    fillLight: 'rgba(130, 102, 70, 0.12)',
    roofFill: 'rgba(118, 84, 52, 0.22)',
    hatchStone: '#4b3828',
    hatchTimber: '#7c512c',
    hatchEarth: '#6e5c47',
    hatchPrivate: 'rgba(176, 68, 30, 0.26)',
    accent: '#a83c18',
    accentSoft: 'rgba(180, 67, 28, 0.16)',
    sight: '#1f6458',
    sightCone: 'rgba(31, 100, 88, 0.10)',
    water: '#245e78',
    cardBg: 'rgba(248, 240, 224, 0.92)',
    pinBg: '#a83c18',
    pinText: '#fbf6ec',
    pinSelectedBg: '#241b13',
    pinSelectedStroke: '#a83c18',
    snow: '#ffffff',
  }),
})

const PLATE_BUILDERS = {
  keep: buildKeepLayers,
  library: buildLibraryLayers,
  'gate-tower': buildGateTowerLayers,
  watchtower: buildWatchtowerLayers,
  'lagoon-fleet': buildLagoonFleetLayers,
  'estate-ring': buildEstateRingLayers,
}

export function buildSvgThemeCss(themeKey = 'cyanotype') {
  const t = THEMES[themeKey] || THEMES.cyanotype
  return `
    svg { font-family: "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace; }
    .sheet-bg { fill: url(#paper-grad); }
    .frame-outer { fill: none; stroke: ${t.ink}; stroke-width: 1.8; }
    .frame-inner { fill: none; stroke: ${t.inkSoft}; stroke-width: 0.9; }
    .grid-minor { stroke: ${t.gridMinor}; stroke-width: 0.55; }
    .grid-major { stroke: ${t.gridMajor}; stroke-width: 0.85; stroke-dasharray: 4 3; }
    .grid-coord { fill: ${t.inkDim}; font-size: 8.5px; letter-spacing: 0.08em; }
    .zone-divider { stroke: ${t.inkDim}; stroke-width: 0.9; stroke-dasharray: 8 4; opacity: 0.7; }
    .datum-line { stroke: ${t.ink}; stroke-width: 1.4; }
    .datum-label { fill: ${t.inkDim}; font-size: 8px; letter-spacing: 0.09em; }
    .earth-band { stroke: none; opacity: 0.55; }
    .cut-wall { stroke: ${t.ink}; stroke-width: 1.35; }
    .struct-fill { fill: ${t.fillPrimary}; stroke: ${t.ink}; stroke-width: 1.25; }
    .struct-fill-soft { fill: ${t.fillSoft}; stroke: ${t.inkSoft}; stroke-width: 1.05; }
    .struct-light { fill: ${t.fillLight}; stroke: ${t.inkSoft}; stroke-width: 0.9; }
    .struct-roof { fill: ${t.roofFill}; stroke: ${t.ink}; stroke-width: 1.3; }
    .struct-line { fill: none; stroke: ${t.ink}; stroke-width: 1.2; }
    .struct-heavy { fill: none; stroke: ${t.ink}; stroke-width: 2.1; stroke-linecap: round; }
    .struct-thin { fill: none; stroke: ${t.inkSoft}; stroke-width: 0.75; }
    .struct-micro { stroke: ${t.inkDim}; stroke-width: 0.55; opacity: 0.75; }
    .struct-dashed { fill: none; stroke: ${t.inkDim}; stroke-width: 0.9; stroke-dasharray: 4 3; }
    .struct-ghost { fill: none; stroke: ${t.inkDim}; stroke-width: 1; stroke-dasharray: 3 3; opacity: 0.65; }
    .struct-dot { fill: ${t.ink}; }
    .window-pane { fill: ${t.sightCone}; stroke: ${t.ink}; stroke-width: 1.1; }
    .window-line { stroke: ${t.sight}; stroke-width: 3; }
    .door-opening { fill: ${t.paper}; stroke: ${t.ink}; stroke-width: 1.2; }
    .portal-arch { fill: none; stroke: ${t.accent}; stroke-width: 2.1; stroke-dasharray: 5 2; }
    .private-zone { fill: ${t.accentSoft}; stroke: ${t.accent}; stroke-width: 1.1; stroke-dasharray: 5 3; }
    .court-ring { fill: none; stroke: ${t.inkDim}; stroke-width: 0.85; stroke-dasharray: 6 4; opacity: 0.55; }
    .seat-dot { fill: ${t.fillPrimary}; stroke: ${t.ink}; stroke-width: 1.2; }
    .accent-fill { fill: ${t.accent}; stroke: ${t.ink}; stroke-width: 0.9; }
    .accent-stroke { fill: none; stroke: ${t.accent}; stroke-width: 1.4; }
    .snow-cap { fill: none; stroke: ${t.snow}; stroke-width: 2.2; stroke-linecap: round; opacity: 0.85; }
    .waterline { stroke: ${t.water}; stroke-width: 1.4; stroke-dasharray: 10 3 2 3; }
    .hearth-halo { fill: ${t.accentSoft}; stroke: none; }
    .hearth-ring { fill: ${t.cardBg}; stroke: ${t.accent}; stroke-width: 1.6; }
    .hearth-flame { fill: ${t.accent}; stroke: none; }
    .lantern-glow { fill: ${t.accentSoft}; stroke: none; }
    .lantern-core { fill: ${t.accent}; stroke: ${t.ink}; stroke-width: 0.7; }
    .lantern-ray { stroke: ${t.accent}; stroke-width: 0.9; opacity: 0.85; }
    .rampart-wall { fill: none; stroke: ${t.ink}; stroke-width: 4.5; }
    .ring-issued { fill: none; stroke: ${t.accent}; stroke-width: 1.25; stroke-dasharray: 4 2; }
    .ring-terrace { fill: none; stroke: ${t.inkDim}; stroke-width: 0.85; opacity: 0.65; }
    .estate-state-marker { fill: ${t.cardBg}; stroke: ${t.ink}; stroke-width: 1.6; }
    .cap-tick-lit { stroke: ${t.accent}; stroke-width: 2.4; stroke-linecap: round; }
    .cap-tick-open { stroke: ${t.inkDim}; stroke-width: 0.95; opacity: 0.72; }
    .cap-tick-122 { stroke: ${t.sight}; stroke-width: 2.2; }
    .roll-extra-arc { fill: none; stroke: ${t.accent}; stroke-width: 3.2; stroke-dasharray: 3 2; }
    .sight-ray { stroke: ${t.sight}; stroke-width: 1.15; stroke-dasharray: 6 3; }
    .sight-secondary { opacity: 0.72; stroke-dasharray: 3 3; }
    .sight-axis { stroke: ${t.sight}; stroke-width: 0.95; stroke-dasharray: 12 4 2 4; opacity: 0.85; }
    .sight-cone { fill: ${t.sightCone}; stroke: ${t.sight}; stroke-width: 0.75; stroke-dasharray: 3 3; }
    .sight-arc { fill: none; stroke: ${t.sight}; stroke-width: 1.1; stroke-dasharray: 7 4; opacity: 0.85; }
    .sight-label { fill: ${t.sight}; font-size: 8px; letter-spacing: 0.08em; font-weight: 600; }
    .dim-ext { stroke: ${t.inkDim}; stroke-width: 0.65; }
    .dim-shaft { stroke: ${t.inkSoft}; stroke-width: 0.85; }
    .dim-text { fill: ${t.inkSoft}; font-size: 8.5px; letter-spacing: 0.06em; }
    .panel-tag-ring { fill: ${t.accent}; stroke: ${t.ink}; stroke-width: 0.9; }
    .panel-tag-text { fill: ${t.pinText}; font-size: 10px; font-weight: 700; }
    .panel-title { fill: ${t.ink}; font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 13.5px; font-weight: 700; letter-spacing: 0.05em; }
    .panel-note { fill: ${t.inkDim}; font-size: 8.5px; letter-spacing: 0.03em; }
    .anno-room { fill: ${t.ink}; font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; }
    .anno-sub { fill: ${t.inkSoft}; font-size: 8.5px; letter-spacing: 0.08em; font-weight: 600; }
    .anno-micro { fill: ${t.inkSoft}; font-size: 7.6px; letter-spacing: 0.06em; }
    .anno-micro-dim { fill: ${t.inkDim}; font-size: 7.2px; letter-spacing: 0.05em; }
    .note-card { fill: ${t.cardBg}; stroke: ${t.inkSoft}; stroke-width: 1; }
    .note-card-k { fill: ${t.accent}; font-size: 8.5px; font-weight: 700; letter-spacing: 0.08em; }
    .note-card-v { fill: ${t.ink}; font-size: 9px; font-weight: 700; letter-spacing: 0.05em; }
    .note-card-row { fill: ${t.inkSoft}; font-size: 8.2px; letter-spacing: 0.02em; }
    .roll-id { fill: ${t.accent}; font-size: 8.5px; font-weight: 700; }
    .roll-holder { fill: ${t.ink}; font-size: 8.4px; font-weight: 600; }
    .roll-sub { fill: ${t.inkSoft}; font-size: 8px; }
    .roll-tag { fill: ${t.inkSoft}; font-size: 7.6px; font-weight: 600; letter-spacing: 0.04em; }
    .compass-ring { fill: ${t.cardBg}; stroke: ${t.ink}; stroke-width: 1.1; }
    .compass-inner { fill: none; stroke: ${t.inkDim}; stroke-width: 0.7; stroke-dasharray: 2 2; }
    .compass-north { fill: ${t.accent}; stroke: ${t.ink}; stroke-width: 0.7; }
    .compass-south { fill: none; stroke: ${t.inkSoft}; stroke-width: 0.8; }
    .compass-axis { stroke: ${t.inkDim}; stroke-width: 0.7; }
    .compass-label { fill: ${t.accent}; font-size: 10px; font-weight: 700; }
    .compass-sub { fill: ${t.inkDim}; font-size: 8px; }
    .scale-caption { fill: ${t.inkSoft}; font-size: 7.8px; letter-spacing: 0.07em; }
    .scale-seg-fill { fill: ${t.ink}; stroke: ${t.ink}; stroke-width: 0.8; }
    .scale-seg-open { fill: none; stroke: ${t.ink}; stroke-width: 0.8; }
    .scale-tick { fill: ${t.inkDim}; font-size: 7.8px; }
    .tb-bg { fill: ${t.cardBg}; stroke: ${t.ink}; stroke-width: 1.5; }
    .tb-rule { stroke: ${t.inkSoft}; stroke-width: 0.85; }
    .tb-rule-soft { stroke: ${t.gridMajor}; stroke-width: 0.6; }
    .tb-kicker { fill: ${t.accent}; font-size: 8px; font-weight: 700; letter-spacing: 0.08em; }
    .tb-code { fill: ${t.ink}; font-size: 9px; font-weight: 700; letter-spacing: 0.08em; }
    .tb-title { fill: ${t.ink}; font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 14.5px; font-weight: 700; }
    .tb-sub { fill: ${t.inkDim}; font-size: 6.7px; letter-spacing: 0.03em; }
    .tb-meta-k { fill: ${t.inkDim}; font-size: 6.8px; letter-spacing: 0.09em; }
    .tb-meta-v { fill: ${t.ink}; font-size: 7.5px; font-weight: 600; }
    .callout-pin { cursor: pointer; outline: none; }
    .pin-hit { fill: transparent; }
    .pin-pulse { fill: none; stroke: ${t.accent}; stroke-width: 1.2; opacity: 0.45; }
    .pin-body { fill: ${t.pinBg}; stroke: ${t.ink}; stroke-width: 1.25; }
    .pin-num { fill: ${t.pinText}; font-size: 10px; font-weight: 700; pointer-events: none; }
    .callout-pin:hover .pin-pulse, .callout-pin:focus-visible .pin-pulse { opacity: 1; stroke-width: 2; }
    .callout-pin.is-selected .pin-body { fill: ${t.pinSelectedBg}; stroke: ${t.pinSelectedStroke}; stroke-width: 2.2; }
    .callout-pin.is-selected .pin-num { fill: ${t.pinSelectedStroke}; }
    .callout-pin.is-selected .pin-pulse { opacity: 1; stroke: ${t.pinSelectedStroke}; stroke-width: 2; stroke-dasharray: 3 2; }
    .poster-legend-bg { fill: ${t.cardBg}; stroke: ${t.inkSoft}; stroke-width: 1; }
    .poster-legend-title { fill: ${t.accent}; font-size: 8.5px; font-weight: 700; letter-spacing: 0.09em; }
    .poster-legend-item { fill: ${t.ink}; font-size: 7.3px; font-weight: 600; }
    .poster-legend-act { fill: ${t.inkDim}; font-size: 6.8px; }
  `
}

function buildDefs(themeKey) {
  const t = THEMES[themeKey] || THEMES.cyanotype
  return `
  <defs>
    <radialGradient id="paper-grad" cx="50%" cy="46%" r="72%">
      <stop offset="0%" stop-color="${t.paper}"/>
      <stop offset="100%" stop-color="${t.paperEdge}"/>
    </radialGradient>
    <pattern id="hatch-stone" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="8" stroke="${t.hatchStone}" stroke-width="1.15" stroke-opacity="0.72"/>
      <line x1="4" y1="0" x2="4" y2="8" stroke="${t.hatchStone}" stroke-width="0.55" stroke-opacity="0.45"/>
    </pattern>
    <pattern id="hatch-timber" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
      <line x1="0" y1="0" x2="0" y2="7" stroke="${t.hatchTimber}" stroke-width="1.0" stroke-opacity="0.68"/>
    </pattern>
    <pattern id="hatch-earth" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="10" stroke="${t.hatchEarth}" stroke-width="0.9" stroke-opacity="0.55"/>
      <line x1="0" y1="0" x2="10" y2="0" stroke="${t.hatchEarth}" stroke-width="0.7" stroke-opacity="0.38"/>
    </pattern>
    <pattern id="hatch-private" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="9" stroke="${t.hatchPrivate}" stroke-width="1.8"/>
    </pattern>
    <marker id="tick-mark" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto">
      <line x1="1" y1="7" x2="7" y2="1" stroke="${t.inkSoft}" stroke-width="1.2"/>
    </marker>
    <marker id="sight-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M1,1.5 L9,5 L1,8.5 Z" fill="${t.sight}"/>
    </marker>
    <marker id="small-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
      <path d="M1,1 L7,4 L1,7 Z" fill="${t.inkSoft}"/>
    </marker>
  </defs>`
}

function normalizeLayers(layers) {
  return {
    grid: layers?.grid !== false,
    structure: layers?.structure !== false,
    sightlines: layers?.sightlines !== false,
    civic: layers?.civic !== false,
  }
}

function layerGroup(id, content, visible, stripHidden = false) {
  if (!visible && stripHidden) return ''
  const style = visible ? '' : ' style="display:none"'
  return `<g data-layer="${id}" data-visible="${visible ? 'true' : 'false'}"${style}>${content}</g>`
}

/**
 * Render an interactive SVG architectural sheet for any of the 6 Emberwild plates.
 */
export function renderPlateSvg(plateId, options = {}) {
  const plate = getPlateById(plateId)
  const themeKey = THEMES[options.theme] ? options.theme : 'cyanotype'
  const layers = normalizeLayers(options.layers)
  const selectedId = options.selectedCalloutId || null
  const isPoster = options.poster === true

  const builder = PLATE_BUILDERS[plate.id]
  if (!builder) throw new Error(`Unknown blueprint plate: ${plate.id}`)
  const drawn = builder()

  const totalH = isPoster ? plate.viewBox.height + 112 : plate.viewBox.height
  const frame = sheetFrame(plate, { height: totalH })
  const pinsSvg = plate.callouts.map((c) => calloutPin(c, c.id === selectedId)).join('')

  let posterFooter = ''
  if (isPoster) {
    const colW = 372
    const baseY = plate.viewBox.height - 6
    const items = plate.callouts.map((c, idx) => {
      const col = idx % 3
      const row = Math.floor(idx / 3)
      const ix = round(42 + col * colW)
      const iy = round(baseY + 26 + row * 23)
      const titleLine = `${c.index}. ${c.title}`
      const actLine = `${c.actRef} (${c.actDate})`
      return [
        `<text x="${ix}" y="${iy}" class="poster-legend-item">${esc(titleLine.slice(0, 58))}</text>`,
        `<text x="${ix + 10}" y="${iy + 9.5}" class="poster-legend-act">${esc(actLine.slice(0, 62))}</text>`,
      ].join('')
    }).join('')
    posterFooter = [
      `<g data-poster-legend="true">`,
      `<rect x="30" y="${baseY}" width="1140" height="92" class="poster-legend-bg"/>`,
      `<text x="42" y="${baseY + 13}" class="poster-legend-title">SEALED CITATIONS &amp; CALLOUT KEY · ${esc(plate.plateNumber)} (${esc(plate.code)}) · LEAF PINNED AT 0</text>`,
      items,
      `</g>`,
    ].join('')
  }

  const dimsAttr = isPoster ? ' width="18in" height="13.08in" preserveAspectRatio="xMidYMid meet"' : ''
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${plate.viewBox.width} ${totalH}"${dimsAttr} data-plate="${esc(plate.id)}" data-code="${esc(plate.code)}" data-theme="${esc(themeKey)}" data-leaf="0" role="group" aria-label="${esc(plate.plateNumber)}: ${esc(plate.title)}">`,
    `<title>${esc(plate.plateNumber)} — ${esc(plate.title)} (${esc(plate.code)})</title>`,
    `<desc>${esc(plate.summary)}</desc>`,
    `<style>${buildSvgThemeCss(themeKey)}</style>`,
    buildDefs(themeKey),
    `<rect x="0" y="0" width="${plate.viewBox.width}" height="${totalH}" class="sheet-bg"/>`,
    layerGroup('grid', frame.gridSvg, layers.grid, isPoster),
    frame.borderSvg,
    layerGroup('structure', drawn.structure, layers.structure, isPoster),
    layerGroup('sightlines', drawn.sightlines, layers.sightlines, isPoster),
    layerGroup('civic', `${drawn.civic}${frame.titleBlockSvg}${pinsSvg}`, layers.civic, isPoster),
    posterFooter,
    '</svg>',
  ].join('')

  return svg
}

/**
 * Generate a self-contained print-to-poster SVG file with XML declaration and citation legend.
 */
export function buildPosterSvg(plateId, options = {}) {
  const plate = getPlateById(plateId)
  const themeKey = THEMES[options.theme] ? options.theme : 'cyanotype'
  const svg = renderPlateSvg(plate.id, {
    theme: themeKey,
    layers: options.layers,
    selectedCalloutId: null,
    poster: true,
  })
  return {
    filename: `emberwild-${plate.code.toLowerCase()}-${plate.id}-${themeKey}.svg`,
    mimeType: 'image/svg+xml;charset=utf-8',
    content: `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`,
  }
}

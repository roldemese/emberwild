// Facade that ties seed, palette, aspect, and generator together.
// Pure and DOM-free so Node tests exercise the exact browser path.

import { LEAF_PINNED_SUPPLY, SEAL_DISCLAIMER, SEAL_GENERATOR_ID } from './constants.mjs'
import { artworkToSvg, finalizeSvgExport } from './export.mjs'
import { GENERATOR_DEFS, getGenerator } from './generators.mjs'
import { getPalette, PALETTES } from './palettes.mjs'
import { createRng, DEFAULT_SEED, normalizeSeed } from './prng.mjs'

export { DEFAULT_SEED, LEAF_PINNED_SUPPLY, PALETTES, SEAL_DISCLAIMER, SEAL_GENERATOR_ID }

export const ASPECTS = [
  { id: 'wallpaper-16-9', label: '16:9 Wallpaper', ratio: '16:9', width: 1920, height: 1080 },
  { id: 'emblem-1-1', label: '1:1 Emblem', ratio: '1:1', width: 1600, height: 1600 },
  { id: 'poster-2-3', label: '2:3 Poster', ratio: '2:3', width: 1440, height: 2160 },
]

const ASPECT_BY_ID = new Map(ASPECTS.map((aspect) => [aspect.id, aspect]))

export function getAspect(id) {
  return ASPECT_BY_ID.get(id) ?? ASPECTS[0]
}

export function listGenerators() {
  return GENERATOR_DEFS.map(({ id, title, description }) => ({ id, title, description }))
}

export function sanitizeMotto(motto) {
  return String(motto ?? '')
    .replace(/[<>&"'\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64)
}

function backgroundStops(palette) {
  const colors = palette.gradient
  return colors.map((color, index) => ({ offset: index / (colors.length - 1), color }))
}

export function generateArtwork(options = {}) {
  const generator = getGenerator(options.generatorId)
  const palette = getPalette(options.paletteId)
  const aspect = getAspect(options.aspectId)
  const width = Number.isFinite(options.width) ? Math.round(options.width) : aspect.width
  const height = Number.isFinite(options.height) ? Math.round(options.height) : aspect.height
  const seed = normalizeSeed(options.seed)
  const motto = sanitizeMotto(options.motto) || 'ROOTED IN HEARTHLIGHT'

  const rng = createRng(seed)
  const elements = generator.create({ rng, palette, width, height, seed, motto })

  const artwork = {
    id: generator.id,
    title: generator.title,
    description: generator.description,
    seed,
    paletteId: palette.id,
    paletteLabel: palette.label,
    aspectId: aspect.id,
    width,
    height,
    motto,
    leafSupply: LEAF_PINNED_SUPPLY,
    backgroundStops: backgroundStops(palette),
    elements,
  }
  artwork.svg = finalizeSvgExport(artworkToSvg(artwork), artwork)
  return artwork
}

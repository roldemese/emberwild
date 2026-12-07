// Palette presets for the Emberwild studio. Pure data, zero dependencies.
// Every generator reads colors only from here, so switching palette
// recolors the same seeded composition instead of reshuffling it.

export const PALETTES = [
  {
    id: 'hearth-amber',
    label: 'Hearth Amber',
    paper: '#f6e3bd',
    ink: '#2e1a0e',
    metal: '#d99a3d',
    glow: '#ffb648',
    wax: '#8e2f1c',
    bark: '#4a2b16',
    gradient: ['#180b06', '#3d1708', '#8a3b12', '#d9822b'],
    accents: ['#e25822', '#f07f13', '#ffb648', '#ffe8a3', '#a8321f', '#7a9a3d'],
    foliage: ['#b84a1b', '#d96c1e', '#e99a2b', '#8f5a1d', '#c23b22', '#e8b84b'],
    water: ['#f2a541', '#e07b2a', '#b84a1b', '#6b2d12', '#ffe1a0'],
  },
  {
    id: 'dusk-lagoon',
    label: 'Dusk Lagoon',
    paper: '#e8f2e9',
    ink: '#0b2233',
    metal: '#7fc4b5',
    glow: '#ffd98a',
    wax: '#7a2e35',
    bark: '#12303f',
    gradient: ['#04101f', '#0a2e47', '#12607a', '#e8a15c'],
    accents: ['#2ec4b6', '#ffd98a', '#ff8c5a', '#7fc4b5', '#f4f1de', '#e07a3f'],
    foliage: ['#1d7a6f', '#2a9d8f', '#e9c46a', '#f4a261', '#2ec4b6', '#8ecae6'],
    water: ['#0a2e47', '#12607a', '#2ec4b6', '#ffd98a', '#f4f1de'],
  },
  {
    id: 'sarth-parchment',
    label: 'Sarth Parchment',
    paper: '#f3e5c3',
    ink: '#3a2a18',
    metal: '#b08a3e',
    glow: '#e9a13b',
    wax: '#7d2a1e',
    bark: '#5a3d22',
    gradient: ['#e8d5a8', '#d9bd85', '#b08a3e', '#6e4f27'],
    accents: ['#a65a2a', '#c98f2e', '#7d2a1e', '#4f6b3a', '#2f4f4f', '#e9d8a6'],
    foliage: ['#7a7a2e', '#a65a2a', '#c98f2e', '#4f6b3a', '#8f3b22', '#d9a441'],
    water: ['#8aa8a2', '#5f857e', '#2f4f4f', '#c98f2e', '#f3e5c3'],
  },
  {
    id: 'solstice-midnight',
    label: 'Solstice Midnight',
    paper: '#e8e6f0',
    ink: '#0d0d1f',
    metal: '#b8b3d9',
    glow: '#ffd98a',
    wax: '#5e2438',
    bark: '#d8d2ea',
    gradient: ['#050510', '#10102e', '#2a2a5e', '#6b3a6e'],
    accents: ['#ffd98a', '#b8b3d9', '#7a6fd0', '#e07a9a', '#5ec4b6', '#f2ead8'],
    foliage: ['#3a5a8c', '#7a6fd0', '#c98ac9', '#e9c46a', '#5ec4b6', '#2a3a6e'],
    water: ['#10102e', '#2a2a5e', '#5ec4b6', '#ffd98a', '#e8e6f0'],
  },
]

const BY_ID = new Map(PALETTES.map((palette) => [palette.id, palette]))

export function getPalette(id) {
  return BY_ID.get(id) ?? PALETTES[0]
}

export function isPaletteId(id) {
  return BY_ID.has(id)
}

/**
 * Emberwild World Atlas.
 * Ground positions come from the place files.
 * The Hearth is the origin. x is east, z is south, meters.
 * Gates on the wilds ring are shifted so the hearth gate sits on the Hearth.
 * Ships keep the lagoon's own meters, pinned at the lagoon gate.
 * Leaf stays at 0.
 */

export const CUBIT_METERS = 0.457
export const RING_RADIUS = 24

export const COLORS = {
  ink: '#3a2618',
  parchment: '#f4ead8',
  card: '#fff8ee',
  ember: '#8a3b12',
  emberBright: '#c45a1a',
  water: '#d7e6e4',
  waterInk: '#1e3d48',
}

/**
 * Coordinates copied from the place files.
 * Tests compare these numbers with content/places and the walkable hulls.
 */
export const SOURCE = {
  cubitMeters: CUBIT_METERS,
  ringRadius: RING_RADIUS,
  courtRadius: 74,
  keep: {
    hearth: { x: 0, y: 0, z: 0 },
    house: { x: -22, y: 6.855, z: -2, sx: 27.42, sy: 13.71, sz: 9.14 },
    door: { x: -11.4, y: 1.1, z: 8.2 },
    sanctuary: { x: 0, z: -20, s: 9.14 },
  },
  wilds: {
    keep: { x: 0, y: 0, z: 24 },
    'town-hall': { x: 11.153356129050445, y: 0, z: 21.25094461567704 },
    library: { x: 5.743575942901384, y: 0, z: -23.30260361822525 },
    'forge-workspace': { x: -23.825012978353296, y: 0, z: -2.8928803261277656 },
    'estate-grove': { x: 22.440389824449955, y: 0, z: 8.510517289020854 },
    lagoon: { x: 23.825012978353296, y: 0, z: -2.892880326127749 },
  },
  dock: { x: 0, y: 0.7, z: 6, sx: 8, sz: 22 },
  ships: {
    rosen: { x: 0, y: 0, z: -48, sx: 63.1, sz: 13.35 },
    navy: { x: 230, y: 0, z: -90, sx: 250, sz: 33.5 },
    starfleet: { x: -210, y: 0, z: -140, sx: 168.9, sz: 134.11 },
  },
}

const LEAF = 'Leaf stays at 0.'

export function round2(n) {
  return Math.round(n * 100) / 100
}

export function distanceFromHearth(x, z) {
  return Math.hypot(x, z)
}

export function shiftToHearth(point, hearthGate) {
  return {
    x: point.x - hearthGate.x,
    z: point.z - hearthGate.z,
  }
}

export function lagoonOrigin(source = SOURCE) {
  return shiftToHearth(source.wilds.lagoon, source.wilds.keep)
}

export function lagoonToHearth(x, z, source = SOURCE) {
  const origin = lagoonOrigin(source)
  return { x: origin.x + x, z: origin.z + z }
}

export function plainOffset(x, z) {
  const ax = round2(Math.abs(x))
  const north = round2(-z)
  const an = round2(Math.abs(north))
  if (ax === 0 && an === 0) return 'At the Hearth.'
  const parts = []
  if (ax !== 0) parts.push(`${ax.toFixed(2)} m ${x > 0 ? 'east' : 'west'}`)
  if (an !== 0) parts.push(`${an.toFixed(2)} m ${north > 0 ? 'north' : 'south'}`)
  return `${parts.join(' and ')} of the Hearth.`
}

export function formatDistance(x, z) {
  return `${round2(distanceFromHearth(x, z)).toFixed(2)} m from the Hearth.`
}

export function formatCoordinates(x, z) {
  return `x ${round2(x).toFixed(2)} · z ${round2(z).toFixed(2)}`
}

export function walkHref(place) {
  return `/?place=${encodeURIComponent(place)}`
}

function landmark(fields) {
  const x = fields.x
  const z = fields.z
  return {
    ...fields,
    distance: distanceFromHearth(x, z),
    offsetText: plainOffset(x, z),
    distanceText: formatDistance(x, z),
    coordinateText: formatCoordinates(x, z),
    href: walkHref(fields.place),
    leaf: 0,
  }
}

export function buildLandmarks(source = SOURCE) {
  const house = source.keep.house
  const door = source.keep.door
  const gate = (id) => shiftToHearth(source.wilds[id], source.wilds.keep)
  const town = gate('town-hall')
  const library = gate('library')
  const forge = gate('forge-workspace')
  const estate = gate('estate-grove')
  const dock = lagoonToHearth(source.dock.x, source.dock.z, source)
  const sailing = lagoonToHearth(source.ships.rosen.x, source.ships.rosen.z, source)
  const longShip = lagoonToHearth(source.ships.navy.x, source.ships.navy.z, source)
  const wide = lagoonToHearth(source.ships.starfleet.x, source.ships.starfleet.z, source)

  return [
    landmark({
      id: 'hearth',
      name: 'Hearth & plaza',
      place: 'keep',
      node: 'keep-hearth',
      x: source.keep.hearth.x,
      z: source.keep.hearth.z,
      description: `The public hearth and the open court around it. The court runs ${source.courtRadius} m from the fire to its edge. A map table stands in the court. ${LEAF}`,
    }),
    landmark({
      id: 'keep',
      name: 'Keep',
      place: 'keep',
      node: 'keep-house',
      x: house.x,
      z: house.z,
      footprint: { sx: house.sx, sz: house.sz },
      description: `The stone house west of the court. The house is 60 by 20 by 30 cubits, and the porch is 20 by 10. ${LEAF}`,
    }),
    landmark({
      id: 'doorway',
      name: 'Doorway',
      place: 'keep',
      node: 'keep-private-door',
      x: door.x,
      z: door.z,
      description: `A timber door on the private wing of the Keep. The hearth court stays open. ${LEAF}`,
    }),
    landmark({
      id: 'town-hall',
      name: 'Town hall',
      place: 'town-hall',
      node: 'wilds-to-town-hall',
      x: town.x,
      z: town.z,
      description: `A timber hall with benches facing a podium. Day comes in through the north window. ${LEAF}`,
    }),
    landmark({
      id: 'library',
      name: 'Library',
      place: 'library',
      node: 'wilds-to-library',
      x: library.x,
      z: library.z,
      description: `A timber reading room. The spines are the open record, and the pages are read only. ${LEAF}`,
    }),
    landmark({
      id: 'forge',
      name: 'Forge',
      place: 'forge-workspace',
      node: 'wilds-to-forge-workspace',
      x: forge.x,
      z: forge.z,
      description: `A work room for the Forge. Paper only. Nothing here is deployed. ${LEAF}`,
    }),
    landmark({
      id: 'estate-grounds',
      name: 'Estate grounds',
      place: 'estate-grove',
      node: 'wilds-to-estate-grove',
      x: estate.x,
      z: estate.z,
      description: `Open ground, with fire-rune arches and a post for every estate. Estate 2 is the Keeper's household estate. ${LEAF}`,
    }),
    landmark({
      id: 'lagoon',
      name: 'Lagoon',
      place: 'lagoon',
      node: 'dock',
      x: dock.x,
      z: dock.z,
      description: `A dock on open water. Three ships are moored here, and you can walk aboard. They are for communication only. ${LEAF}`,
    }),
    landmark({
      id: 'ship-sailing',
      name: 'Sailing ship',
      place: 'lagoon',
      node: 'ship-rosen',
      ship: 'rosen',
      x: sailing.x,
      z: sailing.z,
      footprint: { sx: source.ships.rosen.sx, sz: source.ships.rosen.sz },
      description: `The sailing hull, ${source.ships.rosen.sx} m on deck and ${source.ships.rosen.sz} m across, moored north of the dock. Walk aboard from the dock. Communication only. ${LEAF}`,
    }),
    landmark({
      id: 'ship-long',
      name: 'Long ship',
      place: 'lagoon',
      node: 'ship-navy',
      ship: 'navy',
      x: longShip.x,
      z: longShip.z,
      footprint: { sx: source.ships.navy.sx, sz: source.ships.navy.sz },
      description: `The long hull, ${source.ships.navy.sx} m by ${source.ships.navy.sz} m, moored to the east. Walk aboard from the dock. Communication only. ${LEAF}`,
    }),
    landmark({
      id: 'ship-wide',
      name: 'Wide ship',
      place: 'lagoon',
      node: 'ship-starfleet',
      ship: 'starfleet',
      x: wide.x,
      z: wide.z,
      footprint: { sx: source.ships.starfleet.sx, sz: source.ships.starfleet.sz },
      description: `The wide hull, ${source.ships.starfleet.sx} m by ${source.ships.starfleet.sz} m, moored to the west. Walk aboard from the dock. Communication only. ${LEAF}`,
    }),
  ]
}

export function groundShapes(source = SOURCE, landmarks = buildLandmarks(source)) {
  const byId = new Map(landmarks.map((item) => [item.id, item]))
  const ringCenter = shiftToHearth({ x: 0, z: 0 }, source.wilds.keep)
  const dock = byId.get('lagoon')
  const shapes = [
    {
      id: 'ring',
      kind: 'ring',
      x: ringCenter.x,
      z: ringCenter.z,
      r: source.ringRadius,
    },
    {
      id: 'sanctuary',
      kind: 'stone',
      x: source.keep.sanctuary.x,
      z: source.keep.sanctuary.z,
      sx: source.keep.sanctuary.s,
      sz: source.keep.sanctuary.s,
    },
    {
      id: 'plaza',
      kind: 'plaza',
      x: 0,
      z: 0,
      r: 8,
    },
    {
      id: 'house',
      kind: 'stone',
      x: source.keep.house.x,
      z: source.keep.house.z,
      sx: source.keep.house.sx,
      sz: source.keep.house.sz,
    },
    {
      id: 'dock',
      kind: 'timber',
      x: dock.x,
      z: dock.z,
      sx: source.dock.sx,
      sz: source.dock.sz,
    },
  ]
  for (const id of ['ship-sailing', 'ship-long', 'ship-wide']) {
    const ship = byId.get(id)
    shapes.push({
      id,
      kind: 'hull',
      hull: id,
      x: ship.x,
      z: ship.z,
      sx: ship.footprint.sx,
      sz: ship.footprint.sz,
    })
  }
  shapes.unshift({
    id: 'water-dock',
    kind: 'water',
    x: dock.x,
    z: dock.z,
    sx: 36,
    sz: 40,
  })
  for (const id of ['ship-sailing', 'ship-long', 'ship-wide']) {
    const ship = byId.get(id)
    shapes.unshift({
      id: `water-${id}`,
      kind: 'water',
      x: ship.x,
      z: ship.z,
      sx: ship.footprint.sx + 18,
      sz: ship.footprint.sz + 18,
    })
  }
  return shapes
}

export function extentPoints(landmarks, shapes) {
  const points = []
  for (const mark of landmarks) {
    points.push({ x: mark.x, z: mark.z })
    if (mark.footprint) {
      points.push({ x: mark.x - mark.footprint.sx / 2, z: mark.z - mark.footprint.sz / 2 })
      points.push({ x: mark.x + mark.footprint.sx / 2, z: mark.z + mark.footprint.sz / 2 })
    }
  }
  for (const shape of shapes) {
    if (shape.kind === 'ring') {
      points.push({ x: shape.x - shape.r, z: shape.z - shape.r })
      points.push({ x: shape.x + shape.r, z: shape.z + shape.r })
    } else if (shape.sx && shape.sz && shape.kind !== 'water') {
      points.push({ x: shape.x - shape.sx / 2, z: shape.z - shape.sz / 2 })
      points.push({ x: shape.x + shape.sx / 2, z: shape.z + shape.sz / 2 })
    }
  }
  return points
}

export function fitView(points, width, height, pad = 36) {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const point of points) {
    minX = Math.min(minX, point.x)
    maxX = Math.max(maxX, point.x)
    minZ = Math.min(minZ, point.z)
    maxZ = Math.max(maxZ, point.z)
  }
  const worldW = Math.max(1, maxX - minX)
  const worldH = Math.max(1, maxZ - minZ)
  const usableW = Math.max(1, width - pad * 2)
  const usableH = Math.max(1, height - pad * 2)
  const k = Math.min(usableW / worldW, usableH / worldH)
  return {
    k,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    width,
    height,
    panX: 0,
    panY: 0,
    minK: k * 0.45,
    maxK: Math.max(k * 28, 12),
  }
}

export function worldToScreen(point, view) {
  return {
    x: (point.x - view.cx) * view.k + view.width / 2 + view.panX,
    y: (point.z - view.cz) * view.k + view.height / 2 + view.panY,
  }
}

export function screenToWorld(screen, view) {
  return {
    x: view.cx + (screen.x - view.width / 2 - view.panX) / view.k,
    z: view.cz + (screen.y - view.height / 2 - view.panY) / view.k,
  }
}

export function zoomAt(view, screenX, screenY, factor) {
  const nextK = Math.min(view.maxK, Math.max(view.minK, view.k * factor))
  const scale = nextK / view.k
  return {
    ...view,
    k: nextK,
    panX: (screenX - view.width / 2) * (1 - scale) + view.panX * scale,
    panY: (screenY - view.height / 2) * (1 - scale) + view.panY * scale,
  }
}

export function scaleBar(k, targetPx = 96) {
  const raw = targetPx / Math.max(k, 0.0001)
  const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]
  const meters = steps.find((step) => step >= raw * 0.55) || steps[steps.length - 1]
  return { meters, px: meters * k }
}

export function facingText(landmarks) {
  return landmarks.map((mark) => [mark.name, mark.description, mark.offsetText, mark.distanceText, mark.coordinateText].join('\n')).join('\n')
}

export const atlas = {
  source: SOURCE,
  landmarks: buildLandmarks(SOURCE),
  get shapes() {
    return groundShapes(SOURCE, this.landmarks)
  },
}

const SVG = 'http://www.w3.org/2000/svg'

function el(name, attrs = {}, parent) {
  const node = document.createElementNS(SVG, name)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
  if (parent) parent.append(node)
  return node
}

export function mountAtlas(doc = document) {
  const stage = doc.getElementById('stage')
  const pinLayer = doc.getElementById('pins')
  const list = doc.getElementById('landmarks')
  const card = doc.getElementById('card')
  const scale = doc.getElementById('scale-label')
  if (!stage || !pinLayer || !list || !card) throw new Error('The atlas page is missing its frame.')

  const landmarks = buildLandmarks(SOURCE)
  const shapes = groundShapes(SOURCE, landmarks)
  const byId = new Map(landmarks.map((mark) => [mark.id, mark]))
  let selected = byId.has(location.hash.slice(1)) ? location.hash.slice(1) : 'hearth'
  let view = { k: 1, cx: 0, cz: 0, width: 800, height: 600, panX: 0, panY: 0, minK: 0.2, maxK: 20 }
  let userMoved = false

  const svg = el('svg', { role: 'img', 'aria-label': 'Emberwild from above. North is up. The Hearth is the origin.' })
  svg.style.width = '100%'
  svg.style.height = '100%'
  svg.style.display = 'block'
  const defs = el('defs', {}, svg)
  const paper = el('filter', { id: 'paper', x: '0', y: '0', width: '100%', height: '100%' }, defs)
  el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.85', numOctaves: '2', seed: '4', result: 'n' }, paper)
  el('feColorMatrix', {
    type: 'matrix',
    values: '0 0 0 0 0.91  0 0 0 0 0.78  0 0 0 0 0.55  0 0 0 0.18 0',
    in: 'n',
  }, paper)
  const backdrop = el('rect', { fill: COLORS.parchment }, svg)
  const grain = el('rect', { filter: 'url(#paper)' }, svg)
  const world = el('g', { id: 'world' }, svg)
  stage.prepend(svg)

  const shapeNodes = new Map()
  for (const shape of shapes) {
    let node
    if (shape.kind === 'water') {
      node = el('ellipse', { fill: COLORS.water, stroke: '#8fb0b0', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }, world)
    } else if (shape.kind === 'ring') {
      node = el('circle', { fill: 'none', stroke: '#8a5a32', 'stroke-width': 1.6, 'stroke-dasharray': '5 6', 'vector-effect': 'non-scaling-stroke' }, world)
    } else if (shape.kind === 'plaza') {
      node = el('circle', { fill: '#efe0c4', stroke: '#c45a1a', 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' }, world)
    } else {
      const fill = shape.kind === 'hull'
        ? (shape.hull === 'ship-sailing' ? '#8a5a32' : shape.hull === 'ship-long' ? '#4e5964' : '#9aa3ad')
        : shape.kind === 'timber' ? '#a97848' : '#b7a18c'
      node = el('rect', { fill, stroke: COLORS.ink, 'stroke-width': 1.25, 'vector-effect': 'non-scaling-stroke', rx: shape.kind === 'hull' ? 8 : 1 }, world)
    }
    shapeNodes.set(shape.id, node)
  }
  el('circle', { id: 'hearth-fire', r: 2.2, fill: '#c45a1a', stroke: '#f0c48a', 'stroke-width': 0.6 }, world)

  const pinButtons = new Map()
  const labels = new Map()
  for (const mark of landmarks) {
    const button = doc.createElement('button')
    button.type = 'button'
    button.className = 'pin'
    button.dataset.id = mark.id
    button.setAttribute('aria-pressed', 'false')
    button.setAttribute('aria-label', `${mark.name}. ${mark.distanceText}`)
    button.addEventListener('click', (event) => {
      event.stopPropagation()
      choose(mark.id)
    })
    const label = doc.createElement('span')
    label.className = 'pin-label'
    label.textContent = mark.name
    label.setAttribute('aria-hidden', 'true')
    pinLayer.append(button, label)
    pinButtons.set(mark.id, button)
    labels.set(mark.id, label)

    const option = doc.createElement('li')
    option.setAttribute('role', 'none')
    const choice = doc.createElement('button')
    choice.type = 'button'
    choice.className = 'place'
    choice.dataset.id = mark.id
    choice.setAttribute('role', 'option')
    choice.setAttribute('aria-selected', 'false')
    choice.textContent = mark.name
    choice.addEventListener('click', () => choose(mark.id))
    choice.addEventListener('keydown', (event) => {
      const ids = landmarks.map((item) => item.id)
      const index = ids.indexOf(mark.id)
      let next = null
      if (event.key === 'ArrowDown') next = ids[(index + 1) % ids.length]
      else if (event.key === 'ArrowUp') next = ids[(index - 1 + ids.length) % ids.length]
      else if (event.key === 'Home') next = ids[0]
      else if (event.key === 'End') next = ids[ids.length - 1]
      if (!next) return
      event.preventDefault()
      choose(next)
      list.querySelector(`[data-id="${next}"]`).focus()
    })
    option.append(choice)
    list.append(option)
  }

  function choose(id) {
    if (!byId.has(id)) return
    selected = id
    if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`)
    paint()
    list.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  function layoutShapes() {
    const camera = `translate(${view.width / 2 + view.panX} ${view.height / 2 + view.panY}) scale(${view.k}) translate(${-view.cx} ${-view.cz})`
    world.setAttribute('transform', camera)
    const fire = svg.querySelector('#hearth-fire')
    fire.setAttribute('cx', '0')
    fire.setAttribute('cy', '0')
    for (const shape of shapes) {
      const node = shapeNodes.get(shape.id)
      if (shape.kind === 'water') {
        node.setAttribute('cx', shape.x)
        node.setAttribute('cy', shape.z)
        node.setAttribute('rx', shape.sx / 2)
        node.setAttribute('ry', shape.sz / 2)
      } else if (shape.kind === 'ring' || shape.kind === 'plaza') {
        node.setAttribute('cx', shape.x)
        node.setAttribute('cy', shape.z)
        node.setAttribute('r', shape.r)
      } else {
        node.setAttribute('x', shape.x - shape.sx / 2)
        node.setAttribute('y', shape.z - shape.sz / 2)
        node.setAttribute('width', shape.sx)
        node.setAttribute('height', shape.sz)
      }
    }
  }

  function paint() {
    const width = stage.clientWidth || 800
    const height = stage.clientHeight || 600
    view.width = width
    view.height = height
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    backdrop.setAttribute('width', width)
    backdrop.setAttribute('height', height)
    grain.setAttribute('width', width)
    grain.setAttribute('height', height)
    layoutShapes()
    const bar = scaleBar(view.k)
    const readout = doc.getElementById('scale-readout')
    if (readout) readout.textContent = `${bar.meters} m`
    if (scale) scale.style.width = `${Math.max(24, bar.px)}px`
    for (const mark of landmarks) {
      const screen = worldToScreen(mark, view)
      const button = pinButtons.get(mark.id)
      const label = labels.get(mark.id)
      const on = mark.id === selected
      button.style.left = `${screen.x}px`
      button.style.top = `${screen.y}px`
      button.setAttribute('aria-pressed', on ? 'true' : 'false')
      label.style.left = `${screen.x}px`
      label.style.top = `${screen.y}px`
      const wide = mark.footprint && mark.footprint.sx * view.k > 72
      label.hidden = !(on || wide)
      const option = list.querySelector(`[data-id="${mark.id}"]`)
      option.setAttribute('aria-selected', on ? 'true' : 'false')
      option.classList.toggle('is-on', on)
    }
    const mark = byId.get(selected)
    card.replaceChildren()
    const title = doc.createElement('h2')
    title.id = 'card-title'
    title.textContent = mark.name
    const body = doc.createElement('p')
    body.textContent = mark.description
    const where = doc.createElement('p')
    where.textContent = mark.offsetText
    const coords = doc.createElement('p')
    coords.className = 'coords'
    coords.textContent = `${mark.coordinateText}. ${mark.distanceText}`
    const link = doc.createElement('a')
    link.className = 'walk'
    link.href = mark.href
    link.textContent = 'Walk there'
    link.setAttribute('aria-label', `Walk to ${mark.name} in the main view`)
    card.append(title, body, where, coords, link)
    card.setAttribute('aria-labelledby', 'card-title')
  }

  function fit() {
    const width = stage.clientWidth || 800
    const height = stage.clientHeight || 600
    const next = fitView(extentPoints(landmarks, shapes), width, height, 48)
    view = { ...view, ...next, width, height }
    userMoved = false
    paint()
  }

  function resize() {
    if (!userMoved) fit()
    else paint()
  }

  doc.getElementById('zoom-in')?.addEventListener('click', () => {
    userMoved = true
    view = zoomAt(view, view.width / 2, view.height / 2, 1.25)
    paint()
  })
  doc.getElementById('zoom-out')?.addEventListener('click', () => {
    userMoved = true
    view = zoomAt(view, view.width / 2, view.height / 2, 0.8)
    paint()
  })
  doc.getElementById('zoom-fit')?.addEventListener('click', () => fit())

  stage.addEventListener('wheel', (event) => {
    event.preventDefault()
    userMoved = true
    const rect = stage.getBoundingClientRect()
    view = zoomAt(view, event.clientX - rect.left, event.clientY - rect.top, event.deltaY > 0 ? 0.9 : 1.12)
    paint()
  }, { passive: false })

  stage.addEventListener('dblclick', (event) => {
    if (event.target.closest('.pin')) return
    userMoved = true
    const rect = stage.getBoundingClientRect()
    view = zoomAt(view, event.clientX - rect.left, event.clientY - rect.top, 1.6)
    paint()
  })

  stage.addEventListener('keydown', (event) => {
    if (event.target !== stage) return
    const step = 48
    if (event.key === 'ArrowLeft') view.panX += step
    else if (event.key === 'ArrowRight') view.panX -= step
    else if (event.key === 'ArrowUp') view.panY += step
    else if (event.key === 'ArrowDown') view.panY -= step
    else if (event.key === '+' || event.key === '=') view = zoomAt(view, view.width / 2, view.height / 2, 1.25)
    else if (event.key === '-' || event.key === '_') view = zoomAt(view, view.width / 2, view.height / 2, 0.8)
    else if (event.key === '0') {
      fit()
      return
    } else return
    event.preventDefault()
    userMoved = event.key !== '0'
    paint()
  })

  const pointers = new Map()
  let drag = null
  stage.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.pin, .tools')) return
    stage.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 1) drag = { x: event.clientX, y: event.clientY, panX: view.panX, panY: view.panY }
  })
  stage.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      if (!stage._pinch) stage._pinch = dist
      const factor = dist / stage._pinch
      if (Math.abs(factor - 1) > 0.02) {
        const rect = stage.getBoundingClientRect()
        const midX = (a.x + b.x) / 2 - rect.left
        const midY = (a.y + b.y) / 2 - rect.top
        view = zoomAt(view, midX, midY, factor)
        stage._pinch = dist
        userMoved = true
        paint()
      }
      return
    }
    if (!drag) return
    view.panX = drag.panX + (event.clientX - drag.x)
    view.panY = drag.panY + (event.clientY - drag.y)
    userMoved = true
    paint()
  })
  function endPointer(event) {
    pointers.delete(event.pointerId)
    if (pointers.size < 2) stage._pinch = null
    if (pointers.size === 0) drag = null
  }
  stage.addEventListener('pointerup', endPointer)
  stage.addEventListener('pointercancel', endPointer)

  const observer = new ResizeObserver(() => resize())
  observer.observe(stage)
  fit()
  return { landmarks, shapes, choose, get view() { return view } }
}

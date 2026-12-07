import * as THREE from 'three'

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.04,
    flatShading: true,
    ...options,
  })
}

function object(geometry, surface, position = [0, 0, 0], scale = null) {
  const result = new THREE.Mesh(geometry, surface)
  result.position.set(...position)
  if (scale) result.scale.set(...scale)
  result.castShadow = true
  result.receiveShadow = true
  return result
}

function createHullGeometry(length, beam, height, shape = 'classic') {
  const widths = shape === 'arrow'
    ? [0.06, 0.95, 1, 0.82, 0.28]
    : [0.06, 0.78, 1, 0.92, 0.68]
  const sections = [
    -length * 0.52,
    -length * 0.31,
    0,
    length * 0.32,
    length * 0.5,
  ]
  const vertices = []
  const ringSize = 6

  for (let section = 0; section < sections.length; section += 1) {
    const width = beam * 0.5 * widths[section]
    const depth = height * (section === 0 ? 0.55 : 1)
    const z = sections[section]
    const ring = [
      [-width * 0.72, depth * 0.28],
      [width * 0.72, depth * 0.28],
      [width, -depth * 0.04],
      [width * 0.42, -depth * 0.72],
      [-width * 0.42, -depth * 0.72],
      [-width, -depth * 0.04],
    ]
    for (const [x, y] of ring) vertices.push(x, y, z)
  }

  const indices = []
  for (let section = 0; section < sections.length - 1; section += 1) {
    for (let point = 0; point < ringSize; point += 1) {
      const nextPoint = (point + 1) % ringSize
      const a = section * ringSize + point
      const b = section * ringSize + nextPoint
      const c = (section + 1) * ringSize + nextPoint
      const d = (section + 1) * ringSize + point
      indices.push(a, b, d, b, c, d)
    }
  }
  for (let point = 1; point < ringSize - 1; point += 1) {
    indices.push(0, point + 1, point)
    const offset = (sections.length - 1) * ringSize
    indices.push(offset, offset + point, offset + point + 1)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function sailGeometry(width, height, triangular = false) {
  const vertices = triangular
    ? [
        0, height * 0.5, 0,
        -width * 0.48, -height * 0.5, 0,
        width * 0.48, -height * 0.5, 0,
      ]
    : [
        -width * 0.5, height * 0.5, 0,
        width * 0.5, height * 0.43, 0,
        width * 0.42, -height * 0.5, 0,
        -width * 0.42, -height * 0.45, 0,
      ]
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(triangular ? [0, 1, 2] : [0, 1, 2, 0, 2, 3])
  geometry.computeVertexNormals()
  return geometry
}

function riggingLine(points, surface) {
  const geometry = new THREE.BufferGeometry().setFromPoints(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  )
  return new THREE.Line(geometry, surface)
}

function addMast(vessel, configuration) {
  const {
    z,
    height,
    sailWidth,
    sailHeight,
    sailColor,
    mastMaterial,
    riggingMaterial,
    triangular = false,
    sailOffset = 0,
  } = configuration
  const mast = new THREE.Group()
  mast.position.set(0, 1.3, z)
  mast.userData.swayPhase = z * 0.23

  const pole = object(new THREE.CylinderGeometry(0.13, 0.21, height, 8), mastMaterial, [0, height / 2, 0])
  mast.add(pole)
  const yard = object(new THREE.CylinderGeometry(0.075, 0.075, sailWidth * 1.12, 7), mastMaterial, [0, height * 0.69, 0.03])
  yard.rotation.z = Math.PI / 2
  mast.add(yard)

  const sail = object(
    sailGeometry(sailWidth, sailHeight, triangular),
    sailColor,
    [sailOffset, height * 0.47, -0.06],
  )
  sail.rotation.y = 0.035
  mast.add(sail)
  mast.add(
    riggingLine(
      [
        [0, height * 0.98, 0],
        [-sailWidth * 0.72, 0.1, -z * 0.03],
        [0, height * 0.98, 0],
        [sailWidth * 0.72, 0.1, -z * 0.03],
      ],
      riggingMaterial,
    ),
  )
  vessel.add(mast)
  return mast
}

function addDeckDetails(vessel, length, beam, surfaces) {
  vessel.add(object(new THREE.BoxGeometry(beam * 0.78, 0.42, length * 0.66), surfaces.deck, [0, 1.42, 1.2]))
  vessel.add(object(new THREE.BoxGeometry(beam * 0.7, 1.4, length * 0.12), surfaces.cabin, [0, 2.2, length * 0.32]))

  const railGeometry = new THREE.CylinderGeometry(0.035, 0.035, length * 0.66, 5)
  for (const side of [-1, 1]) {
    const rail = object(railGeometry, surfaces.metal, [side * beam * 0.43, 2.15, 1.1])
    rail.rotation.x = Math.PI / 2
    vessel.add(rail)
    for (let i = 0; i < 11; i += 1) {
      vessel.add(object(
        new THREE.CylinderGeometry(0.028, 0.028, 0.8, 5),
        surfaces.metal,
        [side * beam * 0.43, 1.8, -length * 0.25 + i * length * 0.055],
      ))
    }
  }
}

function createSailingShip({
  name,
  position,
  rotation,
  length,
  beam,
  hullColor,
  accentColor,
  mastCount,
  phase,
}) {
  const root = new THREE.Group()
  root.name = name
  root.position.set(...position)
  root.rotation.y = rotation

  const vessel = new THREE.Group()
  root.add(vessel)
  const surfaces = {
    hull: material(hullColor, { roughness: 0.78 }),
    accent: material(accentColor, { roughness: 0.66 }),
    deck: material(0x7a5937, { roughness: 0.88 }),
    cabin: material(0x4a2b1d, { roughness: 0.82 }),
    mast: material(0x654325, { roughness: 0.86 }),
    metal: material(0x1b1b19, { metalness: 0.52, roughness: 0.47 }),
    sail: new THREE.MeshStandardMaterial({
      color: 0xe8d7b5,
      roughness: 0.94,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    }),
  }
  const rigging = new THREE.LineBasicMaterial({
    color: 0x1c1714,
    transparent: true,
    opacity: 0.78,
  })

  vessel.add(object(createHullGeometry(length, beam, 4.8), surfaces.hull, [0, 0, 0]))
  vessel.add(object(new THREE.BoxGeometry(beam * 0.98, 0.42, length * 0.1), surfaces.accent, [0, 0.35, -length * 0.31]))
  addDeckDetails(vessel, length, beam, surfaces)

  const mastPositions = mastCount === 3
    ? [-length * 0.22, 0, length * 0.22]
    : [-length * 0.16, length * 0.18]
  const masts = mastPositions.map((z, index) => addMast(vessel, {
    z,
    height: (mastCount === 3 ? 14 : 13) - Math.abs(index - (mastCount - 1) / 2) * 1.2,
    sailWidth: mastCount === 3 ? 6.5 : 7.2,
    sailHeight: mastCount === 3 ? 5.2 : 6,
    sailColor: surfaces.sail,
    mastMaterial: surfaces.mast,
    riggingMaterial: rigging,
    triangular: mastCount === 2 && index === 1,
  }))

  vessel.add(
    riggingLine(
      [
        [0, 2, -length * 0.48],
        [0, 14.2, mastPositions[0]],
        [0, 2, length * 0.46],
      ],
      rigging,
    ),
  )

  const bowsprit = object(new THREE.CylinderGeometry(0.08, 0.12, 7, 7), surfaces.mast, [0, 2.2, -length * 0.58])
  bowsprit.rotation.x = Math.PI / 2 - 0.18
  vessel.add(bowsprit)

  const sternGlow = material(0xffa82f, {
    emissive: 0xff5d0a,
    emissiveIntensity: 3.8,
    roughness: 0.25,
  })
  vessel.add(object(new THREE.OctahedronGeometry(0.4, 0), sternGlow, [0, 3.5, length * 0.42]))
  const sternLight = new THREE.PointLight(0xff7b27, 5, 18, 2)
  sternLight.position.set(0, 3.5, length * 0.42)
  vessel.add(sternLight)

  const labelAnchor = new THREE.Object3D()
  labelAnchor.position.set(0, 16.5, 0)
  root.add(labelAnchor)

  return {
    basePosition: new THREE.Vector3(...position),
    baseRotation: rotation,
    labelAnchor,
    masts,
    name,
    phase,
    root,
    vessel,
  }
}

function createGabriel() {
  const name = 'The Gabriel'
  const position = [47, 2.1, -42]
  const root = new THREE.Group()
  root.name = name
  root.position.set(...position)
  root.rotation.y = -0.56
  const vessel = new THREE.Group()
  root.add(vessel)

  const hull = material(0x8f999d, { metalness: 0.48, roughness: 0.38 })
  const dark = material(0x232e35, { metalness: 0.62, roughness: 0.34 })
  const glow = material(0x57e4d4, {
    color: 0x5d8f91,
    emissive: 0x26d4c2,
    emissiveIntensity: 3.5,
    metalness: 0.34,
    roughness: 0.24,
  })

  vessel.add(object(createHullGeometry(27, 18, 3.9, 'arrow'), hull, [0, 0, 0]))
  vessel.add(object(new THREE.BoxGeometry(5.5, 2.3, 10), dark, [0, 2.05, 1.9]))
  vessel.add(object(new THREE.SphereGeometry(3.7, 16, 8), hull, [0, 2.3, -2.5], [1.35, 0.42, 1.1]))
  for (const side of [-1, 1]) {
    vessel.add(object(new THREE.BoxGeometry(2.3, 1.25, 18), dark, [side * 7.2, 0.25, 1.5]))
    vessel.add(object(new THREE.BoxGeometry(0.4, 0.35, 15.5), glow, [side * 8.35, 0.75, 1]))
    vessel.add(object(new THREE.CylinderGeometry(0.7, 1, 2.2, 10), glow, [side * 7.2, 0.1, 10.6]))
  }
  vessel.add(object(new THREE.BoxGeometry(4.2, 0.38, 0.7), glow, [0, 1.7, -13.1]))

  const antenna = new THREE.Group()
  antenna.position.set(0, 3.1, 1.8)
  antenna.userData.swayPhase = 2.1
  antenna.add(object(new THREE.CylinderGeometry(0.07, 0.12, 4.5, 7), dark, [0, 2.2, 0]))
  antenna.add(object(new THREE.OctahedronGeometry(0.38, 0), glow, [0, 4.55, 0]))
  vessel.add(antenna)

  const labelAnchor = new THREE.Object3D()
  labelAnchor.position.set(0, 9.5, 0)
  root.add(labelAnchor)

  return {
    basePosition: new THREE.Vector3(...position),
    baseRotation: -0.56,
    labelAnchor,
    masts: [antenna],
    name,
    phase: 4.2,
    root,
    vessel,
  }
}

export function createShips(scene) {
  const ships = [
    createSailingShip({
      name: 'The Evening Star',
      position: [-22, 1.8, 11],
      rotation: 0.18,
      length: 29,
      beam: 7.2,
      hullColor: 0x2e2727,
      accentColor: 0x9c6728,
      mastCount: 2,
      phase: 0.4,
    }),
    createSailingShip({
      name: 'The Rosen',
      position: [10, 1.6, -22],
      rotation: -0.22,
      length: 37,
      beam: 9.2,
      hullColor: 0x4d1f1d,
      accentColor: 0xc28a35,
      mastCount: 3,
      phase: 2.3,
    }),
    createGabriel(),
  ]
  for (const ship of ships) scene.add(ship.root)

  function update(elapsed, motionScale = 1) {
    for (let index = 0; index < ships.length; index += 1) {
      const ship = ships[index]
      const wave = elapsed * (0.52 + index * 0.055) + ship.phase
      ship.root.position.y = ship.basePosition.y + Math.sin(wave) * 0.24 * motionScale
      ship.root.rotation.x = Math.sin(wave * 0.72 + 0.5) * 0.012 * motionScale
      ship.root.rotation.z = Math.sin(wave * 0.83) * 0.018 * motionScale
      ship.root.rotation.y = ship.baseRotation + Math.sin(wave * 0.31) * 0.008 * motionScale
      for (const mast of ship.masts) {
        mast.rotation.x = Math.sin(elapsed * 0.62 + mast.userData.swayPhase) * 0.008 * motionScale
        mast.rotation.z = Math.sin(elapsed * 0.48 + mast.userData.swayPhase) * 0.011 * motionScale
      }
    }
  }

  return { ships, update }
}

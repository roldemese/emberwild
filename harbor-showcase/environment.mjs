import * as THREE from 'three'
import {
  emberFragmentShader,
  emberVertexShader,
  glowFragmentShader,
  glowVertexShader,
  skyFragmentShader,
  skyVertexShader,
  waterFragmentShader,
  waterVertexShader,
} from './shaders.mjs'

const BEACON_POSITION = new THREE.Vector3(-49, 23, -45)
const HERON_POSITION = new THREE.Vector3(-68, 1.25, 26)

function mulberry32(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
}

function standard(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
    ...options,
  })
}

function mesh(geometry, material, position, scale = null) {
  const object = new THREE.Mesh(geometry, material)
  object.position.set(...position)
  if (scale) object.scale.set(...scale)
  object.castShadow = true
  object.receiveShadow = true
  return object
}

function createSky(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.time,
      uDaylight: shared.daylight,
      uTwilight: shared.twilight,
      uStars: shared.stars,
      uSunDirection: shared.sunDirection,
    },
    vertexShader: skyVertexShader,
    fragmentShader: skyFragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(410, 64, 40), material)
  sky.name = 'Procedural Rayleigh and Mie sky dome'
  sky.renderOrder = -100
  sky.frustumCulled = false
  return { sky, material }
}

function createWater(shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.time,
      uDaylight: shared.daylight,
      uTwilight: shared.twilight,
      uSunDirection: shared.sunDirection,
      uLanternPosition: { value: BEACON_POSITION.clone() },
      uCameraPosition: shared.cameraPosition,
    },
    vertexShader: waterVertexShader,
    fragmentShader: waterFragmentShader,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  })
  const water = new THREE.Mesh(new THREE.PlaneGeometry(250, 175, 160, 112), material)
  water.name = 'Multi-octave Gerstner lagoon'
  water.rotation.x = -Math.PI / 2
  water.position.set(0, 0, -4)
  water.receiveShadow = true
  water.renderOrder = -5
  return { water, material }
}

function createShoreline(scene) {
  const moss = standard(0x263424, { roughness: 1 })
  const earth = standard(0x3c2d23, { roughness: 1 })
  const ridge = standard(0x11171a, { roughness: 1 })
  const rock = standard(0x31383a, { roughness: 0.96 })
  const hillGeometry = new THREE.DodecahedronGeometry(1, 2)

  const hills = [
    [[-100, -3, -39], [48, 13, 83], moss],
    [[100, -4, -36], [46, 12, 84], earth],
    [[-84, -5, 52], [45, 10, 32], earth],
    [[89, -5, 49], [42, 9, 34], moss],
    [[0, 4, -105], [124, 24, 27], ridge],
    [[-80, 2, -82], [56, 15, 25], ridge],
    [[82, 1, -83], [58, 16, 26], ridge],
  ]

  for (const [position, scale, material] of hills) {
    const hill = mesh(hillGeometry, material, position, scale)
    hill.castShadow = false
    scene.add(hill)
  }

  const stoneGeometry = new THREE.DodecahedronGeometry(1, 1)
  const random = mulberry32(84)
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2
    const radiusX = 106 + random() * 8
    const radiusZ = 70 + random() * 7
    const stone = mesh(
      stoneGeometry,
      rock,
      [Math.cos(angle) * radiusX, -0.4 + random() * 1.5, Math.sin(angle) * radiusZ - 5],
      [2 + random() * 3.2, 1.2 + random() * 2.2, 2 + random() * 3],
    )
    stone.rotation.set(random(), random() * Math.PI, random())
    scene.add(stone)
  }

  return { moss, earth, ridge, rock }
}

function addCrenellations(parent, material, width, depth, y, count) {
  const geometry = new THREE.BoxGeometry(1.35, 1.4, 1.25)
  for (let i = 0; i < count; i += 1) {
    const x = -width / 2 + (i / (count - 1)) * width
    for (const z of [-depth / 2, depth / 2]) {
      parent.add(mesh(geometry, material, [x, y, z]))
    }
  }
}

function createKeep(scene) {
  const keep = new THREE.Group()
  keep.name = 'Keep silhouette on the ridge'
  keep.position.set(14, 18, -103)
  const stone = standard(0x090d10, { roughness: 0.95 })
  const roof = standard(0x130d0d, { roughness: 1 })
  const windowMaterial = standard(0x8e3c14, {
    emissive: 0x8e2606,
    emissiveIntensity: 0.55,
    roughness: 0.7,
  })

  keep.add(mesh(new THREE.BoxGeometry(22, 12, 12), stone, [0, 5.5, 0]))
  keep.add(mesh(new THREE.BoxGeometry(12, 9, 14), stone, [0, 14, 0]))
  addCrenellations(keep, stone, 20, 10, 12.3, 7)
  addCrenellations(keep, stone, 10, 12, 19.2, 5)

  for (const x of [-12, 12]) {
    const tower = mesh(new THREE.CylinderGeometry(3.7, 4.1, 18, 8), stone, [x, 8.5, 0])
    keep.add(tower)
    const cap = mesh(new THREE.ConeGeometry(5, 7, 8), roof, [x, 21, 0])
    keep.add(cap)
  }

  for (const x of [-5, 0, 5]) {
    keep.add(mesh(new THREE.BoxGeometry(0.55, 1.5, 0.2), windowMaterial, [x, 14.5, 7.08]))
  }

  scene.add(keep)
  return keep
}

function createBeacon(scene, shared, rockMaterial) {
  const group = new THREE.Group()
  group.name = 'Beacon Lantern'
  group.position.set(-49, 2.4, -45)

  const stone = standard(0x4a4b46, { roughness: 0.94 })
  const darkMetal = standard(0x171b1c, { roughness: 0.45, metalness: 0.7 })
  const glass = standard(0xffa63d, {
    emissive: 0xff5a0a,
    emissiveIntensity: 4.2,
    roughness: 0.15,
    transparent: true,
    opacity: 0.88,
  })

  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2
    const stoneMesh = mesh(
      new THREE.DodecahedronGeometry(1, 1),
      rockMaterial,
      [Math.cos(angle) * (4.5 + (i % 2)), -0.6 + (i % 3) * 0.3, Math.sin(angle) * 4.4],
      [2.8, 1.8, 2.5],
    )
    group.add(stoneMesh)
  }

  group.add(mesh(new THREE.CylinderGeometry(3.4, 4.6, 16, 12), stone, [0, 7.3, 0]))
  group.add(mesh(new THREE.CylinderGeometry(4, 4.1, 0.8, 12), darkMetal, [0, 15.5, 0]))
  group.add(mesh(new THREE.CylinderGeometry(2.55, 2.55, 4.8, 12, 1, true), glass, [0, 18.1, 0]))
  group.add(mesh(new THREE.ConeGeometry(4.3, 3.4, 12), darkMetal, [0, 22.1, 0]))

  const railGeometry = new THREE.TorusGeometry(4.4, 0.1, 5, 36)
  const rail = mesh(railGeometry, darkMetal, [0, 15.9, 0])
  rail.rotation.x = Math.PI / 2
  group.add(rail)
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2
    group.add(mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 2.2, 5),
      darkMetal,
      [Math.cos(angle) * 4.4, 16.7, Math.sin(angle) * 4.4],
    ))
  }

  const glowMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.time,
      uColor: { value: new THREE.Color(0xff781e) },
      uStrength: { value: 0.82 },
    },
    vertexShader: glowVertexShader,
    fragmentShader: glowFragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  })
  const halo = new THREE.Mesh(new THREE.SphereGeometry(4.9, 24, 18), glowMaterial)
  halo.position.set(0, 20.6, 0)
  halo.renderOrder = 20
  group.add(halo)

  const outerHalo = new THREE.Mesh(new THREE.SphereGeometry(8.6, 24, 18), glowMaterial.clone())
  outerHalo.material.uniforms = THREE.UniformsUtils.clone(glowMaterial.uniforms)
  outerHalo.material.uniforms.uStrength.value = 0.14
  outerHalo.position.copy(halo.position)
  outerHalo.renderOrder = 19
  group.add(outerHalo)

  const beaconLight = new THREE.PointLight(0xff7424, 90, 145, 1.5)
  beaconLight.position.copy(halo.position)
  beaconLight.castShadow = true
  beaconLight.shadow.mapSize.set(512, 512)
  group.add(beaconLight)

  scene.add(group)
  return { group, halo, outerHalo, beaconLight, glowMaterial }
}

function createDock(scene) {
  const dock = new THREE.Group()
  dock.name = 'Weathered dock and pilings'
  dock.position.set(37, 1.15, 20)
  const planks = standard(0x5b3824, { roughness: 0.94 })
  const edge = standard(0x2e211a, { roughness: 1 })
  const pilingGeometry = new THREE.CylinderGeometry(0.56, 0.72, 9, 9)

  for (let i = 0; i < 22; i += 1) {
    const plank = mesh(new THREE.BoxGeometry(9.5, 0.34, 1.55), planks, [0, 0, 16 - i * 1.48])
    plank.rotation.y = (i % 3 - 1) * 0.007
    dock.add(plank)
  }
  for (const x of [-5.2, 5.2]) {
    dock.add(mesh(new THREE.BoxGeometry(0.5, 0.6, 34), edge, [x, -0.05, 0.5]))
    for (let i = 0; i < 6; i += 1) {
      const piling = mesh(pilingGeometry, edge, [x, -2.7, 15 - i * 6.4])
      piling.rotation.z = (i % 2 ? 1 : -1) * 0.025
      dock.add(piling)
    }
  }
  scene.add(dock)
  return dock
}

function createOakShore(scene) {
  const random = mulberry32(2_026_1221)
  const treeCount = 30
  const leafLayers = 4
  const trunkGeometry = new THREE.CylinderGeometry(0.56, 0.9, 1, 7)
  const leafGeometry = new THREE.IcosahedronGeometry(1, 1)
  const trunkMaterial = standard(0x39251b, { roughness: 1 })
  const leafMaterial = standard(0xffffff, { roughness: 0.92 })
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treeCount)
  const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, treeCount * leafLayers)
  trunks.name = 'Autumn oak trunks'
  leaves.name = 'Autumn oak canopy'
  trunks.castShadow = true
  leaves.castShadow = true
  trunks.receiveShadow = true
  leaves.receiveShadow = true

  const dummy = new THREE.Object3D()
  const palette = [0x7b2f18, 0xa9471b, 0xc46a1a, 0xda8c25, 0x8e3b20, 0x5d4b21]
  let leafIndex = 0

  for (let i = 0; i < treeCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1
    const z = -72 + random() * 128
    const x = side * (77 + random() * 19 + Math.max(0, z + 20) * 0.03)
    const ground = 3 + random() * 3
    const height = 8.5 + random() * 7
    const radius = 0.7 + random() * 0.42

    dummy.position.set(x, ground + height / 2, z)
    dummy.rotation.set(0, random() * Math.PI, (random() - 0.5) * 0.08)
    dummy.scale.set(radius, height, radius)
    dummy.updateMatrix()
    trunks.setMatrixAt(i, dummy.matrix)

    for (let layer = 0; layer < leafLayers; layer += 1) {
      const angle = random() * Math.PI * 2
      const spread = layer === 0 ? 0 : 2.2 + random() * 1.8
      const size = 3.2 + random() * 2.1
      dummy.position.set(
        x + Math.cos(angle) * spread,
        ground + height * (0.72 + random() * 0.30),
        z + Math.sin(angle) * spread,
      )
      dummy.rotation.set(random() * 0.5, random() * Math.PI, random() * 0.5)
      dummy.scale.set(size * 1.2, size, size)
      dummy.updateMatrix()
      leaves.setMatrixAt(leafIndex, dummy.matrix)
      leaves.setColorAt(leafIndex, new THREE.Color(palette[(i + layer) % palette.length]))
      leafIndex += 1
    }
  }

  trunks.instanceMatrix.needsUpdate = true
  leaves.instanceMatrix.needsUpdate = true
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true
  scene.add(trunks, leaves)
  return { trunks, leaves }
}

function createReedsAndHeron(scene) {
  const random = mulberry32(731)
  const reeds = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.035, 0.075, 1, 5),
    standard(0x596331, { roughness: 1 }),
    120,
  )
  reeds.name = 'Lagoon reeds'
  const dummy = new THREE.Object3D()
  for (let i = 0; i < 120; i += 1) {
    const cluster = i < 78 ? HERON_POSITION : new THREE.Vector3(-58, 0, 35)
    const angle = random() * Math.PI * 2
    const radius = 1.8 + random() * 7
    const height = 1.4 + random() * 3.2
    dummy.position.set(
      cluster.x + Math.cos(angle) * radius,
      0.15 + height / 2,
      cluster.z + Math.sin(angle) * radius,
    )
    dummy.rotation.set(0, random() * Math.PI, (random() - 0.5) * 0.18)
    dummy.scale.set(1, height, 1)
    dummy.updateMatrix()
    reeds.setMatrixAt(i, dummy.matrix)
    reeds.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0x8a7436 : 0x4a5b2c))
  }
  reeds.instanceMatrix.needsUpdate = true
  if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true
  scene.add(reeds)

  const heron = new THREE.Group()
  heron.name = 'Silent heron'
  heron.position.copy(HERON_POSITION)
  heron.rotation.y = -0.58
  const feather = standard(0x98a2a0, { roughness: 0.88 })
  const darkFeather = standard(0x344047, { roughness: 0.9 })
  const leg = standard(0x5a4934, { roughness: 0.85 })
  const beak = standard(0xd49a35, { roughness: 0.72 })
  const eye = standard(0x050505, { roughness: 0.45 })

  for (const x of [-0.22, 0.22]) {
    heron.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 5), leg, [x, 1.1, 0]))
  }
  heron.add(mesh(new THREE.SphereGeometry(1, 12, 8), feather, [0, 3.05, 0], [0.92, 1.15, 0.62]))
  heron.add(mesh(new THREE.SphereGeometry(0.72, 10, 7), darkFeather, [0, 3.18, 0.35], [0.78, 0.96, 0.35]))
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.65, -0.1),
    new THREE.Vector3(-0.18, 4.35, -0.05),
    new THREE.Vector3(0.24, 4.95, 0.02),
    new THREE.Vector3(0.08, 5.58, 0.03),
  ])
  heron.add(mesh(new THREE.TubeGeometry(neckCurve, 16, 0.16, 6, false), feather, [0, 0, 0]))
  heron.add(mesh(new THREE.SphereGeometry(0.38, 10, 7), feather, [0.08, 5.72, 0.03], [1, 0.82, 0.86]))
  const beakMesh = mesh(new THREE.ConeGeometry(0.13, 1.15, 7), beak, [0.08, 5.69, -0.82])
  beakMesh.rotation.x = -Math.PI / 2
  heron.add(beakMesh)
  for (const x of [-0.2, 0.2]) {
    heron.add(mesh(new THREE.SphereGeometry(0.047, 7, 5), eye, [x, 5.82, -0.29]))
  }
  scene.add(heron)
  return { reeds, heron }
}

function createHearthAndEmbers(scene, shared) {
  const group = new THREE.Group()
  group.name = 'Shore hearth and drifting embers'
  group.position.set(60, 2.2, 35)
  const iron = standard(0x201b19, { roughness: 0.65, metalness: 0.45 })
  const coal = standard(0x2d1710, {
    emissive: 0xd53208,
    emissiveIntensity: 2.2,
    roughness: 1,
  })

  const bowl = mesh(new THREE.TorusGeometry(1.8, 0.25, 8, 24), iron, [0, 0, 0])
  bowl.rotation.x = Math.PI / 2
  group.add(bowl)
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2
    group.add(mesh(
      new THREE.DodecahedronGeometry(0.42, 0),
      coal,
      [Math.cos(angle) * 0.85, 0.1 + (i % 2) * 0.25, Math.sin(angle) * 0.85],
    ))
  }

  const emberCount = 90
  const positions = new Float32Array(emberCount * 3)
  const scales = new Float32Array(emberCount)
  const phases = new Float32Array(emberCount)
  const random = mulberry32(42)
  for (let i = 0; i < emberCount; i += 1) {
    positions[i * 3] = (random() - 0.5) * 2.5
    positions[i * 3 + 1] = random() * 1.2
    positions[i * 3 + 2] = (random() - 0.5) * 2.5
    scales[i] = 0.3 + random()
    phases[i] = random()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1))
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time },
    vertexShader: emberVertexShader,
    fragmentShader: emberFragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const embers = new THREE.Points(geometry, material)
  embers.frustumCulled = false
  group.add(embers)
  const fireLight = new THREE.PointLight(0xff4b16, 18, 32, 2)
  fireLight.position.set(0, 2.2, 0)
  group.add(fireLight)
  scene.add(group)
  return { group, embers, fireLight }
}

export function createEnvironment(scene, shared) {
  const { sky, material: skyMaterial } = createSky(shared)
  const { water, material: waterMaterial } = createWater(shared)
  scene.add(sky, water)

  const shore = createShoreline(scene)
  const keep = createKeep(scene)
  const beacon = createBeacon(scene, shared, shore.rock)
  const dock = createDock(scene)
  const oaks = createOakShore(scene)
  const wetland = createReedsAndHeron(scene)
  const hearth = createHearthAndEmbers(scene, shared)

  function update(elapsed, motionScale = 1) {
    const lanternPower = 1 - shared.daylight.value * 0.7
    beacon.beaconLight.intensity = 48 + lanternPower * 82
    beacon.halo.scale.setScalar(1 + Math.sin(elapsed * 1.3) * 0.025 * motionScale)
    beacon.outerHalo.scale.setScalar(1 + Math.sin(elapsed * 0.72 + 1.2) * 0.04 * motionScale)
    hearth.fireLight.intensity = 12 + Math.sin(elapsed * 6.1) * 2.5 + lanternPower * 10
    wetland.heron.rotation.z = Math.sin(elapsed * 0.45) * 0.004 * motionScale
  }

  return {
    beacon,
    beaconPosition: BEACON_POSITION.clone(),
    dock,
    hearth,
    heron: wetland.heron,
    heronPosition: HERON_POSITION.clone(),
    keep,
    oaks,
    reeds: wetland.reeds,
    sky,
    skyMaterial,
    update,
    water,
    waterMaterial,
  }
}

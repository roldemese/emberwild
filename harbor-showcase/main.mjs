import * as THREE from 'three'
import { CAMERA_PRESETS, createCameraRig } from './camera.mjs'
import {
  ewtMinuteOfDay,
  ewtStamp,
  formatVisualTime,
  lightPhase,
} from './clock.mjs'
import { createEnvironment } from './environment.mjs'
import { createShips } from './ships.mjs'

const canvas = document.querySelector('#harbor')
const fallback = document.querySelector('#webgl-fallback')
const clockStamp = document.querySelector('#clock-stamp')
const timeSlider = document.querySelector('#time-slider')
const timeReadout = document.querySelector('#time-readout')
const phaseReadout = document.querySelector('#light-phase')
const liveButton = document.querySelector('#live-time')
const snapshotButton = document.querySelector('#snapshot')
const snapshotStatus = document.querySelector('#snapshot-status')
const labelsLayer = document.querySelector('#ship-labels')
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

let renderer
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
} catch {
  fallback.hidden = false
  throw new Error('WebGL could not start on this device.')
}

renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x07101d)
scene.fog = new THREE.FogExp2(0x101923, 0.0062)

const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 950)
const cameraRig = createCameraRig(camera, renderer.domElement)

const shared = {
  cameraPosition: { value: camera.position.clone() },
  daylight: { value: 0 },
  stars: { value: 1 },
  sunDirection: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  time: { value: 0 },
  twilight: { value: 0.7 },
}

const environment = createEnvironment(scene, shared)
const harborShips = createShips(scene)

const hemisphereLight = new THREE.HemisphereLight(0x8eb4cb, 0x2b1d18, 1.2)
scene.add(hemisphereLight)
const sunLight = new THREE.DirectionalLight(0xffb36b, 2.6)
sunLight.castShadow = true
sunLight.shadow.mapSize.set(1536, 1536)
sunLight.shadow.camera.left = -125
sunLight.shadow.camera.right = 125
sunLight.shadow.camera.top = 125
sunLight.shadow.camera.bottom = -125
sunLight.shadow.camera.near = 1
sunLight.shadow.camera.far = 360
sunLight.shadow.bias = -0.0004
scene.add(sunLight)

const labelEntries = harborShips.ships.map((ship) => {
  const label = document.createElement('span')
  label.className = 'ship-label'
  label.textContent = ship.name
  labelsLayer.append(label)
  return { anchor: ship.labelAnchor, label }
})
const projected = new THREE.Vector3()
const worldPosition = new THREE.Vector3()

let visualMinutes = ewtMinuteOfDay()
let useLiveLight = true
let lastClockSecond = -1
let statusTimer = null

function smoothstep(edge0, edge1, value) {
  const x = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return x * x * (3 - 2 * x)
}

function setLighting(minutes) {
  const solarAngle = (minutes / 1_440) * Math.PI * 2 - Math.PI / 2
  const solarHeight = Math.sin(solarAngle)
  const sunlight = smoothstep(-0.11, 0.16, solarHeight)
  const twilight = Math.exp(-Math.pow((solarHeight + 0.025) / 0.2, 2))
  const stars = 1 - smoothstep(-0.22, 0.07, solarHeight)

  shared.sunDirection.value.set(
    Math.cos(solarAngle) * 0.82,
    solarHeight,
    -0.47,
  ).normalize()
  shared.daylight.value = sunlight
  shared.twilight.value = twilight
  shared.stars.value = stars

  sunLight.position.copy(shared.sunDirection.value).multiplyScalar(170)
  sunLight.position.y = Math.max(8, sunLight.position.y)
  sunLight.intensity = 0.08 + sunlight * 3.0 + twilight * 0.7
  sunLight.color.setRGB(
    1,
    0.44 + sunlight * 0.38,
    0.20 + sunlight * 0.58,
  )
  hemisphereLight.intensity = 0.18 + sunlight * 1.45 + twilight * 0.22
  hemisphereLight.color.set(sunlight > 0.55 ? 0x99c8df : 0x4f6693)
  hemisphereLight.groundColor.set(twilight > 0.45 ? 0x4c2517 : 0x253127)

  const fogNight = new THREE.Color(0x07101d)
  const fogDay = new THREE.Color(0x78909a)
  const fogDusk = new THREE.Color(0x3f2630)
  scene.fog.color.copy(fogNight).lerp(fogDay, sunlight * 0.72).lerp(fogDusk, twilight * 0.36)
  renderer.toneMappingExposure = 0.76 + sunlight * 0.42 + twilight * 0.18

  timeReadout.textContent = formatVisualTime(minutes)
  phaseReadout.textContent = lightPhase(minutes)
  timeSlider.value = String(Math.round(minutes))
  timeSlider.setAttribute('aria-valuetext', `${formatVisualTime(minutes)}, ${lightPhase(minutes)}`)
}

function updateClock(now) {
  const second = Math.floor(now.getTime() / 1_000)
  if (second === lastClockSecond) return
  lastClockSecond = second
  clockStamp.textContent = ewtStamp(now.getTime())
  clockStamp.dateTime = now.toISOString()
}

function updateShipLabels() {
  for (const entry of labelEntries) {
    entry.anchor.getWorldPosition(worldPosition)
    projected.copy(worldPosition).project(camera)
    const inFrame = projected.z > -1
      && projected.z < 1
      && Math.abs(projected.x) < 1.1
      && Math.abs(projected.y) < 1.1
    entry.label.hidden = !inFrame
    if (!inFrame) continue
    const x = (projected.x * 0.5 + 0.5) * renderer.domElement.clientWidth
    const y = (-projected.y * 0.5 + 0.5) * renderer.domElement.clientHeight
    entry.label.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
  }
}

function showSnapshotStatus(message) {
  snapshotStatus.textContent = message
  clearTimeout(statusTimer)
  statusTimer = window.setTimeout(() => {
    snapshotStatus.textContent = ''
  }, 3_200)
}

timeSlider.addEventListener('input', () => {
  visualMinutes = Number(timeSlider.value)
  useLiveLight = false
  liveButton.setAttribute('aria-pressed', 'false')
  setLighting(visualMinutes)
})

liveButton.addEventListener('click', () => {
  useLiveLight = true
  visualMinutes = ewtMinuteOfDay()
  liveButton.setAttribute('aria-pressed', 'true')
  setLighting(visualMinutes)
})

for (const button of document.querySelectorAll('[data-camera]')) {
  const preset = button.dataset.camera
  button.disabled = !(preset in CAMERA_PRESETS)
  button.addEventListener('click', () => {
    cameraRig.moveTo(preset)
    for (const candidate of document.querySelectorAll('[data-camera]')) {
      candidate.setAttribute('aria-pressed', String(candidate === button))
    }
  })
}

snapshotButton.addEventListener('click', () => {
  snapshotButton.disabled = true
  renderer.render(scene, camera)
  renderer.domElement.toBlob((blob) => {
    if (!blob) {
      snapshotButton.disabled = false
      showSnapshotStatus('Snapshot unavailable')
      return
    }
    const downloadUrl = URL.createObjectURL(blob)
    const download = document.createElement('a')
    download.href = downloadUrl
    download.download = 'emberwild-harbor.png'
    download.hidden = true
    document.body.append(download)
    download.click()
    download.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1_000)
    snapshotButton.disabled = false
    showSnapshotStatus('PNG saved locally')
  }, 'image/png')
})

function resize() {
  const width = window.innerWidth
  const height = window.innerHeight
  camera.aspect = width / Math.max(1, height)
  camera.updateProjectionMatrix()
  renderer.setSize(width, height, false)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 720 ? 1.35 : 1.8))
}
window.addEventListener('resize', resize, { passive: true })
resize()

const startTime = performance.now()
setLighting(visualMinutes)
updateClock(new Date())
document.body.classList.add('ready')

renderer.setAnimationLoop((now) => {
  const elapsed = (now - startTime) / 1_000
  const motionScale = reducedMotionQuery.matches ? 0 : 1
  if (useLiveLight) {
    const currentLiveMinutes = ewtMinuteOfDay()
    if (currentLiveMinutes !== visualMinutes) {
      visualMinutes = currentLiveMinutes
      setLighting(visualMinutes)
    }
  }

  shared.time.value = reducedMotionQuery.matches ? 18 : elapsed
  shared.cameraPosition.value.copy(camera.position)
  cameraRig.update(now)
  environment.sky.position.copy(camera.position)
  environment.update(elapsed, motionScale)
  harborShips.update(elapsed, motionScale)
  updateClock(new Date())
  updateShipLabels()
  renderer.render(scene, camera)
})

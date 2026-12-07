import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export const CAMERA_PRESETS = Object.freeze({
  "Skipper's Helm": Object.freeze({
    position: [27, 11, 43],
    target: [1, 4.5, -16],
  }),
  'Lantern Tower': Object.freeze({
    position: [-22, 34, 3],
    target: [-49, 19, -45],
  }),
  'Lagoon Heron': Object.freeze({
    position: [-54, 8.5, 43],
    target: [-68, 4.2, 26],
  }),
  'Wide Harbor': Object.freeze({
    position: [94, 45, 101],
    target: [0, 6, -20],
  }),
})

function smootherStep(value) {
  const x = Math.max(0, Math.min(1, value))
  return x * x * x * (x * (x * 6 - 15) + 10)
}

export function createCameraRig(camera, canvas) {
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.055
  controls.rotateSpeed = 0.36
  controls.zoomSpeed = 0.72
  controls.panSpeed = 0.54
  controls.minDistance = 7
  controls.maxDistance = 185
  controls.minPolarAngle = 0.08
  controls.maxPolarAngle = Math.PI * 0.485
  controls.target.set(...CAMERA_PRESETS['Wide Harbor'].target)

  let transition = null
  controls.addEventListener('start', () => {
    transition = null
  })

  function moveTo(name, immediate = false) {
    const preset = CAMERA_PRESETS[name]
    if (!preset) return false
    const endPosition = new THREE.Vector3(...preset.position)
    const endTarget = new THREE.Vector3(...preset.target)
    if (immediate) {
      camera.position.copy(endPosition)
      controls.target.copy(endTarget)
      controls.update()
      transition = null
      return true
    }
    transition = {
      startTime: performance.now(),
      duration: 1_650,
      startPosition: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPosition,
      endTarget,
    }
    return true
  }

  function update(now = performance.now()) {
    if (transition) {
      const progress = (now - transition.startTime) / transition.duration
      const eased = smootherStep(progress)
      camera.position.lerpVectors(transition.startPosition, transition.endPosition, eased)
      controls.target.lerpVectors(transition.startTarget, transition.endTarget, eased)
      if (progress >= 1) transition = null
    }
    controls.update()
  }

  moveTo('Wide Harbor', true)
  return { controls, moveTo, update }
}

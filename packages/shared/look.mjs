/** Keyboard look for the walkable view. Arrow keys turn. The Leaf stays at 0. */

export const LOOK_RATE = 1.7
export const PITCH_LIMIT = 1.2

/**
 * @param {{ yaw: number, pitch: number }} body
 * @param {Set<string>} pressed lower-case key names, as the view stores them
 * @param {number} dt seconds
 * @returns {boolean} true when the look changed
 */
export function applyLook(body, pressed, dt) {
  if (!body || !(dt > 0) || !pressed) return false
  const left = pressed.has('arrowleft')
  const right = pressed.has('arrowright')
  const up = pressed.has('arrowup')
  const down = pressed.has('arrowdown')
  if (!left && !right && !up && !down) return false
  const yaw = (left ? 1 : 0) - (right ? 1 : 0)
  const pitch = (up ? 1 : 0) - (down ? 1 : 0)
  body.yaw += yaw * LOOK_RATE * dt
  const next = body.pitch + pitch * LOOK_RATE * dt
  body.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, next))
  return true
}

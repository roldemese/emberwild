/** Where a gate puts a body. A named spawn keeps its own facing. The Leaf stays at 0. */

const FALLBACK_POSITION = Object.freeze([0, 0, 4])

function finite(value, backup) {
  const n = Number(value)
  return Number.isFinite(n) ? n : backup
}

/**
 * @param {{ position?: number[], yaw?: number } | null | undefined} spawn
 * @param {{ position?: number[], yaw?: number } | null | undefined} [fallback]
 */
export function arrivalPose(spawn, fallback) {
  const base = fallback && Array.isArray(fallback.position) ? fallback : { position: FALLBACK_POSITION, yaw: Math.PI }
  const chosen = spawn && Array.isArray(spawn.position) ? spawn : base
  const position = Array.isArray(chosen.position) ? chosen.position : base.position
  const yaw = Number.isFinite(Number(chosen.yaw)) ? chosen.yaw : base.yaw
  return {
    x: finite(position[0], 0),
    y: finite(position[1], 0),
    z: finite(position[2], 0),
    yaw: finite(yaw, Math.PI),
  }
}

/** Other bodies ease toward a new pose. The first sample is the pose itself. */

export const CROWD_BLEND = 0.35

function finite(value, backup) {
  const n = Number(value)
  return Number.isFinite(n) ? n : backup
}

/**
 * @param {{ x: number, y: number, z: number } | null | undefined} current
 * @param {{ x: number, y: number, z: number } | null | undefined} target
 * @param {boolean} fresh true for a body that was not on the map yet
 */
export function approachCrowd(current, target, fresh) {
  const x = finite(target?.x, 0)
  const y = finite(target?.y, 0)
  const z = finite(target?.z, 0)
  if (fresh || !current) return { x, y, z }
  return {
    x: current.x + (x - current.x) * CROWD_BLEND,
    y,
    z: current.z + (z - current.z) * CROWD_BLEND,
  }
}

/** Tree positions for a place. The same seed grows the same grove. */

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function generateTrees(seed, interior, border, leafColors) {
  const rng = mulberry32(seed)
  const colors = leafColors?.length ? leafColors : [0xc4511a]
  const out = []
  const pushOut = (x, z, clearings) => {
    if (!clearings) return { x, z }
    for (const c of clearings) {
      const dx = x - c.x
      const dz = z - c.z
      const reach = c.r * c.r
      if (dx * dx + dz * dz < reach) {
        const dist = Math.hypot(dx, dz) || 1e-6
        const scale = c.r / dist
        return { x: c.x + dx * scale, z: c.z + dz * scale }
      }
    }
    return { x, z }
  }
  const fill = (layer, foreign) => {
    if (!layer) return
    let made = 0
    let guard = 0
    const limit = layer.count * 30
    while (made < layer.count && guard < limit) {
      guard++
      const ang = rng() * Math.PI * 2
      const inner = layer.inner
      const outer = layer.outer
      const rad = Math.sqrt(rng() * (outer * outer - inner * inner) + inner * inner)
      const x = Math.sin(ang) * rad
      const z = Math.cos(ang) * rad
      if (layer.clearings?.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r)) continue
      const placed = pushOut(x, z, foreign)
      const fromHearth = Math.hypot(x, z)
      const civic = fromHearth <= 201
      out.push({
        x: placed.x,
        z: placed.z,
        h: civic ? 0.55 + rng() * 2.35 : 0.4 + rng() * 0.55,
        leaf: civic ? colors[made % colors.length] : 0x8a7a62,
        cone: civic ? rng() > 0.48 : true,
      })
      made++
    }
  }
  fill(interior, border?.clearings)
  fill(border, interior?.clearings)
  return out
}

// Deterministic seeded PRNG for shareable, reproducible artwork.
// Same seed string always yields the same sequence, on any machine.
// Zero dependencies, no network, no ambient randomness.

export const DEFAULT_SEED = 'emberwild-hearth'

export function normalizeSeed(seed) {
  const text = String(seed ?? '').trim()
  return text.length > 0 ? text.slice(0, 80) : DEFAULT_SEED
}

// FNV-1a 32-bit hash of the seed string, with an avalanche finalizer.
export function hashSeed(seed) {
  const text = String(seed ?? '')
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  hash ^= Math.imul(text.length + 1, 0x9e3779b9)
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0xc2b2ae35)
  hash ^= hash >>> 16
  return hash >>> 0
}

// Mulberry32 generator seeded from the string hash.
export function createRng(seedInput) {
  const seed = normalizeSeed(seedInput)
  let state = hashSeed(seed)
  if (state === 0) state = 0x9e3779b9

  const rng = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  rng.seed = seed
  rng.next = rng
  rng.range = (min, max) => min + rng() * (max - min)
  rng.int = (min, max) => Math.floor(rng.range(min, max + 1))
  rng.pick = (items) => items[Math.floor(rng() * items.length)]
  rng.chance = (probability) => rng() < probability
  rng.sign = () => (rng() < 0.5 ? -1 : 1)
  rng.shuffle = (items) => {
    const copy = [...items]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = copy[i]
      copy[i] = copy[j]
      copy[j] = tmp
    }
    return copy
  }
  return rng
}

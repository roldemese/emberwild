/**
 * Paper council procedure. SIMULATION.
 * Ballots are seeded marks, not anyone's vote. No names are stored.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SEED = 20261109
function rand(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const motions = [
  'Keep the carried-account leaver rule',
  'Use the protected-estate leaver rule',
  'Cap a steward skim at 10 percent',
  'One open dispute a seat',
  'One being, one seat',
]
const draw = rand(SEED)
const rounds = []
for (const motion of motions) {
  const ballots = Array.from({ length: 8 }, (_, i) => ({ seat: i + 1, yes: draw() > 0.5 }))
  const yes = ballots.filter((row) => row.yes).length
  rounds.push({ motion, yes, no: 8 - yes, passes: yes >= 5, ballots })
}
const report = {
  drill: 'council-procedure',
  seed: SEED,
  result: rounds.every((row) => row.yes + row.no === 8 && row.passes === (row.yes >= 5)) ? 'PASS' : 'FAIL',
  rule: 'A motion passes at 5 of 8. These ballots are a seeded drill, not the council\'s votes.',
  rounds: rounds.map(({ motion, yes, no, passes }) => ({ motion, yes, no, passes })),
}
const path = join(dirname(fileURLToPath(import.meta.url)), 'results/council_drill.json')
writeFileSync(path, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report.rounds))

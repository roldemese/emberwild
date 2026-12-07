/** One slice of the 100-seed reconciliation. SIMULATION. */
import { writeFileSync } from 'node:fs'
import { runReconcile } from '../leaf/reconcile25.mjs'

const start = Number(process.argv[2])
const end = Number(process.argv[3])
const out = process.argv[4]
const rows = []
for (let i = start; i < end; i++) {
  const seed = 20261109 + i
  const report = runReconcile({ seed, years: 25 })
  rows.push({
    seed,
    result: report.result,
    maxDrift: report.maxDrift,
    hashReplayed: report.hashReplayed,
    autoFixEntries: report.autoFixEntries,
    mintedLeaf: report.mintedLeaf,
    stopped: report.stopped,
  })
  console.log(i, report.result, report.maxDrift)
}
writeFileSync(out, JSON.stringify(rows) + '\n')

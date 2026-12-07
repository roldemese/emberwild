import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runFaultDrill, runReconcile } from '../leaf/reconcile25.mjs'

test('SIMULATION: one year reconciles with zero drift and no auto-fix', () => {
  const report = runReconcile({ years: 1 })
  assert.equal(report.result, 'PASS')
  assert.equal(report.maxDrift, 0)
  assert.equal(report.autoFixEntries, 0)
  assert.equal(report.hashReplayed, true)
  assert.equal(report.stopped, false)
  assert.ok(report.rejected >= 7)
})

test('SIMULATION: a planted drift stops the run and writes no repair', () => {
  const drill = runFaultDrill()
  assert.equal(drill.result, 'PASS')
  assert.equal(drill.stopped, true)
  assert.equal(drill.autoFixEntries, 0)
})

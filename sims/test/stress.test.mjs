import assert from 'node:assert/strict'
import { test } from 'node:test'
import { supplyUnits, runProbes, runStress } from '../leaf/stress.mjs'
import { loadRules } from '../../leaf/ledger.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '../..')

test('SIMULATION: published supply at year 10 and year 50', () => {
  assert.equal(supplyUnits(1, 10), 862500)
  assert.equal(supplyUnits(1, 50), 4812500)
  assert.equal(supplyUnits(3, 10), 907500)
  assert.equal(supplyUnits(3, 50), 6034000)
  assert.equal(supplyUnits(8, 10), 1020000)
  assert.equal(supplyUnits(8, 50), 7084000)
  assert.equal(supplyUnits(1, 1), 84000)
})

test('SIMULATION: probes name the engine gaps and the halt rule', () => {
  const rules = loadRules(join(root, 'content/leaf_rules.json'))
  const seats = JSON.parse(readFileSync(join(root, 'content/seats.json'), 'utf8')).seats
  const probes = runProbes(seats, rules)
  const byName = Object.fromEntries(probes.map((row) => [row.invariant, row]))
  const held = (name) => {
    const row = byName[name]
    assert.ok(row, name)
    assert.equal(row.result, 'PASS', `${name}: ${row.measured}`)
  }
  held('A broken invariant stops the run and is not auto-fixed')
  held('Amounts are integer thousandths')
  held('Seats run from 1 to 150')
  held('A leaver keeps their Leaf and the estate returns to the unclaimed mint')
  held('A dispute freezes leaf and never burns it')

  const spend = byName['Steward spend cannot exceed the seat balance']
  const spendHolds = /cannot exceed/.test(spend.measured)
  assert.equal(spend.result, spendHolds ? 'PASS' : 'FAIL')
  assert.equal(spendHolds, true)

  const bridge = byName['The paper bridge stays empty, unlent, and 1:1']
  const bridgeHolds = /never lent/.test(bridge.measured) && /1:1/.test(bridge.measured)
  assert.equal(bridge.result, bridgeHolds ? 'PASS' : 'FAIL')
  assert.equal(bridgeHolds, true)

  const one = byName['One being holds one seat']
  const oneHolds = /one being holds one seat/i.test(one.measured)
  assert.equal(one.result, oneHolds ? 'PASS' : 'FAIL')
  assert.equal(oneHolds, true)
})

test('SIMULATION: a short honest run matches the published supply', () => {
  const report = runStress({ years: 10 })
  assert.equal(report.publishedCheck.y10, 862.5)
  const brisk = report.runs.find((run) => run.scenario === 'honest-brisk')
  assert.equal(brisk.end.supplyLeaf, 1020)
  assert.equal(brisk.breaks, 0)
  assert.equal(brisk.burnSinkLeaf, 0)
})

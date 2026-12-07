import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { join } from 'node:path'

const root = join(import.meta.dirname, '../..')

function python(code) {
  execFileSync('python3', ['-c', code], { cwd: root, stdio: 'pipe' })
}

test('a minor heir keeps the promised chair until 16', () => {
  python(`
import sys
sys.path.insert(0, 'sims/forge3')
from layer3_inheritance import test_minor_heir_chair
test_minor_heir_chair()
`)
})

test('a dark month cannot wipe a veto count', () => {
  python(`
import sys
sys.path.insert(0, 'sims/forge3')
from layer4_governance import deterministic, test_dark_months_keep_the_veto_count
test_dark_months_keep_the_veto_count()
det = deterministic()
assert det['fourth_skipped_count'] == 3, det['fourth_skipped_count']
assert det['fourth_skipped_adopted'] is False
`)
})

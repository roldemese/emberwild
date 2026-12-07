import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { join } from 'node:path'

const root = join(import.meta.dirname, '../..')

function python(code) {
  execFileSync('python3', ['-c', code], { cwd: root, stdio: 'pipe' })
}

test('Art. 17A: a minor heir keeps the chair, and a 16-year-old takes it that morning', () => {
  python(`
import sys
sys.path.insert(0, 'sims/forge3')
from layer3_inheritance import test_minor_heir_chair
test_minor_heir_chair()
`)
})

test('Art. 21: a dark month does not reset the veto count and is not a sitting', () => {
  python(`
import sys
sys.path.insert(0, 'sims/forge3')
from layer4_governance import advance_veto, deterministic

count = 0
for _ in range(3):
    count, adopted = advance_veto(count, True, True, True)
    assert adopted is False
assert count == 3
# No sitting was held, so there is no wording on the table. That must not reset the count.
count, adopted = advance_veto(count, False, False, False)
assert adopted is False, adopted
assert count == 3, count
count, adopted = advance_veto(count, True, True, True)
assert count == 0 and adopted is True

det = deterministic()
assert det['fourth_skipped_count'] == 3, det['fourth_skipped_count']
assert det['fourth_skipped_adopted'] is False
`)
})

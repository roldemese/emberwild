# Near-SSN check, independent

## Plain line

Twins stay apart and false merges are 0. Overall recall is 97.539%, short of 99.9%, because 2,461 serial increments carry into a second digit.

## Fuller reading

The rule was written here and not taken from another matcher. It links an exact SSN, an adjacent transposition, or a one-digit edit, and only when the birthday agrees (exact, or a month/day swap) and the synthetic phone agrees. Bank is not used. A shared bank without a shared phone does not merge. At 10 million rows, every twin stayed apart, every phonetic lookalike stayed apart, and every household pair stayed apart. False-merge records: 0. Typo copies, transposed copies, and stacked copies were caught at 100%. The off-by-one serial copies were caught at 90.156%. Of 100,000 planted duplicates, 97,539 have an SSN change that really is exact, a transposition, or a one-digit edit, and all 97,539 of those were caught. The other 2,461 are serial steps such as 19 becoming 20. That is more than one digit, so this rule does not claim them. Every SSN stayed in the 9xx area. The bars were recall at least 99.9%, false merges at most 0.01%, and every twin apart. Twins and false merges hold. Overall recall does not.

## Warm note

The rule knows a twin when the phone is different, and it knows a typo when only one digit moved. A carry, 19 becoming 20, is a stumble it was not built to catch. That is a limit, not a mix-up of two people.

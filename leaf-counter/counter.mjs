export const SOURCES = Object.freeze({
  book: '../estates/holdings/book.json',
  rules: '../content/leaf_rules.json',
})

const SHELVES = Object.freeze([
  ['sealed', 'Sealed shelf'],
  ['fireBook', 'Fire book'],
  ['chitBook', 'Ticket book'],
  ['leafBook', 'Leaf book'],
])

const yesNo = (value) => (value ? 'yes' : 'no')
const plain = (value) => (value === null || value === undefined ? 'none' : String(value))

/**
 * Reads the holdings book and the Leaf rules and returns what the page shows.
 * Seat and estate lines are named by B-id and E-id only. Being names stay in the book.
 */
export function summarize(book, rules) {
  if (!book || !Array.isArray(book.lines)) throw new Error('the holdings book has no lines')
  const lines = book.lines.map((line) => ({
    seq: line.seq,
    bId: line.bId,
    eId: line.eId,
    kind: line.kind,
    leaf: Number(line.leaf ?? 0),
  }))
  const lineSum = lines.reduce((sum, line) => sum + line.leaf, 0)
  return {
    total: Number(book.leaf ?? 0),
    lineSum,
    lineCount: lines.length,
    consistent: lineSum === Number(book.leaf ?? 0),
    pinned: Number(book.leaf ?? 0) === 0 && lineSum === 0,
    lines,
    shelves: SHELVES.map(([key, label]) => ({ label, entries: Array.isArray(book[key]) ? book[key].length : 0 })),
    rules: ruleRows(rules),
    simulationLabel: rules?.label ?? 'UNVERIFIED',
    ruleStatus: rules?.status ?? 'UNVERIFIED',
  }
}

export function ruleRows(rules) {
  if (!rules) return []
  const rows = [
    ['Label', plain(rules.label)],
    ['Status', plain(rules.status)],
    ['Genesis', plain(rules.genesis)],
    ['Seats on the public roll', `${plain(rules.seatMin)} to ${plain(rules.seatMax)}`],
    ['Guests hold Leaf', yesNo(rules.guestsHold)],
    ['Pets hold Leaf', yesNo(rules.petsHold)],
    ['Pre-mine', plain(rules.preMine)],
    ['Founder bonus', plain(rules.founderBonus)],
    ['Yearly interest (APY)', plain(rules.apy)],
    ['Unit, in thousandths', plain(rules.unitThousandths)],
  ]
  for (const step of rules.schedule ?? []) {
    rows.push([`From year ${step.fromYear}, claimed per year`, plain(step.claimedPerYear)])
    rows.push([`From year ${step.fromYear}, unclaimed per year`, plain(step.unclaimedPerYear)])
    rows.push([`From year ${step.fromYear}, upkeep per year`, plain(step.upkeepPerYear)])
  }
  rows.push(['Leaving', plain(rules.exit)], ['Disputes', plain(rules.disputes)])
  return rows
}

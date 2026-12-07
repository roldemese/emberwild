/**
 * What the record held at one moment.
 *
 * Pure. The state at an instant is read from the lines dated at or before it,
 * in the order they were written. No line is dropped and none is rewritten, so
 * scrubbing back shows exactly what the shelf had then. The shelf is read as it
 * stands today: a line that was added later with an earlier date still counts
 * from its own date.
 */

export const STANDINGS = Object.freeze({
  absent: { label: 'not on this shelf', active: false, pending: false },
  none: { label: 'not yet on the record', active: false, pending: false },
  'first-wording': { label: 'first wording', active: false, pending: true },
  'approved-not-passed': { label: 'approved, not passed', active: false, pending: true },
  candidate: { label: 'decree candidate', active: false, pending: true },
  'in-force': { label: 'in force', active: true, pending: false },
  sealed: { label: 'sealed', active: true, pending: false },
})

export const SERIES_WORDS = Object.freeze({
  D: { one: 'decree', many: 'Decrees' },
  C: { one: 'custom', many: 'Customs' },
  M: { one: 'manner', many: 'Manners' },
})

function toMs(input) {
  const ms = typeof input === 'number' ? input : Date.parse(input)
  if (!Number.isFinite(ms)) throw new Error('A state needs a timestamp.')
  return ms
}

/** Parse the bundle once. The result is what stateAt reads. */
export function indexBundle(bundle) {
  const lines = bundle.lines.map((line) => ({ ...line, ms: Date.parse(line.at) }))
  const byId = new Map(lines.map((line) => [line.id, line]))
  const acts = new Map(bundle.acts.map((act) => [act.id, act]))
  const leaf = bundle.ledger.leaf
  const bookLeaf = bundle.ledger.chit.books.some((book) => book.leaf !== 0)
  if (leaf.pin.pinnedSupply !== 0 || leaf.holdings.total !== 0 || leaf.holdings.entries !== 0 || bookLeaf) {
    throw new Error('The shelf does not hold the Leaf at 0. This atlas shows a Leaf only at 0, so it stops here.')
  }
  return {
    bundle,
    lines,
    byId,
    acts,
    begins: Date.parse(bundle.record.begins),
    ends: Date.parse(bundle.record.ends),
    opening: Date.parse(bundle.record.opening),
    marks: [...new Set(lines.map((line) => line.ms))].sort((a, b) => a - b),
  }
}

/** The state of the record at an instant. */
export function stateAt(index, input) {
  const ms = toMs(input)
  const { bundle } = index
  const seen = index.lines.filter((line) => line.ms <= ms)
  const next = index.lines.find((line) => line.ms > ms) || null

  const standing = new Map()
  for (const act of bundle.acts) standing.set(act.id, { standing: act.onShelf ? 'none' : 'absent', since: null, line: null })
  const tieOuts = []
  const chitRules = []
  const leafNotes = []
  let estatesPhase = { phase: 'none', count: 0, ids: [], line: null }
  let estateZero = null
  let keys = null
  let chitBooks = null
  let separateChitBook = null

  for (const line of seen) {
    for (const effect of line.effects || []) {
      if (effect.kind === 'standing') {
        for (const id of effect.acts) {
          const held = standing.get(id)
          if (held && held.standing !== 'absent') standing.set(id, { standing: effect.standing, since: line.at, line: line.id })
        }
      } else if (effect.kind === 'estates') {
        estatesPhase = { phase: effect.phase, count: effect.count ?? (effect.ids || []).length, ids: effect.ids || [], line: line.id }
      } else if (effect.kind === 'estate-zero') {
        estateZero = { eId: effect.eId, line: line.id, since: line.at }
      } else if (effect.kind === 'tie-out') {
        tieOuts.push({ ...effect, line: line.id, since: line.at })
      } else if (effect.kind === 'keys') {
        keys = { status: effect.status, line: line.id }
      } else if (effect.kind === 'chit-books') {
        chitBooks = { books: effect.books, line: line.id, since: line.at }
      } else if (effect.kind === 'chit-book-separate') {
        separateChitBook = { line: line.id }
      } else if (effect.kind === 'chit-rule') {
        if (!chitRules.includes(line.id)) chitRules.push(line.id)
      } else if (effect.kind === 'leaf-note') {
        leafNotes.push(line.id)
      }
    }
  }

  const acts = bundle.acts.map((act) => {
    const held = standing.get(act.id)
    const meta = STANDINGS[held.standing]
    return {
      id: act.id,
      series: act.series,
      number: act.number,
      title: act.title,
      onShelf: act.onShelf,
      standing: held.standing,
      label: meta.label,
      active: meta.active,
      pending: meta.pending,
      since: held.since,
      sinceLine: held.line,
      linesSoFar: act.lines.filter((id) => index.byId.get(id).ms <= ms).length,
      linesInAll: act.lines.length,
    }
  })

  const counts = {}
  for (const series of Object.keys(SERIES_WORDS)) {
    const own = acts.filter((act) => act.series === series)
    counts[series] = {
      active: own.filter((act) => act.active).length,
      pending: own.filter((act) => act.pending).length,
      notYet: own.filter((act) => act.standing === 'none').length,
      absent: own.filter((act) => act.standing === 'absent').length,
      total: own.length,
    }
  }

  const issued = new Set(estatesPhase.phase === 'issued' ? estatesPhase.ids : [])
  const booksOpen = new Set(chitBooks ? chitBooks.books : [])
  const bookOf = new Map(bundle.ledger.chit.books.map((book) => [book.eId, book]))
  const estates = bundle.estates.map((estate) => {
    const isZero = estateZero !== null && estate.eId === estateZero.eId
    const here = issued.has(estate.eId) || isZero
    const book = booksOpen.has(estate.eId) ? bookOf.get(estate.eId) : null
    return {
      eId: estate.eId,
      label: estate.label,
      state: issued.has(estate.eId) ? 'issued' : isZero ? 'sealed-no-fire' : 'not-yet',
      here,
      fire: issued.has(estate.eId),
      chitBook: book !== null && book !== undefined,
      chitEntries: book ? book.entries.length : 0,
      keyLook: here ? estate.keyLook : null,
    }
  })

  const tieOut = tieOuts.length ? tieOuts[tieOuts.length - 1] : null
  const chitEntries = estates.reduce((sum, estate) => sum + estate.chitEntries, 0)

  return {
    ms,
    linesSoFar: seen.length,
    linesInAll: index.lines.length,
    last: seen.length ? seen[seen.length - 1] : null,
    next,
    beforeRecord: ms < index.begins,
    pastRecord: ms > index.ends,
    opened: ms >= index.opening,
    acts,
    counts,
    estates: {
      phase: estatesPhase.phase,
      proposedCount: estatesPhase.phase === 'proposed' ? estatesPhase.count : 0,
      phaseLine: estatesPhase.line,
      issued: [...issued],
      zero: estateZero,
      keys,
      tieOut,
      earlierTieOuts: tieOuts.slice(0, -1),
      cap: tieOut ? tieOut.cap : null,
      list: estates,
    },
    chit: {
      rules: chitRules,
      booksOpen: chitBooks !== null,
      booksLine: chitBooks ? chitBooks.line : null,
      books: estates.filter((estate) => estate.chitBook).map((estate) => estate.eId),
      entries: chitEntries,
      separateBook: separateChitBook ? { line: separateChitBook.line, status: bundle.ledger.chit.separateBook.status, named: bundle.ledger.chit.separateBook.named } : null,
    },
    leaf: {
      balance: bundle.ledger.leaf.holdings.total,
      entries: bundle.ledger.leaf.holdings.entries,
      notes: leafNotes,
      pin: bundle.ledger.leaf.pin,
    },
  }
}

/** The nearest dated instant before or after a moment, or null. */
export function stepMark(index, input, direction) {
  const ms = toMs(input)
  if (direction < 0) {
    for (let i = index.marks.length - 1; i >= 0; i -= 1) if (index.marks[i] < ms) return index.marks[i]
    return null
  }
  for (const mark of index.marks) if (mark > ms) return mark
  return null
}

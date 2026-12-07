/**
 * The lineage of one act.
 *
 * Pure. An act's lines are read in the order they were written. A later line
 * that points back to an earlier one is drawn as a pointer, never as an edit.
 * The four marks every act is asked for (first wording, tally, reading, seal)
 * are filled only from a line on the shelf. A mark with no line says so.
 */

export const MARKS = Object.freeze([
  { key: 'proposal', label: 'first wording', missing: 'No proposal or first wording for this act is on this shelf.' },
  { key: 'tally', label: 'tally', missing: 'No tally for this act is on this shelf.' },
  { key: 'reading', label: 'reading', missing: 'No reading for this act is on this shelf.' },
  { key: 'seal', label: 'seal', missing: 'No seal for this act is on this shelf.' },
])

export const KIND_WORDS = Object.freeze({
  stone: 'stone',
  founding: 'founding line',
  proclamation: 'proclamation',
  proposal: 'first wording',
  tally: 'tally',
  reading: 'reading',
  seal: 'seal',
  wording: 'wording as sealed',
  issuance: 'issuance',
  amendment: 'amendment',
  correction: 'correction',
  ruling: 'ruling',
  citation: 'later citation',
  changelog: 'changelog',
})

function byId(index) {
  return index.byId || new Map(index.lines.map((line) => [line.id, line]))
}

/**
 * index: from indexBundle(). Returns the act, its four marks, its thread of
 * nodes in written order, and the pointers between them.
 */
export function lineageOf(index, actId) {
  const act = index.acts.get(actId)
  if (!act) throw new Error(`No act ${actId} is in this bundle.`)
  const lookup = byId(index)
  const own = act.lines.map((id) => lookup.get(id))
  const ownIds = new Set(act.lines)

  const firstSeal = own.find((line) => line.kind === 'seal') || null
  const until = firstSeal ? firstSeal.ms : Infinity
  const before = own.filter((line) => line.ms <= until)
  const tallies = before.filter((line) => line.tally)
  const marks = {
    proposal: before.find((line) => line.kind === 'proposal') || null,
    tally: firstSeal && firstSeal.tally ? firstSeal : (tallies.length ? tallies[tallies.length - 1] : null),
    reading: before.find((line) => line.kind === 'reading') || null,
    seal: firstSeal,
  }

  const parts = new Map()
  const nodes = []
  for (const line of own) {
    if (line.partOf && ownIds.has(line.partOf)) {
      if (!parts.has(line.partOf)) parts.set(line.partOf, [])
      parts.get(line.partOf).push(line)
    } else {
      nodes.push(line)
    }
  }

  const home = new Map()
  for (const node of nodes) {
    home.set(node.id, node.id)
    for (const part of parts.get(node.id) || []) home.set(part.id, node.id)
  }

  const pointers = []
  for (const line of own) {
    for (const target of line.pointsTo || []) {
      const to = lookup.get(target)
      pointers.push({
        from: line.id,
        fromNode: home.get(line.id),
        to: target,
        toNode: home.get(target) || null,
        inThread: home.has(target),
        toTitle: to.title,
        toDateLabel: to.dateLabel,
        toKind: to.kind,
      })
    }
  }

  return {
    act,
    marks: MARKS.map((mark) => ({ ...mark, line: marks[mark.key] })),
    nodes: nodes.map((node) => ({ line: node, parts: parts.get(node.id) || [] })),
    pointers,
    corrections: own.filter((line) => line.kind === 'correction'),
    amendments: own.filter((line) => line.kind === 'amendment' && (!line.amends || line.amends.includes(actId))),
  }
}

/** One sentence on how this act has been changed: by new lines only. */
export function changeWords(lineage) {
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`
  const parts = []
  if (lineage.corrections.length) parts.push(count(lineage.corrections.length, 'correction', 'corrections'))
  if (lineage.amendments.length) parts.push(count(lineage.amendments.length, 'amendment', 'amendments'))
  if (!parts.length) return 'No correction or amendment to this act is on this shelf.'
  const lines = [...lineage.corrections, ...lineage.amendments]
  const unpointed = lines.filter((line) => !(line.pointsTo || []).length).length
  let words = `${parts.join(' and ')} on this shelf. Each is a new dated line.`
  if (unpointed < lines.length) words += ' A line that is pointed back to is still on the shelf, with its own digest.'
  if (unpointed) words += ` ${count(unpointed, 'line names', 'lines name')} no earlier line plainly, so no pointer is drawn from ${unpointed === 1 ? 'it' : 'them'}.`
  return words
}

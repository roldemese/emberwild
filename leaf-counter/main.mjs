import { SOURCES, summarize } from './counter.mjs'

const $ = (id) => document.getElementById(id)

function cell(tag, text, scope) {
  const node = document.createElement(tag)
  node.textContent = text
  if (scope) node.scope = scope
  return node
}

function fill(body, rows, header) {
  body.replaceChildren(
    ...rows.map((values) => {
      const tr = document.createElement('tr')
      values.forEach((value, index) => tr.append(index === 0 && header ? cell('th', value, 'row') : cell('td', value)))
      return tr
    }),
  )
}

function show(summary) {
  $('total').textContent = String(summary.total)
  $('total-note').textContent = summary.pinned
    ? 'Leaf is pinned at 0. Nothing has been minted, and every line below holds 0.'
    : 'UNVERIFIED: the book no longer shows a pinned total. Read estates/holdings/book.json.'
  $('tie').textContent = summary.consistent
    ? `The ${summary.lineCount} lines add up to the total of ${summary.total}.`
    : `The ${summary.lineCount} lines add up to ${summary.lineSum}, which does not match the total of ${summary.total}.`
  fill($('lines'), summary.lines.map((line) => [String(line.seq), line.bId, line.eId, line.kind, String(line.leaf)]), false)
  fill($('shelves'), summary.shelves.map((shelf) => [shelf.label, String(shelf.entries)]), true)
  fill($('rules'), summary.rules, true)
  $('rules-note').textContent = `The rules are labelled ${summary.simulationLabel} and ${summary.ruleStatus}. A rule change takes effect from the next period.`
}

async function load() {
  const [book, rules] = await Promise.all(
    Object.values(SOURCES).map(async (url) => {
      const response = await fetch(url, { cache: 'no-store' })
      if (!response.ok) throw new Error(`${url} answered ${response.status}`)
      return response.json()
    }),
  )
  show(summarize(book, rules))
}

load().catch((error) => {
  const box = $('problem')
  box.hidden = false
  box.textContent = `The records could not be read (${error.message}). Serve the repository root with a static server, for example python3 -m http.server 8000, then open localhost:8000/leaf-counter/.`
})

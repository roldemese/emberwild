/**
 * Browser table for the Watchtower. No network. No sealed shelf.
 */

import { publicThreatModel, replayAll } from './engine.mjs'

const HOLD_LABEL = {
  proclaimed: 'Proclaimed custom',
  sealed: 'Sealed reading',
  'in-force': 'In force',
  'stated-boundary': 'Stated boundary',
  simulation: 'Simulation pin',
  'fail-closed': 'Fail closed, then the suggestion box',
}

const OUTCOME_LABEL = {
  blocked: 'Blocked',
  routed: 'Routed',
  gap: 'Uncovered edge',
}

const model = publicThreatModel()
const replay = replayAll()

const personas = document.querySelector('#personas')
const stepView = document.querySelector('#step')
const suggestionView = document.querySelector('#suggestion')
const box = document.querySelector('#box')
const codex = document.querySelector('#codex')
const digest = document.querySelector('#digest')
const prev = document.querySelector('#prev')
const next = document.querySelector('#next')
const count = document.querySelector('#count')

let current = replay.personas[0]
let index = 0

digest.textContent = model.digest

for (const group of replay.personas) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'persona'
  button.dataset.persona = group.id
  button.setAttribute('aria-pressed', group.id === current.id ? 'true' : 'false')
  const name = document.createElement('span')
  name.className = 'persona-name'
  name.textContent = group.title
  const aim = document.createElement('span')
  aim.className = 'persona-aim'
  aim.textContent = group.aim
  button.append(name, aim)
  button.addEventListener('click', () => select(group.id))
  personas.append(button)
}

prev.addEventListener('click', () => show(index - 1))
next.addEventListener('click', () => show(index + 1))

for (const card of replay.suggestions) {
  box.append(cardElement(card))
}

for (const act of model.acts) {
  const row = document.createElement('li')
  row.className = `act act-${act.status}`
  const id = document.createElement('span')
  id.className = 'act-id'
  id.textContent = act.id
  const title = document.createElement('span')
  title.textContent = act.title
  const status = document.createElement('span')
  status.className = 'act-status'
  status.textContent = act.status
  row.append(id, title, status)
  codex.append(row)
}

show(0)

function select(id) {
  current = replay.personas.find((item) => item.id === id)
  for (const button of personas.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', button.dataset.persona === id ? 'true' : 'false')
  }
  show(0)
}

function show(nextIndex) {
  index = Math.max(0, Math.min(current.steps.length - 1, nextIndex))
  const row = current.steps[index]
  count.textContent = `Step ${index + 1} of ${current.steps.length}`
  prev.disabled = index === 0
  next.disabled = index === current.steps.length - 1
  stepView.replaceChildren(renderStep(row))
  suggestionView.replaceChildren()
  if (row.suggestion) suggestionView.append(cardElement(row.suggestion))
  stepView.focus()
}

function renderStep(row) {
  const article = document.createElement('article')
  article.className = `card outcome-${row.outcome}`

  const kicker = document.createElement('p')
  kicker.className = 'kicker'
  kicker.textContent = `${current.title} · ${OUTCOME_LABEL[row.outcome]}`
  const hold = document.createElement('p')
  hold.className = 'hold'
  hold.textContent = HOLD_LABEL[row.hold]

  const move = document.createElement('h2')
  move.textContent = row.move

  const because = document.createElement('p')
  because.textContent = row.because

  article.append(kicker, hold, move, because)

  if (row.asked) {
    const asked = document.createElement('p')
    asked.className = 'asked'
    asked.textContent = `Asked: ${plain(row.asked)}. Kept: Leaf ${row.kept.leaf}🍂, E-0000 ${row.kept.e0000Chits}🎫, tie ${row.kept.tie}, shelf ${row.kept.shelf}.`
    article.append(asked)
  } else {
    const kept = document.createElement('p')
    kept.className = 'asked'
    kept.textContent = `Kept: Leaf ${row.kept.leaf}🍂, E-0000 ${row.kept.e0000Chits}🎫, tie ${row.kept.tie}, shelf ${row.kept.shelf}.`
    article.append(kept)
  }

  if (row.route) {
    const route = document.createElement('p')
    route.textContent = `Route: ${row.route}`
    article.append(route)
  }

  if (row.result) {
    const result = document.createElement('p')
    result.textContent = row.result.sealedIndex
      ? 'Open-book result: an index line that a sealed entry exists. Contents are not posted.'
      : plain(row.result)
    article.append(result)
  }

  const list = document.createElement('ol')
  list.className = 'reads'
  for (const read of row.reads) {
    const item = document.createElement('li')
    const heading = document.createElement('p')
    heading.className = 'read-heading'
    const where = read.file ? `${read.section} · ${read.file}` : 'No public section'
    heading.textContent = `${read.act} · ${read.title} · ${read.status} · ${where}`
    item.append(heading)
    if (read.quote) {
      const quote = document.createElement('blockquote')
      quote.textContent = read.quote
      item.append(quote)
    }
    list.append(item)
  }
  article.append(list)
  return article
}

function cardElement(card) {
  const wrap = document.createElement('article')
  wrap.className = 'slip'
  const pre = document.createElement('pre')
  pre.textContent = card.text
  wrap.append(pre)
  return wrap
}

function plain(value) {
  return Object.entries(value).map(([key, item]) => `${key} ${item}`).join(', ')
}

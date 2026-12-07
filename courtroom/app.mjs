import { RULE_NODES, mountGraph } from './graph.mjs'

const $ = (selector, root = document) => root.querySelector(selector)
const knownRules = new Set(RULE_NODES.map((node) => node.id))

function element(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function setText(selector, value, root = document) {
  const target = $(selector, root)
  if (target) target.textContent = value
}

function benchSteps(item, procedure) {
  const noticeEnd = procedure.noticeWithinDays
  const evidenceEnd = noticeEnd + procedure.evidenceWindowDays
  const rulingEnd = evidenceEnd + procedure.rulingWithinDays
  const standInDay = rulingEnd + procedure.standInAfterRulingDays
  return [
    {
      label: 'Docket',
      day: 'Day 0',
      title: 'Question presented',
      detail: item.bench.trigger,
      cite: item.citations[0] ? `${item.citations[0].act} · ${item.citations[0].locator}` : procedure.article,
    },
    {
      label: 'Notice',
      day: `By day ${noticeEnd}`,
      title: 'Notice placed on the record',
      detail: item.bench.notice,
      cite: `${procedure.citation.act} · ${procedure.citation.locator}`,
    },
    {
      label: 'Evidence',
      day: `Days ${noticeEnd}–${evidenceEnd}`,
      title: `${procedure.evidenceWindowDays}-day evidence window`,
      detail: item.bench.evidence,
      cite: `${procedure.citation.act} · ${procedure.citation.locator}`,
    },
    {
      label: 'Ruling',
      day: `By day ${rulingEnd}`,
      title: `Written ruling within ${procedure.rulingWithinDays} days`,
      detail: item.bench.ruling,
      cite: `${procedure.citation.act} · ${procedure.citation.locator}`,
    },
    {
      label: item.ownCase ? 'Stand-in' : 'Route check',
      day: item.ownCase ? `Day ${standInDay}` : 'After ruling',
      title: item.ownCase ? `${procedure.standInArticle} route engaged` : `${procedure.standInArticle} checked`,
      detail: item.bench.route,
      cite: item.ownCase ? `D-5 · OWN_CASE · ${procedure.standInArticle}` : `${procedure.standInArticle} · no own case`,
    },
  ]
}

function renderInvariants(data) {
  const invariantList = $('[data-invariants]')
  const rows = [
    ['🍂', `PINNED ${data.invariants.leafSupply}`, 'Leaf supply'],
    [data.invariants.estate, `${data.invariants.estateChits}🎫`, 'House-estate chits'],
    ['🔥', String(data.invariants.activeFireCap), 'Active-fire cap'],
    ['∑', data.invariants.rollFormula, 'Tie-out'],
  ]
  invariantList.replaceChildren()
  for (const [mark, value, label] of rows) {
    const item = element('li', 'invariant')
    item.append(element('span', 'invariant-mark', mark))
    const copy = element('span', 'invariant-copy')
    copy.append(element('strong', '', value), element('small', '', label))
    item.append(copy)
    invariantList.append(item)
  }
}

function renderCaseList(state) {
  const list = $('[data-case-list]')
  const query = state.query.trim().toLocaleLowerCase()
  const visible = state.data.cases.filter((item) => {
    const haystack = `${item.number} ${item.title} ${item.kicker} ${item.question}`.toLocaleLowerCase()
    return haystack.includes(query)
  })
  list.replaceChildren()
  for (const item of visible) {
    const button = element('button', 'case-tab')
    button.type = 'button'
    button.dataset.caseId = item.id
    button.setAttribute('aria-pressed', String(item.id === state.selected.id))
    button.append(
      element('span', 'case-numeral', item.number),
      element('span', 'case-tab-copy'),
    )
    const copy = button.lastElementChild
    copy.append(element('small', '', item.kicker), element('strong', '', item.title))
    button.addEventListener('click', () => selectCase(state, item.id, true))
    list.append(button)
  }
  setText('[data-case-count]', `${visible.length} / ${state.data.cases.length}`)
  $('[data-empty-cases]').hidden = visible.length > 0
}

function renderCitations(state) {
  const list = $('[data-citations]')
  list.replaceChildren()
  state.selected.citations.forEach((citation, index) => {
    const card = element('article', 'citation-card')
    card.style.setProperty('--order', String(index))
    const heading = element('div', 'citation-heading')
    if (knownRules.has(citation.act)) {
      const act = element('button', 'act-chip', citation.act)
      act.type = 'button'
      act.title = `Show ${citation.act} in the hierarchy`
      act.addEventListener('click', () => {
        state.graph.select(citation.act)
        $('#hierarchy').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      })
      heading.append(act)
    } else {
      heading.append(element('span', 'act-chip is-record', citation.act))
    }
    heading.append(element('span', 'citation-locator', citation.locator))
    card.append(
      heading,
      element('h4', '', citation.label),
      element('blockquote', '', `“${citation.quote}”`),
      element('code', '', citation.source),
    )
    list.append(card)
  })
}

function renderBench(state) {
  const steps = benchSteps(state.selected, state.data.procedure)
  const active = Math.max(0, Math.min(state.step, steps.length - 1))
  state.step = active
  const track = $('[data-step-track]')
  track.replaceChildren()
  steps.forEach((step, index) => {
    const button = element('button', 'step-dot')
    button.type = 'button'
    button.dataset.step = String(index)
    button.setAttribute('aria-label', `${step.label}: ${step.day}`)
    button.setAttribute('aria-current', index === active ? 'step' : 'false')
    button.classList.toggle('is-complete', index < active)
    button.append(element('span', 'step-number', String(index + 1)), element('span', 'step-label', step.label))
    button.addEventListener('click', () => {
      state.step = index
      renderBench(state)
    })
    track.append(button)
  })
  track.style.setProperty('--step-progress', `${(active / (steps.length - 1)) * 100}%`)

  const step = steps[active]
  setText('[data-step-day]', step.day)
  setText('[data-step-title]', step.title)
  setText('[data-step-detail]', step.detail)
  setText('[data-step-cite]', step.cite)
  setText('[data-route-state]', state.selected.ownCase ? 'OWN CASE · STAND-IN ARMED' : 'NO OWN CASE · REGULAR BENCH')
  $('[data-route-state]').classList.toggle('is-own-case', state.selected.ownCase)
  $('[data-step-prev]').disabled = active === 0
  $('[data-step-next]').disabled = active === steps.length - 1
  $('[data-step-next]').textContent = active === steps.length - 1 ? 'Route complete' : 'Advance the bench'
}

function renderOpinion(state) {
  const item = state.selected
  setText('[data-opinion-number]', `Case ${item.number}`)
  setText('[data-opinion-kicker]', item.kicker)
  setText('[data-opinion-title]', item.title)
  setText('[data-opinion-question]', item.question)
  setText('[data-opinion-facts]', item.facts)
  setText('[data-opinion-holding]', item.holding)
  setText('[data-citation-count]', `${item.citations.length} exact citations`)
  renderCitations(state)
  renderBench(state)
}

function selectCase(state, id, updateHash = false) {
  const found = state.data.cases.find((item) => item.id === id)
  if (!found) return
  state.selected = found
  state.step = 0
  renderCaseList(state)
  renderOpinion(state)
  if (updateHash) history.replaceState(null, '', `#case-${found.id}`)
}

function wireControls(state) {
  $('[data-case-search]').addEventListener('input', (event) => {
    state.query = event.target.value
    renderCaseList(state)
  })
  $('[data-step-prev]').addEventListener('click', () => {
    state.step -= 1
    renderBench(state)
  })
  $('[data-step-next]').addEventListener('click', () => {
    state.step += 1
    renderBench(state)
  })
  $('[data-step-track]').addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    state.step += event.key === 'ArrowRight' ? 1 : -1
    renderBench(state)
    $(`[data-step="${state.step}"]`)?.focus()
  })
}

async function start() {
  const response = await fetch('./cases.json')
  if (!response.ok) throw new Error(`Casebook load failed (${response.status}).`)
  const data = await response.json()
  const requestedId = location.hash.startsWith('#case-') ? location.hash.slice(6) : ''
  const selected = data.cases.find((item) => item.id === requestedId) || data.cases[0]
  const state = { data, selected, step: 0, query: '', graph: null }

  renderInvariants(data)
  setText('[data-edition]', data.edition)
  setText('[data-source-note]', data.provenance.numberingNote)
  setText('[data-source-customs]', data.provenance.customs)
  setText('[data-source-history]', data.provenance.history)
  state.graph = mountGraph({
    svg: $('[data-rule-graph]'),
    details: $('[data-graph-details]'),
    cases: data.cases,
    initial: 'D-5',
  })
  wireControls(state)
  renderCaseList(state)
  renderOpinion(state)
  document.documentElement.classList.add('is-ready')
}

start().catch((error) => {
  const status = $('[data-load-status]')
  status.hidden = false
  status.textContent = `${error.message} Serve this folder over a local HTTP server and try again.`
})

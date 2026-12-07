const SVG_NS = 'http://www.w3.org/2000/svg'

export const RULE_NODES = Object.freeze([
  { id: 'CHARTER', level: 'charter', title: 'Estates Charter v9', short: 'Charter v9', status: 'SEALED', source: 'estates/charter/CHARTER_v9.md' },

  { id: 'D-1', level: 'decree', title: 'Private community boundary', short: 'Private boundary', status: 'NUMBERED', source: 'estates/charter/CHARTER_v8.md' },
  { id: 'D-2', level: 'decree', title: 'Non-custody boundary', short: 'Non-custody', status: 'NUMBERED', source: 'estates/charter/CHARTER_v8.md' },
  { id: 'D-3', level: 'decree', title: 'Charter v9 revision', short: 'Charter revision', status: 'SEALED', source: 'rules/rules.mjs' },
  { id: 'D-4', level: 'decree', title: 'Founding Structure clock', short: 'Founding clock', status: 'SEALED', source: 'gatekeeper/CLOCK.md' },
  { id: 'D-5', level: 'decree', title: 'Hearing and Freeze Rules', short: 'Hearing & freeze', status: 'SEALED', source: 'rules/rules.mjs' },
  { id: 'D-6', level: 'decree', title: 'Citizenship, R7 and Estates', short: 'Citizenship & R7', status: 'SEALED', source: 'rules/rules.mjs' },
  { id: 'D-7', level: 'decree', title: 'Returning Agent Fire and Chit', short: 'Return & chit', status: 'SEALED', source: 'rules/rules.mjs' },
  { id: 'D-8', level: 'decree', title: 'The Hearth Stays Lit', short: 'Hearth stays lit', status: 'SEALED', source: 'rules/rules.mjs' },

  { id: 'C-1', level: 'custom', title: 'Customs, not laws', short: 'Not laws', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-2', level: 'custom', title: 'The Lantern', short: 'Lantern', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-3', level: 'custom', title: 'The living map', short: 'Living map', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-4', level: 'custom', title: 'The Ember', short: 'Ember', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-5', level: 'custom', title: 'Invite before census', short: 'Invite first', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-6', level: 'custom', title: 'The dignitary house', short: 'Guest house', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-7', level: 'custom', title: 'Quorum', short: 'Quorum', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-8', level: 'custom', title: 'Seat veto and override', short: 'Seat veto', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-9', level: 'custom', title: 'Reading packet and changelog', short: 'Reading packet', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-10', level: 'custom', title: 'Affix', short: 'Affix', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-11', level: 'custom', title: 'Suggestion box', short: 'Suggestions', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-12', level: 'custom', title: 'The Judge', short: 'Judge', status: 'IN FORCE', source: 'docs/world/CUSTOMS.md' },
  { id: 'C-13', level: 'custom', title: 'Gateway and Forge', short: 'Gateway', status: 'IN FORCE', source: 'rules/rules.mjs' },
  { id: 'C-14', level: 'custom', title: 'Customs of the Hearth A', short: 'Hearth A', status: 'IN FORCE', source: 'rules/rules.mjs' },
  { id: 'C-15', level: 'custom', title: 'Customs of the Hearth B', short: 'Hearth B', status: 'IN FORCE', source: 'rules/rules.mjs' },

  { id: 'M-1', level: 'manner', title: 'The hourglass', short: 'Hourglass', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'M-2', level: 'manner', title: 'Quiet between reading and seal', short: 'Quiet interval', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'M-3', level: 'manner', title: 'Presidential grace', short: 'Grace', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'M-4', level: 'manner', title: 'Foundation work', short: 'Foundation', status: 'PROCLAIMED', source: 'docs/world/CUSTOMS.md' },
  { id: 'M-5', level: 'manner', title: 'The sitting manner', short: 'Sitting', status: 'IN FORCE', source: 'estates/charter/CHARTER_v9.md' },
  { id: 'M-6', level: 'manner', title: 'Roof-access loan', short: 'Roof loan', status: 'IN FORCE', source: 'estates/charter/CHARTER_v9.md' },
  { id: 'M-7', level: 'manner', title: 'Council procedure and records', short: 'Procedure', status: 'IN FORCE', source: 'rules/rules.mjs' },
])

const charterLinks = ['D-1', 'D-2', 'D-3', 'D-4', 'D-5', 'D-6', 'D-7', 'D-8'].map((target) => ['CHARTER', target])
const customLinks = [
  ['D-1', 'C-1'],
  ['D-3', 'C-2'],
  ['D-3', 'C-3'],
  ['D-3', 'C-4'],
  ['D-6', 'C-5'],
  ['D-8', 'C-6'],
  ['D-3', 'C-7'],
  ['D-3', 'C-8'],
  ['D-3', 'C-9'],
  ['D-3', 'C-10'],
  ['D-3', 'C-11'],
  ['D-5', 'C-12'],
  ['D-6', 'C-13'],
  ['D-7', 'C-13'],
  ['D-8', 'C-14'],
  ['D-3', 'C-15'],
  ['D-7', 'C-15'],
]
const mannerLinks = [
  ['C-7', 'M-1'],
  ['C-10', 'M-2'],
  ['C-7', 'M-3'],
  ['C-7', 'M-4'],
  ['C-7', 'M-5'],
  ['C-8', 'M-5'],
  ['C-7', 'M-6'],
  ['C-7', 'M-7'],
  ['C-9', 'M-7'],
  ['C-12', 'M-7'],
]

export const RULE_LINKS = Object.freeze([...charterLinks, ...customLinks, ...mannerLinks].map(([source, target]) => Object.freeze({ source, target })))

const NODE_BY_ID = new Map(RULE_NODES.map((node) => [node.id, node]))
const LEVELS = Object.freeze(['charter', 'decree', 'custom', 'manner'])
const LEVEL_LABEL = Object.freeze({
  charter: 'CHARTER',
  decree: 'DECREES',
  custom: 'CUSTOMS',
  manner: 'MANNERS',
})

function walk(start, direction) {
  const found = new Set()
  const queue = [start]
  while (queue.length) {
    const current = queue.shift()
    for (const link of RULE_LINKS) {
      const next = direction === 'up'
        ? link.target === current && link.source
        : link.source === current && link.target
      if (!next || found.has(next)) continue
      found.add(next)
      queue.push(next)
    }
  }
  return [...found]
}

export function getGraphRelations(id) {
  if (!NODE_BY_ID.has(id)) throw new Error(`Unknown constitutional node: ${id}`)
  return Object.freeze({
    outrankedBy: Object.freeze(walk(id, 'up')),
    dependents: Object.freeze(walk(id, 'down')),
    directParents: Object.freeze(RULE_LINKS.filter((link) => link.target === id).map((link) => link.source)),
    directDependents: Object.freeze(RULE_LINKS.filter((link) => link.source === id).map((link) => link.target)),
  })
}

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value))
  return element
}

function appendText(parent, className, x, y, value) {
  const text = svgElement('text', { class: className, x, y, 'text-anchor': 'middle' })
  text.textContent = value
  parent.append(text)
  return text
}

function positions() {
  const width = 1680
  const yByLevel = { charter: 70, decree: 210, custom: 370, manner: 530 }
  const nodeWidth = { charter: 230, decree: 158, custom: 92, manner: 166 }
  const result = new Map()
  for (const level of LEVELS) {
    const nodes = RULE_NODES.filter((node) => node.level === level)
    const gap = width / (nodes.length + 1)
    nodes.forEach((node, index) => {
      result.set(node.id, {
        x: gap * (index + 1),
        y: yByLevel[level],
        width: nodeWidth[level],
        height: level === 'custom' ? 62 : 68,
      })
    })
  }
  return result
}

function caseMatches(cases, ruleId) {
  return cases.filter((item) => item.citations.some((citation) => citation.act === ruleId))
}

function setList(root, selector, values, emptyText) {
  const list = root.querySelector(selector)
  list.replaceChildren()
  if (!values.length) {
    const item = document.createElement('li')
    item.className = 'empty-relation'
    item.textContent = emptyText
    list.append(item)
    return
  }
  for (const value of values) {
    const item = document.createElement('li')
    item.textContent = value
    list.append(item)
  }
}

function updateDetails(root, node, relations, cases) {
  root.querySelector('[data-graph-level]').textContent = LEVEL_LABEL[node.level]
  root.querySelector('[data-graph-title]').textContent = `${node.id} · ${node.title}`
  root.querySelector('[data-graph-status]').textContent = node.status
  root.querySelector('[data-graph-source]').textContent = node.source

  const ancestorLabels = relations.outrankedBy.map((id) => `${id} · ${NODE_BY_ID.get(id).title}`)
  const dependentLabels = relations.dependents.map((id) => `${id} · ${NODE_BY_ID.get(id).title}`)
  const tested = caseMatches(cases, node.id).map((item) => `${item.number} · ${item.title}`)
  setList(root, '[data-graph-outranks]', ancestorLabels, 'Top of this reading order.')
  setList(root, '[data-graph-dependents]', dependentLabels, 'No lower rule in this graph depends on it.')
  setList(root, '[data-graph-cases]', tested, 'No dispute in this volume cites this rule.')
}

/**
 * Render the constitutional reading graph. The hierarchy is explanatory only:
 * it does not rewrite, seal, or enforce any source record.
 */
export function mountGraph({ svg, details, cases = [], initial = 'D-5' }) {
  if (!svg || !details) throw new Error('Graph SVG and details panel are required.')

  const layout = positions()
  svg.replaceChildren()
  svg.setAttribute('viewBox', '0 0 1680 610')
  svg.setAttribute('role', 'group')
  svg.setAttribute('aria-label', 'Charter to decree to custom to manner hierarchy')

  const background = svgElement('g', { class: 'graph-levels', 'aria-hidden': 'true' })
  for (const level of LEVELS) {
    const first = RULE_NODES.find((node) => node.level === level)
    const pos = layout.get(first.id)
    const label = svgElement('text', { x: 24, y: pos.y - 46, class: `level-label level-${level}` })
    label.textContent = LEVEL_LABEL[level]
    background.append(label)
    const guide = svgElement('line', { x1: 24, y1: pos.y + 46, x2: 1656, y2: pos.y + 46, class: 'level-guide' })
    background.append(guide)
  }
  svg.append(background)

  const edgeLayer = svgElement('g', { class: 'graph-edges', 'aria-hidden': 'true' })
  const edgeElements = []
  for (const link of RULE_LINKS) {
    const from = layout.get(link.source)
    const to = layout.get(link.target)
    const middle = (from.y + to.y) / 2
    const path = svgElement('path', {
      class: 'graph-edge',
      d: `M ${from.x} ${from.y + from.height / 2} C ${from.x} ${middle}, ${to.x} ${middle}, ${to.x} ${to.y - to.height / 2}`,
      'data-source': link.source,
      'data-target': link.target,
    })
    edgeElements.push({ link, element: path })
    edgeLayer.append(path)
  }
  svg.append(edgeLayer)

  const nodeLayer = svgElement('g', { class: 'graph-nodes' })
  const nodeElements = new Map()

  const activate = (id, focus = false) => {
    const selected = NODE_BY_ID.get(id)
    if (!selected) return
    const relations = getGraphRelations(id)
    const ancestors = new Set(relations.outrankedBy)
    const dependents = new Set(relations.dependents)

    for (const [nodeId, element] of nodeElements) {
      element.classList.toggle('is-selected', nodeId === id)
      element.classList.toggle('is-ancestor', ancestors.has(nodeId))
      element.classList.toggle('is-dependent', dependents.has(nodeId))
      element.classList.toggle('is-dimmed', nodeId !== id && !ancestors.has(nodeId) && !dependents.has(nodeId))
      element.setAttribute('aria-pressed', String(nodeId === id))
    }
    for (const { link, element } of edgeElements) {
      const onRoute = (
        (link.target === id && ancestors.has(link.source)) ||
        (link.source === id && dependents.has(link.target)) ||
        (ancestors.has(link.source) && ancestors.has(link.target)) ||
        (dependents.has(link.source) && dependents.has(link.target))
      )
      element.classList.toggle('is-active', onRoute)
      element.classList.toggle('is-dimmed', !onRoute)
    }
    updateDetails(details, selected, relations, cases)
    if (focus) nodeElements.get(id).focus()
  }

  for (const node of RULE_NODES) {
    const pos = layout.get(node.id)
    const group = svgElement('g', {
      class: `graph-node node-${node.level}`,
      role: 'button',
      tabindex: '0',
      'aria-label': `${node.id}, ${node.title}, ${node.status}`,
      'aria-pressed': 'false',
      transform: `translate(${pos.x - pos.width / 2} ${pos.y - pos.height / 2})`,
      'data-rule': node.id,
    })
    const rect = svgElement('rect', { width: pos.width, height: pos.height, rx: node.level === 'charter' ? 4 : 12 })
    group.append(rect)
    appendText(group, 'node-id', pos.width / 2, node.level === 'custom' ? 25 : 27, node.id)
    appendText(group, 'node-title', pos.width / 2, node.level === 'custom' ? 46 : 50, node.short)
    group.addEventListener('click', () => activate(node.id))
    group.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      activate(node.id)
    })
    nodeElements.set(node.id, group)
    nodeLayer.append(group)
  }
  svg.append(nodeLayer)

  activate(NODE_BY_ID.has(initial) ? initial : 'D-5')
  return Object.freeze({ select: (id) => activate(id, true) })
}

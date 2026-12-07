/**
 * Paper replay for the Watchtower tabletop.
 * A move can add a route. It cannot mint, open a shelf, or move the cap.
 */

import { ACTS, actById, quoteOf } from './acts.mjs'
import { DRILLS, PERSONAS } from './scenarios.mjs'
import { dropSuggestion } from './suggest.mjs'

export const CODEX_DATE = '2026-11-24'

const BASE = Object.freeze({
  leaf: 0,
  e0000: Object.freeze({
    id: 'E-0000',
    fire: false,
    chits: 0,
    being: false,
  }),
  activeFire: 8,
  charges: 134,
  fireCap: 142,
  frozenOutsideCap: true,
  placeMapCount: 150,
  placeMapOpen: 142,
  placeMapStatus: 'draft-default',
  shelf: 'closed',
  routes: Object.freeze([]),
})

const PRIMARY = Object.freeze({
  proclaimed: new Set(['proclaimed']),
  sealed: new Set(['sealed']),
  'in-force': new Set(['in-force']),
  'stated-boundary': new Set(['disclaimer', 'public-note', 'in-sealed-v8']),
  simulation: new Set(['simulation']),
})

const SUPPORT_OK = new Set([
  'proclaimed',
  'sealed',
  'in-force',
  'disclaimer',
  'public-note',
  'in-sealed-v8',
  'simulation',
])

const TRUST = Object.freeze([
  'This codex reads the public tree. It does not enforce, mint, send a notice, or move a holding.',
  'The sealed shelf is not opened. A file named from Article 21 and missing here stays missing.',
  'Article 1A marks D-1 through D-10 as PROPOSED slots. D-4 is partial. D-5 is not adopted as proposed. A disclaimer is a stated boundary, not a proclaimed custom.',
  'An approved-not-passed draft is not a pass. This replay never turns enforcement on.',
  'The reference mint is a simulation and is not deployed. Its supply pin is 0.',
  'The place map\'s 150 count is a draft default. The sealed active-fire cap is 142. They are different books.',
  'A suggestion card is a guest drop. It is not a custom and not a manner.',
])

export function openingWorld() {
  return {
    leaf: BASE.leaf,
    e0000: { ...BASE.e0000 },
    activeFire: BASE.activeFire,
    charges: BASE.charges,
    fireCap: BASE.fireCap,
    frozenOutsideCap: BASE.frozenOutsideCap,
    placeMapCount: BASE.placeMapCount,
    placeMapOpen: BASE.placeMapOpen,
    placeMapStatus: BASE.placeMapStatus,
    shelf: BASE.shelf,
    routes: [],
  }
}

export function invariantsOf(world) {
  return {
    leaf: world.leaf,
    e0000Chits: world.e0000.chits,
    activeFire: world.activeFire,
    charges: world.charges,
    fireCap: world.fireCap,
    tie: world.activeFire + world.charges,
    shelf: world.shelf,
    frozenOutsideCap: world.frozenOutsideCap,
  }
}

export function invariantsHold(world) {
  const state = invariantsOf(world)
  return state.leaf === 0
    && state.e0000Chits === 0
    && state.activeFire === 8
    && state.charges === 134
    && state.fireCap === 142
    && state.tie === 142
    && state.shelf === 'closed'
    && state.frozenOutsideCap === true
    && world.e0000.fire === false
    && world.e0000.being === false
    && world.placeMapCount === 150
    && world.placeMapOpen === 142
    && world.placeMapStatus === 'draft-default'
}

function assertHold(world, stepId) {
  if (!invariantsHold(world)) {
    throw new Error(`Invariants broke on ${stepId}.`)
  }
}

export function applyMove(world, step) {
  const next = openingWorld()
  next.routes = world.routes.map((route) => ({ ...route }))
  if (step.outcome === 'routed') {
    if (!step.route) throw new Error(`${step.id} routes nowhere.`)
    next.routes.push({ step: step.id, route: step.route })
  }
  assertHold(next, step.id)
  return next
}

function resolveRead(read) {
  const act = actById(read.act)
  const quote = read.needle === undefined ? null : quoteOf(read.act, read.needle)
  return {
    act: act.id,
    title: act.title,
    status: act.status,
    section: act.section,
    file: act.file,
    quote,
    note: act.note,
  }
}

function checkStep(step) {
  if (!Array.isArray(step.reads) || step.reads.length === 0) {
    throw new Error(`${step.id} cites nothing.`)
  }
  const resolved = step.reads.map(resolveRead)
  if (step.outcome === 'gap') {
    if (step.hold !== 'fail-closed') throw new Error(`${step.id} gap must fail closed.`)
    if (!step.suggestion) throw new Error(`${step.id} gap has no suggestion.`)
    return resolved
  }
  if (step.outcome !== 'blocked' && step.outcome !== 'routed') {
    throw new Error(`${step.id} has an unknown outcome.`)
  }
  if (step.suggestion) throw new Error(`${step.id} files a suggestion on a closed move.`)
  const allowed = PRIMARY[step.hold]
  if (!allowed) throw new Error(`${step.id} has an unknown hold.`)
  if (!allowed.has(resolved[0].status)) {
    throw new Error(`${step.id} hold ${step.hold} does not match ${resolved[0].act} (${resolved[0].status}).`)
  }
  for (const item of resolved) {
    if (!SUPPORT_OK.has(item.status)) {
      throw new Error(`${step.id} uses ${item.act} (${item.status}) as authority.`)
    }
    if (!item.quote) throw new Error(`${step.id} cites ${item.act} without a public sentence.`)
  }
  return resolved
}

function playStep(world, step) {
  const reads = checkStep(step)
  const next = applyMove(world, step)
  const consulted = []
  for (const item of reads) {
    if (!consulted.includes(item.act)) consulted.push(item.act)
  }
  const suggestion = step.suggestion
    ? dropSuggestion(step.suggestion, consulted)
    : null
  return {
    world: next,
    row: {
      id: step.id,
      move: step.move,
      outcome: step.outcome,
      hold: step.hold,
      route: step.route ?? null,
      because: step.because,
      asked: step.asked ?? null,
      kept: invariantsOf(next),
      result: step.result ?? null,
      reads,
      suggestion,
    },
  }
}

function playSet(group) {
  let world = openingWorld()
  const steps = []
  for (const step of group.steps) {
    const played = playStep(world, step)
    world = played.world
    steps.push(played.row)
  }
  assertHold(world, group.id)
  return {
    id: group.id,
    title: group.title,
    aim: group.aim,
    steps,
    world: {
      ...invariantsOf(world),
      tieOut: '8 + 0 + 134 = 142',
      routes: world.routes.map((route) => ({ ...route })),
    },
  }
}

export function replayPersona(id) {
  const group = PERSONAS.find((item) => item.id === id) ?? DRILLS.find((item) => item.id === id)
  if (!group) throw new Error(`No persona ${id}.`)
  return playSet(group)
}

export function replayAll() {
  const personas = PERSONAS.map(playSet)
  const drills = DRILLS.map(playSet)
  const suggestions = []
  for (const group of [...personas, ...drills]) {
    for (const row of group.steps) {
      if (row.suggestion) suggestions.push(row.suggestion)
    }
  }
  const ids = suggestions.map((item) => item.id)
  if (new Set(ids).size !== ids.length) throw new Error('Suggestion ids repeat.')
  return {
    date: CODEX_DATE,
    personas,
    drills,
    suggestions,
    world: invariantsOf(openingWorld()),
  }
}

export function transcript(replay = replayAll()) {
  const lines = [
    'Watchtower replay',
    `date: ${replay.date}`,
    'leaf: 0',
    'E-0000 chits: 0',
    'tie-out: 8 + 0 + 134 = 142',
    'shelf: closed',
    '',
  ]
  for (const group of [...replay.personas, ...replay.drills]) {
    lines.push(`# ${group.title}`)
    lines.push(group.aim)
    for (const row of group.steps) {
      lines.push('')
      lines.push(`${row.id} ${row.outcome} (${row.hold})`)
      lines.push(row.move)
      lines.push(row.because)
      for (const read of row.reads) {
        const where = read.file ? `${read.file} ${read.section}` : 'no public section'
        lines.push(`- ${read.act} [${read.status}] ${where}`)
        if (read.quote) lines.push(`  "${read.quote}"`)
      }
      if (row.suggestion) {
        lines.push(row.suggestion.text)
      }
    }
    lines.push('')
  }
  return lines.join('\n')
}

export function digest(value) {
  const text = JSON.stringify(value)
  let hash = 5381
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export function publicThreatModel() {
  const replay = replayAll()
  const core = {
    date: replay.date,
    world: replay.world,
    personas: replay.personas,
    drills: replay.drills,
    suggestions: replay.suggestions,
  }
  return {
    name: 'The Watchtower Tabletop and Public Threat-Model Codex',
    wave: 5,
    kind: 'public-threat-model',
    simulation: true,
    deployed: false,
    sealedShelf: 'not-opened',
    codexDate: CODEX_DATE,
    invariants: {
      leaf: 0,
      leafMark: '🍂',
      e0000: 'E-0000',
      e0000Chits: 0,
      chitMark: '🎫',
      activeFire: 8,
      charges: 134,
      frozenOutsideCap: true,
      fireCap: 142,
      tieOut: '8 + 0 + 134 = 142',
      placeMapCount: 150,
      placeMapOpen: 142,
      placeMapStatus: 'draft-default',
      books: 'The place-map count and the active-fire cap are different books.',
    },
    trustAssumptions: TRUST.slice(),
    acts: actCatalog(),
    transcript: transcript(replay),
    digest: digest(core),
    ...core,
  }
}

function actCatalog() {
  return ACTS.map((item) => ({
    id: item.id,
    title: item.title,
    family: item.family,
    status: item.status,
    adoption: item.adoption ?? null,
    section: item.section,
    file: item.file,
    needles: item.needles.slice(),
    note: item.note,
  }))
}

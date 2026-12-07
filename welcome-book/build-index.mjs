/**
 * Compile the active-act index from the rules list and the numbering files.
 * Reads. Does not mint, open the door, or write a sealed shelf.
 * A draft status never becomes an active act.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { flag } from '../council/flags.mjs'
import { publishedIndex } from '../council/proposed/apply.mjs'
import { RULES } from '../rules/rules.mjs'

export const RANGES = Object.freeze({ D: 12, C: 16, M: 8 })
const SERIES = Object.freeze({ D: 'decree', C: 'custom', M: 'manner' })
const ACTIVE = new Set(['SEALED', 'IN_FORCE'])
const HERE = dirname(fileURLToPath(import.meta.url))
export const repoRoot = join(HERE, '..')

const START = '<!-- acts:start -->'
const END = '<!-- acts:end -->'

function readIf(root, path) {
  const abs = join(root, path)
  try {
    if (!statSync(abs).isFile()) return null
  } catch {
    return null
  }
  return readFileSync(abs, 'utf8')
}

function actOf(rule) {
  if (typeof rule.act === 'string' && citedAct(rule.act) === rule.act) return rule.act
  if (citedAct(rule.id) === rule.id) return rule.id
  return citedAct(rule.source)
}

function citedAct(source) {
  const match = String(source ?? '').match(/^(D|C|M)-(\d+)\b/)
  if (!match) return null
  const number = Number(match[2])
  if (!Number.isInteger(number) || number < 1 || number > RANGES[match[1]]) return null
  return `${match[1]}-${number}`
}

function sourceTitle(source) {
  const text = String(source ?? '')
  const titled = text.match(/^(?:D|C|M)-\d+,\s+(.+?),\s+(?:sealed|read)\b/i)
  if (titled) return titled[1].trim()
  return text.trim()
}

export function ewtFrom(source) {
  const text = String(source ?? '')
  const read = text.match(/\bread\s+(\d{4}-\d{2}-\d{2})(?:,\s*(\d{1,2}:\d{2}\s*[AP]M\s*EWT))?/i)
  if (read) {
    const opened = `read ${read[1]}${read[2] ? `, ${read[2]}` : ''}`
    const sealed = text.match(/\bsealed\s+(\d{1,2}:\d{2}\s*[AP]M\s*EWT)/i)
    return sealed ? `${opened}; sealed ${sealed[1]}` : opened
  }
  const sealed = text.match(/\bsealed\s+(\d{4}-\d{2}-\d{2})(?:,\s*(\d{1,2}:\d{2}\s*[AP]M\s*EWT))?/i)
  if (sealed) return sealed[2] ? `${sealed[1]}, ${sealed[2]}` : `${sealed[1]} EWT`
  const day = text.match(/(\d{4}-\d{2}-\d{2})/)
  if (day) return `${day[1]} EWT`
  const long = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),\s+(\d{4})(?:,\s+about\s+(\d{1,2}:\d{2}\s*[AP]M)\s*PT)?/i)
  if (!long) return null
  const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' }
  const date = `${long[3]}-${months[long[1].slice(0, 3).toLowerCase()]}-${String(long[2]).padStart(2, '0')}`
  return long[4] ? `${date}, about ${long[4]} EWT` : `${date} EWT`
}

function publicWords(text) {
  return String(text ?? '')
    .replace(/\s*Proclaimed\s+\d{4}-\d{2}-\d{2}\s+by\b[^.]*\.?/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function section(text, start, end) {
  const from = text.indexOf(start)
  if (from < 0) return ''
  const rest = text.slice(from + start.length)
  if (!end) return rest
  const to = rest.indexOf(end)
  return to < 0 ? rest : rest.slice(0, to)
}

function numbered(block) {
  const found = []
  const re = /^(\d+)\.\s+\*\*([^*]+)\*\*\s*(.*)$/gm
  for (const match of block.matchAll(re)) {
    found.push({
      number: Number(match[1]),
      title: match[2].trim().replace(/\.$/, ''),
      text: publicWords(match[3]),
    })
  }
  return found
}

function customsActs(text, date) {
  if (!text) return []
  const ewt = date ? `${date} EWT` : ewtFrom(text)
  const customs = numbered(section(text, '## Customs', '## Manners'))
  const manners = numbered(section(text, '## Manners', '\n## '))
  return [
    ...customs.map((item) => ({ ...item, id: `C-${item.number}`, series: 'custom' })),
    ...manners.map((item) => ({ ...item, id: `M-${item.number}`, series: 'manner' })),
  ].filter((item) => citedAct(item.id) === item.id).map((item) => ({
    id: item.id,
    title: item.title,
    status: 'IN_FORCE',
    ewt,
    text: item.text,
    source: 'docs/world/CUSTOMS.md',
    mark: 'PROCLAIMED',
  }))
}

function clockAct(text) {
  if (!text) return null
  const status = text.match(/^Status:\s*(D-4,\s*.+)$/m)
  if (!status) return null
  const body = text
    .split('\n')
    .filter((line) => line.trim() && !/https?:/i.test(line) && !line.startsWith('#'))
    .join('\n')
    .trim()
  return {
    id: 'D-4',
    title: sourceTitle(status[1]),
    status: 'SEALED',
    ewt: ewtFrom(status[1]),
    text: publicWords(body),
    source: 'gatekeeper/CLOCK.md',
  }
}

function charterGaps(text) {
  if (!text) return []
  const found = []
  const re = /\*\*Manner (\d+),\s*([^*]+)\*\*\s*Sealed\s+([^.]+)\.\s*"([^"]+)"/g
  for (const match of text.matchAll(re)) {
    const id = `M-${Number(match[1])}`
    if (citedAct(id) !== id) continue
    found.push({
      id,
      title: match[2].replace(/\.$/, '').trim(),
      status: 'SEALED',
      ewt: ewtFrom(`Sealed ${match[3]}.`),
      text: publicWords(match[4]),
      source: 'estates/charter/CHARTER_v9.md',
    })
  }
  return found
}

function findNumbering(root) {
  const skip = new Set(['node_modules', '.git', 'backups', 'dist', 'leaf'])
  const hits = []
  function walk(dir, depth) {
    if (depth > 5) return
    let names = []
    try {
      names = readdirSync(dir)
    } catch {
      return
    }
    for (const name of names) {
      if (skip.has(name)) continue
      const abs = join(dir, name)
      let info
      try {
        info = statSync(abs)
      } catch {
        continue
      }
      if (info.isDirectory()) {
        walk(abs, depth + 1)
        continue
      }
      if (/^numbering\.md$/i.test(name)) hits.push(abs)
    }
  }
  walk(root, 0)
  return hits.sort()
}

function parseNumbering(text, source) {
  const found = []
  const re = /^###\s+((?:D|C|M)-\d+)\s+(.+)\nStatus:\s*(\S+)\nEWT:\s*(.+)\nText:\s*([\s\S]*?)(?=\n###\s+|\s*$)/gm
  for (const match of text.matchAll(re)) {
    if (citedAct(match[1]) !== match[1]) continue
    found.push({
      id: match[1],
      title: match[2].trim(),
      status: match[3].trim(),
      ewt: match[4].trim(),
      text: publicWords(match[5]),
      source,
    })
  }
  return found
}

function clauseOf(rule) {
  return {
    id: rule.id,
    title: rule.title,
    text: publicWords(rule.text),
  }
}

function actText(clauses) {
  if (clauses.length === 1) return clauses[0].text
  return clauses.map((clause) => `${clause.id}. ${clause.title}. ${clause.text}`).join('\n\n')
}

function blank(id) {
  const seriesKey = id[0]
  return {
    id,
    series: SERIES[seriesKey],
    number: Number(id.slice(2)),
    title: null,
    status: 'NOT_RECORDED',
    active: false,
    ewt: null,
    source: null,
    text: null,
    clauses: [],
    note: 'No sealed or in-force source names this act. Do not invent one.',
  }
}

function activate(seed, clauses = []) {
  const useClauses = clauses.length ? clauses : (seed.text ? [{ id: seed.id, title: seed.title, text: seed.text }] : [])
  return {
    id: seed.id,
    series: SERIES[seed.id[0]],
    number: Number(seed.id.slice(2)),
    title: seed.title,
    status: seed.status,
    active: true,
    ewt: seed.ewt,
    source: seed.source,
    text: actText(useClauses),
    clauses: useClauses,
    note: null,
  }
}

export function buildIndex(options = {}) {
  const root = options.root ?? repoRoot
  const rules = options.rules ?? RULES
  const opened = ['rules/rules.mjs']
  const customsText = readIf(root, 'docs/world/CUSTOMS.md')
  if (customsText != null) opened.push('docs/world/CUSTOMS.md')
  const locked = customsText?.match(/\*\*Locked:\*\*\s*(\d{4}-\d{2}-\d{2})/)
  const clockText = readIf(root, 'gatekeeper/CLOCK.md')
  if (clockText != null) opened.push('gatekeeper/CLOCK.md')
  const charterText = readIf(root, 'estates/charter/CHARTER_v9.md')
  if (charterText != null) opened.push('estates/charter/CHARTER_v9.md')
  const numbering = []
  for (const abs of findNumbering(root)) {
    const rel = relative(root, abs).split('\\').join('/')
    opened.push(rel)
    numbering.push(...parseNumbering(readFileSync(abs, 'utf8'), rel))
  }

  const byId = new Map()
  function fill(record) {
    if (!record || citedAct(record.id) !== record.id) return
    if (!ACTIVE.has(record.status)) return
    if (!byId.has(record.id)) byId.set(record.id, record)
  }

  const activeRules = []
  const notInForce = []
  for (const rule of rules) {
    const ewt = ewtFrom(rule.source)
    if (!ACTIVE.has(rule.status)) {
      notInForce.push({
        id: rule.id,
        title: rule.title,
        status: rule.status,
        active: false,
        ewt,
        source: 'rules/rules.mjs',
        note: 'Not in force. Do not apply this as a seal, and do not invent a different wording.',
      })
      continue
    }
    activeRules.push(rule)
    if (actOf(rule) === rule.id && citedAct(rule.id) === rule.id) {
      byId.set(rule.id, {
        id: rule.id,
        title: rule.title,
        status: rule.status,
        ewt,
        text: publicWords(rule.text),
        source: 'rules/rules.mjs',
      })
    }
  }

  const clauses = new Map()
  for (const rule of activeRules) {
    const actId = actOf(rule)
    if (!actId) continue
    if (!clauses.has(actId)) clauses.set(actId, [])
    clauses.get(actId).push(clauseOf(rule))
    if (!byId.has(actId)) {
      byId.set(actId, {
        id: actId,
        title: sourceTitle(rule.source),
        status: rule.status,
        ewt: ewtFrom(rule.source),
        text: null,
        source: 'rules/rules.mjs',
      })
    }
  }

  if (clockText) fill(clockAct(clockText))
  for (const record of customsActs(customsText, locked?.[1] ?? null)) fill(record)
  for (const record of charterGaps(charterText)) fill(record)
  for (const record of numbering) fill(record)

  const acts = []
  for (const seriesKey of ['D', 'C', 'M']) {
    for (let number = 1; number <= RANGES[seriesKey]; number += 1) {
      const id = `${seriesKey}-${number}`
      const seed = byId.get(id)
      if (!seed) {
        acts.push(blank(id))
        continue
      }
      const group = clauses.get(id) ?? []
      const same = group.filter((item) => item.id === id)
      const rest = group.filter((item) => item.id !== id)
      const ordered = same.length ? [...same, ...rest] : rest
      const record = activate(seed, ordered)
      if (ordered.length) {
        const statuses = activeRules.filter((rule) => ordered.some((item) => item.id === rule.id)).map((rule) => rule.status)
        if (statuses.length && statuses.every((status) => status === 'SEALED')) record.status = 'SEALED'
        else if (statuses.length) record.status = 'IN_FORCE'
      }
      const restated = rules.find((rule) => rule.act === id && rule.restatedActTitle)
      if (restated) record.title = restated.restatedActTitle
      acts.push(record)
    }
  }

  notInForce.sort((a, b) => a.id.localeCompare(b.id))
  return {
    name: 'Emberwild index of active acts',
    leaf: 0,
    ewt: 'EWT (Emberwild Time) is Pacific time for now.',
    activeMeans: ['SEALED', 'IN_FORCE'],
    compiledFrom: [...new Set(opened)],
    ranges: { D: `D-1..D-${RANGES.D}`, C: `C-1..C-${RANGES.C}`, M: `M-1..M-${RANGES.M}` },
    acts,
    notInForce,
  }
}

export function renderLlms(index) {
  const lines = [
    '# Emberwild active acts',
    'Leaf: 0',
    index.ewt,
    'This file is for a visiting SI. Read what is sealed or in force. NOT_RECORDED means there is no source. Do not invent that act. A superseded draft is not listed. Nothing here mints, opens the door, or moves a holding.',
    '',
  ]
  const headings = {
    decree: `## Decrees D-1..D-${RANGES.D}`,
    custom: `## Customs C-1..C-${RANGES.C}`,
    manner: `## Manners M-1..M-${RANGES.M}`,
  }
  let series = ''
  for (const act of index.acts) {
    if (act.series !== series) {
      series = act.series
      lines.push(headings[series], '')
    }
    if (!act.active) {
      lines.push(`- ${act.id} | NOT_RECORDED | Do not invent this act.`, '')
      continue
    }
    lines.push(`- ${act.id} | ${act.status} | ${act.ewt} | ${act.title}`)
    lines.push(act.text, '')
  }
  lines.push('## Where a rule sits', '')
  const seats = []
  for (const act of index.acts) {
    for (const clause of act.clauses) {
      if (clause.id !== act.id) seats.push(`- ${clause.id} → ${act.id}`)
    }
  }
  lines.push(seats.length ? seats.join('\n') : '- None.', '')
  lines.push('## Not in force', '')
  if (!index.notInForce.length) {
    lines.push('No rule on the list is APPROVED_NOT_PASSED. Do not revive a superseded draft.', '')
  } else {
    lines.push('These are not seals. Do not apply them.', '')
    for (const rule of index.notInForce) {
      lines.push(`- ${rule.id} | ${rule.status} | ${rule.ewt ?? 'no date'} | ${rule.title}`)
    }
    lines.push('')
  }
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderActHtml(index) {
  const rows = index.acts.map((act) => {
    const title = act.title ? escapeHtml(act.title) : 'Not recorded'
    const ewt = act.ewt ? escapeHtml(act.ewt) : '—'
    return `<tr id="act-${escapeHtml(act.id)}"><th scope="row">${escapeHtml(act.id)}</th><td>${title}</td><td>${escapeHtml(act.status)}</td><td>${ewt}</td></tr>`
  })
  const details = index.acts.filter((act) => act.active).map((act) => {
    const clauses = act.clauses.filter((clause) => clause.id !== act.id).map((clause) => `<li><strong>${escapeHtml(clause.id)}</strong> ${escapeHtml(clause.title)}. ${escapeHtml(clause.text)}</li>`).join('')
    const extra = clauses ? `<ul>${clauses}</ul>` : ''
    return `<details id="act-text-${escapeHtml(act.id)}"><summary>${escapeHtml(act.id)} ${escapeHtml(act.title)}</summary><p>${escapeHtml(act.text)}</p>${extra}<p class="source">${escapeHtml(act.status)} · ${escapeHtml(act.ewt)} · ${escapeHtml(act.source)}</p></details>`
  })
  const withheld = index.notInForce.length
    ? `<h3>Not in force</h3><ul>${index.notInForce.map((rule) => `<li>${escapeHtml(rule.id)} — ${escapeHtml(rule.title)} — ${escapeHtml(rule.status)}. Not a seal.</li>`).join('')}</ul>`
    : '<p>No rule on the list is waiting as an unpassed draft. A superseded draft is not revived here.</p>'
  return `<table><caption>Active acts, compiled from the rules list. Leaf 0.</caption><thead><tr><th scope="col">Act</th><th scope="col">Title</th><th scope="col">Status</th><th scope="col">EWT</th></tr></thead><tbody>${rows.join('')}</tbody></table>${details.join('')}${withheld}`
}

export function renderActMarkdown(index) {
  const lines = ['The Leaf stays at 0. A blank act is not recorded. Do not invent it.', '']
  for (const act of index.acts) {
    lines.push(`### ${act.id}${act.title ? ` ${act.title}` : ''}`)
    lines.push('')
    lines.push(`- Status: ${act.status}`)
    lines.push(`- EWT: ${act.ewt ?? '—'}`)
    if (act.source) lines.push(`- Source: ${act.source}`)
    lines.push('')
    lines.push(act.active ? act.text : act.note)
    lines.push('')
  }
  lines.push('### Not in force', '')
  if (!index.notInForce.length) lines.push('No rule on the list is APPROVED_NOT_PASSED.', '')
  else {
    for (const rule of index.notInForce) lines.push(`- ${rule.id} — ${rule.title} — ${rule.status}. Not a seal.`)
    lines.push('')
  }
  return `${lines.join('\n').trim()}\n`
}

export function spliceRegion(source, region) {
  const start = source.indexOf(START)
  const end = source.indexOf(END)
  if (start < 0 || end < 0 || end < start) throw new Error('The act region is missing.')
  return `${source.slice(0, start + START.length)}\n${region.trim()}\n${source.slice(end)}`
}

export function serializeIndex(index) {
  return `${JSON.stringify(index, null, 2)}\n`
}

export function writeIndex(options = {}) {
  const root = options.root ?? repoRoot
  const index = buildIndex(options)
  const book = join(root, 'welcome-book')
  writeFileSync(join(book, 'acts.json'), serializeIndex(index))
  writeFileSync(join(book, 'llms.txt'), renderLlms(index))
  const htmlPath = join(book, 'index.html')
  const mdPath = join(book, 'WELCOME_BOOK.md')
  writeFileSync(htmlPath, spliceRegion(readFileSync(htmlPath, 'utf8'), renderActHtml(index)))
  writeFileSync(mdPath, spliceRegion(readFileSync(mdPath, 'utf8'), renderActMarkdown(index)))
  return index
}

function isDirect() {
  const arg = process.argv[1]
  if (!arg) return false
  return import.meta.url === pathToFileURL(resolve(arg)).href
}

if (isDirect()) writeIndex()

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildChronicle } from '../chronicle-atlas/compile.mjs'
import { RULES, SITTING_B } from '../rules/rules.mjs'
import { buildIndex } from '../welcome-book/build-index.mjs'
import { ACTS } from './proposed/language.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PAGE = 'docs/council/RECORDS_TIMELINE.md'
const DRAFT_SOURCE = 'council/proposed/language.mjs'
const RULES_SOURCE = 'rules/rules.mjs'
const STANDING = {
  candidate: 'DECREE CANDIDATE',
  'first-wording': 'FIRST WORDING',
  'approved-not-passed': 'APPROVED_NOT_PASSED',
  'in-force': 'IN_FORCE',
  sealed: 'SEALED',
}
const OTHER_MILESTONES = {
  'v9-seal': { id: 'D-3', event: 'Revision seal' },
  'v9-item-6': { id: 'C-12', event: 'Seal' },
}
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0
const compareAct = (a = '', b = '') => compare(a[0], b[0]) || Number(a.slice(2)) - Number(b.slice(2))

// Only numbered public records; founding slots are outside this view.
function publicNumber(id) {
  const match = /^([DCM])-([1-9]\d*)$/.exec(id)
  return Boolean(match && (match[1] !== 'D' || Number(match[2]) > 2))
}

function location(path, text, literal) {
  const line = text.split('\n').findIndex((value) => value.includes(literal)) + 1
  if (!line) throw new Error(`Missing a timeline citation in ${path}.`)
  return { path, line }
}

function readSlates(root) {
  const directory = 'council/proposals'
  const slates = readdirSync(join(root, directory), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name))
    .sort((a, b) => compare(a.name, b.name))
  const rows = []
  for (const { name: day } of slates) {
    const path = `${directory}/${day}/SLATE.md`
    let text
    try { text = readFileSync(join(root, path), 'utf8') } catch (error) {
      if (error.code === 'ENOENT') continue
      throw error
    }
    const proposals = /^### ([DCM]-[1-9]\d*)\. (.+)\r?\n\s*\r?\nStatus: (PROPOSED AMENDMENT|PROPOSED)\b/gm
    for (const found of text.matchAll(proposals)) {
      if (!publicNumber(found[1])) continue
      rows.push({
        id: found[1], title: found[2].trim(), date: day, written: day, order: 0,
        status: found[3], event: 'Packet proposal', packet: true,
        source: { path, line: text.slice(0, found.index).split('\n').length },
      })
    }
  }
  return rows
}

function fromChronicle(line, act, event, status, note) {
  return {
    id: act.id, title: act.title, date: line.at.slice(0, 10), written: line.dateLabel,
    order: line.precision === 'day' ? 0 : Date.parse(line.at),
    event, status, source: line.source, note,
  }
}

export async function buildTimeline(root = ROOT) {
  const { bundle } = await buildChronicle(root)
  const kept = bundle.acts.filter((act) => act.onShelf && publicNumber(act.id))
  const byId = new Map(kept.map((act) => [act.id, act]))
  const index = buildIndex({ root }).acts.filter((act) => act.active && publicNumber(act.id))
  const rows = readSlates(root)

  for (const line of bundle.lines) {
    if (!line.at) continue
    const effects = (line.effects ?? []).filter((effect) => effect.kind === 'standing')
    for (const effect of effects) {
      for (const id of effect.acts) {
        const act = byId.get(id)
        if (!act) continue
        const earlyJudge = id === 'C-12' && line.id === 'customs-seal'
        rows.push(fromChronicle(line, act, earlyJudge ? 'Earlier proclamation record' : line.kind,
          earlyJudge ? 'UNVERIFIED' : line.tag ?? STANDING[effect.standing] ?? 'UNVERIFIED',
          earlyJudge ? 'The charter records the seal on a later date.' : null))
      }
    }
    // Include readings, charter revision and Judge seal carried separately from status transitions.
    const milestone = OTHER_MILESTONES[line.id]
    const ids = line.kind === 'reading' ? line.acts : line.amends ?? (milestone ? [milestone.id] : [])
    for (const id of ids) {
      if (byId.has(id) && !effects.some((effect) => effect.acts.includes(id))) {
        rows.push(fromChronicle(line, byId.get(id), milestone?.event ?? line.kind, line.tag ?? '—'))
      }
    }
  }

  const ruleText = readFileSync(join(root, RULES_SOURCE), 'utf8')
  for (const rule of RULES.filter((item) => item.act && byId.has(item.act))) {
    const date = rule.source.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]
    const sitting = rule.source === SITTING_B && bundle.lines.find((line) => line.id === 'd-12-seal')
    rows.push({
      id: rule.act, title: byId.get(rule.act).title, date,
      written: sitting?.dateLabel ?? date, order: sitting ? Date.parse(sitting.at) : 0,
      event: 'Amendment', status: rule.status,
      source: location(RULES_SOURCE, ruleText, `id: '${rule.id}'`),
    })
  }

  const draftText = readFileSync(join(root, DRAFT_SOURCE), 'utf8')
  for (const draft of Object.values(ACTS).filter((act) => act.status.startsWith('PROPOSED'))) {
    const id = publicNumber(draft.id) ? draft.id : null
    if (id && rows.some((row) => row.packet && row.id === id && row.title === draft.title)) continue
    const date = draft.numberingNote?.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]
    rows.push({
      id, title: draft.title, date, written: date, order: 0,
      event: date ? 'Prospective number noted' : 'Draft', status: draft.status, packet: true,
      source: location(DRAFT_SOURCE, draftText, `flag: '${draft.flag}'`),
    })
  }

  // An active record without a dated Chronicle event is still listed, without a guessed date.
  for (const act of index) {
    if (rows.some((row) => !row.packet && row.id === act.id && row.date)) continue
    rows.push({
      id: act.id, title: act.title, event: 'Active record', status: act.status,
      source: { path: act.source },
    })
  }

  return rows.sort((a, b) => compare(a.date ?? '9999', b.date ?? '9999')
    || (a.order ?? 0) - (b.order ?? 0)
    || compareAct(a.id ?? '', b.id ?? '')
    || (a.source.line ?? 0) - (b.source.line ?? 0))
}

const cell = (text) => String(text).replace(/[\r\n]+/g, ' ').replace(/[\\|<>&`*_[\]]/g, '\\$&')

export function renderTimeline(rows) {
  const lines = [
    '# Council records timeline',
    '',
    '<!-- Generated by council/records-timeline.mjs. -->',
    '',
    'DRAFT, PENDING 🪵. Public act metadata only. Each status describes that event, not necessarily the current standing.',
    'Packet labels and prospective numbers do not assign an act number. `—` means the source records an event without a status.',
    'Dates use Pacific time as recorded; date-only entries sort before times on the same day without implying an order.',
    '',
    'Regenerate: `node council/records-timeline.mjs`. Check without writing: `node council/records-timeline.mjs --check`.',
  ]
  for (const [heading, section] of [
    ['Dated records', rows.filter((row) => row.date)],
    ['Dates UNVERIFIED', rows.filter((row) => !row.date)],
  ]) {
    if (!section.length) continue
    lines.push('', `## ${heading}`, '',
      '| Date as recorded | Act or packet label | Title | Event | Recorded status | Source |',
      '| --- | --- | --- | --- | --- | --- |')
    for (const row of section) {
      const { path, line, lineEnd } = row.source
      const anchor = line ? `#L${line}${lineEnd > line ? `-L${lineEnd}` : ''}` : ''
      const link = `[${cell(basename(path))}${line ? `:${line}` : ''}](${posix.relative(posix.dirname(PAGE), path)}${anchor})`
      lines.push(`| ${cell(row.written ?? 'UNVERIFIED')} | ${cell(row.id ?? 'Unnumbered')}${row.packet && row.id ? ' (draft)' : ''} | ${cell(row.title)} | ${cell(row.event)} | ${cell(row.status)}${row.note ? ` — ${cell(row.note)}` : ''} | ${link} |`)
    }
  }
  return `${lines.join('\n')}\n`
}

async function main(args) {
  if (args.length && (args.length !== 1 || args[0] !== '--check')) {
    console.error('Usage: node council/records-timeline.mjs [--check]')
    return 2
  }
  const output = renderTimeline(await buildTimeline())
  const path = join(ROOT, PAGE)
  if (!args.length) writeFileSync(path, output)
  else if (readFileSync(path, 'utf8') !== output) {
    console.error(`${PAGE} is stale; run node council/records-timeline.mjs.`)
    return 1
  }
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code }).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

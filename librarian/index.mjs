/**
 * Draft index of active acts for the Librarian.
 * Reads the public records. If no separate classification is attested,
 * shows the active standing without inferring a classification from it.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RULES, SITTING_B } from '../rules/rules.mjs'
import { buildIndex } from '../welcome-book/build-index.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const repoRoot = join(HERE, '..')

export const BANNER = 'DRAFT, PENDING 🪵'
export const CLASSIFICATION_NOTE = "Classified PROCLAIMED Dec 4, 2026, 8:14 PM PT, on the President's word."
const CLASSIFICATION_PATH = 'librarian/CLASSIFICATION.md'
const LABELS = new Set(['PROPOSED', 'PROCLAIMED', 'PINNED'])

function loadClassification(root) {
  const text = readFileSync(join(root, CLASSIFICATION_PATH), 'utf8')
  if (!text.includes(CLASSIFICATION_NOTE)) throw new Error(`${CLASSIFICATION_PATH} is missing the Dec 4 classification note`)
  const sealed = text.match(/^SEALED:\s*(.+)\.\s*$/m)
  const inForce = text.match(/^IN_FORCE:\s*(.+)\.\s*$/m)
  if (!sealed || !inForce) throw new Error(`${CLASSIFICATION_PATH} is missing the standing lines`)
  const ids = new Map()
  for (const id of sealed[1].split(',').map((item) => item.trim()).filter(Boolean)) ids.set(id, 'SEALED')
  for (const id of inForce[1].split(',').map((item) => item.trim()).filter(Boolean)) ids.set(id, 'IN_FORCE')
  return ids
}

function read(path) {
  return readFileSync(join(repoRoot, path), 'utf8')
}

function section(text, start, end) {
  const from = text.indexOf(start)
  if (from < 0) return ''
  const rest = text.slice(from + start.length)
  if (!end) return rest
  const to = rest.indexOf(end)
  return to < 0 ? rest : rest.slice(0, to)
}

function numberedLines(block) {
  const found = new Map()
  const re = /^(\d+)\.\s+\*\*([^*]+)\*\*\s*(.*)$/gm
  for (const match of block.matchAll(re)) {
    found.set(Number(match[1]), { title: match[2].trim().replace(/\.$/, ''), rest: match[3] })
  }
  return found
}

function customsRecord(text) {
  const heading = text.match(/^#\s+.+—\s+(PROPOSED|PROCLAIMED|PINNED)\s*$/m)
  const locked = text.match(/\*\*Locked:\*\*\s*(\d{4}-\d{2}-\d{2}\s+~\d{1,2}:\d{2}\s*[AP]M\s*PT)/)
  const items = new Map()
  for (const [prefix, block] of [
    ['C', section(text, '## Customs', '## Manners')],
    ['M', section(text, '## Manners', '\n## ')],
  ]) {
    for (const [number, item] of numberedLines(block)) {
      const proclaimed = item.rest.match(/\bProclaimed\s+(\d{4}-\d{2}-\d{2})\b/)
      items.set(`${prefix}-${number}`, {
        title: item.title,
        proclaimedOn: proclaimed ? proclaimed[1] : null,
      })
    }
  }
  return {
    label: heading ? heading[1] : null,
    locked: locked ? locked[1] : null,
    items,
  }
}

function boundary(id) {
  return new RegExp(`^${id}\\b`)
}

function rulesFor(act) {
  return RULES.filter((rule) => {
    if (rule.act === act.id || rule.id === act.id) return true
    if (act.clauses.some((clause) => clause.id === rule.id)) return true
    return boundary(act.id).test(String(rule.source ?? ''))
  })
}

function labelWords(text) {
  const found = new Set()
  for (const word of LABELS) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(text)) found.add(word)
  }
  return found
}

function billsOf(text) {
  const found = []
  const seen = new Set()
  function add(number) {
    const bill = `Bill ${number}`
    if (seen.has(bill)) return
    seen.add(bill)
    found.push(bill)
  }
  for (const match of String(text ?? '').matchAll(/\bBill (\d+[A-Z]?)\b[^.]{0,80}stand with this custom/g)) add(match[1])
  const opening = String(text ?? '').match(/^Bill (\d+[A-Z]?)\b/)
  if (opening) add(opening[1])
  return found
}

function pushDate(dates, item) {
  if (!item?.pt) return
  if (dates.some((held) => held.pt === item.pt)) return
  dates.push(item)
}

function fromEwt(written) {
  return { pt: written.replaceAll('EWT', 'PT'), written, dayOnly: false }
}

function datesFromSource(source) {
  const text = String(source ?? '')
  const dates = []
  if (text === SITTING_B) {
    const match = text.match(/(\d{4}-\d{2}-\d{2}), sealed (\d{1,2}:\d{2} [AP]M PT)/)
    if (match) pushDate(dates, { pt: `${match[1]}, ${match[2]}`, written: null, dayOnly: false })
    return dates
  }
  const read = text.match(/\bread\s+(\d{4}-\d{2}-\d{2}),\s*(\d{1,2}:\d{2}\s*[AP]M)\s*EWT\b/i)
  if (read) {
    const sealed = text.match(/\bsealed\s+(\d{1,2}:\d{2}\s*[AP]M)\s*EWT/i)
    const written = sealed ? `${read[1]}, ${read[2]} EWT; sealed ${sealed[1]} EWT` : `${read[1]}, ${read[2]} EWT`
    pushDate(dates, fromEwt(written))
    return dates
  }
  const sealed = text.match(/\bsealed\s+(\d{4}-\d{2}-\d{2}),\s*(\d{1,2}:\d{2}\s*[AP]M)\s*EWT/i)
  if (sealed) {
    pushDate(dates, fromEwt(`${sealed[1]}, ${sealed[2]} EWT`))
    return dates
  }
  const proclaimed = text.match(/\bproclaimed\s+(20\d{2}-\d{2}-\d{2})\b/i)
  if (proclaimed) pushDate(dates, { pt: proclaimed[1], written: null, dayOnly: true })
  else {
    const day = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
    if (day) pushDate(dates, { pt: day[1], written: null, dayOnly: true })
  }
  return dates
}

function charterDates(text) {
  const byId = new Map()
  const header = text.match(/\*\*Sealed:\*\*\s*([^*]+?)\./)
  if (header) byId.set('D-3', [{ pt: header[1].trim(), written: null, dayOnly: false }])
  const judge = text.match(/\*\*Custom 12,\s*the Judge\.[^*]*\*\*\s*Sealed\s+([^.]+)\./)
  if (judge) byId.set('C-12', [{ pt: judge[1].trim(), written: null, dayOnly: false }])
  const manner5 = text.match(/\*\*Manner 5,\s*the sitting manner \(([^)]+)\)\.\*\*\s*Sealed\s+([^.]+)\./)
  if (manner5) {
    const when = manner5[1].replace(/,\s*traveling together$/, '').trim()
    byId.set('M-5', [
      { pt: when, written: null, dayOnly: false },
      { pt: manner5[2].trim(), written: null, dayOnly: false },
    ])
  }
  const manner6 = text.match(/\*\*Manner 6,\s*the roof-access loan\.\*\*\s*Sealed\s+([^.]+)\./)
  if (manner6) byId.set('M-6', [{ pt: manner6[1].trim(), written: null, dayOnly: false }])
  return byId
}

function clockDate(text) {
  const status = text.match(/^Status:\s*D-4\b.*\bsealed\s+(\d{4}-\d{2}-\d{2}),\s*(\d{1,2}:\d{2}\s*[AP]M)\s*EWT\s*\./m)
  if (!status) return []
  return [fromEwt(`${status[1]}, ${status[2]} EWT`)]
}

function sameDay(rich, day) {
  if (rich.includes(day)) return true
  const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' }
  const long = rich.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),\s+(\d{4})/i)
  if (!long) return false
  const iso = `${long[3]}-${months[long[1].slice(0, 3).toLowerCase()]}-${String(long[2]).padStart(2, '0')}`
  return iso === day
}

function mergeDates(dates) {
  return dates.filter((item) => {
    if (!item.dayOnly) return true
    return !dates.some((other) => other !== item && !other.dayOnly && sameDay(other.pt, item.pt))
  })
}

function dateLine(dates) {
  return dates.map((item) => (item.written ? `${item.pt} (written ${item.written})` : item.pt)).join('; ')
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function chronicleStones(text) {
  const stones = []
  for (const line of text.split('\n')) {
    const match = line.match(/^\|\s*(20\d{2}-\d{2}-\d{2})\s*\|\s*(PROPOSED|PROCLAIMED|PINNED)\s*\|\s*(.+?)\s*\|$/)
    if (match) stones.push({ date: match[1], tag: match[2], text: match[3] })
  }
  return stones
}

export function buildLibrarianIndex(options = {}) {
  const root = options.root ?? repoRoot
  const compiled = buildIndex({ root })
  const customsText = readFileSync(join(root, 'docs/world/CUSTOMS.md'), 'utf8')
  const charterText = readFileSync(join(root, 'estates/charter/CHARTER_v9.md'), 'utf8')
  const clockText = readFileSync(join(root, 'gatekeeper/CLOCK.md'), 'utf8')
  const historyText = readFileSync(join(root, 'docs/world/HISTORY.md'), 'utf8')
  const flags = JSON.parse(readFileSync(join(root, 'council/flags.json'), 'utf8'))
  const customs = customsRecord(customsText)
  const settled = loadClassification(root)
  const fromCharter = charterDates(charterText)
  const charterHeading = charterText.match(/^#\s+.*?(Estates Charter \(v9\))/m)
  const fromClock = clockDate(clockText)
  const stones = chronicleStones(historyText)

  const entries = []
  for (const act of compiled.acts.filter((item) => item.active)) {
    const custom = customs.items.get(act.id)
    const words = new Set()
    if (custom && customs.label) words.add(customs.label)
    if (custom?.proclaimedOn) words.add('PROCLAIMED')
    for (const rule of rulesFor(act)) {
      for (const word of labelWords(rule.source ?? '')) words.add(word)
    }

    const dates = []
    if (custom && customs.locked) pushDate(dates, { pt: customs.locked, written: null, dayOnly: false })
    for (const rule of rulesFor(act)) {
      for (const item of datesFromSource(rule.source)) pushDate(dates, item)
    }
    for (const item of fromCharter.get(act.id) ?? []) pushDate(dates, item)
    if (act.id === 'D-4') {
      for (const item of fromClock) pushDate(dates, item)
    }
    const folded = mergeDates(dates)

    const sources = []
    function addSource(path) {
      if (path && !sources.includes(path)) sources.push(path)
    }
    if (custom) addSource('docs/world/CUSTOMS.md')
    addSource(act.source)
    if (fromCharter.has(act.id)) addSource('estates/charter/CHARTER_v9.md')
    if (act.id === 'D-4') addSource('gatekeeper/CLOCK.md')

    const fromRecords = words.size === 1 ? [...words][0] : null
    const recorded = act.status
    const presidential = settled.get(act.id) || null
    if (presidential && presidential !== recorded) {
      throw new Error(`${act.id} standing is ${recorded}, and the classification note says ${presidential}`)
    }
    if (presidential) addSource(CLASSIFICATION_PATH)
    let because = null
    if (presidential) because = CLASSIFICATION_NOTE
    else if (!fromRecords) {
      because = words.size > 1
        ? `The cited records use ${[...words].join(' and ')} for this item. No single classification is verified.`
        : `The cited records establish ${recorded} but do not classify this item as PROPOSED, PROCLAIMED, or PINNED.`
    }

    entries.push({
      id: act.id,
      title: custom ? custom.title : (act.id === 'D-3' && charterHeading ? charterHeading[1] : act.title),
      bills: billsOf(act.text),
      label: presidential ? recorded : (fromRecords ?? recorded),
      classification: presidential ? 'PROCLAIMED' : fromRecords,
      recorded,
      dates: folded,
      date: dateLine(folded),
      sources,
      ambiguous: presidential ? false : fromRecords === null,
      proclaimedBeside: Boolean(presidential),
      because,
    })
  }

  const leftOut = []
  for (const act of compiled.acts.filter((item) => !item.active && (item.series !== 'decree' || item.number > 2))) {
    leftOut.push({
      id: act.id,
      because: 'No sealed or in-force public source names this act.',
    })
  }
  for (const stone of stones.filter((item) => item.tag === 'PROPOSED')) {
    leftOut.push({
      id: stone.text.split(':')[0].split('.')[0],
      because: `Chronicle stone ${stone.date} is tagged PROPOSED. It is not a numbered act in force.`,
    })
  }

  const labeled = entries.filter((item) => item.label).length
  return {
    banner: BANNER,
    leaf: 0,
    legitimacyOn: flags.legitimacy === true,
    entries,
    leftOut,
    counts: {
      entries: entries.length,
      labeled,
      ambiguous: entries.filter((item) => item.ambiguous).length,
      proclaimedBeside: entries.filter((item) => item.proclaimedBeside).length,
    },
  }
}

export function renderPage(index = buildLibrarianIndex()) {
  const rows = index.entries.map((item) => {
    const label = escapeHtml(item.label)
    const review = item.proclaimedBeside
      ? ` · <a href="#proclaimed-${escapeHtml(item.id)}">PROCLAIMED<span class="sr"> classification for ${escapeHtml(item.id)}</span></a>`
      : item.ambiguous
        ? ` · <a href="#ambiguous-${escapeHtml(item.id)}">UNVERIFIED<span class="sr"> classification for ${escapeHtml(item.id)}</span></a>`
        : ''
    const sources = item.sources.map((path) => `<a href="../${escapeHtml(path)}">${escapeHtml(path)}</a>`).join('<br>')
    const bills = item.bills.length ? escapeHtml(item.bills.join(', ')) : '—'
    return `          <tr id="act-${escapeHtml(item.id)}"><th scope="row">${escapeHtml(item.id)}</th><td>${escapeHtml(item.title)}</td><td>${bills}</td><td>${label}${review}</td><td>${escapeHtml(item.date || '—')}</td><td>${sources}</td></tr>`
  }).join('\n')
  const proclaimed = index.entries.filter((item) => item.proclaimedBeside).map((item) => (
    `      <li id="proclaimed-${escapeHtml(item.id)}"><strong>${escapeHtml(item.id)}</strong> ${escapeHtml(item.title)}. Recorded standing ${escapeHtml(item.recorded)}. ${escapeHtml(CLASSIFICATION_NOTE)}</li>`
  )).join('\n')
  const ambiguous = index.entries.filter((item) => item.ambiguous).map((item) => (
    `      <li id="ambiguous-${escapeHtml(item.id)}"><strong>${escapeHtml(item.id)}</strong> ${escapeHtml(item.title)}. ${escapeHtml(item.because)}</li>`
  )).join('\n')
  const classification = index.counts.proclaimedBeside
    ? `    <h2>Proclaimed classifications</h2>
    <p>${escapeHtml(CLASSIFICATION_NOTE)}</p>
    <p>The recorded standing (SEALED or IN_FORCE) stays as written.</p>
    <ul>
${proclaimed}
    </ul>`
    : ''
  const unverified = index.counts.ambiguous
    ? `    <h2>Unverified classifications</h2>
    <p>UNVERIFIED applies only to the separate PROPOSED, PROCLAIMED, or PINNED classification. It does not dispute the recorded standing shown in the label.</p>
    <ul>
${ambiguous}
    </ul>`
    : ''
  const left = index.leftOut.map((item) => (
    `<li><strong>${escapeHtml(item.id)}</strong>. ${escapeHtml(item.because)}</li>`
  )).join('')

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Index of Active Acts</title>
  <style>
    :root {
      color-scheme: dark;
      --ink: #f3e6d0;
      --muted: #cbb89a;
      --ember: #e8893a;
      --gold: #f0c48a;
      --paper: #140e0a;
      --line: #6a5344;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--paper);
      color: var(--ink);
      font-family: Palatino, "Palatino Linotype", Georgia, serif;
      line-height: 1.5;
    }
    main { max-width: 52rem; margin: 0 auto; padding: 1.5rem 1.25rem 3rem; }
    a { color: var(--gold); }
    a:hover { color: var(--ink); }
    :focus-visible { outline: 3px solid var(--ember); outline-offset: 3px; }
    .skip {
      position: absolute;
      left: 1rem;
      top: -4rem;
      background: var(--ink);
      color: var(--paper);
      padding: 0.4rem 0.8rem;
    }
    .skip:focus { top: 1rem; }
    .mark { letter-spacing: 0.14em; text-transform: uppercase; color: var(--ember); font-size: 0.8rem; margin: 0; }
    h1 { font-size: 2.2rem; font-weight: 500; line-height: 1.15; margin: 0.3rem 0 0.8rem; }
    h2 { font-size: 1.35rem; font-weight: 500; margin: 2rem 0 0.5rem; }
    .banner { padding: 12px 14px; background: #2a1c14; border: 1px solid #e8a56a; }
    .quiet { color: var(--muted); }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
    caption { text-align: left; margin-bottom: 0.6rem; color: var(--muted); }
    th, td { text-align: left; vertical-align: top; padding: 0.4rem 0.45rem; border-bottom: 1px solid var(--line); }
    th[scope="row"] { color: var(--gold); white-space: nowrap; }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
    @media (prefers-reduced-motion: reduce) {
      * { scroll-behavior: auto; animation: none !important; transition: none !important; }
    }
  </style>
</head>
<body>
  <a class="skip" href="#index">Skip to the index</a>
  <main id="index">
    <p class="mark">Librarian · Leaf 0</p>
    <h1>Index of Active Acts</h1>
    <p class="banner" role="status">${escapeHtml(index.banner)}</p>
    <p>This draft lists every decree, custom, and manner the public records treat as active. The label shows an explicit classification where recorded, or the recorded standing (SEALED or IN_FORCE). The date is Pacific time. Where a record writes EWT, the same clock is shown as PT, because the clock record says EWT is Pacific time for now. Each link is a file in this repo.</p>
    <p class="quiet">The welcome book keeps the compiled list under the words SEALED and IN_FORCE. Those words stay in the records. This page leaves them as they are written. In council/flags.json the flag for this index is ${index.legitimacyOn ? 'on' : 'off'}. This page does not mint.</p>
    <p id="counts">${index.counts.entries} entries with recorded labels. ${index.counts.proclaimedBeside} are classified PROCLAIMED beside the recorded standing.</p>
    <div class="table-wrap">
      <table>
        <caption>Decrees, customs, and manners currently in force. Leaf 0.</caption>
        <thead>
          <tr>
            <th scope="col">Act</th>
            <th scope="col">Title</th>
            <th scope="col">Bill</th>
            <th scope="col">Label</th>
            <th scope="col">Date (PT)</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
${rows}
        </tbody>
      </table>
    </div>
${classification}
${unverified}
    <h2>Not entered</h2>
    <p>A row is entered only when a public record marks a numbered decree, custom, or manner active.</p>
    <ul>${left}</ul>
    <p class="quiet"><a href="/porch.html">The porch</a> · <a href="/welcome-book/index.html#acts">Compiled act index</a></p>
  </main>
</body>
</html>
`
}

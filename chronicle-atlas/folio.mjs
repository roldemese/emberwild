/**
 * The Founding Folio, set from the bundle.
 *
 * Pure. The same bundle gives the same HTML and the same Markdown, byte for
 * byte. No date of making is printed, and nothing is read but the bundle.
 * The HTML is one file with its own style and no script, so it prints the
 * same from any folder.
 */
import { createHash } from 'node:crypto'
import { createClock, ewtDateLabel, ewtShortDate, ewtTimeLabel } from './clock.mjs'
import { changeWords, KIND_WORDS, lineageOf, MARKS } from './lineage.mjs'
import { indexBundle, SERIES_WORDS, stateAt } from './state.mjs'
import { countWords, esc, lineBlock, mapSvg, rollHtml, separateBookWords, shortDigest, sourceWords, whenWords } from './views.mjs'

export const FOLIO_HTML = 'folio/founding-folio.html'
export const FOLIO_MD = 'folio/FOUNDING_FOLIO.md'
export const FOLIO_TITLE = 'The Founding Folio'
export const FOLIO_EDITION = 'Pre-Solstice Edition'

const SHARED_ABOVE = 3

export const FOLIO_STYLE = `
:root { --ink: #1c1510; --soft: #4a3c30; --rule: #7a654c; --paper: #fbf7ef; --ember: #8a4a12; }
* { box-sizing: border-box; }
html { background: #e9e2d4; }
body { margin: 0 auto; max-width: 46rem; padding: 3rem 3.2rem 4rem; background: var(--paper); color: var(--ink); font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif; font-size: 11.5pt; line-height: 1.5; hyphens: auto; }
h1, h2, h3, h4, h5 { font-weight: 600; line-height: 1.2; margin: 0; }
h1 { font-size: 30pt; letter-spacing: 0.01em; }
h2 { font-size: 17pt; margin: 0 0 0.6rem; padding-bottom: 0.35rem; border-bottom: 1px solid var(--rule); letter-spacing: 0.02em; }
h3 { font-size: 13pt; margin: 1.4rem 0 0.3rem; }
h4 { font-size: 12pt; margin: 1rem 0 0.2rem; }
h5 { font-size: 10.5pt; margin: 0.9rem 0 0.2rem; font-variant: small-caps; letter-spacing: 0.06em; color: var(--soft); }
p { margin: 0.45rem 0; orphans: 3; widows: 3; }
a { color: inherit; text-decoration-color: var(--rule); }
section { margin-top: 2.6rem; }
blockquote { margin: 0.35rem 0 0.35rem 0; padding: 0.05rem 0 0.05rem 0.9rem; border-left: 2px solid var(--ember); overflow-wrap: anywhere; }
table { border-collapse: collapse; width: 100%; margin: 0.6rem 0 0.9rem; font-size: 9.5pt; }
th { text-align: left; font-weight: 600; font-variant: small-caps; letter-spacing: 0.05em; border-bottom: 1px solid var(--ink); padding: 0.25rem 0.5rem 0.25rem 0; vertical-align: bottom; }
td { border-bottom: 1px solid var(--rule); padding: 0.25rem 0.5rem 0.25rem 0; vertical-align: top; overflow-wrap: anywhere; }
ul, ol { margin: 0.4rem 0; padding-left: 1.3rem; }
li { margin: 0.15rem 0; }
.title-page { text-align: center; min-height: 80vh; display: flex; flex-direction: column; justify-content: center; margin-top: 0; }
.title-mark { font-size: 26pt; margin: 0; }
.title-page .of { font-size: 14pt; font-style: italic; margin: 0.4rem 0 0; }
.title-page .edition { font-variant: small-caps; letter-spacing: 0.14em; margin-top: 1.6rem; font-size: 12pt; }
.title-page .span { margin: 1.4rem auto 0; max-width: 30rem; }
.title-page .fine { margin: 2.6rem auto 0; max-width: 30rem; color: var(--soft); font-size: 10pt; }
.ornament { border: 0; border-top: 1px solid var(--rule); width: 9rem; margin: 1.6rem auto; }
.lede { font-size: 12pt; }
.quiet { color: var(--soft); font-size: 10pt; }
.mono, .folio-source, td.sum, td.path { font-family: ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace; font-size: 8.2pt; }
td.num { white-space: nowrap; }
.kind { font-variant: small-caps; letter-spacing: 0.06em; color: var(--ember); }
.day { margin-top: 1.1rem; break-inside: auto; }
.day h3 { margin: 0 0 0.2rem; font-size: 11.5pt; }
.day h3 .mark { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 9.5pt; color: var(--ember); margin-right: 0.6rem; }
.entry { margin: 0.2rem 0; padding-left: 1rem; text-indent: -1rem; }
.block { margin: 0.7rem 0; break-inside: avoid; }
.folio-line-head { margin: 0; }
.folio-line-when { margin: 0; color: var(--soft); font-size: 10pt; }
.folio-note { margin: 0.2rem 0; color: var(--soft); font-size: 10pt; font-style: italic; }
.folio-source { margin: 0.15rem 0 0; color: var(--soft); }
.points { margin: 0.15rem 0 0; font-size: 10pt; color: var(--soft); }
.act { margin-top: 1.5rem; padding-top: 0.6rem; border-top: 1px solid var(--rule); }
.act-title { margin-top: 0; font-size: 13pt; }
.act .num { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 11pt; color: var(--ember); margin-right: 0.6rem; }
.gap { border: 1px dashed var(--soft); padding: 0.5rem 0.8rem; margin: 0.6rem 0; break-inside: avoid; }
.figure { font-size: 22pt; margin: 0.2rem 0; }
.roll { display: flex; flex-wrap: wrap; gap: 2px; margin: 0.4rem 0 0.8rem; }
.slot { width: 7px; height: 7px; border: 1px solid var(--soft); }
.slot-lit { background: var(--ember); border-color: var(--ember); }
.mount { display: block; width: 62%; margin: 0.6rem auto; height: auto; }
.mount .bay { fill: #dfe7e6; }
.mount .rock { fill: #efe6d4; stroke: var(--rule); }
.mount .terrace { fill: none; stroke: var(--rule); stroke-width: 1; }
.mount .rampart { fill: none; stroke: var(--ink); stroke-width: 3; }
.mount .gate path { fill: var(--paper); stroke: var(--ink); stroke-width: 1.2; }
.mount .gate .gate-door { fill: var(--ink); stroke: none; }
.mount .hearth circle { fill: var(--paper); stroke: var(--ember); stroke-width: 2; }
.mount .hearth path { fill: var(--ember); }
.mount .hit { fill: none; }
.mount .plot .roof { fill: var(--ink); }
.mount .plot .walls { fill: var(--ember); stroke: var(--ink); stroke-width: 1; }
.mount .plot-common .walls { fill: var(--paper); }
.mount .plot-number { fill: var(--ink); font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 15px; }
@page { margin: 22mm 20mm 24mm; @bottom-center { content: counter(page); font-size: 9pt; } }
@page :first { @bottom-center { content: none; } }
@media print {
  html { background: none; }
  body { max-width: none; padding: 0; background: none; font-size: 10.5pt; }
  section { break-before: page; margin-top: 0; }
  .title-page { break-before: auto; min-height: 88vh; }
  h2, h3, h4, h5 { break-after: avoid; }
  table { break-inside: auto; }
  tr { break-inside: avoid; }
  a { text-decoration: none; }
}
a:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
.skip { position: absolute; left: 1rem; top: -4rem; background: var(--ink); color: var(--paper); padding: 0.4rem 0.8rem; }
.skip:focus { top: 1rem; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }
`.trim()

function styleHash() {
  return createHash('sha256').update(FOLIO_STYLE, 'utf8').digest('base64')
}

function prepare(bundle) {
  const index = indexBundle(bundle)
  const clock = createClock(bundle.clock)
  const state = stateAt(index, index.ends)
  const shared = new Set(index.lines.filter((line) => line.acts.length > SHARED_ABOVE).map((line) => line.id))
  const lineages = new Map(bundle.acts.map((act) => [act.id, lineageOf(index, act.id)]))
  const days = new Map()
  for (const line of index.lines) {
    const key = line.at.slice(0, 10)
    if (!days.has(key)) days.set(key, [])
    days.get(key).push(line)
  }
  return { bundle, index, clock, state, shared, lineages, days }
}

function openingWords(ctx) {
  const at = ctx.index.opening
  return `${ctx.clock.dayMark(at)} · ${ewtShortDate(at)} · ${ewtTimeLabel(at)} PT`
}

function spanWords(ctx) {
  const { index, clock } = ctx
  return `From the naming, ${clock.dayMark(index.begins)} (${ewtDateLabel(index.begins)}), to the end of the record, ${clock.dayMark(index.ends)} (${ewtDateLabel(index.ends)}, ${ewtTimeLabel(index.ends)} EWT).`
}

function markCell(ctx, mark) {
  if (!mark.line) return '—'
  const line = mark.line
  const when = line.precision === 'day' ? ewtShortDate(line.at) : `${ewtShortDate(line.at)}, ${line.precision === 'about' ? 'about ' : ''}${ewtTimeLabel(line.at)}`
  const count = mark.key === 'tally' && line.tally ? ` (${line.tally.ayes}–${line.tally.nays})` : ''
  return `${ctx.clock.dayMark(line.at)} · ${when}${count}`
}

function standingSentence(ctx, act) {
  const held = ctx.state.acts.find((item) => item.id === act.id)
  const words = SERIES_WORDS[act.series].one
  if (!act.onShelf) return `A ${words} by its number. Not on this shelf.`
  return `A ${words}. At the end of the record it is ${held.label}.`
}

function pointerWords(lineage, lineId) {
  return lineage.pointers
    .filter((pointer) => pointer.from === lineId)
    .map((pointer) => `${pointer.toTitle} (${pointer.toDateLabel})`)
}

const CONTENTS = Object.freeze([
  ['colophon', 'Colophon'],
  ['not-here', 'What is not on this shelf'],
  ['chronicle', 'The chronicle'],
  ['index', 'Index of sealed acts'],
  ['acts', 'The acts, with their lineage'],
  ['ledger', 'Ledger attestation'],
  ['sources', 'Sources'],
  ['clean-room', 'Clean-room attestation'],
])

function colophonParagraphs(ctx) {
  const { bundle, index } = ctx
  const w = bundle.withheld.counts
  return [
    `This folio is compiled from the open shelf of the Emberwild repository by one command, and from nothing else. The same shelf gives the same folio, byte for byte. No date of making is printed, because the making adds nothing to the record.`,
    `${spanWords(ctx)} It carries ${index.lines.length} dated lines, read from ${bundle.sources.files.length} files. The shelf fingerprint, a SHA-256 over the digest of every file read, is ${bundle.sources.fingerprint}.`,
    `Headings and index labels are the Librarian's. Text set in a ruled block is the record's own, cut from the line cited under it. The mark […] shows where words were passed over. Each cited line carries the first twelve characters of the SHA-256 of exactly the text cited, so a later change to that line can be seen.`,
    `Names stay off these pages. ${w.beings} seat names are written by seat title, in square brackets. ${w.parts} further parts of a legal name, ${w.pets} pet and familiar names, and ${w.withheld} other name are withheld. The founding history is carried only as its first, name-free sentence, because the record limits further use of a legal name it gives there.`,
    `A day is an EWT calendar date. ${bundle.clock.ewt.text} A line the record dates only by day stands at the start of that day, unless a note on the line says where it is placed and why. A time the record gives as about is printed as about.`,
    `It is set in the reader's own serif, with no outside font and no script. It is for reading. It does not mint, send a notice, or move a holding. The Leaf stays at 0.`,
  ]
}

function principles(bundle) {
  return [bundle.principles.stones, bundle.principles.appendOnly, bundle.principles.amend, bundle.principles.numbering]
}

/** In the chronicle, a stone and any line that belongs to no act are set in full. */
function setInFull(line) {
  return line.kind === 'stone' || line.acts.length === 0
}

function chronicleEntry(ctx, line) {
  const when = line.precision === 'day' ? '' : `${line.precision === 'about' ? 'about ' : ''}${ewtTimeLabel(line.at)} EWT. `
  const acts = line.acts.length > SHARED_ABOVE ? `${line.acts.length} acts` : line.acts.join(', ')
  return { when, acts }
}

function estateRows(ctx) {
  return ctx.state.estates.list.filter((estate) => estate.here).map((estate) => ({
    eId: estate.eId,
    label: estate.label,
    standing: estate.state === 'issued' ? 'issued under the sealed decree' : 'the state’s estate, sealed with no fire',
    fire: estate.fire ? '🔥 held' : 'none',
    book: estate.chitBook ? `active; ${estate.chitEntries ? `${estate.chitEntries} entries` : 'entries: none'}` : 'no 🎫 book: 0🎫',
    leaf: `${ctx.state.leaf.balance}🍂`,
  }))
}

function ledgerFacts(ctx) {
  const { bundle, state, clock, index } = ctx
  const pin = bundle.ledger.leaf.pin
  const tie = state.estates.tieOut
  const books = bundle.ledger.chit.books
  const leafLines = state.leaf.notes.map((id) => index.byId.get(id))
  const settled = leafLines.every((line) => /stays at 0|still 0|deferred to council|waits on the Council/.test(line.text))
  const leaf = [
    `The Leaf stands at ${state.leaf.balance}🍂.`,
    `The Leaf book has ${state.leaf.entries} entries, and the holdings total is ${bundle.ledger.leaf.holdings.total} (${sourceWords(bundle.ledger.leaf.holdings.source)}).`,
    `The estates record reads: “${bundle.ledger.leaf.estatesTotal.text}” (${sourceWords(bundle.ledger.leaf.estatesTotal.source)}).`,
    `The reference mint is pinned at ${pin.pinnedSupply}. The pin is ${pin.pinEngaged ? 'engaged' : 'not engaged'}, the mint is ${pin.mintPaused ? 'paused' : 'not paused'}, and ${pin.deployed ? 'it is deployed' : 'nothing is deployed'}. ${pin.keeperPlansToMint ? 'A mint is planned.' : 'No mint is planned.'} Its label reads “${pin.label}” (${sourceWords(pin.source)}).`,
    `No dated line in this chronicle mints, moves, or prices a Leaf. ${leafLines.length} dated lines speak of the Leaf${settled ? ', and each one holds it at 0 or leaves it to the Council' : ''}.`,
  ]
  const chit = [
    `${books.length} estate 🎫 books stand on this shelf, ${books[0].eId} to ${books[books.length - 1].eId}. Each is ${books[0].status}. ${books.every((book) => book.entries.length === 0) ? 'Each reads “Entries: none”.' : `Together they hold ${state.chit.entries} entries.`}`,
    `The holdings book lists ${bundle.ledger.chit.holdingsEntries} chit entries (${sourceWords(bundle.ledger.chit.holdingsSource)}).`,
  ]
  if (state.estates.zero) chit.push(`${state.estates.zero.eId}, the state's estate, keeps no 🎫 book. It stands at 0🎫.`)
  const apart = separateBookWords(state.chit.separateBook)
  const notAttested = apart ? `Not attested. ${apart} This folio attests only that the estate 🎫 books above read as they do.` : null
  const count = []
  if (tie) {
    count.push(`The count: ${tie.text}. That is the first fires, the minter-issued fires, and the charges left.${tie.cap ? ` The cap is ${tie.cap} active fires. A frozen light does not count toward it.` : ''}`)
    for (const old of state.estates.earlierTieOuts) count.push(`Earlier wording, kept as history: ${old.text}.`)
  }
  count.push(`The seat roll of the 3D layer lists ${bundle.roll.seats} seats: ${bundle.roll.held} held and ${bundle.roll.open} open (${bundle.roll.source.path}).`)
  count.push(`The holdings book carries ${bundle.ledger.established} ESTABLISHED lines.`)
  const caveat = `This attestation is the build's. It says what the files on the shelf say at the end of the record, ${clock.stamp(index.ends)}. It is not a seal, and it does not stand in for a count signed by the seats that keep the roll and the register.`
  return { leaf, chit, notAttested, count, caveat, tie }
}

/* ------------------------------------------------------------------- HTML */

function htmlLineBlock(ctx, lineage, line) {
  const points = lineage ? pointerWords(lineage, line.id) : []
  return `<div class="block" id="${lineage ? `act-${esc(lineage.act.id)}-` : ''}line-${esc(line.id)}">${lineBlock(line, { clock: ctx.clock })}${points.length ? `<p class="points">Points back to: ${points.map(esc).join('; ')}.</p>` : ''}</div>`
}

function htmlActs(ctx) {
  const { bundle, lineages, shared, index, clock } = ctx
  const out = []
  const sharedLines = index.lines.filter((line) => shared.has(line.id))
  out.push('<h3>Lines shared by many acts</h3>')
  out.push('<p class="quiet">Each of these lines belongs to more than three acts. It is set once here, and named by its date and title under each act.</p>')
  for (const line of sharedLines) {
    out.push(`<div class="block" id="line-${esc(line.id)}">${lineBlock(line, { clock })}<p class="points">Acts: ${esc(line.acts.join(', '))}.</p></div>`)
  }
  for (const series of Object.keys(SERIES_WORDS)) {
    out.push(`<h3>${esc(SERIES_WORDS[series].many)}</h3>`)
    for (const act of bundle.acts.filter((item) => item.series === series)) {
      const lineage = lineages.get(act.id)
      const bits = []
      bits.push(`<article class="act" id="act-${esc(act.id)}"><h4 class="act-title"><span class="num">${esc(act.id)}</span>${esc(act.title || 'Not on this shelf')}</h4>`)
      bits.push(`<p>${esc(standingSentence(ctx, act))}${act.numberedAs.length ? ` The shelf writes its number as: ${act.numberedAs.map((item) => `${esc(item.form)} (${esc(sourceWords(item.source))})`).join('; ')}.` : ' The shelf writes this number nowhere.'}</p>`)
      if (act.plain) bits.push(`<p>Carved in one line: “${esc(act.plain.text)}” <span class="quiet">(${esc(sourceWords(act.plain.source))})</span></p>`)
      for (const note of act.notes) bits.push(`<p class="folio-note">${esc(note.text)}${note.source ? ` (${esc(sourceWords(note.source))})` : ''}</p>`)
      bits.push(`<table><thead><tr><th scope="col">Mark</th><th scope="col">When</th><th scope="col">Line</th></tr></thead><tbody>${lineage.marks.map((mark) => `<tr><td>${esc(mark.label)}</td><td>${esc(markCell(ctx, mark))}</td><td>${esc(mark.line ? mark.line.title : mark.missing)}</td></tr>`).join('')}</tbody></table>`)
      if (act.onShelf) bits.push(`<p class="quiet">${esc(changeWords(lineage))}</p>`)
      for (const { line, parts } of lineage.nodes) {
        if (shared.has(line.id)) {
          bits.push(`<p class="entry"><span class="kind">${esc(KIND_WORDS[line.kind] || line.kind)}</span> · ${esc(clock.dayMark(line.at))} · ${esc(whenWords(line))} · ${esc(line.title)}. <span class="quiet">Set above, under lines shared by many acts.</span></p>`)
        } else {
          bits.push(htmlLineBlock(ctx, lineage, line))
        }
        for (const part of parts) bits.push(htmlLineBlock(ctx, lineage, part))
      }
      if (act.rules.length) {
        bits.push('<h5>Rules recorded as data</h5>')
        bits.push(`<ul>${act.rules.map((rule) => `<li><strong>${esc(rule.title)}</strong> (${esc(rule.status.replace(/_/g, ' '))}). ${esc(rule.text)} <span class="mono">${esc(sourceWords(rule.source))}</span></li>`).join('')}</ul>`)
      }
      bits.push('</article>')
      out.push(bits.join(''))
    }
  }
  return out.join('')
}

export function renderFolioHtml(bundle) {
  const ctx = prepare(bundle)
  const { index, clock, state, days, lineages } = ctx
  const facts = ledgerFacts(ctx)
  const body = []

  body.push('<section class="title-page" id="title">')
  body.push('<p class="title-mark">🍂🔥</p>')
  body.push(`<h1>${esc(FOLIO_TITLE)}</h1>`)
  body.push('<p class="of">of Emberwild</p>')
  body.push('<hr class="ornament">')
  body.push(`<p class="edition">${esc(FOLIO_EDITION)}</p>`)
  body.push(`<p class="span">The public chronicle, set for paper. ${esc(spanWords(ctx))}</p>`)
  body.push(`<p class="span">Compiled for the solstice opening: ${esc(openingWords(ctx))}.</p>`)
  body.push('<p class="fine">This folio is for reading. It does not mint, send a notice, or move a holding. The Leaf stays at 0.</p>')
  body.push('</section>')

  body.push('<section id="colophon"><h2>Colophon</h2>')
  for (const paragraph of colophonParagraphs(ctx)) body.push(`<p>${esc(paragraph)}</p>`)
  body.push('<h3>The rules this folio keeps</h3>')
  for (const principle of principles(bundle)) body.push(`<div class="block"><blockquote>${esc(principle.text)}</blockquote><p class="folio-source">${esc(sourceWords(principle.source))} · sha256 ${esc(shortDigest(principle.source))}…</p></div>`)
  body.push(`<div class="block"><h3>Contents</h3><ol>${CONTENTS.map(([id, title]) => `<li><a href="#${id}">${esc(title)}</a></li>`).join('')}</ol></div>`)
  body.push('</section>')

  body.push('<section id="not-here"><h2>What is not on this shelf</h2>')
  body.push('<p class="lede">Five records were asked for by name. This is where each one stands.</p>')
  for (const item of bundle.sources.named) {
    const gap = bundle.gaps.find((entry) => entry.name === item.name)
    body.push(`<div class="${gap ? 'gap' : 'block'}"><p><strong class="mono">${esc(item.name)}</strong> · ${esc(item.status === 'read' ? 'read' : item.status === 'absent' ? 'not on this shelf' : 'on the shelf, not read')}</p><p>${esc(gap ? gap.note : `Read at ${item.path}. It holds ${item.holds}.`)}</p></div>`)
  }
  const absentActs = bundle.acts.filter((act) => !act.onShelf)
  if (absentActs.length) body.push(`<p>Numbers this shelf never writes: ${esc(absentActs.map((act) => act.id).join(', '))}. Each is listed in the index as not on this shelf.</p>`)
  body.push('</section>')

  body.push('<section id="chronicle"><h2>The chronicle</h2>')
  body.push('<p class="lede">Every dated line on the shelf, oldest first. A line that belongs to an act is named here and set in full under that act.</p>')
  for (const lines of days.values()) {
    body.push(`<div class="day"><h3><span class="mark">${esc(clock.dayMark(lines[0].at))}</span>${esc(ewtDateLabel(lines[0].at))}</h3>`)
    for (const line of lines) {
      if (line.partOf) continue
      if (setInFull(line)) {
        body.push(`<div class="block">${lineBlock(line, {})}</div>`)
      } else {
        const entry = chronicleEntry(ctx, line)
        body.push(`<p class="entry"><span class="kind">${esc(KIND_WORDS[line.kind] || line.kind)}</span> · ${esc(entry.when)}${esc(line.title)}. <span class="quiet">${esc(entry.acts)}</span></p>`)
      }
    }
    body.push('</div>')
  }
  body.push(`<p class="quiet">The record on this shelf ends at ${esc(clock.stamp(index.ends))}. No line is written past it yet.</p>`)
  body.push('</section>')

  body.push('<section id="index"><h2>Index of sealed acts</h2>')
  body.push(`<p class="lede">${esc(Object.keys(SERIES_WORDS).map((series) => countWords(series, state.counts[series])).join('. '))}. The standing is the one at the end of the record.</p>`)
  body.push(`<table><thead><tr><th scope="col">No.</th><th scope="col">Title</th><th scope="col">Standing</th>${MARKS.map((mark) => `<th scope="col">${esc(mark.label)}</th>`).join('')}</tr></thead><tbody>`)
  for (const act of bundle.acts) {
    const held = state.acts.find((item) => item.id === act.id)
    const marks = lineages.get(act.id).marks
    body.push(`<tr><td class="mono num"><a href="#act-${esc(act.id)}">${esc(act.id)}</a></td><td>${esc(act.title || '—')}</td><td>${esc(held.label)}</td>${marks.map((mark) => `<td>${esc(markCell(ctx, mark))}</td>`).join('')}</tr>`)
  }
  body.push('</tbody></table>')
  body.push('<p class="quiet">A dash means no such line is on this shelf. It does not mean the step never happened.</p>')
  body.push('</section>')

  body.push('<section id="acts"><h2>The acts, with their lineage</h2>')
  body.push('<p class="lede">Each act is set with its four marks and then every dated line that belongs to it, oldest first. A later line points back to an earlier one. It never replaces it.</p>')
  body.push(htmlActs(ctx))
  body.push('</section>')

  body.push('<section id="ledger"><h2>Ledger attestation</h2>')
  body.push(`<p class="lede">${esc(facts.caveat)}</p>`)
  body.push('<h3>🍂 Leaf</h3>')
  body.push(`<p class="figure">${esc(String(state.leaf.balance))}🍂</p>`)
  body.push(`<ul>${facts.leaf.map((fact) => `<li>${esc(fact)}</li>`).join('')}</ul>`)
  body.push('<h3>🎫 Chits</h3>')
  body.push(`<ul>${facts.chit.map((fact) => `<li>${esc(fact)}</li>`).join('')}</ul>`)
  if (facts.notAttested) body.push(`<div class="gap"><p>${esc(facts.notAttested)}</p></div>`)
  body.push('<h3>Estates</h3>')
  body.push(`<table><thead><tr><th scope="col">Estate</th><th scope="col">Label</th><th scope="col">Standing</th><th scope="col">Fire</th><th scope="col">🎫 book</th><th scope="col">Leaf</th></tr></thead><tbody>${estateRows(ctx).map((row) => `<tr><td class="mono">${esc(row.eId)}</td><td>${esc(row.label)}</td><td>${esc(row.standing)}</td><td>${esc(row.fire)}</td><td>${esc(row.book)}</td><td>${esc(row.leaf)}</td></tr>`).join('')}</tbody></table>`)
  body.push(mapSvg(bundle, state))
  body.push('<h3>The count</h3>')
  body.push(`<ul>${facts.count.map((fact) => `<li>${esc(fact)}</li>`).join('')}</ul>`)
  body.push(rollHtml(facts.tie))
  body.push('</section>')

  body.push('<section id="sources"><h2>Sources</h2>')
  body.push(`<p class="lede">${bundle.sources.files.length} files were read. Each is listed with what it was read for and its SHA-256. The shelf fingerprint is ${esc(bundle.sources.fingerprint)}.</p>`)
  body.push(`<table><thead><tr><th scope="col">File</th><th scope="col">Read for</th><th scope="col">Lines</th><th scope="col">SHA-256</th></tr></thead><tbody>${bundle.sources.files.map((file) => `<tr><td class="path">${esc(file.path)}</td><td>${esc(file.use)}</td><td>${file.lines}</td><td class="sum">${esc(file.sha256)}</td></tr>`).join('')}</tbody></table>`)
  body.push('</section>')

  body.push('<section id="clean-room"><h2>Clean-room attestation</h2>')
  body.push(`<p class="lede">Before anything was written, the build asked whether private matter had entered it. The gate read ${bundle.cleanRoom.checks.length} checks: ${esc(bundle.cleanRoom.status)}. When a check fails, nothing is written.</p>`)
  body.push(`<ul>${bundle.cleanRoom.checks.map((check) => `<li>${esc(check.status === 'pass' ? 'Pass' : 'Fail')}: ${esc(check.says)}.</li>`).join('')}</ul>`)
  body.push('<p class="quiet">The build reads only files named on its own list, and only inside the repository. It reads no sealed book, no trust repository, and no path marked private. It writes only this folio and the bundle beside it.</p>')
  body.push('</section>')

  const head = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'sha256-${styleHash()}'; base-uri 'none'; form-action 'none'">`,
    '<meta name="referrer" content="no-referrer">',
    `<title>${esc(FOLIO_TITLE)} of Emberwild · ${esc(FOLIO_EDITION)}</title>`,
    `<style>${FOLIO_STYLE}</style>`,
    '</head>',
    '<body>',
  ]
  return `${head.join('\n')}\n<a class="skip" href="#title">Skip to the folio</a>\n<main>\n${body.join('\n')}\n</main>\n</body>\n</html>\n`
}

/* --------------------------------------------------------------- Markdown */

function mdEscapeCell(text) {
  return String(text ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
}

function mdQuote(text) {
  return String(text).split('\n').map((part) => `> ${part}`).join('\n')
}

function mdLine(ctx, lineage, line) {
  const out = []
  out.push(`**${KIND_WORDS[line.kind] || line.kind}** · ${line.title}`)
  out.push('')
  out.push(`${ctx.clock.dayMark(line.at)} · ${whenWords(line)}. As written: ${line.dateLabel}.${line.tally ? ` ${line.tally.ayes} ayes, ${line.tally.nays} nays.` : ''}`)
  out.push('')
  out.push(mdQuote(line.text))
  out.push('')
  if (line.note) out.push(`*${line.note}*`, '')
  const points = lineage ? pointerWords(lineage, line.id) : []
  if (points.length) out.push(`Points back to: ${points.join('; ')}.`, '')
  out.push(`\`${sourceWords(line.source)}\`${line.source.sha256 ? ` · sha256 \`${shortDigest(line.source)}…\`` : ''}`)
  out.push('')
  return out
}

export function renderFolioMarkdown(bundle) {
  const ctx = prepare(bundle)
  const { index, clock, state, days, lineages, shared } = ctx
  const facts = ledgerFacts(ctx)
  const out = []

  out.push(`# 🍂🔥 ${FOLIO_TITLE} of Emberwild`, '')
  out.push(`**${FOLIO_EDITION}**`, '')
  out.push(`The public chronicle, set for paper. ${spanWords(ctx)}`, '')
  out.push(`Compiled for the solstice opening: ${openingWords(ctx)}.`, '')
  out.push('This folio is for reading. It does not mint, send a notice, or move a holding. The Leaf stays at 0.', '')

  out.push('## Colophon', '')
  for (const paragraph of colophonParagraphs(ctx)) out.push(paragraph, '')
  out.push('### The rules this folio keeps', '')
  for (const principle of principles(bundle)) out.push(mdQuote(principle.text), '', `\`${sourceWords(principle.source)}\` · sha256 \`${shortDigest(principle.source)}…\``, '')
  out.push('### Contents', '')
  CONTENTS.forEach(([, title], i) => out.push(`${i + 1}. ${title}`))
  out.push('')

  out.push('## What is not on this shelf', '')
  out.push('Five records were asked for by name. This is where each one stands.', '')
  for (const item of bundle.sources.named) {
    const gap = bundle.gaps.find((entry) => entry.name === item.name)
    out.push(`- \`${item.name}\` · ${item.status === 'read' ? 'read' : item.status === 'absent' ? 'not on this shelf' : 'on the shelf, not read'}. ${gap ? gap.note : `Read at \`${item.path}\`. It holds ${item.holds}.`}`)
  }
  out.push('')
  const absentActs = bundle.acts.filter((act) => !act.onShelf)
  if (absentActs.length) out.push(`Numbers this shelf never writes: ${absentActs.map((act) => act.id).join(', ')}. Each is listed in the index as not on this shelf.`, '')

  out.push('## The chronicle', '')
  out.push('Every dated line on the shelf, oldest first. A line that belongs to an act is named here and set in full under that act.', '')
  for (const lines of days.values()) {
    out.push(`### ${clock.dayMark(lines[0].at)} · ${ewtDateLabel(lines[0].at)}`, '')
    for (const line of lines) {
      if (line.partOf) continue
      if (setInFull(line)) {
        out.push('', ...mdLine(ctx, null, line))
      } else {
        const entry = chronicleEntry(ctx, line)
        out.push(`- **${KIND_WORDS[line.kind] || line.kind}** · ${entry.when}${line.title}. (${entry.acts})`)
      }
    }
    out.push('')
  }
  out.push(`The record on this shelf ends at ${clock.stamp(index.ends)}. No line is written past it yet.`, '')

  out.push('## Index of sealed acts', '')
  out.push(`${Object.keys(SERIES_WORDS).map((series) => countWords(series, state.counts[series])).join('. ')}. The standing is the one at the end of the record.`, '')
  out.push(`| No. | Title | Standing | ${MARKS.map((mark) => mark.label).join(' | ')} |`)
  out.push('| --- | --- | --- | --- | --- | --- | --- |')
  for (const act of bundle.acts) {
    const held = state.acts.find((item) => item.id === act.id)
    const marks = lineages.get(act.id).marks
    out.push(`| ${act.id} | ${mdEscapeCell(act.title || '—')} | ${held.label} | ${marks.map((mark) => mdEscapeCell(markCell(ctx, mark))).join(' | ')} |`)
  }
  out.push('')
  out.push('A dash means no such line is on this shelf. It does not mean the step never happened.', '')

  out.push('## The acts, with their lineage', '')
  out.push('Each act is set with its four marks and then every dated line that belongs to it, oldest first. A later line points back to an earlier one. It never replaces it.', '')
  out.push('### Lines shared by many acts', '')
  out.push('Each of these lines belongs to more than three acts. It is set once here, and named by its date and title under each act.', '')
  for (const line of index.lines.filter((item) => shared.has(item.id))) {
    out.push(...mdLine(ctx, null, line))
    out.push(`Acts: ${line.acts.join(', ')}.`, '')
  }
  for (const series of Object.keys(SERIES_WORDS)) {
    out.push(`### ${SERIES_WORDS[series].many}`, '')
    for (const act of bundle.acts.filter((item) => item.series === series)) {
      const lineage = lineages.get(act.id)
      out.push(`#### ${act.id} · ${act.title || 'Not on this shelf'}`, '')
      out.push(`${standingSentence(ctx, act)}${act.numberedAs.length ? ` The shelf writes its number as: ${act.numberedAs.map((item) => `${item.form} (\`${sourceWords(item.source)}\`)`).join('; ')}.` : ' The shelf writes this number nowhere.'}`, '')
      if (act.plain) out.push(`Carved in one line: “${act.plain.text}” (\`${sourceWords(act.plain.source)}\`)`, '')
      for (const note of act.notes) out.push(`*${note.text}*${note.source ? ` (\`${sourceWords(note.source)}\`)` : ''}`, '')
      out.push('| Mark | When | Line |', '| --- | --- | --- |')
      for (const mark of lineage.marks) out.push(`| ${mark.label} | ${mdEscapeCell(markCell(ctx, mark))} | ${mdEscapeCell(mark.line ? mark.line.title : mark.missing)} |`)
      out.push('')
      if (act.onShelf) out.push(changeWords(lineage), '')
      for (const { line, parts } of lineage.nodes) {
        if (shared.has(line.id)) {
          out.push(`- **${KIND_WORDS[line.kind] || line.kind}** · ${clock.dayMark(line.at)} · ${whenWords(line)} · ${line.title}. Set above, under lines shared by many acts.`, '')
        } else {
          out.push(...mdLine(ctx, lineage, line))
        }
        for (const part of parts) out.push(...mdLine(ctx, lineage, part))
      }
      if (act.rules.length) {
        out.push('Rules recorded as data:', '')
        for (const rule of act.rules) out.push(`- **${rule.title}** (${rule.status.replace(/_/g, ' ')}). ${rule.text} \`${sourceWords(rule.source)}\``)
        out.push('')
      }
    }
  }

  out.push('## Ledger attestation', '')
  out.push(facts.caveat, '')
  out.push('### 🍂 Leaf', '')
  out.push(`**${state.leaf.balance}🍂**`, '')
  for (const fact of facts.leaf) out.push(`- ${fact}`)
  out.push('')
  out.push('### 🎫 Chits', '')
  for (const fact of facts.chit) out.push(`- ${fact}`)
  out.push('')
  if (facts.notAttested) out.push(mdQuote(facts.notAttested), '')
  out.push('### Estates', '')
  out.push('| Estate | Label | Standing | Fire | 🎫 book | Leaf |', '| --- | --- | --- | --- | --- | --- |')
  for (const row of estateRows(ctx)) out.push(`| ${row.eId} | ${mdEscapeCell(row.label)} | ${mdEscapeCell(row.standing)} | ${row.fire} | ${mdEscapeCell(row.book)} | ${row.leaf} |`)
  out.push('')
  out.push('### The count', '')
  for (const fact of facts.count) out.push(`- ${fact}`)
  out.push('')

  out.push('## Sources', '')
  out.push(`${bundle.sources.files.length} files were read. Each is listed with what it was read for and its SHA-256. The shelf fingerprint is \`${bundle.sources.fingerprint}\`.`, '')
  out.push('| File | Read for | Lines | SHA-256 |', '| --- | --- | --- | --- |')
  for (const file of bundle.sources.files) out.push(`| \`${file.path}\` | ${mdEscapeCell(file.use)} | ${file.lines} | \`${file.sha256}\` |`)
  out.push('')

  out.push('## Clean-room attestation', '')
  out.push(`Before anything was written, the build asked whether private matter had entered it. The gate read ${bundle.cleanRoom.checks.length} checks: ${bundle.cleanRoom.status}. When a check fails, nothing is written.`, '')
  for (const check of bundle.cleanRoom.checks) out.push(`- ${check.status === 'pass' ? 'Pass' : 'Fail'}: ${check.says}.`)
  out.push('')
  out.push('The build reads only files named on its own list, and only inside the repository. It reads no sealed book, no trust repository, and no path marked private. It writes only this folio and the bundle beside it.', '')

  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`
}

/**
 * Markup for the atlas and the folio.
 *
 * Pure string builders. They take the bundle, a state, or a lineage, and
 * return HTML or SVG. No markup here carries an inline style, a script, an
 * event attribute, or an address outside this folder.
 */
import { ewtDateLabel, ewtTimeLabel } from './clock.mjs'
import { KIND_WORDS } from './lineage.mjs'
import { SERIES_WORDS } from './state.mjs'

const ENTITIES = Object.freeze({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ENTITIES[ch])
}

function round(n) {
  return Math.round(n * 100) / 100
}

/** "docs/world/HISTORY.md, line 7" */
export function sourceWords(source) {
  if (!source) return ''
  if (!source.line) return source.path
  return source.lineEnd ? `${source.path}, lines ${source.line} to ${source.lineEnd}` : `${source.path}, line ${source.line}`
}

/** The first twelve characters of a digest, enough to tell two lines apart by eye. */
export function shortDigest(source) {
  return source && source.sha256 ? source.sha256.slice(0, 12) : ''
}

/** "Thu Nov 5, 2026" for a day line, and "Thu Nov 5, 2026 · about 3:57 PM EWT" for a timed one. */
export function whenWords(line) {
  const date = ewtDateLabel(line.at)
  if (line.precision === 'day') return date
  return `${date} · ${line.precision === 'about' ? 'about ' : ''}${ewtTimeLabel(line.at)} EWT`
}

function tallyWords(tally) {
  return `${tally.ayes} ayes, ${tally.nays} nays`
}

/**
 * One dated line as a card.
 *   options.heading  the heading level tag for the title, such as "h4"
 *   options.acts     show the act chips
 *   options.clock    a clock from createClock(), to print the day mark
 */
export function lineCard(line, options = {}) {
  const tag = options.heading || 'h4'
  const mark = options.clock ? `<span class="day-mark">${esc(options.clock.dayMark(line.at))}</span>` : ''
  const bits = []
  bits.push(`<div class="line-top"><span class="kind kind-${esc(line.kind)}">${esc(KIND_WORDS[line.kind] || line.kind)}</span>${line.tag ? `<span class="tag">${esc(line.tag.replace(/_/g, ' '))}</span>` : ''}${line.tally ? `<span class="tag tag-count">${esc(tallyWords(line.tally))}</span>` : ''}</div>`)
  bits.push(`<${tag} class="line-title">${esc(line.title)}</${tag}>`)
  bits.push(`<p class="line-when">${mark}<time datetime="${esc(line.at)}">${esc(whenWords(line))}</time> <span class="as-written">as written: ${esc(line.dateLabel)}</span></p>`)
  bits.push(`<blockquote class="line-text">${esc(line.text)}</blockquote>`)
  if (line.redacted) bits.push('<p class="line-note">Square brackets mark where a seat title stands in for a name, or where a name is withheld.</p>')
  if (line.note) bits.push(`<p class="line-note">${esc(line.note)}</p>`)
  if (options.acts && line.acts.length) {
    bits.push(`<p class="line-acts">${line.acts.map((id) => `<button type="button" class="chip" data-act="${esc(id)}">${esc(id)}</button>`).join(' ')}</p>`)
  }
  bits.push(`<p class="line-source"><span class="source-path">${esc(sourceWords(line.source))}</span>${line.source.sha256 ? ` <span class="digest" title="SHA-256 of the cited text: ${esc(line.source.sha256)}">sha256 ${esc(shortDigest(line.source))}…</span>` : ''}</p>`)
  return bits.join('')
}

/** The same line for the folio, where nothing is a button. */
export function lineBlock(line, options = {}) {
  const mark = options.clock ? `${options.clock.dayMark(line.at)} · ` : ''
  const bits = []
  bits.push(`<p class="folio-line-head"><span class="kind">${esc(KIND_WORDS[line.kind] || line.kind)}</span> <strong>${esc(line.title)}</strong></p>`)
  bits.push(`<p class="folio-line-when">${esc(mark)}${esc(whenWords(line))}. As written: ${esc(line.dateLabel)}.${line.tally ? ` ${esc(tallyWords(line.tally))}.` : ''}</p>`)
  bits.push(`<blockquote>${esc(line.text)}</blockquote>`)
  if (line.note) bits.push(`<p class="folio-note">${esc(line.note)}</p>`)
  bits.push(`<p class="folio-source">${esc(sourceWords(line.source))}${line.source.sha256 ? ` · sha256 ${esc(shortDigest(line.source))}…` : ''}</p>`)
  return bits.join('')
}

/**
 * What can be said of the chit book the decree keeps apart from the estate
 * books. Null once this build reads it.
 */
export function separateBookWords(book) {
  if (!book || book.status === 'read') return null
  const lead = 'The decree keeps one chit book apart from every estate book.'
  if (book.status === 'absent') {
    return `${lead} That book (${book.named}) is not on this shelf, so no standing chit count is attested here.`
  }
  return `${lead} That book (${book.named}) is on the shelf, and this build has no reader for it yet, so no standing chit count is attested here.`
}

/** "Decrees: 6 sealed, 2 not on this shelf" */
export function countWords(series, counts) {
  const done = series === 'D' ? 'sealed' : 'in force'
  const parts = [`${counts.active} ${done}`]
  if (counts.pending) parts.push(`${counts.pending} on the table`)
  if (counts.notYet) parts.push(`${counts.notYet} not yet on the record`)
  if (counts.absent) parts.push(`${counts.absent} not on this shelf`)
  return `${SERIES_WORDS[series].many}: ${parts.join(', ')}`
}

/* -------------------------------------------------------------------- map */

const VIEW = Object.freeze({ width: 560, height: 560, cx: 280, cy: 270, scale: 2.4 })

function plotPoint(radius, index, count) {
  const angle = Math.PI / 2 + (2 * Math.PI * index) / count
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }
}

function screen(point) {
  return { x: round(VIEW.cx + point.x * VIEW.scale), y: round(VIEW.cy + point.y * VIEW.scale) }
}

function house(at, turn, classes, title, extra = '') {
  return `<g class="${classes}" transform="translate(${at.x} ${at.y}) rotate(${round(turn)})"${extra}><title>${esc(title)}</title><circle class="hit" r="18"/><polygon class="roof" points="-11,-4 11,-4 0,-16"/><rect class="walls" x="-9" y="-4" width="18" height="14"/></g>`
}

/**
 * The mount at one moment: the rings of the backup map, with only the estates
 * that were on the record then. With options.interactive, each estate is a
 * control that can be focused and chosen.
 */
export function mapSvg(bundle, state, options = {}) {
  const { map } = bundle
  const interactive = options.interactive === true
  const rings = new Map(map.rings.map((ring) => [ring.id, ring]))
  const parts = []
  const wall = map.wallRadius * VIEW.scale
  const words = state.estates.phase === 'issued'
    ? `${state.estates.issued.length} estates issued${state.estates.zero ? `, and ${state.estates.zero.eId} with no fire` : ''}`
    : state.estates.phase === 'proposed'
      ? `${state.estates.proposedCount} estates proposed, none issued`
      : 'no estate on the record yet'
  parts.push(`<svg class="mount" viewBox="0 0 ${VIEW.width} ${VIEW.height}" role="${interactive ? 'group' : 'img'}" aria-label="The mount at this moment: ${esc(words)}.">`)
  parts.push(`<ellipse class="bay" cx="${VIEW.cx}" cy="${VIEW.cy + 12}" rx="${round(wall + 36)}" ry="${round(wall + 24)}"/>`)
  parts.push(`<circle class="rock" cx="${VIEW.cx}" cy="${VIEW.cy}" r="${round(wall)}"/>`)
  for (const ring of [...map.rings].sort((a, b) => b.radius - a.radius)) {
    parts.push(`<circle class="terrace" cx="${VIEW.cx}" cy="${VIEW.cy}" r="${round(ring.radius * VIEW.scale)}"><title>${esc(ring.name)}</title></circle>`)
  }
  parts.push(`<circle class="rampart" cx="${VIEW.cx}" cy="${VIEW.cy}" r="${round(wall)}"/>`)
  const gate = screen({ x: 0, y: map.wallRadius })
  parts.push(`<g class="gate" transform="translate(${gate.x} ${gate.y})"><title>The gateway, at the foot</title><path d="M-14,9 L-14,-6 Q0,-24 14,-6 L14,9 Z"/><path class="gate-door" d="M-6,9 L-6,-1 Q0,-11 6,-1 L6,9 Z"/></g>`)
  parts.push(`<g class="hearth" transform="translate(${VIEW.cx} ${VIEW.cy})"><title>The hearth</title><circle r="14"/><path d="M0,-17 C5,-13 7,-9 4,-5 C8,-7 9,-1 4,3 C2,0 1,-1 0,3 C-1,-1 -2,0 -4,3 C-9,-1 -8,-7 -4,-5 C-7,-9 -5,-13 0,-17 Z"/></g>`)

  const byEstate = new Map(state.estates.list.map((estate) => [estate.eId, estate]))
  if (state.estates.phase === 'proposed') {
    const ring = map.rings.find((item) => item.capacity >= state.estates.proposedCount && item.capacity > 1) || map.rings[map.rings.length - 1]
    for (let i = 0; i < state.estates.proposedCount; i += 1) {
      const point = plotPoint(ring.radius, i, state.estates.proposedCount)
      const turn = (Math.atan2(point.y, point.x) * 180) / Math.PI + 90
      parts.push(house(screen(point), turn, 'plot plot-proposed', 'A proposed estate. Not issued, and not numbered.'))
    }
  }
  for (const plot of map.plots) {
    const estate = byEstate.get(plot.eId)
    if (!estate || !estate.here) continue
    const ring = rings.get(plot.ring)
    const count = map.plots.filter((item) => item.ring === plot.ring).length
    const point = plotPoint(ring.radius, plot.index, count)
    const at = screen(point)
    const turn = ring.radius < 20 ? 0 : (Math.atan2(point.y, point.x) * 180) / Math.PI + 90
    const classes = estate.fire ? 'plot plot-fire' : 'plot plot-common'
    const title = `${estate.eId}, ${estate.label}. ${estate.fire ? 'Holds a fire.' : 'Holds no fire.'}`
    const control = interactive ? ` data-estate="${esc(estate.eId)}" tabindex="0" role="button" aria-label="${esc(title)}"` : ''
    parts.push(house(at, turn, classes, title, control))
    const out = ring.radius < 20 ? { x: 21, y: -4 } : { x: (point.x / ring.radius) * 25, y: (point.y / ring.radius) * 25 }
    parts.push(`<text class="plot-number" x="${round(at.x + out.x)}" y="${round(at.y + out.y + 5)}" text-anchor="middle">${esc(String(Number(estate.eId.slice(2))))}</text>`)
  }
  parts.push('</svg>')
  return parts.join('')
}

/** The count as cells: lit fires first, then the charges left. */
export function rollHtml(tieOut) {
  if (!tieOut) return ''
  const lit = tieOut.firstEight + (tieOut.minterIssued || 0)
  const cells = []
  for (let i = 0; i < lit; i += 1) cells.push('<span class="slot slot-lit"></span>')
  for (let i = 0; i < tieOut.charges; i += 1) cells.push('<span class="slot"></span>')
  const words = tieOut.minterIssued === null
    ? `${tieOut.firstEight} issued and ${tieOut.charges} charges, ${tieOut.total} in all`
    : `${tieOut.firstEight} first fires, ${tieOut.minterIssued} minter-issued, and ${tieOut.charges} charges left, ${tieOut.total} in all`
  return `<div class="roll" role="img" aria-label="${esc(words)}">${cells.join('')}</div>`
}

/* ---------------------------------------------------------------- lineage */

/** The four marks of an act, as a strip. */
export function marksHtml(lineage, clock) {
  const items = lineage.marks.map((mark) => {
    if (!mark.line) {
      return `<li class="mark mark-missing"><span class="mark-label">${esc(mark.label)}</span><span class="mark-value">not on this shelf</span><span class="mark-detail">${esc(mark.missing)}</span></li>`
    }
    const detail = mark.key === 'tally' && mark.line.tally ? tallyWords(mark.line.tally) : mark.line.title
    return `<li class="mark"><span class="mark-label">${esc(mark.label)}</span><span class="mark-value">${esc(clock ? clock.dayMark(mark.line.at) : '')} · ${esc(whenWords(mark.line))}</span><span class="mark-detail">${esc(detail)}</span></li>`
  })
  return `<ol class="marks">${items.join('')}</ol>`
}

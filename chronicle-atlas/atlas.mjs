/**
 * The Living Chronicle & Solstice Observatory, in the browser.
 *
 * It reads one bundle from this folder and nothing else. It sets no cookie,
 * keeps nothing in storage, and calls no other host. The only clock it reads
 * is the visitor's own, to show the countdown.
 */
import {
  createClock,
  DAY_MS,
  ewtDateLabel,
  ewtFieldValue,
  ewtShortDate,
  ewtTimeLabel,
  HOUR_MS,
  MINUTE_MS,
  parseEwtField,
} from './clock.mjs'
import { changeWords, lineageOf } from './lineage.mjs'
import { indexBundle, SERIES_WORDS, stateAt, stepMark } from './state.mjs'
import { countWords, esc, lineCard, mapSvg, marksHtml, rollHtml, separateBookWords, sourceWords } from './views.mjs'

const BUNDLE = './data/chronicle.json'
const SKY = Object.freeze({ width: 600, height: 214, left: 44, right: 556, base: 176, rise: 132 })

const app = {
  index: null,
  clock: null,
  moment: 0,
  live: false,
  act: null,
  estate: null,
  lineage: null,
  seen: {},
  timers: {},
}

const $ = (id) => document.getElementById(id)

function clamp(ms) {
  return Math.min(app.index.opening, Math.max(app.index.begins, ms))
}

function share(ms) {
  return (clamp(ms) - app.index.begins) / (app.index.opening - app.index.begins)
}

function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text
}

function setHtml(el, html, key) {
  if (!el) return false
  if (key !== undefined) {
    if (app.seen[el.id] === key) return false
    app.seen[el.id] = key
  }
  el.innerHTML = html
  return true
}

function openingWords() {
  const at = app.index.opening
  return `${ewtShortDate(at)} · ${ewtTimeLabel(at)} PT`
}

/* -------------------------------------------------------------------- sky */

function skyPoint(t) {
  return {
    x: SKY.left + (SKY.right - SKY.left) * t,
    y: SKY.base - SKY.rise * Math.sin((Math.PI / 2) * t),
  }
}

function skyPath(from, to) {
  const steps = Math.max(2, Math.ceil((to - from) * 64))
  const points = []
  for (let i = 0; i <= steps; i += 1) {
    const p = skyPoint(from + ((to - from) * i) / steps)
    points.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`)
  }
  return `M ${points.join(' L ')}`
}

function buildSky() {
  const { index, clock } = app
  const parts = [`<svg viewBox="0 0 ${SKY.width} ${SKY.height}" focusable="false">`]
  parts.push(`<line class="sky-horizon" x1="20" y1="${SKY.base}" x2="${SKY.width - 20}" y2="${SKY.base}"/>`)
  parts.push(`<path class="sky-arc" d="${skyPath(0, 1)}"/>`)
  parts.push('<path class="sky-arc-done" id="sky-done" d=""/>')
  const days = new Set()
  for (const line of index.lines) {
    const key = line.at.slice(0, 10)
    if (days.has(key)) continue
    days.add(key)
    const p = skyPoint(share(line.ms))
    parts.push(`<line class="sky-tick" x1="${p.x.toFixed(1)}" y1="${(p.y - 5).toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${(p.y + 5).toFixed(1)}"/>`)
  }
  const end = skyPoint(share(index.ends))
  parts.push(`<line class="sky-record" x1="${end.x.toFixed(1)}" y1="${(end.y + 8).toFixed(1)}" x2="${end.x.toFixed(1)}" y2="${SKY.base}"/>`)
  parts.push(`<text class="sky-label" x="${end.x.toFixed(1)}" y="${SKY.base + 17}" text-anchor="middle">${esc(clock.dayMark(index.ends))} · the record ends</text>`)
  const start = skyPoint(0)
  parts.push(`<text class="sky-label" x="${start.x}" y="${SKY.base + 17}" text-anchor="start">${esc(clock.dayMark(index.begins))} · the naming</text>`)
  const goal = skyPoint(1)
  parts.push(`<circle class="sky-goal" cx="${goal.x}" cy="${goal.y}" r="5"/>`)
  parts.push(`<text class="sky-label-strong" x="${goal.x}" y="${goal.y - 26}" text-anchor="end">${esc(clock.dayMark(index.opening))}</text>`)
  parts.push(`<text class="sky-label" x="${goal.x}" y="${goal.y - 11}" text-anchor="end">${esc(openingWords())}</text>`)
  parts.push('<circle class="sky-moment" id="sky-moment" r="6" cx="0" cy="0"/>')
  parts.push('<circle class="sky-sun-halo" id="sky-halo" r="15" cx="0" cy="0"/>')
  parts.push('<circle class="sky-sun" id="sky-sun" r="8" cx="0" cy="0"/>')
  parts.push('</svg>')
  $('sky').innerHTML = parts.join('')
}

function place(id, t) {
  const el = $(id)
  if (!el) return
  const p = skyPoint(t)
  el.setAttribute('cx', p.x.toFixed(1))
  el.setAttribute('cy', p.y.toFixed(1))
}

/* ------------------------------------------------------------- live clock */

function two(n) {
  return String(n).padStart(2, '0')
}

function tick() {
  const now = Date.now()
  const { clock, index } = app
  let stamp
  try {
    stamp = clock.stamp(now)
  } catch {
    stamp = 'Beyond the verified table'
  }
  setText($('live-stamp'), stamp)
  setText($('live-date'), `${ewtDateLabel(now)} · Emberwild Time`)
  const left = clock.countdown(now)
  setText($('count-days'), String(left.days))
  setText($('count-hours'), two(left.hours))
  setText($('count-minutes'), two(left.minutes))
  setText($('count-seconds'), two(left.seconds))
  setText(
    $('opening-line'),
    left.opened
      ? `Year 1 is open. It opened ${openingWords()}, at ${clock.dayMark(index.opening)}.`
      : `until ${clock.dayMark(index.opening)}, the solstice opening, ${openingWords()}.`,
  )
  const t = share(now)
  place('sky-sun', t)
  place('sky-halo', t)
  const done = $('sky-done')
  const minute = Math.floor(now / MINUTE_MS)
  if (done && app.seen.skyMinute !== minute) {
    app.seen.skyMinute = minute
    done.setAttribute('d', t > 0 ? skyPath(0, t) : '')
    const nowMark = $('track-now')
    if (nowMark) {
      const inside = now >= index.begins && now <= index.opening
      nowMark.hidden = !inside
      nowMark.style.left = `${(t * 100).toFixed(3)}%`
    }
    if (app.live) setMoment(now, { live: now < index.opening })
  }
}

/* --------------------------------------------------------------- scrubber */

function buildTrack() {
  const { index, clock } = app
  const marks = $('track-marks')
  const bits = []
  const sealAt = new Set(index.lines.filter((line) => line.kind === 'seal').map((line) => line.ms))
  for (const ms of index.marks) {
    if (ms < index.begins) continue
    bits.push(`<span class="track-mark${sealAt.has(ms) ? ' is-seal' : ''}" data-ms="${ms}"></span>`)
  }
  bits.push('<span class="track-future" id="track-future"></span><span class="track-now" id="track-now" hidden></span>')
  marks.innerHTML = bits.join('')
  for (const el of marks.querySelectorAll('.track-mark')) el.style.left = `${(share(Number(el.dataset.ms)) * 100).toFixed(3)}%`
  $('track-future').style.left = `${(share(index.ends) * 100).toFixed(3)}%`

  const range = $('scrubber')
  range.max = String(Math.round((index.opening - index.begins) / MINUTE_MS))
  const field = $('scrub-field')
  field.min = ewtFieldValue(index.begins)
  field.max = ewtFieldValue(index.opening)
  setText($('track-begin'), `${clock.dayMark(index.begins)} · ${ewtShortDate(index.begins)}`)
  setText($('track-record'), `${clock.dayMark(index.ends)} · the record ends · no line is written past here yet`)
  setText($('track-end'), `${clock.dayMark(index.opening)} · ${openingWords()}`)
}

function setMoment(ms, { live = false, from = null } = {}) {
  app.moment = clamp(ms)
  app.live = live
  render(from)
}

function renderScrub(from) {
  const { clock, index, moment } = app
  const stamp = clock.stamp(moment)
  const date = ewtDateLabel(moment)
  setText($('scrub-stamp'), stamp)
  setText($('scrub-date'), date)
  $('live-flag').hidden = !app.live
  const range = $('scrubber')
  const value = String(Math.round((moment - index.begins) / MINUTE_MS))
  if (from !== 'range' && range.value !== value) range.value = value
  range.setAttribute('aria-valuetext', `${stamp}, ${date}`)
  range.style.setProperty('--done', `${(share(moment) * 100).toFixed(3)}%`)
  const field = $('scrub-field')
  if (from !== 'field' && document.activeElement !== field) field.value = ewtFieldValue(moment)
  for (const el of $('track-marks').querySelectorAll('.track-mark')) el.classList.toggle('is-past', Number(el.dataset.ms) <= moment)
  place('sky-moment', share(moment))
}

/* ------------------------------------------------------------------- acts */

function buildActs() {
  const { bundle } = app.index
  const groups = []
  for (const series of Object.keys(SERIES_WORDS)) {
    const own = bundle.acts.filter((act) => act.series === series)
    const chips = own.map((act) => (
      `<button type="button" class="act" data-act="${esc(act.id)}" id="act-${esc(act.id)}" aria-pressed="false">`
      + `<span class="act-id">${esc(act.id)}</span><span class="pill"></span>`
      + `<span class="act-title">${esc(act.title || 'Not on this shelf')}</span></button>`
    ))
    groups.push(
      `<div class="series"><div class="series-head"><h3>${esc(SERIES_WORDS[series].many)}</h3><span class="series-count" id="count-${series}"></span></div>`
      + `<div class="act-grid">${chips.join('')}</div></div>`,
    )
  }
  $('acts-groups').innerHTML = groups.join('')
}

const STANDING_CLASS = Object.freeze({
  absent: 'is-absent',
  none: 'is-none',
  'first-wording': 'is-pending',
  'approved-not-passed': 'is-pending',
  candidate: 'is-pending',
  'in-force': 'is-in-force',
  sealed: 'is-sealed',
})

function renderActs(state) {
  for (const act of state.acts) {
    const el = $(`act-${act.id}`)
    if (!el) continue
    const wanted = `act ${STANDING_CLASS[act.standing]}`
    if (el.className !== wanted) el.className = wanted
    setText(el.querySelector('.pill'), act.label)
    el.setAttribute('aria-pressed', app.act === act.id ? 'true' : 'false')
    el.setAttribute('aria-label', `${act.id}, ${act.title || 'not on this shelf'}: ${act.label}`)
  }
  const words = []
  for (const series of Object.keys(SERIES_WORDS)) {
    const text = countWords(series, state.counts[series])
    setText($(`count-${series}`), text.slice(text.indexOf(':') + 2))
    words.push(text)
  }
  setText($('acts-counts'), `${words.join('. ')}.`)
  return words
}

/* ---------------------------------------------------------------- estates */

function renderEstates(state) {
  const { bundle } = app.index
  const e = state.estates
  let words
  if (e.phase === 'issued') {
    const first = e.issued[0]
    const last = e.issued[e.issued.length - 1]
    words = `${e.issued.length} estates are issued, ${first} to ${last}. Each holds a fire that was already held.`
    if (e.zero) words += ` ${e.zero.eId} is the state's estate. It holds no fire and has no vote.`
  } else if (e.phase === 'proposed') {
    words = `${e.proposedCount} estates are proposed. None is issued, and none has a number yet.`
  } else {
    words = 'No estate is on the record yet.'
  }
  setText($('estates-line'), words)

  const chosen = app.estate && e.list.find((estate) => estate.eId === app.estate && estate.here) ? app.estate : null
  const key = `${e.phase}|${e.issued.join(',')}|${e.zero ? e.zero.eId : ''}|${e.proposedCount}`
  if (setHtml($('map'), mapSvg(bundle, state, { interactive: true }), key) || app.seen.chosen !== chosen) {
    app.seen.chosen = chosen
    for (const el of $('map').querySelectorAll('[data-estate]')) el.classList.toggle('is-chosen', el.dataset.estate === chosen)
  }

  const tie = e.tieOut
  if (tie) {
    let text = tie.minterIssued === null
      ? `The count, as sealed then: ${tie.text}.`
      : `The count: ${tie.text}. First fires, minter-issued fires, and charges left.`
    if (tie.cap) text += ` The cap is ${tie.cap} active fires. A frozen light does not count toward it.`
    if (e.earlierTieOuts.length) text += ` Earlier wording, kept as history: ${e.earlierTieOuts.map((old) => old.text).join('; ')}.`
    setText($('roll-line'), text)
  } else {
    setText($('roll-line'), 'No count is sealed yet.')
  }
  setHtml($('roll'), rollHtml(tie), tie ? tie.text : 'none')

  const fine = [`As the shelf stands, the seat roll of the 3D layer lists ${bundle.roll.seats} seats: ${bundle.roll.held} held and ${bundle.roll.open} open.`]
  if (e.keys) fine.push(`Every estate key is ${e.keys.status}. No key material is stored.`)
  if (bundle.map.status) fine.push(`The rings are those of the backup map, which is ${bundle.map.status}.`)
  setText($('estates-fine'), fine.join(' '))

  const detail = $('estate-detail')
  if (!chosen) {
    setHtml(detail, e.phase === 'issued' ? '<p class="panel-fine">Choose an estate on the mount to read its books.</p>' : '', `none|${e.phase}`)
    return
  }
  const estate = e.list.find((item) => item.eId === chosen)
  const source = bundle.estates.find((item) => item.eId === chosen)
  const rows = [
    ['Estate', `${estate.eId}, ${estate.label}`],
    ['Standing', estate.state === 'issued' ? 'issued under the sealed decree' : 'the state’s estate, sealed in Charter v9 with no fire'],
    ['Fire', estate.fire ? '🔥 held. This opening did not mint it.' : 'none. This estate holds no 🔥 and no charges.'],
    ['🎫 book', estate.chitBook ? `active. ${estate.chitEntries ? `${estate.chitEntries} entries` : 'Entries: none'}.` : estate.fire ? 'not opened yet at this moment.' : 'none. This estate keeps no 🎫 book: 0🎫.'],
    ['Leaf', `${state.leaf.balance}🍂`],
  ]
  if (estate.keyLook) rows.push(['Key look', `${estate.keyLook}. Cosmetic only.`])
  if (source.status !== 'issued under the sealed decree') rows.push(['Estates table', `This row reads “${source.status}”.`])
  rows.push(['Source', sourceWords(source.source)])
  setHtml(detail, `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`, `${chosen}|${estate.state}|${estate.chitBook}|${e.keys ? 1 : 0}`)
}

/* ------------------------------------------------------------ chit & leaf */

function lineButtons(ids) {
  if (!ids.length) return '<li class="none">No such line is on the record yet at this moment.</li>'
  return ids.map((id) => {
    const line = app.index.byId.get(id)
    return `<li><button type="button" data-goto-line="${esc(id)}"><span class="when">${esc(app.clock.dayMark(line.at))} · ${esc(ewtShortDate(line.at))}</span><span>${esc(line.title)}</span></button></li>`
  }).join('')
}

function renderChit(state) {
  const { bundle } = app.index
  const c = state.chit
  setText($('chit-number'), String(c.entries))
  setText($('chit-unit'), c.booksOpen
    ? `entries in ${c.books.length} estate 🎫 books`
    : c.rules.length ? 'entries. No estate 🎫 book is open yet.' : 'entries. No chit line is on the record yet.')
  const facts = []
  if (c.booksOpen) {
    const books = bundle.ledger.chit.books.filter((book) => c.books.includes(book.eId))
    const empty = books.every((book) => book.entries.length === 0)
    facts.push(`<li>${esc(empty ? `Each of the ${books.length} books is ${books[0].status} and reads “Entries: none”, as the shelf stands.` : `${c.entries} entries stand in ${books.length} books.`)}<span class="cite">estates/books/${esc(books[0].eId)}/ticket.md … ${esc(books[books.length - 1].eId)}/ticket.md</span></li>`)
  }
  if (state.estates.zero) facts.push(`<li>${esc(`${state.estates.zero.eId} keeps no 🎫 book. It stands at 0🎫.`)}</li>`)
  if (state.estates.phase === 'issued') {
    facts.push(`<li>${esc(`The holdings book lists ${bundle.ledger.chit.holdingsEntries} chit entries.`)}<span class="cite">${esc(sourceWords(bundle.ledger.chit.holdingsSource))}</span></li>`)
  }
  const apart = separateBookWords(c.separateBook)
  if (apart) facts.push(`<li class="is-gap">${esc(apart)}</li>`)
  if (!facts.length) facts.push('<li class="is-gap">No chit book is on the record yet at this moment.</li>')
  setHtml($('chit-facts'), facts.join(''), facts.join(''))
  setHtml($('chit-lines'), lineButtons(c.rules), c.rules.join(','))
}

function renderLeaf(state) {
  const { bundle } = app.index
  const l = state.leaf
  setText($('leaf-number'), String(l.balance))
  const pin = l.pin
  const pinned = [
    `pinned at ${pin.pinnedSupply}`,
    pin.pinEngaged ? 'the pin is engaged' : 'the pin is not engaged',
    pin.mintPaused ? 'the mint is paused' : 'the mint is not paused',
    pin.deployed ? 'deployed' : 'nothing is deployed',
  ]
  const facts = [
    `<li>${esc(`The Leaf book has ${l.entries} entries, and the holdings total is ${l.balance}, as the shelf stands.`)}<span class="cite">${esc(sourceWords(bundle.ledger.leaf.holdings.source))}</span></li>`,
    `<li>${esc(`The reference mint: ${pinned.join(', ')}. ${pin.keeperPlansToMint ? 'A mint is planned.' : 'No mint is planned.'} Its label reads “${pin.label}”.`)}<span class="cite">${esc(sourceWords(pin.source))}</span></li>`,
    `<li>${esc('No dated line in this chronicle mints, moves, or prices a Leaf. The balance is 0 at every moment on this scrubber.')}</li>`,
  ]
  setHtml($('leaf-facts'), facts.join(''), 'leaf')
  setHtml($('leaf-lines'), lineButtons(l.notes), l.notes.join(','))
}

/* ---------------------------------------------------------------- lineage */

function pointsHtml(lineage, lineId) {
  const own = lineage.pointers.filter((pointer) => pointer.from === lineId)
  if (!own.length) return ''
  const items = own.map((pointer) => (
    pointer.inThread
      ? `<button type="button" data-goto-node="${esc(pointer.to)}" data-pointer="${esc(`${pointer.from}>${pointer.to}`)}">${esc(pointer.toTitle)} · ${esc(pointer.toDateLabel)}</button>`
      : `<span class="outside">${esc(pointer.toTitle)} · ${esc(pointer.toDateLabel)} (a line outside this act)</span>`
  ))
  return `<p class="points">Points back to: ${items.join(' ')}</p>`
}

function renderLineage() {
  const body = $('lineage-body')
  if (!app.act) return
  const { index, clock } = app
  const lineage = lineageOf(index, app.act)
  app.lineage = lineage
  const { act } = lineage
  const words = SERIES_WORDS[act.series]
  const parts = []
  parts.push(`<div class="lineage-head"><span class="act-id">${esc(act.id)}</span><h3 id="lineage-title" tabindex="-1">${esc(act.title || 'Not on this shelf')}</h3><span class="pill" id="lineage-pill"></span></div>`)
  if (act.numberedAs.length) {
    const forms = act.numberedAs.map((item) => `${esc(item.form)} <span class="cite">(${esc(sourceWords(item.source))})</span>`)
    parts.push(`<p class="lineage-meta">A ${esc(words.one)}. The shelf writes its number as: ${forms.join('; ')}.</p>`)
  } else {
    parts.push(`<p class="lineage-meta">A ${esc(words.one)} by its number. The shelf writes this number nowhere.</p>`)
  }
  if (act.plain) parts.push(`<p class="lineage-meta">Carved in one line: “${esc(act.plain.text)}” <span class="cite">(${esc(sourceWords(act.plain.source))})</span></p>`)
  if (act.notes.length) {
    parts.push(`<ul class="lineage-notes">${act.notes.map((note) => `<li>${esc(note.text)}${note.source ? `<span class="cite">${esc(sourceWords(note.source))}</span>` : ''}</li>`).join('')}</ul>`)
  }
  parts.push(marksHtml(lineage, clock))
  if (act.onShelf) parts.push(`<p class="lineage-meta">${esc(changeWords(lineage))}</p>`)
  if (lineage.nodes.length) {
    parts.push(`<p class="thread-tools">${act.lines.length} dated ${act.lines.length === 1 ? 'line' : 'lines'}, oldest first. A line dated after the moment shown is dimmed. An arc runs from a later line back to the line it points to.</p>`)
    const nodes = lineage.nodes.map(({ line, parts: inner }) => {
      const innerHtml = inner.length
        ? `<ul class="node-parts">${inner.map((part) => `<li id="node-${esc(part.id)}" data-ms="${part.ms}">${lineCard(part, { heading: 'h5', clock })}${pointsHtml(lineage, part.id)}</li>`).join('')}</ul>`
        : ''
      return `<li class="node kind-${esc(line.kind)}" id="node-${esc(line.id)}" data-ms="${line.ms}">${lineCard(line, { heading: 'h4', clock })}<span class="later-flag">not yet written at the moment shown</span>${pointsHtml(lineage, line.id)}${innerHtml}</li>`
    })
    parts.push(`<div class="thread-wrap"><svg class="thread-arcs" id="thread-arcs" aria-hidden="true" focusable="false"></svg><ol class="thread" id="thread">${nodes.join('')}</ol></div>`)
  }
  if (act.rules.length) {
    parts.push('<h3>Rules recorded as data</h3>')
    parts.push(`<ul class="lineage-notes">${act.rules.map((rule) => `<li><strong>${esc(rule.title)}</strong> <span class="tag">${esc(rule.status.replace(/_/g, ' '))}</span><br>${esc(rule.text)}<span class="cite">${esc(sourceWords(rule.source))} · cites “${esc(rule.cites)}”</span></li>`).join('')}</ul>`)
  }
  body.innerHTML = parts.join('')
  renderLineageMoment()
  drawArcs()
}

function renderLineageMoment(state) {
  if (!app.act || !app.lineage) return
  const held = (state || stateAt(app.index, app.moment)).acts.find((act) => act.id === app.act)
  const pill = $('lineage-pill')
  if (pill) setText(pill, `${held.label} at the moment shown`)
  for (const el of document.querySelectorAll('#thread [data-ms]')) {
    el.classList.toggle('is-later', Number(el.dataset.ms) > app.moment)
  }
}

function drawArcs() {
  const svg = $('thread-arcs')
  const thread = $('thread')
  if (!svg || !thread || !app.lineage) return
  const frame = svg.getBoundingClientRect()
  if (frame.width === 0) {
    svg.innerHTML = ''
    return
  }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const dotY = (id) => {
    const el = $(`node-${id}`)
    if (!el) return null
    const rect = el.getBoundingClientRect()
    return { x: rect.left - frame.left - 0.82 * rem, y: rect.top - frame.top + 1.4 * rem }
  }
  const shapes = []
  let lane = 0
  for (const pointer of app.lineage.pointers) {
    if (!pointer.inThread || pointer.fromNode === pointer.toNode) continue
    const from = dotY(pointer.fromNode)
    const to = dotY(pointer.toNode)
    if (!from || !to) continue
    const reach = Math.min(from.x - 6, 14 + (lane % 5) * 9)
    lane += 1
    const key = esc(`${pointer.from}>${pointer.to}`)
    shapes.push(`<path data-arc="${key}" d="M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${(from.x - reach).toFixed(1)} ${from.y.toFixed(1)}, ${(to.x - reach).toFixed(1)} ${to.y.toFixed(1)}, ${(to.x - 7).toFixed(1)} ${to.y.toFixed(1)}"/>`)
    shapes.push(`<polygon data-arc="${key}" points="${(to.x - 1).toFixed(1)},${to.y.toFixed(1)} ${(to.x - 8).toFixed(1)},${(to.y - 4).toFixed(1)} ${(to.x - 8).toFixed(1)},${(to.y + 4).toFixed(1)}"/>`)
  }
  svg.innerHTML = shapes.join('')
}

function heat(key, on) {
  for (const el of document.querySelectorAll('#thread-arcs [data-arc]')) {
    if (el.dataset.arc === key) el.classList.toggle('is-hot', on)
  }
}

/* -------------------------------------------------------------- chronicle */

function buildChronicle() {
  const { index, clock } = app
  const { bundle } = index
  const days = new Map()
  for (const line of index.lines) {
    const key = line.at.slice(0, 10)
    if (!days.has(key)) days.set(key, [])
    days.get(key).push(line)
  }
  const within = new Map()
  for (const line of index.lines) {
    if (!line.partOf) continue
    if (!within.has(line.partOf)) within.set(line.partOf, [])
    within.get(line.partOf).push(line)
  }
  const parts = []
  for (const [key, lines] of days) {
    const items = lines.filter((line) => !line.partOf).map((line) => {
      const inner = within.get(line.id) || []
      const nested = inner.length
        ? `<details class="parts"><summary>${inner.length} ${inner.length === 1 ? 'line' : 'lines'} written with this one</summary><ol class="day-lines">${inner.map((part) => `<li id="line-${esc(part.id)}" data-ms="${part.ms}" class="is-part">${lineCard(part, { heading: 'h5', acts: true })}</li>`).join('')}</ol></details>`
        : ''
      return `<li id="line-${esc(line.id)}" data-ms="${line.ms}">${lineCard(line, { heading: 'h4', acts: true })}${nested}</li>`
    })
    parts.push(
      `<section class="day" data-first="${lines[0].ms}" aria-label="${esc(ewtDateLabel(lines[0].at))}">`
      + `<div class="day-head"><span class="day-mark">${esc(clock.dayMark(lines[0].at))}</span><h3>${esc(ewtDateLabel(lines[0].at))}</h3><span class="series-count">${lines.length} ${lines.length === 1 ? 'line' : 'lines'} · ${esc(key)}</span></div>`
      + `<ol class="day-lines">${items.join('')}</ol></section>`,
    )
  }
  parts.push(`<p class="record-end">The record on this shelf ends here, at ${esc(clock.stamp(index.ends))}. From here to the opening the state shown holds as it is, until a new line is written.</p>`)
  $('chronicle-body').innerHTML = parts.join('')
  setText($('chronicle-line'), `${index.lines.length} dated lines, oldest first. A line dated after the moment shown is dimmed.`)
  $('chronicle-rule').innerHTML = quoteHtml(bundle.principles.stones)
  $('principle-line').innerHTML = `${quoteHtml(bundle.principles.appendOnly)}${quoteHtml(bundle.principles.amend)}`
}

function quoteHtml(principle) {
  return `<blockquote class="principle">${esc(principle.text)}<cite>${esc(sourceWords(principle.source))}</cite></blockquote>`
}

function renderChronicleMoment() {
  for (const el of document.querySelectorAll('#chronicle-body li[data-ms]')) {
    el.classList.toggle('is-later', Number(el.dataset.ms) > app.moment)
  }
  for (const el of document.querySelectorAll('#chronicle-body .day')) {
    el.classList.toggle('is-later', Number(el.dataset.first) > app.moment)
  }
}

/* ------------------------------------------------------------------ shelf */

function buildShelf() {
  const { bundle } = app.index
  const parts = []
  const gaps = new Map(bundle.gaps.map((gap) => [gap.name, gap]))
  const named = bundle.sources.named.map((item) => {
    const gap = gaps.get(item.name)
    const status = item.status === 'read' ? 'read' : item.status === 'absent' ? 'not on this shelf' : 'on the shelf, not read'
    return `<div class="shelf-item${item.status === 'read' ? '' : ' is-absent'}"><h3>${esc(item.name)}<span class="status">${esc(status)}</span></h3>`
      + `<p>${esc(item.status === 'read' ? `Read at ${item.path}. It holds ${item.holds}.` : gap.note)}</p></div>`
  })
  parts.push('<p class="panel-line">Five records were asked for by name. This is where each one stands.</p>')
  parts.push(`<div class="shelf-grid">${named.join('')}</div>`)

  const w = bundle.withheld.counts
  parts.push(`<p class="panel-line">Names stay off this page. ${w.beings} seat names are written by seat title, in square brackets. ${w.parts} further parts of a legal name, ${w.pets} pet and familiar names, and ${w.withheld} other name are withheld. The founding history is carried only as its first, name-free sentence.</p>`)

  parts.push(`<details><summary>The clean-room gate: ${esc(bundle.cleanRoom.status)}, ${bundle.cleanRoom.checks.length} checks</summary><ul class="gate">${bundle.cleanRoom.checks.map((check) => `<li class="${check.status === 'pass' ? '' : 'is-fail'}">${esc(check.says)}</li>`).join('')}</ul></details>`)

  const rows = bundle.sources.files.map((file) => (
    `<tr><td class="path">${esc(file.path)}</td><td>${esc(file.use)}</td><td>${file.lines}</td><td class="sum" title="${esc(file.sha256)}">${esc(file.sha256.slice(0, 16))}…</td></tr>`
  ))
  parts.push(`<details><summary>Every file read, with its SHA-256 (${bundle.sources.files.length} files)</summary><div class="table-scroll"><table class="files"><thead><tr><th scope="col">File</th><th scope="col">Read for</th><th scope="col">Lines</th><th scope="col">SHA-256</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></details>`)
  $('shelf-body').innerHTML = parts.join('')
  setText($('clock-rule'), `${bundle.clock.ewt.text} ${bundle.clock.openingText}`)
}

/* ----------------------------------------------------------------- render */

function render(from = null) {
  const state = stateAt(app.index, app.moment)
  renderScrub(from)
  const words = renderActs(state)
  renderEstates(state)
  renderChit(state)
  renderLeaf(state)
  renderLineageMoment(state)
  renderChronicleMoment()

  clearTimeout(app.timers.summary)
  app.timers.summary = setTimeout(() => {
    const tail = state.pastRecord ? ' No line is written past the end of the record yet, so this is the state that holds.' : ''
    setText($('moment-summary'), `${app.clock.stamp(app.moment)}. ${state.linesSoFar} of ${state.linesInAll} lines are on the record. ${words.join('. ')}. Leaf ${state.leaf.balance}.${tail}`)
    writeHash()
  }, 320)
}

/* ------------------------------------------------------------------- hash */

function writeHash() {
  const bits = []
  if (!app.live) bits.push(`at=${ewtFieldValue(app.moment)}`)
  if (app.act) bits.push(`act=${app.act}`)
  const hash = bits.length ? `#${bits.join('&')}` : ''
  if (hash !== location.hash) history.replaceState(null, '', hash || location.pathname + location.search)
}

function readHash() {
  const out = { at: null, act: null }
  for (const bit of location.hash.replace(/^#/, '').split('&')) {
    const [key, raw] = bit.split('=')
    let value = ''
    try {
      value = decodeURIComponent(raw || '')
    } catch {
      continue
    }
    if (key === 'at') out.at = parseEwtField(value)
    if (key === 'act' && app.index.acts.has(value)) out.act = value
  }
  return out
}

/* ----------------------------------------------------------------- events */

function reveal(el, focusEl) {
  if (!el) return
  for (let up = el.parentElement; up; up = up.parentElement) {
    if (up instanceof HTMLDetailsElement) up.open = true
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  for (const old of document.querySelectorAll('.is-target')) old.classList.remove('is-target')
  el.classList.add('is-target')
  if (focusEl) focusEl.focus({ preventScroll: true })
}

function chooseAct(id, { scroll = true } = {}) {
  if (!app.index.acts.has(id)) return
  app.act = id
  renderLineage()
  for (const el of document.querySelectorAll('.act')) el.setAttribute('aria-pressed', el.dataset.act === id ? 'true' : 'false')
  writeHash()
  if (scroll) reveal($('lineage'), $('lineage-title'))
}

function chooseEstate(id) {
  app.estate = app.estate === id ? null : id
  renderEstates(stateAt(app.index, app.moment))
}

function onClick(event) {
  const target = event.target instanceof Element ? event.target : null
  if (!target) return
  const jump = target.closest('[data-jump]')
  if (jump) {
    const where = jump.dataset.jump
    if (where === 'begin') setMoment(app.index.begins)
    else if (where === 'record') setMoment(app.index.ends)
    else if (where === 'opening') setMoment(app.index.opening)
    else if (where === 'now') setMoment(Date.now(), { live: true })
    return
  }
  const step = target.closest('[data-step]')
  if (step) {
    const mark = stepMark(app.index, app.moment, Number(step.dataset.step))
    if (mark !== null) setMoment(mark)
    return
  }
  const act = target.closest('[data-act]')
  if (act) {
    chooseAct(act.dataset.act)
    return
  }
  const line = target.closest('[data-goto-line]')
  if (line) {
    reveal($(`line-${line.dataset.gotoLine}`))
    return
  }
  const node = target.closest('[data-goto-node]')
  if (node) {
    reveal($(`node-${node.dataset.gotoNode}`))
    return
  }
  const estate = target.closest('[data-estate]')
  if (estate) chooseEstate(estate.dataset.estate)
}

function onKey(event) {
  const target = event.target instanceof Element ? event.target : null
  if (!target) return
  if (target.matches('[data-estate]') && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault()
    chooseEstate(target.dataset.estate)
    return
  }
  if (target.id !== 'scrubber') return
  const sign = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -1, PageUp: 1 }[event.key]
  if (sign) {
    event.preventDefault()
    const size = event.key.startsWith('Page') ? DAY_MS : event.shiftKey ? MINUTE_MS : HOUR_MS
    setMoment(app.moment + sign * size)
  } else if (event.key === 'Home') {
    event.preventDefault()
    setMoment(app.index.begins)
  } else if (event.key === 'End') {
    event.preventDefault()
    setMoment(app.index.opening)
  }
}

function wire() {
  document.addEventListener('click', onClick)
  document.addEventListener('keydown', onKey)
  $('scrubber').addEventListener('input', (event) => {
    setMoment(app.index.begins + Number(event.target.value) * MINUTE_MS, { from: 'range' })
  })
  $('scrub-field').addEventListener('change', (event) => {
    const ms = parseEwtField(event.target.value)
    if (ms !== null) setMoment(ms, { from: 'field' })
  })
  document.addEventListener('mouseover', (event) => {
    const el = event.target instanceof Element ? event.target.closest('[data-pointer]') : null
    if (el) heat(el.dataset.pointer, true)
  })
  document.addEventListener('mouseout', (event) => {
    const el = event.target instanceof Element ? event.target.closest('[data-pointer]') : null
    if (el) heat(el.dataset.pointer, false)
  })
  document.addEventListener('focusin', (event) => {
    const el = event.target instanceof Element ? event.target.closest('[data-pointer]') : null
    if (el) heat(el.dataset.pointer, true)
  })
  document.addEventListener('focusout', (event) => {
    const el = event.target instanceof Element ? event.target.closest('[data-pointer]') : null
    if (el) heat(el.dataset.pointer, false)
  })
  addEventListener('resize', () => {
    clearTimeout(app.timers.resize)
    app.timers.resize = setTimeout(drawArcs, 120)
  })
  addEventListener('hashchange', () => {
    const wanted = readHash()
    if (wanted.at !== null && wanted.at !== app.moment) setMoment(wanted.at)
    if (wanted.act && wanted.act !== app.act) chooseAct(wanted.act, { scroll: false })
  })
}

async function start() {
  const main = $('atlas')
  let bundle
  try {
    const response = await fetch(BUNDLE, { cache: 'no-cache', credentials: 'omit' })
    if (!response.ok) throw new Error(`The bundle answered ${response.status}.`)
    bundle = await response.json()
  } catch (error) {
    const note = document.createElement('p')
    note.className = 'load-error'
    note.textContent = `The chronicle bundle could not be read (${error.message}). Serve this folder from a local server, for example: node chronicle-atlas/serve.mjs`
    main.prepend(note)
    return
  }
  app.index = indexBundle(bundle)
  app.clock = createClock(bundle.clock)
  buildSky()
  buildTrack()
  buildActs()
  buildChronicle()
  buildShelf()
  wire()

  const wanted = readHash()
  const now = Date.now()
  const inside = now >= app.index.begins && now <= app.index.opening
  if (wanted.at !== null) setMoment(wanted.at)
  else setMoment(inside ? now : app.index.opening, { live: inside })
  tick()
  chooseAct(wanted.act || app.index.bundle.clock.decree, { scroll: false })
  app.timers.tick = setInterval(tick, 1000)
  main.dataset.ready = 'true'
}

start()

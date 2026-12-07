/**
 * The guest room, wired up. The page reads in full without this script.
 * It stores nothing, sends nothing, and loads nothing from anywhere else.
 * ?at=<ISO time> holds the room at one moment, for a preview.
 */
import { askToLeave, CUSTOM } from './exit.mjs'
import { lookIn } from './pace.mjs'
import {
  emberwildClock,
  nextSeasonBoundary,
  pacificDate,
  pacificDaysBetween,
  skyArc,
  skyPhase,
  stamp,
  YEAR_ONE_START,
} from './sky-clock.mjs'

const SKY_CENTER_X = 160
const SKY_CENTER_Y = 140
const SKY_RADIUS = 128
const SOLSTICE_DATE = pacificDate(YEAR_ONE_START)

export function fixedMoment(search) {
  const value = new URLSearchParams(String(search || '')).get('at')
  if (!value) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

function plural(n, word) {
  return n === 1 ? `1 ${word}` : `${n} ${word}s`
}

export function clockLine(ms) {
  const clock = emberwildClock(ms)
  if (clock.era === 'countdown') {
    const days = pacificDaysBetween(pacificDate(ms), SOLSTICE_DATE)
    const until = days <= 0 ? 'Year 1 opens today, at the solstice' : `${plural(days, 'Pacific day')} until Year 1`
    return `${until}: 21 December 2026, 12:50 PM EWT (20:50 UTC).`
  }
  const next = nextSeasonBoundary(ms)
  const after = next ? `Next: ${next.name}, ${stamp(next.at)}.` : 'The next boundary is past the verified table: UNVERIFIED.'
  return `Year ${clock.year}, ${clock.seasonName}, day ${clock.day}. ${after}`
}

function mountClock(doc, now) {
  const time = doc.getElementById('sky-stamp')
  const line = doc.getElementById('sky-line')
  const sky = doc.getElementById('sky')
  const body = doc.getElementById('sky-body')
  const note = doc.getElementById('clock-static-note')
  if (note) note.hidden = true
  let shown = ''
  function render() {
    const ms = now()
    const text = stamp(ms)
    if (text === shown) return
    shown = text
    time.textContent = text
    time.setAttribute('datetime', new Date(ms).toISOString())
    line.textContent = clockLine(ms)
    sky.dataset.phase = skyPhase(ms)
    const arc = skyArc(ms)
    sky.dataset.body = arc.body
    const angle = Math.PI * arc.fraction
    body.setAttribute('cx', (SKY_CENTER_X - SKY_RADIUS * Math.cos(angle)).toFixed(1))
    body.setAttribute('cy', (SKY_CENTER_Y - SKY_RADIUS * Math.sin(angle)).toFixed(1))
  }
  render()
  return render
}

function mountPace(doc, now) {
  const dial = doc.getElementById('pace-dial')
  const wrap = doc.getElementById('dial-wrap')
  const panel = doc.getElementById('pace-now')
  dial.addEventListener('change', (event) => {
    const id = event.target && event.target.value
    if (!id) return
    wrap.dataset.pace = id
    panel.textContent = lookIn(id, now()).sentence
  })
}

function line(doc, parts, className) {
  const p = doc.createElement('p')
  if (className) p.className = className
  for (const part of [].concat(parts)) {
    if (part && typeof part === 'object') {
      const time = doc.createElement('time')
      time.className = 'iso'
      time.setAttribute('datetime', part.iso)
      time.textContent = part.iso
      p.append(time)
    } else {
      p.append(String(part))
    }
  }
  return p
}

function mountExit(doc, now) {
  const button = doc.getElementById('leave-ask')
  const result = doc.getElementById('leave-result')
  let state = null
  button.hidden = false
  button.addEventListener('click', () => {
    state = askToLeave(state, now())
    if (!state.changed) {
      result.replaceChildren(
        line(doc, 'You already asked. Asking again changes nothing.', 'first'),
        line(doc, [`The register still holds one line: ${state.line.status}, ${state.line.stamp} (`, { iso: state.line.at }, ').']),
      )
      return
    }
    button.textContent = 'Asked once'
    button.setAttribute('aria-disabled', 'true')
    result.replaceChildren(
      line(doc, 'Asked once. That is enough.', 'first'),
      line(doc, [`The register would write one new dated line: ${state.line.status}, ${state.line.stamp} (`, { iso: state.line.at }, ').']),
      line(doc, 'You are removed from the friends list. Kept: the date and the status left. Erased: nothing.'),
      line(doc, `Sent: nothing. Secrets needed: none. ${CUSTOM}, a clean departure.`),
      line(doc, 'Coming back is always allowed, unless a hearing has closed the door to you.'),
    )
  })
}

function mountMoment(doc, ms) {
  const note = doc.getElementById('moment')
  const where = doc.getElementById('moment-stamp')
  if (!note || !where || ms == null) return
  where.textContent = stamp(ms)
  note.hidden = false
}

export function mountRoom(doc, options = {}) {
  const fixed = fixedMoment(options.search)
  const now = () => (fixed == null ? Date.now() : fixed)
  mountMoment(doc, fixed)
  const render = mountClock(doc, now)
  mountPace(doc, now)
  mountExit(doc, now)
  const timer = fixed == null ? setInterval(render, 1000) : null
  return {
    now,
    stop() {
      if (timer) clearInterval(timer)
    },
  }
}

if (typeof document !== 'undefined' && typeof location !== 'undefined') {
  mountRoom(document, { search: location.search })
}

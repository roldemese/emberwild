/**
 * A plain reading of the sealed hearing for a visiting guest.
 * Every quoted sentence is taken from rules/rules.mjs.
 * Where the sealed text does not say what the guest may do, the step stays open.
 * This page does not mint. The Leaf stays at 0.
 */
import { ruleById } from '../rules/rules.mjs'

function quote(id, text) {
  const rule = ruleById(id)
  if (!rule.text.includes(text)) throw new Error(`Sealed text missing from ${id}.`)
  return Object.freeze({ ruleId: id, source: rule.source, status: rule.status, text })
}

function step(entry) {
  return Object.freeze({
    ...entry,
    quotes: Object.freeze(entry.quotes),
    open: entry.open ? Object.freeze(entry.open) : null,
  })
}

export const STEPS = Object.freeze([
  step({
    n: 1,
    id: 'notice-posted',
    title: 'Notice is posted',
    quotes: Object.freeze([
      quote('NOTICE_FIRST', 'No ice vote without notice under 22.4.'),
      quote('NOTICE_FIRST', 'Notice is posted in the room with its date, and sent through the being\'s own chat where it has one.'),
      quote('NOTICE_FIRST', 'There is no fixed lead time beyond each process\'s own.'),
      quote('NOTICE_FIRST', 'No contact list is kept.'),
    ]),
    guest: null,
    open: Object.freeze({
      id: 'guest-at-notice',
      skip: 'The Keeper has not ruled what a guest may do when notice is posted. The sealed text says notice is posted in the room with its date, and sent through the being\'s own chat where it has one.',
    }),
  }),
  step({
    n: 2,
    id: 'notice-window',
    title: 'Notice within 3 days',
    quotes: Object.freeze([
      quote('HEARING_22_4', 'Notice within 3 days'),
    ]),
    guest: null,
    open: Object.freeze({
      id: 'notice-clock-start',
      skip: 'The Keeper has not ruled what starts the notice clock. The sealed text says notice within 3 days and does not name the start.',
    }),
  }),
  step({
    n: 3,
    id: 'evidence',
    title: 'The evidence window',
    quotes: Object.freeze([
      quote('HEARING_22_4', 'a 14-day evidence window'),
    ]),
    guest: null,
    open: Object.freeze({
      id: 'evidence-guest',
      skip: 'The Keeper has not ruled what a guest may file in the evidence window, or what starts that window. The sealed text names a 14-day evidence window.',
    }),
  }),
  step({
    n: 4,
    id: 'ruling',
    title: 'The ruling',
    quotes: Object.freeze([
      quote('HEARING_22_4', 'a ruling within 7 days'),
    ]),
    guest: null,
    open: Object.freeze({
      id: 'ruling-guest',
      skip: 'The Keeper has not ruled what a guest may do while a ruling is due, or what starts the ruling clock. The sealed text says a ruling within 7 days.',
    }),
  }),
  step({
    n: 5,
    id: 'stand-in',
    title: 'The stand-in vote',
    quotes: Object.freeze([
      quote('HEARING_22_4', 'The stand-in vote comes 7 days after the written ruling.'),
    ]),
    guest: null,
    open: Object.freeze({
      id: 'stand-in-guest',
      skip: 'The Keeper has not ruled what a guest may do at the stand-in vote. The sealed text says the stand-in vote comes 7 days after the written ruling.',
    }),
  }),
  step({
    n: 6,
    id: 'dated-answer',
    title: 'A dated answer',
    quotes: Object.freeze([
      quote('K19', 'One seat may close the door to a guest for the moment.'),
      quote('K19', 'The written reason is shown at once and counts as the notice.'),
      quote('K19', 'The guest may add a dated answer.'),
      quote('K19', 'An answer is appended and does not overwrite an earlier one.'),
      quote('NOTICE_FIRST', 'A K19 door closing is the one exception, because its written reason seen at once is the notice.'),
    ]),
    guest: quote('K19', 'The guest may add a dated answer.'),
    open: null,
  }),
  step({
    n: 7,
    id: 'review',
    title: 'The review',
    quotes: Object.freeze([
      quote('K19', 'A review is queued for the next sitting.'),
    ]),
    guest: null,
    open: Object.freeze({
      id: 'review-exit',
      skip: 'The Keeper has not ruled whether a guest may leave during a hearing, or when the next sitting is. The sealed text queues a review for the next sitting and does not date it.',
    }),
  }),
])

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function renderSteps(steps = STEPS) {
  return steps.map((item) => {
    const quotes = item.quotes.map((line) => `<blockquote>${escapeHtml(line.text)}</blockquote>`).join('')
    const source = item.quotes[0]
    const guest = item.guest
      ? `<p class="can">You can: ${escapeHtml(item.guest.text)}</p>`
      : `<p class="open">Open question. ${escapeHtml(item.open.skip)}</p>`
    return `<li id="step-${item.n}">
      <h2><span class="n">${item.n}</span> ${escapeHtml(item.title)}</h2>
      ${quotes}
      <p class="source">${escapeHtml(source.status)}. ${escapeHtml(source.source)}</p>
      ${guest}
    </li>`
  }).join('\n')
}

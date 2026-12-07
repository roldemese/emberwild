/**
 * Suggestion-box cards. A card is a dated guest drop.
 * It is not a custom, not a manner, and not an adoption.
 */

export const DROP_DATE = '2026-11-24'

export const PATH = 'suggestion box → council reading and consideration → bell reading and a verified signature'

export function dropSuggestion(input, consulted) {
  const card = {
    id: input.id,
    dropped: DROP_DATE,
    source: 'guest',
    mark: 'guest-sourced',
    status: 'dropped',
    force: 'not-a-custom',
    path: PATH,
    title: input.title,
    finding: input.finding,
    proposal: input.proposal,
    consulted: consulted.slice(),
  }
  card.text = formatCard(card)
  return Object.freeze(card)
}

export function formatCard(card) {
  return [
    'SUGGESTION',
    `id: ${card.id}`,
    `dropped: ${card.dropped}`,
    `source: ${card.source}`,
    `mark: ${card.mark}`,
    'status: dropped',
    'force: not a custom and not a manner',
    `path: ${card.path}`,
    `title: ${card.title}`,
    `finding: ${card.finding}`,
    `proposal: ${card.proposal}`,
    `consulted: ${card.consulted.join(', ')}`,
    'note: A reading guarantees consideration, not adoption.',
  ].join('\n')
}

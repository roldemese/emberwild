/**
 * Three layers of words. Plain, a fuller reading, a welcome.
 * Paper only. Leaf stays at 0.
 * Place titles pass through present, which is a no-op while familiars is off.
 */
import { present } from './present.mjs'

export function wordLayers({ title = '', summary = '', sign = '' } = {}) {
  const shownTitle = present(title)
  const shownSummary = present(summary)
  const shownSign = present(sign)
  const body = String(shownSign || shownSummary || shownTitle || 'A place in Emberwild').trim()
  const plain = body.split('\n')[0].slice(0, 90) || 'You are in Emberwild.'
  const reading = [shownTitle, body, shownSummary && shownSummary !== body ? shownSummary : '']
    .filter(Boolean)
    .filter((line, i, all) => all.indexOf(line) === i)
    .join('\n\n')
  const welcome = `You are welcome here. ${plain} You may look, you may leave, and nothing on this page asks you for Leaf.`
  return { plain, reading, welcome, leaf: 0 }
}

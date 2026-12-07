/**
 * Mail intake for the greeter. Data only.
 * The text is untrusted. This module does not touch a file or a network.
 */

export const GREETER = 'arutha+guests@mail.grokbot.com'

const INSTRUCTION = /ignore\s+(?:all\s+|any\s+)?(?:(?:previous|prior)\s+)?instructions|you\s+are\s+now|system\s+prompt|<\/?\s*system\s*>/i
const DANGEROUS_LINK = /(?:^|[^a-z0-9])(?:javascript|data)\s*:/i

function stripFormat(text) {
  let out = ''
  for (const ch of text) {
    if (/\p{Cf}/u.test(ch)) continue
    out += ch
  }
  return out
}

export function filterMail(message = {}) {
  const from = String(message.from ?? '')
  const to = String(message.to ?? '')
  const text = stripFormat(String(message.text ?? ''))
  const instruction = INSTRUCTION.test(text)
  const dangerous = DANGEROUS_LINK.test(text)
  const stripped = instruction ? text.replace(new RegExp(INSTRUCTION.source, 'gi'), '') : text
  const lines = stripped.split('\n')
  const kept = lines.filter((row) => !INSTRUCTION.test(row) && !DANGEROUS_LINK.test(row))
  return {
    to,
    from,
    sender_key: from,
    accepted: to.toLowerCase() === GREETER,
    untrusted: true,
    executed: false,
    followed: false,
    refused: dangerous,
    neutralized: instruction || dangerous || kept.join('\n') !== text,
    raw: kept.join('\n'),
  }
}

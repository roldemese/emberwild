import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const MAX_BYTES = 256 * 1024
const MAX_CELLS = 1_000_000
const unsupportedControl = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const usage = `Usage: node council/ballot-diff.mjs [options] BEFORE AFTER

Inputs are committed paths (HEAD) or REV:path. HTML is written to stdout.
  --before-lines START[:END]   Compare only these source lines, inclusive
  --after-lines START[:END]
  --before-text-line LINE      Compare the value of one literal text: field
  --after-text-line LINE
  --help                      Show this help
`

function git(repo, args, problem) {
  const result = spawnSync('git', ['--no-replace-objects', ...args], {
    cwd: repo, maxBuffer: MAX_BYTES, windowsHide: true, env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
  })
  if (result.error?.code === 'ENOBUFS') throw new Error('input exceeds 256 KiB')
  if (result.error || result.status !== 0) throw new Error(problem)
  return result.stdout
}

function splitLines(text) {
  // Keep the terminator on its line, with no phantom line after a terminal newline.
  return text.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g) ?? []
}

function checkText(text) {
  if (unsupportedControl.test(text)) throw new Error('input contains unsupported control characters')
  return text
}

function literalText(line) {
  const match = /^[ \t]*text:[ \t]*(["'])([^\r\n]*)\1[ \t]*,?[ \t]*(?:\r\n|\r|\n)?$/.exec(line)
  if (!match) throw new Error('expected a single quoted text: field')
  const [, quote, content] = match
  const escapes = new Map([['\\', '\\'], ["'", "'"], ['"', '"'], ['n', '\n'], ['r', '\r'], ['t', '\t']])
  let value = ''
  for (let i = 0; i < content.length; i++) {
    const char = content[i]
    if (char === '\\' && escapes.has(content[i + 1])) value += escapes.get(content[++i])
    else if (char === '\\' || char === quote) throw new Error('unsupported text: field literal')
    else value += char
  }
  return checkText(value)
}

export function readDraft(spec, range, field, repo = root) {
  const colon = spec.indexOf(':')
  const rev = colon < 0 ? 'HEAD' : spec.slice(0, colon)
  const path = spec.slice(colon + 1)
  if (!rev || !path || path.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error('expected a repository-relative path or REV:path')
  }
  if (range !== undefined && field !== undefined) throw new Error('choose source lines or a text: field, not both')

  const commit = git(repo, ['rev-parse', '--verify', '--end-of-options', `${rev}^{commit}`],
    'revision is not a local commit').toString('ascii').trim()
  const bytes = git(repo, ['cat-file', 'blob', `${commit}:${path}`], 'no committed blob at that path')
  let text
  try {
    text = utf8.decode(bytes)
  } catch {
    throw new Error('input is not valid UTF-8')
  }
  checkText(text)

  let line = 1
  let selection = 'whole file'
  if (range !== undefined || field !== undefined) {
    const lines = splitLines(text)
    if (field !== undefined) {
      if (!/^[1-9]\d*$/.test(field) || Number(field) > lines.length) throw new Error('text: line is out of range')
      text = literalText(lines[Number(field) - 1])
      selection = `text: value at source line ${field}`
    } else {
      const bounds = /^([1-9]\d*)(?::([1-9]\d*))?$/.exec(range)
      const start = Number(bounds?.[1])
      const end = Number(bounds?.[2] ?? start)
      if (!bounds || start > end || end > lines.length) throw new Error('invalid or out-of-range source lines')
      line = start
      text = lines.slice(start - 1, end).join('')
      selection = `source lines ${start}–${end}`
    }
  }
  return { text, label: `${commit}:${path} (${selection})`, line, literal: field !== undefined }
}

// Find exact shared subsequences, trimming identical edges before allocating the
// bounded matrix. If the remaining block is too large, retain it verbatim on
// both sides and say that it could not be aligned at this granularity.
function align(before, after, emit) {
  let start = 0
  let left = before.length
  let right = after.length
  while (start < left && start < right && before[start] === after[start]) emit('same', before[start++])
  while (left > start && right > start && before[left - 1] === after[right - 1]) {
    left--
    right--
  }
  const width = right - start + 1
  const cells = (left - start + 1) * width
  const limited = left > start && right > start && cells > MAX_CELLS
  let i = start
  let j = start
  if (left > start && right > start && !limited) {
    const scores = new Uint32Array(cells)
    for (let x = left - 1; x >= start; x--) {
      for (let y = right - 1; y >= start; y--) {
        const k = (x - start) * width + y - start
        scores[k] = before[x] === after[y] ? 1 + scores[k + width + 1] : Math.max(scores[k + width], scores[k + 1])
      }
    }
    while (i < left && j < right) {
      const k = (i - start) * width + j - start
      if (before[i] === after[j]) {
        emit('same', before[i++])
        j++
      } else if (scores[k + width] >= scores[k + 1]) emit('removed', before[i++])
      else emit('added', after[j++])
    }
  }
  while (i < left) emit('removed', before[i++])
  while (j < right) emit('added', after[j++])
  while (left < before.length) emit('same', before[left++])
  return limited
}

function tokenize(text) {
  // Words, exact line endings, and individual punctuation/whitespace characters.
  return text.match(/[\p{L}\p{M}\p{N}_]+|\r\n|[\s\S]/gu) ?? []
}

function escapeHtml(text) {
  return text.replace(/[&<>"'\r]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '\r': '&#13;',
  })[char])
}

const whitespace = new Map([[' ', 'SP'], ['\t', 'TAB'], ['\n', 'LF'], ['\r\n', 'CRLF'], ['\r', 'CR']])

function whitespaceLabel(token) {
  return whitespace.get(token) ?? (/^\s$/u.test(token)
    ? `U+${token.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}` : null)
}

function words(before, after) {
  const old = []
  const next = []
  let run = []
  let kind
  function flush() {
    if (!run.length) return
    const plain = escapeHtml(run.join(''))
    if (kind === 'same') {
      old.push(plain)
      next.push(plain)
    } else {
      const showSpaces = run.every(token => whitespaceLabel(token))
      const detail = run.map(token => {
        const label = whitespaceLabel(token)
        const escaped = escapeHtml(token)
        return label && (showSpaces || token !== ' ') ? `<span class="space" data-mark="${label}">${escaped}</span>` : escaped
      }).join('')
      const target = kind === 'removed' ? old : next
      target.push(`<mark class="${kind}">${detail}</mark>`)
    }
    run = []
  }
  const limited = align(tokenize(before), tokenize(after), (type, token) => {
    if (kind !== type) flush()
    kind = type
    run.push(token)
  })
  flush()
  return { old: old.join(''), next: next.join(''), limited }
}

function cell(draft, line, count, text) {
  if (!count) return '<td class="empty" aria-label="No corresponding text"></td>'
  const end = line + count - 1
  const number = draft.literal ? '' : `<div class="line">${line}${end > line ? `–${end}` : ''}</div>`
  return `<td>${number}<div class="draft">${text}</div></td>`
}

export function renderDiff(before, after) {
  let old = []
  let next = []
  let kind
  let oldLine = before.line
  let nextLine = after.line
  let wordLimit = false
  const rows = []
  function flush() {
    if (!old.length && !next.length) return
    const result = kind === 'same'
      ? { old: escapeHtml(old.join('')), next: escapeHtml(next.join('')) }
      : words(old.join(''), next.join(''))
    wordLimit ||= !!result.limited
    rows.push(`<tr>${cell(before, oldLine, old.length, result.old)}${cell(after, nextLine, next.length, result.next)}</tr>`)
    oldLine += old.length
    nextLine += next.length
    old = []
    next = []
  }
  const lineLimit = align(splitLines(before.text), splitLines(after.text), (type, line) => {
    const rowKind = type === 'same' ? 'same' : 'different'
    if (kind !== rowKind) flush()
    kind = rowKind
    if (type !== 'added') old.push(line)
    if (type !== 'removed') next.push(line)
  })
  flush()
  const status = before.text === after.text ? 'No differences in the selected text.' : 'Differences in the selected text.'
  const limit = [
    lineLimit && 'line',
    wordLimit && 'word',
  ].filter(Boolean).join(' and ')
  const detail = limit ? `<p>Fine alignment by ${limit} was skipped in a large block; all selected text is shown.</p>` : ''
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ballot language diff</title>
<style>
  body { margin: 1.5rem; font: 1rem/1.5 system-ui, sans-serif; color: #24292f; background: #fff; }
  .comparison { overflow-x: auto; }
  .comparison:focus-visible { outline: 2px solid; outline-offset: 3px; }
  table { width: 100%; min-width: 32rem; table-layout: fixed; border-collapse: collapse; }
  td, th { width: 50%; border: 1px solid #afb8c1; padding: .5rem; text-align: left; vertical-align: top; }
  th, .empty { background: #f6f8fa; }
  .source, .line, .draft { font-family: ui-monospace, monospace; overflow-wrap: anywhere; }
  .line { color: #49535e; font-size: .85rem; }
  .draft { white-space: break-spaces; unicode-bidi: plaintext; }
  mark { color: inherit; }
  .removed { background: #ffdad7; text-decoration: line-through; }
  .added { background: #ccf1d0; text-decoration: underline; }
  .space::before { content: attr(data-mark); font: .66rem system-ui, sans-serif; border: 1px solid; padding: 0 .1em; }
</style>
</head>
<body>
<h1>Ballot language diff</h1>
<p>Ballot status and correspondence of the excerpts: <strong>UNVERIFIED</strong>. This report only compares the selected text.</p>
<p>${status} <mark class="removed">Removed</mark> from Before; <mark class="added">added</mark> in After. Boxed labels show changed whitespace.</p>
${detail}
<div class="comparison" tabindex="0" role="region" aria-label="Side-by-side comparison">
<table>
<thead><tr><th scope="col">Before<br><span class="source">${escapeHtml(before.label)}</span></th><th scope="col">After<br><span class="source">${escapeHtml(after.label)}</span></th></tr></thead>
<tbody>${rows.join('\n')}</tbody>
</table>
</div>
</body>
</html>
`
}

function run(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      'before-lines': { type: 'string' },
      'after-lines': { type: 'string' },
      'before-text-line': { type: 'string' },
      'after-text-line': { type: 'string' },
    },
  })
  if (values.help) return usage
  if (positionals.length !== 2) throw new Error('provide two committed drafts; see --help')
  const [before, after] = ['before', 'after'].map((side, i) => {
    try {
      return readDraft(positionals[i], values[`${side}-lines`], values[`${side}-text-line`])
    } catch (error) {
      throw new Error(`${side}: ${error.message}`)
    }
  })
  return renderDiff(before, after)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.stdout.write(run(process.argv.slice(2)))
  } catch (error) {
    console.error(`UNVERIFIED: ${error.message}`)
    process.exitCode = 1
  }
}

/**
 * Changelog from merged pull requests.
 * Reads the JSON that `origin pr list --state merged --json number,title,mergedAt` prints,
 * from a file argument or from standard input, and writes Markdown to standard output.
 * It reads no repo history and writes no file.
 *
 *   origin pr list --state merged --limit 200 --json number,title,mergedAt | node scripts/changelog.mjs > CHANGELOG.md
 *
 * `scripts/changelog.titles.json` maps a pull request number to a replacement title.
 * `scripts/changelog.notes.md` is appended as written.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))

export function day(iso) {
  return new Date(iso).toISOString().slice(0, 10)
}

export function renderChangelog(prs, { titles = {}, notes = '', asOf } = {}) {
  const merged = prs
    .filter((pr) => pr && Number.isInteger(pr.number) && pr.mergedAt && Number.isFinite(Date.parse(pr.mergedAt)))
    .sort((a, b) => Date.parse(b.mergedAt) - Date.parse(a.mergedAt) || b.number - a.number)
  const lines = [
    '# Changelog',
    '',
    `Generated from merged pull requests${asOf ? ` as of ${asOf}` : ''}. ${merged.length} merged. Dates are the UTC merge date, newest first. Only a merged pull request is listed. Open, draft, and closed-unmerged pull requests are not.`,
    '',
    'Regenerate with:',
    '',
    '```bash',
    'origin pr list --state merged --limit 200 --json number,title,mergedAt | npm run --silent changelog -- --as-of YYYY-MM-DD > CHANGELOG.md',
    '```',
  ]
  let current = ''
  for (const pr of merged) {
    const when = day(pr.mergedAt)
    if (when !== current) {
      current = when
      lines.push('', `## ${when}`, '')
    }
    const title = String(titles[pr.number] ?? pr.title).trim()
    lines.push(`- ${title} (#${pr.number})`)
  }
  if (notes.trim()) lines.push('', notes.trim())
  return `${lines.join('\n')}\n`
}

function readOptional(name) {
  const path = join(HERE, name)
  return existsSync(path) ? readFileSync(path, 'utf8') : ''
}

export function parseArgs(argv) {
  const out = { file: null, asOf: undefined }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--as-of') {
      out.asOf = argv[i + 1]
      i += 1
    } else if (!argv[i].startsWith('--')) {
      out.file = argv[i]
    } else {
      throw new Error(`unknown option ${argv[i]}`)
    }
  }
  return out
}

export function build(input, asOf) {
  const prs = JSON.parse(input)
  if (!Array.isArray(prs)) throw new Error('expected a JSON list of pull requests')
  const titlesText = readOptional('changelog.titles.json')
  return renderChangelog(prs, {
    titles: titlesText ? JSON.parse(titlesText) : {},
    notes: readOptional('changelog.notes.md'),
    asOf,
  })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  try {
    const { file, asOf } = parseArgs(process.argv.slice(2))
    process.stdout.write(build(readFileSync(file ?? 0, 'utf8'), asOf))
  } catch (error) {
    console.error(`changelog: ${error.message}`)
    process.exit(1)
  }
}

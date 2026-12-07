import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { contrast } from '../../packages/shared/a11y.mjs'
import { isPublicRecord } from '../../scripts/solstice/common.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const pages = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.html'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)
  .filter((rel) => !rel.includes('node_modules'))
  .filter((rel) => !isPublicRecord(rel))

/**
 * Pages that skip a heading level or lack a main landmark on purpose or by record.
 * Each is flagged in docs/a11y-pass-2026-12.md. Charter pages carry sealed text, so their markup is left as it is.
 */
const HEADING_SKIPS = new Set(['packages/runtime/charter.html', 'packages/runtime/charter-v7.html'])
const NO_MAIN = new Set(['packages/runtime/index.html'])

const strip = (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')

test('there are pages to check', () => {
  assert.ok(pages.length >= 20)
})

for (const rel of pages) {
  test(`${rel}: lang, title, h1, landmark, alt text, heading order, button names`, () => {
    const html = strip(readFileSync(join(root, rel), 'utf8'))
    assert.match(html, /<html[^>]*\blang="[a-z-]+"/i, 'html lang')
    assert.match(html, /<title>[^<]*\S[^<]*<\/title>/i, 'title')
    assert.ok((html.match(/<h1[\s>]/gi) ?? []).length >= 1, 'an h1')
    if (!NO_MAIN.has(rel)) assert.equal((html.match(/<main[\s>]/gi) ?? []).length, 1, 'one main landmark')
    for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) assert.match(tag, /\balt=/i, `alt text on ${tag.slice(0, 60)}`)
    if (!HEADING_SKIPS.has(rel)) {
      let last = 0
      for (const [, level] of html.matchAll(/<h([1-6])[\s>]/gi)) {
        const n = Number(level)
        assert.ok(last === 0 || n <= last + 1, `heading jumps from h${last} to h${n}`)
        last = n
      }
    }
    for (const [, attrs, inner] of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
      const named = /aria-label=|aria-labelledby=|title=/i.test(attrs) || inner.replace(/<[^>]*>/g, '').trim().length > 0
      assert.ok(named, `a button with no name: ${attrs.slice(0, 60)}`)
    }
    assert.match(html, /class="skip(?:-link)?"/, 'a skip link')
  })
}

test('parchment text and the folio rule clear their contrast floors', () => {
  const page = readFileSync(join(root, 'blueprints/index.html'), 'utf8')
  const ink = /data-theme="parchment"[\s\S]*?--ink-dim:\s*(#[0-9a-f]{6})/i.exec(page)[1]
  const accent = /data-theme="parchment"[\s\S]*?--accent:\s*(#[0-9a-f]{6})/i.exec(page)[1]
  assert.ok(contrast(ink, '#e6d7ba') >= 4.5, 'dim text on the raised parchment')
  assert.ok(contrast(ink, '#efe4ce') >= 4.5, 'dim text on the parchment chrome')
  assert.ok(contrast(accent, '#efe4ce') >= 4.5, 'accent text on the parchment chrome')
  const folio = readFileSync(join(root, 'chronicle-atlas/folio.mjs'), 'utf8')
  const rule = /--rule:\s*(#[0-9a-f]{6})/i.exec(folio)[1]
  assert.ok(contrast(rule, '#fbf7ef') >= 3, 'the folio rule against the paper')
})

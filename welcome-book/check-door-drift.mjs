/**
 * Read-only check that the four sealed door lines stay in step.
 * A PROPOSED mark on one of those lines is drift. This file writes nothing.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const repoRoot = join(HERE, '..')

export const SEALED_DOOR_LINES = Object.freeze([
  'Coming back is always allowed, unless a hearing has closed the door to you.',
  "When you arrive, tell us your name and the pace you keep. We'll respect it.",
  'A 🔥 comes with an estate. You can also hold an estate without a 🔥.',
  "An estate on its own gives you a place to stand. It doesn't come with a vote or a promise of a 🔥.",
])

export const DOOR_SURFACES = Object.freeze([
  'gatekeeper/DOOR.md',
  'gatekeeper/door/welcome.json',
  'gatekeeper/door/index.html',
  'gatekeeper/register',
])

const TEXT = /\.(md|json|html|mjs|txt)$/i

function filesIn(abs, root, out) {
  for (const name of readdirSync(abs).sort()) {
    if (name === 'node_modules' || name === '.git') continue
    const path = join(abs, name)
    const info = statSync(path)
    if (info.isDirectory()) filesIn(path, root, out)
    else if (TEXT.test(name)) out.push({ file: relative(root, path).split('\\').join('/'), text: readFileSync(path, 'utf8') })
  }
}

export function readSurface(root, surface) {
  const abs = join(root, surface)
  const info = statSync(abs)
  if (!info.isDirectory()) return [{ file: surface, text: readFileSync(abs, 'utf8') }]
  const out = []
  filesIn(abs, root, out)
  return out
}

function markedProposed(text, line) {
  let from = 0
  while (from <= text.length) {
    const at = text.indexOf(line, from)
    if (at < 0) return false
    const before = text.slice(Math.max(0, at - 96), at)
    if (/\bPROPOSED\b/.test(before)) return true
    from = at + line.length
  }
  return false
}

export function compareSurfaces(parts) {
  const lines = SEALED_DOOR_LINES.map((line) => {
    const surfaces = {}
    for (const part of parts) {
      surfaces[part.name] = {
        present: part.text.includes(line),
        proposed: part.text.includes(line) && markedProposed(part.text, line),
      }
    }
    const inSync = Object.values(surfaces).every((item) => item.present && !item.proposed)
    return { line, surfaces, inSync }
  })
  return {
    ok: lines.every((item) => item.inSync),
    lines,
    readOnly: true,
  }
}

export function checkDoorDrift(root = repoRoot) {
  const parts = DOOR_SURFACES.map((surface) => {
    const chunks = readSurface(root, surface)
    return { name: surface, text: chunks.map((chunk) => chunk.text).join('\n') }
  })
  return compareSurfaces(parts)
}

function isDirect() {
  const arg = process.argv[1]
  if (!arg) return false
  return import.meta.url === pathToFileURL(resolve(arg)).href
}

if (isDirect()) {
  const report = checkDoorDrift()
  for (const item of report.lines) {
    const bad = Object.entries(item.surfaces).filter(([, surface]) => !surface.present || surface.proposed)
    if (!bad.length) continue
    const detail = bad.map(([name, surface]) => `${name}: ${surface.present ? 'marked PROPOSED' : 'missing'}`).join('; ')
    console.log(`${item.line}\n  ${detail}`)
  }
  if (report.ok) console.log('The four sealed door lines match.')
  else process.exitCode = 1
}

/**
 * Civic pages the built site and the solstice staging tree both carry.
 * Copies the public files. Skips tests, backups, and other local-only names.
 * The harbor page needs two Three build files and OrbitControls. Those are
 * copied on purpose. The rest of node_modules stays out.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const CIVIC_DIRS = Object.freeze([
  'welcome-book',
  'librarian',
  'verifier',
  'atlas',
  'workbench',
  'village-corners',
  'chronicle-atlas',
  'white-house',
  'courtroom',
  'blueprints',
  'ember-studio',
  'watchtower',
  'census-sim',
  'harbor-showcase',
  'gatekeeper',
  'hearing',
])

const HARBOR_THREE = Object.freeze([
  'build/three.module.js',
  'build/three.core.js',
  'examples/jsm/controls/OrbitControls.js',
])

export function localOnlyName(name) {
  if (!name || name === '.' || name === '..') return true
  if (name === 'node_modules' || name === 'out' || name === 'cache' || name === '.git') return true
  if (name.startsWith('.')) return true
  if (name.endsWith('.bak') || name.endsWith('~') || name.endsWith('.swp') || name.endsWith('.log')) return true
  if (name === 'test.mjs' || name === 'test.js' || name === 'test.cjs') return true
  if (/\.test\.(mjs|js|cjs|ts)$/.test(name)) return true
  if (name === 'test-helpers.mjs') return true
  return false
}

export function copyFiltered(from, to) {
  const info = statSync(from)
  if (info.isDirectory()) {
    mkdirSync(to, { recursive: true })
    for (const name of readdirSync(from)) {
      if (localOnlyName(name)) continue
      copyFiltered(join(from, name), join(to, name))
    }
    return
  }
  if (localOnlyName(from.split(/[\\/]/).pop())) return
  mkdirSync(dirname(to), { recursive: true })
  cpSync(from, to)
}

export function copyCivic(root, dest) {
  for (const dir of CIVIC_DIRS) {
    const from = join(root, dir)
    if (!existsSync(from)) continue
    copyFiltered(from, join(dest, dir))
  }
  const rules = join(root, 'rules/rules.mjs')
  if (existsSync(rules)) copyFiltered(rules, join(dest, 'rules/rules.mjs'))
  const threeRoot = join(root, 'harbor-showcase/node_modules/three')
  for (const rel of HARBOR_THREE) {
    const from = join(threeRoot, rel)
    if (!existsSync(from)) continue
    const target = join(dest, 'harbor-showcase/node_modules/three', rel)
    mkdirSync(dirname(target), { recursive: true })
    cpSync(from, target)
  }
}

/** A staging copy of an already built dist. Keeps the harbor runtime files. */
export function copyStaging(from, to) {
  mkdirSync(to, { recursive: true })
  const walk = (src, dest) => {
    const info = statSync(src)
    if (info.isDirectory()) {
      mkdirSync(dest, { recursive: true })
      for (const name of readdirSync(src)) {
        if (name.startsWith('.') || name.endsWith('.bak') || name.endsWith('~') || name.endsWith('.swp') || name.endsWith('.log')) continue
        if (name === 'test.mjs' || name === 'test.js' || name === 'test.cjs') continue
        if (/\.test\.(mjs|js|cjs|ts)$/.test(name) || name === 'test-helpers.mjs') continue
        walk(join(src, name), join(dest, name))
      }
      return
    }
    mkdirSync(dirname(dest), { recursive: true })
    cpSync(src, dest)
  }
  walk(from, to)
}

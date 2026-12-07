/**
 * Charter invariants for the clean-room gate.
 * Leaf stays pinned at 0. The mint script refuses to broadcast.
 * Sealed-shelf paths and other repository names stay out of house text.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { check, houseSlug, readJson, rollup } from './common.mjs'

const HOME_MARK = `${'/'}${'Users'}${'/'}`
const HOME_DIR = `${'/'}${'home'}${'/'}`
const TILDE = `${'~'}${'/'}`
const SHELF = `${'sealed-'}${'shelf/'}`
const SHELF_WIN = `${'sealed-'}${'shelf\\'}`

function sealedPattern() {
  const literal = (part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // The drive prefix is a class, not a literal. Escaping it would look for the brackets.
  const drive = '[A-Za-z]:\\\\Users\\\\'
  const home = [literal(HOME_MARK), literal(HOME_DIR), literal(TILDE), drive].join('|')
  const shelf = [literal(SHELF), literal(SHELF_WIN)].join('|')
  return {
    home: new RegExp(`(?:^|[\\s\`'"(=:])(?:${home})`),
    shelf: new RegExp(shelf, 'i'),
  }
}

function remotePattern() {
  const host = ['github.com', 'gitlab.com', 'bitbucket.org'].join('|')
  return new RegExp(`(?:${host.replace(/\./g, '\\.')})[/:]([A-Za-z0-9_.-]+)\\/([A-Za-z0-9_.-]+)`, 'gi')
}

export function checkLeafPin(root) {
  const rel = 'leaf/mint/pin.json'
  if (!existsSync(join(root, rel))) return check('leaf-pin', 'fail', 'Leaf pin file is missing', [rel])
  let pin
  try {
    pin = readJson(root, rel)
  } catch (error) {
    return check('leaf-pin', 'fail', 'Leaf pin file does not parse', [`${rel}: ${error.message}`])
  }
  const problems = []
  if (pin.pinnedSupply !== 0) problems.push('pinnedSupply is not 0')
  if (pin.keeperPlansToMint !== false) problems.push('a mint is planned')
  if (pin.deployed !== false) problems.push('the mint is marked deployed')
  if (pin.mintPaused !== true) problems.push('the mint is not paused')
  if (pin.pinEngaged !== true) problems.push('the supply pin is not engaged')
  if (typeof pin.label !== 'string' || !pin.label.includes('NOT DEPLOYED')) problems.push('the idle label is missing')
  if (problems.length) return check('leaf-pin', 'fail', 'Leaf is not pinned at 0', problems.map((line) => `${rel}: ${line}`))
  return check('leaf-pin', 'pass', 'Leaf supply is pinned at 0')
}

export function checkMintIdle(root) {
  const tokenRel = 'leaf/mint/src/LeafToken.sol'
  const tokenPath = join(root, tokenRel)
  const problems = []
  if (!existsSync(tokenPath)) {
    problems.push(`${tokenRel}: token source is missing`)
  } else {
    const token = readFileSync(tokenPath, 'utf8')
    if (!/PINNED_SUPPLY\s*=\s*0\b/.test(token)) problems.push(`${tokenRel}: PINNED_SUPPLY is not 0`)
    if (!/bool\s+public\s+pinEngaged\s*=\s*true\b/.test(token)) problems.push(`${tokenRel}: pinEngaged does not start true`)
    if (!/bool\s+public\s+mintPaused\s*=\s*true\b/.test(token)) problems.push(`${tokenRel}: mintPaused does not start true`)
  }
  const scriptDir = join(root, 'leaf/mint/script')
  const scripts = existsSync(scriptDir) ? readdirSync(scriptDir).filter((name) => name.endsWith('.sol')) : []
  if (scripts.length === 0) problems.push('leaf/mint/script: no idle refusal script')
  for (const name of scripts) {
    const rel = `leaf/mint/script/${name}`
    const text = readFileSync(join(root, rel), 'utf8')
    if (/startBroadcast|\.broadcast\s*\(/.test(text)) problems.push(`${rel}: broadcast call`)
    if (!/revert\s+NotDeployed\b/.test(text)) problems.push(`${rel}: script does not refuse deployment`)
  }
  if (problems.length) return check('mint-idle', 'fail', 'an active Leaf mint path is unlocked', problems)
  return check('mint-idle', 'pass', 'mint path stays idle')
}

export function scanSealedPaths(docs) {
  const pattern = sealedPattern()
  const hits = []
  for (const doc of docs) {
    if (pattern.home.test(doc.text)) hits.push(`${doc.rel}: home-directory path`)
    pattern.home.lastIndex = 0
    if (pattern.shelf.test(doc.text)) hits.push(`${doc.rel}: sealed-shelf path`)
    pattern.shelf.lastIndex = 0
  }
  return hits
}

export function scanSisterRepos(docs, house, extraNames = []) {
  const remote = remotePattern()
  const ownerRe = new RegExp(`(?:^|[^A-Za-z0-9_.-])${house.owner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/([A-Za-z0-9_.-]+)`, 'gi')
  const hits = []
  const names = extraNames.filter((name) => name && name.toLowerCase() !== house.repo.toLowerCase())
  for (const doc of docs) {
    for (const match of doc.text.matchAll(remote)) {
      const repo = match[2].replace(/\.git$/i, '')
      if (repo.toLowerCase() === house.repo.toLowerCase()) continue
      const line = `${doc.rel}: other repository ${match[1]}/${repo}`
      if (!hits.includes(line)) hits.push(line)
    }
    for (const match of doc.text.matchAll(ownerRe)) {
      const repo = match[1].replace(/\.git$/i, '')
      if (repo.toLowerCase() === house.repo.toLowerCase()) continue
      const line = `${doc.rel}: other repository ${house.owner}/${repo}`
      if (!hits.includes(line)) hits.push(line)
    }
    for (const name of names) {
      const nameRe = new RegExp(`(?:^|[^A-Za-z0-9_.-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[^A-Za-z0-9_.-]|$)`, 'i')
      if (nameRe.test(doc.text)) {
        const line = `${doc.rel}: sister name ${name}`
        if (!hits.includes(line)) hits.push(line)
      }
    }
  }
  return hits
}

export function checkCharter(root, docs, options = {}) {
  const house = options.house || houseSlug(root)
  const sealed = scanSealedPaths(docs)
  const sisters = scanSisterRepos(docs, house, options.sisterNames || [])
  const checks = [
    checkLeafPin(root),
    checkMintIdle(root),
    sealed.length
      ? check('sealed-paths', 'fail', `sealed-shelf or home paths are present (${sealed.length})`, sealed)
      : check('sealed-paths', 'pass', 'no sealed-shelf path'),
    sisters.length
      ? check('sister-repos', 'fail', `unrelated repository references are present (${sisters.length})`, sisters)
      : check('sister-repos', 'pass', 'no sister-repository reference'),
  ]
  const rolled = rollup(checks)
  return {
    id: 'charter',
    title: 'Charter invariants',
    status: rolled.status,
    checks,
  }
}

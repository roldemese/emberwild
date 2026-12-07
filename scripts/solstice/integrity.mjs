/**
 * Structural checks: JSON, local links, script imports, and footprint.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { isBuiltin } from 'node:module'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { check, formatBytes, isVendor, readJson, rollup } from './common.mjs'
import { isNewRecordJson } from './records.mjs'

const SCRIPT_EXT = new Set(['.mjs', '.js', '.cjs', '.ts', '.tsx'])
const RESOLVE_EXT = ['.mjs', '.js', '.cjs', '.ts', '.tsx', '.json']
const ASSET_EXT = new Set([
  '.html', '.css', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp',
  '.gltf', '.glb', '.bin', '.wasm', '.mp3', '.ogg', '.wav', '.ico',
])
const MACHINE_PREFIX = new RegExp(`^/(?:${['agent', 'opt', 'Users', 'home', 'tmp', 'var', 'usr', 'private'].join('|')})/`)

export function importSpecifiers(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1')
  const specs = []
  const re = /(?:^|\n)\s*import\s+(?:type\s+)?(?:[\s\S]*?\sfrom\s+)?['"]([^'"]+)['"]|(?:^|\n)\s*export\s+(?:type\s+)?[\s\S]*?\sfrom\s+['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const match of text.matchAll(re)) specs.push(match[1] || match[2] || match[3])
  return [...new Set(specs)]
}

export function linksIn(text) {
  const stripped = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')
  const found = []
  const push = (value) => {
    if (value) found.push(value.trim())
  }
  for (const match of stripped.matchAll(/!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) push(match[1])
  for (const match of stripped.matchAll(/(?:^|[^!])\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) push(match[1])
  for (const match of stripped.matchAll(/\[[^\]]*\]\(<([^>\s]+)>\)/g)) push(match[1])
  for (const match of stripped.matchAll(/^\s*\[[^\]]+\]:\s+(\S+)/gm)) push(match[1])
  for (const match of stripped.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) push(match[1])
  return found
}

function insideRoot(root, full) {
  const base = resolve(root)
  const target = resolve(full)
  return target === base || target.startsWith(base + sep)
}

function fileExists(full) {
  if (!existsSync(full)) return false
  try {
    return statSync(full).isFile()
  } catch {
    return false
  }
}

export function resolveRelative(root, fromRel, spec) {
  const base = normalize(join(root, dirname(fromRel), spec))
  if (!insideRoot(root, base)) return { ok: false, outside: true }
  if (fileExists(base)) return { ok: true }
  for (const ext of RESOLVE_EXT) {
    if (fileExists(base + ext)) return { ok: true }
  }
  for (const ext of RESOLVE_EXT) {
    if (fileExists(join(base, `index${ext}`))) return { ok: true }
  }
  return { ok: false, outside: false }
}

function siteCandidates(root, pathname) {
  const rel = pathname.replace(/^\/+/, '')
  const candidates = [join(root, rel), join(root, 'packages/runtime', rel)]
  if (rel.startsWith('reference/')) candidates.push(join(root, 'assets', rel))
  if (rel.startsWith('island/')) candidates.push(join(root, 'gatekeeper', rel.slice('island/'.length)))
  if (rel.startsWith('shared/')) candidates.push(join(root, 'packages', rel))
  return candidates
}

function siteFileExists(root, spec) {
  let pathOnly
  try {
    pathOnly = decodeURIComponent(spec.split('#')[0].split('?')[0])
  } catch {
    return false
  }
  if (!pathOnly.startsWith('/')) return false
  return siteCandidates(root, pathOnly).some((full) => insideRoot(root, full) && fileExists(full))
}

export function linkTargetOk(root, fromRel, raw) {
  if (/^(https?:|mailto:|data:|javascript:|ember:|#)/i.test(raw)) return { skip: true }
  if (MACHINE_PREFIX.test(raw)) return { skip: true }
  const pathOnly = decodeURIComponent(raw.split('#')[0].split('?')[0])
  if (!pathOnly || pathOnly === '/') return { skip: true }
  if (raw.startsWith('/')) {
    const ok = siteCandidates(root, pathOnly).some((full) => insideRoot(root, full) && fileExists(full))
    return { skip: false, ok }
  }
  const resolved = resolveRelative(root, fromRel, pathOnly)
  return { skip: false, ok: resolved.ok }
}

function declaredPackages(root, files) {
  const names = new Set()
  for (const rel of files) {
    if (!rel.endsWith('package.json') || isVendor(rel)) continue
    try {
      const pkg = readJson(root, rel)
      if (typeof pkg.name === 'string') names.add(pkg.name)
      for (const key of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
        for (const name of Object.keys(pkg[key] || {})) names.add(name)
      }
    } catch {
      // JSON parse reports this on its own check.
    }
  }
  return names
}

function packageName(spec) {
  if (spec.startsWith('@')) return spec.split('/').slice(0, 2).join('/')
  return spec.split('/')[0]
}

function dirBytes(dir) {
  if (!existsSync(dir)) return null
  let bytes = 0
  let files = 0
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const full = join(current, name)
      const st = statSync(full)
      if (st.isDirectory()) walk(full)
      else {
        bytes += st.size
        files += 1
      }
    }
  }
  walk(dir)
  return { bytes, files }
}

export function checkJson(root, files) {
  const problems = []
  let count = 0
  for (const rel of files) {
    // New record files are parsed by the act and bill check, which fails preflight
    // without printing record values.
    if (!rel.endsWith('.json') || isVendor(rel) || isNewRecordJson(rel)) continue
    count += 1
    try {
      readJson(root, rel)
    } catch (error) {
      const detail = rel === 'welcome-book/acts.json' ? 'expected readable JSON' : error.message
      problems.push(`${rel}: ${detail}`)
    }
  }
  if (problems.length) return check('json', 'fail', `JSON files failed to parse (${problems.length})`, problems)
  return check('json', 'pass', `JSON files parse (${count})`)
}

export function checkLinks(root, docs) {
  const problems = []
  const outside = []
  let count = 0
  for (const doc of docs) {
    if (!doc.rel.endsWith('.md') && !doc.rel.endsWith('.html')) continue
    for (const raw of linksIn(doc.text)) {
      if (MACHINE_PREFIX.test(raw)) {
        const pathOnly = decodeURIComponent(raw.split('#')[0].split('?')[0])
        if (pathOnly && !existsSync(pathOnly)) outside.push(`${doc.rel}: ${pathOnly}`)
        continue
      }
      let result
      try {
        result = linkTargetOk(root, doc.rel, raw)
      } catch {
        problems.push(`${doc.rel}: unreadable link`)
        continue
      }
      if (result.skip) continue
      count += 1
      if (!result.ok) problems.push(`${doc.rel}: ${raw.split('?')[0]}`)
    }
  }
  if (problems.length) {
    return check('links', 'fail', `local links do not resolve (${problems.length})`, [...problems, ...outside])
  }
  if (outside.length) {
    return check('links', 'warn', `links point outside the repository (${outside.length})`, outside)
  }
  return check('links', 'pass', `local links resolve (${count})`)
}

export function checkImports(root, docs, files) {
  const declared = declaredPackages(root, files)
  const missing = []
  const outside = []
  let count = 0
  for (const doc of docs) {
    if (!SCRIPT_EXT.has(extname(doc.rel).toLowerCase())) continue
    for (const spec of importSpecifiers(doc.text)) {
      count += 1
      if (spec.startsWith('.')) {
        const resolved = resolveRelative(root, doc.rel, spec)
        if (!resolved.ok && resolved.outside) outside.push(`${doc.rel}: ${spec}`)
        else if (!resolved.ok) missing.push(`${doc.rel}: ${spec}`)
        continue
      }
      if (spec.startsWith('/') || /^[A-Za-z]:[\\/]/.test(spec)) {
        // A leading slash is a site URL (/shared/plain-nav.mjs), mapped like a link.
        // A filesystem path that is not on that map still leaves the tree.
        if (spec.startsWith('/') && siteFileExists(root, spec)) continue
        if (!insideRoot(root, spec) || !fileExists(spec)) outside.push(`${doc.rel}: ${spec}`)
        continue
      }
      if (isBuiltin(spec)) continue
      if (!declared.has(packageName(spec))) missing.push(`${doc.rel}: ${spec}`)
    }
  }
  if (missing.length) {
    return check('imports', 'fail', `script imports do not resolve (${missing.length})`, [...missing, ...outside])
  }
  if (outside.length) {
    return check('imports', 'warn', `script imports leave the repository (${outside.length})`, outside)
  }
  return check('imports', 'pass', `script imports resolve (${count})`)
}

export function checkFootprint(root, files) {
  let assetBytes = 0
  let assetFiles = 0
  let contentBytes = 0
  let contentFiles = 0
  for (const rel of files) {
    if (isVendor(rel)) continue
    const full = join(root, rel)
    if (!existsSync(full)) continue
    const st = statSync(full)
    if (!st.isFile()) continue
    if (rel.startsWith('content/') && rel.endsWith('.json')) {
      contentBytes += st.size
      contentFiles += 1
      continue
    }
    if (ASSET_EXT.has(extname(rel).toLowerCase())) {
      assetBytes += st.size
      assetFiles += 1
    }
  }
  const bundle = dirBytes(join(root, 'dist'))
  const bundleText = bundle ? `bundle ${formatBytes(bundle.bytes)} across ${bundle.files} files` : 'bundle not built'
  const summary = `static ${formatBytes(assetBytes)} across ${assetFiles} files, content ${formatBytes(contentBytes)} across ${contentFiles} files, ${bundleText}`
  return check('footprint', 'pass', summary)
}

export function checkIntegrity(root, files, docs) {
  const checks = [
    checkJson(root, files),
    checkLinks(root, docs),
    checkImports(root, docs, files),
    checkFootprint(root, files),
  ]
  const rolled = rollup(checks)
  return {
    id: 'integrity',
    title: 'Structural and asset integrity',
    status: rolled.status,
    checks,
  }
}

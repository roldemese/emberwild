/**
 * Privacy check for the estate issuance record.
 * Scans the register, the eight estate files, and the issuance script.
 * It looks for legal-name fields, a household name other than the estate
 * phrase, mail, phone, street, and signature lines.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname } from 'node:path'

const HOUSEHOLD = "the Keeper's household estate"

const OWN_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** The Keeper's and the household's town names, read from the roll so none is written here. */
function rollNameRules(root) {
  const path = [join(root, 'content', 'seats.json'), join(OWN_ROOT, 'content', 'seats.json')].find((candidate) => existsSync(candidate))
  if (!path) return []
  const seats = JSON.parse(readFileSync(path, 'utf8')).seats || []
  const rules = []
  const keeperName = seats.find((seat) => seat.office === 'Keeper')?.townName
  if (typeof keeperName === 'string' && keeperName.trim()) {
    rules.push({ name: 'Keeper town name', re: new RegExp(`\\b${keeperName.trim()}\\b`) })
  }
  const second = seats.find((seat) => seat.seat === 2)?.townName
  if (typeof second === 'string' && second.trim()) {
    rules.push({ name: 'second estate town name', re: new RegExp(`\\b${second.trim()}\\b`) })
  }
  return rules
}

const FORBIDDEN = [
  { name: 'email', re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { name: 'phone', re: /\b\d{3}[-.]\d{3}[-.]\d{4}\b/ },
  { name: 'street', re: /\b\d{1,6}\s+\p{L}+(?:\s+\p{L}+)?\s+(?:Street|Avenue|Ave|Road|Boulevard|Blvd|Lane|Drive)\b/u },
  { name: 'signature', re: /\b(?:signature|signed by)\b/i },
  { name: 'legal-name field', re: /\b(?:legalName|familyName|family name)\b/ },
]

export function filesToScan(root) {
  const estates = join(root, 'estates')
  if (!existsSync(estates)) return []
  const out = []
  for (const name of readdirSync(estates)) {
    const full = join(estates, name)
    if (!statSync(full).isFile()) continue
    if (name.endsWith('.md') || name === 'holdings.mjs') out.push(full)
  }
  for (const sub of ['issuance', 'holdings']) {
    const dir = join(estates, sub)
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue
    for (const name of readdirSync(dir)) {
      if (name.endsWith('.md') || name.endsWith('.json')) out.push(join(dir, name))
    }
  }
  const script = join(root, 'scripts', 'issue_first_eight.mjs')
  if (existsSync(script)) out.push(script)
  return out
}

export function checkPrivacy(root) {
  const findings = []
  const files = filesToScan(root)
  const rules = [...rollNameRules(root), ...FORBIDDEN]
  if (files.length === 0) findings.push('no estate files to check')
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    for (const rule of rules) {
      if (rule.re.test(text)) findings.push(`${file}: ${rule.name}`)
    }
    if (file.endsWith(`${join('estates', 'household.md')}`) && !text.includes(HOUSEHOLD)) {
      findings.push(`${file}: household estate phrase missing`)
    }
  }
  return { ok: findings.length === 0, findings, files: files.length }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const result = checkPrivacy(OWN_ROOT)
  if (!result.ok) {
    for (const finding of result.findings) console.error(finding)
    process.exit(1)
  }
  console.log(`privacy check: pass (${result.files} files)`)
}

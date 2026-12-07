/**
 * Validation of council act and bill records. A malformed entry fails
 * preflight. Diagnostics use file names and structural locations, never
 * record values or exception messages.
 */
import { readFileSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, sep } from 'node:path'
import { check, rollup } from './common.mjs'
import { readDraftActs } from './draft-data.mjs'

const INDEX = 'welcome-book/acts.json'
const DRAFTS = 'council/proposed/language.mjs'
const DIRECTORY = 'council/records/'
const SCHEMA = `${DIRECTORY}record.schema.json`
const KINDS = { D: 'decree', C: 'custom', M: 'manner' }
const ACTIVE = new Set(['SEALED', 'IN_FORCE'])
const PROPOSED = new Set(['PROPOSED', 'PROPOSED AMENDMENT'])
const STATUSES = new Set([...ACTIVE, ...PROPOSED, 'PROCLAIMED', 'APPROVED_NOT_PASSED'])
const PATH = /^(?:[A-Za-z0-9_][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_][A-Za-z0-9_.-]*$/

export function isNewRecordJson(file) {
  return file.startsWith(DIRECTORY) && file.endsWith('.json') && file !== SCHEMA
}

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value) => typeof value === 'string' && /\S/.test(value)
const positiveInt = (value) => Number.isSafeInteger(value) && value > 0
const actId = (value) => typeof value === 'string' && /^[DCM]-[1-9][0-9]*$/.test(value)
const relativePath = (value) => typeof value === 'string' && PATH.test(value)

function readInside(root, file) {
  const base = realpathSync(root)
  const path = realpathSync(join(base, file))
  const rel = relative(base, path)
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel) || !statSync(path).isFile()) throw new Error()
  return new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path))
}

function issuesFor(problems, file) {
  const display = JSON.stringify(file).slice(1, -1)
  return (at, message) => problems.push(`${display}${at.startsWith(':') ? '' : '#'}${at}: ${message}`)
}

function parseJson(root, file, issue) {
  try {
    return { data: JSON.parse(readInside(root, file)) }
  } catch {
    issue('', 'expected readable JSON')
    return null
  }
}

function unique(value, seen, at, issue) {
  if (!text(value)) return
  if (seen.has(value)) issue(at, 'duplicate ID')
  seen.add(value)
}

function rowList(rows, at, issue, validate, { nonempty = false } = {}) {
  if (!Array.isArray(rows) || (nonempty && !rows.length)) {
    issue(at, nonempty ? 'expected a nonempty array' : 'expected an array')
    return
  }
  rows.forEach((row, i) => {
    const loc = `${at}/${i}`
    if (!object(row)) issue(loc, 'expected an object')
    else validate(row, loc, i)
  })
}

function contentRow(row, at, issue, ids) {
  for (const key of ['id', 'title', 'text']) {
    if (!text(row[key])) issue(`${at}/${key}`, 'expected nonblank text')
  }
  unique(row.id, ids, `${at}/id`, issue)
}

function sourceReader(root, files) {
  const cache = new Map()
  return (file) => {
    if (!relativePath(file) || !files.has(file)) return null
    if (!cache.has(file)) {
      try {
        cache.set(file, readInside(root, file).split(/\r\n|\n|\r/))
      } catch {
        cache.set(file, null)
      }
    }
    return cache.get(file)
  }
}

function validateIndex(index, issue, sourceLines) {
  if (!object(index)) return issue('', 'expected an index object')
  const compiledFrom = new Set()
  if (!Array.isArray(index.compiledFrom) || !index.compiledFrom.length) {
    issue('/compiledFrom', 'expected a nonempty source list')
  } else {
    index.compiledFrom.forEach((file, i) => {
      if (file === INDEX || !sourceLines(file)) issue(`/compiledFrom/${i}`, 'expected a readable repository source file')
      else compiledFrom.add(file)
    })
  }

  const ids = new Set()
  const requireSource = (file, at) => {
    if (!compiledFrom.has(file)) issue(at, 'expected a readable source listed in compiledFrom')
  }
  rowList(index.acts, '/acts', issue, (row, loc) => {
    if (!actId(row.id) || row.series !== KINDS[row.id[0]] || !positiveInt(row.number) || String(row.number) !== row.id.slice(2)) {
      issue(`${loc}/id`, 'expected ID, series, and number to agree')
    }
    unique(row.id, ids, `${loc}/id`, issue)
    if (ACTIVE.has(row.status)) {
      if (row.active !== true) issue(`${loc}/active`, 'expected active status to agree with active flag')
      for (const key of ['title', 'text']) {
        if (!text(row[key])) issue(`${loc}/${key}`, 'expected nonblank text')
      }
      if (row.ewt !== null && !text(row.ewt)) issue(`${loc}/ewt`, 'expected an EWT label or null')
      requireSource(row.source, `${loc}/source`)
      const clauseIds = new Set()
      rowList(row.clauses, `${loc}/clauses`, issue, (clause, at) => contentRow(clause, at, issue, clauseIds), { nonempty: true })
    } else if (row.status === 'NOT_RECORDED') {
      if (row.active !== false) issue(`${loc}/active`, 'expected inactive placeholder')
      for (const key of ['title', 'text', 'source', 'ewt']) {
        if (row[key] !== null) issue(`${loc}/${key}`, 'expected null on an unrecorded placeholder')
      }
      if (!Array.isArray(row.clauses) || row.clauses.length) issue(`${loc}/clauses`, 'expected no clauses on an unrecorded placeholder')
    } else {
      issue(`${loc}/status`, 'unexpected act-index status')
    }
  }, { nonempty: true })

  const ruleIds = new Set()
  rowList(index.notInForce, '/notInForce', issue, (row, loc) => {
    if (!text(row.id)) issue(`${loc}/id`, 'expected nonblank text')
    unique(row.id, ruleIds, `${loc}/id`, issue)
    if (!text(row.title)) issue(`${loc}/title`, 'expected nonblank text')
    if (row.status !== 'APPROVED_NOT_PASSED' || row.active !== false) issue(`${loc}/status`, 'expected an inactive rule')
    requireSource(row.source, `${loc}/source`)
  })
}

function validateDrafts(acts, issue) {
  if (!object(acts) || !Object.keys(acts).length) return issue('/ACTS', 'expected a nonempty record map')
  const ids = new Set()
  // Use ordinals: keys and values from the source need not be public.
  Object.entries(acts).forEach(([key, row], i) => {
    const loc = `/ACTS[${i}]`
    if (!object(row)) return issue(loc, 'expected an object')
    if (!Object.values(KINDS).includes(row.kind)) issue(`${loc}/kind`, 'unexpected kind')
    const numbered = actId(row.id)
    const named = PROPOSED.has(row.status) && typeof row.id === 'string' && /^[A-Z][A-Z0-9_]*$/.test(row.id)
    if ((!numbered && !named) || (numbered && row.kind !== KINDS[row.id[0]])) issue(`${loc}/id`, 'expected a draft label or an ID matching the kind')
    unique(row.id, ids, `${loc}/id`, issue)
    if (row.flag !== key) issue(`${loc}/flag`, 'expected flag to match the record key')
    for (const field of ['title', 'place']) {
      if (!text(row[field])) issue(`${loc}/${field}`, 'expected nonblank text')
    }
    if (!PROPOSED.has(row.status) && !ACTIVE.has(row.status)) issue(`${loc}/status`, 'unexpected proposal status')
    if (ACTIVE.has(row.status) && !text(row.source)) issue(`${loc}/source`, 'expected a source label for an active entry')
    if (row.cites !== null && !text(row.cites)) issue(`${loc}/cites`, 'expected a citation label or null')
    if (!Array.isArray(row.amends) || row.amends.some((value) => !text(value))) issue(`${loc}/amends`, 'expected a list of amendment labels')
    const sectionIds = new Set()
    rowList(row.sections, `${loc}/sections`, issue, (section, at) => contentRow(section, at, issue, sectionIds), { nonempty: true })
  })
}

function closedShape(value, required, optional, at, issue) {
  for (const key of required) {
    if (!Object.hasOwn(value, key)) issue(`${at}/${key}`, 'required field is missing')
  }
  if (Object.keys(value).some((key) => !required.includes(key) && !optional.includes(key))) {
    issue(at, 'unexpected field')
  }
}

function validateSource(source, at, issue, sourceLines) {
  if (!object(source)) return issue(at, 'expected a source object')
  closedShape(source, ['file', 'line'], ['endLine'], at, issue)
  const { file, line, endLine = line } = source
  if (!relativePath(file) || file.startsWith(DIRECTORY) || file === INDEX) {
    issue(`${at}/file`, 'expected a repository-relative path outside the record inputs')
    return
  }
  const lines = sourceLines(file)
  if (!lines) {
    issue(`${at}/file`, 'expected a readable repository source file')
    return
  }
  if (!positiveInt(line) || !positiveInt(endLine) || line > endLine || endLine > lines.length) {
    issue(at, 'expected an in-bounds source line or line range')
    return
  }
  const quote = lines.slice(line - 1, endLine).join('\n')
  if (!text(quote)) {
    issue(at, 'expected nonblank source lines')
    return
  }
  return quote
}

function validateRecord(row, issue, sourceLines, ids) {
  if (!object(row)) return issue('', 'expected a record object')
  closedShape(row, ['schemaVersion', 'recordType', 'id', 'kind', 'status', 'title', 'source', 'sections'], [], '', issue)
  if (row.schemaVersion !== 1) issue('/schemaVersion', 'expected schema version 1')
  if (!['act', 'bill'].includes(row.recordType)) issue('/recordType', 'expected an act or bill')
  if (!Object.values(KINDS).includes(row.kind)) issue('/kind', 'unexpected kind')
  const validId = row.recordType === 'act'
    ? actId(row.id) && row.kind === KINDS[row.id[0]]
    : typeof row.id === 'string' && /^Bill [1-9][0-9]*[A-Z]?$/.test(row.id)
  if (!validId) issue('/id', 'expected an ID matching the record type and kind')
  else unique(row.id, ids, '/id', issue)
  if (row.status === 'UNVERIFIED') {
    if (row.title !== null && !text(row.title)) issue('/title', 'expected nonblank text or null')
    if (row.source !== null) validateSource(row.source, '/source', issue, sourceLines)
    if (!Array.isArray(row.sections) || row.sections.length) issue('/sections', 'expected no sections for an UNVERIFIED record')
    return
  }
  if (!STATUSES.has(row.status)) issue('/status', 'unexpected record status')
  if (!text(row.title)) issue('/title', 'expected nonblank text')
  validateSource(row.source, '/source', issue, sourceLines)
  const sectionIds = new Set()
  rowList(row.sections, '/sections', issue, (section, at) => {
    closedShape(section, ['id', 'title', 'text', 'source'], [], at, issue)
    contentRow(section, at, issue, sectionIds)
    const quote = validateSource(section.source, `${at}/source`, issue, sourceLines)
    if (quote !== undefined && text(section.text) && section.text !== quote) issue(`${at}/text`, 'does not match the cited source lines')
  }, { nonempty: true })
}

export function checkCouncilRecords(root, files) {
  const problems = []
  const fileSet = new Set(files)
  const sourceLines = sourceReader(root, fileSet)
  const records = [...fileSet].filter((file) => file === INDEX || isNewRecordJson(file)).sort()
  const ids = new Set()
  for (const file of records) {
    const issue = issuesFor(problems, file)
    const parsed = parseJson(root, file, issue)
    if (!parsed) continue
    if (file === INDEX) validateIndex(parsed.data, issue, sourceLines)
    else validateRecord(parsed.data, issue, sourceLines, ids)
  }
  if (fileSet.has(DRAFTS)) {
    const issue = issuesFor(problems, DRAFTS)
    let result
    try {
      result = readDraftActs(readInside(root, DRAFTS))
    } catch {
      issue('', 'expected a readable proposal module')
    }
    if (result?.errorLine) issue(`:${result.errorLine}`, 'expected a static ACTS record map')
    else if (result) validateDrafts(result.acts, issue)
  }
  const count = records.length + Number(fileSet.has(DRAFTS))
  const checks = [problems.length
    ? check('record-shape', 'fail', `Malformed act or bill records (${problems.length} issues)`, problems)
    : check('record-shape', 'pass', `Act and bill record inputs checked (${count} files)`)]
  return { id: 'council-records', title: 'Council act and bill records', status: rollup(checks).status, checks }
}

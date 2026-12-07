/**
 * Guest register commands. Data only. Nothing here is executed from a knock.
 */
import { filterMail } from '../mail/filter.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  addGuest,
  applyForCitizenship,
  checkIdentity,
  emptyRegister,
  endMailBatch,
  openHearing,
  recordHearingOutcome,
  recordKnock,
  refuse,
  requestLeave,
  welcome,
} from './register.mjs'

const file = join(dirname(fileURLToPath(import.meta.url)), 'guests.json')

function load() {
  if (!existsSync(file)) return emptyRegister()
  return JSON.parse(readFileSync(file, 'utf8'))
}

function save(register) {
  writeFileSync(file, `${JSON.stringify(register, null, 2)}\n`)
}

function flag(argv, name) {
  const index = argv.indexOf(name)
  return index === -1 ? '' : argv[index + 1] || ''
}

export function run(argv = process.argv.slice(2)) {
  const command = argv[0]
  const register = load()
  if (command === 'add') {
    const next = addGuest(register, {
      guest_name: flag(argv, '--name'),
      human_public_account: flag(argv, '--account'),
      first_knock_pt: flag(argv, '--at'),
      one_line_summary: flag(argv, '--summary'),
    })
    save(next.register)
    return next.guest
  }
  const id = flag(argv, '--id')
  if (command === 'check') {
    save(checkIdentity(register, id, flag(argv, '--at'), flag(argv, '--say-so')))
    return { guest_id: id, second_seat_check: true }
  }
  if (command === 'hear') {
    save(openHearing(register, id, flag(argv, '--note'), flag(argv, '--at')))
    return { guest_id: id, status: 'under hearing' }
  }
  if (command === 'outcome') {
    save(recordHearingOutcome(register, id, {
      seat: flag(argv, '--by'),
      result: flag(argv, '--result'),
      at: flag(argv, '--at'),
      keeper_ref: flag(argv, '--keeper-ref'),
    }))
    return { guest_id: id, kind: 'hearing-outcome' }
  }
  if (command === 'welcome') {
    save(welcome(register, id, { admitted_by: flag(argv, '--by'), welcomed_pt: flag(argv, '--at') }))
    return { guest_id: id, status: 'welcomed' }
  }
  if (command === 'refuse') {
    save(refuse(register, id, flag(argv, '--at')))
    return { guest_id: id, status: 'refused' }
  }
  if (command === 'leave') {
    save(requestLeave(register, id, flag(argv, '--at')))
    return { guest_id: id, status: 'left' }
  }
  if (command === 'apply') {
    save(applyForCitizenship(register, id, flag(argv, '--at')))
    return { guest_id: id, status: 'applied', granted: false }
  }
  if (command === 'batch') {
    const batch = runBatch(JSON.parse(flag(argv, '--knocks') || '[]'), register)
    save(batch.register)
    return { results: batch.results }
  }
  throw new Error('Use add, check, hear, outcome, welcome, refuse, leave, apply, or batch.')
}

function fromMail(knock) {
  if (knock.from == null && knock.text == null && knock.to == null) return null
  return filterMail({
    from: knock.from || '',
    to: knock.to || '',
    text: knock.text || knock.raw || '',
  })
}

export function runBatch(knocks, register = emptyRegister()) {
  const ordered = [...knocks].sort((a, b) => String(a.at).localeCompare(String(b.at)))
  const results = []
  let book = register
  for (const knock of ordered) {
    const filtered = fromMail(knock)
    const raw = filtered ? filtered.raw : knock.raw
    const sender = filtered ? filtered.sender_key : knock.sender_key
    if (filtered && (!filtered.accepted || filtered.refused)) {
      try {
        const tally = recordKnock(book, 'not a knock', knock.at, sender)
        book = tally.register
      } catch (error) {
        results.push({ at: knock.at, ok: false, error: error.message })
        continue
      }
      results.push({ at: knock.at, ok: false, error: 'The mail filter refused the knock.' })
      continue
    }
    try {
      const next = recordKnock(book, raw, knock.at, sender)
      book = next.register
      results.push({ at: knock.at, ok: true, recorded: next.recorded })
    } catch (error) {
      results.push({ at: knock.at, ok: false, error: error.message })
    }
  }
  if (ordered.length) endMailBatch(String(ordered[ordered.length - 1].at).slice(0, 10))
  return { register: book, results }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const result = run()
  process.stdout.write(`${JSON.stringify(result)}\n`)
}

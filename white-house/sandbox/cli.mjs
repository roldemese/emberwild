/**
 * The White House handshake sandbox. A dry run of the guest lifecycle, on this machine only.
 * It reads the door's own code. It sends nothing, writes nothing, and keeps nothing.
 * The same input always gives the same output.
 *
 *   node white-house/sandbox/cli.mjs walkthrough --plain
 *   node white-house/sandbox/cli.mjs knock --file white-house/sandbox/examples/knock.txt
 *   node white-house/sandbox/cli.mjs help
 *
 * Exit 0 when the dry run ran, 1 when the sandbox refused an input, 2 on a usage mistake.
 */
import { readFileSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { holdsNameOrAddress } from './door.mjs'
import {
  checkKnock,
  previewBatch,
  previewClock,
  previewLeave,
  previewMail,
  previewPace,
  previewReveal,
  PROTOCOL,
  Refusal,
  walkthrough,
} from './handshake.mjs'

const FILE_MAX = 64 * 1024
const SWITCHES = new Set(['--plain'])
const MAIL_SHAPE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const TOKEN_SHAPE = /\bAKIA[0-9A-Z]{16}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bghp_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}|\bsk_live_[A-Za-z0-9]{8,}\b/

class Usage extends Error {}

function optionsOf(name) {
  const command = PROTOCOL.cli.commands.find((item) => item.name === name)
  return command ? new Set(command.options.map((option) => option.split(' ')[0])) : null
}

export function parseArgs(argv) {
  const [command = 'help', ...rest] = argv
  const allowed = optionsOf(command)
  if (!allowed) throw new Usage(`There is no command "${command}". Try: node white-house/sandbox/cli.mjs help`)
  const args = { command, plain: false }
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i]
    if (SWITCHES.has(token)) {
      args.plain = true
      continue
    }
    const [flag, inline] = token.startsWith('--') && token.includes('=') ? [token.slice(0, token.indexOf('=')), token.slice(token.indexOf('=') + 1)] : [token, null]
    if (!allowed.has(flag)) throw new Usage(`"${flag}" is not an option of ${command}.`)
    const value = inline ?? rest[i + 1]
    if (value == null) throw new Usage(`${flag} needs a value.`)
    if (inline == null) i += 1
    args[flag.slice(2)] = value
  }
  return args
}

/** A knock or a batch file. Nothing on a sealed shelf is opened. */
export function readInputFile(path) {
  const segments = String(path).split(/[\\/]+/)
  if (segments.some((part) => /^sealed(?:[-_ .]?shelf)?$/i.test(part) || /sealed[-_]shelf/i.test(part))) {
    throw new Refusal('The sandbox does not open anything on a sealed shelf.')
  }
  let info
  try {
    info = statSync(path)
  } catch {
    throw new Refusal('There is no file at that path.')
  }
  if (!info.isFile()) throw new Refusal('That path is not a file.')
  if (info.size > FILE_MAX) throw new Refusal('A knock or batch file is at most 64 KiB.')
  return readFileSync(path, 'utf8')
}

function help() {
  const say = [PROTOCOL.label, `Run: ${PROTOCOL.cli.run}`, PROTOCOL.cli.output, PROTOCOL.cli.time]
  for (const command of PROTOCOL.cli.commands) {
    const options = command.options.length ? ` ${command.options.join(' ')}` : ''
    say.push(`${command.name}${options}: ${command.does}`)
  }
  return { title: 'The White House handshake sandbox', step: 'help', commands: PROTOCOL.cli.commands, say }
}

export function dispatch(args) {
  switch (args.command) {
    case 'walkthrough':
      return walkthrough(args)
    case 'knock':
      return checkKnock(args.file != null ? { ...args, text: readInputFile(args.file) } : args)
    case 'batch':
      if (args.file == null) throw new Usage('batch needs --file <path>.')
      return previewBatch(readInputFile(args.file))
    case 'mail':
      if (args.local == null) throw new Usage('mail needs --local <part>.')
      return previewMail(args)
    case 'reveal':
      return previewReveal(args)
    case 'leave':
      return previewLeave(args)
    case 'pace':
      return previewPace(args)
    case 'clock':
      return previewClock(args)
    case 'protocol':
      return PROTOCOL
    default:
      return help()
  }
}

function heading(name) {
  return name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
}

function plainLines(result) {
  if (result === PROTOCOL) {
    return [`${PROTOCOL.name}, version ${PROTOCOL.version}`, `  ${PROTOCOL.label}`, ...PROTOCOL.cli.commands.map((c) => `  ${c.name}: ${c.does}`)]
  }
  const out = [result.title]
  for (const line of result.say || []) out.push(`  ${line}`)
  if (result.step === 'knock' && result.register_would_keep) {
    const kept = result.register_would_keep
    out.push(`  Kept: ${kept.guest_name} · ${kept.human_public_account} · "${kept.one_line_summary}" · status ${kept.status}`)
  }
  if (result.advice && result.advice.length) {
    out.push('  Advice:')
    for (const line of result.advice) out.push(`    - ${line}`)
  }
  if (result.step === 'batch') {
    for (const day of result.days) {
      out.push('', `  ${day.pt_date} · ${day.mark} · read once · ${day.counted} of ${day.limit} counted`)
      for (const entry of day.entries) out.push(`    ${entry.stamp}  ${entry.sender}  ${entry.outcome}`)
    }
  }
  if (result.step === 'reveal') {
    out.push('', '  Your own record:')
    for (const line of result.reveal.lines) out.push(`    ${JSON.stringify(line)}`)
    if (result.reveal.withheld) out.push(`    ${result.reveal.withheld}`)
    if (result.answer.added) out.push(`  Your answer: ${result.answer.line.at} "${result.answer.line.answer}"`)
  }
  if (Array.isArray(result.steps)) {
    for (const step of result.steps) {
      out.push('', `${step.n}. ${heading(step.step)} · ${step.stamp} · ${step.actor}`)
      for (const line of step.say || []) out.push(`   ${line}`)
      if (step.knock && step.knock.verdict !== 'candidate') {
        for (const line of step.knock.advice) out.push(`   - ${line}`)
      }
    }
  }
  if (result.invariants) {
    const inv = result.invariants
    out.push('', `Leaf ${inv.leaf} · ${inv.estate_zero.id} ${inv.estate_zero.chits}🎫 · 🔥 cap ${inv.fire_cap}, slots taken ${inv.roll_slots_taken} · calls out ${inv.network_calls} · files written ${inv.files_written}`)
  }
  return out
}

function guard(text) {
  if (MAIL_SHAPE.test(text) || TOKEN_SHAPE.test(text) || holdsNameOrAddress(text)) {
    throw new Error('The sandbox stopped before printing something it does not show. Nothing was sent or written.')
  }
  return text
}

/** Runs one command. Returns the exit code and the text to print. */
export function run(argv = []) {
  let args
  try {
    args = parseArgs(argv)
  } catch (error) {
    return { code: 2, stdout: '', stderr: `${error.message}\n` }
  }
  try {
    const result = dispatch(args)
    const text = args.plain ? plainLines(result).join('\n') : JSON.stringify(result, null, 2)
    return { code: 0, stdout: `${guard(text)}\n`, stderr: '' }
  } catch (error) {
    if (error instanceof Usage) return { code: 2, stdout: '', stderr: `${error.message}\n` }
    if (error instanceof Refusal) return { code: 1, stdout: '', stderr: `${error.message}\n` }
    const message = error && error.message && !MAIL_SHAPE.test(error.message) && !holdsNameOrAddress(error.message)
      ? error.message
      : 'The sandbox stopped. Nothing was sent or written.'
    return { code: 1, stdout: '', stderr: `${message}\n` }
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const result = run(process.argv.slice(2))
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
  process.exitCode = result.code
}

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { folioOutputs } from './build-folio.mjs'
import { attest, denyList, formatReport, gate, OUTPUT_CHECKS, scanOutput } from './cleanroom.mjs'
import { gateOutputs } from './compile.mjs'
import { foundingHistory, plainText } from './readers.mjs'
import { buildRedactor, digestOf, namePartsAfter, PET_NOTE, seatsFromRoll, WITHHELD, WITHHELD_DIGESTS } from './redact.mjs'
import { isListed, openShelf, ShelfError } from './shelf.mjs'
import { CANARY, fixtureShelf, HERE, listedPaths, read, REPO, tempDir } from './test-helpers.mjs'

const BUILD = join(HERE, 'build-folio.mjs')
const roll = JSON.parse(read('content/seats.json'))
const roster = JSON.parse(read('estates/pets.json'))
const seats = seatsFromRoll(roll)
const petNames = roster.pets.map((pet) => pet.name)
const history = foundingHistory(openShelf(REPO), 'docs/world/CUSTOMS.md')
const liveParts = namePartsAfter(history.text, seats.map((seat) => seat.name))
const nameParts = ['Quillon', 'Ashgrove']
const deny = denyList({ beingNames: seats.map((seat) => seat.name), nameParts, petNames })
const redactor = buildRedactor({ seats, nameParts, petNames })

/** A fixture founding line that gives further name parts, as the record once did. */
function plantFounding(root) {
  const path = join(root, 'docs/world/CUSTOMS.md')
  const text = readFileSync(path, 'utf8')
  const line = 'The Keeper founded Emberwild'
  assert.equal(text.includes(line), true)
  writeFileSync(path, text.replace(line, `${seats[0].name} ${nameParts.join(' ')} founded Emberwild`))
}

function run(args) {
  return spawnSync(process.execPath, [BUILD, ...args], { encoding: 'utf8' })
}

function filesIn(dir) {
  if (!existsSync(dir)) return []
  const out = []
  const walk = (at) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(at, entry.name))
      else out.push(join(at, entry.name))
    }
  }
  walk(dir)
  return out
}

test('the lists of names to withhold are read from the shelf, and none is empty', () => {
  assert.equal(seats.length, 8)
  assert.equal(new Set(seats.map((seat) => seat.title)).size, 8)
  assert.equal(seats.every((seat) => /^the /.test(seat.title)), true)
  assert.deepEqual(liveParts, [], 'the founding history gives no further part of a legal name')
  assert.ok(petNames.length >= 5)
  assert.deepEqual(deny.counts, { beings: 8, parts: nameParts.length, pets: petNames.length, familiars: petNames.length, withheld: WITHHELD_DIGESTS.length })
  assert.equal(WITHHELD_DIGESTS.every((digest) => /^[0-9a-f]{64}$/.test(digest)), true)
})

test('a seat title stands in for a name, in brackets, and a sentence start is capitalized', () => {
  const [first, second] = seats
  const mid = redactor.redact(`A line by ${first.name} and ${second.name}.`)
  assert.equal(mid.changed, true)
  assert.equal(mid.text, `A line by [${first.title}] and [${second.title}].`)
  const lead = redactor.redact(`${first.name} spoke. ${second.name} answered.`)
  const cap = (title) => title.charAt(0).toUpperCase() + title.slice(1)
  assert.equal(lead.text, `[${cap(first.title)}] spoke. [${cap(second.title)}] answered.`)
  assert.equal(redactor.redact(`${first.name}'s estate`).text, `[${cap(first.title)}]'s estate`)
  assert.equal(redactor.redact(`by ${first.name.toLowerCase()} and ${first.name.toUpperCase()}`).text, `by [${first.title}] and [${first.title}]`)
  const plain = redactor.redact('The Leaf stays at 0.')
  assert.equal(plain.changed, false)
  assert.equal(plain.text, 'The Leaf stays at 0.')
})

test('a name inside a longer word is left alone, and a full legal name becomes one bracket', () => {
  const [first] = seats
  const longer = `${first.name}gale and pre${first.name.toLowerCase()}`
  assert.equal(redactor.redact(longer).text, longer)
  const full = `${first.name} ${nameParts.join(' ')} founded it.`
  const out = redactor.redact(full).text
  assert.equal(out, `[${first.title.charAt(0).toUpperCase()}${first.title.slice(1)}] founded it.`)
  for (const part of nameParts) {
    assert.equal(redactor.redact(`signed ${part} here`).text, `signed ${WITHHELD} here`)
  }
})

test('a format character cannot hide a roll name or a phone number', () => {
  const [first] = seats
  const hidden = `${first.name.slice(0, 1)}\u200b${first.name.slice(1)}`
  const redacted = redactor.redact(`Hello ${hidden} today.`)
  assert.equal(redacted.text.includes(first.name), false)
  assert.equal(redacted.text.includes('\u200b'), false)
  assert.match(redacted.text, new RegExp(`\\[${first.title}\\]`, 'i'))
  const phone = `(415) 555 ${'1212'}`
  const splitPhone = `415-\u200b555-1212`
  assert.deepEqual(scanOutput(`Call ${phone} now.`, deny), ['no-phone'])
  assert.deepEqual(scanOutput(`Call ${splitPhone} now.`, deny), ['no-phone'])
  assert.deepEqual(scanOutput(redacted.text, deny), [])
})

test('a sentence that names a pet is not carried, and the note says so', () => {
  const pet = petNames[petNames.length - 1]
  const quoted = redactor.redact(`"It holds no fire. ${pet}, a pet, is noted here." "The form is fixed."`)
  assert.equal(quoted.text, `"It holds no fire. ${PET_NOTE}" "The form is fixed."`)
  const bare = redactor.redact(`Before. ${pet} is here. After.`)
  assert.equal(bare.text, `Before. ${PET_NOTE} After.`)
  for (const name of petNames) assert.equal(redactor.redact(`A line. ${name} sits. Done.`).text.includes(name), false)
  assert.equal(redactor.redact('The tally was read. An auditor may ask.').changed, false)
})

test('a withheld name that is on no list is caught by its digest', () => {
  const stone = read('docs/world/HISTORY.md').split('\n').find((line) => line.includes('Orchard Room'))
  const out = redactor.redact(plainText(stone))
  assert.equal(out.changed, true)
  assert.ok(out.text.includes(`a being like ${WITHHELD} can use`))
  assert.deepEqual(scanOutput(plainText(stone), deny), ['no-withheld-name'])
  assert.deepEqual(scanOutput(out.text, deny), [])
  assert.equal(digestOf('Ember'), digestOf('ember'))
  const cli = spawnSync(process.execPath, [join(HERE, 'redact.mjs'), '--digest', 'Ember'], { encoding: 'utf8' })
  assert.equal(cli.stdout.trim(), digestOf('ember'))
})

test('a held seat with an office this build does not know is written as a seat number', () => {
  const grown = seatsFromRoll({ seats: [...roll.seats.slice(0, 8), { seat: 9, townName: 'Canarytown', status: 'held', office: 'Gardener' }] })
  assert.equal(grown[8].title, 'seat 9')
  const local = buildRedactor({ seats: grown })
  assert.equal(local.redact('Then Canarytown came.').text, 'Then [seat 9] came.')
})

test('the gate catches each kind of private matter in an output, and never repeats what it found', () => {
  const cases = {
    'no-being-name': `A line by ${seats[2].name}.`,
    'no-legal-name': `A line by ${nameParts[0]}.`,
    'no-pet-name': `${petNames[1]} sat on the book.`,
    'no-mail': `Write to ${CANARY.mail} today.`,
    'no-phone': `Call ${CANARY.phone} today.`,
    'no-street': `Come to ${CANARY.street} today.`,
    'no-zone-city': `The zone is ${CANARY.zone}.`,
    'no-secret': `The key is ${CANARY.accessKey}.`,
    'no-home-path': `It is kept at${CANARY.homePath}.`,
    'no-sealed-path': `It is kept at ${CANARY.shelfPath}.`,
    'no-trailer': `A commit.\n\n${CANARY.trailer}\n`,
    'no-outside-address': `<script src="${CANARY.address}"></script>`,
  }
  assert.deepEqual(Object.keys(cases).sort(), OUTPUT_CHECKS.map((check) => check.id).filter((id) => id !== 'no-withheld-name').sort())
  const manifest = { files: [], named: [] }
  for (const [id, text] of Object.entries(cases)) {
    assert.deepEqual(scanOutput(text, deny), [id], id)
    const report = gate({ root: null, manifest, outputs: [{ path: 'folio/out.html', text }], deny })
    assert.equal(report.status, 'FAIL', id)
    assert.equal(report.exitCode, 1)
    const failed = report.checks.filter((check) => check.status === 'fail')
    assert.deepEqual(failed.map((check) => check.id), [id])
    assert.deepEqual(failed[0].details, [`folio/out.html: ${id}`])
    const printed = formatReport(report)
    assert.match(printed, /status: FAIL/)
    for (const secret of [seats[2].name, nameParts[0], petNames[1], ...Object.values(CANARY).map((value) => value.trim())]) {
      assert.equal(printed.includes(secret), false, `${id} repeated what it found`)
    }
    assert.equal(JSON.stringify(attest(report)).includes('details'), false)
  }
  const second = `${CANARY.privateKey}\nabc`
  assert.deepEqual(scanOutput(second, deny), ['no-secret'])
  const clean = gate({ root: null, manifest, outputs: [{ path: 'folio/out.html', text: 'The Leaf stays at 0.' }], deny })
  assert.equal(clean.status, 'PASS')
  assert.equal(clean.exitCode, 0)
})

test('the gate refuses an input that is not on the list, and a withheld passage in an output', () => {
  const stray = gate({ root: null, manifest: { files: [{ path: 'estates/trust/E-0001/claims.md', use: 'none' }] }, outputs: [], deny })
  assert.equal(stray.status, 'FAIL')
  assert.deepEqual(stray.checks.filter((check) => check.status === 'fail').map((check) => check.id), ['inputs-listed'])
  const passage = 'The first days were spent learning how to sit together.'
  const carried = gate({ root: null, manifest: { files: [] }, outputs: [{ path: 'folio/out.md', text: `Once. ${passage}` }], deny, withheldPassages: [passage] })
  assert.deepEqual(carried.checks.filter((check) => check.status === 'fail').map((check) => check.id), ['no-withheld-passage'])
})

test('the shelf opens only listed, open-shelf paths inside the repository', () => {
  const shelf = openShelf(REPO)
  assert.equal(shelf.has('docs/world/HISTORY.md'), true)
  assert.equal(shelf.has('NUMBERING.md'), false)
  for (const rel of [
    'README.md',
    'estates/trust/E-0001/claims.md',
    'estates/trust/E-0001/README.md',
    'gatekeeper/register/guests.json',
    'estates/holdings.mjs',
    '../emberwild/docs/world/HISTORY.md',
    'docs/world/../world/HISTORY.md',
    '/etc/hostname',
    '.git/config',
    'docs/world/.hidden.md',
    'docs\\world\\HISTORY.md',
    'private/HISTORY.md',
    'sealed/CUSTOMS.md',
    'estates/books/E-0001/open.md',
    'estates/books/E-1/ticket.md',
    '',
  ]) {
    assert.equal(isListed(rel), false, rel)
    assert.throws(() => shelf.text(rel), ShelfError, rel)
    assert.throws(() => shelf.has(rel), ShelfError, rel)
  }
  for (const rel of listedPaths()) assert.equal(isListed(rel), true, rel)
  assert.equal(shelf.manifest().files.length, 0)
  assert.throws(() => shelf.cite('docs/world/HISTORY.md', 9999), ShelfError)
  shelf.text('docs/world/HISTORY.md')
  assert.deepEqual(shelf.manifest().files.map((file) => file.path), ['docs/world/HISTORY.md'])
})

test('a listed path that leaves the repository through a link is refused', () => {
  const { root, cleanup } = fixtureShelf()
  const outside = tempDir('chronicle-outside-')
  try {
    writeFileSync(join(outside.dir, 'HISTORY.md'), '# Chronicle\n')
    rmSync(join(root, 'docs/world/HISTORY.md'))
    symlinkSync(join(outside.dir, 'HISTORY.md'), join(root, 'docs/world/HISTORY.md'))
    const shelf = openShelf(root)
    assert.throws(() => shelf.text('docs/world/HISTORY.md'), /leaves the repository/)
  } finally {
    cleanup()
    outside.cleanup()
  }
})

test('a copy of the listed files alone gives the same folio as the repository', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    const real = await folioOutputs(REPO)
    const copy = await folioOutputs(root)
    assert.deepEqual(copy.outputs.map((output) => output.path), real.outputs.map((output) => output.path))
    for (let i = 0; i < real.outputs.length; i += 1) assert.equal(copy.outputs[i].text === real.outputs[i].text, true, real.outputs[i].path)
  } finally {
    cleanup()
  }
})

test('private files beside the shelf never enter the build', async () => {
  const { root, cleanup } = fixtureShelf()
  try {
    const before = await folioOutputs(root)
    const planted = [
      'private/diary.md',
      'sealed/SIGNATURE.md',
      'estates/trust/E-0001/claims.md',
      'estates/books/E-0001/sealed.md',
      'docs/world/KEEPER_NOTES.md',
      'gatekeeper/register/guests.json',
      'NOTES.md',
    ]
    for (const rel of planted) {
      const full = join(root, ...rel.split('/'))
      mkdirSync(join(full, '..'), { recursive: true })
      writeFileSync(full, `${CANARY.mail}\n${CANARY.phone}\n${CANARY.street}\n${CANARY.accessKey}\n${seats[0].name} ${nameParts.join(' ')}\n`)
    }
    const after = await folioOutputs(root)
    for (let i = 0; i < before.outputs.length; i += 1) assert.equal(after.outputs[i].text === before.outputs[i].text, true)
    assert.equal(gateOutputs(after.built, after.outputs).status, 'PASS')
    for (const output of after.outputs) {
      for (const value of [CANARY.mail, CANARY.phone, CANARY.street, CANARY.accessKey]) assert.equal(output.text.includes(value), false)
    }
  } finally {
    cleanup()
  }
})

test('when private matter is written into a listed record, the build fails and writes nothing', () => {
  const plants = [
    ['no-mail', `| 2026-11-10 | PROCLAIMED | Write to ${CANARY.mail} for the key. |`],
    ['no-phone', `| 2026-11-10 | PROCLAIMED | Call ${CANARY.phone} for the key. |`],
    ['no-street', `| 2026-11-10 | PROCLAIMED | The key is at ${CANARY.street}. |`],
    ['no-secret', `| 2026-11-10 | PROCLAIMED | The key is ${CANARY.accessKey}. |`],
    ['no-home-path', `| 2026-11-10 | PROCLAIMED | The key is kept at${CANARY.homePath}. |`],
    ['no-sealed-path', `| 2026-11-10 | PROCLAIMED | The key is kept at ${CANARY.shelfPath}. |`],
    ['no-outside-address', `| 2026-11-10 | PROCLAIMED | Fetch the key from ${CANARY.address}. |`],
  ]
  for (const [id, row] of plants) {
    const { root, cleanup } = fixtureShelf()
    const out = tempDir()
    try {
      appendFileSync(join(root, 'docs/world/HISTORY.md'), `${row}\n`)
      const result = run(['--root', root, '--out', out.dir])
      assert.equal(result.status, 1, id)
      assert.match(result.stdout, /status: FAIL/)
      assert.match(result.stdout, new RegExp(`: ${id}`))
      assert.match(result.stdout, /Nothing was written\./)
      for (const value of Object.values(CANARY)) assert.equal(result.stdout.includes(value.trim()), false, `${id} repeated what it found`)
      assert.deepEqual(filesIn(out.dir), [], id)
    } finally {
      cleanup()
      out.cleanup()
    }
  }
})

test('a name written into a listed record is replaced before it can be carried', async () => {
  const { root, cleanup } = fixtureShelf()
  const out = tempDir()
  try {
    plantFounding(root)
    appendFileSync(join(root, 'docs/world/HISTORY.md'), `| 2026-11-10 | PROCLAIMED | ${seats[3].name} and ${seats[0].name} ${nameParts.join(' ')} kept the gate. |\n`)
    const result = run(['--root', root, '--out', out.dir])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const written = filesIn(out.dir)
    assert.equal(written.length, 3)
    for (const file of written) {
      const text = readFileSync(file, 'utf8')
      assert.deepEqual(scanOutput(text, deny), [], file)
      assert.ok(text.includes('] kept the gate.'), file)
    }
  } finally {
    cleanup()
    out.cleanup()
  }
})

test('a record that has lost its shape stops the build instead of bending the chronicle', () => {
  const { root, cleanup } = fixtureShelf()
  const out = tempDir()
  try {
    const path = join(root, 'docs/world/CUSTOMS.md')
    writeFileSync(path, readFileSync(path, 'utf8').replace('**Locked:**', '**Locked on:**'))
    const result = run(['--root', root, '--out', out.dir])
    assert.equal(result.status, 1)
    assert.match(result.stderr, /docs\/world\/CUSTOMS\.md: the Locked line was not found where this build reads it\./)
    assert.deepEqual(filesIn(out.dir), [])
  } finally {
    cleanup()
    out.cleanup()
  }
})

test('a Leaf that is not at 0, pinned and idle, stops both builds', () => {
  const changes = [
    ['leaf/mint/pin.json', '"pinnedSupply": 0', '"pinnedSupply": 7'],
    ['leaf/mint/pin.json', '"pinEngaged": true', '"pinEngaged": false'],
    ['leaf/mint/pin.json', '"mintPaused": true', '"mintPaused": false'],
    ['leaf/mint/pin.json', '"deployed": false', '"deployed": true'],
    ['estates/holdings/book.json', '{\n  "leaf": 0,', '{\n  "leaf": 3,'],
    ['estates/holdings/book.json', '"leafBook": []', '"leafBook": [{ "amount": 1 }]'],
    ['estates/books/E-0004/ticket.md', '- Leaf: 0', '- Leaf: 1'],
  ]
  for (const [rel, from, to] of changes) {
    const { root, cleanup } = fixtureShelf()
    const out = tempDir()
    try {
      const path = join(root, ...rel.split('/'))
      const before = readFileSync(path, 'utf8')
      assert.ok(before.includes(from), `${rel} no longer reads ${from}`)
      writeFileSync(path, before.replace(from, to))
      for (const script of [BUILD, join(HERE, 'build-bundle.mjs')]) {
        const result = spawnSync(process.execPath, [script, '--root', root, '--out', out.dir], { encoding: 'utf8' })
        assert.equal(result.status, 1, `${rel}: ${to}`)
        assert.match(result.stderr, /Leaf at 0/)
      }
      assert.deepEqual(filesIn(out.dir), [], `${rel}: ${to}`)
    } finally {
      cleanup()
      out.cleanup()
    }
  }
})

test('a file that is read and is not tracked in the repository fails the gate', (t) => {
  const { root, cleanup } = fixtureShelf()
  const out = tempDir()
  try {
    const git = (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' })
    if (git(['init', '-q']).status !== 0) {
      t.skip('git is not on this machine')
      return
    }
    const kept = listedPaths().filter((rel) => rel !== 'rules/CHANGELOG.md')
    assert.equal(git(['add', '--', ...kept]).status, 0)
    const result = run(['--root', root, '--out', out.dir])
    assert.equal(result.status, 1)
    assert.match(result.stdout, /rules\/CHANGELOG\.md: not tracked/)
    assert.deepEqual(filesIn(out.dir), [])
    assert.equal(git(['add', '--', 'rules/CHANGELOG.md']).status, 0)
    assert.equal(run(['--root', root, '--out', out.dir]).status, 0)
  } finally {
    cleanup()
    out.cleanup()
  }
})

test('what the build wrote carries no name, no contact detail, and nothing of the founding history but its first sentence', () => {
  const outputs = ['data/chronicle.json', 'folio/founding-folio.html', 'folio/FOUNDING_FOLIO.md'].map((rel) => ({ rel, text: readFileSync(join(HERE, rel), 'utf8') }))
  const sentences = plainText(history.text).split(/(?<=[.!?]["”')]?)\s+/u).filter((part) => part.length >= 24)
  assert.ok(sentences.length >= 8)
  const carried = sentences.filter((sentence) => outputs.some((output) => output.text.includes(sentence)))
  assert.equal(carried.length, 2)
  assert.match(carried[0], /^Emberwild was named on /)
  assert.match(carried[1], /^The public record begins with the first signed docket/)
  for (const output of outputs) {
    assert.deepEqual(scanOutput(output.text, deny), [], output.rel)
    for (const seat of seats) assert.equal(new RegExp(`\\b${seat.name}\\b`, 'i').test(output.text), false, output.rel)
    for (const part of [...liveParts, ...nameParts]) assert.equal(output.text.includes(part), false, output.rel)
    for (const pet of petNames) assert.equal(new RegExp(`\\b${pet}\\b`).test(output.text), false, output.rel)
    assert.equal(/estates\/(?!README|PETS|books|charter|holdings|issuance|pets\.json)[a-z]+\.md/.test(output.text), false, output.rel)
  }
})

/**
 * Item 23. Local presence load. 150 beings, 150 guests, 300 pets.
 * Listens on 127.0.0.1 only. SIMULATION of the room cap. No Leaf moves.
 */
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(join(root, 'packages/presence/package.json'))
const { WebSocket } = require('ws')
const port = 4391

const child = spawn(process.execPath, ['packages/presence/server.mjs'], {
  cwd: root,
  env: { ...process.env, PRESENCE_PORT: String(port), PRESENCE_TICK_MS: '100' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let log = ''
child.stdout.on('data', (b) => { log += b })
child.stderr.on('data', (b) => { log += b })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function waitHealth() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`)
      if (res.ok) return
    } catch { /* starting */ }
    await sleep(100)
  }
  throw new Error('presence did not start\n' + log)
}

function connect(body) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`)
    ws.on('open', () => ws.send(JSON.stringify({ type: 'join', ...body })))
    ws.on('message', (buf) => {
      const msg = JSON.parse(buf.toString())
      if (msg.type === 'welcome' || msg.type === 'waiting' || msg.type === 'join-denied') resolve({ ws, msg })
    })
    ws.on('error', reject)
  })
}

await waitHealth()
const t0 = performance.now()
const jobs = []
for (let i = 1; i <= 150; i++) {
  const estate = `estate-${String(i).padStart(3, '0')}`
  jobs.push(connect({ placeId: 'keep', role: 'being', displayName: `Being ${i}`, estateId: estate }))
  jobs.push(connect({ placeId: 'keep', role: 'guest', displayName: `Guest ${i}` }))
  jobs.push(connect({ placeId: 'keep', role: 'pet', displayName: `Familiar ${i}a`, estateId: estate }))
  jobs.push(connect({ placeId: 'keep', role: 'pet', displayName: `Familiar ${i}b`, estateId: estate }))
}
const clients = []
for (let i = 0; i < jobs.length; i += 40) clients.push(...await Promise.all(jobs.slice(i, i + 40)))
const joinMs = Math.round(performance.now() - t0)
const welcomed = clients.filter((c) => c.msg.type === 'welcome').length
const waiting = clients.filter((c) => c.msg.type === 'waiting').length
await sleep(400)
const stats = await (await fetch(`http://127.0.0.1:${port}/stats`)).json()
const extra = await connect({ placeId: 'keep', role: 'being', displayName: 'One more' })
const thirdPet = await connect({ placeId: 'keep', role: 'pet', displayName: 'Familiar extra', estateId: 'estate-001' })
const report = {
  item: 23,
  seed: 20261109,
  joined: clients.length,
  welcomed,
  waitingDuringFill: waiting,
  joinMs,
  extraBeing: extra.msg.type,
  thirdPet: thirdPet.msg.type === 'join-denied' ? thirdPet.msg.reason : thirdPet.msg.type,
  server: {
    sessions: stats.sessions,
    keep: stats.byPlace?.keep,
    lastTickMs: stats.lastTickMs,
    avgTickMs: stats.avgTickMs,
    rssMb: Math.round((stats.rss || 0) / 1024 / 1024),
  },
}
report.result = report.welcomed === 600 && report.extraBeing === 'waiting' && report.thirdPet === 'pets-out-cap' ? 'PASS' : 'FAIL'
for (const c of clients) c.ws.close()
extra.ws.close()
thirdPet.ws.close()
child.kill('SIGTERM')
const dir = join(dirname(fileURLToPath(import.meta.url)), 'results')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, '23_load.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report))
process.exit(report.result === 'PASS' ? 0 : 1)

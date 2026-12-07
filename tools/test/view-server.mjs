/**
 * Start the view server on port 4317 for a browser test, then stop it.
 * A clean checkout does not need `npm start` first. The caller builds `dist/`
 * before this runs. One test holds the dist lock, so two files do not bind
 * the same port at once.
 */
import { spawn } from 'node:child_process'
import { join } from 'node:path'

const PORT = Number(process.env.EMBER_PORT || 4317)

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function takeLog(state, buf) {
  state.log += buf.toString()
  if (state.log.length > 4000) state.log = state.log.slice(-4000)
}

async function pageUp() {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/`, { signal: AbortSignal.timeout(500) })
    if (!res.ok) return false
    const text = await res.text()
    return text.includes('id="place-title"')
  } catch {
    return false
  }
}

function launch(root) {
  const state = { log: '' }
  const child = spawn(process.execPath, [join(root, 'tools/serve.mjs')], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  })
  child.stdout.on('data', (buf) => takeLog(state, buf))
  child.stderr.on('data', (buf) => takeLog(state, buf))
  return { child, state }
}

async function waitUp(child, state) {
  const start = Date.now()
  while (Date.now() - start < 20000) {
    if (child.exitCode != null) {
      throw new Error(`view server exited ${child.exitCode}\n${state.log}`)
    }
    if (await pageUp()) return
    await sleep(100)
  }
  throw new Error(`view server did not answer on port ${PORT}\n${state.log}`)
}

async function stop(child) {
  if (child.exitCode != null) return
  child.kill('SIGTERM')
  const start = Date.now()
  while (Date.now() - start < 5000) {
    if (child.exitCode != null) return
    await sleep(50)
  }
  child.kill('SIGKILL')
}

export async function withViewServer(root, fn) {
  let lastError = null
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { child, state } = launch(root)
    try {
      await waitUp(child, state)
      try {
        return await fn()
      } finally {
        await stop(child)
      }
    } catch (error) {
      await stop(child)
      lastError = error
      if (!String(error.message).includes('EADDRINUSE') && !String(state.log).includes('EADDRINUSE')) throw error
      await sleep(250)
    }
  }
  throw lastError
}

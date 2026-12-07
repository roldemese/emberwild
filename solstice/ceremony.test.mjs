import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { emberwildClock, SEASON_TABLE, stamp, YEAR_ONE_START } from '../gatekeeper/clock.mjs'
import { loadPin } from '../leaf/mint/viewer.mjs'
import { RULES, ruleById } from '../rules/rules.mjs'
import { createHearthAudio } from './audio.mjs'
import {
  ceremonyCopy,
  dismissedFrom,
  HEARTH_LIT,
  HEARTH_REST,
  OPENING_MARK,
  openingInstant,
  readPreview,
  resolveCeremony,
  toggleCeremony,
} from './ceremony.mjs'
import { mountCeremony } from './present.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const BEFORE = '2026-11-23T17:43:00Z'
const MINUTE_BEFORE = '2026-12-21T20:49:59Z'
const DAY_TWO = '2026-12-22T08:30:00Z'
const BEYOND = '2029-06-01T12:00:00Z'

function hashFile(rel) {
  return createHash('sha256').update(readFileSync(join(root, rel))).digest('hex')
}

test('before the solstice the ceremony stays dark', () => {
  const state = resolveCeremony({ now: BEFORE, search: '' })
  assert.equal(state.active, false)
  assert.equal(state.opened, false)
  assert.equal(state.rehearsal, false)
  assert.equal(state.hearthScale, HEARTH_REST)
  assert.equal(state.clock.era, 'countdown')
  assert.equal(state.clock.day < 0, true)
})

test('the second before the opening is still dark', () => {
  const state = resolveCeremony({ now: MINUTE_BEFORE })
  assert.equal(state.active, false)
  assert.equal(emberwildClock(MINUTE_BEFORE).era, 'countdown')
  assert.equal(emberwildClock(MINUTE_BEFORE).day, -1)
})

test('the opening instant lights Year 1, Season 1, Day 1', () => {
  const state = resolveCeremony({ now: YEAR_ONE_START })
  assert.equal(openingInstant(), YEAR_ONE_START)
  assert.equal(state.active, true)
  assert.equal(state.opened, true)
  assert.equal(state.rehearsal, false)
  assert.equal(state.hearthScale, HEARTH_LIT)
  assert.equal(state.clock.era, 'year')
  assert.equal(state.clock.year, 1)
  assert.equal(state.clock.season, 1)
  assert.equal(state.clock.day, 1)
  assert.equal(state.mark, OPENING_MARK)
  assert.equal(state.stamp, stamp(YEAR_ONE_START))
  assert.equal(state.stamp, 'Y1 S1 D1 · 12:50 PM EWT')
  assert.deepEqual(state.lines, [
    'Year 1, Season 1, Day 1',
    'Y1 S1 D1 · 12:50 PM EWT',
    'The solstice opening. The hearth is lit.',
  ])
})

test('after the solstice the ceremony stays lit and the banner still names the opening', () => {
  for (const at of [DAY_TWO, BEYOND]) {
    const state = resolveCeremony({ now: at })
    assert.equal(state.active, true, at)
    assert.equal(state.opened, true, at)
    assert.equal(state.rehearsal, false, at)
    assert.equal(state.lines[0], OPENING_MARK, at)
    assert.equal(state.stamp, 'Y1 S1 D1 · 12:50 PM EWT', at)
  }
  assert.equal(resolveCeremony({ now: DAY_TWO }).clock.day, 2)
  assert.equal(resolveCeremony({ now: BEYOND }).clock.era, 'year')
  assert.equal(resolveCeremony({ now: BEYOND }).clock.year > 1, true)
})

test('a preview query rehearses the opening before the solstice', () => {
  assert.equal(readPreview('?solstice=preview'), true)
  assert.equal(readPreview('solstice=preview&place=keep'), true)
  assert.equal(readPreview('?solstice=1'), false)
  assert.equal(readPreview('?solstice=Preview'), false)
  assert.equal(readPreview(''), false)
  const state = resolveCeremony({ now: BEFORE, search: '?solstice=preview' })
  assert.equal(state.active, true)
  assert.equal(state.opened, false)
  assert.equal(state.rehearsal, true)
  assert.equal(state.hearthScale, HEARTH_LIT)
  assert.equal(state.line, 'Rehearsal of the solstice opening.')
  assert.equal(state.copy.rehearse, 'Rehearse opening')
})

test('the rehearse toggle lights the ceremony, and dismiss puts it out', () => {
  const dark = resolveCeremony({ now: BEFORE, search: '' })
  const rehearsal = toggleCeremony(dark, 'show')
  assert.equal(rehearsal.active, true)
  assert.equal(rehearsal.rehearsal, true)
  assert.equal(rehearsal.rehearsing, true)
  const hidden = toggleCeremony(rehearsal, 'dismiss')
  assert.equal(hidden.active, false)
  assert.equal(hidden.dismissed, true)
  assert.equal(hidden.hearthScale, HEARTH_REST)
  const again = toggleCeremony(hidden, 'toggle')
  assert.equal(again.active, true)
  assert.equal(again.rehearsal, true)
  const off = toggleCeremony(again, 'toggle')
  assert.equal(off.active, false)
})

test('preview and the real opening both dismiss cleanly and can be shown again', () => {
  const preview = resolveCeremony({ now: BEFORE, search: '?solstice=preview' })
  const previewOff = toggleCeremony(preview, 'dismiss')
  assert.equal(previewOff.active, false)
  assert.equal(previewOff.preview, true)
  const previewOn = toggleCeremony(previewOff, 'show')
  assert.equal(previewOn.active, true)
  assert.equal(previewOn.rehearsal, true)

  const opened = resolveCeremony({ now: YEAR_ONE_START, search: '' })
  const closed = toggleCeremony(opened, 'toggle')
  assert.equal(closed.active, false)
  assert.equal(closed.opened, true)
  assert.equal(closed.copy.rehearse, 'Show the opening')
  const restored = toggleCeremony(closed, 'show')
  assert.equal(restored.active, true)
  assert.equal(restored.rehearsal, false)
  assert.equal(restored.line, 'The solstice opening. The hearth is lit.')
})

test('the banner uses plain words', () => {
  for (const rehearsal of [false, true]) {
    const copy = ceremonyCopy(rehearsal, true)
    for (const text of Object.values(copy)) {
      assert.equal(String(text).includes('!'), false, text)
    }
  }
  assert.equal(dismissedFrom('dismissed'), true)
  assert.equal(dismissedFrom(''), false)
  assert.equal(dismissedFrom(null), false)
})

test('a bad timestamp is refused and the clock table is left as it was', () => {
  const seasons = SEASON_TABLE.length
  const instant = YEAR_ONE_START
  assert.throws(() => resolveCeremony({ now: 'not-a-time' }), /timestamp/)
  assert.equal(SEASON_TABLE.length, seasons)
  assert.equal(YEAR_ONE_START, instant)
  assert.equal(SEASON_TABLE[0].at, '2026-03-20T14:46:00.000Z')
})

test('Leaf stays pinned at 0 and the rules are untouched', () => {
  const watched = ['rules/rules.mjs', 'leaf/mint/pin.json', 'fire/mint.mjs']
  const before = Object.fromEntries(watched.map((rel) => [rel, hashFile(rel)]))
  const pinBefore = JSON.stringify(loadPin())
  const rulesBefore = JSON.stringify(RULES)
  const sampleId = RULES[0].id
  const sample = JSON.stringify(ruleById(sampleId))

  const dark = resolveCeremony({ now: BEFORE, search: '' })
  toggleCeremony(dark, 'show')
  resolveCeremony({ now: YEAR_ONE_START, search: '?solstice=preview' })
  toggleCeremony(resolveCeremony({ now: DAY_TWO }), 'dismiss')

  assert.equal(JSON.stringify(loadPin()), pinBefore)
  assert.equal(loadPin().pinnedSupply, 0)
  assert.equal(JSON.stringify(RULES), rulesBefore)
  assert.equal(JSON.stringify(ruleById(sampleId)), sample)
  for (const rel of watched) assert.equal(hashFile(rel), before[rel], rel)

  const here = dirname(fileURLToPath(import.meta.url))
  for (const name of readdirSync(here)) {
    if (!name.endsWith('.mjs') || name.endsWith('.test.mjs')) continue
    const text = readFileSync(join(here, name), 'utf8')
    assert.equal(/from\s+['"][^'"]*leaf\//.test(text), false, name)
    assert.equal(/from\s+['"][^'"]*rules\//.test(text), false, name)
    assert.equal(/from\s+['"][^'"]*fire\//.test(text), false, name)
    assert.equal(text.includes('Co-authored-by'), false, name)
    assert.equal(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text), false, name)
    assert.equal(/\.(mp3|wav|ogg|flac)\b/i.test(text), false, name)
  }
})

function fakeAudio() {
  const made = []
  function node(kind) {
    const gain = {
      value: 1,
      setValueAtTime(v) { gain.value = v },
      exponentialRampToValueAtTime(v) { gain.value = v },
    }
    const entry = {
      kind,
      gain,
      frequency: { value: 0 },
      Q: { value: 0 },
      type: '',
      buffer: null,
      loop: false,
      started: false,
      stopped: false,
      connect() { return entry },
      disconnect() {},
      start() { entry.started = true },
      stop() { entry.stopped = true },
    }
    made.push(entry)
    return entry
  }
  const ctx = {
    currentTime: 0,
    sampleRate: 1000,
    state: 'suspended',
    destination: {},
    resume() {
      ctx.state = 'running'
      return Promise.resolve()
    },
    createGain: () => node('gain'),
    createOscillator: () => node('osc'),
    createBufferSource: () => node('buffer'),
    createBiquadFilter: () => node('filter'),
    createBuffer(_channels, length) {
      return { length, getChannelData: () => new Float32Array(length) }
    },
  }
  return { ctx, made }
}

test('hearth sound stays muted until an explicit enable, then chimes once', async () => {
  let built = 0
  let latest = null
  const hearth = createHearthAudio(() => {
    built += 1
    latest = fakeAudio()
    return latest.ctx
  })
  assert.equal(hearth.muted, true)
  assert.equal(hearth.chimed, false)
  assert.equal(hearth.contextStarted(), false)
  assert.equal(built, 0)

  assert.equal(hearth.enable(), true)
  assert.equal(built, 1)
  assert.equal(latest.ctx.state, 'running')
  assert.equal(hearth.muted, false)
  assert.equal(hearth.chimed, true)
  const oscillators = () => latest.made.filter((node) => node.kind === 'osc' && node.started).length
  const beds = () => latest.made.filter((node) => node.kind === 'buffer' && node.loop && node.started).length
  assert.equal(oscillators(), 3)
  assert.equal(beds(), 1)
  assert.equal(latest.made.some((node) => node.kind === 'buffer' && !node.loop && node.started), true)

  hearth.enable()
  assert.equal(oscillators(), 3)

  hearth.disable()
  assert.equal(hearth.muted, true)
  assert.equal(latest.made.filter((node) => node.kind === 'buffer' && node.loop && node.stopped).length, 1)
  const afterStop = latest.made.length
  await new Promise((resolve) => setTimeout(resolve, 280))
  assert.equal(latest.made.length, afterStop)

  hearth.arm()
  hearth.enable()
  assert.equal(oscillators(), 6)
  hearth.disable()
})

function fakeDocument(search = '') {
  const elements = []
  const storage = new Map()
  function make(tag) {
    const node = {
      tag,
      id: '',
      hidden: false,
      className: '',
      textContent: '',
      type: '',
      width: 0,
      height: 0,
      style: {},
      dataset: {},
      attributes: {},
      listeners: {},
      children: [],
      append(...kids) { node.children.push(...kids) },
      setAttribute(key, value) { node.attributes[key] = String(value) },
      addEventListener(type, fn) { node.listeners[type] = fn },
      remove() { node.removed = true },
      getBoundingClientRect() { return { width: 320, height: 180, top: 0, left: 0, right: 320, bottom: 180 } },
      getContext() {
        return { clearRect() {}, beginPath() {}, arc() {}, fill() {} }
      },
      click() { node.listeners.click?.() },
    }
    elements.push(node)
    return node
  }
  const body = {
    append() {},
    classList: {
      classes: new Set(),
      toggle(name, on) { if (on) this.classes.add(name); else this.classes.delete(name) },
      remove(...names) { for (const name of names) this.classes.delete(name) },
    },
  }
  return {
    body,
    head: { append() {} },
    createElement: make,
    getElementById(id) { return elements.find((node) => node.id === id) || null },
    defaultView: {
      location: { search },
      sessionStorage: {
        getItem(key) { return storage.has(key) ? storage.get(key) : null },
        setItem(key, value) { storage.set(key, String(value)) },
        removeItem(key) { storage.delete(key) },
      },
      matchMedia() { return { matches: false } },
    },
  }
}

test('the mounted ceremony rehearses, stays quiet, and dismisses without leftover sound', () => {
  const doc = fakeDocument('?solstice=preview')
  let audioBuilt = 0
  const view = mountCeremony({
    document: doc,
    now: () => new Date(BEFORE),
    search: () => '?solstice=preview',
    reducedMotion: () => true,
    audioContext: () => {
      audioBuilt += 1
      return fakeAudio().ctx
    },
  })
  try {
    const state = view.getState()
    assert.equal(state.active, true)
    assert.equal(state.rehearsal, true)
    assert.equal(view.hearthScale(), HEARTH_LIT)
    assert.equal(doc.getElementById('solstice-banner').hidden, false)
    assert.equal(doc.getElementById('solstice-mark').textContent, OPENING_MARK)
    assert.equal(doc.getElementById('solstice-stamp').textContent, 'Y1 S1 D1 · 12:50 PM EWT')
    assert.equal(doc.getElementById('solstice-line').textContent, 'Rehearsal of the solstice opening.')
    assert.equal(doc.getElementById('solstice-sound').textContent, 'Hear the hearth')
    assert.equal(doc.getElementById('solstice-sound').attributes['aria-pressed'], 'false')
    assert.equal(audioBuilt, 0)
    doc.getElementById('solstice-sound').click()
    assert.equal(audioBuilt, 1)
    assert.equal(doc.getElementById('solstice-sound').textContent, 'Hearth quiet')
    doc.getElementById('solstice-toggle').click()
    assert.equal(view.getState().active, false)
    assert.equal(doc.getElementById('solstice-banner').hidden, true)
    assert.equal(doc.getElementById('solstice-rehearse').hidden, false)
    assert.equal(doc.getElementById('solstice-rehearse').textContent, 'Rehearse opening')
    doc.getElementById('solstice-rehearse').click()
    assert.equal(view.getState().active, true)
    assert.equal(view.getState().rehearsal, true)
  } finally {
    view.destroy()
  }
})

test('without a preview the mount stays dark until the opening, including a stored dismissal', () => {
  const doc = fakeDocument('')
  const stored = doc.defaultView.sessionStorage
  stored.setItem('emberwild-solstice-opening', 'dismissed')
  const view = mountCeremony({
    document: doc,
    now: () => new Date(YEAR_ONE_START),
    search: () => '',
    showIdleToggle: true,
    reducedMotion: () => true,
    audioContext: () => fakeAudio().ctx,
  })
  try {
    assert.equal(view.getState().active, false)
    assert.equal(view.hearthScale(), HEARTH_REST)
    assert.equal(doc.getElementById('solstice-banner').hidden, true)
    assert.equal(doc.getElementById('solstice-rehearse').textContent, 'Show the opening')
    doc.getElementById('solstice-rehearse').click()
    assert.equal(view.getState().active, true)
    assert.equal(view.getState().rehearsal, false)
    assert.equal(stored.getItem('emberwild-solstice-opening'), null)
  } finally {
    view.destroy()
  }
})

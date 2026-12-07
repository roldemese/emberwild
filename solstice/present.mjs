/**
 * Ceremony layer for the view: amber wash, rising embers, a short banner,
 * and a hearth sound control that stays quiet until it is clicked.
 */
import { createHearthAudio } from './audio.mjs'
import { DISMISS_MARK, dismissedFrom, resolveCeremony, toggleCeremony } from './ceremony.mjs'

const STORAGE_KEY = 'emberwild-solstice-opening'

const STYLE = `
#solstice-root { position: fixed; inset: 0; z-index: 1; pointer-events: none; }
#solstice-glow {
  position: absolute; inset: 0;
  background:
    radial-gradient(ellipse at 50% 78%, rgba(255, 168, 74, 0.55), rgba(232, 120, 42, 0.22) 36%, transparent 70%),
    radial-gradient(ellipse at 50% 110%, rgba(255, 196, 120, 0.4), transparent 54%);
  opacity: 0;
}
#solstice-root[data-active="true"] #solstice-glow { opacity: 1; }
#solstice-embers { position: absolute; inset: 0; width: 100%; height: 100%; }
#solstice-banner, #solstice-rehearse {
  position: fixed; z-index: 6; pointer-events: auto;
  font-family: Palatino, "Palatino Linotype", Georgia, serif;
  color: #f3e6d0;
}
#solstice-banner {
  top: 152px; left: 50%; transform: translateX(-50%);
  width: min(28rem, calc(100% - 28px));
  background: rgba(28, 20, 14, 0.92);
  border: 1px solid #e8893a; border-radius: 6px;
  padding: 12px 14px 10px; text-align: center; line-height: 1.35;
}
#solstice-mark { margin: 0; font-size: 20px; letter-spacing: 0.04em; }
#solstice-stamp { margin: 4px 0 0; color: #e8893a; font-variant-numeric: tabular-nums; }
#solstice-line { margin: 6px 0 0; color: #cbb89a; font-size: 15px; }
.solstice-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
#solstice-sound, #solstice-toggle, #solstice-rehearse {
  min-height: 44px; min-width: 44px; box-sizing: border-box;
  background: #6b3a1c; color: #f3e6d0; border: 1px solid #e0b080;
  border-radius: 4px; padding: 8px 12px; font: inherit; cursor: pointer;
}
#solstice-rehearse {
  top: 12px; left: 50%; transform: translateX(-50%);
  background: rgba(28, 20, 14, 0.88);
}
#solstice-sound:focus-visible, #solstice-toggle:focus-visible, #solstice-rehearse:focus-visible {
  outline: 2px solid #e8c27a; outline-offset: 2px;
}
body.solstice-at-door #solstice-banner { top: 10px; }
body.solstice-at-door #identity {
  top: 176px;
  transform: translate(-50%, 0);
  max-height: calc(100vh - 184px);
  overflow: auto;
}
@media (max-height: 760px) {
  #solstice-banner { padding: 6px 10px 8px; }
  #solstice-mark { font-size: 17px; line-height: 1.2; }
  #solstice-stamp, #solstice-line { margin-top: 2px; font-size: 14px; }
  #solstice-line { display: inline; }
  #solstice-line::before { content: " "; }
  .solstice-actions { margin-top: 6px; }
  body.solstice-at-door #solstice-banner { top: 4px; }
  body.solstice-at-door #identity {
    top: 124px;
    max-height: calc(100vh - 128px);
  }
}
@media (prefers-reduced-motion: reduce) {
  #solstice-glow { transition: none; }
}
`

function scheduleFrame(fn) {
  if (typeof globalThis.requestAnimationFrame === 'function') return globalThis.requestAnimationFrame(fn)
  return setTimeout(() => fn(Date.now()), 32)
}

function cancelFrame(id) {
  if (typeof globalThis.cancelAnimationFrame === 'function' && typeof globalThis.requestAnimationFrame === 'function') {
    globalThis.cancelAnimationFrame(id)
    return
  }
  clearTimeout(id)
}

function makeSpeck(anywhere) {
  return {
    x: Math.random(),
    y: anywhere ? Math.random() * 0.92 : 1.02,
    r: 1.8 + Math.random() * 2.6,
    vy: 0.00004 + Math.random() * 0.0001,
    sway: Math.random() * Math.PI * 2,
    a: 0.35 + Math.random() * 0.45,
    warm: Math.random(),
  }
}

function emberField(canvas, reduced) {
  const count = reduced() ? 16 : 64
  const specks = Array.from({ length: count }, () => makeSpeck(true))
  let frame = 0
  let last = 0
  let running = true
  const draw = (now) => {
    if (!running) return
    const rect = canvas.getBoundingClientRect()
    const view = canvas.ownerDocument?.defaultView || globalThis
    const ratio = Math.min(2, view.devicePixelRatio || 1)
    const cssW = rect.width || view.innerWidth || 320
    const cssH = rect.height || view.innerHeight || 180
    const w = Math.max(1, Math.floor(cssW * ratio))
    const h = Math.max(1, Math.floor(cssH * ratio))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const g = canvas.getContext('2d')
    if (!g) return
    g.clearRect(0, 0, w, h)
    const still = reduced()
    const dt = last ? Math.min(40, now - last) : 16
    last = now
    for (const speck of specks) {
      if (!still) {
        speck.y -= speck.vy * dt
        speck.sway += dt * 0.001
        if (speck.y < -0.04) Object.assign(speck, makeSpeck(false))
      }
      const x = speck.x + (still ? 0 : Math.sin(speck.sway) * 0.012)
      const fade = still ? speck.a * 0.7 : speck.a * Math.max(0, Math.min(1, speck.y * 1.15))
      const color = speck.warm > 0.55 ? '255, 186, 110' : '232, 137, 58'
      const cx = x * w
      const cy = speck.y * h
      g.beginPath()
      g.fillStyle = `rgba(${color}, ${(fade * 0.28).toFixed(3)})`
      g.arc(cx, cy, speck.r * ratio * 3.2, 0, Math.PI * 2)
      g.fill()
      g.beginPath()
      g.fillStyle = `rgba(${color}, ${fade.toFixed(3)})`
      g.arc(cx, cy, speck.r * ratio, 0, Math.PI * 2)
      g.fill()
    }
    if (!still) frame = scheduleFrame(draw)
  }
  frame = scheduleFrame(draw)
  return {
    stop() {
      running = false
      cancelFrame(frame)
    },
  }
}

function readStore(storage) {
  try {
    return storage?.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function writeStore(storage, value) {
  try {
    if (!storage) return
    if (value) storage.setItem(STORAGE_KEY, value)
    else storage.removeItem(STORAGE_KEY)
  } catch {
    /* a private window may refuse the write; the page still toggles */
  }
}

export function mountCeremony(options = {}) {
  const doc = options.document || globalThis.document
  const idle = {
    hearthScale: () => 1,
    getState: () => null,
    destroy() {},
  }
  if (!doc?.body || !doc.head) return idle

  const storage = options.storage === undefined ? doc.defaultView?.sessionStorage : options.storage
  let dismissed = dismissedFrom(readStore(storage))
  let rehearsing = false
  const reduced = () => {
    const asked = options.reducedMotion?.()
    const media = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    return Boolean(asked || media)
  }
  const search = () => (options.search ? options.search() : doc.defaultView?.location?.search || '')
  const now = () => (options.now ? options.now() : new Date())
  const showIdle = () => options.showIdleToggle !== false

  let state = resolveCeremony({ now: now(), search: search(), dismissed, rehearsing })
  const audio = options.audio || createHearthAudio(options.audioContext)

  if (!doc.getElementById('solstice-style')) {
    const style = doc.createElement('style')
    style.id = 'solstice-style'
    style.textContent = STYLE
    doc.head.append(style)
  }

  const root = doc.createElement('div')
  root.id = 'solstice-root'
  const glow = doc.createElement('div')
  glow.id = 'solstice-glow'
  const canvas = doc.createElement('canvas')
  canvas.id = 'solstice-embers'
  canvas.setAttribute('aria-hidden', 'true')
  root.append(glow, canvas)

  const banner = doc.createElement('section')
  banner.id = 'solstice-banner'
  banner.setAttribute('role', 'region')
  banner.setAttribute('aria-label', 'Solstice opening')
  banner.hidden = true
  const mark = doc.createElement('p')
  mark.id = 'solstice-mark'
  const stampLine = doc.createElement('p')
  stampLine.id = 'solstice-stamp'
  const line = doc.createElement('p')
  line.id = 'solstice-line'
  const actions = doc.createElement('div')
  actions.className = 'solstice-actions'
  const sound = doc.createElement('button')
  sound.id = 'solstice-sound'
  sound.type = 'button'
  const close = doc.createElement('button')
  close.id = 'solstice-toggle'
  close.type = 'button'
  actions.append(sound, close)
  banner.append(mark, stampLine, line, actions)

  const rehearse = doc.createElement('button')
  rehearse.id = 'solstice-rehearse'
  rehearse.type = 'button'
  rehearse.hidden = true

  doc.body.append(root, banner, rehearse)

  let field = null
  let wasActive = false
  let pulse = 0
  let pulsing = false
  let alive = true

  function ensureField() {
    if (state.active && !field) field = emberField(canvas, reduced)
    if (!state.active && field) {
      field.stop()
      field = null
    }
  }

  function tickGlow(t) {
    if (!alive || !state.active) {
      pulsing = false
      glow.style.opacity = ''
      return
    }
    glow.style.opacity = reduced() ? '0.9' : String(0.86 + Math.sin(t / 1400) * 0.14)
    pulse = scheduleFrame(tickGlow)
  }

  function paint() {
    state = resolveCeremony({ now: now(), search: search(), dismissed, rehearsing })
    const copy = state.copy
    root.dataset.active = state.active ? 'true' : 'false'
    root.hidden = !state.active
    banner.hidden = !state.active
    mark.textContent = copy.mark
    stampLine.textContent = copy.stamp
    line.textContent = copy.line
    sound.textContent = audio.muted ? copy.soundOff : copy.soundOn
    sound.setAttribute('aria-pressed', audio.muted ? 'false' : 'true')
    sound.setAttribute('aria-label', audio.muted ? copy.soundOff : copy.soundOn)
    close.textContent = copy.dismiss
    rehearse.textContent = copy.rehearse
    rehearse.hidden = state.active || !showIdle()
    const door = doc.getElementById('identity')
    const atDoor = Boolean(door && !door.hidden)
    doc.body.classList.toggle('solstice-open', state.active)
    doc.body.classList.toggle('solstice-at-door', state.active && atDoor)
    if (state.active && !wasActive) audio.arm()
    if (!state.active && wasActive) audio.disable()
    wasActive = state.active
    ensureField()
    if (state.active && !pulsing) {
      pulsing = true
      pulse = scheduleFrame(tickGlow)
    }
    options.onChange?.(state)
  }

  sound.addEventListener('click', () => {
    try {
      if (audio.muted) audio.enable()
      else audio.disable()
    } catch {
      /* the view still stands if sound cannot start */
    }
    paint()
  })
  close.addEventListener('click', () => {
    const next = toggleCeremony(state, 'dismiss')
    dismissed = next.dismissed
    rehearsing = next.rehearsing
    writeStore(storage, dismissed ? DISMISS_MARK : '')
    paint()
  })
  rehearse.addEventListener('click', () => {
    const next = toggleCeremony(state, 'show')
    dismissed = false
    rehearsing = next.rehearsing
    writeStore(storage, '')
    paint()
  })

  const identity = doc.getElementById('identity')
  const watch = identity && typeof doc.defaultView?.MutationObserver === 'function'
    ? new doc.defaultView.MutationObserver(() => paint())
    : null
  watch?.observe(identity, { attributes: true, attributeFilter: ['hidden'] })

  paint()
  const clock = setInterval(paint, 1000)

  return {
    hearthScale: () => state.hearthScale,
    getState: () => state,
    destroy() {
      alive = false
      clearInterval(clock)
      watch?.disconnect()
      pulsing = false
      cancelFrame(pulse)
      field?.stop()
      audio.disable()
      root.remove()
      banner.remove()
      rehearse.remove()
      doc.body.classList.remove('solstice-open', 'solstice-at-door')
    },
  }
}

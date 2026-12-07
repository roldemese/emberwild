/**
 * Procedural hearth sound. Muted until a visitor clicks.
 * Noise and oscillators only. No files, no network.
 */

function noiseBuffer(audio, seconds) {
  const length = Math.max(1, Math.floor(audio.sampleRate * seconds))
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

function makeContext() {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Ctx) return null
  return new Ctx()
}

export function createHearthAudio(factory = makeContext) {
  let ctx = null
  let master = null
  let bed = null
  let bedGain = null
  let timer = null
  let enabled = false
  let chimed = false

  function audio() {
    if (!ctx) ctx = factory()
    return ctx
  }

  function stopBed() {
    if (timer != null) {
      clearTimeout(timer)
      timer = null
    }
    try { bed?.stop() } catch { /* already stopped */ }
    try { bed?.disconnect() } catch { /* already gone */ }
    try { bedGain?.disconnect() } catch { /* already gone */ }
    bed = null
    bedGain = null
  }

  function burst() {
    if (!enabled || !ctx || !master) return
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer(ctx, 0.06)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 380 + Math.random() * 1600
    filter.Q.value = 0.7
    const gain = ctx.createGain()
    const now = ctx.currentTime
    const peak = 0.02 + Math.random() * 0.04
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045 + Math.random() * 0.04)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(master)
    src.start(now)
    src.stop(now + 0.1)
    timer = setTimeout(burst, 90 + Math.random() * 220)
  }

  function startBed() {
    stopBed()
    const sound = audio()
    if (!sound || !master) return
    bed = sound.createBufferSource()
    bed.buffer = noiseBuffer(sound, 1.5)
    bed.loop = true
    const filter = sound.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 520
    bedGain = sound.createGain()
    bedGain.gain.value = 0.03
    bed.connect(filter)
    filter.connect(bedGain)
    bedGain.connect(master)
    bed.start()
    burst()
  }

  function playChime() {
    const sound = audio()
    if (!sound || !master) return
    const now = sound.currentTime
    const partials = [
      [329.63, 0.07, 2.6],
      [493.88, 0.035, 2.1],
      [659.25, 0.012, 1.4],
    ]
    for (const [freq, peak, dur] of partials) {
      const osc = sound.createOscillator()
      const gain = sound.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      osc.connect(gain)
      gain.connect(master)
      osc.start(now)
      osc.stop(now + dur + 0.05)
    }
  }

  return {
    get muted() {
      return !enabled
    },
    get chimed() {
      return chimed
    },
    contextStarted() {
      return ctx != null
    },
    /** A new showing may chime once, the next time sound is turned on. */
    arm() {
      chimed = false
    },
    enable() {
      if (!audio()) return false
      const was = enabled
      enabled = true
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') void ctx.resume()
      if (!master) {
        master = ctx.createGain()
        master.gain.value = 0.85
        master.connect(ctx.destination)
      }
      if (!was) startBed()
      if (!chimed) {
        playChime()
        chimed = true
      }
      return true
    },
    disable() {
      enabled = false
      stopBed()
    },
  }
}

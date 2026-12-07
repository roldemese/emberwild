/**
 * Hearth sundial. The stamp and the day come from gatekeeper/clock.mjs.
 * This module does not keep a second season table. It reads the sealed stamp
 * and asks the sky bands what that EWT hour is.
 * Year 1, Season 1, Day 1 is quiet: the light holds still.
 * It does not mint. The Leaf stays at 0.
 */
import { emberwildClock, stamp, YEAR_ONE_START } from '../gatekeeper/clock.mjs'
import { skyBand } from '../packages/shared/daylight.mjs'

const MINUTE = 60 * 1000

export function ewtClock(input) {
  const text = stamp(input)
  const match = text.match(/(\d{1,2}):(\d{2}) (AM|PM) EWT$/)
  if (!match) throw new Error('The sealed stamp has no EWT clock.')
  let hour = Number(match[1]) % 12
  if (match[3] === 'PM') hour += 12
  const minute = Number(match[2])
  return {
    hour: hour + minute / 60,
    minute,
    label: `${match[1]}:${match[2]} ${match[3]}`,
  }
}

/** A nearby instant whose sealed stamp shows that EWT hour and minute. */
export function instantAtEwtClock(near, hour, minute) {
  const base = typeof near === 'number' ? near : Date.parse(near)
  if (!Number.isFinite(base)) throw new Error('A sundial needs a timestamp.')
  const h = ((Number(hour) % 24) + 24) % 24
  const m = ((Number(minute) % 60) + 60) % 60
  const label = `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
  const start = base - 26 * 60 * MINUTE
  const end = base + 2 * 60 * MINUTE
  for (let ms = start; ms <= end; ms += MINUTE) {
    if (stamp(ms).endsWith(`${label} EWT`)) return ms
  }
  throw new Error('The sealed clock has no such minute.')
}

/**
 * Shadow on a flat dial. Noon is 0.
 * Morning leans one way, evening the other. Night rests.
 */
export function shadowAngle(hour) {
  const h = ((Number(hour) % 24) + 24) % 24
  if (h < 5 || h >= 20) return 0
  const span = Math.min(18, Math.max(6, h))
  return ((span - 12) / 6) * (Math.PI / 2)
}

function toMs(input) {
  const ms = input instanceof Date ? input.getTime() : typeof input === 'number' ? input : Date.parse(input)
  if (!Number.isFinite(ms)) throw new Error('A sundial needs a timestamp.')
  return ms
}

/** The hearth reading: sealed stamp, sky phase, and the quiet Year 1 opening. */
export function readSundial(input) {
  const ms = toMs(input)
  const text = stamp(ms)
  const clock = emberwildClock(ms)
  const time = ewtClock(ms)
  const phase = skyBand(time.hour).name
  const opening = ms >= Date.parse(YEAR_ONE_START)
  const quiet = opening && clock.era === 'year' && clock.year === 1 && clock.season === 1 && clock.day === 1
  return {
    stamp: text,
    clock,
    hour: time.hour,
    minute: time.minute,
    phase,
    opening,
    quiet,
    state: quiet ? 'opening' : phase,
    leaf: 0,
  }
}

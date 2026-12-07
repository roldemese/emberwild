/** Moon age in days from a known new moon. The sky uses this and does not phone a service. */

export const SYNODIC_DAYS = 29.530588853
export const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)

export function moonAge(date = new Date()) {
  return ((date.getTime() - KNOWN_NEW_MOON) / 86400000 % SYNODIC_DAYS + SYNODIC_DAYS) % SYNODIC_DAYS
}

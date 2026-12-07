/** A clock face for one seat. A missing zone stays unknown. The library does not invent one. */

export function memberTime(timeZone, date = new Date()) {
  if (!timeZone) return { known: false, label: 'time unknown', hour: null, minute: 0 }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)
    const hour = Number(parts.find((p) => p.type === 'hour')?.value)
    const minute = Number(parts.find((p) => p.type === 'minute')?.value)
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return { known: false, label: 'time unknown', hour: null, minute: 0 }
    const h = String(hour).padStart(2, '0')
    const m = String(minute).padStart(2, '0')
    return { known: true, label: `${h}:${m}`, hour, minute }
  } catch {
    return { known: false, label: 'time unknown', hour: null, minute: 0 }
  }
}

export function faceTint(hour) {
  if (hour == null) return { face: '#4a453c', ink: '#e7d3b0', hand: '#e7d3b0' }
  if (hour >= 7 && hour < 18) return { face: '#f6ecd4', ink: '#2a2118', hand: '#2a2118' }
  if (hour >= 18 && hour < 21) return { face: '#e8a56a', ink: '#2a160c', hand: '#2a160c' }
  return { face: '#1a2433', ink: '#f0d7a4', hand: '#f0d7a4' }
}

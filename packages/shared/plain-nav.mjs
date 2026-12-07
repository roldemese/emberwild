/** Arrow keys on the plain path. Hidden search rows are not stops. */

/**
 * @param {Array<{ parentElement?: { hidden?: boolean } | null }>} rows
 * @param {unknown} active
 * @param {string} key
 */
export function focusPlainLink(rows, active, key) {
  const visible = []
  for (const row of rows || []) {
    if (row?.parentElement?.hidden) continue
    visible.push(row)
  }
  if (!visible.length) return null
  if (key !== 'ArrowDown' && key !== 'ArrowUp') return null
  const index = visible.indexOf(active)
  if (key === 'ArrowDown') {
    const next = index < 0 ? 0 : Math.min(visible.length - 1, index + 1)
    return visible[next]
  }
  const next = index < 0 ? 0 : Math.max(0, index - 1)
  return visible[next]
}

/**
 * Plain-text scorecard and machine-readable report.
 */
import { CLEAN_ROOM_SINCE } from './common.mjs'

export function overall(sections) {
  const checks = sections.flatMap((section) => section.checks)
  const counts = { pass: 0, warn: 0, fail: 0 }
  let reportOnlyWarnings = 0
  for (const item of checks) {
    if (item.status === 'warn' && item.reportOnly) reportOnlyWarnings += 1
    else counts[item.status] += 1
  }
  const status = counts.fail ? 'FAIL' : counts.warn ? 'WARN' : 'PASS'
  return { status, exitCode: counts.fail ? 1 : 0, counts, reportOnlyWarnings }
}

export function formatText(report) {
  const lines = [
    'Solstice clean-room pre-flight',
    `status: ${report.status}`,
    `window: commits on or after ${report.window}`,
    '',
  ]
  for (const section of report.sections) {
    lines.push(`${section.title}  ${section.status.toUpperCase()}`)
    for (const item of section.checks) {
      const label = item.reportOnly ? 'WARN (report only)' : item.status.toUpperCase()
      lines.push(`  ${label}  ${item.summary}`)
      const shown = item.details.slice(0, 12)
      for (const detail of shown) lines.push(`        ${detail}`)
      if (item.details.length > shown.length) lines.push(`        … ${item.details.length - shown.length} more`)
    }
    lines.push('')
  }
  lines.push(`${report.counts.fail} fail, ${report.counts.warn} warn, ${report.counts.pass} pass`)
  if (report.reportOnlyWarnings) lines.push(`${report.reportOnlyWarnings} report-only warning checks`)
  lines.push(`exit ${report.exitCode}`)
  return lines.join('\n')
}

export function formatJson(report) {
  return JSON.stringify({
    suite: report.suite,
    status: report.status,
    exitCode: report.exitCode,
    window: report.window || CLEAN_ROOM_SINCE,
    counts: report.counts,
    reportOnlyWarnings: report.reportOnlyWarnings,
    sections: report.sections,
  }, null, 2)
}

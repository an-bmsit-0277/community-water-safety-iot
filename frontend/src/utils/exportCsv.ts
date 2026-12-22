import type { Alert, TelemetryPoint, TimeWindowId } from '../types/telemetry'

export const UTF8_BOM = '\uFEFF'

const WINDOW_HOURS: Record<TimeWindowId, number> = {
  '2h': 2,
  '12h': 12,
  '48h': 48,
}

const FORMULA_PREFIX_RE = /^[\t\r ]*[=+\-@]/

export function escapeCsvCell(
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) return ''

  // Preserve valid numeric values directly without formula-prefixing negative numbers.
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false'
  }

  let text = String(value)

  // Neutralize spreadsheet formula injection (=, +, -, @, leading tab/CR + formula char).
  if (FORMULA_PREFIX_RE.test(text) || text.startsWith('\t') || text.startsWith('\r')) {
    text = `'${text}`
  }

  if (
    text.includes('"') ||
    text.includes(',') ||
    text.includes('\n') ||
    text.includes('\r')
  ) {
    return `"${text.replace(/"/g, '""')}"`
  }

  return text
}

function buildCsvContent(
  headers: ReadonlyArray<string>,
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const lines: string[] = [headers.map((h) => escapeCsvCell(h)).join(',')]
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','))
  }
  return `${UTF8_BOM}${lines.join('\r\n')}\r\n`
}

export function formatCsvISTTimestamp(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')} IST`
}

export function formatCsvUTCTimestamp(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString()
}

export function formatExportFilename(
  kind: 'Telemetry' | 'Incidents',
  now: Date = new Date(),
): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00'
  return `JalRaksha_${kind}_${get('year')}-${get('month')}-${get('day')}_${get('hour')}-${get('minute')}.csv`
}

function classifyDrainageStatus(pt: TelemetryPoint): string {
  const level = pt.water_level_pct
  if (typeof level !== 'number' || !Number.isFinite(level)) return ''
  const ror =
    typeof pt.rate_of_rise === 'number' && Number.isFinite(pt.rate_of_rise)
      ? pt.rate_of_rise
      : 0
  if (level >= 85 || (pt.rainfall === 'heavy' && ror >= 5.0)) {
    return 'CRITICAL'
  }
  if (level >= 60 || ror >= 5.0) {
    return 'WARNING'
  }
  return 'NORMAL'
}

export function filterDrainageTelemetryByWindow(
  telemetry: ReadonlyArray<TelemetryPoint>,
  timeWindow: TimeWindowId,
): TelemetryPoint[] {
  const valid = telemetry.filter(
    (pt) =>
      pt.water_level_pct !== null &&
      Number.isFinite(Date.parse(pt.ts)),
  )
  if (valid.length === 0) return []

  const sorted = [...valid].sort(
    (a, b) => Date.parse(a.ts) - Date.parse(b.ts),
  )
  const latestMs = Date.parse(sorted[sorted.length - 1].ts)
  const cutoffMs = latestMs - WINDOW_HOURS[timeWindow] * 60 * 60 * 1000

  return sorted.filter((pt) => Date.parse(pt.ts) >= cutoffMs)
}

export interface CsvExportPayload {
  csv: string
  filename: string
  recordCount: number
  rangeLabel: string
}

export function buildDrainageTelemetryCsv(
  telemetry: ReadonlyArray<TelemetryPoint>,
  timeWindow: TimeWindowId,
  now: Date = new Date(),
): CsvExportPayload {
  const filtered = filterDrainageTelemetryByWindow(telemetry, timeWindow)

  const headers = [
    'Timestamp (IST)',
    'Timestamp (UTC)',
    'Node ID',
    'Water Level (%)',
    'Rainfall Category',
    'Rate of Rise (%/min)',
    'Status',
  ]

  const rows = filtered.map((pt) => [
    formatCsvISTTimestamp(pt.ts),
    formatCsvUTCTimestamp(pt.ts),
    pt.node_id,
    pt.water_level_pct,
    pt.rainfall ?? 'none',
    pt.rate_of_rise,
    classifyDrainageStatus(pt),
  ])

  const rangeLabel =
    filtered.length > 0
      ? `${timeWindow.toUpperCase()} window (${formatCsvISTTimestamp(filtered[0].ts)} to ${formatCsvISTTimestamp(filtered[filtered.length - 1].ts)})`
      : `${timeWindow.toUpperCase()} window (no records loaded)`

  return {
    csv: buildCsvContent(headers, rows),
    filename: formatExportFilename('Telemetry', now),
    recordCount: filtered.length,
    rangeLabel,
  }
}

export function mergeLoadedAlerts(
  activeAlerts: ReadonlyArray<Alert>,
  recentAlerts: ReadonlyArray<Alert>,
): Alert[] {
  const byId = new Map<number, Alert>()
  for (const alert of recentAlerts) {
    byId.set(alert.id, alert)
  }
  for (const alert of activeAlerts) {
    byId.set(alert.id, alert)
  }
  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(b.ts) - Date.parse(a.ts) || b.id - a.id,
  )
}

export function buildIncidentHistoryCsv(
  activeAlerts: ReadonlyArray<Alert>,
  recentAlerts: ReadonlyArray<Alert>,
  now: Date = new Date(),
): CsvExportPayload {
  const merged = mergeLoadedAlerts(activeAlerts, recentAlerts)

  const headers = [
    'Alert ID',
    'Timestamp (IST)',
    'Node ID',
    'Incident Type',
    'Severity',
    'Message',
    'Acknowledgement Status',
    'Acknowledgement Time',
  ]

  const rows = merged.map((alert) => [
    alert.id,
    formatCsvISTTimestamp(alert.ts),
    alert.node_id,
    alert.kind,
    alert.severity,
    alert.message,
    alert.acknowledged ? 'Acknowledged' : 'Active',
    alert.acked_at ? formatCsvISTTimestamp(alert.acked_at) : '',
  ])

  const rangeLabel =
    merged.length > 0
      ? `${merged.length} loaded incident${merged.length === 1 ? '' : 's'} (latest ${formatCsvISTTimestamp(merged[0].ts)})`
      : 'No incident records loaded'

  return {
    csv: buildCsvContent(headers, rows),
    filename: formatExportFilename('Incidents', now),
    recordCount: merged.length,
    rangeLabel,
  }
}

export function downloadCsvFile(csv: string, filename: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false
  }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()

  // Revoke object URL cleanly after browser initiates download.
  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)

  return true
}

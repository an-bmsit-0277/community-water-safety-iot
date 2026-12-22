import assert from 'node:assert/strict'
import test from 'node:test'
import type { Alert, TelemetryPoint } from '../src/types/telemetry.ts'
import {
  UTF8_BOM,
  buildDrainageTelemetryCsv,
  buildIncidentHistoryCsv,
  escapeCsvCell,
  formatExportFilename,
} from '../src/utils/exportCsv.ts'

const FIXED_NOW = new Date('2026-12-22T08:05:00.000Z') // 13:35 IST

test('escapeCsvCell escapes commas, quotes, line breaks, and neutralizes formula injection', () => {
  assert.equal(escapeCsvCell('Ward 5, "North"'), '"Ward 5, ""North"""')
  assert.equal(escapeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"')
  assert.equal(escapeCsvCell('=SUM(A1:A10)'), "'=SUM(A1:A10)")
  assert.equal(escapeCsvCell('+CMD|calc'), "'+CMD|calc")
  assert.equal(escapeCsvCell('-1+1'), "'-1+1")
  assert.equal(escapeCsvCell('@HYPERLINK("x")'), `"'@HYPERLINK(""x"")"`)
  assert.equal(escapeCsvCell('\t=1+1'), "'\t=1+1")
  // Numeric values (including negative rates of rise) are preserved unquoted & unprefixed
  assert.equal(escapeCsvCell(65.4), '65.4')
  assert.equal(escapeCsvCell(-2.35), '-2.35')
  assert.equal(escapeCsvCell(0), '0')
  assert.equal(escapeCsvCell(null), '')
})

test('formatExportFilename follows required YYYY-MM-DD_HH-MM convention in IST', () => {
  assert.equal(
    formatExportFilename('Telemetry', FIXED_NOW),
    'JalRaksha_Telemetry_2026-12-22_13-35.csv',
  )
  assert.equal(
    formatExportFilename('Incidents', FIXED_NOW),
    'JalRaksha_Incidents_2026-12-22_13-35.csv',
  )
})

test('buildDrainageTelemetryCsv respects timeWindow, preserves numbers, and adds UTF-8 BOM', () => {
  const points: TelemetryPoint[] = [
    {
      id: 1,
      node_id: 'DRAIN-01',
      ts: '2026-12-22T01:00:00.000Z', // 7h before latest -> excluded in 2h window
      water_level_pct: 30.5,
      rainfall: 'none',
      cover_open: null,
      rate_of_rise: 0.1,
    },
    {
      id: 2,
      node_id: 'DRAIN-01',
      ts: '2026-12-22T07:30:00.000Z',
      water_level_pct: 68.2,
      rainfall: 'light',
      cover_open: null,
      rate_of_rise: 2.5,
    },
    {
      id: 3,
      node_id: 'DRAIN-01',
      ts: '2026-12-22T08:00:00.000Z',
      water_level_pct: 90.0,
      rainfall: 'heavy',
      cover_open: null,
      rate_of_rise: -1.25,
    },
  ]

  const payload = buildDrainageTelemetryCsv(points, '2h', FIXED_NOW)

  assert.equal(payload.recordCount, 2)
  assert.equal(payload.filename, 'JalRaksha_Telemetry_2026-12-22_13-35.csv')
  assert.ok(payload.csv.startsWith(UTF8_BOM))

  const lines = payload.csv.slice(1).trim().split('\r\n')
  assert.equal(lines.length, 3) // header + 2 rows
  assert.equal(
    lines[0],
    'Timestamp (IST),Timestamp (UTC),Node ID,Water Level (%),Rainfall Category,Rate of Rise (%/min),Status',
  )
  assert.ok(lines[1].includes(',DRAIN-01,68.2,light,2.5,WARNING'))
  assert.ok(lines[2].includes(',DRAIN-01,90,heavy,-1.25,CRITICAL'))
})

test('buildIncidentHistoryCsv deduplicates alerts, protects formulas, and handles empty datasets', () => {
  const empty = buildIncidentHistoryCsv([], [], FIXED_NOW)
  assert.equal(empty.recordCount, 0)
  assert.ok(empty.csv.startsWith(UTF8_BOM))

  const alertA: Alert = {
    id: 42,
    node_id: 'BORE-01',
    ts: '2026-12-22T07:50:00.000Z',
    severity: 'CRITICAL',
    kind: 'BOREWELL_UNSAFE',
    message: '=Alert, "Cover" open\nCheck immediately',
    acknowledged: false,
    acked_at: null,
  }
  const alertB: Alert = {
    id: 41,
    node_id: 'DRAIN-01',
    ts: '2026-12-22T07:20:00.000Z',
    severity: 'WARNING',
    kind: 'WATER_LEVEL_HIGH',
    message: 'Drain exceeded 60%',
    acknowledged: true,
    acked_at: '2026-12-22T07:25:00.000Z',
  }

  // alertA passed in both active and recent -> deduplicated cleanly
  const payload = buildIncidentHistoryCsv([alertA], [alertA, alertB], FIXED_NOW)
  assert.equal(payload.recordCount, 2)
  assert.equal(payload.filename, 'JalRaksha_Incidents_2026-12-22_13-35.csv')
  assert.ok(payload.csv.includes(`"'=Alert, ""Cover"" open\nCheck immediately"`))
  assert.ok(payload.csv.includes(',Acknowledged,2026-12-22 12:55:00 IST'))
})

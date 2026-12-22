import assert from 'node:assert/strict'
import test from 'node:test'
import {
  estimateFloodOutlook,
  formatEtaMinutes,
  type FloodTelemetrySample,
} from '../src/utils/floodPrediction.ts'

const NOW_MS = Date.parse('2026-12-22T08:30:00.000Z')

function makeSeries(
  points: ReadonlyArray<[offsetSecondsAgo: number, levelPct: number]>,
): FloodTelemetrySample[] {
  return points.map(([offsetSec, level]) => ({
    ts: new Date(NOW_MS - offsetSec * 1000).toISOString(),
    water_level_pct: level,
  }))
}

test('65% with sustained +5%/min estimates 4 min to critical and 7 min to overflow', () => {
  const samples = makeSeries([
    [60, 60.0],
    [45, 61.25],
    [30, 62.5],
    [15, 63.75],
    [0, 65.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'rising')
  assert.equal(result.trendDirection, 'rising')
  assert.equal(result.currentWaterLevelPct, 65)
  assert.equal(result.rateOfRisePerMin, 5)
  assert.equal(result.timeToCriticalMinutes, 4)
  assert.equal(result.timeToOverflowMinutes, 7)
  assert.equal(result.criticalEtaLabel, '4 min')
  assert.equal(result.overflowEtaLabel, '7 min')
})

test('90% with sustained +2%/min marks critical reached and 5 min to overflow', () => {
  const samples = makeSeries([
    [60, 88.0],
    [45, 88.5],
    [30, 89.0],
    [15, 89.5],
    [0, 90.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'critical_reached')
  assert.equal(result.trendDirection, 'rising')
  assert.equal(result.currentWaterLevelPct, 90)
  assert.equal(result.rateOfRisePerMin, 2)
  assert.equal(result.timeToCriticalMinutes, 0)
  assert.equal(result.timeToOverflowMinutes, 5)
  assert.equal(result.criticalEtaLabel, 'Critical level reached')
  assert.equal(result.overflowEtaLabel, '5 min')
})

test('stable water level returns Stable without extrapolating ETAs', () => {
  const samples = makeSeries([
    [40, 32.0],
    [30, 32.1],
    [20, 32.0],
    [10, 31.9],
    [0, 32.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'stable')
  assert.equal(result.trendDirection, 'stable')
  assert.equal(result.timeToCriticalMinutes, null)
  assert.equal(result.timeToOverflowMinutes, null)
  assert.equal(result.criticalEtaLabel, 'Stable')
  assert.equal(result.overflowEtaLabel, 'Stable')
})

test('falling water level returns decreasing state without positive ETAs', () => {
  const samples = makeSeries([
    [60, 68.0],
    [45, 66.5],
    [30, 65.0],
    [15, 63.5],
    [0, 62.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'decreasing')
  assert.equal(result.trendDirection, 'decreasing')
  assert.equal(result.rateOfRisePerMin, -6)
  assert.equal(result.timeToCriticalMinutes, null)
  assert.equal(result.timeToOverflowMinutes, null)
})

test('zero readings returns insufficient_data cleanly', () => {
  const result = estimateFloodOutlook([], { nowMs: NOW_MS })

  assert.equal(result.state, 'insufficient_data')
  assert.equal(result.currentWaterLevelPct, null)
  assert.equal(result.rateOfRisePerMin, null)
  assert.equal(result.timeToCriticalMinutes, null)
  assert.equal(result.timeToOverflowMinutes, null)
  assert.equal(result.criticalEtaLabel, 'Insufficient data')
})

test('stale telemetry suppresses ETA estimates', () => {
  // Latest reading is 5 minutes old (> 30s default freshness threshold).
  const samples = makeSeries([
    [360, 60.0],
    [345, 61.25],
    [330, 62.5],
    [315, 63.75],
    [300, 65.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'stale')
  assert.equal(result.isStale, true)
  assert.equal(result.currentWaterLevelPct, 65)
  assert.equal(result.rateOfRisePerMin, null)
  assert.equal(result.timeToCriticalMinutes, null)
  assert.equal(result.timeToOverflowMinutes, null)
  assert.equal(result.criticalEtaLabel, 'Telemetry stale')
})

test('missing or invalid timestamps and invalid values are rejected safely', () => {
  const samples: FloodTelemetrySample[] = [
    { ts: '', water_level_pct: 50 },
    { ts: 'not-a-timestamp', water_level_pct: 55 },
    { ts: null, water_level_pct: 60 },
    { ts: new Date(NOW_MS).toISOString(), water_level_pct: Number.NaN },
    { ts: new Date(NOW_MS - 5000).toISOString(), water_level_pct: -10 },
    { ts: new Date(NOW_MS - 10000).toISOString(), water_level_pct: 140 },
  ]

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'insufficient_data')
  assert.equal(result.currentWaterLevelPct, null)
  assert.equal(result.timeToCriticalMinutes, null)
  assert.equal(result.timeToOverflowMinutes, null)
})

test('sudden manual simulator jump is marked unstable and does not extrapolate', () => {
  const samples = makeSeries([
    [30, 30.0],
    [20, 30.0],
    [10, 30.0],
    [0, 74.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'unstable')
  assert.equal(result.trendDirection, 'unstable')
  assert.equal(result.rateOfRisePerMin, null)
  assert.equal(result.timeToCriticalMinutes, null)
  assert.equal(result.timeToOverflowMinutes, null)
  assert.equal(result.criticalEtaLabel, 'Trend unstable')
})

test('water level at 100% reports potential overflow without negative ETAs', () => {
  const samples = makeSeries([
    [30, 96.0],
    [20, 97.5],
    [10, 99.0],
    [0, 100.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'potential_overflow')
  assert.equal(result.currentWaterLevelPct, 100)
  assert.equal(result.timeToCriticalMinutes, 0)
  assert.equal(result.timeToOverflowMinutes, 0)
  assert.equal(result.criticalEtaLabel, 'Critical level reached')
  assert.equal(result.overflowEtaLabel, 'Overflow threshold reached')
})

test('does not combine historical seeded data across large timestamp gaps', () => {
  // 5-minute spaced historical readings followed by only 2 recent live points
  const samples = makeSeries([
    [600, 30.0],
    [300, 45.0],
    [12, 60.0],
    [0, 65.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'insufficient_data')
  assert.equal(result.sampleCount, 2)
  assert.equal(result.timeToCriticalMinutes, null)
})

test('rejects rapidly oscillating readings as unstable', () => {
  const samples = makeSeries([
    [50, 35.0],
    [40, 62.0],
    [30, 36.0],
    [20, 66.0],
    [10, 39.0],
    [0, 68.0],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'unstable')
  assert.equal(result.timeToCriticalMinutes, null)
  assert.equal(result.timeToOverflowMinutes, null)
})

test('handles irregular intervals and deduplicates identical timestamps', () => {
  const samples = makeSeries([
    [37, 62.0],
    [23, 63.17],
    [23, 63.17], // duplicate timestamp
    [11, 64.17],
    [0, 65.08],
  ])

  const result = estimateFloodOutlook(samples, { nowMs: NOW_MS })

  assert.equal(result.state, 'rising')
  assert.equal(result.sampleCount, 4)
  assert.ok(result.rateOfRisePerMin !== null && Math.abs(result.rateOfRisePerMin - 5) < 0.15)
  assert.ok(result.timeToCriticalMinutes !== null && result.timeToCriticalMinutes > 3.8 && result.timeToCriticalMinutes < 4.2)
})

test('formatEtaMinutes formats minutes, seconds, sub-minute, and guards invalid inputs', () => {
  assert.equal(formatEtaMinutes(7 + 20 / 60), '7 min 20 sec')
  assert.equal(formatEtaMinutes(4), '4 min')
  assert.equal(formatEtaMinutes(0.5), 'Under 1 min')
  assert.equal(formatEtaMinutes(90), '1 hr 30 min')
  assert.equal(formatEtaMinutes(Number.NaN, 'Insufficient data'), 'Insufficient data')
  assert.equal(formatEtaMinutes(Number.POSITIVE_INFINITY, 'Stable'), 'Stable')
  assert.equal(formatEtaMinutes(-2, 'Stable'), 'Stable')
})

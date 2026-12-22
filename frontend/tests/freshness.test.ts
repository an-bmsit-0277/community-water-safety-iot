import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatAgeSeconds,
  getNodeFreshness,
  getTimestampFreshness,
  hasRecentReading,
} from '../src/utils/freshness.ts'

const NOW_MS = Date.parse('2026-12-22T09:15:00.000Z')

function isoSecondsAgo(secondsAgo: number): string {
  return new Date(NOW_MS - secondsAgo * 1000).toISOString()
}

test('0–10 seconds classifies as Recent and satisfies hasRecentReading', () => {
  const fresh0 = getTimestampFreshness(isoSecondsAgo(0), NOW_MS)
  const fresh4 = getTimestampFreshness(isoSecondsAgo(4), NOW_MS)
  const fresh10 = getTimestampFreshness(isoSecondsAgo(10), NOW_MS)

  assert.equal(fresh0.tier, 'recent')
  assert.equal(fresh0.relativeText, '0s ago')
  assert.equal(fresh4.tier, 'recent')
  assert.equal(fresh4.label, 'Recent')
  assert.equal(fresh4.relativeText, '4s ago')
  assert.equal(fresh10.tier, 'recent')
  assert.equal(fresh10.isStale, false)
  assert.equal(hasRecentReading({ last_seen: isoSecondsAgo(10) }, NOW_MS), true)
})

test('more than 10s through 30s classifies as Delayed while still within 30s window', () => {
  const delayed11 = getTimestampFreshness(isoSecondsAgo(11), NOW_MS)
  const delayed30 = getTimestampFreshness(isoSecondsAgo(30), NOW_MS)

  assert.equal(delayed11.tier, 'delayed')
  assert.equal(delayed11.label, 'Delayed')
  assert.equal(delayed11.isDelayed, true)
  assert.equal(delayed11.isStale, false)
  assert.equal(delayed11.relativeText, '11s ago')

  assert.equal(delayed30.tier, 'delayed')
  assert.equal(hasRecentReading({ last_seen: isoSecondsAgo(30) }, NOW_MS), true)
})

test('more than 30s classifies as Stale and fails hasRecentReading', () => {
  const stale31 = getNodeFreshness({ last_seen: isoSecondsAgo(31) }, NOW_MS)
  const stale125 = getNodeFreshness({ last_seen: isoSecondsAgo(125) }, NOW_MS)

  assert.equal(stale31.tier, 'stale')
  assert.equal(stale31.label, 'Stale')
  assert.equal(stale31.isStale, true)
  assert.equal(stale31.relativeText, '31s ago')
  assert.equal(hasRecentReading({ last_seen: isoSecondsAgo(31) }, NOW_MS), false)

  assert.equal(stale125.tier, 'stale')
  assert.equal(stale125.relativeText, '2m 5s ago')
})

test('missing, invalid, or severely future-skewed timestamps return no_data safely', () => {
  const missing = getNodeFreshness(undefined, NOW_MS)
  const nullTs = getNodeFreshness({ last_seen: null }, NOW_MS)
  const invalid = getTimestampFreshness('not-a-date', NOW_MS)
  const futureSkew = getTimestampFreshness(isoSecondsAgo(-30), NOW_MS)

  assert.equal(missing.tier, 'no_data')
  assert.equal(missing.label, 'No data')
  assert.equal(missing.isStale, true)

  assert.equal(nullTs.tier, 'no_data')
  assert.equal(invalid.tier, 'no_data')
  assert.equal(invalid.relativeText, 'Invalid time')

  assert.equal(futureSkew.tier, 'no_data')
  assert.equal(futureSkew.hasClockSkew, true)
  assert.equal(futureSkew.relativeText, 'Clock skew')
})

test('minor negative client clock lag up to 5s clamps cleanly to 0s Recent', () => {
  const minorLag = getTimestampFreshness(isoSecondsAgo(-3), NOW_MS)

  assert.equal(minorLag.tier, 'recent')
  assert.equal(minorLag.ageSeconds, 0)
  assert.equal(minorLag.relativeText, '0s ago')
})

test('formatAgeSeconds handles seconds, minutes, hours, days, and invalid inputs', () => {
  assert.equal(formatAgeSeconds(3), '3s ago')
  assert.equal(formatAgeSeconds(60), '1m ago')
  assert.equal(formatAgeSeconds(75), '1m 15s ago')
  assert.equal(formatAgeSeconds(3720), '1h 2m ago')
  assert.equal(formatAgeSeconds(90000), '1d ago')
  assert.equal(formatAgeSeconds(null), 'No data')
  assert.equal(formatAgeSeconds(-5), 'No data')
})

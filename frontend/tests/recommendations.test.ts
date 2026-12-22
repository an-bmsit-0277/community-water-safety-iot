import assert from 'node:assert/strict'
import test from 'node:test'
import type { Alert, NodeSummary } from '../src/types/telemetry.ts'
import { deriveResponseRecommendations } from '../src/utils/recommendations.ts'

const NOW_MS = Date.parse('2026-12-22T09:30:00.000Z')

function isoAgo(seconds: number): string {
  return new Date(NOW_MS - seconds * 1000).toISOString()
}

function drainNode(overrides: Partial<NodeSummary> = {}): NodeSummary {
  return {
    id: 'DRAIN-01',
    type: 'drainage',
    name: 'Ward 5 Storm Drain',
    latitude: 13.1335,
    longitude: 77.5674,
    status: 'NORMAL',
    last_seen: isoAgo(3),
    latest: {
      water_level_pct: 32,
      rainfall: 'none',
      cover_open: null,
      rate_of_rise: 0.2,
    },
    ...overrides,
  }
}

function boreNode(overrides: Partial<NodeSummary> = {}): NodeSummary {
  return {
    id: 'BORE-01',
    type: 'borewell',
    name: 'Community Borewell #3',
    latitude: 13.1352,
    longitude: 77.5691,
    status: 'SECURE',
    last_seen: isoAgo(4),
    latest: {
      water_level_pct: null,
      rainfall: null,
      cover_open: false,
      rate_of_rise: null,
    },
    ...overrides,
  }
}

function makeAlert(overrides: Partial<Alert> = {}): Alert {
  return {
    id: 1,
    node_id: 'DRAIN-01',
    ts: isoAgo(3),
    severity: 'CRITICAL',
    kind: 'WATER_LEVEL_HIGH',
    message: 'Critical drain level',
    acknowledged: false,
    acked_at: null,
    ...overrides,
  }
}

test('normal live conditions return Routine Monitoring', () => {
  const recs = deriveResponseRecommendations({
    nodes: [drainNode(), boreNode()],
    activeAlerts: [],
    connectionState: 'connected',
    lastUpdated: new Date(NOW_MS - 1000),
    nowMs: NOW_MS,
  })

  assert.equal(recs.length, 1)
  assert.equal(recs[0].id, 'normal')
  assert.equal(recs[0].heading, 'Routine Monitoring')
  assert.ok(recs[0].actions.length <= 3)
})

test('drainage warning returns Preventive Inspection Recommended', () => {
  const recs = deriveResponseRecommendations({
    nodes: [
      drainNode({
        status: 'WARNING',
        latest: {
          water_level_pct: 68,
          rainfall: 'light',
          cover_open: null,
          rate_of_rise: 1.4,
        },
      }),
      boreNode(),
    ],
    activeAlerts: [],
    connectionState: 'connected',
    lastUpdated: new Date(NOW_MS - 1000),
    nowMs: NOW_MS,
  })

  assert.equal(recs.length, 1)
  assert.equal(recs[0].id, 'drainage_warning')
  assert.equal(recs[0].heading, 'Preventive Inspection Recommended')
  assert.equal(recs[0].actions.length, 3)
})

test('simultaneous borewell breach, critical drainage, and rapid rise are prioritized cleanly', () => {
  const recs = deriveResponseRecommendations({
    nodes: [
      drainNode({
        status: 'CRITICAL',
        latest: {
          water_level_pct: 91,
          rainfall: 'heavy',
          cover_open: null,
          rate_of_rise: 6.5,
        },
      }),
      boreNode({
        status: 'UNSAFE',
        latest: {
          water_level_pct: null,
          rainfall: null,
          cover_open: true,
          rate_of_rise: null,
        },
      }),
    ],
    activeAlerts: [
      makeAlert({ id: 10, node_id: 'BORE-01', kind: 'BOREWELL_UNSAFE' }),
      makeAlert({ id: 11, node_id: 'DRAIN-01', kind: 'WATER_LEVEL_HIGH' }),
      makeAlert({ id: 12, node_id: 'DRAIN-01', kind: 'RAPID_RISE' }),
    ],
    connectionState: 'connected',
    lastUpdated: new Date(NOW_MS - 1000),
    nowMs: NOW_MS,
  })

  assert.deepEqual(
    recs.map((r) => r.id),
    ['unsafe_borewell', 'critical_drainage', 'rapid_rise'],
  )
  assert.equal(recs[0].heading, 'Borewell Cover Breach')
  assert.equal(recs[1].heading, 'Immediate Municipal Attention')
  assert.equal(recs[2].heading, 'Accelerated Water Rise Detected')
  for (const r of recs) {
    assert.ok(r.actions.length <= 3)
  }
})

test('unresolved incident warnings are preserved and labeled last-known when telemetry becomes stale', () => {
  const recs = deriveResponseRecommendations({
    nodes: [
      drainNode({
        status: 'CRITICAL',
        last_seen: isoAgo(120),
        latest: {
          water_level_pct: 89,
          rainfall: 'heavy',
          cover_open: null,
          rate_of_rise: 1.0,
        },
      }),
      boreNode({ last_seen: isoAgo(120) }),
    ],
    activeAlerts: [makeAlert({ id: 50, ts: isoAgo(120) })],
    connectionState: 'connected',
    lastUpdated: new Date(NOW_MS - 1000),
    nowMs: NOW_MS,
  })

  assert.equal(recs[0].id, 'critical_drainage')
  assert.equal(recs[0].conditionBasis, 'last_known')
  assert.match(recs[0].basisBadge, /Last-Known/)
  assert.equal(recs[1].id, 'stale_sensor')
  assert.equal(recs[1].heading, 'Sensor Verification Required')
})

test('backend unavailable surfaces Monitoring Connection Interrupted with last successful update', () => {
  const recs = deriveResponseRecommendations({
    nodes: [drainNode(), boreNode()],
    activeAlerts: [],
    connectionState: 'reconnecting',
    lastUpdated: new Date(NOW_MS - 45_000),
    nowMs: NOW_MS,
  })

  assert.equal(recs.length, 1)
  assert.equal(recs[0].id, 'backend_unavailable')
  assert.equal(recs[0].heading, 'Monitoring Connection Interrupted')
  assert.match(recs[0].contextSummary, /cannot be verified/i)
  assert.match(recs[0].contextSummary, /IST/)
})

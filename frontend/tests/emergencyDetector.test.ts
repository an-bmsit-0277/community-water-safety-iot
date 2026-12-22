import assert from 'node:assert/strict'
import test from 'node:test'
import type { Alert, DashboardResponse, NodeSummary } from '../src/types/telemetry.ts'
import { playEmergencyAlertTone } from '../src/utils/alertSound.ts'
import {
  clearAcknowledgedIncident,
  createInitialEmergencyTrackerState,
  dismissEmergencyIncident,
  evaluateEmergencyUpdate,
} from '../src/utils/emergencyDetector.ts'

const NOW_MS = Date.parse('2026-12-22T09:00:00.000Z')

function isoOffset(offsetSecondsAgo: number): string {
  return new Date(NOW_MS - offsetSecondsAgo * 1000).toISOString()
}

function makeDrainNode(overrides: Partial<NodeSummary> = {}): NodeSummary {
  return {
    id: 'DRAIN-01',
    type: 'drainage',
    name: 'Ward 5 Storm Drain',
    latitude: 13.1335,
    longitude: 77.5674,
    status: 'NORMAL',
    last_seen: isoOffset(2),
    latest: {
      water_level_pct: 32,
      rainfall: 'none',
      cover_open: null,
      rate_of_rise: 0.1,
    },
    ...overrides,
  }
}

function makeBorewellNode(overrides: Partial<NodeSummary> = {}): NodeSummary {
  return {
    id: 'BORE-01',
    type: 'borewell',
    name: 'Community Borewell #3',
    latitude: 13.1352,
    longitude: 77.5691,
    status: 'SECURE',
    last_seen: isoOffset(2),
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
    id: 100,
    node_id: 'DRAIN-01',
    ts: isoOffset(2),
    severity: 'CRITICAL',
    kind: 'WATER_LEVEL_HIGH',
    message: 'Storm drain exceeded 85% critical threshold.',
    acknowledged: false,
    acked_at: null,
    ...overrides,
  }
}

function makeDashboard(
  drain: NodeSummary,
  borewell: NodeSummary,
  activeAlerts: Alert[] = [],
  recentAlerts: Alert[] = activeAlerts,
): DashboardResponse {
  return {
    nodes: [drain, borewell],
    active_alerts: activeAlerts,
    recent_alerts: recentAlerts,
  }
}

test('existing historical alerts on initial page refresh do not trigger emergency notifications or sound', () => {
  const historicalAlert = makeAlert({
    id: 12,
    ts: isoOffset(3600),
    message: 'Historical storm drain critical alert.',
  })

  const dashboard = makeDashboard(
    makeDrainNode({ status: 'CRITICAL', last_seen: isoOffset(3600) }),
    makeBorewellNode({ last_seen: isoOffset(3600) }),
    [historicalAlert],
  )

  const initial = createInitialEmergencyTrackerState()
  const res = evaluateEmergencyUpdate(initial, dashboard, { nowMs: NOW_MS })

  assert.equal(res.nextState.initialized, true)
  assert.equal(res.newIncidents.length, 0)
  assert.equal(res.nextState.activeIncidents.length, 0)
  assert.equal(res.shouldPlaySound, false)
  assert.ok(res.nextState.seenAlertIds.includes(12))
})

test('new critical drainage condition triggers Critical Flood Alert and sound', () => {
  const baseline = evaluateEmergencyUpdate(
    createInitialEmergencyTrackerState(),
    makeDashboard(makeDrainNode(), makeBorewellNode()),
    { nowMs: NOW_MS },
  )

  const drainAlert = makeAlert({
    id: 201,
    node_id: 'DRAIN-01',
    ts: isoOffset(1),
    kind: 'WATER_LEVEL_HIGH',
    message: 'Water level reached 91.0% during heavy rain.',
  })
  const drainCrit = makeDrainNode({
    status: 'CRITICAL',
    last_seen: isoOffset(1),
    latest: {
      water_level_pct: 91,
      rainfall: 'heavy',
      cover_open: null,
      rate_of_rise: 6.2,
    },
  })

  const res = evaluateEmergencyUpdate(
    baseline.nextState,
    makeDashboard(drainCrit, makeBorewellNode(), [drainAlert]),
    { nowMs: NOW_MS + 3000 },
  )

  assert.equal(res.newIncidents.length, 1)
  assert.equal(res.shouldPlaySound, true)
  assert.equal(res.newIncidents[0].heading, 'Critical Flood Alert')
  assert.equal(res.newIncidents[0].alertId, 201)
  assert.equal(res.newIncidents[0].nodeId, 'DRAIN-01')
  assert.match(res.newIncidents[0].sensorReading, /91\.0%/)
})

test('new unsafe borewell condition triggers Borewell Cover Breach alert', () => {
  const baseline = evaluateEmergencyUpdate(
    createInitialEmergencyTrackerState(),
    makeDashboard(makeDrainNode(), makeBorewellNode()),
    { nowMs: NOW_MS },
  )

  const boreAlert = makeAlert({
    id: 202,
    node_id: 'BORE-01',
    ts: isoOffset(1),
    severity: 'CRITICAL',
    kind: 'BOREWELL_UNSAFE',
    message: 'Magnetic reed switch breach: borewell cover is OPEN.',
  })
  const boreUnsafe = makeBorewellNode({
    status: 'UNSAFE',
    last_seen: isoOffset(1),
    latest: {
      water_level_pct: null,
      rainfall: null,
      cover_open: true,
      rate_of_rise: null,
    },
  })

  const res = evaluateEmergencyUpdate(
    baseline.nextState,
    makeDashboard(makeDrainNode(), boreUnsafe, [boreAlert]),
    { nowMs: NOW_MS + 3000 },
  )

  assert.equal(res.newIncidents.length, 1)
  assert.equal(res.shouldPlaySound, true)
  assert.equal(res.newIncidents[0].heading, 'Borewell Cover Breach')
  assert.equal(res.newIncidents[0].severityLabel, 'UNSAFE')
  assert.equal(res.newIncidents[0].alertId, 202)
})

test('repeated polling of the same alert does not duplicate notifications or replay sound', () => {
  const baseline = evaluateEmergencyUpdate(
    createInitialEmergencyTrackerState(),
    makeDashboard(makeDrainNode(), makeBorewellNode()),
    { nowMs: NOW_MS },
  )

  const alert = makeAlert({ id: 301, ts: isoOffset(0) })
  const drainCrit = makeDrainNode({
    status: 'CRITICAL',
    last_seen: isoOffset(0),
    latest: {
      water_level_pct: 89,
      rainfall: 'heavy',
      cover_open: null,
      rate_of_rise: 5.5,
    },
  })

  const poll1 = evaluateEmergencyUpdate(
    baseline.nextState,
    makeDashboard(drainCrit, makeBorewellNode(), [alert]),
    { nowMs: NOW_MS + 3000 },
  )
  assert.equal(poll1.newIncidents.length, 1)
  assert.equal(poll1.shouldPlaySound, true)

  // Repeat poll with same alert ID and unchanged critical state
  const poll2 = evaluateEmergencyUpdate(
    poll1.nextState,
    makeDashboard(drainCrit, makeBorewellNode(), [alert]),
    { nowMs: NOW_MS + 6000 },
  )
  assert.equal(poll2.newIncidents.length, 0)
  assert.equal(poll2.shouldPlaySound, false)
  assert.equal(poll2.nextState.activeIncidents.length, 1)
})

test('recovery followed by another emergency triggers again even when backend deduplicates alert ID', () => {
  const baseline = evaluateEmergencyUpdate(
    createInitialEmergencyTrackerState(),
    makeDashboard(makeDrainNode(), makeBorewellNode()),
    { nowMs: NOW_MS },
  )

  const dedupedAlert = makeAlert({ id: 401, ts: isoOffset(0) })

  // 1st emergency
  const firstEmergency = evaluateEmergencyUpdate(
    baseline.nextState,
    makeDashboard(
      makeDrainNode({ status: 'CRITICAL', last_seen: new Date(NOW_MS + 3000).toISOString() }),
      makeBorewellNode(),
      [dedupedAlert],
    ),
    { nowMs: NOW_MS + 3000 },
  )
  assert.equal(firstEmergency.newIncidents.length, 1)

  // User dismisses without acknowledging backend alert #401
  const afterDismiss = dismissEmergencyIncident(
    firstEmergency.nextState,
    firstEmergency.newIncidents[0].incidentKey,
  )
  assert.equal(afterDismiss.activeIncidents.length, 0)

  // Genuine recovery back to NORMAL (backend alert #401 still unacknowledged)
  const afterRecovery = evaluateEmergencyUpdate(
    afterDismiss,
    makeDashboard(
      makeDrainNode({ status: 'NORMAL', last_seen: new Date(NOW_MS + 9000).toISOString() }),
      makeBorewellNode(),
      [dedupedAlert],
    ),
    { nowMs: NOW_MS + 9000 },
  )
  assert.equal(afterRecovery.newIncidents.length, 0)
  assert.equal(afterRecovery.nextState.nodeInHazard['DRAIN-01'], false)

  // 2nd emergency while backend still retains deduped alert #401
  const secondEmergency = evaluateEmergencyUpdate(
    afterRecovery.nextState,
    makeDashboard(
      makeDrainNode({
        status: 'CRITICAL',
        last_seen: new Date(NOW_MS + 15000).toISOString(),
        latest: {
          water_level_pct: 92,
          rainfall: 'heavy',
          cover_open: null,
          rate_of_rise: 7.1,
        },
      }),
      makeBorewellNode(),
      [dedupedAlert],
    ),
    { nowMs: NOW_MS + 15000 },
  )

  assert.equal(secondEmergency.newIncidents.length, 1)
  assert.equal(secondEmergency.shouldPlaySound, true)
  assert.equal(secondEmergency.newIncidents[0].alertId, 401)
  assert.equal(secondEmergency.nextState.activeIncidents.length, 1)
})

test('stale telemetry does not trigger new emergency sounds or popups', () => {
  const baseline = evaluateEmergencyUpdate(
    createInitialEmergencyTrackerState(),
    makeDashboard(makeDrainNode(), makeBorewellNode()),
    { nowMs: NOW_MS },
  )

  // Stale alert and stale node (> 30s old)
  const staleAlert = makeAlert({ id: 501, ts: isoOffset(120) })
  const staleDrain = makeDrainNode({
    status: 'CRITICAL',
    last_seen: isoOffset(120),
  })

  const res = evaluateEmergencyUpdate(
    baseline.nextState,
    makeDashboard(staleDrain, makeBorewellNode(), [staleAlert]),
    { nowMs: NOW_MS },
  )

  assert.equal(res.newIncidents.length, 0)
  assert.equal(res.shouldPlaySound, false)
  assert.equal(res.nextState.activeIncidents.length, 0)
})

test('simultaneous drainage and borewell emergencies are both queued cleanly', () => {
  const baseline = evaluateEmergencyUpdate(
    createInitialEmergencyTrackerState(),
    makeDashboard(makeDrainNode(), makeBorewellNode()),
    { nowMs: NOW_MS },
  )

  const t1 = new Date(NOW_MS + 3000).toISOString()
  const drainAlert = makeAlert({
    id: 601,
    node_id: 'DRAIN-01',
    ts: t1,
    kind: 'RAPID_RISE',
    message: 'Rapid water rise during heavy rain.',
  })
  const boreAlert = makeAlert({
    id: 602,
    node_id: 'BORE-01',
    ts: t1,
    kind: 'BOREWELL_UNSAFE',
    message: 'Borewell cover open.',
  })

  const res = evaluateEmergencyUpdate(
    baseline.nextState,
    makeDashboard(
      makeDrainNode({ status: 'CRITICAL', last_seen: t1 }),
      makeBorewellNode({ status: 'UNSAFE', last_seen: t1, latest: { water_level_pct: null, rainfall: null, cover_open: true, rate_of_rise: null } }),
      [drainAlert, boreAlert],
    ),
    { nowMs: NOW_MS + 3000 },
  )

  assert.equal(res.newIncidents.length, 2)
  assert.equal(res.nextState.activeIncidents.length, 2)
  assert.equal(res.shouldPlaySound, true)

  // Clearing one acknowledged incident leaves the other active
  const afterAckOne = clearAcknowledgedIncident(
    res.nextState,
    res.newIncidents[0].incidentKey,
    res.newIncidents[0].alertId,
  )
  assert.equal(afterAckOne.activeIncidents.length, 1)
})

test('muted sound mode does not play audio and never throws without browser AudioContext', () => {
  assert.equal(playEmergencyAlertTone(false), false)
  assert.equal(playEmergencyAlertTone(true), false)
})

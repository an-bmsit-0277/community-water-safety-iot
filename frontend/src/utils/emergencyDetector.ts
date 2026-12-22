import type { Alert, DashboardResponse, NodeSummary } from '../types/telemetry'

export const EMERGENCY_FRESHNESS_MS = 30_000
export const EMERGENCY_FUTURE_SKEW_MS = 5_000

export type EmergencyCategory =
  | 'critical_flood'
  | 'rapid_rise'
  | 'borewell_breach'

export interface EmergencyIncident {
  incidentKey: string
  alertId: number | null
  category: EmergencyCategory
  heading: 'Critical Flood Alert' | 'Borewell Cover Breach'
  severityLabel: 'CRITICAL' | 'UNSAFE'
  nodeId: string
  nodeName: string
  location: string
  latitude: number
  longitude: number
  sensorReading: string
  message: string
  recommendedAction: string
  detectedAt: string
}

export interface EmergencyTrackerState {
  initialized: boolean
  seenAlertIds: ReadonlyArray<number>
  nodeInHazard: Record<string, boolean>
  activeIncidents: ReadonlyArray<EmergencyIncident>
  dismissedIncidentKeys: ReadonlyArray<string>
}

export interface EmergencyEvaluationResult {
  nextState: EmergencyTrackerState
  newIncidents: EmergencyIncident[]
  shouldPlaySound: boolean
}

export function createInitialEmergencyTrackerState(): EmergencyTrackerState {
  return {
    initialized: false,
    seenAlertIds: [],
    nodeInHazard: {},
    activeIncidents: [],
    dismissedIncidentKeys: [],
  }
}

export function isTimestampRecent(
  iso: string | null | undefined,
  nowMs: number,
  freshnessMs: number = EMERGENCY_FRESHNESS_MS,
): boolean {
  if (!iso) return false
  const parsed = Date.parse(iso)
  if (!Number.isFinite(parsed)) return false
  const age = nowMs - parsed
  return age >= -EMERGENCY_FUTURE_SKEW_MS && age <= freshnessMs
}

export function isNodeInCriticalHazard(node: NodeSummary): boolean {
  if (node.type === 'borewell' || node.id === 'BORE-01') {
    return node.status === 'UNSAFE' || node.latest?.cover_open === true
  }
  return node.status === 'CRITICAL'
}

function classifyCategory(
  node: NodeSummary | undefined,
  alert: Alert | undefined,
): EmergencyCategory {
  const nodeId = alert?.node_id ?? node?.id ?? ''
  const kindUpper = (alert?.kind ?? '').toUpperCase()

  if (
    node?.type === 'borewell' ||
    nodeId === 'BORE-01' ||
    kindUpper.includes('BOREWELL')
  ) {
    return 'borewell_breach'
  }

  if (kindUpper.includes('RAPID')) {
    return 'rapid_rise'
  }

  return 'critical_flood'
}

function formatSensorReading(
  category: EmergencyCategory,
  node: NodeSummary | undefined,
): string {
  if (category === 'borewell_breach') {
    if (node?.latest?.cover_open === true) {
      return 'Magnetic reed switch: OPEN (UNSAFE)'
    }
    if (node?.latest?.cover_open === false) {
      return 'Magnetic reed switch: CLOSED'
    }
    return `Status: ${node?.status ?? 'UNSAFE'}`
  }

  const parts: string[] = []
  const level = node?.latest?.water_level_pct
  if (typeof level === 'number' && Number.isFinite(level)) {
    parts.push(`${level.toFixed(1)}% level`)
  }
  const ror = node?.latest?.rate_of_rise
  if (typeof ror === 'number' && Number.isFinite(ror)) {
    parts.push(`${ror > 0 ? '+' : ''}${ror.toFixed(2)} %/min`)
  }
  if (node?.latest?.rainfall && node.latest.rainfall !== 'none') {
    parts.push(`${node.latest.rainfall.toUpperCase()} rain`)
  }
  return parts.length > 0 ? parts.join(' · ') : 'Critical drainage telemetry'
}

function getRecommendedAction(category: EmergencyCategory): string {
  switch (category) {
    case 'borewell_breach':
      return 'Dispatch field personnel immediately to close and lock the borewell cover and secure the perimeter.'
    case 'rapid_rise':
      return 'Rapid surge detected — inspect upstream storm drain grates for blockage and prepare flood diversion.'
    case 'critical_flood':
    default:
      return 'Inspect Ward 5 storm drain immediately for blockage, clear grates, and alert municipal drainage responders.'
  }
}

function buildIncident(
  incidentKey: string,
  node: NodeSummary | undefined,
  alert: Alert | undefined,
  fallbackNowIso: string,
): EmergencyIncident {
  const category = classifyCategory(node, alert)
  const isBorewell = category === 'borewell_breach'
  const nodeId = alert?.node_id ?? node?.id ?? (isBorewell ? 'BORE-01' : 'DRAIN-01')
  const nodeName =
    node?.name ??
    (isBorewell ? 'Community Borewell #3' : 'Ward 5 Storm Drain')
  const latitude = node?.latitude ?? (isBorewell ? 13.1352 : 13.1335)
  const longitude = node?.longitude ?? (isBorewell ? 77.5691 : 77.5674)

  return {
    incidentKey,
    alertId: alert?.id ?? null,
    category,
    heading: isBorewell ? 'Borewell Cover Breach' : 'Critical Flood Alert',
    severityLabel: isBorewell ? 'UNSAFE' : 'CRITICAL',
    nodeId,
    nodeName,
    location: `${nodeName} · Ward 5, Yelahanka`,
    latitude,
    longitude,
    sensorReading: formatSensorReading(category, node),
    message:
      alert?.message ??
      (isBorewell
        ? 'Borewell protective cover detected open by magnetic reed switch.'
        : 'Storm drain reached critical flood level.'),
    recommendedAction: getRecommendedAction(category),
    detectedAt: alert?.ts ?? node?.last_seen ?? fallbackNowIso,
  }
}

export function evaluateEmergencyUpdate(
  prevState: EmergencyTrackerState,
  dashboard: DashboardResponse,
  options: { nowMs?: number; freshnessMs?: number } = {},
): EmergencyEvaluationResult {
  const nowMs = options.nowMs ?? Date.now()
  const freshnessMs = options.freshnessMs ?? EMERGENCY_FRESHNESS_MS
  const nowIso = new Date(nowMs).toISOString()

  const nodesById = new Map<string, NodeSummary>()
  for (const node of dashboard.nodes) {
    nodesById.set(node.id, node)
  }

  const nextNodeInHazard: Record<string, boolean> = {}
  for (const node of dashboard.nodes) {
    nextNodeInHazard[node.id] = isNodeInCriticalHazard(node)
  }

  const seenSet = new Set<number>(prevState.seenAlertIds)

  // Initial baseline load: record existing alerts & node states without alarming.
  if (!prevState.initialized) {
    for (const alert of dashboard.active_alerts) {
      seenSet.add(alert.id)
    }
    for (const alert of dashboard.recent_alerts) {
      seenSet.add(alert.id)
    }

    return {
      nextState: {
        initialized: true,
        seenAlertIds: Array.from(seenSet),
        nodeInHazard: nextNodeInHazard,
        activeIncidents: [],
        dismissedIncidentKeys: [],
      },
      newIncidents: [],
      shouldPlaySound: false,
    }
  }

  const dismissedSet = new Set<string>(prevState.dismissedIncidentKeys)
  const activeAlertById = new Map<number, Alert>()
  const latestCriticalAlertByNode = new Map<string, Alert>()

  for (const alert of dashboard.active_alerts) {
    activeAlertById.set(alert.id, alert)
    if (
      !alert.acknowledged &&
      alert.severity === 'CRITICAL' &&
      !latestCriticalAlertByNode.has(alert.node_id)
    ) {
      latestCriticalAlertByNode.set(alert.node_id, alert)
    }
  }

  const newIncidents: EmergencyIncident[] = []
  const newlyTriggeredNodes = new Set<string>()

  // 1. Detect brand-new unacknowledged CRITICAL alerts from backend.
  for (const alert of dashboard.active_alerts) {
    if (alert.acknowledged || alert.severity !== 'CRITICAL') continue
    if (seenSet.has(alert.id)) continue

    seenSet.add(alert.id)

    const node = nodesById.get(alert.node_id)
    const alertIsFresh = isTimestampRecent(alert.ts, nowMs, freshnessMs)
    const nodeIsFresh = isTimestampRecent(node?.last_seen, nowMs, freshnessMs)

    // Suppress emergency alerts & audio for stale telemetry/historical backfill.
    if (!alertIsFresh && !nodeIsFresh) {
      continue
    }

    const incidentKey = `alert:${alert.id}`
    if (dismissedSet.has(incidentKey)) continue

    const incident = buildIncident(incidentKey, node, alert, nowIso)
    newIncidents.push(incident)
    newlyTriggeredNodes.add(alert.node_id)
  }

  // Record any non-critical or acknowledged alert IDs too so seenSet stays complete.
  for (const alert of dashboard.active_alerts) {
    seenSet.add(alert.id)
  }

  // 2. Detect genuine recovery -> re-emergency transitions (even if backend deduped alert ID).
  for (const node of dashboard.nodes) {
    const wasInHazard = prevState.nodeInHazard[node.id] === true
    const isNowInHazard = nextNodeInHazard[node.id] === true

    if (!wasInHazard && isNowInHazard) {
      if (newlyTriggeredNodes.has(node.id)) continue
      if (!isTimestampRecent(node.last_seen, nowMs, freshnessMs)) continue

      const matchingAlert = latestCriticalAlertByNode.get(node.id)
      const incidentKey = `transition:${node.id}:${node.last_seen ?? nowIso}`
      if (dismissedSet.has(incidentKey)) continue

      const incident = buildIncident(incidentKey, node, matchingAlert, nowIso)
      newIncidents.push(incident)
      newlyTriggeredNodes.add(node.id)
    }
  }

  // 3. Retain still-relevant existing active incidents, refreshing their live sensor reading,
  //    and merge newly triggered incidents (deduplicating per nodeId, newest first).
  const retainedByNode = new Map<string, EmergencyIncident>()

  for (const existing of prevState.activeIncidents) {
    if (dismissedSet.has(existing.incidentKey)) continue

    const node = nodesById.get(existing.nodeId)
    const alertStillActive =
      existing.alertId !== null && activeAlertById.has(existing.alertId)
    const nodeStillInHazard = nextNodeInHazard[existing.nodeId] === true

    // Auto-clear if the alert was acknowledged and the hazard has cleared.
    if (!alertStillActive && !nodeStillInHazard) {
      continue
    }

    const refreshedAlert =
      (existing.alertId !== null
        ? activeAlertById.get(existing.alertId)
        : undefined) ?? latestCriticalAlertByNode.get(existing.nodeId)

    retainedByNode.set(existing.nodeId, {
      ...existing,
      alertId: refreshedAlert?.id ?? existing.alertId,
      sensorReading: formatSensorReading(existing.category, node),
    })
  }

  for (const incoming of newIncidents) {
    retainedByNode.set(incoming.nodeId, incoming)
  }

  // Order newest incidents first, keeping deterministic ordering.
  const mergedIncidents = Array.from(retainedByNode.values()).sort(
    (a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt),
  )

  return {
    nextState: {
      initialized: true,
      seenAlertIds: Array.from(seenSet),
      nodeInHazard: nextNodeInHazard,
      activeIncidents: mergedIncidents,
      dismissedIncidentKeys: Array.from(dismissedSet),
    },
    newIncidents,
    shouldPlaySound: newIncidents.length > 0,
  }
}

export function dismissEmergencyIncident(
  state: EmergencyTrackerState,
  incidentKey: string,
): EmergencyTrackerState {
  const dismissed = new Set(state.dismissedIncidentKeys)
  dismissed.add(incidentKey)
  return {
    ...state,
    activeIncidents: state.activeIncidents.filter(
      (item) => item.incidentKey !== incidentKey,
    ),
    dismissedIncidentKeys: Array.from(dismissed),
  }
}

export function clearAcknowledgedIncident(
  state: EmergencyTrackerState,
  incidentKey: string,
  alertId: number | null,
): EmergencyTrackerState {
  const dismissed = new Set(state.dismissedIncidentKeys)
  dismissed.add(incidentKey)
  return {
    ...state,
    activeIncidents: state.activeIncidents.filter(
      (item) =>
        item.incidentKey !== incidentKey &&
        (alertId === null || item.alertId !== alertId),
    ),
    dismissedIncidentKeys: Array.from(dismissed),
  }
}

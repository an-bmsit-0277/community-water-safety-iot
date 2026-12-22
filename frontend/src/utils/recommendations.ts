import type { Alert, ConnectionState, NodeSummary } from '../types/telemetry'

const STALE_AFTER_MS = 30_000
const FUTURE_SKEW_MS = 5_000

export type RecommendationSeverity = 'critical' | 'warning' | 'stale' | 'normal'

export type RecommendationScenarioId =
  | 'unsafe_borewell'
  | 'critical_drainage'
  | 'rapid_rise'
  | 'drainage_warning'
  | 'backend_unavailable'
  | 'stale_sensor'
  | 'normal'

export type ConditionBasis = 'live' | 'last_known' | 'connection'

export interface ResponseRecommendation {
  id: RecommendationScenarioId
  priority: number
  severity: RecommendationSeverity
  heading: string
  nodeLabel: string
  conditionBasis: ConditionBasis
  basisBadge: string
  contextSummary: string
  actions: readonly string[]
}

export interface RecommendationContext {
  nodes: ReadonlyArray<NodeSummary>
  activeAlerts: ReadonlyArray<Alert>
  connectionState: ConnectionState
  lastUpdated: Date | null
  nowMs?: number
}

function isTimestampWithin30s(
  iso: string | null | undefined,
  nowMs: number,
): boolean {
  if (!iso) return false
  const parsed = Date.parse(iso)
  if (!Number.isFinite(parsed)) return false
  const age = nowMs - parsed
  return age >= -FUTURE_SKEW_MS && age <= STALE_AFTER_MS
}

function formatShortAge(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return 'No timestamp'
  const parsed = Date.parse(iso)
  if (!Number.isFinite(parsed)) return 'Invalid timestamp'
  const ageSec = Math.max(0, Math.floor((nowMs - parsed) / 1000))
  if (ageSec < 60) return `${ageSec}s ago`
  const mins = Math.floor(ageSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  return `${hrs}h ago`
}

function formatISTShort(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return 'No update received yet'
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
  return `${formatted} IST`
}

export function deriveResponseRecommendations(
  ctx: RecommendationContext,
): ResponseRecommendation[] {
  const nowMs = ctx.nowMs ?? Date.now()
  const isConnected = ctx.connectionState === 'connected'

  const drainNode = ctx.nodes.find(
    (n) => n.id === 'DRAIN-01' || n.type === 'drainage',
  )
  const boreNode = ctx.nodes.find(
    (n) => n.id === 'BORE-01' || n.type === 'borewell',
  )

  const drainIsFresh = isConnected && isTimestampWithin30s(drainNode?.last_seen, nowMs)
  const boreIsFresh = isConnected && isTimestampWithin30s(boreNode?.last_seen, nowMs)

  const unackedAlerts = ctx.activeAlerts.filter((a) => !a.acknowledged)

  const unackedBoreAlerts = unackedAlerts.filter(
    (a) =>
      a.node_id === 'BORE-01' || a.kind.toUpperCase().includes('BOREWELL'),
  )
  const unackedRapidRiseAlerts = unackedAlerts.filter((a) =>
    a.kind.toUpperCase().includes('RAPID'),
  )
  const unackedDrainCritAlerts = unackedAlerts.filter(
    (a) =>
      (a.node_id === 'DRAIN-01' || !a.kind.toUpperCase().includes('BOREWELL')) &&
      a.severity === 'CRITICAL' &&
      !a.kind.toUpperCase().includes('RAPID'),
  )
  const unackedDrainWarnAlerts = unackedAlerts.filter(
    (a) =>
      a.node_id === 'DRAIN-01' &&
      a.severity === 'WARNING' &&
      !a.kind.toUpperCase().includes('RAPID'),
  )

  const waterLevel = drainNode?.latest?.water_level_pct ?? null
  const rateOfRise = drainNode?.latest?.rate_of_rise ?? null
  const rainfall = drainNode?.latest?.rainfall ?? null
  const boreOpen =
    boreNode?.latest?.cover_open === true || boreNode?.status === 'UNSAFE'

  const recommendations: ResponseRecommendation[] = []

  // 1. UNSAFE BOREWELL (Priority 1 — preserved even when stale or disconnected)
  const hasBoreHazard = boreOpen || unackedBoreAlerts.length > 0
  if (hasBoreHazard) {
    const isLive = boreIsFresh
    recommendations.push({
      id: 'unsafe_borewell',
      priority: 1,
      severity: 'critical',
      heading: 'Borewell Cover Breach',
      nodeLabel: 'BORE-01',
      conditionBasis: isLive ? 'live' : 'last_known',
      basisBadge: isLive
        ? 'Live Reading'
        : unackedBoreAlerts.length > 0
          ? 'Last-Known · Unresolved'
          : 'Last-Known · Stale',
      contextSummary: isLive
        ? 'Magnetic reed switch reports protective cover open.'
        : `Last reported cover breach (${formatShortAge(boreNode?.last_seen ?? unackedBoreAlerts[0]?.ts, nowMs)}). Incident cannot be confirmed resolved.`,
      actions: [
        'Notify authorized personnel immediately.',
        'Keep people away from the opening.',
        'Request inspection and safe restoration of the protective cover.',
      ],
    })
  }

  // 2. CRITICAL DRAINAGE (Priority 2 — preserved even when stale or disconnected)
  const drainCriticalCondition =
    drainNode?.status === 'CRITICAL' ||
    (waterLevel !== null && waterLevel >= 85) ||
    unackedDrainCritAlerts.length > 0

  if (drainCriticalCondition) {
    const isLive = drainIsFresh
    const levelText =
      waterLevel !== null ? `${waterLevel.toFixed(1)}% water level` : 'critical drain level'
    const rainText = rainfall && rainfall !== 'none' ? ` · ${rainfall} rainfall` : ''
    recommendations.push({
      id: 'critical_drainage',
      priority: 2,
      severity: 'critical',
      heading: 'Immediate Municipal Attention',
      nodeLabel: 'DRAIN-01',
      conditionBasis: isLive ? 'live' : 'last_known',
      basisBadge: isLive
        ? 'Live Reading'
        : unackedDrainCritAlerts.length > 0
          ? 'Last-Known · Unresolved'
          : 'Last-Known · Stale',
      contextSummary: isLive
        ? `Storm drain at ${levelText}${rainText} (critical threshold ≥ 85%).`
        : `Last recorded ${levelText} (${formatShortAge(drainNode?.last_seen ?? unackedDrainCritAlerts[0]?.ts, nowMs)}). Current level unverified.`,
      actions: [
        'Notify authorized emergency personnel.',
        'Keep pedestrians away from affected drainage areas.',
        'Monitor nearby infrastructure and access routes.',
      ],
    })
  }

  // 3. RAPIDLY RISING WATER (Priority 3)
  const rapidRiseCondition =
    (rateOfRise !== null && rateOfRise >= 5.0) ||
    unackedRapidRiseAlerts.length > 0

  if (rapidRiseCondition) {
    const isLive = drainIsFresh
    const isCriticalSurge =
      rainfall === 'heavy' ||
      unackedRapidRiseAlerts.some((a) => a.severity === 'CRITICAL')
    const rorText =
      rateOfRise !== null ? `+${rateOfRise.toFixed(2)} %/min` : '≥ 5.0 %/min'
    recommendations.push({
      id: 'rapid_rise',
      priority: 3,
      severity: isCriticalSurge ? 'critical' : 'warning',
      heading: 'Accelerated Water Rise Detected',
      nodeLabel: 'DRAIN-01',
      conditionBasis: isLive ? 'live' : 'last_known',
      basisBadge: isLive ? 'Live Reading' : 'Last-Known · Unresolved',
      contextSummary: isLive
        ? `Rise rate at ${rorText}${rainfall && rainfall !== 'none' ? ` during ${rainfall} rainfall` : ''}.`
        : `Last recorded rise rate ${rorText} (${formatShortAge(drainNode?.last_seen ?? unackedRapidRiseAlerts[0]?.ts, nowMs)}).`,
      actions: [
        'Escalate monitoring priority.',
        'Review rainfall and recent drainage trends.',
        'Notify the responsible municipal team.',
      ],
    })
  }

  // 4. DRAINAGE WARNING (Priority 4 — shown when warning active and not already critical)
  const drainWarningCondition =
    !drainCriticalCondition &&
    (drainNode?.status === 'WARNING' ||
      (waterLevel !== null && waterLevel >= 60) ||
      unackedDrainWarnAlerts.length > 0)

  if (drainWarningCondition) {
    const isLive = drainIsFresh
    const levelText =
      waterLevel !== null ? `${waterLevel.toFixed(1)}% capacity` : 'warning threshold'
    recommendations.push({
      id: 'drainage_warning',
      priority: 4,
      severity: 'warning',
      heading: 'Preventive Inspection Recommended',
      nodeLabel: 'DRAIN-01',
      conditionBasis: isLive ? 'live' : 'last_known',
      basisBadge: isLive ? 'Live Reading' : 'Last-Known · Unresolved',
      contextSummary: isLive
        ? `Drainage level elevated at ${levelText} (warning range 60–84%).`
        : `Last recorded elevated level at ${levelText} (${formatShortAge(drainNode?.last_seen ?? unackedDrainWarnAlerts[0]?.ts, nowMs)}).`,
      actions: [
        'Notify the responsible maintenance team.',
        'Review drainage blockage indicators.',
        'Monitor the water-level trend.',
      ],
    })
  }

  // 5. BACKEND UNAVAILABLE (Priority 5)
  if (!isConnected) {
    const lastUpdateLabel = ctx.lastUpdated
      ? `${formatISTShort(ctx.lastUpdated)} (${formatShortAge(ctx.lastUpdated.toISOString(), nowMs)})`
      : 'No successful update yet'
    recommendations.push({
      id: 'backend_unavailable',
      priority: 5,
      severity: 'warning',
      heading: 'Monitoring Connection Interrupted',
      nodeLabel: 'API Link',
      conditionBasis: 'connection',
      basisBadge: 'Reconnecting',
      contextSummary: `Current sensor conditions cannot be verified. Last successful update: ${lastUpdateLabel}.`,
      actions: [
        'Treat displayed readings as last-known values until API connectivity returns.',
        `Last successful API update: ${lastUpdateLabel}.`,
        'Verify network access and wait for automatic 3-second polling recovery.',
      ],
    })
  }

  // 6. STALE SENSOR (Priority 6 — when API is connected but one or more sensors are >30s old)
  if (isConnected) {
    const staleSensors: string[] = []
    if (!drainIsFresh) staleSensors.push('DRAIN-01')
    if (!boreIsFresh) staleSensors.push('BORE-01')

    if (staleSensors.length > 0) {
      recommendations.push({
        id: 'stale_sensor',
        priority: 6,
        severity: 'stale',
        heading: 'Sensor Verification Required',
        nodeLabel: staleSensors.join(', '),
        conditionBasis: 'last_known',
        basisBadge: 'Telemetry Stale (>30s)',
        contextSummary: `No recent reading within 30s from ${staleSensors.join(' and ')}. Last-known values may not reflect current field conditions.`,
        actions: [
          'Verify sensor power and connectivity.',
          'Check the telemetry gateway.',
          'Arrange physical verification if necessary.',
        ],
      })
    }
  }

  // 7. NORMAL CONDITIONS (Priority 7 — only when API connected, all sensors fresh, and zero active hazards)
  if (recommendations.length === 0) {
    recommendations.push({
      id: 'normal',
      priority: 7,
      severity: 'normal',
      heading: 'Routine Monitoring',
      nodeLabel: 'DRAIN-01, BORE-01',
      conditionBasis: 'live',
      basisBadge: 'Live · Nominal',
      contextSummary:
        'Drainage levels and borewell cover status are within normal operating thresholds.',
      actions: [
        'Continue monitoring sensor readings.',
        'Maintain scheduled infrastructure inspections.',
      ],
    })
  }

  return recommendations.sort((a, b) => a.priority - b.priority)
}

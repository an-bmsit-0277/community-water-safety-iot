export const WARNING_THRESHOLD_PCT = 60
export const CRITICAL_THRESHOLD_PCT = 85
export const OVERFLOW_THRESHOLD_PCT = 100

export const DEFAULT_STALE_AFTER_MS = 30_000
export const DEFAULT_FUTURE_SKEW_MS = 5_000
export const DEFAULT_MIN_SAMPLES = 3
export const DEFAULT_MIN_SPAN_MS = 10_000
export const DEFAULT_MAX_GAP_MS = 90_000
export const DEFAULT_WINDOW_MS = 5 * 60_000
export const DEFAULT_MAX_SAMPLES = 12
export const STABLE_SLOPE_THRESHOLD = 0.25

export type FloodOutlookState =
  | 'insufficient_data'
  | 'stale'
  | 'unstable'
  | 'stable'
  | 'decreasing'
  | 'rising'
  | 'critical_reached'
  | 'potential_overflow'

export type FloodTrendDirection =
  | 'rising'
  | 'decreasing'
  | 'stable'
  | 'unstable'
  | 'insufficient'

export interface FloodTelemetrySample {
  ts?: string | null
  water_level_pct?: number | null
}

export interface FloodPredictionOptions {
  nowMs?: number
  staleAfterMs?: number
  minSamples?: number
  minSpanMs?: number
  maxGapMs?: number
  windowMs?: number
  maxSamples?: number
}

export interface FloodOutlookResult {
  state: FloodOutlookState
  statusLabel: string
  trendDirection: FloodTrendDirection
  currentWaterLevelPct: number | null
  rateOfRisePerMin: number | null
  timeToCriticalMinutes: number | null
  timeToOverflowMinutes: number | null
  criticalEtaLabel: string
  overflowEtaLabel: string
  sampleCount: number
  spanSeconds: number
  rSquared: number | null
  latestTimestamp: string | null
  isStale: boolean
}

interface ValidPoint {
  ts: string
  tsMs: number
  level: number
}

const STATE_LABELS: Record<FloodOutlookState, string> = {
  insufficient_data: 'Insufficient recent data',
  stale: 'Telemetry stale',
  unstable: 'Trend unstable',
  stable: 'Stable',
  decreasing: 'Water level decreasing',
  rising: 'Rising',
  critical_reached: 'Critical threshold reached',
  potential_overflow: 'Potential overflow',
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function formatEtaMinutes(
  minutes: number | null,
  fallbackLabel = '—',
): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) {
    return fallbackLabel
  }
  const totalSeconds = Math.round(minutes * 60)
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return fallbackLabel
  }
  if (totalSeconds < 60) {
    return 'Under 1 min'
  }
  if (totalSeconds >= 3600) {
    const hours = Math.floor(totalSeconds / 3600)
    const remMinutes = Math.floor((totalSeconds % 3600) / 60)
    return remMinutes > 0 ? `${hours} hr ${remMinutes} min` : `${hours} hr`
  }
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return secs > 0 ? `${mins} min ${secs} sec` : `${mins} min`
}

function sanitizeAndSortSamples(
  samples: ReadonlyArray<FloodTelemetrySample>,
  nowMs: number,
): ValidPoint[] {
  const parsed: ValidPoint[] = []

  for (const sample of samples) {
    if (!sample || typeof sample.ts !== 'string' || sample.ts.trim() === '') {
      continue
    }
    const tsMs = Date.parse(sample.ts)
    if (!Number.isFinite(tsMs) || tsMs > nowMs + DEFAULT_FUTURE_SKEW_MS) {
      continue
    }
    const level = sample.water_level_pct
    if (
      typeof level !== 'number' ||
      !Number.isFinite(level) ||
      level < 0 ||
      level > 100
    ) {
      continue
    }
    parsed.push({ ts: sample.ts, tsMs, level })
  }

  if (parsed.length <= 1) return parsed

  // Stable chronological sort, then deduplicate identical timestamps keeping the last occurrence.
  const indexed = parsed.map((pt, idx) => ({ pt, idx }))
  indexed.sort((a, b) => a.pt.tsMs - b.pt.tsMs || a.idx - b.idx)

  const deduped: ValidPoint[] = []
  for (const { pt } of indexed) {
    if (deduped.length > 0 && deduped[deduped.length - 1].tsMs === pt.tsMs) {
      deduped[deduped.length - 1] = pt
    } else {
      deduped.push(pt)
    }
  }
  return deduped
}

function extractContiguousRecentSegment(
  sortedPoints: ReadonlyArray<ValidPoint>,
  maxGapMs: number,
  windowMs: number,
  maxSamples: number,
): ValidPoint[] {
  if (sortedPoints.length === 0) return []

  const latest = sortedPoints[sortedPoints.length - 1]
  const windowStartMs = latest.tsMs - windowMs
  const segmentReversed: ValidPoint[] = [latest]

  for (let i = sortedPoints.length - 2; i >= 0; i -= 1) {
    if (segmentReversed.length >= maxSamples) break
    const prev = sortedPoints[i]
    const next = segmentReversed[segmentReversed.length - 1]

    if (prev.tsMs < windowStartMs) break
    if (next.tsMs - prev.tsMs > maxGapMs) break

    segmentReversed.push(prev)
  }

  return segmentReversed.reverse()
}

interface RegressionAnalysis {
  slopePerMin: number
  rSquared: number
  rmse: number
  range: number
  isReliable: boolean
}

function analyzeTrend(points: ReadonlyArray<ValidPoint>): RegressionAnalysis {
  const n = points.length
  const t0 = points[0].tsMs
  const timesMin = points.map((p) => (p.tsMs - t0) / 60_000)
  const levels = points.map((p) => p.level)

  let sumT = 0
  let sumY = 0
  let minLevel = levels[0]
  let maxLevel = levels[0]

  for (let i = 0; i < n; i += 1) {
    sumT += timesMin[i]
    sumY += levels[i]
    if (levels[i] < minLevel) minLevel = levels[i]
    if (levels[i] > maxLevel) maxLevel = levels[i]
  }

  const meanT = sumT / n
  const meanY = sumY / n

  let stt = 0
  let sty = 0
  let syy = 0

  for (let i = 0; i < n; i += 1) {
    const dt = timesMin[i] - meanT
    const dy = levels[i] - meanY
    stt += dt * dt
    sty += dt * dy
    syy += dy * dy
  }

  if (stt <= 0 || !Number.isFinite(stt)) {
    return {
      slopePerMin: 0,
      rSquared: 0,
      rmse: 0,
      range: maxLevel - minLevel,
      isReliable: false,
    }
  }

  const slopePerMin = sty / stt
  const intercept = meanY - slopePerMin * meanT

  let sse = 0
  for (let i = 0; i < n; i += 1) {
    const predicted = intercept + slopePerMin * timesMin[i]
    const residual = levels[i] - predicted
    sse += residual * residual
  }

  const rmse = Math.sqrt(sse / n)
  const range = maxLevel - minLevel
  const rSquared = syy > 1e-9 ? Math.max(0, Math.min(1, (sty * sty) / (stt * syy))) : 1

  if (!Number.isFinite(slopePerMin)) {
    return {
      slopePerMin: 0,
      rSquared: 0,
      rmse,
      range,
      isReliable: false,
    }
  }

  // Near-zero slope: stable unless wild oscillation is present.
  if (Math.abs(slopePerMin) < STABLE_SLOPE_THRESHOLD) {
    const oscillating = range >= 10 && rmse >= 3.5
    return {
      slopePerMin,
      rSquared,
      rmse,
      range,
      isReliable: !oscillating,
    }
  }

  // Non-trivial slope: reject single sudden jumps and noisy oscillating series.
  let totalPath = 0
  let maxStep = 0
  const direction = slopePerMin > 0 ? 1 : -1
  const netChange = Math.abs(levels[n - 1] - levels[0])
  const stepSignificance = Math.max(0.01, (netChange / (n - 1)) * 0.15)
  let alignedSteps = 0

  for (let i = 1; i < n; i += 1) {
    const delta = levels[i] - levels[i - 1]
    const absDelta = Math.abs(delta)
    totalPath += absDelta
    if (absDelta > maxStep) maxStep = absDelta
    if (delta * direction >= stepSignificance) {
      alignedSteps += 1
    }
  }

  const efficiencyRatio = totalPath > 0 ? netChange / totalPath : 0
  const singleJumpDominates =
    (maxStep >= 8 && totalPath > 0 && maxStep / totalPath >= 0.75) ||
    (alignedSteps < 2 && maxStep >= 4)

  const linearEnough = rSquared >= 0.55 && efficiencyRatio >= 0.5
  const isReliable = !singleJumpDominates && linearEnough

  return {
    slopePerMin,
    rSquared,
    rmse,
    range,
    isReliable,
  }
}

export function estimateFloodOutlook(
  samples: ReadonlyArray<FloodTelemetrySample>,
  options: FloodPredictionOptions = {},
): FloodOutlookResult {
  const nowMs = options.nowMs ?? Date.now()
  const staleAfterMs = options.staleAfterMs ?? DEFAULT_STALE_AFTER_MS
  const minSamples = options.minSamples ?? DEFAULT_MIN_SAMPLES
  const minSpanMs = options.minSpanMs ?? DEFAULT_MIN_SPAN_MS
  const maxGapMs = options.maxGapMs ?? DEFAULT_MAX_GAP_MS
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS
  const maxSamples = options.maxSamples ?? DEFAULT_MAX_SAMPLES

  const sorted = sanitizeAndSortSamples(samples, nowMs)

  if (sorted.length === 0) {
    return {
      state: 'insufficient_data',
      statusLabel: STATE_LABELS.insufficient_data,
      trendDirection: 'insufficient',
      currentWaterLevelPct: null,
      rateOfRisePerMin: null,
      timeToCriticalMinutes: null,
      timeToOverflowMinutes: null,
      criticalEtaLabel: 'Insufficient data',
      overflowEtaLabel: 'Insufficient data',
      sampleCount: 0,
      spanSeconds: 0,
      rSquared: null,
      latestTimestamp: null,
      isStale: false,
    }
  }

  const latest = sorted[sorted.length - 1]
  const currentLevel = roundTo(latest.level, 1)
  const ageMs = nowMs - latest.tsMs

  // Suppress estimates when telemetry is stale.
  if (ageMs > staleAfterMs) {
    return {
      state: 'stale',
      statusLabel: STATE_LABELS.stale,
      trendDirection: 'insufficient',
      currentWaterLevelPct: currentLevel,
      rateOfRisePerMin: null,
      timeToCriticalMinutes: null,
      timeToOverflowMinutes: null,
      criticalEtaLabel: 'Telemetry stale',
      overflowEtaLabel: 'Telemetry stale',
      sampleCount: 1,
      spanSeconds: 0,
      rSquared: null,
      latestTimestamp: latest.ts,
      isStale: true,
    }
  }

  const segment = extractContiguousRecentSegment(
    sorted,
    maxGapMs,
    windowMs,
    maxSamples,
  )
  const spanMs =
    segment.length >= 2
      ? segment[segment.length - 1].tsMs - segment[0].tsMs
      : 0
  const spanSeconds = Math.max(0, Math.round(spanMs / 1000))
  const hasSufficientWindow =
    segment.length >= minSamples && spanMs >= minSpanMs

  const analysis = hasSufficientWindow ? analyzeTrend(segment) : null
  const roundedSlope =
    analysis && analysis.isReliable ? roundTo(analysis.slopePerMin, 2) : null
  const roundedR2 = analysis ? roundTo(analysis.rSquared, 2) : null

  // At or above 100%: potential overflow state regardless of sample window.
  if (latest.level >= OVERFLOW_THRESHOLD_PCT) {
    const dir: FloodTrendDirection = !analysis
      ? 'insufficient'
      : !analysis.isReliable
        ? 'unstable'
        : analysis.slopePerMin >= STABLE_SLOPE_THRESHOLD
          ? 'rising'
          : analysis.slopePerMin <= -STABLE_SLOPE_THRESHOLD
            ? 'decreasing'
            : 'stable'

    return {
      state: 'potential_overflow',
      statusLabel: STATE_LABELS.potential_overflow,
      trendDirection: dir,
      currentWaterLevelPct: currentLevel,
      rateOfRisePerMin: roundedSlope,
      timeToCriticalMinutes: 0,
      timeToOverflowMinutes: 0,
      criticalEtaLabel: 'Critical level reached',
      overflowEtaLabel: 'Overflow threshold reached',
      sampleCount: segment.length,
      spanSeconds,
      rSquared: roundedR2,
      latestTimestamp: latest.ts,
      isStale: false,
    }
  }

  // Insufficient recent contiguous readings.
  if (!analysis) {
    if (latest.level >= CRITICAL_THRESHOLD_PCT) {
      return {
        state: 'critical_reached',
        statusLabel: STATE_LABELS.critical_reached,
        trendDirection: 'insufficient',
        currentWaterLevelPct: currentLevel,
        rateOfRisePerMin: null,
        timeToCriticalMinutes: 0,
        timeToOverflowMinutes: null,
        criticalEtaLabel: 'Critical level reached',
        overflowEtaLabel: 'Insufficient data',
        sampleCount: segment.length,
        spanSeconds,
        rSquared: null,
        latestTimestamp: latest.ts,
        isStale: false,
      }
    }

    return {
      state: 'insufficient_data',
      statusLabel: STATE_LABELS.insufficient_data,
      trendDirection: 'insufficient',
      currentWaterLevelPct: currentLevel,
      rateOfRisePerMin: null,
      timeToCriticalMinutes: null,
      timeToOverflowMinutes: null,
      criticalEtaLabel: 'Insufficient data',
      overflowEtaLabel: 'Insufficient data',
      sampleCount: segment.length,
      spanSeconds,
      rSquared: null,
      latestTimestamp: latest.ts,
      isStale: false,
    }
  }

  // Unreliable trend (sudden manual jump or noisy oscillation).
  if (!analysis.isReliable) {
    if (latest.level >= CRITICAL_THRESHOLD_PCT) {
      return {
        state: 'critical_reached',
        statusLabel: STATE_LABELS.critical_reached,
        trendDirection: 'unstable',
        currentWaterLevelPct: currentLevel,
        rateOfRisePerMin: null,
        timeToCriticalMinutes: 0,
        timeToOverflowMinutes: null,
        criticalEtaLabel: 'Critical level reached',
        overflowEtaLabel: 'Trend unstable',
        sampleCount: segment.length,
        spanSeconds,
        rSquared: roundedR2,
        latestTimestamp: latest.ts,
        isStale: false,
      }
    }

    return {
      state: 'unstable',
      statusLabel: STATE_LABELS.unstable,
      trendDirection: 'unstable',
      currentWaterLevelPct: currentLevel,
      rateOfRisePerMin: null,
      timeToCriticalMinutes: null,
      timeToOverflowMinutes: null,
      criticalEtaLabel: 'Trend unstable',
      overflowEtaLabel: 'Trend unstable',
      sampleCount: segment.length,
      spanSeconds,
      rSquared: roundedR2,
      latestTimestamp: latest.ts,
      isStale: false,
    }
  }

  // Decreasing water level.
  if (analysis.slopePerMin <= -STABLE_SLOPE_THRESHOLD) {
    if (latest.level >= CRITICAL_THRESHOLD_PCT) {
      return {
        state: 'critical_reached',
        statusLabel: STATE_LABELS.critical_reached,
        trendDirection: 'decreasing',
        currentWaterLevelPct: currentLevel,
        rateOfRisePerMin: roundedSlope,
        timeToCriticalMinutes: 0,
        timeToOverflowMinutes: null,
        criticalEtaLabel: 'Critical level reached',
        overflowEtaLabel: 'Receding',
        sampleCount: segment.length,
        spanSeconds,
        rSquared: roundedR2,
        latestTimestamp: latest.ts,
        isStale: false,
      }
    }

    return {
      state: 'decreasing',
      statusLabel: STATE_LABELS.decreasing,
      trendDirection: 'decreasing',
      currentWaterLevelPct: currentLevel,
      rateOfRisePerMin: roundedSlope,
      timeToCriticalMinutes: null,
      timeToOverflowMinutes: null,
      criticalEtaLabel: 'Receding',
      overflowEtaLabel: 'Receding',
      sampleCount: segment.length,
      spanSeconds,
      rSquared: roundedR2,
      latestTimestamp: latest.ts,
      isStale: false,
    }
  }

  // Stable water level.
  if (Math.abs(analysis.slopePerMin) < STABLE_SLOPE_THRESHOLD) {
    if (latest.level >= CRITICAL_THRESHOLD_PCT) {
      return {
        state: 'critical_reached',
        statusLabel: STATE_LABELS.critical_reached,
        trendDirection: 'stable',
        currentWaterLevelPct: currentLevel,
        rateOfRisePerMin: roundedSlope,
        timeToCriticalMinutes: 0,
        timeToOverflowMinutes: null,
        criticalEtaLabel: 'Critical level reached',
        overflowEtaLabel: 'Stable',
        sampleCount: segment.length,
        spanSeconds,
        rSquared: roundedR2,
        latestTimestamp: latest.ts,
        isStale: false,
      }
    }

    return {
      state: 'stable',
      statusLabel: STATE_LABELS.stable,
      trendDirection: 'stable',
      currentWaterLevelPct: currentLevel,
      rateOfRisePerMin: roundedSlope,
      timeToCriticalMinutes: null,
      timeToOverflowMinutes: null,
      criticalEtaLabel: 'Stable',
      overflowEtaLabel: 'Stable',
      sampleCount: segment.length,
      spanSeconds,
      rSquared: roundedR2,
      latestTimestamp: latest.ts,
      isStale: false,
    }
  }

  // Positive sustained rise: compute time-to-critical and time-to-overflow.
  const positiveSlope = analysis.slopePerMin
  const rawOverflowMin = (OVERFLOW_THRESHOLD_PCT - latest.level) / positiveSlope
  const timeToOverflowMinutes =
    Number.isFinite(rawOverflowMin) && rawOverflowMin >= 0
      ? roundTo(rawOverflowMin, 2)
      : null

  if (latest.level >= CRITICAL_THRESHOLD_PCT) {
    return {
      state: 'critical_reached',
      statusLabel: STATE_LABELS.critical_reached,
      trendDirection: 'rising',
      currentWaterLevelPct: currentLevel,
      rateOfRisePerMin: roundedSlope,
      timeToCriticalMinutes: 0,
      timeToOverflowMinutes,
      criticalEtaLabel: 'Critical level reached',
      overflowEtaLabel: formatEtaMinutes(timeToOverflowMinutes, 'Overflow imminent'),
      sampleCount: segment.length,
      spanSeconds,
      rSquared: roundedR2,
      latestTimestamp: latest.ts,
      isStale: false,
    }
  }

  const rawCriticalMin = (CRITICAL_THRESHOLD_PCT - latest.level) / positiveSlope
  const timeToCriticalMinutes =
    Number.isFinite(rawCriticalMin) && rawCriticalMin >= 0
      ? roundTo(rawCriticalMin, 2)
      : null

  return {
    state: 'rising',
    statusLabel: STATE_LABELS.rising,
    trendDirection: 'rising',
    currentWaterLevelPct: currentLevel,
    rateOfRisePerMin: roundedSlope,
    timeToCriticalMinutes,
    timeToOverflowMinutes,
    criticalEtaLabel: formatEtaMinutes(timeToCriticalMinutes, '—'),
    overflowEtaLabel: formatEtaMinutes(timeToOverflowMinutes, '—'),
    sampleCount: segment.length,
    spanSeconds,
    rSquared: roundedR2,
    latestTimestamp: latest.ts,
    isStale: false,
  }
}

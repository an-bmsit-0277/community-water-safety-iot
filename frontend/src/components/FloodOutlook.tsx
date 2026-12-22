import { useMemo } from 'react'
import {
  Activity,
  AlertTriangle,
  Clock,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import type { NodeSummary, TelemetryPoint } from '../types/telemetry'
import {
  CRITICAL_THRESHOLD_PCT,
  OVERFLOW_THRESHOLD_PCT,
  WARNING_THRESHOLD_PCT,
  estimateFloodOutlook,
  type FloodOutlookState,
  type FloodTrendDirection,
} from '../utils/floodPrediction'
import { getTimestampFreshness } from '../utils/freshness'

interface FloodOutlookProps {
  telemetry: TelemetryPoint[]
  drainNode?: NodeSummary
  lastUpdated?: Date | null
  nowMs?: number
}

function getStateTone(
  state: FloodOutlookState,
  timeToCriticalMinutes: number | null,
): {
  badge: string
  cardBorder: string
  barFill: string
  accentText: string
} {
  if (state === 'potential_overflow' || state === 'critical_reached') {
    return {
      badge: 'border-crit/40 bg-crit/12 text-rose-300',
      cardBorder: 'border-crit/40 bg-crit/[0.04]',
      barFill: 'bg-crit',
      accentText: 'text-rose-300',
    }
  }

  if (state === 'rising') {
    const urgent =
      timeToCriticalMinutes !== null && timeToCriticalMinutes <= 5
    return urgent
      ? {
          badge: 'border-crit/40 bg-crit/12 text-rose-300',
          cardBorder: 'border-crit/35',
          barFill: 'bg-crit',
          accentText: 'text-rose-300',
        }
      : {
          badge: 'border-warn/35 bg-warn/12 text-amber-300',
          cardBorder: 'border-warn/30',
          barFill: 'bg-warn',
          accentText: 'text-amber-300',
        }
  }

  if (state === 'unstable') {
    return {
      badge: 'border-warn/35 bg-warn/12 text-amber-300',
      cardBorder: '',
      barFill: 'bg-warn',
      accentText: 'text-amber-300',
    }
  }

  if (state === 'stable' || state === 'decreasing') {
    return {
      badge: 'border-safe/30 bg-safe/10 text-emerald-300',
      cardBorder: '',
      barFill: 'bg-safe',
      accentText: 'text-emerald-300',
    }
  }

  // stale | insufficient_data
  return {
    badge: 'border-slate-blue/25 bg-surface-3/80 text-slate-blue',
    cardBorder: '',
    barFill: 'bg-slate-blue/60',
    accentText: 'text-slate-blue',
  }
}

function getLevelBarColor(levelPct: number | null, isStale: boolean): string {
  if (levelPct === null || isStale) return 'bg-slate-blue/50'
  if (levelPct >= CRITICAL_THRESHOLD_PCT) return 'bg-crit'
  if (levelPct >= WARNING_THRESHOLD_PCT) return 'bg-warn'
  return 'bg-safe'
}

function TrendDirectionBadge({
  direction,
  isStale,
}: {
  direction: FloodTrendDirection
  isStale: boolean
}) {
  if (isStale) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-slate-blue">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        Stale
      </span>
    )
  }

  switch (direction) {
    case 'rising':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-300">
          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
          Rising
        </span>
      )
    case 'decreasing':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-300">
          <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
          Decreasing
        </span>
      )
    case 'stable':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-300">
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          Steady
        </span>
      )
    case 'unstable':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Fluctuating
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-slate-blue">
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          Awaiting trend
        </span>
      )
  }
}

export function FloodOutlook({
  telemetry,
  drainNode,
  lastUpdated = null,
  nowMs,
}: FloodOutlookProps) {
  const referenceNowMs = nowMs ?? (lastUpdated ? lastUpdated.getTime() : undefined)

  const outlook = useMemo(
    () =>
      estimateFloodOutlook(telemetry, {
        nowMs: referenceNowMs,
      }),
    [telemetry, referenceNowMs],
  )

  const latestFreshness = getTimestampFreshness(
    outlook.latestTimestamp,
    referenceNowMs,
  )

  const tone = getStateTone(outlook.state, outlook.timeToCriticalMinutes)
  const levelPct = outlook.currentWaterLevelPct
  const clampedLevel =
    levelPct !== null ? Math.max(0, Math.min(100, levelPct)) : 0
  const barFillClass = getLevelBarColor(levelPct, outlook.isStale)
  const isRising = outlook.trendDirection === 'rising' && !outlook.isStale

  const rorDisplay =
    outlook.rateOfRisePerMin !== null
      ? `${outlook.rateOfRisePerMin > 0 ? '+' : ''}${outlook.rateOfRisePerMin.toFixed(2)}`
      : '—'

  const criticalIsActive =
    outlook.state === 'critical_reached' ||
    outlook.state === 'potential_overflow'
  const criticalIsUrgent =
    outlook.state === 'rising' &&
    outlook.timeToCriticalMinutes !== null &&
    outlook.timeToCriticalMinutes <= 5
  const overflowIsUrgent =
    outlook.state === 'potential_overflow' ||
    (outlook.timeToOverflowMinutes !== null &&
      outlook.timeToOverflowMinutes <= 10 &&
      outlook.trendDirection === 'rising')

  return (
    <section
      aria-label="Flood Outlook"
      className={['glass-panel p-5', tone.cardBorder].join(' ')}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-blue/15 bg-surface-3 text-cyan-glow">
            {isRising ? (
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Activity className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-ice">
                Flood Outlook
              </h2>
              <span
                className={[
                  'inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.04em]',
                  tone.badge,
                ].join(' ')}
              >
                {outlook.statusLabel}
              </span>
            </div>
            <p className="font-mono text-[11px] text-slate-blue">
              DRAIN-01 · Linear Trend Projection
              {drainNode?.status ? ` · Status: ${drainNode.status}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-slate-blue/15 bg-surface-1/80 px-2.5 py-1">
            <TrendDirectionBadge
              direction={outlook.trendDirection}
              isStale={outlook.isStale}
            />
          </div>
          {outlook.latestTimestamp && (
            <span className="tabular-telemetry font-mono text-[11px] text-muted-blue">
              Updated {latestFreshness.relativeText}
            </span>
          )}
        </div>
      </div>

      {/* 4 Telemetry & ETA Readouts */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Current Water Level */}
        <div className="rounded-xl border border-slate-blue/15 bg-surface-1/75 px-3.5 py-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-slate-blue">
            Current Level
          </p>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span
              key={levelPct ?? 'none'}
              className={[
                'animate-value-tick tabular-telemetry font-display text-2xl font-semibold leading-none tracking-[-0.02em]',
                levelPct === null || outlook.isStale
                  ? 'text-slate-blue'
                  : levelPct >= CRITICAL_THRESHOLD_PCT
                    ? 'text-rose-300'
                    : levelPct >= WARNING_THRESHOLD_PCT
                      ? 'text-amber-300'
                      : 'text-ice',
              ].join(' ')}
            >
              {levelPct !== null ? levelPct.toFixed(1) : '—'}
            </span>
            {levelPct !== null && (
              <span className="font-mono text-xs text-slate-blue">%</span>
            )}
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-muted-blue">
            {outlook.sampleCount > 0 && !outlook.isStale
              ? `${outlook.sampleCount} samples · ${outlook.spanSeconds}s span`
              : outlook.isStale
                ? 'Awaiting recent reading'
                : 'No recent samples'}
          </p>
        </div>

        {/* Smoothed Rate of Rise */}
        <div className="rounded-xl border border-slate-blue/15 bg-surface-1/75 px-3.5 py-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-slate-blue">
            Smoothed Rise Rate
          </p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              key={rorDisplay}
              className={[
                'animate-value-tick tabular-telemetry font-display text-2xl font-semibold leading-none tracking-[-0.02em]',
                outlook.rateOfRisePerMin === null
                  ? 'text-slate-blue'
                  : outlook.rateOfRisePerMin >= 5
                    ? 'text-rose-300'
                    : outlook.rateOfRisePerMin > 0.25
                      ? 'text-amber-300'
                      : outlook.rateOfRisePerMin < -0.25
                        ? 'text-emerald-300'
                        : 'text-ice',
              ].join(' ')}
            >
              {rorDisplay}
            </span>
            {outlook.rateOfRisePerMin !== null && (
              <span className="font-mono text-[11px] text-slate-blue">
                %/min
              </span>
            )}
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-muted-blue">
            {outlook.state === 'unstable'
              ? 'High variance · suppressed'
              : outlook.isStale
                ? 'Last reading > 30s old'
                : 'Timestamp regression slope'}
          </p>
        </div>

        {/* Est. Time to Critical (85%) */}
        <div
          className={[
            'rounded-xl border px-3.5 py-3',
            criticalIsActive || criticalIsUrgent
              ? 'border-crit/35 bg-crit/[0.07]'
              : outlook.state === 'rising'
                ? 'border-warn/30 bg-warn/[0.05]'
                : 'border-slate-blue/15 bg-surface-1/75',
          ].join(' ')}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-slate-blue">
            Est. Time to Critical (85%)
          </p>
          <p
            key={outlook.criticalEtaLabel}
            className={[
              'animate-value-tick tabular-telemetry mt-1.5 font-display text-xl font-semibold leading-tight tracking-[-0.015em]',
              criticalIsActive || criticalIsUrgent
                ? 'text-rose-300'
                : outlook.state === 'rising'
                  ? 'text-amber-300'
                  : outlook.state === 'stable' || outlook.state === 'decreasing'
                    ? 'text-emerald-300'
                    : 'text-slate-blue',
            ].join(' ')}
          >
            {outlook.criticalEtaLabel}
          </p>
          <p className="mt-1.5 font-mono text-[11px] text-muted-blue">
            Threshold: {CRITICAL_THRESHOLD_PCT}% capacity
          </p>
        </div>

        {/* Est. Time to Overflow (100%) */}
        <div
          className={[
            'rounded-xl border px-3.5 py-3',
            overflowIsUrgent
              ? 'border-crit/35 bg-crit/[0.07]'
              : outlook.state === 'rising'
                ? 'border-warn/25 bg-warn/[0.04]'
                : 'border-slate-blue/15 bg-surface-1/75',
          ].join(' ')}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-slate-blue">
            Est. Time to Overflow (100%)
          </p>
          <p
            key={outlook.overflowEtaLabel}
            className={[
              'animate-value-tick tabular-telemetry mt-1.5 font-display text-xl font-semibold leading-tight tracking-[-0.015em]',
              overflowIsUrgent
                ? 'text-rose-300'
                : outlook.state === 'rising'
                  ? 'text-amber-300'
                  : outlook.state === 'stable' || outlook.state === 'decreasing'
                    ? 'text-emerald-300'
                    : 'text-slate-blue',
            ].join(' ')}
          >
            {outlook.overflowEtaLabel}
          </p>
          <p className="mt-1.5 font-mono text-[11px] text-muted-blue">
            Threshold: {OVERFLOW_THRESHOLD_PCT}% full capacity
          </p>
        </div>
      </div>

      {/* Horizontal Capacity Bar with 60%, 85%, and 100% Markers */}
      <div className="mt-4">
        <div className="flex items-center justify-between font-mono text-[11px] text-slate-blue">
          <span>Drainage Capacity Utilization</span>
          <span className="tabular-telemetry font-medium text-ice">
            {levelPct !== null ? `${levelPct.toFixed(1)}% / 100%` : '— / 100%'}
          </span>
        </div>

        <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-1 ring-1 ring-slate-blue/15">
          {/* Filled capacity bar */}
          <div
            className={[
              'h-full rounded-full transition-all duration-300 ease-noomo',
              barFillClass,
            ].join(' ')}
            style={{ width: `${clampedLevel}%` }}
          />

          {/* 60% Warning Threshold Marker */}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-warn/90"
            style={{ left: `${WARNING_THRESHOLD_PCT}%` }}
            aria-hidden="true"
          />

          {/* 85% Critical Threshold Marker */}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-crit/95"
            style={{ left: `${CRITICAL_THRESHOLD_PCT}%` }}
            aria-hidden="true"
          />
        </div>

        {/* Threshold Axis Labels */}
        <div className="relative mt-1.5 h-4 font-mono text-[10px]">
          <span className="absolute left-0 text-muted-blue">0%</span>
          <span
            className="absolute -translate-x-1/2 text-amber-300/90"
            style={{ left: `${WARNING_THRESHOLD_PCT}%` }}
          >
            60% Warn
          </span>
          <span
            className="absolute -translate-x-1/2 text-rose-300/95"
            style={{ left: `${CRITICAL_THRESHOLD_PCT}%` }}
          >
            85% Crit
          </span>
          <span className="absolute right-0 text-rose-300/80">100%</span>
        </div>
      </div>

      {/* Unobtrusive Disclaimer */}
      <p className="mt-3 border-t border-slate-blue/12 pt-2.5 text-[11px] text-muted-blue">
        Trend estimate based on recent readings. Conditions may change.
      </p>
    </section>
  )
}

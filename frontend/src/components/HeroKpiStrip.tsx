import {
  CloudRain,
  Info,
  Minus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Waves,
} from 'lucide-react'
import { POLL_INTERVAL_MS } from '../hooks/useDashboardData'
import type { ConnectionState, NodeSummary } from '../types/telemetry'
import {
  FRESHNESS_TOOLTIP,
  getNodeFreshness,
  getTimestampFreshness,
  hasRecentReading,
  type FreshnessTier,
} from '../utils/freshness'
import {
  rainfallBadgeClasses,
  statusBadgeClasses,
} from '../utils/formatters'

interface HeroKpiStripProps {
  nodes: NodeSummary[]
  connectionState: ConnectionState
  loading: boolean
  lastUpdated: Date | null
  nowMs: number
}

function sensorDotClass(tier: FreshnessTier, isConnected: boolean): string {
  if (!isConnected) return 'bg-offline'
  if (tier === 'recent') return 'bg-safe'
  if (tier === 'delayed') return 'bg-warn'
  return 'bg-offline'
}

export function HeroKpiStrip({
  nodes,
  connectionState,
  loading,
  lastUpdated,
  nowMs,
}: HeroKpiStripProps) {
  const isConnected = connectionState === 'connected'
  const drainNode = nodes.find((n) => n.id === 'DRAIN-01' || n.type === 'drainage')
  const boreNode = nodes.find((n) => n.id === 'BORE-01' || n.type === 'borewell')

  const drainFreshness = getNodeFreshness(drainNode, nowMs)
  const boreFreshness = getNodeFreshness(boreNode, nowMs)
  const apiRefresh = getTimestampFreshness(
    lastUpdated ? lastUpdated.toISOString() : null,
    nowMs,
  )
  const pollSec = Math.round(POLL_INTERVAL_MS / 1000)

  const within30sCount = isConnected
    ? nodes.filter((node) => hasRecentReading(node, nowMs)).length
    : 0
  const totalCount = Math.max(nodes.length, 2)

  const allStrictlyRecent =
    isConnected &&
    within30sCount === totalCount &&
    drainFreshness.tier === 'recent' &&
    boreFreshness.tier === 'recent'
  const anyDelayed =
    isConnected &&
    within30sCount > 0 &&
    (drainFreshness.tier === 'delayed' || boreFreshness.tier === 'delayed')

  const activitySummaryLabel = !isConnected
    ? 'RECONNECTING'
    : allStrictlyRecent
      ? 'RECENT'
      : within30sCount === totalCount && anyDelayed
        ? 'DELAYED'
        : within30sCount > 0
          ? 'PARTIAL'
          : 'STALE'

  const waterLevel = drainNode?.latest?.water_level_pct ?? null
  const clampedLevel = waterLevel !== null ? Math.max(0, Math.min(100, waterLevel)) : 0
  const rainfall = drainNode?.latest?.rainfall ?? null
  const rateOfRise = drainNode?.latest?.rate_of_rise ?? null

  const drainIsLive = isConnected && !drainFreshness.isStale
  const boreIsLive = isConnected && !boreFreshness.isStale

  const isDrainCrit =
    drainIsLive && (clampedLevel >= 85 || drainNode?.status === 'CRITICAL')
  const isDrainWarn =
    drainIsLive &&
    !isDrainCrit &&
    (clampedLevel >= 60 || drainNode?.status === 'WARNING')
  const isRapidSurge = drainIsLive && rateOfRise !== null && rateOfRise >= 5.0
  const boreUnsafe =
    boreNode?.status === 'UNSAFE' || boreNode?.latest?.cover_open === true

  const levelBarClass = !drainIsLive
    ? 'bg-slate-blue/50'
    : isDrainCrit
      ? 'bg-crit'
      : isDrainWarn
        ? 'bg-warn'
        : 'bg-cyan-glow'

  return (
    <section
      aria-label="Key Telemetry Indicators"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1 — Sensor Activity & Data Freshness */}
      <article
        className="glass-panel flex flex-col justify-between p-4 sm:p-5"
        title={FRESHNESS_TOOLTIP}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {allStrictlyRecent && (
                <span className="absolute inline-flex h-full w-full animate-signal-ping rounded-full bg-safe" />
              )}
              <span
                className={[
                  'relative inline-flex h-2 w-2 rounded-full',
                  !isConnected
                    ? 'bg-offline'
                    : allStrictlyRecent
                      ? 'bg-safe'
                      : within30sCount > 0
                        ? 'bg-warn'
                        : 'bg-offline',
                ].join(' ')}
              />
            </span>
            <span className="text-xs font-medium text-slate-blue">
              Sensor Activity
            </span>
            <Info
              className="h-3 w-3 text-muted-blue"
              aria-hidden="true"
            />
          </div>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-blue/15 bg-surface-3 text-cyan-glow">
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-3">
          <div className="tabular-telemetry flex items-baseline gap-2.5">
            <span
              key={`mesh-${within30sCount}`}
              className="animate-value-tick font-numeral text-[28px] font-bold leading-none tracking-[-0.025em] text-ice"
            >
              {loading && !nodes.length ? '—' : `${within30sCount}/${totalCount}`}
            </span>
            <span
              className={[
                'font-mono text-[11px] font-semibold uppercase tracking-[0.05em]',
                !isConnected
                  ? 'text-amber-300'
                  : allStrictlyRecent
                    ? 'text-emerald-300'
                    : within30sCount > 0
                      ? 'text-amber-300'
                      : 'text-slate-blue',
              ].join(' ')}
            >
              {activitySummaryLabel}
            </span>
          </div>

          {/* Live Per-Sensor Relative Timestamps */}
          <div className="mt-2.5 space-y-1 font-mono text-[11px]">
            {[
              { id: 'DRAIN-01', freshness: drainFreshness },
              { id: 'BORE-01', freshness: boreFreshness },
            ].map(({ id, freshness }) => (
              <div
                key={id}
                className="flex items-center justify-between gap-2 text-slate-blue"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={[
                      'h-1.5 w-1.5 rounded-full',
                      sensorDotClass(freshness.tier, isConnected),
                    ].join(' ')}
                  />
                  <span className="text-ice">{id}</span>
                </span>
                <span className="tabular-telemetry text-[10px] text-muted-blue">
                  {freshness.relativeText}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-slate-blue/12 pt-1.5 font-mono text-[10px] text-muted-blue">
            <span className="tabular-telemetry">
              API: {lastUpdated ? apiRefresh.relativeText : '—'}
            </span>
            <span>Refresh · {pollSec}s</span>
          </div>
        </div>
      </article>

      {/* Card 2 — Storm Drain Level (DRAIN-01) */}
      <article
        className={[
          'glass-panel flex flex-col justify-between p-4 sm:p-5',
          isDrainCrit
            ? 'border-crit/45 bg-crit/[0.06] shadow-crit-glow'
            : isDrainWarn
              ? 'border-warn/35 shadow-warn-glow'
              : '',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-blue">
            Drain-01 Water Level
          </span>
          <div
            className={[
              'flex h-7 w-7 items-center justify-center rounded-lg border',
              !drainIsLive
                ? 'border-slate-blue/20 bg-surface-3 text-slate-blue'
                : isDrainCrit
                  ? 'border-crit/40 bg-crit/15 text-crit'
                  : isDrainWarn
                    ? 'border-warn/35 bg-warn/12 text-warn'
                    : 'border-slate-blue/15 bg-surface-3 text-cyan-glow',
            ].join(' ')}
          >
            <Waves className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="tabular-telemetry flex items-baseline gap-1">
              <span
                key={`lvl-${waterLevel}`}
                className={[
                  'animate-value-tick font-numeral text-[30px] font-bold leading-none tracking-[-0.025em]',
                  !drainIsLive
                    ? 'text-slate-blue'
                    : isDrainCrit
                      ? 'text-rose-300'
                      : isDrainWarn
                        ? 'text-amber-300'
                        : 'text-ice',
                ].join(' ')}
              >
                {waterLevel !== null ? waterLevel.toFixed(1) : '—'}
              </span>
              {waterLevel !== null && (
                <span className="font-mono text-sm font-medium text-slate-blue">%</span>
              )}
            </div>
            {rainfall !== null ? (
              <span
                className={[
                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
                  rainfallBadgeClasses(rainfall),
                ].join(' ')}
              >
                <CloudRain className="h-3 w-3" aria-hidden="true" />
                {rainfall}
              </span>
            ) : (
              <span className="font-mono text-[10px] text-muted-blue">No rain data</span>
            )}
          </div>

          <div className="relative mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-1">
            {waterLevel !== null && (
              <div
                className={[
                  'h-full rounded-full transition-all duration-300 ease-noomo',
                  levelBarClass,
                ].join(' ')}
                style={{ width: `${clampedLevel}%` }}
              />
            )}
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-[60%] w-px bg-warn/80"
            />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-[85%] w-px bg-crit/90"
            />
          </div>

          <div className="mt-2 flex items-center justify-between font-mono text-[11px]">
            <span className="text-slate-blue">
              {drainFreshness.isStale ? (
                <span className="text-slate-blue">
                  Last known · {drainFreshness.label}
                </span>
              ) : (
                <>
                  Status:{' '}
                  <strong
                    className={
                      isDrainCrit
                        ? 'text-rose-300'
                        : isDrainWarn
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }
                  >
                    {drainNode?.status ?? '—'}
                  </strong>
                </>
              )}
            </span>
            <span className="tabular-telemetry text-[10px] text-muted-blue">
              {drainFreshness.relativeText}
            </span>
          </div>
        </div>
      </article>

      {/* Card 3 — Rate-of-Rise (Δh / Δt) */}
      <article
        className={[
          'glass-panel flex flex-col justify-between p-4 sm:p-5',
          isRapidSurge ? 'border-crit/45 bg-crit/[0.06] shadow-crit-glow' : '',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-blue">
            Rate-of-Rise (Δh/Δt)
          </span>
          <div
            className={[
              'flex h-7 w-7 items-center justify-center rounded-lg border',
              !drainIsLive
                ? 'border-slate-blue/20 bg-surface-3 text-slate-blue'
                : isRapidSurge
                  ? 'border-crit/40 bg-crit/15 text-crit'
                  : 'border-slate-blue/15 bg-surface-3 text-cyan-glow',
            ].join(' ')}
          >
            {rateOfRise !== null && rateOfRise > 0.05 ? (
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : rateOfRise !== null && rateOfRise < -0.05 ? (
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="mt-3.5">
          <div className="tabular-telemetry flex items-baseline gap-1.5">
            <span
              key={`ror-${rateOfRise}`}
              className={[
                'animate-value-tick font-numeral text-[30px] font-bold leading-none tracking-[-0.025em]',
                !drainIsLive
                  ? 'text-slate-blue'
                  : isRapidSurge
                    ? 'text-rose-300'
                    : 'text-ice',
              ].join(' ')}
            >
              {rateOfRise !== null
                ? `${rateOfRise > 0 ? '+' : ''}${rateOfRise.toFixed(2)}`
                : '—'}
            </span>
            {rateOfRise !== null && (
              <span className="font-mono text-xs text-slate-blue">%/min</span>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span
              className={[
                'rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium',
                !drainIsLive
                  ? 'border-slate-blue/20 bg-surface-1 text-slate-blue'
                  : isRapidSurge
                    ? 'border-crit/40 bg-crit/15 text-rose-300'
                    : 'border-slate-blue/15 bg-surface-1 text-slate-blue',
              ].join(' ')}
            >
              {drainFreshness.isStale
                ? 'Last known · Stale'
                : 'Threshold ≥ 5.0 %/min'}
            </span>
            {drainFreshness.isDelayed && (
              <span className="font-mono text-[10px] text-amber-300">
                Delayed
              </span>
            )}
          </div>
        </div>
      </article>

      {/* Card 4 — Borewell Cover Integrity (BORE-01) */}
      <article
        className={[
          'glass-panel flex flex-col justify-between p-4 sm:p-5',
          boreIsLive && boreUnsafe
            ? 'border-crit/50 bg-crit/[0.07] shadow-crit-glow'
            : '',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-blue">
            Bore-01 Cover Integrity
          </span>
          <div
            className={[
              'flex h-7 w-7 items-center justify-center rounded-lg border',
              !boreIsLive
                ? 'border-slate-blue/20 bg-surface-3 text-slate-blue'
                : boreUnsafe
                  ? 'border-crit/45 bg-crit/15 text-crit animate-crit-pulse'
                  : 'border-safe/30 bg-safe/10 text-safe',
            ].join(' ')}
          >
            {boreUnsafe ? (
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="mt-3.5">
          <div className="flex items-center justify-between gap-2">
            <span
              key={`bore-${boreNode?.status}-${boreFreshness.tier}`}
              className={[
                'animate-value-tick font-numeral text-[30px] font-bold leading-none tracking-[-0.025em]',
                !boreIsLive
                  ? 'text-slate-blue'
                  : boreUnsafe
                    ? 'text-rose-300'
                    : 'text-emerald-300',
              ].join(' ')}
            >
              {boreNode ? (boreUnsafe ? 'UNSAFE' : 'SECURE') : '—'}
            </span>
            {boreNode && (
              <span
                className={[
                  'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
                  !boreIsLive
                    ? 'border-slate-blue/25 bg-surface-3 text-slate-blue'
                    : statusBadgeClasses(boreNode.status),
                ].join(' ')}
              >
                {!boreIsLive
                  ? boreFreshness.label
                  : boreUnsafe
                    ? 'OPEN'
                    : 'SEALED'}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[11px]">
            <span className="truncate text-slate-blue">
              {!boreNode
                ? 'No sensor data'
                : boreFreshness.isStale
                  ? 'Last reported state'
                  : boreUnsafe
                    ? 'Cover breached'
                    : 'Reed circuit closed'}
            </span>
            <span className="tabular-telemetry shrink-0 text-[10px] text-muted-blue">
              {boreFreshness.relativeText}
            </span>
          </div>
        </div>
      </article>
    </section>
  )
}

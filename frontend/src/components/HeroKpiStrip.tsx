import { hasRecentReading } from '../utils/freshness'
import {
  CloudRain,
  Minus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Waves,
} from 'lucide-react'
import type { ConnectionState, NodeSummary } from '../types/telemetry'
import {
  rainfallBadgeClasses,
  statusBadgeClasses,
} from '../utils/formatters'

interface HeroKpiStripProps {
  nodes: NodeSummary[]
  connectionState: ConnectionState
  loading: boolean
}

export function HeroKpiStrip({
  nodes,
  connectionState,
  loading,
}: HeroKpiStripProps) {
  const isConnected = connectionState === 'connected'
  const drainNode = nodes.find((n) => n.id === 'DRAIN-01' || n.type === 'drainage')
  const boreNode = nodes.find((n) => n.id === 'BORE-01' || n.type === 'borewell')

  const onlineCount = isConnected ? nodes.filter(hasRecentReading).length : 0
  const totalCount = Math.max(nodes.length, 2)

  const waterLevel = drainNode?.latest?.water_level_pct ?? null
  const clampedLevel = waterLevel !== null ? Math.max(0, Math.min(100, waterLevel)) : 0
  const rainfall = drainNode?.latest?.rainfall ?? 'none'
  const rateOfRise = drainNode?.latest?.rate_of_rise ?? 0

  const isDrainCrit = clampedLevel >= 85 || drainNode?.status === 'CRITICAL'
  const isDrainWarn = !isDrainCrit && (clampedLevel >= 60 || drainNode?.status === 'WARNING')
  const isRapidSurge = rateOfRise >= 5.0
  const boreUnsafe =
    boreNode?.status === 'UNSAFE' || boreNode?.latest?.cover_open === true

  const levelBarClass = isDrainCrit
    ? 'from-teal-core via-warn to-crit'
    : isDrainWarn
      ? 'from-teal-core via-cyan-glow to-warn'
      : 'from-teal-core to-cyan-glow'

  const drainAccentLine = isDrainCrit
    ? 'from-transparent via-crit/90 to-transparent'
    : isDrainWarn
      ? 'from-transparent via-warn/85 to-transparent'
      : 'from-transparent via-cyan-glow/75 to-transparent'

  const rorAccentLine = isRapidSurge
    ? 'from-transparent via-crit/90 to-transparent'
    : 'from-transparent via-cyan-glow/70 to-transparent'

  const boreAccentLine = boreUnsafe
    ? 'from-transparent via-crit/95 to-transparent'
    : 'from-transparent via-safe/80 to-transparent'

  return (
    <section
      aria-label="Key Telemetry Indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1 — Active Sensor Mesh */}
      <article className="glass-panel flex flex-col justify-between overflow-hidden p-5">
        <span
          aria-hidden="true"
          className={[
            'kpi-accent-line bg-gradient-to-r',
            isConnected
              ? 'from-transparent via-cyan-glow/75 to-transparent'
              : 'from-transparent via-warn/80 to-transparent',
          ].join(' ')}
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span
                className={[
                  'absolute inline-flex h-full w-full animate-signal-ping rounded-full',
                  onlineCount === totalCount ? 'bg-safe' : 'bg-warn',
                ].join(' ')}
              />
              <span
                className={[
                  'relative inline-flex h-2 w-2 rounded-full',
                  onlineCount === totalCount ? 'bg-safe' : 'bg-warn',
                ].join(' ')}
              />
            </span>
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
              Readings · Last 30s
            </span>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-core/25 bg-teal-core/12 text-cyan-glow">
            <Radio className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4">
          <div className="tabular-telemetry flex items-baseline gap-2.5">
            <span className="font-numeral text-3xl font-bold tracking-[-0.025em] text-ice">
              {loading && !nodes.length ? '—' : `${onlineCount}/${totalCount}`}
            </span>
            <span
              className={[
                'font-mono text-[11px] font-semibold uppercase tracking-wider',
                onlineCount === totalCount ? 'text-safe' : 'text-warn',
              ].join(' ')}
            >
              {!isConnected ? 'RECONNECTING' : onlineCount === totalCount ? 'RECENT' : onlineCount ? 'PARTIAL' : 'STALE'}
            </span>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-teal-core/25 bg-surface-1/85 px-2 py-0.5 font-mono text-[10px] text-ice">
              DRAIN-01
            </span>
            <span className="rounded-md border border-teal-core/25 bg-surface-1/85 px-2 py-0.5 font-mono text-[10px] text-ice">
              BORE-01
            </span>
            <span className="rounded-md border border-cyan-glow/25 bg-teal-core/12 px-2 py-0.5 font-mono text-[10px] text-cyan-glow">
              WARD 5
            </span>
          </div>
        </div>
      </article>

      {/* Card 2 — Storm Drain Level (DRAIN-01) */}
      <article
        className={[
          'glass-panel flex flex-col justify-between overflow-hidden p-5',
          isDrainCrit ? 'border-crit/45 shadow-crit-glow' : '',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={`kpi-accent-line bg-gradient-to-r ${drainAccentLine}`}
        />

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
            Drain-01 Water Level
          </span>
          <div
            className={[
              'flex h-8 w-8 items-center justify-center rounded-lg border',
              isDrainCrit
                ? 'border-crit/40 bg-crit/15 text-crit'
                : isDrainWarn
                  ? 'border-warn/35 bg-warn/15 text-warn'
                  : 'border-teal-core/25 bg-teal-core/12 text-cyan-glow',
            ].join(' ')}
          >
            <Waves className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="tabular-telemetry flex items-baseline gap-1">
              <span
                className={[
                  'font-numeral text-3xl font-bold tracking-[-0.025em]',
                  isDrainCrit
                    ? 'text-red-300'
                    : isDrainWarn
                      ? 'text-amber-300'
                      : 'text-ice',
                ].join(' ')}
              >
                {waterLevel !== null ? waterLevel.toFixed(1) : '—'}
              </span>
              <span className="font-mono text-sm font-medium text-cyan-glow">%</span>
            </div>
            <span
              className={[
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase',
                rainfallBadgeClasses(rainfall),
              ].join(' ')}
            >
              <CloudRain className="h-3 w-3" aria-hidden="true" />
              {rainfall}
            </span>
          </div>

          <div className="relative mt-3.5 h-2 w-full overflow-hidden rounded-full bg-abyss/80">
            <div
              className={[
                'h-full rounded-full bg-gradient-to-r transition-all duration-500 ease-noomo',
                levelBarClass,
              ].join(' ')}
              style={{ width: `${clampedLevel}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-[60%] w-px bg-warn/80"
            />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-[85%] w-px bg-crit/90"
            />
          </div>

          <div className="mt-2 flex items-center justify-between font-mono text-[10px]">
            <span className="text-muted-blue">
              STATUS: <strong className="text-ice">{drainNode?.status ?? '—'}</strong>
            </span>
            <span className="text-muted-blue">60% / 85%</span>
          </div>
        </div>
      </article>

      {/* Card 3 — Rate-of-Rise (Δh / Δt) */}
      <article className="glass-panel flex flex-col justify-between overflow-hidden p-5">
        <span
          aria-hidden="true"
          className={`kpi-accent-line bg-gradient-to-r ${rorAccentLine}`}
        />

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
            Rate-of-Rise (Δh/Δt)
          </span>
          <div
            className={[
              'flex h-8 w-8 items-center justify-center rounded-lg border',
              isRapidSurge
                ? 'border-crit/40 bg-crit/15 text-crit'
                : 'border-teal-core/25 bg-teal-core/12 text-cyan-glow',
            ].join(' ')}
          >
            {rateOfRise > 0.05 ? (
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            ) : rateOfRise < -0.05 ? (
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Minus className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="tabular-telemetry flex items-baseline gap-1.5">
            <span
              className={[
                'font-numeral text-3xl font-bold tracking-[-0.025em]',
                isRapidSurge ? 'text-crit' : 'text-ice',
              ].join(' ')}
            >
              {drainNode
                ? `${rateOfRise > 0 ? '+' : ''}${rateOfRise.toFixed(2)}`
                : '—'}
            </span>
            <span className="font-mono text-xs text-slate-blue">%/min</span>
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2">
            <span
              className={[
                'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium',
                isRapidSurge
                  ? 'border-crit/40 bg-crit/15 text-red-300'
                  : 'border-teal-core/20 bg-surface-1/80 text-slate-blue',
              ].join(' ')}
            >
              ≥ 5.0 %/min Rapid Surge
            </span>
          </div>
        </div>
      </article>

      {/* Card 4 — Borewell Safety & Quality (BORE-01) */}
      <article
        className={[
          'glass-panel flex flex-col justify-between overflow-hidden p-5',
          boreUnsafe ? 'border-crit/50 shadow-crit-glow animate-crit-pulse' : '',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={`kpi-accent-line bg-gradient-to-r ${boreAccentLine}`}
        />

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
            Bore-01 Safety &amp; Seal
          </span>
          <div
            className={[
              'flex h-8 w-8 items-center justify-center rounded-lg border',
              boreUnsafe
                ? 'border-crit/45 bg-crit/15 text-crit'
                : 'border-safe/35 bg-safe/12 text-safe',
            ].join(' ')}
          >
            {boreUnsafe ? (
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <span
              className={[
                'font-numeral text-3xl font-bold tracking-[-0.025em]',
                boreUnsafe ? 'text-crit' : 'text-safe',
              ].join(' ')}
            >
              {boreNode ? (boreUnsafe ? 'UNSAFE' : 'SECURE') : '—'}
            </span>
            {boreNode && (
              <span
                className={[
                  'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase',
                  statusBadgeClasses(boreNode.status),
                ].join(' ')}
              >
                {boreUnsafe ? 'OPEN' : 'SEALED'}
              </span>
            )}
          </div>

          <p className="mt-3.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-blue">
            {boreUnsafe
              ? 'CONTAMINATION & FALL RISK'
              : 'WATER QUALITY & HATCH INTACT'}
          </p>
        </div>
      </article>
    </section>
  )
}

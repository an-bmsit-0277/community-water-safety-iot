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

  const onlineCount = isConnected ? nodes.length : 0
  const totalCount = Math.max(nodes.length, 2)

  const waterLevel = drainNode?.latest?.water_level_pct ?? null
  const clampedLevel = waterLevel !== null ? Math.max(0, Math.min(100, waterLevel)) : 0
  const rainfall = drainNode?.latest?.rainfall ?? 'none'
  const rateOfRise = drainNode?.latest?.rate_of_rise ?? 0

  const isRapidSurge = rateOfRise >= 5.0
  const boreUnsafe =
    boreNode?.status === 'UNSAFE' || boreNode?.latest?.cover_open === true

  const levelBarClass =
    clampedLevel >= 85
      ? 'from-cobalt via-warn to-crit'
      : clampedLevel >= 60
        ? 'from-cobalt via-electric to-warn'
        : 'from-cobalt to-electric'

  return (
    <section
      aria-label="Key Telemetry Indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1 — Active Nodes */}
      <article className="glass-panel flex flex-col justify-between p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
            Active Nodes
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-electric/20 bg-cobalt/15 text-electric">
            <Radio className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4">
          <div className="tabular-telemetry flex items-baseline gap-2">
            <span className="font-numeral text-3xl font-semibold tracking-[-0.02em] text-ice">
              {loading && !nodes.length ? '—' : `${onlineCount}/${totalCount}`}
            </span>
            <span
              className={[
                'font-mono text-xs font-semibold uppercase tracking-wider',
                isConnected ? 'text-safe' : 'text-warn',
              ].join(' ')}
            >
              {isConnected ? 'CONNECTED' : 'RECONNECTING'}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-electric/20 bg-surface-2/85 px-2 py-0.5 font-mono text-[10px] text-ice">
              DRAIN-01
            </span>
            <span className="rounded-md border border-electric/20 bg-surface-2/85 px-2 py-0.5 font-mono text-[10px] text-ice">
              BORE-01
            </span>
            <span className="rounded-md border border-electric/20 bg-cobalt/15 px-2 py-0.5 font-mono text-[10px] text-electric">
              WARD 5 • YELAHANKA
            </span>
          </div>
        </div>
      </article>

      {/* Card 2 — Latest Drain Level (%) */}
      <article className="glass-panel flex flex-col justify-between p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
            Latest Drain Level
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-electric/20 bg-cobalt/15 text-electric">
            <Waves className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="tabular-telemetry flex items-baseline gap-1">
              <span className="font-numeral text-3xl font-semibold tracking-[-0.02em] text-ice">
                {waterLevel !== null ? waterLevel.toFixed(1) : '—'}
              </span>
              <span className="font-mono text-sm font-medium text-electric">%</span>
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

          <div className="relative mt-3.5 h-2 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className={[
                'h-full rounded-full bg-gradient-to-r transition-all duration-500 ease-noomo',
                levelBarClass,
              ].join(' ')}
              style={{ width: `${clampedLevel}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-[60%] w-px bg-warn/75"
            />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-[85%] w-px bg-crit/85"
            />
          </div>

          <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-muted-blue">
            <span>DRAIN-01</span>
            <span>WARN 60% • CRIT 85%</span>
          </div>
        </div>
      </article>

      {/* Card 3 — Rate-of-Rise (%/min) */}
      <article className="glass-panel flex flex-col justify-between p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
            Rate-of-Rise (Δh/Δt)
          </span>
          <div
            className={[
              'flex h-8 w-8 items-center justify-center rounded-lg border',
              isRapidSurge
                ? 'border-crit/35 bg-crit/15 text-crit'
                : 'border-electric/20 bg-cobalt/15 text-electric',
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
                'font-numeral text-3xl font-semibold tracking-[-0.02em]',
                isRapidSurge ? 'text-crit' : 'text-ice',
              ].join(' ')}
            >
              {drainNode
                ? `${rateOfRise > 0 ? '+' : ''}${rateOfRise.toFixed(2)}`
                : '—'}
            </span>
            <span className="font-mono text-xs text-slate-blue">%/min</span>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span
              className={[
                'rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium',
                isRapidSurge
                  ? 'border-crit/35 bg-crit/15 text-red-300'
                  : 'border-electric/15 bg-surface-2/80 text-slate-blue',
              ].join(' ')}
            >
              ≥ 5.0 %/min Rapid Surge
            </span>
          </div>
        </div>
      </article>

      {/* Card 4 — Borewell Cover State */}
      <article
        className={[
          'glass-panel flex flex-col justify-between p-5',
          boreUnsafe ? 'border-crit/50 shadow-crit-glow animate-crit-pulse' : '',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-blue">
            Borewell Cover State
          </span>
          <div
            className={[
              'flex h-8 w-8 items-center justify-center rounded-lg border',
              boreUnsafe
                ? 'border-crit/40 bg-crit/15 text-crit'
                : 'border-safe/30 bg-safe/12 text-safe',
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
                'font-numeral text-3xl font-semibold tracking-[-0.02em]',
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
                {boreUnsafe ? 'OPEN' : 'LOCKED'}
              </span>
            )}
          </div>

          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-blue">
            BORE-01 • MAGNETIC REED SWITCH
          </p>
        </div>
      </article>
    </section>
  )
}

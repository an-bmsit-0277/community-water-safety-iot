import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CloudRain, Waves } from 'lucide-react'
import type {
  NodeStatus,
  RainfallLevel,
  TelemetryPoint,
  TimeWindowId,
} from '../types/telemetry'
import {
  computeDrainagePointStatus,
  formatISTDateTime,
  formatISTTime,
  rainfallBadgeClasses,
  statusBadgeClasses,
} from '../utils/formatters'

interface DrainageChartProps {
  telemetry: TelemetryPoint[]
  latestRainfall?: RainfallLevel | null
  timeWindow: TimeWindowId
  onTimeWindowChange: (windowId: TimeWindowId) => void
  expanded?: boolean
}

interface ChartDatum {
  ts: string
  timeLabel: string
  water_level_pct: number
  rate_of_rise: number | null
  rainfall: RainfallLevel | null
  computed_status: NodeStatus
}

const WINDOW_OPTIONS: { id: TimeWindowId; label: string; hours: number }[] = [
  { id: '2h', label: 'Last 2H', hours: 2 },
  { id: '12h', label: 'Last 12H', hours: 12 },
  { id: '48h', label: 'Full 48H', hours: 48 },
]

interface CustomTooltipProps {
  active?: boolean
  payload?: { payload: ChartDatum }[]
}

function HydrographTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0].payload
  const ror = point.rate_of_rise ?? 0

  return (
    <div className="min-w-[225px] rounded-xl border border-teal-core/35 bg-surface-2/95 p-3.5 shadow-glass-inner backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 border-b border-teal-core/15 pb-2">
        <span className="tabular-telemetry font-mono text-[11px] text-slate-blue">
          {formatISTDateTime(point.ts)}
        </span>
      </div>

      <div className="mt-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-blue">Water Level</span>
          <span className="tabular-telemetry font-mono text-sm font-semibold text-cyan-glow">
            {point.water_level_pct.toFixed(1)}%
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-blue">Rate of Rise</span>
          <span
            className={[
              'tabular-telemetry font-mono text-xs font-medium',
              ror >= 5 ? 'text-crit' : 'text-ice',
            ].join(' ')}
          >
            {ror > 0 ? '+' : ''}
            {ror.toFixed(2)} %/min
          </span>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span
            className={[
              'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
              rainfallBadgeClasses(point.rainfall),
            ].join(' ')}
          >
            RAIN: {point.rainfall ?? 'none'}
          </span>
          <span
            className={[
              'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
              statusBadgeClasses(point.computed_status),
            ].join(' ')}
          >
            {point.computed_status}
          </span>
        </div>
      </div>
    </div>
  )
}

export function DrainageChart({
  telemetry,
  latestRainfall = null,
  timeWindow,
  onTimeWindowChange,
  expanded = false,
}: DrainageChartProps) {
  const chartData = useMemo<ChartDatum[]>(() => {
    const valid = telemetry.filter((pt) => pt.water_level_pct !== null)
    if (valid.length === 0) return []

    const windowMeta =
      WINDOW_OPTIONS.find((w) => w.id === timeWindow) ?? WINDOW_OPTIONS[2]
    const latestMs = new Date(valid[valid.length - 1].ts).getTime()
    const cutoffMs = latestMs - windowMeta.hours * 60 * 60 * 1000

    return valid
      .filter((pt) => new Date(pt.ts).getTime() >= cutoffMs)
      .map((pt) => {
        const level = pt.water_level_pct ?? 0
        return {
          ts: pt.ts,
          timeLabel: formatISTTime(pt.ts),
          water_level_pct: level,
          rate_of_rise: pt.rate_of_rise,
          rainfall: pt.rainfall,
          computed_status: computeDrainagePointStatus(
            level,
            pt.rainfall,
            pt.rate_of_rise,
          ),
        }
      })
  }, [telemetry, timeWindow])

  const stats = useMemo(() => {
    if (chartData.length === 0) {
      return { peak: 0, maxRor: 0, current: 0 }
    }
    let peak = 0
    let maxRor = 0
    for (const d of chartData) {
      if (d.water_level_pct > peak) peak = d.water_level_pct
      if ((d.rate_of_rise ?? 0) > maxRor) maxRor = d.rate_of_rise ?? 0
    }
    return {
      peak,
      maxRor,
      current: chartData[chartData.length - 1].water_level_pct,
    }
  }, [chartData])

  const currentRainfall =
    latestRainfall ??
    (chartData.length > 0 ? chartData[chartData.length - 1].rainfall : 'none')

  return (
    <article className="glass-panel flex flex-col justify-between overflow-hidden p-6">
      <span
        aria-hidden="true"
        className="kpi-accent-line bg-gradient-to-r from-transparent via-cyan-glow/60 to-transparent"
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-teal-core/30 bg-teal-core/15 text-cyan-glow">
            <Waves className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold tracking-[-0.025em] text-ice sm:text-lg">
                Drainage Telemetry
              </h2>
              <span
                className={[
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase',
                  rainfallBadgeClasses(currentRainfall),
                ].join(' ')}
              >
                <CloudRain className="h-3 w-3" aria-hidden="true" />
                RAIN: {currentRainfall ?? 'none'}
              </span>
            </div>
            <p className="font-mono text-[11px] text-muted-blue">
              DRAIN-01 • WARD 5 STORM DRAIN HYDROGRAPH (IST)
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Hydrograph time window"
          className="inline-flex rounded-full border border-teal-core/20 bg-surface-1/80 p-1"
        >
          {WINDOW_OPTIONS.map((opt) => {
            const active = opt.id === timeWindow
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onTimeWindowChange(opt.id)}
                className={[
                  'rounded-full px-3 py-1 font-mono text-[11px] font-semibold transition-all duration-300 ease-noomo',
                  active
                    ? 'bg-gradient-to-r from-teal-core to-cyan-glow text-abyss shadow-teal-glow'
                    : 'text-slate-blue hover:text-ice',
                ].join(' ')}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Telemetry Summary Strip */}
      <div className="mt-4 flex flex-wrap items-center gap-4 border-y border-teal-core/15 py-2.5 font-mono text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-blue">LIVE:</span>
          <span className="tabular-telemetry font-semibold text-cyan-glow">
            {chartData.length ? `${stats.current.toFixed(1)}%` : '—'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-blue">WINDOW PEAK:</span>
          <span
            className={[
              'tabular-telemetry font-semibold',
              stats.peak >= 85
                ? 'text-crit'
                : stats.peak >= 60
                  ? 'text-warn'
                  : 'text-ice',
            ].join(' ')}
          >
            {chartData.length ? `${stats.peak.toFixed(1)}%` : '—'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-blue">MAX RISE:</span>
          <span
            className={[
              'tabular-telemetry font-semibold',
              stats.maxRor >= 5 ? 'text-crit' : 'text-ice',
            ].join(' ')}
          >
            {chartData.length ? `+${stats.maxRor.toFixed(2)} %/min` : '—'}
          </span>
        </div>
        <div className="ml-auto hidden items-center gap-3 sm:flex">
          <span className="inline-flex items-center gap-1.5 text-[10px] text-warn">
            <span className="h-0.5 w-3 border-t border-dashed border-warn" />
            WARNING 60%
          </span>
          <span className="inline-flex items-center gap-1.5 text-[10px] text-crit">
            <span className="h-0.5 w-3 border-t border-dashed border-crit" />
            CRITICAL 85%
          </span>
        </div>
      </div>

      {/* Glowing Recharts AreaChart */}
      <div
        className={[
          'mt-4 w-full',
          expanded ? 'h-[440px]' : 'h-[300px]',
        ].join(' ')}
      >
        {chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-teal-core/25 bg-surface-1/45 font-mono text-xs text-slate-blue">
            Awaiting DRAIN-01 telemetry stream...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 14, right: 16, left: -12, bottom: 4 }}
            >
              <defs>
                <linearGradient id="jalrakshaTealFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity={0.38} />
                  <stop offset="55%" stopColor="var(--brand-primary)" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity={0.0} />
                </linearGradient>
                <filter id="cyanLineGlow" x="-10%" y="-20%" width="120%" height="140%">
                  <feGaussianBlur stdDeviation="2.2" result="glow" />
                  <feMerge>
                    <feMergeNode in="glow" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <CartesianGrid
                stroke="rgba(45, 212, 191, 0.09)"
                strokeDasharray="4 4"
                vertical={false}
              />

              <XAxis
                dataKey="timeLabel"
                stroke="var(--text-muted)"
                tick={{
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(45, 212, 191, 0.16)' }}
                minTickGap={34}
              />

              <YAxis
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 85, 100]}
                stroke="var(--text-muted)"
                tick={{
                  fill: 'var(--text-muted)',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(45, 212, 191, 0.16)' }}
                tickFormatter={(value: number) => `${value}%`}
              />

              <Tooltip
                content={<HydrographTooltip />}
                cursor={{ stroke: 'rgba(34, 211, 238, 0.45)', strokeDasharray: '4 4' }}
              />

              <ReferenceLine
                y={60}
                stroke="var(--color-warn)"
                strokeDasharray="5 5"
                strokeWidth={1.5}
                label={{
                  value: 'WARNING (60%)',
                  position: 'insideTopRight',
                  fill: 'var(--color-warn)',
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono',
                }}
              />

              <ReferenceLine
                y={85}
                stroke="var(--color-crit)"
                strokeDasharray="5 5"
                strokeWidth={1.5}
                label={{
                  value: 'CRITICAL (85%)',
                  position: 'insideTopRight',
                  fill: 'var(--color-crit)',
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono',
                }}
              />

              <Area
                type="monotone"
                dataKey="water_level_pct"
                stroke="var(--brand-accent)"
                strokeWidth={2.5}
                fill="url(#jalrakshaTealFill)"
                filter="url(#cyanLineGlow)"
                isAnimationActive={true}
                animationDuration={650}
                animationEasing="ease-out"
                activeDot={{
                  r: 5,
                  fill: 'var(--brand-accent)',
                  stroke: 'var(--text-primary)',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </article>
  )
}

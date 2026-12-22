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
  { id: '2h', label: '2H', hours: 2 },
  { id: '12h', label: '12H', hours: 12 },
  { id: '48h', label: '48H', hours: 48 },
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
    <div className="min-w-[220px] rounded-xl border border-slate-blue/25 bg-surface-2/95 p-3 shadow-glass-inner backdrop-blur-md">
      <div className="border-b border-slate-blue/15 pb-1.5">
        <span className="tabular-telemetry font-mono text-[11px] font-medium text-slate-blue">
          {formatISTDateTime(point.ts)}
        </span>
      </div>

      <div className="mt-2 space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-blue">Water Level</span>
          <span className="tabular-telemetry font-mono font-semibold text-cyan-glow">
            {point.water_level_pct.toFixed(1)}%
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-blue">Rate of Rise</span>
          <span
            className={[
              'tabular-telemetry font-mono font-medium',
              ror >= 5 ? 'text-rose-300' : 'text-ice',
            ].join(' ')}
          >
            {ror > 0 ? '+' : ''}
            {ror.toFixed(2)} %/min
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5">
          <span
            className={[
              'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
              rainfallBadgeClasses(point.rainfall),
            ].join(' ')}
          >
            Rain: {point.rainfall ?? 'none'}
          </span>
          <span
            className={[
              'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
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
    <article className="glass-panel flex h-full flex-col justify-between p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-blue/15 bg-surface-3 text-cyan-glow">
            <Waves className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-ice">
                Drainage Telemetry
              </h2>
              <span
                className={[
                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
                  rainfallBadgeClasses(currentRainfall),
                ].join(' ')}
              >
                <CloudRain className="h-3 w-3" aria-hidden="true" />
                {currentRainfall ?? 'none'}
              </span>
            </div>
            <p className="font-mono text-[11px] text-slate-blue">
              DRAIN-01 · Ward 5 Storm Drain (IST)
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Hydrograph time window"
          className="inline-flex rounded-lg border border-slate-blue/15 bg-surface-1 p-0.5"
        >
          {WINDOW_OPTIONS.map((opt) => {
            const active = opt.id === timeWindow
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onTimeWindowChange(opt.id)}
                className={[
                  'rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all duration-150 ease-noomo',
                  active
                    ? 'bg-surface-3 text-cyan-glow shadow-sm'
                    : 'text-slate-blue hover:text-ice',
                ].join(' ')}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Summary Telemetry Strip */}
      <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-slate-blue/12 py-2 font-mono text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-blue">Current</span>
          <span className="tabular-telemetry font-semibold text-ice">
            {chartData.length ? `${stats.current.toFixed(1)}%` : '—'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-blue">Peak</span>
          <span
            className={[
              'tabular-telemetry font-semibold',
              stats.peak >= 85
                ? 'text-rose-300'
                : stats.peak >= 60
                  ? 'text-amber-300'
                  : 'text-ice',
            ].join(' ')}
          >
            {chartData.length ? `${stats.peak.toFixed(1)}%` : '—'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-blue">Max Rise</span>
          <span
            className={[
              'tabular-telemetry font-semibold',
              stats.maxRor >= 5 ? 'text-rose-300' : 'text-ice',
            ].join(' ')}
          >
            {chartData.length ? `+${stats.maxRor.toFixed(2)} %/min` : '—'}
          </span>
        </div>
        <div className="ml-auto hidden items-center gap-3.5 sm:flex">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-300">
            <span className="h-0.5 w-3.5 border-t-2 border-dashed border-warn" />
            Warn 60%
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-rose-300">
            <span className="h-0.5 w-3.5 border-t-2 border-dashed border-crit" />
            Crit 85%
          </span>
        </div>
      </div>

      {/* Stable Non-Flickering Recharts AreaChart */}
      <div
        className={[
          'mt-3 w-full',
          expanded ? 'h-[420px]' : 'h-[270px]',
        ].join(' ')}
      >
        {chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-blue/20 bg-surface-1/60 font-mono text-xs text-slate-blue">
            Awaiting DRAIN-01 telemetry stream...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 12, right: 14, left: -14, bottom: 2 }}
            >
              <defs>
                <linearGradient id="jalrakshaDrainArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity={0.22} />
                  <stop offset="85%" stopColor="var(--brand-primary)" stopOpacity={0.03} />
                  <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="rgba(148, 163, 184, 0.09)"
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis
                dataKey="timeLabel"
                stroke="var(--text-muted)"
                tick={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(148, 163, 184, 0.16)' }}
                minTickGap={36}
              />

              <YAxis
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 85, 100]}
                stroke="var(--text-muted)"
                tick={{
                  fill: 'var(--text-secondary)',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(148, 163, 184, 0.16)' }}
                tickFormatter={(value: number) => `${value}%`}
              />

              <Tooltip
                content={<HydrographTooltip />}
                cursor={{ stroke: 'rgba(34, 211, 238, 0.35)', strokeWidth: 1 }}
              />

              <ReferenceLine
                y={60}
                stroke="var(--color-warn)"
                strokeDasharray="6 4"
                strokeWidth={1.5}
                label={{
                  value: 'WARN 60%',
                  position: 'insideTopRight',
                  fill: 'var(--color-warn)',
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono',
                }}
              />

              <ReferenceLine
                y={85}
                stroke="var(--color-crit)"
                strokeDasharray="6 4"
                strokeWidth={1.5}
                label={{
                  value: 'CRIT 85%',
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
                strokeWidth={2}
                fill="url(#jalrakshaDrainArea)"
                isAnimationActive={false}
                activeDot={{
                  r: 4.5,
                  fill: 'var(--brand-accent)',
                  stroke: 'var(--bg-surface-2)',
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

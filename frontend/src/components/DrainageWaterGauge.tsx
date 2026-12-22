import { useId } from 'react'
import { Radio, Waves } from 'lucide-react'
import type { NodeSummary } from '../types/telemetry'
import { getNodeFreshness } from '../utils/freshness'

interface DrainageWaterGaugeProps {
  node: NodeSummary | undefined
  expanded?: boolean
  nowMs?: number
}

type GaugeVisualTone = 'normal' | 'warning' | 'critical' | 'stale' | 'unavailable'

const CHAMBER_X = 48
const CHAMBER_Y = 44
const CHAMBER_WIDTH = 76
const CHAMBER_HEIGHT = 184
const CHAMBER_BOTTOM = CHAMBER_Y + CHAMBER_HEIGHT // 228

const SCALE_TICKS = [100, 85, 60, 40, 20, 0]

function getVisualTone(
  node: NodeSummary | undefined,
  hasNumericLevel: boolean,
  isRecent: boolean,
): GaugeVisualTone {
  if (!hasNumericLevel) return 'unavailable'
  if (!isRecent) return 'stale'
  if (node?.status === 'CRITICAL') return 'critical'
  if (node?.status === 'WARNING') return 'warning'
  return 'normal'
}

function getTonePalette(tone: GaugeVisualTone): {
  waterTop: string
  waterBottom: string
  waveStroke: string
  beamStroke: string
  ledFill: string
  badgeClass: string
  badgeText: string
  valueTextClass: string
  cardAccentClass: string
} {
  switch (tone) {
    case 'critical':
      return {
        waterTop: '#F43F5E',
        waterBottom: '#881337',
        waveStroke: '#FDA4AF',
        beamStroke: 'rgba(244, 63, 94, 0.65)',
        ledFill: '#F43F5E',
        badgeClass: 'border-crit/40 bg-crit/12 text-rose-300',
        badgeText: 'CRITICAL',
        valueTextClass: 'text-rose-300',
        cardAccentClass: 'border-crit/40 bg-crit/[0.04]',
      }
    case 'warning':
      return {
        waterTop: '#FBBF24',
        waterBottom: '#78350F',
        waveStroke: '#FDE68A',
        beamStroke: 'rgba(251, 191, 36, 0.6)',
        ledFill: '#FBBF24',
        badgeClass: 'border-warn/35 bg-warn/12 text-amber-300',
        badgeText: 'WARNING',
        valueTextClass: 'text-amber-300',
        cardAccentClass: 'border-warn/30',
      }
    case 'normal':
      return {
        waterTop: '#22D3EE',
        waterBottom: '#0F766E',
        waveStroke: '#67E8F9',
        beamStroke: 'rgba(34, 211, 238, 0.55)',
        ledFill: '#34D399',
        badgeClass: 'border-cyan-glow/30 bg-cyan-glow/10 text-cyan-glow',
        badgeText: 'NORMAL',
        valueTextClass: 'text-ice',
        cardAccentClass: '',
      }
    case 'stale':
      return {
        waterTop: '#64748B',
        waterBottom: '#334155',
        waveStroke: '#94A3B8',
        beamStroke: 'rgba(100, 116, 139, 0.4)',
        ledFill: '#64748B',
        badgeClass: 'border-slate-blue/25 bg-surface-3/80 text-slate-blue',
        badgeText: 'STALE',
        valueTextClass: 'text-slate-blue',
        cardAccentClass: '',
      }
    case 'unavailable':
    default:
      return {
        waterTop: '#475569',
        waterBottom: '#1E293B',
        waveStroke: '#64748B',
        beamStroke: 'rgba(100, 116, 139, 0.35)',
        ledFill: '#64748B',
        badgeClass: 'border-slate-blue/25 bg-surface-3/80 text-slate-blue',
        badgeText: 'NO DATA',
        valueTextClass: 'text-slate-blue',
        cardAccentClass: '',
      }
  }
}

export function DrainageWaterGauge({
  node,
  expanded = false,
  nowMs,
}: DrainageWaterGaugeProps) {
  const uid = useId().replace(/:/g, '')
  const clipId = `drain-chamber-clip-${uid}`
  const waterGradId = `drain-water-grad-${uid}`
  const metalGradId = `drain-metal-grad-${uid}`

  const rawLevel = node?.latest?.water_level_pct
  const hasNumericLevel =
    typeof rawLevel === 'number' && Number.isFinite(rawLevel)
  const clampedPct = hasNumericLevel
    ? Math.max(0, Math.min(100, rawLevel))
    : null
  const freshness = getNodeFreshness(node, nowMs)
  const isRecent = freshness.isWithin30s

  const tone = getVisualTone(node, hasNumericLevel, isRecent)
  const palette = getTonePalette(tone)

  const warnY = CHAMBER_BOTTOM - 0.6 * CHAMBER_HEIGHT
  const critY = CHAMBER_BOTTOM - 0.85 * CHAMBER_HEIGHT
  const surfaceY =
    clampedPct !== null
      ? CHAMBER_BOTTOM - (clampedPct / 100) * CHAMBER_HEIGHT
      : CHAMBER_BOTTOM
  const beamEndY = Math.max(CHAMBER_Y + 4, surfaceY - 3)

  const rapidRiseOverride =
    isRecent &&
    clampedPct !== null &&
    ((node?.status === 'CRITICAL' && clampedPct < 85) ||
      (node?.status === 'WARNING' && clampedPct < 60))

  const wavePaused = tone === 'stale' || tone === 'unavailable'

  return (
    <article
      aria-label="Drainage chamber water level gauge"
      className={[
        'glass-panel flex h-full flex-col justify-between p-4 sm:p-5',
        palette.cardAccentClass,
      ].join(' ')}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-blue/15 bg-surface-3 text-cyan-glow">
            <Waves className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold leading-tight tracking-[-0.01em] text-ice">
              Chamber Gauge
            </h3>
            <p className="font-mono text-[10px] text-slate-blue">
              Ultrasonic · DRAIN-01
            </p>
          </div>
        </div>
        <span
          className={[
            'rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.04em]',
            palette.badgeClass,
          ].join(' ')}
        >
          {palette.badgeText}
        </span>
      </div>

      {/* Prominent Numeric Readout */}
      <div className="mt-3 flex items-baseline justify-between border-b border-slate-blue/12 pb-2.5">
        <div className="flex items-baseline gap-1">
          <span
            key={clampedPct ?? 'unavailable'}
            className={[
              'animate-value-tick tabular-telemetry font-display text-[28px] font-semibold leading-none tracking-[-0.025em]',
              palette.valueTextClass,
            ].join(' ')}
          >
            {clampedPct !== null ? clampedPct.toFixed(1) : '—'}
          </span>
          {clampedPct !== null && (
            <span className="font-mono text-xs text-slate-blue">%</span>
          )}
        </div>
        <span className="tabular-telemetry inline-flex items-center gap-1 font-mono text-[10px] text-muted-blue">
          <Radio className="h-3 w-3 text-slate-blue" aria-hidden="true" />
          {tone === 'stale'
            ? `Stale · ${freshness.relativeText}`
            : tone === 'unavailable'
              ? 'No data'
              : freshness.isDelayed
                ? `Delayed · ${freshness.relativeText}`
                : freshness.relativeText}
        </span>
      </div>

      {/* Vertical Engineering Chamber SVG */}
      <div className="my-2 flex flex-1 items-center justify-center">
        <svg
          viewBox="0 0 184 248"
          className={[
            'w-full max-w-[196px]',
            expanded ? 'h-[310px]' : 'h-[232px]',
          ].join(' ')}
          role="img"
          aria-label={
            clampedPct !== null
              ? `Drainage chamber water level at ${clampedPct.toFixed(1)} percent, status ${palette.badgeText}`
              : 'Drainage chamber water level unavailable'
          }
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x={CHAMBER_X + 2}
                y={CHAMBER_Y}
                width={CHAMBER_WIDTH - 4}
                height={CHAMBER_HEIGHT}
                rx="3"
              />
            </clipPath>

            <linearGradient id={waterGradId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={palette.waterTop}
                stopOpacity={tone === 'stale' ? 0.55 : 0.85}
              />
              <stop
                offset="100%"
                stopColor={palette.waterBottom}
                stopOpacity={tone === 'stale' ? 0.35 : 0.58}
              />
            </linearGradient>

            <linearGradient id={metalGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#334155" stopOpacity="0.6" />
              <stop offset="50%" stopColor="#64748B" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#1E293B" stopOpacity="0.65" />
            </linearGradient>
          </defs>

          {/* Top Mounting Bracket & Ultrasonic Sensor Illustration */}
          <rect
            x="40"
            y="34"
            width="92"
            height="8"
            rx="2"
            fill={`url(#${metalGradId})`}
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth="1"
          />
          <rect
            x="66"
            y="10"
            width="40"
            height="24"
            rx="4"
            fill="#0F1926"
            stroke="rgba(148, 163, 184, 0.38)"
            strokeWidth="1.2"
          />
          {/* Dual Ultrasonic Transducer Barrels */}
          <rect
            x="73"
            y="31"
            width="8"
            height="7"
            rx="1.5"
            fill="#475569"
            stroke="rgba(241, 245, 249, 0.28)"
            strokeWidth="0.8"
          />
          <rect
            x="91"
            y="31"
            width="8"
            height="7"
            rx="1.5"
            fill="#475569"
            stroke="rgba(241, 245, 249, 0.28)"
            strokeWidth="0.8"
          />
          {/* Sensor Status LED */}
          <circle cx="86" cy="21" r="2.8" fill={palette.ledFill} />
          <text
            x="86"
            y="16"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="6.5"
            fontFamily="JetBrains Mono"
            fontWeight="600"
          >
            US-01
          </text>

          {/* Chamber Metallic Outer Structural Walls */}
          <rect
            x={CHAMBER_X - 3}
            y={CHAMBER_Y - 2}
            width={CHAMBER_WIDTH + 6}
            height={CHAMBER_HEIGHT + 8}
            rx="6"
            fill="#060B12"
            fillOpacity="0.72"
            stroke="rgba(148, 163, 184, 0.26)"
            strokeWidth="1.3"
          />
          {/* Subtle Metallic Inner Side Edges */}
          <line
            x1={CHAMBER_X + 1}
            y1={CHAMBER_Y}
            x2={CHAMBER_X + 1}
            y2={CHAMBER_BOTTOM}
            stroke="rgba(241, 245, 249, 0.08)"
            strokeWidth="1"
          />
          <line
            x1={CHAMBER_X + CHAMBER_WIDTH - 1}
            y1={CHAMBER_Y}
            x2={CHAMBER_X + CHAMBER_WIDTH - 1}
            y2={CHAMBER_BOTTOM}
            stroke="rgba(241, 245, 249, 0.08)"
            strokeWidth="1"
          />

          {/* Sump Floor Plate */}
          <rect
            x={CHAMBER_X - 6}
            y={CHAMBER_BOTTOM + 4}
            width={CHAMBER_WIDTH + 12}
            height="6"
            rx="2"
            fill={`url(#${metalGradId})`}
            stroke="rgba(148, 163, 184, 0.3)"
            strokeWidth="0.9"
          />

          {/* Subtle Dashed Ultrasonic Measurement Beam */}
          {clampedPct !== null && clampedPct < 97 && (
            <g>
              <line
                x1="86"
                y1="40"
                x2="86"
                y2={beamEndY}
                stroke={palette.beamStroke}
                strokeWidth="1.25"
                strokeDasharray="3 3"
                style={{
                  transition: 'all 750ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
              {/* Echo Cone Arcs Near Emitter */}
              <path
                d="M79 47 Q86 51 93 47"
                fill="none"
                stroke={palette.beamStroke}
                strokeWidth="0.9"
                opacity="0.75"
              />
              {beamEndY > 64 && (
                <path
                  d="M76 55 Q86 60 96 55"
                  fill="none"
                  stroke={palette.beamStroke}
                  strokeWidth="0.8"
                  opacity="0.45"
                />
              )}
            </g>
          )}

          {/* Water Volume Inside Clipped Chamber */}
          {clampedPct !== null ? (
            <g clipPath={`url(#${clipId})`}>
              <g
                style={{
                  transform: `translateY(${surfaceY}px)`,
                  transition: 'transform 750ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                {/* Back Wave Layer */}
                <path
                  d="M 48 0 Q 68 -4.5 88 0 T 128 0 T 168 0 T 208 0 V 210 H 48 Z"
                  fill={palette.waterTop}
                  fillOpacity={tone === 'stale' ? 0.2 : 0.3}
                  className={[
                    'gauge-wave-back',
                    wavePaused ? 'gauge-wave-paused' : '',
                  ].join(' ')}
                />
                {/* Front Wave Layer + Body Fill */}
                <path
                  d="M 48 1 Q 68 5 88 1 T 128 1 T 168 1 T 208 1 V 210 H 48 Z"
                  fill={`url(#${waterGradId})`}
                  className={[
                    'gauge-wave-front',
                    wavePaused ? 'gauge-wave-paused' : '',
                  ].join(' ')}
                />
                {/* Crisp Surface Meniscus Highlight */}
                <path
                  d="M 48 1 Q 68 5 88 1 T 128 1 T 168 1 T 208 1"
                  fill="none"
                  stroke={palette.waveStroke}
                  strokeWidth="1.4"
                  strokeOpacity={tone === 'stale' ? 0.45 : 0.85}
                  className={[
                    'gauge-wave-front',
                    wavePaused ? 'gauge-wave-paused' : '',
                  ].join(' ')}
                />
              </g>
            </g>
          ) : (
            <g>
              <line
                x1={CHAMBER_X + 10}
                y1={CHAMBER_Y + CHAMBER_HEIGHT / 2}
                x2={CHAMBER_X + CHAMBER_WIDTH - 10}
                y2={CHAMBER_Y + CHAMBER_HEIGHT / 2}
                stroke="rgba(100, 116, 139, 0.35)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={CHAMBER_X + CHAMBER_WIDTH / 2}
                y={CHAMBER_Y + CHAMBER_HEIGHT / 2 - 7}
                textAnchor="middle"
                fill="#64748B"
                fontSize="8.5"
                fontFamily="JetBrains Mono"
                fontWeight="600"
              >
                NO READING
              </text>
            </g>
          )}

          {/* Threshold Reference Lines Inside Chamber */}
          <line
            x1={CHAMBER_X + 2}
            y1={warnY}
            x2={CHAMBER_X + CHAMBER_WIDTH - 2}
            y2={warnY}
            stroke="#FBBF24"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            strokeOpacity="0.9"
          />
          <line
            x1={CHAMBER_X + 2}
            y1={critY}
            x2={CHAMBER_X + CHAMBER_WIDTH - 2}
            y2={critY}
            stroke="#F43F5E"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            strokeOpacity="0.95"
          />

          {/* Left Graduated Scale (0% - 100%) */}
          {SCALE_TICKS.map((tick) => {
            const y = CHAMBER_BOTTOM - (tick / 100) * CHAMBER_HEIGHT
            const isCrit = tick === 85
            const isWarn = tick === 60
            const stroke = isCrit
              ? '#F43F5E'
              : isWarn
                ? '#FBBF24'
                : 'rgba(148, 163, 184, 0.45)'
            const textFill = isCrit
              ? '#FDA4AF'
              : isWarn
                ? '#FDE68A'
                : '#64748B'

            return (
              <g key={tick}>
                <line
                  x1={CHAMBER_X - 8}
                  y1={y}
                  x2={CHAMBER_X - 3}
                  y2={y}
                  stroke={stroke}
                  strokeWidth={isCrit || isWarn ? '1.3' : '1'}
                />
                <text
                  x={CHAMBER_X - 11}
                  y={y + 3}
                  textAnchor="end"
                  fill={textFill}
                  fontSize="8.5"
                  fontFamily="JetBrains Mono"
                  fontWeight={isCrit || isWarn ? '600' : '500'}
                >
                  {tick}
                </text>
              </g>
            )
          })}

          {/* Right Threshold Callout Labels */}
          <g>
            <line
              x1={CHAMBER_X + CHAMBER_WIDTH + 3}
              y1={critY}
              x2={CHAMBER_X + CHAMBER_WIDTH + 10}
              y2={critY}
              stroke="#F43F5E"
              strokeWidth="1.2"
            />
            <text
              x={CHAMBER_X + CHAMBER_WIDTH + 13}
              y={critY + 3}
              fill="#FDA4AF"
              fontSize="8"
              fontFamily="JetBrains Mono"
              fontWeight="600"
            >
              CRIT 85%
            </text>

            <line
              x1={CHAMBER_X + CHAMBER_WIDTH + 3}
              y1={warnY}
              x2={CHAMBER_X + CHAMBER_WIDTH + 10}
              y2={warnY}
              stroke="#FBBF24"
              strokeWidth="1.2"
            />
            <text
              x={CHAMBER_X + CHAMBER_WIDTH + 13}
              y={warnY + 3}
              fill="#FDE68A"
              fontSize="8"
              fontFamily="JetBrains Mono"
              fontWeight="600"
            >
              WARN 60%
            </text>
          </g>
        </svg>
      </div>

      {/* Footer Caption */}
      <div className="border-t border-slate-blue/12 pt-2 text-center font-mono text-[10px]">
        {rapidRiseOverride ? (
          <span className="text-rose-300">
            Rapid-rise classification active
          </span>
        ) : tone === 'stale' ? (
          <span className="text-slate-blue">
            Last reported level · Telemetry stale
          </span>
        ) : tone === 'unavailable' ? (
          <span className="text-muted-blue">Awaiting ultrasonic reading</span>
        ) : (
          <span className="text-muted-blue">
            Fill height = live sensor % · Risk = backend
          </span>
        )}
      </div>
    </article>
  )
}

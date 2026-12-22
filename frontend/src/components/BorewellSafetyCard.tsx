import { useId } from 'react'
import {
  AlertTriangle,
  Clock,
  Lock,
  LockOpen,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Siren,
} from 'lucide-react'
import type { Alert, NodeSummary } from '../types/telemetry'
import { getNodeFreshness } from '../utils/freshness'
import {
  formatISTDateTime,
  formatRelativeTime,
  statusBadgeClasses,
} from '../utils/formatters'

interface BorewellSafetyCardProps {
  node: NodeSummary | undefined
  recentAlerts?: Alert[]
  expanded?: boolean
  nowMs?: number
}

type BorewellVisualState = 'secure' | 'unsafe' | 'stale'

interface CrossSectionProps {
  visualState: BorewellVisualState
  isCoverOpen: boolean
  hasKnownCoverState: boolean
}

function BorewellCrossSectionSvg({
  visualState,
  isCoverOpen,
  hasKnownCoverState,
}: CrossSectionProps) {
  const uid = useId().replace(/:/g, '')
  const glowGradId = `bore-glow-${uid}`
  const earthGradId = `bore-earth-${uid}`
  const steelGradId = `bore-steel-${uid}`

  const isStale = visualState === 'stale'
  const isUnsafe = visualState === 'unsafe'
  const isSecure = visualState === 'secure'

  const indicatorColor = isUnsafe
    ? '#F43F5E'
    : isSecure
      ? '#34D399'
      : '#64748B'

  const coverRotation = hasKnownCoverState && isCoverOpen ? -42 : 0

  return (
    <div
      className={[
        'relative overflow-hidden rounded-xl border px-3 py-3 transition-colors duration-500 ease-noomo',
        isUnsafe
          ? 'border-crit/40 bg-crit/[0.05]'
          : isSecure
            ? 'border-safe/25 bg-surface-1'
            : 'border-slate-blue/15 bg-surface-1/80',
      ].join(' ')}
    >
      {/* Top Status Strip Inside Illustration Frame */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          {isUnsafe ? (
            <LockOpen className="h-3.5 w-3.5 text-crit" aria-hidden="true" />
          ) : isSecure ? (
            <Lock className="h-3.5 w-3.5 text-safe" aria-hidden="true" />
          ) : (
            <Clock className="h-3.5 w-3.5 text-slate-blue" aria-hidden="true" />
          )}
          <span
            className={[
              'font-mono text-[10px] font-semibold uppercase tracking-[0.05em]',
              isUnsafe
                ? 'text-rose-300'
                : isSecure
                  ? 'text-emerald-300'
                  : 'text-slate-blue',
            ].join(' ')}
          >
            {isUnsafe
              ? 'Cover Open · Breach'
              : isSecure
                ? 'Cover Locked · Secure'
                : 'Last Reported State'}
          </span>
        </div>

        <span
          className={[
            'inline-flex items-center gap-1.5 font-mono text-[10px] font-medium',
            isUnsafe
              ? 'text-rose-300'
              : isSecure
                ? 'text-emerald-300'
                : 'text-muted-blue',
          ].join(' ')}
        >
          <span
            className="h-2 w-2 rounded-full transition-colors duration-500"
            style={{ backgroundColor: indicatorColor }}
          />
          {isStale
            ? hasKnownCoverState
              ? isCoverOpen
                ? 'Open (Stale)'
                : 'Closed (Stale)'
              : 'Unavailable'
            : isCoverOpen
              ? 'Reed Open'
              : 'Reed Closed'}
        </span>
      </div>

      {/* Borewell Structural Cross-Section SVG */}
      <svg
        viewBox="0 0 280 172"
        className="h-[156px] w-full"
        role="img"
        aria-label={
          isStale
            ? `Borewell cross-section showing stale last reported state (${hasKnownCoverState ? (isCoverOpen ? 'cover open' : 'cover closed') : 'unavailable'})`
            : isUnsafe
              ? 'Borewell cross-section showing protective metallic cover rotated open and magnetic reed switch triggered'
              : 'Borewell cross-section showing protective metallic cover closed and locked with magnetic reed switch aligned'
        }
      >
        <defs>
          <radialGradient id={glowGradId} cx="50%" cy="46%" r="55%">
            <stop
              offset="0%"
              stopColor={indicatorColor}
              stopOpacity={isStale ? 0 : isUnsafe ? 0.22 : 0.16}
            />
            <stop offset="100%" stopColor={indicatorColor} stopOpacity="0" />
          </radialGradient>

          <linearGradient id={earthGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#111C2B" />
            <stop offset="100%" stopColor="#070D16" />
          </linearGradient>

          <linearGradient id={steelGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={isStale ? '#475569' : '#64748B'} />
            <stop offset="50%" stopColor={isStale ? '#64748B' : '#94A3B8'} />
            <stop offset="100%" stopColor={isStale ? '#334155' : '#475569'} />
          </linearGradient>
        </defs>

        {/* Subtle State Illumination Behind Borewell Collar */}
        <ellipse cx="140" cy="86" rx="92" ry="44" fill={`url(#${glowGradId})`} />

        {/* Underground Soil / Subsurface Strata */}
        <rect x="0" y="94" width="280" height="78" fill={`url(#${earthGradId})`} />
        <line
          x1="0"
          y1="94"
          x2="280"
          y2="94"
          stroke="rgba(148, 163, 184, 0.28)"
          strokeWidth="1.2"
        />
        {/* Subtle Subsurface Geological Lines */}
        <line
          x1="10"
          y1="114"
          x2="94"
          y2="114"
          stroke="rgba(148, 163, 184, 0.08)"
          strokeWidth="1"
          strokeDasharray="6 6"
        />
        <line
          x1="186"
          y1="114"
          x2="270"
          y2="114"
          stroke="rgba(148, 163, 184, 0.08)"
          strokeWidth="1"
          strokeDasharray="6 6"
        />
        <line
          x1="14"
          y1="140"
          x2="96"
          y2="140"
          stroke="rgba(148, 163, 184, 0.07)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
        <line
          x1="184"
          y1="140"
          x2="266"
          y2="140"
          stroke="rgba(148, 163, 184, 0.07)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />

        {/* Ground Surface Label */}
        <text
          x="14"
          y="88"
          fill="#64748B"
          fontSize="7.5"
          fontFamily="JetBrains Mono"
          fontWeight="500"
        >
          GROUND LEVEL
        </text>

        {/* Underground Borewell Shaft & Casing Walls */}
        <rect
          x="110"
          y="82"
          width="60"
          height="90"
          fill="#050911"
          stroke="rgba(148, 163, 184, 0.28)"
          strokeWidth="1.2"
        />
        {/* Inner Casing Pipe */}
        <rect
          x="116"
          y="84"
          width="48"
          height="88"
          fill="#08101C"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth="1"
        />
        {/* Deep Groundwater Column Hint at Bottom of Shaft */}
        <rect
          x="117"
          y="152"
          width="46"
          height="20"
          fill={isStale ? '#334155' : '#0E7490'}
          fillOpacity={isStale ? 0.3 : 0.35}
        />
        <line
          x1="117"
          y1="152"
          x2="163"
          y2="152"
          stroke={isStale ? '#64748B' : '#22D3EE'}
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <text
          x="140"
          y="128"
          textAnchor="middle"
          fill="#475569"
          fontSize="7.5"
          fontFamily="JetBrains Mono"
          fontWeight="600"
          letterSpacing="0.8"
        >
          SHAFT
        </text>

        {/* Reinforced Concrete Borewell Collar / Apron */}
        <path
          d="M 88 94 L 94 76 L 112 76 L 112 94 Z"
          fill="#1E293B"
          stroke="rgba(148, 163, 184, 0.35)"
          strokeWidth="1.1"
        />
        <path
          d="M 168 94 L 168 76 L 186 76 L 192 94 Z"
          fill="#1E293B"
          stroke="rgba(148, 163, 184, 0.35)"
          strokeWidth="1.1"
        />
        {/* Concrete Rim Base Pad */}
        <rect
          x="74"
          y="92"
          width="38"
          height="6"
          rx="1.5"
          fill="#263448"
          stroke="rgba(148, 163, 184, 0.25)"
          strokeWidth="0.9"
        />
        <rect
          x="168"
          y="92"
          width="38"
          height="6"
          rx="1.5"
          fill="#263448"
          stroke="rgba(148, 163, 184, 0.25)"
          strokeWidth="0.9"
        />

        {/* Magnetic Reed-Switch Housing Mounted on Right Collar */}
        <rect
          x="175"
          y="68"
          width="24"
          height="11"
          rx="2.5"
          fill="#0F1926"
          stroke={indicatorColor}
          strokeWidth="1.2"
          style={{ transition: 'stroke 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
        {/* Reed-Switch Status Indicator LED */}
        <circle
          cx="187"
          cy="73.5"
          r="3"
          fill={indicatorColor}
          style={{ transition: 'fill 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
        {/* Lead Wire to Controller */}
        <path
          d="M 199 73.5 H 214 V 92"
          fill="none"
          stroke="rgba(148, 163, 184, 0.35)"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        <text
          x="206"
          y="64"
          fill={isStale ? '#64748B' : '#94A3B8'}
          fontSize="7"
          fontFamily="JetBrains Mono"
          fontWeight="600"
        >
          REED SW
        </text>

        {/* Breach Gap Indicator When Cover Is Open */}
        {hasKnownCoverState && isCoverOpen && (
          <g>
            <line
              x1="168"
              y1="70"
              x2="173"
              y2="62"
              stroke={indicatorColor}
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <text
              x="140"
              y="72"
              textAnchor="middle"
              fill={isStale ? '#94A3B8' : '#FDA4AF'}
              fontSize="8"
              fontFamily="JetBrains Mono"
              fontWeight="600"
            >
              {isStale ? 'OPEN (STALE)' : 'COVER OPEN'}
            </text>
          </g>
        )}

        {/* Hinged Protective Metallic Cover (Rotates Smoothly on Left Hinge) */}
        <g
          style={{
            transform: `rotate(${coverRotation}deg)`,
            transformOrigin: '96px 74px',
            transition: 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Steel Lid Plate */}
          <rect
            x="94"
            y="68"
            width="82"
            height="7"
            rx="2"
            fill={`url(#${steelGradId})`}
            stroke={
              isUnsafe
                ? 'rgba(244, 63, 94, 0.7)'
                : isSecure
                  ? 'rgba(52, 211, 153, 0.55)'
                  : 'rgba(148, 163, 184, 0.35)'
            }
            strokeWidth="1.1"
          />
          {/* Top Handle */}
          <path
            d="M 130 68 V 63 H 148 V 68"
            fill="none"
            stroke={isStale ? '#64748B' : '#94A3B8'}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Embedded Magnet Tip on Right Edge of Cover */}
          <rect
            x="169"
            y="69.5"
            width="6"
            height="4"
            rx="1"
            fill={indicatorColor}
          />
        </g>

        {/* Left Mechanical Hinge Pivot Pin */}
        <circle
          cx="96"
          cy="74"
          r="3.8"
          fill="#334155"
          stroke="rgba(241, 245, 249, 0.45)"
          strokeWidth="1.1"
        />
        <circle cx="96" cy="74" r="1.4" fill="#94A3B8" />
      </svg>
    </div>
  )
}

export function BorewellSafetyCard({
  node,
  recentAlerts = [],
  expanded = false,
  nowMs,
}: BorewellSafetyCardProps) {
  const freshness = getNodeFreshness(node, nowMs)
  const isRecent = freshness.isWithin30s
  const rawCoverOpen = node?.latest?.cover_open
  const hasKnownCoverState =
    typeof rawCoverOpen === 'boolean' ||
    node?.status === 'UNSAFE' ||
    node?.status === 'SECURE'
  const isCoverOpen =
    rawCoverOpen === true || (rawCoverOpen !== false && node?.status === 'UNSAFE')

  const borewellAlerts = recentAlerts.filter((a) => a.node_id === 'BORE-01')

  const visualState: BorewellVisualState = !isRecent
    ? 'stale'
    : isCoverOpen
      ? 'unsafe'
      : 'secure'

  const badgeLabel =
    visualState === 'unsafe'
      ? 'UNSAFE'
      : visualState === 'secure'
        ? 'SECURE'
        : 'STALE'

  const lat = node?.latitude ?? 13.1352
  const lng = node?.longitude ?? 77.5691

  return (
    <article
      className={[
        'glass-panel flex h-full flex-col justify-between p-5 transition-colors duration-500 ease-noomo',
        visualState === 'unsafe'
          ? 'border-crit/50 bg-crit/[0.06] shadow-crit-glow'
          : '',
      ].join(' ')}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={[
                'flex h-8 w-8 items-center justify-center rounded-lg border transition-colors duration-300',
                visualState === 'unsafe'
                  ? 'border-crit/45 bg-crit/15 text-crit'
                  : visualState === 'secure'
                    ? 'border-safe/30 bg-safe/10 text-safe'
                    : 'border-slate-blue/25 bg-surface-3 text-slate-blue',
              ].join(' ')}
            >
              {visualState === 'unsafe' ? (
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              ) : visualState === 'secure' ? (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-ice">
                Borewell Safety
              </h2>
              <p className="font-mono text-[11px] text-slate-blue">
                BORE-01 · {node?.name ?? 'Community Borewell #3'}
              </p>
            </div>
          </div>

          <span
            className={[
              'rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase',
              visualState === 'stale'
                ? 'border-slate-blue/25 bg-surface-3/80 text-slate-blue'
                : statusBadgeClasses(
                    visualState === 'unsafe' ? 'UNSAFE' : 'SECURE',
                  ),
            ].join(' ')}
          >
            {badgeLabel}
          </span>
        </div>

        {/* Animated Cross-Section Borewell SVG */}
        <div className="mt-3.5">
          <BorewellCrossSectionSvg
            visualState={visualState}
            isCoverOpen={isCoverOpen}
            hasKnownCoverState={hasKnownCoverState}
          />
        </div>

        {/* Coordinates & Verification Timestamp */}
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-blue/12 bg-surface-1 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-blue">
              <MapPin className="h-3 w-3 text-cyan-glow" aria-hidden="true" />
              <span>Coordinates</span>
            </div>
            <p className="tabular-telemetry mt-1 font-mono text-xs font-medium text-ice">
              {lat.toFixed(4)}°N, {lng.toFixed(4)}°E
            </p>
          </div>

          <div className="rounded-xl border border-slate-blue/12 bg-surface-1 px-3 py-2">
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-blue">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3 text-cyan-glow" aria-hidden="true" />
                <span>Last Reading</span>
              </span>
              <span className="tabular-telemetry font-mono text-[10px] text-muted-blue">
                {freshness.relativeText}
              </span>
            </div>
            <p className="tabular-telemetry mt-1 font-mono text-xs font-medium text-ice">
              {node?.last_seen ? formatISTDateTime(node.last_seen) : 'No data'}
            </p>
          </div>
        </div>
      </div>

      {/* Responder / Stale Status Banner */}
      <div
        className={[
          'mt-3 rounded-xl border px-3.5 py-2.5 transition-colors duration-300',
          visualState === 'unsafe'
            ? 'border-crit/35 bg-crit/10'
            : visualState === 'secure'
              ? 'border-safe/25 bg-safe/8'
              : 'border-slate-blue/20 bg-surface-1/80',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Siren
              className={[
                'h-3.5 w-3.5 shrink-0',
                visualState === 'unsafe'
                  ? 'text-crit'
                  : visualState === 'secure'
                    ? 'text-safe'
                    : 'text-slate-blue',
              ].join(' ')}
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-ice">
              {visualState === 'unsafe'
                ? 'Cover Open Warning'
                : visualState === 'stale'
                  ? 'Last Reported State'
                  : 'Responder Protocol'}
            </span>
          </div>
          <span
            className={[
              'font-mono text-[10px] font-semibold uppercase',
              visualState === 'unsafe'
                ? 'text-rose-300'
                : visualState === 'secure'
                  ? 'text-emerald-300'
                  : 'text-slate-blue',
            ].join(' ')}
          >
            {visualState === 'unsafe'
              ? 'Dispatch Active'
              : visualState === 'secure'
                ? 'Standby'
                : 'Telemetry Stale'}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-blue">
          {visualState === 'unsafe'
            ? 'Cover Open — magnetic reed switch broken. Immediate Ward 5 inspection required.'
            : visualState === 'secure'
              ? 'Protective cover closed and aligned; borewell opening secured.'
              : `No live reading within 30s. Last reported: ${
                  hasKnownCoverState
                    ? isCoverOpen
                      ? 'Cover Open'
                      : 'Cover Closed'
                    : 'Unavailable'
                }.`}
        </p>
      </div>

      {expanded && (
        <div className="mt-4 border-t border-slate-blue/15 pt-4">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-blue">
            Borewell Tamper Audit ({borewellAlerts.length})
          </h3>
          {borewellAlerts.length === 0 ? (
            <p className="mt-2 text-xs text-muted-blue">
              No tamper alerts recorded in the recent audit window.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {borewellAlerts.map((alert) => (
                <li
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-blue/15 bg-surface-1 px-3 py-2 text-xs"
                >
                  <span className="text-ice">{alert.message}</span>
                  <span className="tabular-telemetry font-mono text-[11px] text-slate-blue">
                    {formatRelativeTime(alert.ts)} · {formatISTDateTime(alert.ts)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  )
}

import {
  AlertTriangle,
  Clock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Siren,
} from 'lucide-react'
import type { Alert, NodeSummary } from '../types/telemetry'
import {
  formatISTDateTime,
  formatRelativeTime,
  statusBadgeClasses,
} from '../utils/formatters'

interface BorewellSafetyCardProps {
  node: NodeSummary | undefined
  recentAlerts?: Alert[]
  expanded?: boolean
}

type BorewellVisualState = 'safe' | 'warning' | 'unsafe'

function BorewellStatusRing({
  state,
  isOpen,
}: {
  state: BorewellVisualState
  isOpen: boolean
}) {
  const signalColor =
    state === 'unsafe'
      ? 'var(--color-crit)'
      : state === 'warning'
        ? 'var(--color-warn)'
        : 'var(--color-safe)'

  const ringBorderClass =
    state === 'unsafe'
      ? 'border-crit/50 bg-crit/10'
      : state === 'warning'
        ? 'border-warn/45 bg-warn/10'
        : 'border-safe/40 bg-safe/10'

  const labelText =
    state === 'unsafe'
      ? 'HATCH BREACH • UNSAFE'
      : state === 'warning'
        ? 'INSPECTION ADVISED'
        : 'COVER SEALED • SAFE'

  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-teal-core/15 bg-abyss/80 px-4 py-5">
      {/* Concentric Status Halo Ring */}
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span
          aria-hidden="true"
          className={[
            'absolute inset-0 rounded-full border-2 transition-colors duration-500 ease-noomo',
            state === 'unsafe'
              ? 'animate-signal-ping border-crit/60'
              : 'animate-ring-breathe border-dashed',
            state === 'warning' ? 'border-warn/50' : '',
            state === 'safe' ? 'border-safe/45' : '',
          ].join(' ')}
        />
        <span
          aria-hidden="true"
          className={[
            'absolute inset-2.5 rounded-full border transition-all duration-500 ease-noomo',
            ringBorderClass,
          ].join(' ')}
        />
        <div className="relative z-10 flex flex-col items-center justify-center text-center">
          {state === 'unsafe' ? (
            <ShieldAlert className="h-7 w-7 text-crit" aria-hidden="true" />
          ) : state === 'warning' ? (
            <AlertTriangle className="h-7 w-7 text-warn" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-7 w-7 text-safe" aria-hidden="true" />
          )}
          <span
            className="mt-1 font-mono text-[10px] font-bold tracking-[0.14em]"
            style={{ color: signalColor }}
          >
            {state === 'unsafe' ? 'UNSAFE' : state === 'warning' ? 'WARNING' : 'SECURE'}
          </span>
        </div>
      </div>

      {/* Compact Reed Switch Continuity Schematic */}
      <svg
        viewBox="0 0 280 54"
        className="mt-3 h-12 w-full max-w-[260px]"
        role="img"
        aria-label={
          isOpen
            ? 'Magnetic reed switch circuit broken: borewell cover open'
            : 'Magnetic reed switch circuit closed: borewell cover secure'
        }
      >
        <line x1="16" y1="22" x2="78" y2="22" stroke={signalColor} strokeWidth="2.2" />
        <line x1="202" y1="22" x2="264" y2="22" stroke={signalColor} strokeWidth="2.2" />
        <circle cx="16" cy="22" r="3.5" fill={signalColor} />
        <circle cx="264" cy="22" r="3.5" fill={signalColor} />
        <rect
          x="78"
          y="7"
          width="124"
          height="30"
          rx="15"
          fill="rgba(13, 22, 38, 0.85)"
          stroke="rgba(45, 212, 191, 0.35)"
          strokeWidth="1.2"
        />
        <line
          x1="82"
          y1="22"
          x2="146"
          y2={isOpen ? '14' : '21'}
          stroke={signalColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <line
          x1="198"
          y1="22"
          x2="134"
          y2={isOpen ? '30' : '23'}
          stroke={signalColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <text
          x="140"
          y="50"
          textAnchor="middle"
          fill={signalColor}
          fontSize="9.5"
          fontFamily="JetBrains Mono"
          fontWeight="600"
          letterSpacing="1.4"
        >
          {labelText}
        </text>
      </svg>
    </div>
  )
}

export function BorewellSafetyCard({
  node,
  recentAlerts = [],
  expanded = false,
}: BorewellSafetyCardProps) {
  const isOpen = node?.latest?.cover_open === true || node?.status === 'UNSAFE'
  const borewellAlerts = recentAlerts.filter((a) => a.node_id === 'BORE-01')
  const hasUnackedWarning = borewellAlerts.some(
    (a) => !a.acknowledged && a.severity === 'WARNING',
  )

  const visualState: BorewellVisualState = isOpen
    ? 'unsafe'
    : hasUnackedWarning
      ? 'warning'
      : 'safe'

  const statusLabel =
    visualState === 'unsafe'
      ? 'UNSAFE'
      : visualState === 'warning'
        ? 'WARNING'
        : 'SECURE'

  const lat = node?.latitude ?? 13.1352
  const lng = node?.longitude ?? 77.5691

  const accentLineClass =
    visualState === 'unsafe'
      ? 'from-transparent via-crit/95 to-transparent'
      : visualState === 'warning'
        ? 'from-transparent via-warn/85 to-transparent'
        : 'from-transparent via-safe/75 to-transparent'

  return (
    <article
      className={[
        'glass-panel flex flex-col justify-between overflow-hidden p-6',
        visualState === 'unsafe'
          ? 'border-crit shadow-crit-glow animate-crit-pulse'
          : visualState === 'warning'
            ? 'border-warn/45 shadow-warn-glow'
            : '',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className={`kpi-accent-line bg-gradient-to-r ${accentLineClass}`}
      />

      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={[
                'flex h-9 w-9 items-center justify-center rounded-lg border',
                visualState === 'unsafe'
                  ? 'border-crit/45 bg-crit/15 text-crit'
                  : visualState === 'warning'
                    ? 'border-warn/40 bg-warn/15 text-warn'
                    : 'border-safe/35 bg-safe/15 text-safe',
              ].join(' ')}
            >
              {visualState === 'unsafe' ? (
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              ) : visualState === 'warning' ? (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.025em] text-ice sm:text-lg">
                Borewell Safety
              </h2>
              <p className="font-mono text-[11px] text-muted-blue">
                {node?.name ?? 'Community Borewell #3'} • BORE-01
              </p>
            </div>
          </div>

          <span
            className={[
              'rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase',
              statusBadgeClasses(statusLabel),
            ].join(' ')}
          >
            {statusLabel}
          </span>
        </div>

        <div className="mt-5">
          <BorewellStatusRing state={visualState} isOpen={isOpen} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-teal-core/15 bg-surface-1/75 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-blue">
              <MapPin className="h-3 w-3 text-cyan-glow" aria-hidden="true" />
              <span>GPS Coordinates</span>
            </div>
            <p className="tabular-telemetry mt-1 font-mono text-xs font-medium text-ice">
              {lat.toFixed(4)}° N, {lng.toFixed(4)}° E
            </p>
          </div>

          <div className="rounded-xl border border-teal-core/15 bg-surface-1/75 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-blue">
              <Clock className="h-3 w-3 text-cyan-glow" aria-hidden="true" />
              <span>Last Verified</span>
            </div>
            <p className="tabular-telemetry mt-1 font-mono text-xs font-medium text-ice">
              {node?.last_seen ? formatISTDateTime(node.last_seen) : 'Awaiting sync...'}
            </p>
          </div>
        </div>
      </div>

      <div
        className={[
          'mt-4 rounded-xl border p-3.5',
          visualState === 'unsafe'
            ? 'border-crit/40 bg-crit/12'
            : visualState === 'warning'
              ? 'border-warn/35 bg-warn/12'
              : 'border-safe/25 bg-safe/10',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Siren
              className={[
                'h-4 w-4 shrink-0',
                visualState === 'unsafe'
                  ? 'text-crit'
                  : visualState === 'warning'
                    ? 'text-warn'
                    : 'text-safe',
              ].join(' ')}
              aria-hidden="true"
            />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-blue">
              Responder Protocol
            </span>
          </div>
          <span
            className={[
              'font-mono text-[10px] font-semibold uppercase',
              visualState === 'unsafe'
                ? 'text-crit'
                : visualState === 'warning'
                  ? 'text-warn'
                  : 'text-safe',
            ].join(' ')}
          >
            {visualState === 'unsafe'
              ? 'DISPATCH ACTIVE'
              : visualState === 'warning'
                ? 'CHECK QUEUED'
                : 'STANDBY'}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-blue">
          {visualState === 'unsafe'
            ? 'Immediate Ward 5 inspection required — physical borewell cap open & contamination risk active.'
            : 'Physical cover magnet aligned; borewell water column sealed and protected.'}
        </p>
      </div>

      {expanded && (
        <div className="mt-5 border-t border-teal-core/15 pt-5">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-blue">
            Recent Borewell Tamper Audit ({borewellAlerts.length})
          </h3>
          {borewellAlerts.length === 0 ? (
            <p className="mt-2 text-xs text-muted-blue">
              No tamper alerts recorded in the recent audit window.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {borewellAlerts.map((alert) => (
                <li
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-core/15 bg-surface-1/65 px-3.5 py-2.5 text-xs"
                >
                  <span className="text-ice">{alert.message}</span>
                  <span className="tabular-telemetry font-mono text-[11px] text-muted-blue">
                    {formatRelativeTime(alert.ts)} • {formatISTDateTime(alert.ts)}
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

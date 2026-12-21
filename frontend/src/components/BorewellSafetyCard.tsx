import { Clock, MapPin, ShieldAlert, ShieldCheck, Siren } from 'lucide-react'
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

function ReedSwitchSchematic({ isOpen }: { isOpen: boolean }) {
  const signalColor = isOpen ? 'var(--color-crit)' : 'var(--color-safe)'

  return (
    <div className="relative flex items-center justify-center overflow-hidden rounded-xl border border-electric/15 bg-abyss/80 px-4 py-5">
      {isOpen && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-28 w-28 animate-signal-ping rounded-full border border-crit/50 bg-crit/10"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-40 w-40 animate-crit-pulse rounded-full border border-crit/25"
          />
        </>
      )}

      <svg
        viewBox="0 0 300 132"
        className="relative z-10 h-32 w-full max-w-[300px]"
        role="img"
        aria-label={
          isOpen
            ? 'Magnetic reed switch circuit broken: borewell cover open'
            : 'Magnetic reed switch circuit closed: borewell cover secure'
        }
      >
        <defs>
          <linearGradient id="reed-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--bg-surface-1)" stopOpacity="0.55" />
          </linearGradient>
          <filter id="signal-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g
          style={{
            transform: isOpen ? 'translateY(-14px)' : 'translateY(0px)',
            transition: 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <rect
            x="108"
            y="18"
            width="84"
            height="22"
            rx="6"
            fill="var(--bg-surface-2)"
            stroke={isOpen ? 'var(--color-crit)' : 'var(--brand-accent)'}
            strokeWidth="1.4"
          />
          <line
            x1="150"
            y1="18"
            x2="150"
            y2="40"
            stroke="rgba(56, 189, 248, 0.3)"
            strokeWidth="1"
          />
          <text
            x="129"
            y="33"
            textAnchor="middle"
            fill="var(--brand-accent)"
            fontSize="10"
            fontFamily="JetBrains Mono"
            fontWeight="600"
          >
            N
          </text>
          <text
            x="171"
            y="33"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="10"
            fontFamily="JetBrains Mono"
            fontWeight="600"
          >
            S
          </text>
        </g>

        {!isOpen && (
          <path
            d="M126 42 C136 53, 164 53, 174 42"
            fill="none"
            stroke="rgba(56, 189, 248, 0.45)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        )}

        <line
          x1="22"
          y1="78"
          x2="82"
          y2="78"
          stroke={signalColor}
          strokeWidth="2.2"
          filter="url(#signal-glow)"
        />
        <line
          x1="218"
          y1="78"
          x2="278"
          y2="78"
          stroke={signalColor}
          strokeWidth="2.2"
          filter="url(#signal-glow)"
        />

        <circle cx="22" cy="78" r="4" fill={signalColor} />
        <circle cx="278" cy="78" r="4" fill={signalColor} />

        <rect
          x="82"
          y="58"
          width="136"
          height="40"
          rx="20"
          fill="url(#reed-glass)"
          stroke="rgba(56, 189, 248, 0.35)"
          strokeWidth="1.4"
        />

        <line
          x1="84"
          y1="78"
          x2="156"
          y2={isOpen ? '68' : '76.5'}
          stroke={signalColor}
          strokeWidth="2.6"
          strokeLinecap="round"
          filter="url(#signal-glow)"
        />
        <line
          x1="216"
          y1="78"
          x2="144"
          y2={isOpen ? '88' : '79.5'}
          stroke={signalColor}
          strokeWidth="2.6"
          strokeLinecap="round"
          filter="url(#signal-glow)"
        />

        {isOpen && (
          <circle
            cx="150"
            cy="78"
            r="6"
            fill="none"
            stroke="var(--color-crit)"
            strokeWidth="1.4"
            strokeDasharray="2 2"
          />
        )}

        <text
          x="150"
          y="119"
          textAnchor="middle"
          fill={signalColor}
          fontSize="10"
          fontFamily="JetBrains Mono"
          fontWeight="600"
          letterSpacing="1.6"
        >
          {isOpen ? 'CIRCUIT BROKEN • UNSAFE' : 'CIRCUIT CLOSED • SECURE'}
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
  const statusLabel = isOpen ? 'UNSAFE' : 'SECURE'
  const lat = node?.latitude ?? 13.1352
  const lng = node?.longitude ?? 77.5691
  const borewellAlerts = recentAlerts.filter((a) => a.node_id === 'BORE-01')

  return (
    <article
      className={[
        'glass-panel flex flex-col justify-between p-6',
        isOpen ? 'border-crit shadow-crit-glow animate-crit-pulse' : 'border-safe/25',
      ].join(' ')}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={[
                'flex h-9 w-9 items-center justify-center rounded-lg border',
                isOpen
                  ? 'border-crit/45 bg-crit/15 text-crit'
                  : 'border-safe/30 bg-safe/12 text-safe',
              ].join(' ')}
            >
              {isOpen ? (
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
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
          <ReedSwitchSchematic isOpen={isOpen} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-electric/10 bg-surface-2/60 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-blue">
              <MapPin className="h-3 w-3 text-electric" aria-hidden="true" />
              <span>GPS Coordinates</span>
            </div>
            <p className="tabular-telemetry mt-1 font-mono text-xs font-medium text-ice">
              {lat.toFixed(4)}° N, {lng.toFixed(4)}° E
            </p>
          </div>

          <div className="rounded-xl border border-electric/10 bg-surface-2/60 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-blue">
              <Clock className="h-3 w-3 text-electric" aria-hidden="true" />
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
          isOpen
            ? 'border-crit/40 bg-crit/12'
            : 'border-safe/25 bg-safe/10',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Siren
              className={[
                'h-4 w-4 shrink-0',
                isOpen ? 'text-crit' : 'text-safe',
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
              isOpen ? 'text-crit' : 'text-safe',
            ].join(' ')}
          >
            {isOpen ? 'DISPATCH ACTIVE' : 'STANDBY'}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-blue">
          {isOpen
            ? 'Immediate Ward 5 field inspection required — physical borewell cap open.'
            : 'Physical cover magnet aligned; zero unauthorized access detected.'}
        </p>
      </div>

      {expanded && (
        <div className="mt-5 border-t border-electric/15 pt-5">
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
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-electric/12 bg-surface-2/50 px-3.5 py-2.5 text-xs"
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

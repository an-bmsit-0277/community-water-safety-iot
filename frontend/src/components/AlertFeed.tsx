import { useMemo, useState } from 'react'
import { BellRing, Check, CheckCircle2, Loader2 } from 'lucide-react'
import type { Alert } from '../types/telemetry'
import {
  formatISTDateTime,
  formatRelativeTime,
  statusBadgeClasses,
} from '../utils/formatters'

interface AlertFeedProps {
  activeAlerts: Alert[]
  recentAlerts: Alert[]
  onAcknowledge: (alertId: number) => Promise<Alert>
  expanded?: boolean
}

type AlertFilterTab = 'all' | 'active' | 'acknowledged'

export function AlertFeed({
  activeAlerts,
  recentAlerts,
  onAcknowledge,
  expanded = false,
}: AlertFeedProps) {
  const [filterTab, setFilterTab] = useState<AlertFilterTab>('all')
  const [ackingId, setAckingId] = useState<number | null>(null)
  const [ackError, setAckError] = useState<string | null>(null)

  const acknowledgedAlerts = useMemo(
    () => recentAlerts.filter((a) => a.acknowledged),
    [recentAlerts],
  )

  const displayedAlerts = useMemo(() => {
    if (filterTab === 'active') return activeAlerts
    if (filterTab === 'acknowledged') return acknowledgedAlerts
    return recentAlerts
  }, [filterTab, activeAlerts, acknowledgedAlerts, recentAlerts])

  const handleAck = async (alertId: number) => {
    setAckingId(alertId)
    setAckError(null)
    try {
      await onAcknowledge(alertId)
    } catch (err) {
      setAckError(
        err instanceof Error ? err.message : 'Failed to acknowledge alert.',
      )
    } finally {
      setAckingId(null)
    }
  }

  return (
    <article
      className={[
        'glass-panel flex flex-col justify-between p-5',
        activeAlerts.length > 0 ? 'border-crit/35' : '',
      ].join(' ')}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={[
                'flex h-8 w-8 items-center justify-center rounded-lg border',
                activeAlerts.length > 0
                  ? 'border-crit/40 bg-crit/12 text-crit'
                  : 'border-slate-blue/15 bg-surface-3 text-cyan-glow',
              ].join(' ')}
            >
              <BellRing className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-ice">
                Alert Feed
              </h2>
              <p className="font-mono text-[11px] text-slate-blue">
                Deduplicated breach &amp; audit stream
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Alert filter"
            className="inline-flex rounded-lg border border-slate-blue/15 bg-surface-1 p-0.5"
          >
            {(
              [
                { id: 'all', label: `All (${recentAlerts.length})` },
                { id: 'active', label: `Active (${activeAlerts.length})` },
                {
                  id: 'acknowledged',
                  label: `Acked (${acknowledgedAlerts.length})`,
                },
              ] as const
            ).map((tab) => {
              const selected = filterTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilterTab(tab.id)}
                  className={[
                    'rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all duration-150 ease-noomo',
                    selected
                      ? 'bg-surface-3 text-cyan-glow'
                      : 'text-slate-blue hover:text-ice',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {ackError && (
          <div className="mt-3 rounded-lg border border-crit/35 bg-crit/10 px-3 py-2 font-mono text-xs text-rose-300">
            {ackError}
          </div>
        )}

        <div
          className={[
            'mt-3.5 space-y-2 overflow-y-auto pr-1',
            expanded ? 'max-h-[540px]' : 'max-h-[310px]',
          ].join(' ')}
        >
          {displayedAlerts.length === 0 ? (
            <div className="flex min-h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-blue/20 bg-surface-1/60 p-6 text-center">
              <CheckCircle2
                className="h-7 w-7 text-safe"
                aria-hidden="true"
              />
              <p className="mt-2.5 font-display text-sm font-semibold text-ice">
                {filterTab === 'active'
                  ? 'No Active Unacknowledged Alerts'
                  : filterTab === 'acknowledged'
                    ? 'No Acknowledged Alerts Yet'
                    : 'Alert Feed Clear'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-blue">
                All Ward 5 storm-drain and borewell sensors are within safe
                operating thresholds.
              </p>
            </div>
          ) : (
            displayedAlerts.map((alert, index) => {
              const isBusy = ackingId === alert.id
              const accentBorder = alert.acknowledged
                ? 'border-l-safe/50'
                : alert.severity === 'CRITICAL'
                  ? 'border-l-crit'
                  : 'border-l-warn'

              return (
                <div
                  key={alert.id}
                  style={{ animationDelay: `${Math.min(index, 5) * 35}ms` }}
                  className={[
                    'animate-alert-slide-in rounded-xl border border-l-[3px] p-3 transition-colors duration-150 ease-noomo',
                    accentBorder,
                    alert.acknowledged
                      ? 'border-slate-blue/12 bg-surface-1/70 hover:border-slate-blue/25'
                      : 'border-slate-blue/20 bg-surface-1 hover:border-slate-blue/35',
                  ].join(' ')}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={[
                          'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
                          statusBadgeClasses(alert.severity),
                        ].join(' ')}
                      >
                        {alert.severity}
                      </span>
                      <span className="rounded-md border border-slate-blue/20 bg-surface-2 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-glow">
                        {alert.node_id}
                      </span>
                      <span className="font-mono text-[11px] text-muted-blue">
                        {alert.kind}
                      </span>
                    </div>

                    {alert.acknowledged ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-safe/25 bg-safe/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        ACKED
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAck(alert.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-glow/35 bg-surface-3 px-2.5 py-1 font-mono text-[11px] font-semibold text-ice transition-all duration-150 ease-noomo hover:border-cyan-glow hover:bg-cyan-glow hover:text-abyss active:scale-[0.98] disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2
                            className="h-3 w-3 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>Acknowledge</span>
                      </button>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-ice/95 sm:text-[13px]">
                    {alert.message}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-blue">
                    <span className="tabular-telemetry">
                      {formatRelativeTime(alert.ts)} · {formatISTDateTime(alert.ts)}
                    </span>
                    {alert.acked_at && (
                      <span className="tabular-telemetry text-slate-blue">
                        Acked {formatISTDateTime(alert.acked_at)}
                      </span>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </article>
  )
}

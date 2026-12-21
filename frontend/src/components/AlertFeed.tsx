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
    <article className="glass-panel flex flex-col justify-between p-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-electric/25 bg-cobalt/15 text-electric">
              <BellRing className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.025em] text-ice sm:text-lg">
                Alert Feed
              </h2>
              <p className="font-mono text-[11px] text-muted-blue">
                DEDUPLICATED THRESHOLD BREACH STREAM
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Alert filter"
            className="inline-flex rounded-lg border border-electric/15 bg-surface-2/75 p-1"
          >
            {(
              [
                { id: 'all', label: `All (${recentAlerts.length})` },
                { id: 'active', label: `Active (${activeAlerts.length})` },
                {
                  id: 'acknowledged',
                  label: `Acknowledged (${acknowledgedAlerts.length})`,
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
                    'rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-all duration-300 ease-noomo',
                    selected
                      ? 'bg-cobalt text-ice shadow-electric-glow'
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
          <div className="mt-3 rounded-lg border border-crit/35 bg-crit/12 px-3 py-2 font-mono text-xs text-red-300">
            {ackError}
          </div>
        )}

        <div
          className={[
            'mt-4 space-y-2.5 overflow-y-auto pr-1',
            expanded ? 'max-h-[560px]' : 'max-h-[340px]',
          ].join(' ')}
        >
          {displayedAlerts.length === 0 ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-electric/15 bg-surface-2/35 p-6 text-center">
              <CheckCircle2
                className="h-8 w-8 text-safe/80"
                aria-hidden="true"
              />
              <p className="mt-3 font-display text-sm font-semibold text-ice">
                {filterTab === 'active'
                  ? 'No Active Unacknowledged Alerts'
                  : filterTab === 'acknowledged'
                    ? 'No Acknowledged Alerts Yet'
                    : 'Alert Feed Clear'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-blue">
                All Ward 5 storm-drain and borewell sensors are operating within
                safe parameters.
              </p>
            </div>
          ) : (
            displayedAlerts.map((alert) => {
              const isBusy = ackingId === alert.id
              return (
                <div
                  key={alert.id}
                  className={[
                    'rounded-xl border p-3.5 transition-all duration-300 ease-noomo',
                    alert.acknowledged
                      ? 'border-electric/10 bg-surface-2/45'
                      : 'border-electric/25 bg-surface-2/80 hover:border-electric/45',
                  ].join(' ')}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={[
                          'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
                          statusBadgeClasses(alert.severity),
                        ].join(' ')}
                      >
                        {alert.severity}
                      </span>
                      <span className="rounded-md border border-electric/20 bg-surface-1/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-electric">
                        {alert.node_id}
                      </span>
                      <span className="font-mono text-[10px] text-muted-blue">
                        {alert.kind}
                      </span>
                    </div>

                    {alert.acknowledged ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-safe/25 bg-safe/10 px-2.5 py-0.5 font-mono text-[10px] text-safe">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        ACKED
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAck(alert.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-electric/35 bg-cobalt/90 px-3 py-1 font-mono text-[11px] font-semibold text-ice transition-all duration-300 ease-noomo hover:bg-cobalt disabled:opacity-60"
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

                  <p className="mt-2 text-xs leading-relaxed text-ice/95 sm:text-sm">
                    {alert.message}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-muted-blue">
                    <span className="tabular-telemetry">
                      {formatRelativeTime(alert.ts)} • {formatISTDateTime(alert.ts)}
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

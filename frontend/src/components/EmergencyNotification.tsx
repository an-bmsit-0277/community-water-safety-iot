import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react'
import type { EmergencyIncident } from '../utils/emergencyDetector'
import { formatISTDateTime } from '../utils/formatters'

interface EmergencyNotificationProps {
  incidents: ReadonlyArray<EmergencyIncident>
  ackingKey: string | null
  ackErrorByKey: Record<string, string>
  onAcknowledge: (incident: EmergencyIncident) => Promise<void>
  onDismiss: (incidentKey: string) => void
  onViewLocation: (nodeId: string) => void
}

export function EmergencyNotification({
  incidents,
  ackingKey,
  ackErrorByKey,
  onAcknowledge,
  onDismiss,
  onViewLocation,
}: EmergencyNotificationProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const currentIncident =
    incidents.find((item) => item.incidentKey === selectedKey) ??
    incidents[0] ??
    null

  useEffect(() => {
    if (!currentIncident) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss(currentIncident.incidentKey)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentIncident, onDismiss])

  if (!currentIncident) return null

  const isBorewell = currentIncident.category === 'borewell_breach'
  const isAcking = ackingKey === currentIncident.incidentKey
  const ackError = ackErrorByKey[currentIncident.incidentKey]

  return (
    <aside
      role="alertdialog"
      aria-live="assertive"
      aria-label={currentIncident.heading}
      className="fixed right-4 bottom-4 z-50 w-[calc(100vw-2rem)] max-w-[430px] animate-alert-slide-in"
    >
      <div className="animate-crit-pulse overflow-hidden rounded-2xl border border-crit/55 bg-[#160B10]/95 shadow-crit-glow backdrop-blur-md">
        {/* Top Accent Bar */}
        <div className="h-1 w-full bg-crit" aria-hidden="true" />

        {/* Simultaneous Incidents Queue Bar */}
        {incidents.length > 1 && (
          <div className="flex items-center justify-between gap-2 border-b border-crit/25 bg-crit/10 px-4 py-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-rose-200">
              {incidents.length} Active Emergencies
            </span>
            <div className="flex items-center gap-1.5">
              {incidents.map((item) => {
                const active = item.incidentKey === currentIncident.incidentKey
                return (
                  <button
                    key={item.incidentKey}
                    type="button"
                    onClick={() => setSelectedKey(item.incidentKey)}
                    className={[
                      'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors duration-150',
                      active
                        ? 'border-crit/60 bg-crit/25 text-ice'
                        : 'border-crit/25 bg-surface-1/60 text-rose-200/80 hover:text-ice',
                    ].join(' ')}
                  >
                    {item.nodeId}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="p-4">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-crit/45 bg-crit/15 text-crit">
                {isBorewell ? (
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Siren className="h-4 w-4" aria-hidden="true" />
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-semibold leading-tight tracking-[-0.015em] text-ice">
                    {currentIncident.heading}
                  </h2>
                  <span className="rounded-md border border-crit/50 bg-crit/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-rose-200">
                    {currentIncident.severityLabel}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-rose-200/85">
                  {currentIncident.nodeId} · {currentIncident.location}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(currentIncident.incidentKey)}
              aria-label="Dismiss emergency notification without acknowledging"
              title="Dismiss notification (does not acknowledge alert)"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-crit/25 bg-surface-1/60 text-rose-200/80 transition-colors duration-150 hover:border-crit/50 hover:text-ice"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Telemetry Reading & Detection Time */}
          <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-crit/25 bg-abyss/70 p-3 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-rose-300/75">
                Sensor Reading
              </p>
              <p className="tabular-telemetry mt-0.5 font-mono text-xs font-semibold text-ice">
                {currentIncident.sensorReading}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.05em] text-rose-300/75">
                <Clock className="h-3 w-3" aria-hidden="true" />
                Detected (IST)
              </p>
              <p className="tabular-telemetry mt-0.5 font-mono text-xs font-medium text-ice">
                {formatISTDateTime(currentIncident.detectedAt)}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="tabular-telemetry font-mono text-[10px] text-slate-blue">
                Coordinates: {currentIncident.latitude.toFixed(4)}°N,{' '}
                {currentIncident.longitude.toFixed(4)}°E
              </p>
            </div>
          </div>

          {/* Recommended Immediate Action */}
          <div className="mt-2.5 rounded-xl border border-crit/20 bg-crit/[0.08] px-3 py-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-rose-300">
              Recommended Immediate Action
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-ice/90">
              {currentIncident.recommendedAction}
            </p>
          </div>

          {/* Acknowledgement Error Feedback */}
          {ackError && (
            <div
              role="alert"
              className="mt-2.5 flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/12 px-2.5 py-2 text-xs text-amber-200"
            >
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn"
                aria-hidden="true"
              />
              <span>{ackError}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isAcking || currentIncident.alertId === null}
              onClick={() => void onAcknowledge(currentIncident)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-crit/60 bg-crit px-3 py-2 text-xs font-semibold text-ice transition-all duration-150 hover:bg-crit/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isAcking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isAcking ? 'Acknowledging…' : 'Acknowledge Alert'}</span>
            </button>

            <button
              type="button"
              onClick={() => onViewLocation(currentIncident.nodeId)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-blue/30 bg-surface-2 px-3 py-2 text-xs font-medium text-ice transition-colors duration-150 hover:border-cyan-glow/45 hover:text-cyan-glow active:scale-[0.98]"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View Location</span>
            </button>

            <button
              type="button"
              onClick={() => onDismiss(currentIncident.incidentKey)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-blue/20 bg-surface-1 px-2.5 py-2 text-xs font-medium text-slate-blue transition-colors duration-150 hover:border-slate-blue/40 hover:text-ice"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}

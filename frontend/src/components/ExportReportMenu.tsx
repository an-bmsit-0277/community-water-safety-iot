import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileWarning,
  X,
} from 'lucide-react'
import type { Alert, TelemetryPoint, TimeWindowId } from '../types/telemetry'
import {
  buildDrainageTelemetryCsv,
  buildIncidentHistoryCsv,
  downloadCsvFile,
  filterDrainageTelemetryByWindow,
  mergeLoadedAlerts,
} from '../utils/exportCsv'

interface ExportReportMenuProps {
  drainTelemetry: TelemetryPoint[]
  timeWindow: TimeWindowId
  activeAlerts: Alert[]
  recentAlerts: Alert[]
}

interface ExportToast {
  title: string
  detail: string
}

export function ExportReportMenu({
  drainTelemetry,
  timeWindow,
  activeAlerts,
  recentAlerts,
}: ExportReportMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [toast, setToast] = useState<ExportToast | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const filteredTelemetryCount = useMemo(
    () => filterDrainageTelemetryByWindow(drainTelemetry, timeWindow).length,
    [drainTelemetry, timeWindow],
  )
  const loadedIncidentsCount = useMemo(
    () => mergeLoadedAlerts(activeAlerts, recentAlerts).length,
    [activeAlerts, recentAlerts],
  )

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => {
      setToast(null)
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const handleExportTelemetry = () => {
    const payload = buildDrainageTelemetryCsv(drainTelemetry, timeWindow)
    if (payload.recordCount === 0) {
      setToast({
        title: 'No drainage telemetry loaded',
        detail: `No readings available in the ${timeWindow.toUpperCase()} window to export.`,
      })
      setIsOpen(false)
      return
    }

    downloadCsvFile(payload.csv, payload.filename)
    setToast({
      title: `Exported ${payload.recordCount} drainage ${payload.recordCount === 1 ? 'reading' : 'readings'}`,
      detail: `${payload.filename} · ${payload.rangeLabel}`,
    })
    setIsOpen(false)
  }

  const handleExportIncidents = () => {
    const payload = buildIncidentHistoryCsv(activeAlerts, recentAlerts)
    if (payload.recordCount === 0) {
      setToast({
        title: 'No incident history loaded',
        detail: 'No alert records are currently available in this view.',
      })
      setIsOpen(false)
      return
    }

    downloadCsvFile(payload.csv, payload.filename)
    setToast({
      title: `Exported ${payload.recordCount} incident ${payload.recordCount === 1 ? 'record' : 'records'}`,
      detail: `${payload.filename} · Loaded dashboard alerts`,
    })
    setIsOpen(false)
  }

  return (
    <>
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-label="Export CSV report"
          title="Export Report (CSV)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-blue/20 bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-slate-blue transition-all duration-150 hover:border-slate-blue/40 hover:bg-surface-3 hover:text-ice active:scale-[0.98]"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-cyan-glow" aria-hidden="true" />
          <span className="hidden lg:inline">Export Report</span>
          <ChevronDown
            className={[
              'h-3 w-3 shrink-0 transition-transform duration-150',
              isOpen ? 'rotate-180' : '',
            ].join(' ')}
            aria-hidden="true"
          />
        </button>

        {isOpen && (
          <div
            role="menu"
            aria-label="CSV export options"
            className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-slate-blue/25 bg-surface-2 p-1.5 shadow-drawer backdrop-blur-md"
          >
            <div className="px-2.5 py-1.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-blue">
                CSV Report Export
              </p>
            </div>

            <button
              type="button"
              role="menuitem"
              disabled={filteredTelemetryCount === 0}
              onClick={handleExportTelemetry}
              className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet
                className="mt-0.5 h-4 w-4 shrink-0 text-cyan-glow"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ice">
                    Export Drainage Telemetry
                  </span>
                  <span className="tabular-telemetry rounded bg-surface-1 px-1.5 py-0.5 font-mono text-[10px] text-cyan-glow">
                    {filteredTelemetryCount}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-slate-blue">
                  {filteredTelemetryCount > 0
                    ? `${filteredTelemetryCount} loaded rows · ${timeWindow.toUpperCase()} window`
                    : `No readings in ${timeWindow.toUpperCase()} window`}
                </p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={loadedIncidentsCount === 0}
              onClick={handleExportIncidents}
              className="mt-0.5 flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileWarning
                className="mt-0.5 h-4 w-4 shrink-0 text-warn"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ice">
                    Export Incident History
                  </span>
                  <span className="tabular-telemetry rounded bg-surface-1 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                    {loadedIncidentsCount}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-slate-blue">
                  {loadedIncidentsCount > 0
                    ? `${loadedIncidentsCount} loaded alert records`
                    : 'No alert records loaded'}
                </p>
              </div>
            </button>

            <p className="mt-1.5 border-t border-slate-blue/15 px-2.5 pt-2 pb-1 text-[10px] leading-relaxed text-muted-blue">
              Exports currently loaded dashboard records only; does not represent complete database history.
            </p>
          </div>
        )}
      </div>

      {/* Download Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-50 flex max-w-md items-start gap-2.5 rounded-xl border border-safe/35 bg-surface-2/95 px-3.5 py-3 shadow-glass-inner backdrop-blur-md animate-alert-slide-in"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-safe"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-ice">{toast.title}</p>
            <p className="mt-0.5 break-all font-mono text-[10px] text-slate-blue">
              {toast.detail}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss export notification"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-blue transition-colors hover:bg-surface-3 hover:text-ice"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  )
}

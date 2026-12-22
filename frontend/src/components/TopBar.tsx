import { useState } from 'react'
import { Cpu, Menu, RefreshCw, Volume2, VolumeX } from 'lucide-react'
import { POLL_INTERVAL_MS } from '../hooks/useDashboardData'
import type {
  Alert,
  ConnectionState,
  TelemetryPoint,
  TimeWindowId,
} from '../types/telemetry'
import { getTimestampFreshness } from '../utils/freshness'
import { ExportReportMenu } from './ExportReportMenu'

interface TopBarProps {
  title: string
  subtitle: string
  connectionState: ConnectionState
  lastUpdated: Date | null
  nowMs: number
  isSimulatorOpen: boolean
  soundEnabled: boolean
  drainTelemetry: TelemetryPoint[]
  timeWindow: TimeWindowId
  activeAlerts: Alert[]
  recentAlerts: Alert[]
  onToggleSound: () => void
  onToggleSimulator: () => void
  onOpenMobileMenu: () => void
  onRefreshNow: () => Promise<void>
}

function formatISTClock(nowMs: number): string {
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(nowMs))
  return `${formatted} IST`
}

export function TopBar({
  title,
  subtitle,
  connectionState,
  lastUpdated,
  nowMs,
  isSimulatorOpen,
  soundEnabled,
  drainTelemetry,
  timeWindow,
  activeAlerts,
  recentAlerts,
  onToggleSound,
  onToggleSimulator,
  onOpenMobileMenu,
  onRefreshNow,
}: TopBarProps) {
  const [refreshing, setRefreshing] = useState(false)
  const isConnected = connectionState === 'connected'
  const pollSec = Math.round(POLL_INTERVAL_MS / 1000)
  const apiRefresh = getTimestampFreshness(
    lastUpdated ? lastUpdated.toISOString() : null,
    nowMs,
  )

  const handleManualRefresh = async () => {
    setRefreshing(true)
    try {
      await onRefreshNow()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-blue/15 bg-surface-1/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-blue/20 bg-surface-2 text-slate-blue transition-colors duration-150 hover:border-slate-blue/40 hover:text-ice lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-semibold leading-tight tracking-[-0.02em] text-ice sm:text-xl">
              {title}
            </h1>
            <p className="hidden truncate text-xs text-slate-blue md:block">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            title={
              isConnected
                ? `Backend REST API connected · Last refresh: ${apiRefresh.relativeText} · Polling every ${pollSec}s`
                : `Backend REST API unreachable · Retrying every ${pollSec}s`
            }
            className={[
              'tabular-telemetry inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium',
              isConnected
                ? 'border-safe/30 bg-safe/10 text-emerald-300'
                : 'border-warn/35 bg-warn/10 text-amber-300',
            ].join(' ')}
          >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {isConnected && (
                <span className="absolute inline-flex h-full w-full animate-signal-ping rounded-full bg-safe" />
              )}
              <span
                className={[
                  'relative inline-flex h-2 w-2 rounded-full',
                  isConnected ? 'bg-safe' : 'bg-warn',
                ].join(' ')}
              />
            </span>
            <span>{isConnected ? 'API Connected' : 'Reconnecting'}</span>
            <span className="hidden opacity-40 sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden opacity-85 sm:inline">
              {lastUpdated ? apiRefresh.relativeText : `${pollSec}s`}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={
              soundEnabled
                ? 'Mute emergency alert sound'
                : 'Enable emergency alert sound'
            }
            title={
              soundEnabled
                ? 'Emergency alert sound enabled (click to mute)'
                : 'Enable Alert Sound (muted by default)'
            }
            className={[
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.98]',
              soundEnabled
                ? 'border-safe/35 bg-safe/10 text-emerald-300 hover:bg-safe/15'
                : 'border-slate-blue/20 bg-surface-2 text-slate-blue hover:border-slate-blue/40 hover:bg-surface-3 hover:text-ice',
            ].join(' ')}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden md:inline">
              {soundEnabled ? 'Alert Sound On' : 'Enable Alert Sound'}
            </span>
          </button>

          <ExportReportMenu
            drainTelemetry={drainTelemetry}
            timeWindow={timeWindow}
            activeAlerts={activeAlerts}
            recentAlerts={recentAlerts}
          />

          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            aria-label="Refresh telemetry immediately"
            title={`Refresh API now (auto-polls every ${pollSec}s)`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-blue/20 bg-surface-2 text-slate-blue transition-all duration-150 hover:border-slate-blue/40 hover:bg-surface-3 hover:text-ice active:scale-95"
          >
            <RefreshCw
              className={['h-3.5 w-3.5', refreshing ? 'animate-spin' : ''].join(' ')}
              aria-hidden="true"
            />
          </button>

          <time
            dateTime={new Date(nowMs).toISOString()}
            className="tabular-telemetry hidden rounded-lg border border-slate-blue/15 bg-surface-2 px-3 py-1.5 font-mono text-xs font-medium text-ice sm:inline-block"
          >
            {formatISTClock(nowMs)}
          </time>

          <button
            type="button"
            onClick={onToggleSimulator}
            aria-expanded={isSimulatorOpen}
            aria-controls="esp32-simulator-drawer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-glow/40 bg-cyan-glow px-3 py-1.5 text-xs font-semibold text-abyss transition-all duration-150 ease-noomo hover:bg-cyan-glow/90 active:scale-[0.98] sm:px-3.5 sm:text-[13px]"
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simulator</span>
          </button>
        </div>
      </div>
    </header>
  )
}

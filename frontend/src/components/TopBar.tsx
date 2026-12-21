import { useEffect, useState } from 'react'
import { Cpu, Menu, RefreshCw } from 'lucide-react'
import type { ConnectionState } from '../types/telemetry'

interface TopBarProps {
  title: string
  subtitle: string
  connectionState: ConnectionState
  isSimulatorOpen: boolean
  onToggleSimulator: () => void
  onOpenMobileMenu: () => void
  onRefreshNow: () => Promise<void>
}

function formatISTClock(date: Date): string {
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
  return `${formatted} IST`
}

export function TopBar({
  title,
  subtitle,
  connectionState,
  isSimulatorOpen,
  onToggleSimulator,
  onOpenMobileMenu,
  onRefreshNow,
}: TopBarProps) {
  const [now, setNow] = useState<Date>(() => new Date())
  const [refreshing, setRefreshing] = useState(false)
  const isConnected = connectionState === 'connected'

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date())
    }, 1000)

    return () => window.clearInterval(timer)
  }, [])

  const handleManualRefresh = async () => {
    setRefreshing(true)
    try {
      await onRefreshNow()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-electric/15 bg-surface-1/70 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-electric/20 bg-surface-2/80 text-slate-blue transition-colors duration-300 ease-noomo hover:border-electric/45 hover:text-ice lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div>
            <h1 className="font-display text-xl font-semibold leading-tight tracking-[-0.025em] text-ice sm:text-2xl">
              {title}
            </h1>
            <p className="hidden text-xs text-slate-blue sm:block">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div
            className={[
              'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium',
              isConnected
                ? 'border-safe/30 bg-safe/10 text-safe'
                : 'border-warn/35 bg-warn/12 text-warn',
            ].join(' ')}
          >
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span
                className={[
                  'absolute inline-flex h-full w-full animate-signal-ping rounded-full',
                  isConnected ? 'bg-safe' : 'bg-warn',
                ].join(' ')}
              />
              <span
                className={[
                  'relative inline-flex h-2 w-2 rounded-full',
                  isConnected ? 'bg-safe' : 'bg-warn',
                ].join(' ')}
              />
            </span>
            <span>{isConnected ? 'API CONNECTED' : 'RECONNECTING'}</span>
            <span className="opacity-40" aria-hidden="true">
              •
            </span>
            <span className="opacity-80">POLLING 3s</span>
          </div>

          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            aria-label="Refresh telemetry immediately"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-electric/15 bg-surface-2/75 text-slate-blue transition-colors duration-300 ease-noomo hover:border-electric/45 hover:text-electric"
          >
            <RefreshCw
              className={['h-3.5 w-3.5', refreshing ? 'animate-spin' : ''].join(' ')}
              aria-hidden="true"
            />
          </button>

          <time
            dateTime={now.toISOString()}
            className="tabular-telemetry rounded-lg border border-electric/15 bg-surface-2/75 px-3 py-1.5 font-mono text-xs font-medium text-ice"
          >
            {formatISTClock(now)}
          </time>

          <button
            type="button"
            onClick={onToggleSimulator}
            aria-expanded={isSimulatorOpen}
            aria-controls="esp32-simulator-drawer"
            className="inline-flex items-center gap-2 rounded-lg border border-electric/40 bg-cobalt px-3.5 py-2 text-xs font-semibold tracking-wide text-ice shadow-electric-glow transition-all duration-300 ease-noomo hover:border-electric hover:bg-cobalt/90 active:scale-[0.98] sm:px-4 sm:text-sm"
          >
            <Cpu className="h-4 w-4 text-electric" aria-hidden="true" />
            <span>Simulate ESP32</span>
          </button>
        </div>
      </div>
    </header>
  )
}

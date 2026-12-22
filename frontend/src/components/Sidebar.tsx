import { Info, X } from 'lucide-react'
import { SIDEBAR_NAV_ITEMS } from '../constants/navigation'
import { POLL_INTERVAL_MS } from '../hooks/useDashboardData'
import type { ConnectionState, NavTabId, NodeSummary } from '../types/telemetry'
import {
  FRESHNESS_TOOLTIP,
  getNodeFreshness,
  getTimestampFreshness,
  hasRecentReading,
  type FreshnessTier,
} from '../utils/freshness'

interface SidebarProps {
  activeTab: NavTabId
  onSelectTab: (tab: NavTabId) => void
  onReturnToLanding: () => void
  isMobileOpen: boolean
  onCloseMobile: () => void
  nodes: NodeSummary[]
  connectionState: ConnectionState
  lastUpdated: Date | null
  nowMs: number
}

function JalRakshaEmblem() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="jr-shield-stroke"
          x1="4"
          y1="3"
          x2="32"
          y2="33"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--brand-accent)" />
          <stop offset="100%" stopColor="var(--brand-primary)" />
        </linearGradient>
      </defs>
      <path
        d="M18 3L30 7.8V17.4C30 24.9 24.9 30.8 18 33C11.1 30.8 6 24.9 6 17.4V7.8L18 3Z"
        fill="rgba(15, 25, 38, 0.92)"
        stroke="url(#jr-shield-stroke)"
        strokeWidth="1.5"
      />
      <path
        d="M18 10.5C18 10.5 13 16.4 13 20C13 22.8 15.2 25 18 25C20.8 25 23 22.8 23 20C23 16.4 18 10.5 18 10.5Z"
        stroke="var(--brand-accent)"
        strokeWidth="1.5"
        fill="rgba(34, 211, 238, 0.14)"
      />
    </svg>
  )
}

function tierDotClass(tier: FreshnessTier, isConnected: boolean): string {
  if (!isConnected) return 'bg-offline'
  if (tier === 'recent') return 'bg-safe'
  if (tier === 'delayed') return 'bg-warn'
  return 'bg-offline'
}

function tierTextClass(tier: FreshnessTier, isConnected: boolean): string {
  if (!isConnected) return 'text-slate-blue'
  if (tier === 'recent') return 'text-emerald-300'
  if (tier === 'delayed') return 'text-amber-300'
  return 'text-slate-blue'
}

export function Sidebar({
  activeTab,
  onSelectTab,
  onReturnToLanding,
  isMobileOpen,
  onCloseMobile,
  nodes,
  connectionState,
  lastUpdated,
  nowMs,
}: SidebarProps) {
  const isConnected = connectionState === 'connected'

  const handleSelect = (tab: NavTabId) => {
    onSelectTab(tab)
    onCloseMobile()
  }

  const drainNode = nodes.find((n) => n.id === 'DRAIN-01' || n.type === 'drainage')
  const boreNode = nodes.find((n) => n.id === 'BORE-01' || n.type === 'borewell')
  const drainFreshness = getNodeFreshness(drainNode, nowMs)
  const boreFreshness = getNodeFreshness(boreNode, nowMs)

  const totalCount = Math.max(nodes.length, 2)
  const reportingCount = isConnected
    ? nodes.filter((node) => hasRecentReading(node, nowMs)).length
    : 0
  const allStrictlyRecent =
    isConnected &&
    reportingCount === totalCount &&
    drainFreshness.tier === 'recent' &&
    boreFreshness.tier === 'recent'

  const apiRefresh = getTimestampFreshness(
    lastUpdated ? lastUpdated.toISOString() : null,
    nowMs,
  )
  const pollSec = Math.round(POLL_INTERVAL_MS / 1000)

  const sensorRows = [
    { id: 'DRAIN-01', freshness: drainFreshness },
    { id: 'BORE-01', freshness: boreFreshness },
  ]

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onCloseMobile}
        className={[
          'fixed inset-0 z-40 bg-abyss/80 backdrop-blur-sm transition-opacity duration-200 ease-noomo lg:hidden',
          isMobileOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0',
        ].join(' ')}
      />

      <aside
        aria-label="Primary Navigation"
        className={[
          'fixed inset-y-0 left-0 z-50 flex w-56 flex-col justify-between border-r border-slate-blue/15 bg-surface-1 px-3.5 py-4 transition-transform duration-300 ease-noomo lg:z-30 lg:translate-x-0',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        <div className="flex flex-col gap-6">
          {/* Brand Lockup */}
          <div className="flex items-center justify-between px-1.5">
            <button
              type="button"
              onClick={() => {
                onCloseMobile()
                onReturnToLanding()
              }}
              title="Return to Landing Page"
              className="group flex items-center gap-2.5 rounded-lg text-left transition-opacity duration-200 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-glow/50"
            >
              <JalRakshaEmblem />
              <div>
                <div className="font-display text-base font-semibold leading-none tracking-[-0.02em] text-ice transition-colors duration-200 group-hover:text-cyan-glow">
                  JalRaksha
                </div>
                <p className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-slate-blue">
                  Ward 5 · Yelahanka
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-blue/20 text-slate-blue transition-colors duration-150 hover:border-slate-blue/40 hover:bg-surface-2 hover:text-ice lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Navigation Links */}
          <div className="flex flex-col gap-1">
            <span className="px-2.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-blue">
              Monitoring
            </span>
            <nav className="flex flex-col gap-0.5">
              {SIDEBAR_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive = item.id === activeTab
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={[
                      'group relative flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-[13px] font-medium transition-all duration-150 ease-noomo active:scale-[0.99]',
                      isActive
                        ? 'border-slate-blue/25 bg-surface-3 text-ice'
                        : 'border-transparent text-slate-blue hover:bg-surface-2 hover:text-ice',
                    ].join(' ')}
                  >
                    <span
                      aria-hidden="true"
                      className={[
                        'absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-cyan-glow transition-all duration-200 ease-noomo',
                        isActive ? 'scale-y-100 opacity-100' : 'scale-y-50 opacity-0',
                      ].join(' ')}
                    />
                    <Icon
                      className={[
                        'h-4 w-4 shrink-0 transition-colors duration-150',
                        isActive
                          ? 'text-cyan-glow'
                          : 'text-muted-blue group-hover:text-slate-blue',
                      ].join(' ')}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                )
              })}
            </nav>
          </div>
        </div>

        {/* Sensor Activity & API Freshness Panel */}
        <div
          className="rounded-xl border border-slate-blue/15 bg-surface-2 p-3"
          title={FRESHNESS_TOOLTIP}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-slate-blue">
              <span
                className={[
                  'h-1.5 w-1.5 rounded-full',
                  isConnected ? 'bg-safe' : 'bg-warn',
                ].join(' ')}
              />
              {isConnected ? 'API Connected' : 'Reconnecting'}
            </span>
            <span
              className={[
                'tabular-telemetry rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                !isConnected
                  ? 'border-warn/35 bg-warn/10 text-amber-300'
                  : allStrictlyRecent
                    ? 'border-safe/30 bg-safe/10 text-emerald-300'
                    : reportingCount > 0
                      ? 'border-warn/35 bg-warn/10 text-amber-300'
                      : 'border-slate-blue/25 bg-surface-3 text-slate-blue',
              ].join(' ')}
            >
              {reportingCount}/{totalCount} Recent
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5">
            {sensorRows.map(({ id, freshness }) => (
              <div
                key={id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-blue/12 bg-surface-1/90 px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                      {isConnected && freshness.tier === 'recent' && (
                        <span className="absolute inline-flex h-full w-full animate-signal-ping rounded-full bg-safe" />
                      )}
                      <span
                        className={[
                          'relative inline-flex h-2 w-2 rounded-full transition-colors duration-200',
                          tierDotClass(freshness.tier, isConnected),
                        ].join(' ')}
                      />
                    </span>
                    <span className="font-mono text-[11px] font-medium text-ice">
                      {id}
                    </span>
                  </div>
                  <p className="tabular-telemetry mt-0.5 pl-3.5 font-mono text-[10px] text-muted-blue">
                    {freshness.relativeText}
                  </p>
                </div>

                <span
                  className={[
                    'shrink-0 font-mono text-[10px] font-semibold',
                    tierTextClass(freshness.tier, isConnected),
                  ].join(' ')}
                >
                  {!isConnected ? 'Syncing' : freshness.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-blue/12 pt-2 font-mono text-[10px] text-muted-blue">
            <span className="tabular-telemetry truncate">
              API: {lastUpdated ? apiRefresh.relativeText : '—'}
            </span>
            <span
              className="inline-flex shrink-0 items-center gap-1 text-slate-blue"
              title={FRESHNESS_TOOLTIP}
            >
              <span>{pollSec}s poll</span>
              <Info className="h-3 w-3 text-muted-blue" aria-hidden="true" />
            </span>
          </div>
        </div>
      </aside>
    </>
  )
}

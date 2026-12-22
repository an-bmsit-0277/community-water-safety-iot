import { hasRecentReading } from '../utils/freshness'
import { X } from 'lucide-react'
import { SIDEBAR_NAV_ITEMS } from '../constants/navigation'
import type { ConnectionState, NavTabId, NodeSummary } from '../types/telemetry'

interface SidebarProps {
  activeTab: NavTabId
  onSelectTab: (tab: NavTabId) => void
  onReturnToLanding: () => void
  isMobileOpen: boolean
  onCloseMobile: () => void
  nodes: NodeSummary[]
  connectionState: ConnectionState
}

function JalRakshaEmblem() {
  return (
    <svg
      width="36"
      height="36"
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
        <linearGradient
          id="jr-shield-fill"
          x1="18"
          y1="3"
          x2="18"
          y2="33"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--bg-surface-1)" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <path
        d="M18 3L30 7.8V17.4C30 24.9 24.9 30.8 18 33C11.1 30.8 6 24.9 6 17.4V7.8L18 3Z"
        fill="url(#jr-shield-fill)"
        stroke="url(#jr-shield-stroke)"
        strokeWidth="1.5"
      />
      <path
        d="M18 10.5C18 10.5 13 16.4 13 20C13 22.8 15.2 25 18 25C20.8 25 23 22.8 23 20C23 16.4 18 10.5 18 10.5Z"
        stroke="var(--brand-accent)"
        strokeWidth="1.5"
        fill="rgba(34, 211, 238, 0.16)"
      />
      <path
        d="M15.4 20.3C15.9 21.6 17.1 22.4 18.5 22.4"
        stroke="var(--text-primary)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

function nodeDotClass(status: string | undefined, isConnected: boolean): string {
  if (!isConnected) return 'bg-warn'
  if (status === 'CRITICAL' || status === 'UNSAFE') return 'bg-crit'
  if (status === 'WARNING') return 'bg-warn'
  return 'bg-safe'
}

function nodeTextClass(status: string | undefined, isConnected: boolean): string {
  if (!isConnected) return 'text-warn'
  if (status === 'CRITICAL' || status === 'UNSAFE') return 'text-crit'
  if (status === 'WARNING') return 'text-warn'
  return 'text-teal-200'
}

export function Sidebar({
  activeTab,
  onSelectTab,
  onReturnToLanding,
  isMobileOpen,
  onCloseMobile,
  nodes,
  connectionState,
}: SidebarProps) {
  const isConnected = connectionState === 'connected'

  const handleSelect = (tab: NavTabId) => {
    onSelectTab(tab)
    onCloseMobile()
  }

  const drainNode = nodes.find((n) => n.id === 'DRAIN-01')
  const boreNode = nodes.find((n) => n.id === 'BORE-01')
  const liveCount = isConnected ? nodes.filter(hasRecentReading).length : 0

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onCloseMobile}
        className={[
          'fixed inset-0 z-40 bg-abyss/80 backdrop-blur-sm transition-opacity duration-300 ease-noomo lg:hidden',
          isMobileOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0',
        ].join(' ')}
      />

      <aside
        aria-label="Primary Navigation"
        className={[
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between border-r border-teal-core/15 bg-abyss/92 px-4 py-5 backdrop-blur-2xl shadow-glass-inner transition-transform duration-500 ease-noomo lg:z-30 lg:translate-x-0',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        <div className="flex flex-col gap-7">
          <div className="flex items-start justify-between px-1.5">
            <button
              type="button"
              onClick={() => {
                onCloseMobile()
                onReturnToLanding()
              }}
              title="Return to Landing Page"
              className="group flex items-center gap-3 rounded-xl text-left transition-opacity duration-300 ease-noomo hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-glow/60"
            >
              <JalRakshaEmblem />
              <div>
                <div className="font-display text-lg font-bold leading-none tracking-[-0.025em] text-ice transition-colors duration-300 ease-noomo group-hover:text-cyan-glow">
                  JalRaksha
                </div>
                <p className="mt-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-cyan-glow/80">
                  WARD 5 • YELAHANKA
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-teal-core/20 text-slate-blue transition-colors duration-300 ease-noomo hover:border-cyan-glow/45 hover:bg-surface-2 hover:text-ice lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="px-2.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted-blue">
              Command Views
            </span>
            <nav className="flex flex-col gap-1">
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
                      'group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-all duration-300 ease-noomo',
                      isActive
                        ? 'border-cyan-glow/40 bg-teal-core/15 text-ice shadow-teal-glow'
                        : 'border-transparent text-slate-blue hover:border-teal-core/20 hover:bg-surface-2/75 hover:text-ice',
                    ].join(' ')}
                  >
                    <span
                      aria-hidden="true"
                      className={[
                        'absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-cyan-glow shadow-[0_0_12px_var(--brand-accent)] transition-all duration-300 ease-noomo',
                        isActive ? 'scale-y-100 opacity-100' : 'scale-y-50 opacity-0',
                      ].join(' ')}
                    />
                    <Icon
                      className={[
                        'h-4 w-4 shrink-0 transition-colors duration-300 ease-noomo',
                        isActive
                          ? 'text-cyan-glow'
                          : 'text-muted-blue group-hover:text-cyan-glow/85',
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

        {/* Bottom Live Connection Card */}
        <div className="rounded-2xl border border-teal-core/20 bg-surface-2/75 p-4 shadow-glass-inner">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-blue">
              {isConnected ? 'API LINK' : 'RECONNECTING'}
            </span>
            <span
              className={[
                'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold',
                liveCount === 2
                  ? 'border-safe/35 bg-safe/15 text-teal-200'
                  : 'border-warn/35 bg-warn/12 text-warn',
              ].join(' ')}
            >
              {liveCount}/2 RECENT
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {[
              { id: 'DRAIN-01', recent: hasRecentReading(drainNode), status: drainNode?.status ?? 'NORMAL' },
              { id: 'BORE-01', recent: hasRecentReading(boreNode), status: boreNode?.status ?? 'SECURE' },
            ].map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-teal-core/15 bg-surface-1/80 px-2.5 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span
                      className={[
                        'absolute inline-flex h-full w-full animate-signal-ping rounded-full',
                        nodeDotClass(item.status, isConnected && item.recent),
                      ].join(' ')}
                    />
                    <span
                      className={[
                        'relative inline-flex h-2 w-2 rounded-full',
                        nodeDotClass(item.status, isConnected && item.recent),
                      ].join(' ')}
                    />
                  </span>
                  <span className="font-mono text-xs font-medium text-ice">
                    {item.id}
                  </span>
                </div>
                <span
                  className={[
                    'font-mono text-[10px] font-semibold',
                    nodeTextClass(item.status, isConnected && item.recent),
                  ].join(' ')}
                >
                  {!isConnected ? 'SYNCING' : item.recent ? item.status : 'STALE'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  )
}

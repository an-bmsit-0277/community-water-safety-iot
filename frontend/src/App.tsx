import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { AlertFeed } from './components/AlertFeed'
import { BorewellSafetyCard } from './components/BorewellSafetyCard'
import { DrainageChart } from './components/DrainageChart'
import { HeroKpiStrip } from './components/HeroKpiStrip'
import { Sidebar } from './components/Sidebar'
import { SimulatorDrawer } from './components/SimulatorDrawer'
import { TopBar } from './components/TopBar'
import { YelahankaGisMap } from './components/YelahankaGisMap'
import { SIDEBAR_NAV_ITEMS } from './constants/navigation'
import { useDashboardData } from './hooks/useDashboardData'
import { API_BASE_URL } from './lib/api'
import { LandingPage } from './pages/LandingPage'
import type { NavTabId, TimeWindowId } from './types/telemetry'

type AppRoute = 'landing' | 'dashboard'

const WINDOW_LIMIT_MAP: Record<TimeWindowId, number> = {
  '2h': 100,
  '12h': 160,
  '48h': 600,
}

function getRouteFromLocation(): AppRoute {
  return window.location.pathname.startsWith('/dashboard')
    ? 'dashboard'
    : 'landing'
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => getRouteFromLocation())
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false)
  const [activeTab, setActiveTab] = useState<NavTabId>('overview')
  const [timeWindow, setTimeWindow] = useState<TimeWindowId>('48h')
  const [isSimulatorOpen, setIsSimulatorOpen] = useState<boolean>(false)
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false)

  const {
    dashboard,
    drainTelemetry,
    connectionState,
    loading,
    error,
    refreshNow,
    acknowledgeAlert,
  } = useDashboardData(WINDOW_LIMIT_MAP[timeWindow], route === 'dashboard')

  useEffect(() => {
    const handlePopState = () => {
      setRoute(getRouteFromLocation())
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const transitionToRoute = useCallback(
    (target: AppRoute, options?: { openSimulator?: boolean }) => {
      if (isTransitioning) return
      setIsTransitioning(true)

      window.setTimeout(() => {
        const targetPath = target === 'dashboard' ? '/dashboard' : '/'
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath)
        }
        setRoute(target)
        if (target === 'dashboard') {
          setIsSimulatorOpen(Boolean(options?.openSimulator))
        } else {
          setIsSimulatorOpen(false)
          setIsMobileNavOpen(false)
        }
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
        window.requestAnimationFrame(() => {
          setIsTransitioning(false)
        })
      }, 260)
    },
    [isTransitioning],
  )

  const handleEnterDashboard = useCallback(
    (options?: { openSimulator?: boolean }) => {
      transitionToRoute('dashboard', options)
    },
    [transitionToRoute],
  )

  const handleReturnToLanding = useCallback(() => {
    transitionToRoute('landing')
  }, [transitionToRoute])

  const currentNav =
    SIDEBAR_NAV_ITEMS.find((item) => item.id === activeTab) ?? SIDEBAR_NAV_ITEMS[0]

  const nodes = dashboard?.nodes ?? []
  const activeAlerts = dashboard?.active_alerts ?? []
  const recentAlerts = dashboard?.recent_alerts ?? []
  const drainNode = nodes.find((n) => n.id === 'DRAIN-01' || n.type === 'drainage')
  const borewellNode = nodes.find(
    (n) => n.id === 'BORE-01' || n.type === 'borewell',
  )

  return (
    <div
      className={[
        'min-h-screen bg-abyss text-ice transition-all duration-300 ease-noomo',
        isTransitioning ? 'scale-[1.015] opacity-0' : 'scale-100 opacity-100',
      ].join(' ')}
    >
      {route === 'landing' ? (
        <LandingPage onEnterDashboard={handleEnterDashboard} />
      ) : (
        <>
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onReturnToLanding={handleReturnToLanding}
            isMobileOpen={isMobileNavOpen}
            onCloseMobile={() => setIsMobileNavOpen(false)}
            nodes={nodes}
            connectionState={connectionState}
          />

          <div className="flex min-h-screen flex-col lg:pl-64">
            <TopBar
              title={currentNav.label}
              subtitle={currentNav.subtitle}
              connectionState={connectionState}
              isSimulatorOpen={isSimulatorOpen}
              onToggleSimulator={() => setIsSimulatorOpen((open) => !open)}
              onOpenMobileMenu={() => setIsMobileNavOpen(true)}
              onRefreshNow={refreshNow}
            />

            <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-5 py-6 sm:px-8 sm:py-8">
              {error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-crit/40 bg-crit/12 px-5 py-3.5 backdrop-blur-md"
                >
                  <div className="flex items-center gap-3">
                    <AlertTriangle
                      className="h-5 w-5 shrink-0 text-crit"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-display text-sm font-semibold text-red-200">
                        Telemetry Backend Reconnecting ({API_BASE_URL})
                      </p>
                      <p className="font-mono text-xs text-red-300/80">
                        {error} — retrying automatically every 3 seconds.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void refreshNow()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-crit/40 bg-crit/20 px-3.5 py-1.5 font-mono text-xs font-semibold text-red-100 transition-colors duration-300 ease-noomo hover:bg-crit/30"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry Now</span>
                  </button>
                </div>
              )}

              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <HeroKpiStrip
                    nodes={nodes}
                    connectionState={connectionState}
                    loading={loading}
                  />

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    <div className="xl:col-span-8">
                      <DrainageChart
                        telemetry={drainTelemetry}
                        latestRainfall={drainNode?.latest?.rainfall}
                        timeWindow={timeWindow}
                        onTimeWindowChange={setTimeWindow}
                      />
                    </div>
                    <div className="xl:col-span-4">
                      <BorewellSafetyCard
                        node={borewellNode}
                        recentAlerts={recentAlerts}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    <div className="xl:col-span-6">
                      <YelahankaGisMap nodes={nodes} />
                    </div>
                    <div className="xl:col-span-6">
                      <AlertFeed
                        activeAlerts={activeAlerts}
                        recentAlerts={recentAlerts}
                        onAcknowledge={acknowledgeAlert}
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'drainage' && (
                <div className="space-y-6">
                  <HeroKpiStrip
                    nodes={nodes}
                    connectionState={connectionState}
                    loading={loading}
                  />
                  <DrainageChart
                    telemetry={drainTelemetry}
                    latestRainfall={drainNode?.latest?.rainfall}
                    timeWindow={timeWindow}
                    onTimeWindowChange={setTimeWindow}
                    expanded
                  />
                </div>
              )}

              {activeTab === 'borewell' && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <div className="xl:col-span-7">
                    <BorewellSafetyCard
                      node={borewellNode}
                      recentAlerts={recentAlerts}
                      expanded
                    />
                  </div>
                  <div className="xl:col-span-5">
                    <AlertFeed
                      activeAlerts={activeAlerts.filter((a) => a.node_id === 'BORE-01')}
                      recentAlerts={recentAlerts.filter((a) => a.node_id === 'BORE-01')}
                      onAcknowledge={acknowledgeAlert}
                      expanded
                    />
                  </div>
                </div>
              )}

              {activeTab === 'map' && (
                <YelahankaGisMap nodes={nodes} expanded />
              )}

              {activeTab === 'alerts' && (
                <AlertFeed
                  activeAlerts={activeAlerts}
                  recentAlerts={recentAlerts}
                  onAcknowledge={acknowledgeAlert}
                  expanded
                />
              )}
            </main>
          </div>

          <SimulatorDrawer
            isOpen={isSimulatorOpen}
            onClose={() => setIsSimulatorOpen(false)}
            onTelemetrySent={refreshNow}
          />
        </>
      )}
    </div>
  )
}

export default App

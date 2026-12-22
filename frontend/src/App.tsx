import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { AlertFeed } from './components/AlertFeed'
import { BorewellSafetyCard } from './components/BorewellSafetyCard'
import { DrainageChart } from './components/DrainageChart'
import { DrainageWaterGauge } from './components/DrainageWaterGauge'
import { EmergencyNotification } from './components/EmergencyNotification'
import { FloodOutlook } from './components/FloodOutlook'
import { HeroKpiStrip } from './components/HeroKpiStrip'
import { ResponseRecommendations } from './components/ResponseRecommendations'
import { Sidebar } from './components/Sidebar'
import { SimulatorDrawer } from './components/SimulatorDrawer'
import { TopBar } from './components/TopBar'
import { YelahankaGisMap } from './components/YelahankaGisMap'
import { SIDEBAR_NAV_ITEMS } from './constants/navigation'
import { useDashboardData } from './hooks/useDashboardData'
import { useEmergencyNotifications } from './hooks/useEmergencyNotifications'
import { useSharedNow } from './hooks/useSharedNow'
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
  const [focusedMapNodeId, setFocusedMapNodeId] = useState<string | null>(null)
  const [mapFocusNonce, setMapFocusNonce] = useState<number>(0)

  const nowMs = useSharedNow(route === 'dashboard')

  const {
    dashboard,
    drainTelemetry,
    connectionState,
    loading,
    error,
    lastUpdated,
    refreshNow,
    acknowledgeAlert,
  } = useDashboardData(WINDOW_LIMIT_MAP[timeWindow], route === 'dashboard')

  const {
    incidents: emergencyIncidents,
    soundEnabled,
    toggleSound,
    dismissIncident,
    acknowledgeIncident,
    ackingKey,
    ackErrorByKey,
  } = useEmergencyNotifications({
    dashboard,
    lastUpdated,
    error,
    onAcknowledgeAlert: acknowledgeAlert,
  })

  const handleViewEmergencyLocation = useCallback((nodeId: string) => {
    setFocusedMapNodeId(nodeId)
    setMapFocusNonce((n) => n + 1)
    setActiveTab('map')
  }, [])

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
      }, 220)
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
        'min-h-screen bg-abyss text-ice transition-opacity duration-200 ease-noomo',
        isTransitioning ? 'opacity-0' : 'opacity-100',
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
            lastUpdated={lastUpdated}
            nowMs={nowMs}
          />

          <div className="flex min-h-screen flex-col lg:pl-56">
            <TopBar
              title={currentNav.label}
              subtitle={currentNav.subtitle}
              connectionState={connectionState}
              lastUpdated={lastUpdated}
              nowMs={nowMs}
              isSimulatorOpen={isSimulatorOpen}
              soundEnabled={soundEnabled}
              drainTelemetry={drainTelemetry}
              timeWindow={timeWindow}
              activeAlerts={activeAlerts}
              recentAlerts={recentAlerts}
              onToggleSound={() => void toggleSound()}
              onToggleSimulator={() => setIsSimulatorOpen((open) => !open)}
              onOpenMobileMenu={() => setIsMobileNavOpen(true)}
              onRefreshNow={refreshNow}
            />

            <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
              {error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-crit/35 bg-crit/10 px-4 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 text-crit"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-display text-sm font-semibold text-rose-200">
                        Telemetry Backend Reconnecting ({API_BASE_URL})
                      </p>
                      <p className="font-mono text-xs text-rose-300/80">
                        {error} — retrying automatically every 3 seconds.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void refreshNow()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-crit/35 bg-crit/15 px-3 py-1.5 font-mono text-xs font-semibold text-rose-100 transition-colors duration-150 hover:bg-crit/25 active:scale-[0.98]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry Now</span>
                  </button>
                </div>
              )}

              {activeTab === 'overview' && (
                <div className="space-y-4 sm:space-y-5">
                  <HeroKpiStrip
                    nodes={nodes}
                    connectionState={connectionState}
                    loading={loading}
                    lastUpdated={lastUpdated}
                    nowMs={nowMs}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-12 xl:col-span-8">
                      <div className="md:col-span-4">
                        <DrainageWaterGauge node={drainNode} nowMs={nowMs} />
                      </div>
                      <div className="min-w-0 md:col-span-8">
                        <DrainageChart
                          telemetry={drainTelemetry}
                          latestRainfall={drainNode?.latest?.rainfall}
                          timeWindow={timeWindow}
                          onTimeWindowChange={setTimeWindow}
                        />
                      </div>
                    </div>
                    <div className="xl:col-span-4">
                      <BorewellSafetyCard
                        node={borewellNode}
                        recentAlerts={recentAlerts}
                        nowMs={nowMs}
                      />
                    </div>
                  </div>

                  <FloodOutlook
                    telemetry={drainTelemetry}
                    drainNode={drainNode}
                    lastUpdated={lastUpdated}
                    nowMs={nowMs}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
                    <div className="xl:col-span-6">
                      <YelahankaGisMap
                        nodes={nodes}
                        focusedNodeId={focusedMapNodeId}
                        focusNonce={mapFocusNonce}
                      />
                    </div>
                    <div className="xl:col-span-6">
                      <AlertFeed
                        activeAlerts={activeAlerts}
                        recentAlerts={recentAlerts}
                        onAcknowledge={acknowledgeAlert}
                      />
                    </div>
                  </div>

                  <ResponseRecommendations
                    nodes={nodes}
                    activeAlerts={activeAlerts}
                    connectionState={connectionState}
                    lastUpdated={lastUpdated}
                    nowMs={nowMs}
                  />
                </div>
              )}

              {activeTab === 'drainage' && (
                <div className="space-y-4 sm:space-y-5">
                  <HeroKpiStrip
                    nodes={nodes}
                    connectionState={connectionState}
                    loading={loading}
                    lastUpdated={lastUpdated}
                    nowMs={nowMs}
                  />
                  <FloodOutlook
                    telemetry={drainTelemetry}
                    drainNode={drainNode}
                    lastUpdated={lastUpdated}
                    nowMs={nowMs}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
                    <div className="lg:col-span-3">
                      <DrainageWaterGauge node={drainNode} expanded nowMs={nowMs} />
                    </div>
                    <div className="min-w-0 lg:col-span-9">
                      <DrainageChart
                        telemetry={drainTelemetry}
                        latestRainfall={drainNode?.latest?.rainfall}
                        timeWindow={timeWindow}
                        onTimeWindowChange={setTimeWindow}
                        expanded
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'borewell' && (
                <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
                  <div className="xl:col-span-7">
                    <BorewellSafetyCard
                      node={borewellNode}
                      recentAlerts={recentAlerts}
                      expanded
                      nowMs={nowMs}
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
                <YelahankaGisMap
                  nodes={nodes}
                  expanded
                  focusedNodeId={focusedMapNodeId}
                  focusNonce={mapFocusNonce}
                />
              )}

              {activeTab === 'alerts' && (
                <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
                  <div className="xl:col-span-5">
                    <ResponseRecommendations
                      nodes={nodes}
                      activeAlerts={activeAlerts}
                      connectionState={connectionState}
                      lastUpdated={lastUpdated}
                      nowMs={nowMs}
                      compact
                    />
                  </div>
                  <div className="xl:col-span-7">
                    <AlertFeed
                      activeAlerts={activeAlerts}
                      recentAlerts={recentAlerts}
                      onAcknowledge={acknowledgeAlert}
                      expanded
                    />
                  </div>
                </div>
              )}
            </main>
          </div>

          <SimulatorDrawer
            isOpen={isSimulatorOpen}
            onClose={() => setIsSimulatorOpen(false)}
            onTelemetrySent={refreshNow}
          />

          <EmergencyNotification
            incidents={emergencyIncidents}
            ackingKey={ackingKey}
            ackErrorByKey={ackErrorByKey}
            onAcknowledge={acknowledgeIncident}
            onDismiss={dismissIncident}
            onViewLocation={handleViewEmergencyLocation}
          />
        </>
      )}
    </div>
  )
}

export default App

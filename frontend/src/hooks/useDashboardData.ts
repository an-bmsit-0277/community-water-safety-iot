import { useCallback, useEffect, useRef, useState } from 'react'
import { ackAlert, fetchDashboard, fetchNodeTelemetry } from '../lib/api'
import type {
  Alert,
  ConnectionState,
  DashboardResponse,
  TelemetryPoint,
} from '../types/telemetry'

export const POLL_INTERVAL_MS = 3000

export interface UseDashboardDataResult {
  dashboard: DashboardResponse | null
  drainTelemetry: TelemetryPoint[]
  connectionState: ConnectionState
  loading: boolean
  error: string | null
  lastUpdated: Date | null
  refreshNow: () => Promise<void>
  acknowledgeAlert: (alertId: number) => Promise<Alert>
}

export function useDashboardData(
  telemetryLimit: number = 100,
  enabled: boolean = true,
): UseDashboardDataResult {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [drainTelemetry, setDrainTelemetry] = useState<TelemetryPoint[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const inFlightRef = useRef<boolean>(false)
  const mountedRef = useRef<boolean>(true)

  const refreshNow = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    try {
      const [dashboardData, telemetryNewestFirst] = await Promise.all([
        fetchDashboard(),
        fetchNodeTelemetry('DRAIN-01', telemetryLimit),
      ])
      if (!mountedRef.current) return
      setDashboard(dashboardData)
      // Backend returns newest-first; reverse copy so charts plot left-to-right chronologically
      setDrainTelemetry([...telemetryNewestFirst].reverse())
      setError(null)
      setLastUpdated(new Date())
    } catch (err) {
      if (!mountedRef.current) return
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach JalRaksha FastAPI telemetry backend.'
      setError(message)
    } finally {
      inFlightRef.current = false
      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }, [telemetryLimit])

  useEffect(() => {
    if (!enabled) return
    mountedRef.current = true
    const immediateTimer = window.setTimeout(() => {
      void refreshNow()
    }, 0)
    const intervalTimer = window.setInterval(() => {
      void refreshNow()
    }, POLL_INTERVAL_MS)

    return () => {
      mountedRef.current = false
      window.clearTimeout(immediateTimer)
      window.clearInterval(intervalTimer)
    }
  }, [refreshNow, enabled])

  const acknowledgeAlert = useCallback(
    async (alertId: number): Promise<Alert> => {
      const optimisticTs = new Date().toISOString()

      setDashboard((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          active_alerts: prev.active_alerts.filter((a) => a.id !== alertId),
          recent_alerts: prev.recent_alerts.map((a) =>
            a.id === alertId
              ? { ...a, acknowledged: true, acked_at: optimisticTs }
              : a,
          ),
        }
      })

      try {
        const updated = await ackAlert(alertId)
        await refreshNow()
        return updated
      } catch (err) {
        await refreshNow()
        throw err
      }
    },
    [refreshNow],
  )

  const connectionState: ConnectionState =
    error === null && dashboard !== null ? 'connected' : 'reconnecting'

  return {
    dashboard,
    drainTelemetry,
    connectionState,
    loading,
    error,
    lastUpdated,
    refreshNow,
    acknowledgeAlert,
  }
}

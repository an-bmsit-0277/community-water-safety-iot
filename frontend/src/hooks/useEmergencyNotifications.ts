import { useCallback, useEffect, useRef, useState } from 'react'
import type { Alert, DashboardResponse } from '../types/telemetry'
import { playEmergencyAlertTone, unlockAlertAudio } from '../utils/alertSound'
import {
  clearAcknowledgedIncident,
  createInitialEmergencyTrackerState,
  dismissEmergencyIncident,
  evaluateEmergencyUpdate,
  type EmergencyIncident,
  type EmergencyTrackerState,
} from '../utils/emergencyDetector'

interface UseEmergencyNotificationsParams {
  dashboard: DashboardResponse | null
  lastUpdated: Date | null
  error: string | null
  onAcknowledgeAlert: (alertId: number) => Promise<Alert>
}

export interface UseEmergencyNotificationsResult {
  incidents: ReadonlyArray<EmergencyIncident>
  soundEnabled: boolean
  toggleSound: () => Promise<void>
  dismissIncident: (incidentKey: string) => void
  acknowledgeIncident: (incident: EmergencyIncident) => Promise<void>
  ackingKey: string | null
  ackErrorByKey: Record<string, string>
}

export function useEmergencyNotifications({
  dashboard,
  lastUpdated,
  error,
  onAcknowledgeAlert,
}: UseEmergencyNotificationsParams): UseEmergencyNotificationsResult {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false)
  const [trackerState, setTrackerState] = useState<EmergencyTrackerState>(() =>
    createInitialEmergencyTrackerState(),
  )
  const [ackingKey, setAckingKey] = useState<string | null>(null)
  const [ackErrorByKey, setAckErrorByKey] = useState<Record<string, string>>({})

  const soundEnabledRef = useRef<boolean>(false)
  const trackerRef = useRef<EmergencyTrackerState>(trackerState)

  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])

  useEffect(() => {
    trackerRef.current = trackerState
  }, [trackerState])

  useEffect(() => {
    // Preserve state when backend is temporarily unavailable or before first successful poll.
    if (!dashboard || !lastUpdated || error !== null) return

    const timerId = window.setTimeout(() => {
      const evaluation = evaluateEmergencyUpdate(
        trackerRef.current,
        dashboard,
        { nowMs: lastUpdated.getTime() },
      )
      trackerRef.current = evaluation.nextState
      setTrackerState(evaluation.nextState)

      if (evaluation.shouldPlaySound && soundEnabledRef.current) {
        playEmergencyAlertTone(true)
      }
    }, 0)

    return () => window.clearTimeout(timerId)
  }, [dashboard, lastUpdated, error])

  const toggleSound = useCallback(async () => {
    if (soundEnabledRef.current) {
      soundEnabledRef.current = false
      setSoundEnabled(false)
      return
    }

    const unlocked = await unlockAlertAudio()
    if (unlocked) {
      soundEnabledRef.current = true
      setSoundEnabled(true)
    }
  }, [])

  const dismissIncident = useCallback((incidentKey: string) => {
    const next = dismissEmergencyIncident(trackerRef.current, incidentKey)
    trackerRef.current = next
    setTrackerState(next)
    setAckErrorByKey((prev) => {
      if (!(incidentKey in prev)) return prev
      const copy = { ...prev }
      delete copy[incidentKey]
      return copy
    })
  }, [])

  const acknowledgeIncident = useCallback(
    async (incident: EmergencyIncident) => {
      if (incident.alertId === null) {
        setAckErrorByKey((prev) => ({
          ...prev,
          [incident.incidentKey]:
            'No backend alert ID is linked yet. Wait for the next sync or dismiss locally.',
        }))
        return
      }

      setAckingKey(incident.incidentKey)
      setAckErrorByKey((prev) => {
        if (!(incident.incidentKey in prev)) return prev
        const copy = { ...prev }
        delete copy[incident.incidentKey]
        return copy
      })

      try {
        await onAcknowledgeAlert(incident.alertId)
        const next = clearAcknowledgedIncident(
          trackerRef.current,
          incident.incidentKey,
          incident.alertId,
        )
        trackerRef.current = next
        setTrackerState(next)
      } catch (err) {
        const reason =
          err instanceof Error
            ? err.message
            : 'Unable to reach backend acknowledgement API.'
        setAckErrorByKey((prev) => ({
          ...prev,
          [incident.incidentKey]: `Acknowledgement failed: ${reason}`,
        }))
      } finally {
        setAckingKey(null)
      }
    },
    [onAcknowledgeAlert],
  )

  return {
    incidents: trackerState.activeIncidents,
    soundEnabled,
    toggleSound,
    dismissIncident,
    acknowledgeIncident,
    ackingKey,
    ackErrorByKey,
  }
}

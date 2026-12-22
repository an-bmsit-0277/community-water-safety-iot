import { useEffect, useState } from 'react'

/**
 * Shared 1-second wall-clock timestamp so relative telemetry ages and
 * freshness transitions (Recent -> Delayed -> Stale) stay synchronized
 * across the entire dashboard without creating duplicate timers or extra polling.
 */
export function useSharedNow(enabled: boolean = true, intervalMs: number = 1000): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    if (!enabled) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, intervalMs)

    return () => window.clearInterval(timer)
  }, [enabled, intervalMs])

  return nowMs
}

export const RECENT_THRESHOLD_MS = 10_000
export const DELAYED_THRESHOLD_MS = 30_000
export const FUTURE_SKEW_TOLERANCE_MS = 5_000

export const FRESHNESS_TOOLTIP =
  'Recent: 0–10s · Delayed: 11–30s · Stale: >30s since last sensor reading'

export type FreshnessTier = 'recent' | 'delayed' | 'stale' | 'no_data'

export interface SensorFreshnessInfo {
  tier: FreshnessTier
  label: string
  ageMs: number | null
  ageSeconds: number | null
  relativeText: string
  isRecent: boolean
  isDelayed: boolean
  isStale: boolean
  isWithin30s: boolean
  hasClockSkew: boolean
}

export function formatAgeSeconds(ageSeconds: number | null): string {
  if (ageSeconds === null || !Number.isFinite(ageSeconds) || ageSeconds < 0) {
    return 'No data'
  }
  const secs = Math.floor(ageSeconds)
  if (secs < 60) {
    return `${secs}s ago`
  }
  if (secs < 3600) {
    const mins = Math.floor(secs / 60)
    const remSecs = secs % 60
    return remSecs > 0 ? `${mins}m ${remSecs}s ago` : `${mins}m ago`
  }
  if (secs < 86400) {
    const hrs = Math.floor(secs / 3600)
    const remMins = Math.floor((secs % 3600) / 60)
    return remMins > 0 ? `${hrs}h ${remMins}m ago` : `${hrs}h ago`
  }
  const days = Math.floor(secs / 86400)
  return `${days}d ago`
}

export function getTimestampFreshness(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): SensorFreshnessInfo {
  if (!iso || typeof iso !== 'string' || iso.trim() === '') {
    return {
      tier: 'no_data',
      label: 'No data',
      ageMs: null,
      ageSeconds: null,
      relativeText: 'No data',
      isRecent: false,
      isDelayed: false,
      isStale: true,
      isWithin30s: false,
      hasClockSkew: false,
    }
  }

  const parsedMs = Date.parse(iso)
  if (!Number.isFinite(parsedMs)) {
    return {
      tier: 'no_data',
      label: 'No data',
      ageMs: null,
      ageSeconds: null,
      relativeText: 'Invalid time',
      isRecent: false,
      isDelayed: false,
      isStale: true,
      isWithin30s: false,
      hasClockSkew: false,
    }
  }

  const rawAgeMs = nowMs - parsedMs

  // Severe future timestamp beyond 5s tolerance: report honestly without faking freshness.
  if (rawAgeMs < -FUTURE_SKEW_TOLERANCE_MS) {
    return {
      tier: 'no_data',
      label: 'No data',
      ageMs: null,
      ageSeconds: null,
      relativeText: 'Clock skew',
      isRecent: false,
      isDelayed: false,
      isStale: true,
      isWithin30s: false,
      hasClockSkew: true,
    }
  }

  // Clamp minor clock lag (-5s..0s) to 0s so display never shows negative time.
  const clampedAgeMs = Math.max(0, rawAgeMs)
  const ageSeconds = Math.floor(clampedAgeMs / 1000)
  const relativeText = formatAgeSeconds(ageSeconds)

  if (clampedAgeMs <= RECENT_THRESHOLD_MS) {
    return {
      tier: 'recent',
      label: 'Recent',
      ageMs: clampedAgeMs,
      ageSeconds,
      relativeText,
      isRecent: true,
      isDelayed: false,
      isStale: false,
      isWithin30s: true,
      hasClockSkew: false,
    }
  }

  if (clampedAgeMs <= DELAYED_THRESHOLD_MS) {
    return {
      tier: 'delayed',
      label: 'Delayed',
      ageMs: clampedAgeMs,
      ageSeconds,
      relativeText,
      isRecent: false,
      isDelayed: true,
      isStale: false,
      isWithin30s: true,
      hasClockSkew: false,
    }
  }

  return {
    tier: 'stale',
    label: 'Stale',
    ageMs: clampedAgeMs,
    ageSeconds,
    relativeText,
    isRecent: false,
    isDelayed: false,
    isStale: true,
    isWithin30s: false,
    hasClockSkew: false,
  }
}

export function getNodeFreshness(
  node?: { last_seen: string | null },
  nowMs: number = Date.now(),
): SensorFreshnessInfo {
  return getTimestampFreshness(node?.last_seen, nowMs)
}

// Preserved public API: readings within 30s (Recent or Delayed) count as non-stale.
// Updated on each dashboard poll. REST demo readings also count as recent.
export function hasRecentReading(
  node?: { last_seen: string | null },
  nowMs: number = Date.now(),
): boolean {
  return getNodeFreshness(node, nowMs).isWithin30s
}

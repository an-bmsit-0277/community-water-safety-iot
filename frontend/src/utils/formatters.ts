import type { AlertSeverity, NodeStatus } from '../types/telemetry'

export function formatISTTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '--:--'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function formatISTDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
  return `${formatted} IST`
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso)
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (Number.isNaN(diffSec)) return '—'
  if (diffSec < 15) return 'Just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  return `${diffDays}d ago`
}

export function statusColorVar(status: NodeStatus | AlertSeverity): string {
  switch (status) {
    case 'CRITICAL':
    case 'UNSAFE':
      return 'var(--color-crit)'
    case 'WARNING':
      return 'var(--color-warn)'
    case 'NORMAL':
    case 'SECURE':
    default:
      return 'var(--color-safe)'
  }
}

export function statusBadgeClasses(status: NodeStatus | AlertSeverity): string {
  switch (status) {
    case 'CRITICAL':
    case 'UNSAFE':
      return 'border-crit/45 bg-crit/15 text-red-300 animate-crit-pulse'
    case 'WARNING':
      return 'border-warn/40 bg-warn/15 text-amber-300'
    case 'NORMAL':
    case 'SECURE':
    default:
      return 'border-safe/35 bg-safe/15 text-teal-200'
  }
}

export function rainfallBadgeClasses(rainfall: string | null): string {
  switch (rainfall) {
    case 'heavy':
      return 'border-cyan-glow/45 bg-teal-core/20 text-cyan-glow'
    case 'light':
      return 'border-teal-core/35 bg-teal-core/12 text-teal-200'
    default:
      return 'border-teal-core/20 bg-surface-2/80 text-slate-blue'
  }
}

export function computeDrainagePointStatus(
  levelPct: number,
  rainfall: string | null,
  rateOfRise: number | null,
): NodeStatus {
  const ror = rateOfRise ?? 0
  if (levelPct >= 85 || (rainfall === 'heavy' && ror >= 5.0)) {
    return 'CRITICAL'
  }
  if (levelPct >= 60 || ror >= 5.0) {
    return 'WARNING'
  }
  return 'NORMAL'
}

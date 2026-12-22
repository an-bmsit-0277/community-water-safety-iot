import { useMemo } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  RadioTower,
  ShieldAlert,
  Siren,
  TrendingUp,
  WifiOff,
} from 'lucide-react'
import type { Alert, ConnectionState, NodeSummary } from '../types/telemetry'
import {
  deriveResponseRecommendations,
  type RecommendationScenarioId,
  type RecommendationSeverity,
  type ResponseRecommendation,
} from '../utils/recommendations'

interface ResponseRecommendationsProps {
  nodes: NodeSummary[]
  activeAlerts: Alert[]
  connectionState: ConnectionState
  lastUpdated: Date | null
  nowMs: number
  compact?: boolean
}

function ScenarioIcon({ id }: { id: RecommendationScenarioId }) {
  const iconProps = { className: 'h-3.5 w-3.5', 'aria-hidden': true as const }
  switch (id) {
    case 'unsafe_borewell':
      return <ShieldAlert {...iconProps} />
    case 'critical_drainage':
      return <Siren {...iconProps} />
    case 'rapid_rise':
      return <TrendingUp {...iconProps} />
    case 'drainage_warning':
      return <AlertTriangle {...iconProps} />
    case 'backend_unavailable':
      return <WifiOff {...iconProps} />
    case 'stale_sensor':
      return <RadioTower {...iconProps} />
    case 'normal':
    default:
      return <CheckCircle2 {...iconProps} />
  }
}

function getSeverityStyles(severity: RecommendationSeverity): {
  card: string
  iconBox: string
  badge: string
  bullet: string
} {
  switch (severity) {
    case 'critical':
      return {
        card: 'border-crit/40 bg-crit/[0.06]',
        iconBox: 'border-crit/40 bg-crit/15 text-crit',
        badge: 'border-crit/40 bg-crit/12 text-rose-300',
        bullet: 'bg-crit',
      }
    case 'warning':
      return {
        card: 'border-warn/35 bg-warn/[0.05]',
        iconBox: 'border-warn/35 bg-warn/12 text-warn',
        badge: 'border-warn/35 bg-warn/12 text-amber-300',
        bullet: 'bg-warn',
      }
    case 'stale':
      return {
        card: 'border-slate-blue/25 bg-surface-1/85',
        iconBox: 'border-slate-blue/25 bg-surface-3 text-slate-blue',
        badge: 'border-slate-blue/25 bg-surface-3 text-slate-blue',
        bullet: 'bg-slate-blue',
      }
    case 'normal':
    default:
      return {
        card: 'border-safe/25 bg-safe/[0.04]',
        iconBox: 'border-safe/30 bg-safe/10 text-safe',
        badge: 'border-safe/30 bg-safe/10 text-emerald-300',
        bullet: 'bg-safe',
      }
  }
}

function RecommendationItem({ item }: { item: ResponseRecommendation }) {
  const styles = getSeverityStyles(item.severity)

  return (
    <div
      key={`${item.id}-${item.conditionBasis}`}
      className={[
        'animate-value-tick rounded-xl border p-3.5 transition-colors duration-200 ease-noomo',
        styles.card,
      ].join(' ')}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={[
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border',
              styles.iconBox,
            ].join(' ')}
          >
            <ScenarioIcon id={item.id} />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold leading-tight text-ice">
              {item.heading}
            </h3>
            <p className="font-mono text-[10px] text-slate-blue">
              {item.nodeLabel}
            </p>
          </div>
        </div>

        <span
          className={[
            'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.04em]',
            styles.badge,
          ].join(' ')}
        >
          {item.basisBadge}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-blue">
        {item.contextSummary}
      </p>

      <ul className="mt-2.5 space-y-1.5">
        {item.actions.slice(0, 3).map((action) => (
          <li
            key={action}
            className="flex items-start gap-2 text-xs leading-snug text-ice/90"
          >
            <span
              className={[
                'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                styles.bullet,
              ].join(' ')}
              aria-hidden="true"
            />
            <span>{action}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ResponseRecommendations({
  nodes,
  activeAlerts,
  connectionState,
  lastUpdated,
  nowMs,
  compact = false,
}: ResponseRecommendationsProps) {
  const recommendations = useMemo(
    () =>
      deriveResponseRecommendations({
        nodes,
        activeAlerts,
        connectionState,
        lastUpdated,
        nowMs,
      }),
    [nodes, activeAlerts, connectionState, lastUpdated, nowMs],
  )

  const highestSeverity = recommendations[0]?.severity ?? 'normal'
  const headerBadgeClass = getSeverityStyles(highestSeverity).badge
  const multipleItems = recommendations.length > 1

  return (
    <section
      aria-label="Response Recommendations"
      className="glass-panel flex flex-col justify-between p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-blue/15 bg-surface-3 text-cyan-glow">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-ice">
              Response Recommendations
            </h2>
            <p className="font-mono text-[11px] text-slate-blue">
              Rule-based municipal decision support · Advisory only
            </p>
          </div>
        </div>

        <span
          className={[
            'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.04em]',
            headerBadgeClass,
          ].join(' ')}
        >
          {recommendations.length === 1 && recommendations[0].id === 'normal'
            ? 'Routine'
            : `${recommendations.length} Priority ${recommendations.length === 1 ? 'Action' : 'Actions'}`}
        </span>
      </div>

      <div
        className={[
          'mt-3.5 grid grid-cols-1 gap-3',
          !compact && multipleItems ? 'md:grid-cols-2' : '',
        ].join(' ')}
      >
        {recommendations.map((item) => (
          <RecommendationItem key={item.id} item={item} />
        ))}
      </div>
    </section>
  )
}

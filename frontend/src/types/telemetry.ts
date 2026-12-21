export type NodeType = 'drainage' | 'borewell'

export type RainfallLevel = 'none' | 'light' | 'heavy'

export type DrainageStatus = 'NORMAL' | 'WARNING' | 'CRITICAL'

export type BorewellStatus = 'SECURE' | 'UNSAFE'

export type NodeStatus = DrainageStatus | BorewellStatus

export type AlertSeverity = 'WARNING' | 'CRITICAL'

export type ConnectionState = 'connected' | 'reconnecting'

export type NavTabId = 'overview' | 'drainage' | 'borewell' | 'map' | 'alerts'

export type TimeWindowId = '2h' | '12h' | '48h'

export interface LatestTelemetry {
  water_level_pct: number | null
  rainfall: RainfallLevel | null
  cover_open: boolean | null
  rate_of_rise: number | null
}

export interface NodeSummary {
  id: string
  type: NodeType
  name: string
  latitude: number
  longitude: number
  status: NodeStatus
  last_seen: string | null
  latest: LatestTelemetry | null
}

export interface TelemetryPoint {
  id: number
  node_id: string
  ts: string
  water_level_pct: number | null
  rainfall: RainfallLevel | null
  cover_open: boolean | null
  rate_of_rise: number | null
}

export interface Alert {
  id: number
  node_id: string
  ts: string
  severity: AlertSeverity
  kind: string
  message: string
  acknowledged: boolean
  acked_at: string | null
}

export interface DashboardResponse {
  nodes: NodeSummary[]
  active_alerts: Alert[]
  recent_alerts: Alert[]
}

export interface TelemetryIngestRequest {
  node_id: string
  ts?: string
  water_level_pct?: number | null
  rainfall?: RainfallLevel | null
  cover_open?: boolean | null
}

export interface TelemetryIngestResponse {
  stored: boolean
  status: NodeStatus
  rate_of_rise: number | null
  alerts_created: Alert[]
}

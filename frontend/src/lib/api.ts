import type {
  Alert,
  DashboardResponse,
  TelemetryIngestRequest,
  TelemetryIngestResponse,
  TelemetryPoint,
} from '../types/telemetry'

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://127.0.0.1:8000'

export class ApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })

  if (!response.ok) {
    let detail = `HTTP ${response.status} ${response.statusText}`
    try {
      const errBody = (await response.json()) as { detail?: unknown }
      if (typeof errBody.detail === 'string') {
        detail = errBody.detail
      }
    } catch {
      // Preserve HTTP status fallback
    }
    throw new ApiError(response.status, detail)
  }

  return (await response.json()) as T
}

export function fetchDashboard(): Promise<DashboardResponse> {
  return requestJson<DashboardResponse>('/api/v1/dashboard')
}

export function fetchNodeTelemetry(
  nodeId: string,
  limit: number = 100,
): Promise<TelemetryPoint[]> {
  const encodedId = encodeURIComponent(nodeId)
  return requestJson<TelemetryPoint[]>(
    `/api/v1/nodes/${encodedId}/telemetry?limit=${limit}`,
  )
}

export function postTelemetry(
  payload: TelemetryIngestRequest,
): Promise<TelemetryIngestResponse> {
  return requestJson<TelemetryIngestResponse>('/api/v1/telemetry', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function ackAlert(alertId: number): Promise<Alert> {
  return requestJson<Alert>(`/api/v1/alerts/${alertId}/ack`, {
    method: 'POST',
  })
}

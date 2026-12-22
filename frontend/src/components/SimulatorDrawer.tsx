import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  CheckCircle2,
  CloudRainWind,
  Copy,
  Cpu,
  Loader2,
  Radio,
  Send,
  ShieldAlert,
  TrendingUp,
  Wifi,
  X,
} from 'lucide-react'
import { ApiError, postTelemetry } from '../lib/api'
import type {
  RainfallLevel,
  TelemetryIngestRequest,
  TelemetryIngestResponse,
} from '../types/telemetry'

interface SimulatorDrawerProps {
  isOpen: boolean
  onClose: () => void
  onTelemetrySent: () => Promise<void>
}

type TargetNode = 'DRAIN-01' | 'BORE-01'

interface InspectorResponse {
  ok: boolean
  statusCode: number
  statusText: string
  latencyMs: number
  body: TelemetryIngestResponse | TelemetryIngestResponse[] | { error: string }
}

const RAINFALL_OPTIONS: { value: RainfallLevel; label: string }[] = [
  { value: 'none', label: 'none' },
  { value: 'light', label: 'light' },
  { value: 'heavy', label: 'heavy' },
]

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function getLevelFeedback(level: number): {
  label: string
  badgeClass: string
  trackVar: string
} {
  if (level >= 85) {
    return {
      label: 'CRITICAL (≥85%)',
      badgeClass: 'border-crit/40 bg-crit/12 text-rose-300',
      trackVar: 'var(--color-crit)',
    }
  }
  if (level >= 60) {
    return {
      label: 'WARNING (60–84%)',
      badgeClass: 'border-warn/35 bg-warn/12 text-amber-300',
      trackVar: 'var(--color-warn)',
    }
  }
  return {
    label: 'NORMAL (<60%)',
    badgeClass: 'border-safe/30 bg-safe/10 text-emerald-300',
    trackVar: 'var(--color-safe)',
  }
}

function renderHighlightedJson(value: unknown): ReactNode[] {
  const formatted = JSON.stringify(value, null, 2)
  const tokenRegex =
    /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g

  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(formatted)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(formatted.slice(lastIndex, match.index))
    }

    const token = match[0]
    let className = 'text-amber-300'
    if (token.startsWith('"')) {
      className = token.endsWith(':') ? 'text-cyan-glow' : 'text-emerald-300'
    } else if (token === 'true' || token === 'false') {
      className = token === 'true' ? 'text-cyan-glow' : 'text-slate-blue'
    } else if (token === 'null') {
      className = 'text-muted-blue'
    }

    nodes.push(
      <span key={`${match.index}-${token}`} className={className}>
        {token}
      </span>,
    )
    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < formatted.length) {
    nodes.push(formatted.slice(lastIndex))
  }

  return nodes
}

export function SimulatorDrawer({
  isOpen,
  onClose,
  onTelemetrySent,
}: SimulatorDrawerProps) {
  const [targetNode, setTargetNode] = useState<TargetNode>('DRAIN-01')
  const [waterLevel, setWaterLevel] = useState<number>(32)
  const [rainfall, setRainfall] = useState<RainfallLevel>('none')
  const [coverOpen, setCoverOpen] = useState<boolean>(false)

  const [isSending, setIsSending] = useState<boolean>(false)
  const [activeScenario, setActiveScenario] = useState<string | null>(null)
  const [burstStepText, setBurstStepText] = useState<string | null>(null)
  const [burstProgressPct, setBurstProgressPct] = useState<number>(0)

  const [lastOutboundPayload, setLastOutboundPayload] = useState<
    TelemetryIngestRequest | TelemetryIngestRequest[] | null
  >(null)
  const [lastResponse, setLastResponse] = useState<InspectorResponse | null>(null)
  const [copiedTarget, setCopiedTarget] = useState<'request' | 'response' | null>(null)

  const closeButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!isOpen) return

    closeButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const liveManualPayload = useMemo<TelemetryIngestRequest>(() => {
    if (targetNode === 'DRAIN-01') {
      return {
        node_id: 'DRAIN-01',
        water_level_pct: waterLevel,
        rainfall,
      }
    }
    return {
      node_id: 'BORE-01',
      cover_open: coverOpen,
    }
  }, [targetNode, waterLevel, rainfall, coverOpen])

  const displayedOutbound = lastOutboundPayload ?? liveManualPayload
  const levelFeedback = getLevelFeedback(waterLevel)

  const transmitSingle = async (
    payload: TelemetryIngestRequest,
  ): Promise<TelemetryIngestResponse> => {
    setLastOutboundPayload(payload)
    const startedAt = performance.now()
    try {
      const data = await postTelemetry(payload)
      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt))
      setLastResponse({
        ok: true,
        statusCode: 200,
        statusText: 'OK',
        latencyMs,
        body: data,
      })
      return data
    } catch (err) {
      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt))
      const statusCode = err instanceof ApiError ? err.status : 0
      const message =
        err instanceof Error ? err.message : 'Network error reaching backend.'
      setLastResponse({
        ok: false,
        statusCode,
        statusText: statusCode ? `HTTP ${statusCode}` : 'NETWORK ERR',
        latencyMs,
        body: { error: message },
      })
      throw err
    }
  }

  const handleManualSend = async () => {
    if (isSending) return
    setIsSending(true)
    setActiveScenario('manual')
    setBurstStepText(null)
    try {
      await transmitSingle(liveManualPayload)
      await onTelemetrySent()
    } catch {
      // Surfaced in JSON inspector
    } finally {
      setIsSending(false)
      setActiveScenario(null)
    }
  }

  const runNormalBaseline = async () => {
    if (isSending) return
    setIsSending(true)
    setActiveScenario('baseline')
    setBurstStepText(null)

    const drainPayload: TelemetryIngestRequest = {
      node_id: 'DRAIN-01',
      water_level_pct: 32,
      rainfall: 'none',
    }
    const borePayload: TelemetryIngestRequest = {
      node_id: 'BORE-01',
      cover_open: false,
    }

    setWaterLevel(32)
    setRainfall('none')
    setCoverOpen(false)
    setLastOutboundPayload([drainPayload, borePayload])

    const startedAt = performance.now()
    try {
      const [resDrain, resBore] = await Promise.all([
        postTelemetry(drainPayload),
        postTelemetry(borePayload),
      ])
      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt))
      setLastResponse({
        ok: true,
        statusCode: 200,
        statusText: 'OK',
        latencyMs,
        body: [resDrain, resBore],
      })
      await onTelemetrySent()
    } catch (err) {
      const latencyMs = Math.max(1, Math.round(performance.now() - startedAt))
      const statusCode = err instanceof ApiError ? err.status : 0
      setLastResponse({
        ok: false,
        statusCode,
        statusText: statusCode ? `HTTP ${statusCode}` : 'NETWORK ERR',
        latencyMs,
        body: {
          error: err instanceof Error ? err.message : 'Failed to reset baseline.',
        },
      })
    } finally {
      setIsSending(false)
      setActiveScenario(null)
    }
  }

  const runRapidRiseBurst = async () => {
    if (isSending) return
    setIsSending(true)
    setActiveScenario('rapid-rise')
    setTargetNode('DRAIN-01')

    const steps = [45, 58, 68]
    try {
      for (let i = 0; i < steps.length; i++) {
        const level = steps[i]
        setWaterLevel(level)
        setRainfall('heavy')
        setBurstProgressPct(Math.round(((i + 1) / steps.length) * 100))
        setBurstStepText(
          `Step ${i + 1}/3: POST DRAIN-01 (${level}%, heavy rainfall)...`,
        )
        await transmitSingle({
          node_id: 'DRAIN-01',
          water_level_pct: level,
          rainfall: 'heavy',
        })
        await onTelemetrySent()

        if (i < steps.length - 1) {
          await waitMs(400)
        }
      }
      setBurstStepText(
        '3-step rapid rise sequence complete (45% → 58% → 68%) — high rate_of_rise triggered.',
      )
    } catch {
      setBurstStepText('Rapid rise sequence aborted due to network error.')
    } finally {
      setIsSending(false)
      setActiveScenario(null)
    }
  }

  const runHeavyMonsoonOverflow = async () => {
    if (isSending) return
    setIsSending(true)
    setActiveScenario('overflow')
    setBurstStepText(null)
    setTargetNode('DRAIN-01')
    setWaterLevel(91)
    setRainfall('heavy')

    try {
      await transmitSingle({
        node_id: 'DRAIN-01',
        water_level_pct: 91,
        rainfall: 'heavy',
      })
      await onTelemetrySent()
    } catch {
      // Surfaced in JSON inspector
    } finally {
      setIsSending(false)
      setActiveScenario(null)
    }
  }

  const runBorewellTamper = async () => {
    if (isSending) return
    setIsSending(true)
    setActiveScenario('tamper')
    setBurstStepText(null)
    setTargetNode('BORE-01')
    setCoverOpen(true)

    try {
      await transmitSingle({
        node_id: 'BORE-01',
        cover_open: true,
      })
      await onTelemetrySent()
    } catch {
      // Surfaced in JSON inspector
    } finally {
      setIsSending(false)
      setActiveScenario(null)
    }
  }

  const handleCopyJson = async (target: 'request' | 'response') => {
    const dataToCopy =
      target === 'request' ? displayedOutbound : lastResponse?.body ?? null
    if (!dataToCopy) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(dataToCopy, null, 2))
      setCopiedTarget(target)
      window.setTimeout(() => setCopiedTarget(null), 1600)
    } catch {
      // Clipboard blocked in restricted contexts
    }
  }

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={[
          'fixed inset-0 z-40 bg-abyss/75 backdrop-blur-sm transition-opacity duration-200 ease-noomo',
          isOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0',
        ].join(' ')}
      />

      <aside
        id="esp32-simulator-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="simulator-drawer-title"
        aria-hidden={!isOpen}
        className={[
          'fixed inset-y-0 right-0 z-50 flex h-full w-full max-w-[460px] flex-col overflow-hidden border-l border-slate-blue/20 bg-surface-1 shadow-drawer transition-transform duration-300 ease-noomo sm:inset-y-3 sm:right-3 sm:h-[calc(100%-1.5rem)] sm:rounded-2xl sm:border',
          isOpen ? 'translate-x-0' : 'translate-x-[108%]',
        ].join(' ')}
      >
        {/* Header */}
        <div className="border-b border-slate-blue/15 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-blue/20 bg-surface-3 text-cyan-glow">
                <Cpu className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="simulator-drawer-title"
                  className="font-display text-sm font-semibold text-ice sm:text-base"
                >
                  ESP32 Telemetry Simulator
                </h2>
                <p className="font-mono text-[11px] text-slate-blue">
                  Ward 5 manual &amp; scenario packet injector
                </p>
              </div>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close simulator drawer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-blue/20 text-slate-blue transition-colors duration-150 hover:border-slate-blue/40 hover:bg-surface-2 hover:text-ice"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 rounded-xl border border-safe/25 bg-safe/8 p-3">
            <div className="flex items-center gap-2">
              <Wifi className="h-3.5 w-3.5 text-safe" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold text-emerald-300">
                Live Wokwi MQTT bridge active on backend
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-blue">
              Manual controls trigger instant scenarios via{' '}
              <span className="font-mono text-ice">POST /api/v1/telemetry</span>.
            </p>
          </div>
        </div>

        {/* Scrollable Controls */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <section aria-label="One-click demo scenarios">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-slate-blue">
                Demo Scenarios
              </span>
              <span className="font-mono text-[10px] text-muted-blue">
                Instant Dispatch
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={isSending}
                onClick={() => void runNormalBaseline()}
                className="flex flex-col justify-between rounded-xl border border-slate-blue/15 bg-surface-2 p-3 text-left transition-all duration-150 hover:border-safe/45 hover:bg-surface-3 active:scale-[0.99] disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <CheckCircle2 className="h-4 w-4 text-safe" aria-hidden="true" />
                  <span className="rounded border border-safe/30 bg-safe/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                    NORMAL
                  </span>
                </div>
                <div className="mt-2">
                  <p className="font-display text-xs font-semibold text-ice">
                    Normal Baseline
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-blue">
                    32% none · Sealed
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isSending}
                onClick={() => void runRapidRiseBurst()}
                className="flex flex-col justify-between rounded-xl border border-slate-blue/15 bg-surface-2 p-3 text-left transition-all duration-150 hover:border-warn/50 hover:bg-surface-3 active:scale-[0.99] disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <TrendingUp className="h-4 w-4 text-warn" aria-hidden="true" />
                  <span className="rounded border border-warn/35 bg-warn/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                    3-STEP
                  </span>
                </div>
                <div className="mt-2">
                  <p className="font-display text-xs font-semibold text-ice">
                    Rapid Rise / Blockage
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-blue">
                    45→58→68% (400ms)
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isSending}
                onClick={() => void runHeavyMonsoonOverflow()}
                className="flex flex-col justify-between rounded-xl border border-slate-blue/15 bg-surface-2 p-3 text-left transition-all duration-150 hover:border-crit/50 hover:bg-surface-3 active:scale-[0.99] disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <CloudRainWind className="h-4 w-4 text-crit" aria-hidden="true" />
                  <span className="rounded border border-crit/35 bg-crit/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                    CRITICAL
                  </span>
                </div>
                <div className="mt-2">
                  <p className="font-display text-xs font-semibold text-ice">
                    Monsoon Overflow
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-blue">
                    DRAIN-01 · 91% heavy
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isSending}
                onClick={() => void runBorewellTamper()}
                className="flex flex-col justify-between rounded-xl border border-slate-blue/15 bg-surface-2 p-3 text-left transition-all duration-150 hover:border-crit/50 hover:bg-surface-3 active:scale-[0.99] disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <ShieldAlert className="h-4 w-4 text-crit" aria-hidden="true" />
                  <span className="rounded border border-crit/35 bg-crit/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                    UNSAFE
                  </span>
                </div>
                <div className="mt-2">
                  <p className="font-display text-xs font-semibold text-ice">
                    Borewell Tamper
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-blue">
                    BORE-01 · Cover open
                  </p>
                </div>
              </button>
            </div>

            {burstStepText && (
              <div
                role="status"
                aria-live="polite"
                className="mt-2.5 rounded-xl border border-warn/30 bg-warn/10 p-3"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-amber-200">
                  <span className="flex items-center gap-1.5">
                    {activeScenario === 'rapid-rise' && (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin text-warn"
                        aria-hidden="true"
                      />
                    )}
                    <span>{burstStepText}</span>
                  </span>
                  <span className="tabular-telemetry">{burstProgressPct}%</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-1">
                  <div
                    className="h-full rounded-full bg-warn transition-all duration-200"
                    style={{ width: `${burstProgressPct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Manual Controls */}
          <section
            aria-label="Manual telemetry controls"
            className="space-y-3.5 rounded-xl border border-slate-blue/15 bg-surface-2 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-slate-blue">
                Manual Calibration
              </span>
              <div
                role="tablist"
                aria-label="Active manual target node"
                className="inline-flex rounded-lg border border-slate-blue/15 bg-surface-1 p-0.5"
              >
                {(['DRAIN-01', 'BORE-01'] as const).map((nodeId) => (
                  <button
                    key={nodeId}
                    type="button"
                    role="tab"
                    aria-selected={targetNode === nodeId}
                    onClick={() => {
                      setTargetNode(nodeId)
                      setLastOutboundPayload(null)
                    }}
                    className={[
                      'rounded-md px-2.5 py-0.5 font-mono text-[11px] font-semibold transition-all duration-150',
                      targetNode === nodeId
                        ? 'bg-surface-3 text-cyan-glow'
                        : 'text-slate-blue hover:text-ice',
                    ].join(' ')}
                  >
                    {nodeId}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={[
                'rounded-xl border p-3.5 transition-colors duration-150',
                targetNode === 'DRAIN-01'
                  ? 'border-cyan-glow/35 bg-surface-1'
                  : 'border-slate-blue/12 bg-surface-1/60',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="drain-level-slider"
                  className="text-xs font-medium text-slate-blue"
                >
                  Drainage Water Level
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className={[
                      'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold',
                      levelFeedback.badgeClass,
                    ].join(' ')}
                  >
                    {levelFeedback.label}
                  </span>
                  <span className="tabular-telemetry font-mono text-sm font-bold text-ice">
                    {waterLevel}%
                  </span>
                </div>
              </div>

              <div className="mt-2.5">
                <input
                  id="drain-level-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={waterLevel}
                  onChange={(e) => {
                    setTargetNode('DRAIN-01')
                    setWaterLevel(Number(e.target.value))
                    setLastOutboundPayload(null)
                  }}
                  className="esp32-slider w-full"
                  style={{
                    background: `linear-gradient(to right, ${levelFeedback.trackVar} 0%, ${levelFeedback.trackVar} ${waterLevel}%, var(--bg-surface-3) ${waterLevel}%, var(--bg-surface-3) 100%)`,
                  }}
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted-blue">
                  <span>0%</span>
                  <span className="text-amber-300/80">60% Warn</span>
                  <span className="text-rose-300/80">85% Crit</span>
                  <span>100%</span>
                </div>
              </div>

              <div className="mt-3">
                <span className="block text-xs font-medium text-slate-blue">
                  Rainfall Intensity
                </span>
                <div
                  role="radiogroup"
                  aria-label="Rainfall intensity"
                  className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-slate-blue/15 bg-surface-2 p-1"
                >
                  {RAINFALL_OPTIONS.map((opt) => {
                    const active = rainfall === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setTargetNode('DRAIN-01')
                          setRainfall(opt.value)
                          setLastOutboundPayload(null)
                        }}
                        className={[
                          'rounded-md py-1.5 font-mono text-xs font-semibold uppercase transition-all duration-150',
                          active
                            ? 'bg-surface-3 text-cyan-glow'
                            : 'text-slate-blue hover:text-ice',
                        ].join(' ')}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div
              className={[
                'rounded-xl border p-3.5 transition-colors duration-150',
                targetNode === 'BORE-01'
                  ? 'border-cyan-glow/35 bg-surface-1'
                  : 'border-slate-blue/12 bg-surface-1/60',
              ].join(' ')}
            >
              <span className="block text-xs font-medium text-slate-blue">
                Borewell Magnetic Reed Switch
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={!coverOpen}
                  onClick={() => {
                    setTargetNode('BORE-01')
                    setCoverOpen(false)
                    setLastOutboundPayload(null)
                  }}
                  className={[
                    'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all duration-150',
                    !coverOpen
                      ? 'border-safe/45 bg-safe/12 text-emerald-200'
                      : 'border-slate-blue/15 bg-surface-2 text-slate-blue hover:text-ice',
                  ].join(' ')}
                >
                  <span className="font-mono text-[11px] font-semibold">
                    Closed / SECURE
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] opacity-75">
                    cover_open: false
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={coverOpen}
                  onClick={() => {
                    setTargetNode('BORE-01')
                    setCoverOpen(true)
                    setLastOutboundPayload(null)
                  }}
                  className={[
                    'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all duration-150',
                    coverOpen
                      ? 'border-crit/45 bg-crit/12 text-rose-200'
                      : 'border-slate-blue/15 bg-surface-2 text-slate-blue hover:text-ice',
                  ].join(' ')}
                >
                  <span className="font-mono text-[11px] font-semibold">
                    Open / UNSAFE
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] opacity-75">
                    cover_open: true
                  </span>
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={isSending}
              onClick={() => void handleManualSend()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-glow/40 bg-cyan-glow px-4 py-2.5 text-sm font-semibold text-abyss transition-all duration-150 hover:bg-cyan-glow/90 active:scale-[0.99] disabled:opacity-60"
            >
              {isSending && activeScenario === 'manual' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : targetNode === 'DRAIN-01' ? (
                <Send className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Radio className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Send Telemetry</span>
              <span className="rounded-md bg-abyss/15 px-1.5 py-0.5 font-mono text-[11px]">
                {targetNode}
              </span>
            </button>
          </section>
        </div>

        {/* Live JSON Payload Inspector */}
        <section
          aria-label="Live JSON payload inspector"
          className="border-t border-slate-blue/15 bg-abyss px-5 py-3.5"
        >
          <div className="rounded-xl border border-slate-blue/20 bg-ink-800 p-3 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-blue/15 pb-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-glow">
                  POST
                </span>
                <span className="text-ice">/api/v1/telemetry</span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyJson('request')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-blue/20 bg-surface-2 px-2 py-0.5 text-[10px] text-slate-blue transition-colors duration-150 hover:border-slate-blue/40 hover:text-ice"
              >
                {copiedTarget === 'request' ? (
                  <>
                    <Check className="h-3 w-3 text-safe" aria-hidden="true" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>

            <pre className="mt-2 max-h-20 overflow-auto leading-relaxed text-slate-blue">
              <code>{renderHighlightedJson(displayedOutbound)}</code>
            </pre>

            <div className="mt-2.5 border-t border-slate-blue/15 pt-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-[0.06em] text-muted-blue">
                  HTTP Response
                </span>

                {lastResponse ? (
                  <div className="flex items-center gap-2">
                    <span className="tabular-telemetry text-[10px] text-slate-blue">
                      {lastResponse.latencyMs} ms
                    </span>
                    <span
                      className={[
                        'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                        lastResponse.ok
                          ? 'border-safe/30 bg-safe/10 text-emerald-300'
                          : 'border-crit/35 bg-crit/12 text-rose-300',
                      ].join(' ')}
                    >
                      {lastResponse.ok
                        ? `${lastResponse.statusCode} ${lastResponse.statusText}`
                        : lastResponse.statusText}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyJson('response')}
                      aria-label="Copy response JSON"
                      className="inline-flex items-center rounded border border-slate-blue/20 p-1 text-slate-blue hover:border-slate-blue/40 hover:text-ice"
                    >
                      {copiedTarget === 'response' ? (
                        <Check className="h-3 w-3 text-safe" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                ) : (
                  <span className="text-[10px] text-muted-blue">
                    Awaiting transmission
                  </span>
                )}
              </div>

              <pre className="mt-1.5 max-h-28 overflow-auto leading-relaxed text-slate-blue">
                <code>
                  {lastResponse
                    ? renderHighlightedJson(lastResponse.body)
                    : '// Dispatch a scenario or manual packet to inspect server response'}
                </code>
              </pre>
            </div>
          </div>
        </section>
      </aside>
    </>
  )
}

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
      badgeClass: 'border-crit/40 bg-crit/15 text-red-300',
      trackVar: 'var(--color-crit)',
    }
  }
  if (level >= 60) {
    return {
      label: 'WARNING (60–84%)',
      badgeClass: 'border-warn/35 bg-warn/15 text-amber-300',
      trackVar: 'var(--color-warn)',
    }
  }
  return {
    label: 'SAFE (<60%)',
    badgeClass: 'border-safe/35 bg-safe/12 text-emerald-300',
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
    let className = 'text-warn'
    if (token.startsWith('"')) {
      className = token.endsWith(':') ? 'text-electric' : 'text-safe'
    } else if (token === 'true' || token === 'false') {
      className = token === 'true' ? 'text-electric' : 'text-slate-blue'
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
      // Error surfaced cleanly in JSON inspector
    } finally {
      setIsSending(false)
      setActiveScenario(null)
    }
  }

  // Scenario 1 — Normal Baseline (32%, none + cover_open: false)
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

  // Scenario 2 — Rapid Rise / Blockage (3 sequential payloads: 45% -> 58% -> 68%, heavy, 400ms apart)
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

  // Scenario 3 — Heavy Monsoon Overflow (91%, heavy)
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

  // Scenario 4 — Open Borewell Tamper (cover_open: true)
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
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={[
          'fixed inset-0 z-40 bg-abyss/70 backdrop-blur-sm transition-opacity duration-500 ease-noomo',
          isOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0',
        ].join(' ')}
      />

      {/* Slide-Over Panel */}
      <aside
        id="esp32-simulator-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="simulator-drawer-title"
        aria-hidden={!isOpen}
        className={[
          'fixed inset-y-0 right-0 z-50 flex h-full w-full max-w-[480px] flex-col border-l border-electric/20 bg-surface-1/95 backdrop-blur-2xl shadow-drawer transition-transform duration-500 ease-noomo',
          isOpen ? 'translate-x-0' : 'translate-x-full',
        ].join(' ')}
      >
        {/* Header */}
        <div className="border-b border-electric/15 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-electric/35 bg-cobalt/20 text-electric shadow-electric-glow">
                <Cpu className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="simulator-drawer-title"
                  className="font-display text-sm font-bold tracking-[0.04em] text-ice sm:text-base"
                >
                  SIMULATOR
                </h2>
                <p className="font-mono text-[10px] tracking-[0.1em] text-slate-blue">
                  Virtual ESP32 Telemetry Controls • Yelahanka Ward 5
                </p>
              </div>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close simulator drawer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-electric/15 text-slate-blue transition-colors duration-300 ease-noomo hover:border-electric/45 hover:bg-surface-2 hover:text-ice"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 1. Live Source Indicator Banner */}
          <div className="mt-3.5 rounded-xl border border-safe/30 bg-safe/10 p-3">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-signal-ping rounded-full bg-safe" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-safe" />
              </span>
              <Wifi className="h-3.5 w-3.5 text-safe" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold text-safe">
                Live Wokwi MQTT bridge active on backend
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-blue">
              Manual controls below let the review panel trigger instant scenarios
              at any time via <span className="font-mono text-ice">POST /api/v1/telemetry</span>.
            </p>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 2. One-Click Demo Scenario Buttons */}
          <section aria-label="One-click demo scenarios">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-electric">
                One-Click Demo Scenarios
              </span>
              <span className="font-mono text-[10px] text-muted-blue">
                INSTANT DISPATCH
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {/* Normal Baseline */}
              <button
                type="button"
                disabled={isSending}
                onClick={() => void runNormalBaseline()}
                className="group flex flex-col justify-between rounded-xl border border-safe/25 bg-surface-2/75 p-3 text-left transition-all duration-300 ease-noomo hover:border-safe/55 hover:bg-surface-2 disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <CheckCircle2 className="h-4 w-4 text-safe" aria-hidden="true" />
                  <span className="rounded-full border border-safe/30 bg-safe/12 px-2 py-0.5 font-mono text-[9px] font-semibold text-safe">
                    NORMAL
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-xs font-semibold text-ice">
                    Normal Baseline
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-blue">
                    32% none • Cover closed
                  </p>
                </div>
              </button>

              {/* Rapid Rise / Blockage (WARNING) */}
              <button
                type="button"
                disabled={isSending}
                onClick={() => void runRapidRiseBurst()}
                className="group flex flex-col justify-between rounded-xl border border-warn/30 bg-surface-2/75 p-3 text-left transition-all duration-300 ease-noomo hover:border-warn/60 hover:bg-surface-2 disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <TrendingUp className="h-4 w-4 text-warn" aria-hidden="true" />
                  <span className="rounded-full border border-warn/35 bg-warn/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-warn">
                    WARNING • 3-STEP
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-xs font-semibold text-ice">
                    Rapid Rise / Blockage
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-blue">
                    45% → 58% → 68% (400ms)
                  </p>
                </div>
              </button>

              {/* Heavy Monsoon Overflow (CRITICAL) */}
              <button
                type="button"
                disabled={isSending}
                onClick={() => void runHeavyMonsoonOverflow()}
                className="group flex flex-col justify-between rounded-xl border border-crit/30 bg-surface-2/75 p-3 text-left transition-all duration-300 ease-noomo hover:border-crit/60 hover:bg-surface-2 disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <CloudRainWind className="h-4 w-4 text-crit" aria-hidden="true" />
                  <span className="rounded-full border border-crit/35 bg-crit/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-crit">
                    CRITICAL
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-xs font-semibold text-ice">
                    Heavy Monsoon Overflow
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-blue">
                    DRAIN-01 • 91% heavy
                  </p>
                </div>
              </button>

              {/* Open Borewell Tamper (UNSAFE) */}
              <button
                type="button"
                disabled={isSending}
                onClick={() => void runBorewellTamper()}
                className="group flex flex-col justify-between rounded-xl border border-crit/30 bg-surface-2/75 p-3 text-left transition-all duration-300 ease-noomo hover:border-crit/60 hover:bg-surface-2 disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <ShieldAlert className="h-4 w-4 text-crit" aria-hidden="true" />
                  <span className="rounded-full border border-crit/35 bg-crit/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-crit">
                    UNSAFE
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-xs font-semibold text-ice">
                    Open Borewell Tamper
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-blue">
                    BORE-01 • cover_open: true
                  </p>
                </div>
              </button>
            </div>

            {burstStepText && (
              <div
                role="status"
                aria-live="polite"
                className="mt-3 rounded-xl border border-warn/30 bg-warn/10 p-3"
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
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-abyss/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-warn to-crit transition-all duration-300 ease-noomo"
                    style={{ width: `${burstProgressPct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* 3. Manual Controls */}
          <section
            aria-label="Manual telemetry controls"
            className="space-y-4 rounded-2xl border border-electric/15 bg-surface-2/60 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-electric">
                Manual Controls
              </span>
              <div
                role="tablist"
                aria-label="Active manual target node"
                className="inline-flex rounded-full border border-electric/15 bg-surface-1/80 p-0.5"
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
                      'rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold transition-all duration-300 ease-noomo',
                      targetNode === nodeId
                        ? 'bg-cobalt text-ice shadow-electric-glow'
                        : 'text-slate-blue hover:text-ice',
                    ].join(' ')}
                  >
                    {nodeId}
                  </button>
                ))}
              </div>
            </div>

            {/* Drainage Water Level Slider (0–100%) */}
            <div
              className={[
                'rounded-xl border p-3.5 transition-colors duration-300 ease-noomo',
                targetNode === 'DRAIN-01'
                  ? 'border-electric/35 bg-surface-1/75'
                  : 'border-electric/10 bg-surface-1/40',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="drain-level-slider"
                  className="text-xs font-medium text-slate-blue"
                >
                  Drainage Water Level (DRAIN-01)
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className={[
                      'rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold',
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

              <div className="mt-3">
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
                    background: `linear-gradient(to right, ${levelFeedback.trackVar} 0%, ${levelFeedback.trackVar} ${waterLevel}%, var(--bg-surface-2) ${waterLevel}%, var(--bg-surface-2) 100%)`,
                  }}
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted-blue">
                  <span className="text-safe/80">0% SAFE</span>
                  <span className="text-warn/85">60% WARN</span>
                  <span className="text-crit/85">85% CRIT</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Rainfall Segmented Selector */}
              <div className="mt-3.5">
                <span className="block text-xs font-medium text-slate-blue">
                  Rainfall Intensity
                </span>
                <div
                  role="radiogroup"
                  aria-label="Rainfall intensity"
                  className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl border border-electric/15 bg-abyss/60 p-1"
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
                          'rounded-lg py-1.5 font-mono text-xs font-semibold uppercase transition-all duration-300 ease-noomo',
                          active
                            ? 'bg-cobalt text-ice shadow-electric-glow'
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

            {/* Borewell Magnetic Reed Switch Toggle */}
            <div
              className={[
                'rounded-xl border p-3.5 transition-colors duration-300 ease-noomo',
                targetNode === 'BORE-01'
                  ? 'border-electric/35 bg-surface-1/75'
                  : 'border-electric/10 bg-surface-1/40',
              ].join(' ')}
            >
              <span className="block text-xs font-medium text-slate-blue">
                Borewell Magnetic Reed Switch (BORE-01)
              </span>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={!coverOpen}
                  onClick={() => {
                    setTargetNode('BORE-01')
                    setCoverOpen(false)
                    setLastOutboundPayload(null)
                  }}
                  className={[
                    'flex flex-col items-start rounded-xl border p-2.5 text-left transition-all duration-300 ease-noomo',
                    !coverOpen
                      ? 'border-safe/50 bg-safe/15 text-emerald-200'
                      : 'border-electric/15 bg-surface-2/60 text-slate-blue hover:text-ice',
                  ].join(' ')}
                >
                  <span className="font-mono text-[11px] font-bold">
                    Cover Closed / SECURE
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] opacity-80">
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
                    'flex flex-col items-start rounded-xl border p-2.5 text-left transition-all duration-300 ease-noomo',
                    coverOpen
                      ? 'border-crit/55 bg-crit/15 text-red-200'
                      : 'border-electric/15 bg-surface-2/60 text-slate-blue hover:text-ice',
                  ].join(' ')}
                >
                  <span className="font-mono text-[11px] font-bold">
                    Cover Open / UNSAFE
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] opacity-80">
                    cover_open: true
                  </span>
                </button>
              </div>
            </div>

            {/* Primary "Send Telemetry" Pill Button */}
            <button
              type="button"
              disabled={isSending}
              onClick={() => void handleManualSend()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-electric/45 bg-cobalt px-5 py-2.5 text-sm font-semibold text-ice shadow-electric-glow transition-all duration-300 ease-noomo hover:border-electric hover:bg-cobalt/90 active:scale-[0.99] disabled:opacity-60"
            >
              {isSending && activeScenario === 'manual' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : targetNode === 'DRAIN-01' ? (
                <Send className="h-4 w-4 text-electric" aria-hidden="true" />
              ) : (
                <Radio className="h-4 w-4 text-electric" aria-hidden="true" />
              )}
              <span>Send Telemetry</span>
              <span className="rounded-full bg-abyss/40 px-2 py-0.5 font-mono text-[10px] text-electric">
                {targetNode}
              </span>
            </button>
          </section>
        </div>

        {/* 4. Live JSON Payload Inspector (ink-800 monospace box) */}
        <section
          aria-label="Live JSON payload inspector"
          className="border-t border-electric/20 bg-abyss px-5 py-4"
        >
          <div className="rounded-xl border border-electric/20 bg-ink-800 p-3.5 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2 border-b border-electric/15 pb-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-cobalt/25 px-1.5 py-0.5 text-[10px] font-semibold text-electric">
                  POST
                </span>
                <span className="text-ice">/api/v1/telemetry</span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyJson('request')}
                className="inline-flex items-center gap-1 rounded-full border border-electric/20 bg-surface-2 px-2.5 py-0.5 text-[10px] text-slate-blue transition-colors duration-300 ease-noomo hover:border-electric/45 hover:text-ice"
              >
                {copiedTarget === 'request' ? (
                  <>
                    <Check className="h-3 w-3 text-safe" aria-hidden="true" />
                    <span className="text-safe">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>

            <pre className="mt-2 max-h-24 overflow-auto leading-relaxed text-slate-blue">
              <code>{renderHighlightedJson(displayedOutbound)}</code>
            </pre>

            <div className="mt-3 border-t border-electric/15 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-[0.14em] text-muted-blue">
                  HTTP Response
                </span>

                {lastResponse ? (
                  <div className="flex items-center gap-2">
                    <span className="tabular-telemetry text-[10px] text-slate-blue">
                      {lastResponse.latencyMs} ms
                    </span>
                    <span
                      className={[
                        'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                        lastResponse.ok
                          ? 'border-safe/30 bg-safe/15 text-safe'
                          : 'border-crit/35 bg-crit/15 text-crit',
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
                      className="inline-flex items-center rounded-full border border-electric/15 p-1 text-slate-blue hover:border-electric/40 hover:text-ice"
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
                    AWAITING TRANSMISSION
                  </span>
                )}
              </div>

              <pre className="mt-2 max-h-32 overflow-auto leading-relaxed text-slate-blue">
                <code>
                  {lastResponse
                    ? renderHighlightedJson(lastResponse.body)
                    : '// Click a scenario button or "Send Telemetry" to inspect live backend response'}
                </code>
              </pre>
            </div>
          </div>
        </section>
      </aside>
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Cpu,
  MapPin,
  ShieldCheck,
  Waves,
} from 'lucide-react'
import { HydroWaveCanvas } from '../components/HydroWaveCanvas'
import { MagneticButton } from '../components/MagneticButton'
import { fetchDashboard } from '../lib/api'
import type { DashboardResponse } from '../types/telemetry'
import { statusBadgeClasses } from '../utils/formatters'
import { hasRecentReading } from '../utils/freshness'

interface LandingPageProps {
  onEnterDashboard: (options?: { openSimulator?: boolean }) => void
}

interface ArchitectureCard {
  index: string
  nodeTag: string
  title: string
  description: string
  metricHighlight: string
  icon: typeof Waves
}

const ARCHITECTURE_CARDS: ArchitectureCard[] = [
  {
    index: '01',
    nodeTag: 'DRAIN-01',
    title: 'Storm-Drain Early Warning',
    description:
      'Tracks ultrasonic water depth and Δh/Δt surge velocity across Ward 5 drains, flagging rapid blockages before street overflow crosses 85%.',
    metricHighlight: 'WARN 60% · CRIT 85% · SURGE ≥ 5.0 %/min',
    icon: Waves,
  },
  {
    index: '02',
    nodeTag: 'BORE-01',
    title: 'Borewell Hatch Integrity',
    description:
      'Monitors physical reed-switch continuity on Community Borewell #3, raising immediate UNSAFE alerts whenever the safety cover is opened.',
    metricHighlight: 'REAL-TIME TAMPER & CONTAMINATION GUARD',
    icon: ShieldCheck,
  },
  {
    index: '03',
    nodeTag: 'WARD 5 GIS',
    title: 'Geospatial & MQTT Telemetry',
    description:
      'Streams live Wokwi ESP32 packets over HiveMQ MQTT into FastAPI and PostgreSQL, mapped onto an interactive dark GIS view of Yelahanka.',
    metricHighlight: 'HIVEMQ MQTT · 3s POLLING · ESP32 SIMULATOR',
    icon: MapPin,
  },
]

function LandingEmblem() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="lp-shield-stroke"
          x1="4"
          y1="3"
          x2="32"
          y2="33"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--brand-accent)" />
          <stop offset="100%" stopColor="var(--brand-primary)" />
        </linearGradient>
      </defs>
      <path
        d="M18 3L30 7.8V17.4C30 24.9 24.9 30.8 18 33C11.1 30.8 6 24.9 6 17.4V7.8L18 3Z"
        fill="rgba(15, 25, 38, 0.9)"
        stroke="url(#lp-shield-stroke)"
        strokeWidth="1.5"
      />
      <path
        d="M18 10.5C18 10.5 13 16.4 13 20C13 22.8 15.2 25 18 25C20.8 25 23 22.8 23 20C23 16.4 18 10.5 18 10.5Z"
        stroke="var(--brand-accent)"
        strokeWidth="1.5"
        fill="rgba(34, 211, 238, 0.14)"
      />
    </svg>
  )
}

export function LandingPage({ onEnterDashboard }: LandingPageProps) {
  const [livePreview, setLivePreview] = useState<DashboardResponse | null>(null)
  const [previewError, setPreviewError] = useState<boolean>(false)
  const [cardsVisible, setCardsVisible] = useState<boolean>(false)
  const showcaseRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let active = true
    fetchDashboard()
      .then((data) => {
        if (!active) return
        setLivePreview(data)
        setPreviewError(false)
      })
      .catch(() => {
        if (!active) return
        setPreviewError(true)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const target = showcaseRef.current
    if (!target) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setCardsVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      { threshold: 0.15 },
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [])

  const drainNode = livePreview?.nodes.find((n) => n.id === 'DRAIN-01')
  const boreNode = livePreview?.nodes.find((n) => n.id === 'BORE-01')
  const recentCount = livePreview
    ? livePreview.nodes.filter(hasRecentReading).length
    : 0
  const totalNodes = livePreview ? Math.max(livePreview.nodes.length, 2) : 2

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-abyss text-ice">
      <HydroWaveCanvas />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_28%,rgba(6,11,18,0.82)_100%)]"
      />

      {/* Minimal Top Navigation */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-slate-blue/15 bg-abyss/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1360px] items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <div className="flex items-center gap-2.5">
            <LandingEmblem />
            <div className="flex items-baseline gap-2">
              <span className="font-display text-base font-semibold tracking-[-0.01em] text-ice">
                JalRaksha
              </span>
              <span className="font-mono text-[11px] text-muted-blue">
                Ward 5 · Yelahanka
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-blue/15 bg-surface-2 px-3 py-1.5 font-mono text-[11px] text-slate-blue md:inline-flex">
              <span
                aria-hidden="true"
                className={[
                  'h-1.5 w-1.5 rounded-full',
                  previewError
                    ? 'bg-offline'
                    : recentCount === totalNodes
                      ? 'bg-safe'
                      : 'bg-warn',
                ].join(' ')}
              />
              <span>13.134°N, 77.568°E · BLR</span>
            </div>

            <button
              type="button"
              onClick={() => onEnterDashboard()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-blue/25 bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-ice transition-all duration-200 ease-noomo hover:border-cyan-glow/50 hover:bg-surface-3 active:scale-[0.98]"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 text-cyan-glow" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10">
        <section className="mx-auto flex min-h-screen w-full max-w-[1200px] flex-col items-center justify-center px-5 pt-20 pb-14 text-center sm:px-8">
          <div
            className="reveal-fade-up inline-flex items-center gap-2 rounded-full border border-slate-blue/20 bg-surface-2/90 px-3.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-cyan-glow"
            style={{ animationDelay: '50ms' }}
          >
            <span>Community Water Infrastructure Monitoring</span>
          </div>

          <h1
            className="mt-6 max-w-4xl font-display font-bold leading-[1.05] tracking-[-0.03em] text-ice"
            style={{ fontSize: 'clamp(2.25rem, 5.2vw, 4.5rem)' }}
          >
            <span className="block overflow-hidden py-0.5">
              <span className="reveal-line" style={{ animationDelay: '120ms' }}>
                Early warning for{' '}
                <span className="text-cyan-glow">urban flooding.</span>
              </span>
            </span>
            <span className="block overflow-hidden py-0.5">
              <span className="reveal-line" style={{ animationDelay: '220ms' }}>
                Protection for{' '}
                <span className="text-teal-core">public borewells.</span>
              </span>
            </span>
          </h1>

          <p
            className="reveal-fade-up mt-5 max-w-xl text-sm leading-relaxed text-slate-blue sm:text-base"
            style={{ animationDelay: '320ms' }}
          >
            Real-time storm-drain surge telemetry (
            <span className="font-mono text-ice">DRAIN-01</span>) and magnetic
            reed-switch hatch monitoring (
            <span className="font-mono text-ice">BORE-01</span>) for Ward 5,
            Yelahanka, Bengaluru.
          </p>

          {/* Compact Live Telemetry Status Bar */}
          <div
            className="reveal-fade-up mt-7 inline-flex max-w-full flex-wrap items-center justify-center gap-x-3.5 gap-y-2 rounded-xl border border-slate-blue/20 bg-surface-2/95 px-4 py-2 font-mono text-xs shadow-glass-inner"
            style={{ animationDelay: '400ms' }}
          >
            <span className="inline-flex items-center gap-2 text-ice">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                {livePreview && recentCount > 0 && (
                  <span
                    className={[
                      'absolute inline-flex h-full w-full animate-signal-ping rounded-full',
                      recentCount === totalNodes ? 'bg-safe' : 'bg-warn',
                    ].join(' ')}
                  />
                )}
                <span
                  className={[
                    'relative inline-flex h-2 w-2 rounded-full',
                    previewError
                      ? 'bg-offline'
                      : recentCount === totalNodes
                        ? 'bg-safe'
                        : 'bg-warn',
                  ].join(' ')}
                />
              </span>
              <span className="font-medium">
                {livePreview
                  ? `Recent (30s): ${recentCount}/${totalNodes}`
                  : previewError
                    ? 'Backend standby'
                    : 'Syncing telemetry...'}
              </span>
            </span>

            {livePreview && (
              <>
                <span className="text-slate-blue/30" aria-hidden="true">
                  |
                </span>
                <span className="tabular-telemetry text-slate-blue">
                  DRAIN-01{' '}
                  <strong className="text-ice">
                    {drainNode?.latest?.water_level_pct !== null &&
                    drainNode?.latest?.water_level_pct !== undefined
                      ? `${drainNode.latest.water_level_pct.toFixed(1)}%`
                      : '—'}
                  </strong>
                </span>
                <span className="text-slate-blue/30" aria-hidden="true">
                  |
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-blue">
                  <span>BORE-01</span>
                  <span
                    className={[
                      'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                      statusBadgeClasses(boreNode?.status ?? 'SECURE'),
                    ].join(' ')}
                  >
                    {boreNode?.status ?? 'SECURE'}
                  </span>
                </span>
              </>
            )}
          </div>

          {/* Primary & Secondary CTAs */}
          <div
            className="reveal-fade-up mt-8 flex flex-wrap items-center justify-center gap-3.5"
            style={{ animationDelay: '480ms' }}
          >
            <MagneticButton
              strength={0.16}
              onClick={() => onEnterDashboard()}
              className="group inline-flex items-center gap-2.5 rounded-xl border border-cyan-glow/40 bg-cyan-glow px-6 py-3 text-sm font-semibold text-abyss shadow-electric-glow transition-all duration-200 ease-noomo hover:bg-cyan-glow/90 active:scale-[0.98]"
            >
              <span>Launch Command Center</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 ease-noomo group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </MagneticButton>

            <MagneticButton
              strength={0.12}
              onClick={() => onEnterDashboard({ openSimulator: true })}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-blue/25 bg-surface-2 px-5 py-3 text-sm font-medium text-ice transition-all duration-200 ease-noomo hover:border-slate-blue/45 hover:bg-surface-3 active:scale-[0.98]"
            >
              <Cpu className="h-4 w-4 text-cyan-glow" aria-hidden="true" />
              <span>Open ESP32 Simulator</span>
            </MagneticButton>
          </div>
        </section>

        {/* 3-Card Architecture Showcase */}
        <section
          ref={showcaseRef}
          aria-label="JalRaksha Telemetry Architecture"
          className="mx-auto w-full max-w-[1200px] px-5 py-16 sm:px-8"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-blue/15 pb-5">
            <div>
              <span className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-cyan-glow">
                Ward 5 Deployment Architecture
              </span>
              <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-[-0.02em] text-ice sm:text-3xl">
                Three-Layer Municipal Telemetry
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-blue">
              Unified storm-drain depth classification, physical borewell cover
              security, and live geospatial alerting.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {ARCHITECTURE_CARDS.map((card, idx) => {
              const Icon = card.icon
              return (
                <article
                  key={card.index}
                  style={{ transitionDelay: `${idx * 90}ms` }}
                  className={[
                    'glass-panel flex flex-col justify-between p-6 transition-all duration-500 ease-noomo',
                    cardsVisible
                      ? 'translate-y-0 opacity-100'
                      : 'translate-y-5 opacity-0',
                  ].join(' ')}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-medium text-cyan-glow">
                        {card.index} · {card.nodeTag}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-blue/20 bg-surface-3 text-cyan-glow">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>

                    <h3 className="mt-5 font-display text-lg font-semibold tracking-[-0.015em] text-ice">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-blue">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-slate-blue/12 pt-3.5 font-mono text-[11px] text-slate-blue">
                    {card.metricHighlight}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* Minimal Footer */}
        <footer className="border-t border-slate-blue/15 bg-surface-1/80">
          <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
            <div className="flex items-center gap-2.5">
              <LandingEmblem />
              <p className="font-mono text-xs text-slate-blue">
                JalRaksha · BMSIT&amp;M 1BSOP308 · Ward 5, Yelahanka, Bengaluru
              </p>
            </div>

            <button
              type="button"
              onClick={() => onEnterDashboard()}
              className="group inline-flex items-center gap-1.5 text-xs font-medium text-cyan-glow transition-colors duration-200 hover:text-ice"
            >
              <span>Open Live Dashboard</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </footer>
      </main>
    </div>
  )
}

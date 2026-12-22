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
    title: 'Storm-Drain Flood Early Warning',
    description:
      'Monitors ultrasonic water depth and Δh / Δt rate-of-rise velocity across Ward 5 storm drains, catching sudden blockages at ≥ 5.0 %/min before overflow crosses the 85% critical threshold.',
    metricHighlight: 'WARN ≥ 60% • CRIT ≥ 85% • SURGE ≥ 5.0 %/min',
    icon: Waves,
  },
  {
    index: '02',
    nodeTag: 'BORE-01',
    title: 'Borewell Contamination & Tamper Guard',
    description:
      'Protects Community Borewell #3 against hazardous cover openings and surface-runoff contamination using continuous magnetic reed-switch integrity monitoring with instant UNSAFE alerts.',
    metricHighlight: 'SUB-SECOND HATCH BREACH & QUALITY SAFETY',
    icon: ShieldCheck,
  },
  {
    index: '03',
    nodeTag: 'WARD 5 GIS',
    title: 'Geospatial Command & Wokwi MQTT',
    description:
      'Pairs a dark Leaflet GIS map of Yelahanka with live Wokwi ESP32 MQTT ingestion and an interactive hardware simulator drawer for real-time emergency drills.',
    metricHighlight: 'LIVE MQTT BRIDGE • 3s TELEMETRY POLLING',
    icon: MapPin,
  },
]

function LandingEmblem() {
  return (
    <svg
      width="32"
      height="32"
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
        <linearGradient
          id="lp-shield-fill"
          x1="18"
          y1="3"
          x2="18"
          y2="33"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--bg-surface-1)" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <path
        d="M18 3L30 7.8V17.4C30 24.9 24.9 30.8 18 33C11.1 30.8 6 24.9 6 17.4V7.8L18 3Z"
        fill="url(#lp-shield-fill)"
        stroke="url(#lp-shield-stroke)"
        strokeWidth="1.5"
      />
      <path
        d="M18 10.5C18 10.5 13 16.4 13 20C13 22.8 15.2 25 18 25C20.8 25 23 22.8 23 20C23 16.4 18 10.5 18 10.5Z"
        stroke="var(--brand-accent)"
        strokeWidth="1.5"
        fill="rgba(34, 211, 238, 0.16)"
      />
      <path
        d="M15.4 20.3C15.9 21.6 17.1 22.4 18.5 22.4"
        stroke="var(--text-primary)"
        strokeWidth="1.3"
        strokeLinecap="round"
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
  const nodesOnline = livePreview ? livePreview.nodes.length : 0

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-abyss text-ice">
      <HydroWaveCanvas />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_22%,rgba(4,8,15,0.82)_100%)]"
      />

      {/* Minimal Top HUD */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-teal-core/15 bg-abyss/60 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <LandingEmblem />
            <div className="flex items-baseline gap-2">
              <span className="font-display text-base font-bold tracking-[0.04em] text-ice">
                JALRAKSHA
              </span>
              <span className="font-mono text-[11px] font-medium text-cyan-glow/85">
                // WARD 5 COMMAND
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-teal-core/20 bg-surface-2/80 px-3.5 py-1.5 font-mono text-[11px] text-slate-blue backdrop-blur-md md:inline-flex">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span
                  className={[
                    'absolute inline-flex h-full w-full animate-signal-ping rounded-full',
                    previewError ? 'bg-warn' : 'bg-safe',
                  ].join(' ')}
                />
                <span
                  className={[
                    'relative inline-flex h-2 w-2 rounded-full',
                    previewError ? 'bg-warn' : 'bg-safe',
                  ].join(' ')}
                />
              </span>
              <span>YELAHANKA, BLR • 13.134°N, 77.568°E</span>
            </div>

            <button
              type="button"
              onClick={() => onEnterDashboard()}
              className="inline-flex items-center gap-2 rounded-full border border-teal-core/35 bg-surface-2/85 px-4 py-1.5 font-mono text-xs font-medium text-ice backdrop-blur-md transition-all duration-300 ease-noomo hover:border-cyan-glow hover:bg-surface-3 hover:shadow-teal-glow"
            >
              <span>Enter Command Center</span>
              <ArrowRight className="h-3.5 w-3.5 text-cyan-glow" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Spatial Viewport Corner Micro-Labels */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-5 left-8 z-20 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-muted-blue xl:block"
      >
        BMSIT&amp;M 1BSOP308 // WARD-05 YELAHANKA
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-8 bottom-5 z-20 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-muted-blue xl:block"
      >
        SCROLL TO INSPECT TELEMETRY STACK ↓
      </div>

      {/* Hero Section */}
      <main className="relative z-10">
        <section className="mx-auto flex min-h-screen w-full max-w-[1320px] flex-col items-center justify-center px-5 pt-24 pb-16 text-center sm:px-8">
          <div
            className="reveal-fade-up inline-flex items-center gap-2 rounded-full border border-teal-core/30 bg-surface-2/80 px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-cyan-glow backdrop-blur-md"
            style={{ animationDelay: '60ms' }}
          >
            <span>[ REAL-TIME FLOOD &amp; BOREWELL SAFETY TELEMETRY ]</span>
          </div>

          <h1
            className="mt-7 max-w-5xl font-display font-bold uppercase leading-[1.03] tracking-[-0.03em] text-ice"
            style={{ fontSize: 'clamp(2.5rem, 5.8vw, 5.25rem)' }}
          >
            <span className="block overflow-hidden py-1">
              <span className="reveal-line" style={{ animationDelay: '140ms' }}>
                EARLY WARNING FOR{' '}
                <span className="bg-gradient-to-r from-cyan-glow via-teal-300 to-teal-core bg-clip-text text-transparent">
                  URBAN FLOODING.
                </span>
              </span>
            </span>
            <span className="block overflow-hidden py-1">
              <span className="reveal-line" style={{ animationDelay: '260ms' }}>
                SAFEGUARD EVERY{' '}
                <span className="bg-gradient-to-r from-teal-core via-cyan-glow to-teal-200 bg-clip-text text-transparent">
                  BOREWELL.
                </span>
              </span>
            </span>
          </h1>

          <p
            className="reveal-fade-up mt-6 max-w-2xl text-sm leading-relaxed text-slate-blue sm:text-base md:text-lg"
            style={{ animationDelay: '380ms' }}
          >
            High-contrast IoT command center for Ward 5, Yelahanka, Bengaluru —
            uniting ultrasonic storm-drain surge detection (
            <span className="font-mono text-cyan-glow">DRAIN-01</span>) and
            borewell contamination &amp; hatch tamper protection (
            <span className="font-mono text-cyan-glow">BORE-01</span>).
          </p>

          {/* Live Backend Telemetry Ticker Pill */}
          <div
            className="reveal-fade-up mt-7 inline-flex max-w-full flex-wrap items-center justify-center gap-x-3.5 gap-y-2 rounded-2xl border border-teal-core/25 bg-surface-2/80 px-4.5 py-2.5 font-mono text-[11px] backdrop-blur-md shadow-glass-inner"
            style={{ animationDelay: '460ms' }}
          >
            <span className="inline-flex items-center gap-2 text-ice">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span
                  className={[
                    'absolute inline-flex h-full w-full animate-signal-ping rounded-full',
                    livePreview ? 'bg-safe' : 'bg-warn',
                  ].join(' ')}
                />
                <span
                  className={[
                    'relative inline-flex h-2 w-2 rounded-full',
                    livePreview ? 'bg-safe' : 'bg-warn',
                  ].join(' ')}
                />
              </span>
              <span className="font-semibold">
                {livePreview
                  ? `WARD 5 MESH: ${nodesOnline}/2 NODES LIVE`
                  : previewError
                    ? 'WARD 5 MESH: BACKEND STANDBY'
                    : 'WARD 5 MESH: SYNCING TELEMETRY...'}
              </span>
            </span>

            {livePreview && (
              <>
                <span className="text-teal-core/40" aria-hidden="true">
                  •
                </span>
                <span className="tabular-telemetry text-slate-blue">
                  DRAIN-01:{' '}
                  <strong className="text-cyan-glow">
                    {drainNode?.latest?.water_level_pct !== null &&
                    drainNode?.latest?.water_level_pct !== undefined
                      ? `${drainNode.latest.water_level_pct.toFixed(1)}%`
                      : '—'}
                  </strong>
                </span>
                <span className="text-teal-core/40" aria-hidden="true">
                  •
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-blue">
                  <span>BORE-01:</span>
                  <span
                    className={[
                      'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      statusBadgeClasses(boreNode?.status ?? 'SECURE'),
                    ].join(' ')}
                  >
                    {boreNode?.status ?? 'SECURE'}
                  </span>
                </span>
              </>
            )}
          </div>

          {/* Upgraded Magnetic CTA Buttons */}
          <div
            className="reveal-fade-up mt-9 flex flex-wrap items-center justify-center gap-4"
            style={{ animationDelay: '540ms' }}
          >
            <MagneticButton
              onClick={() => onEnterDashboard()}
              className="group inline-flex items-center gap-3 rounded-full border border-cyan-glow/60 bg-gradient-to-r from-teal-core to-cyan-glow px-7 py-3.5 font-display text-sm font-bold uppercase tracking-[0.08em] text-abyss shadow-electric-glow hover:brightness-110"
            >
              <span>LAUNCH COMMAND CENTER</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 ease-noomo group-hover:translate-x-1"
                aria-hidden="true"
              />
            </MagneticButton>

            <MagneticButton
              strength={0.18}
              onClick={() => onEnterDashboard({ openSimulator: true })}
              className="group inline-flex items-center gap-2.5 rounded-full border border-teal-core/30 bg-surface-2/85 px-6 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-ice backdrop-blur-md hover:border-cyan-glow/70 hover:bg-surface-3 hover:shadow-teal-glow"
            >
              <Cpu className="h-4 w-4 text-cyan-glow" aria-hidden="true" />
              <span>OPEN ESP32 SIMULATOR</span>
            </MagneticButton>
          </div>
        </section>

        {/* Scroll-Reveal 3-Card Telemetry Architecture Showcase */}
        <section
          ref={showcaseRef}
          aria-label="JalRaksha Telemetry Architecture"
          className="mx-auto w-full max-w-[1320px] px-5 py-20 sm:px-8"
        >
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-teal-core/15 pb-6">
            <div>
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-cyan-glow">
                CIVIC TELEMETRY ARCHITECTURE // WARD 5 YELAHANKA
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-ice sm:text-4xl">
                Built for Zero-Lag Water Safety Response
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-blue">
              Continuous flood-depth analytics, physical borewell tamper
              detection, and live spatial visibility for Bengaluru ward
              engineers.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {ARCHITECTURE_CARDS.map((card, idx) => {
              const Icon = card.icon
              return (
                <article
                  key={card.index}
                  style={{ transitionDelay: `${idx * 120}ms` }}
                  className={[
                    'glass-panel flex flex-col justify-between overflow-hidden p-7 transition-all duration-700 ease-noomo',
                    cardsVisible
                      ? 'translate-y-0 opacity-100'
                      : 'translate-y-8 opacity-0',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className="kpi-accent-line bg-gradient-to-r from-transparent via-cyan-glow/65 to-transparent"
                  />

                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-semibold tracking-[0.16em] text-cyan-glow">
                        {card.index} // {card.nodeTag}
                      </span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-core/30 bg-teal-core/12 text-cyan-glow">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                    </div>

                    <h3 className="mt-6 font-display text-xl font-semibold tracking-[-0.02em] text-ice">
                      {card.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-slate-blue">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-7 border-t border-teal-core/15 pt-4 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-teal-core">
                    {card.metricHighlight}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* Minimal Editorial Footer */}
        <footer className="border-t border-teal-core/15 bg-surface-1/65 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-8">
            <div className="flex items-center gap-3">
              <LandingEmblem />
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-slate-blue">
                JALRAKSHA • BMSIT&amp;M 1BSOP308 • WARD 5 YELAHANKA, BENGALURU
              </p>
            </div>

            <button
              type="button"
              onClick={() => onEnterDashboard()}
              className="group inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-cyan-glow transition-colors duration-300 ease-noomo hover:text-ice"
            >
              <span>Open Live Dashboard</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 ease-noomo group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          </div>
        </footer>
      </main>
    </div>
  )
}

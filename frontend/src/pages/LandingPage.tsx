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
    title: 'Rate-of-Rise Engine',
    description:
      'Computes live Δh / Δt surge velocity across Ward 5 storm drains, catching sudden blockages at ≥ 5.0 %/min minutes before street-level overflow crosses the 85% critical threshold.',
    metricHighlight: 'Δh/Δt ≥ 5.0 %/min • 60% / 85% THRESHOLDS',
    icon: Waves,
  },
  {
    index: '02',
    nodeTag: 'BORE-01',
    title: 'Magnetic Reed Security',
    description:
      'Continuously monitors physical hatch continuity on Community Borewell #3, firing immediate UNSAFE breach alerts the instant a public borewell cover is tampered with or left open.',
    metricHighlight: 'SUB-SECOND REED CIRCUIT BREACH DETECTION',
    icon: ShieldCheck,
  },
  {
    index: '03',
    nodeTag: 'WARD 5 GIS',
    title: 'GIS & Hardware-in-the-Loop',
    description:
      'Combines dark geospatial Leaflet telemetry mapping across Yelahanka with a live Virtual ESP32 Emulator and Wokwi MQTT bridge directly into FastAPI.',
    metricHighlight: 'LEAFLET TELEMETRY + WOKWI MQTT & ESP32 BRIDGE',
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
          <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--bg-surface-1)" stopOpacity="0.9" />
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
        fill="rgba(56, 189, 248, 0.16)"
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
      { threshold: 0.16 },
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
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_25%,rgba(4,8,18,0.82)_100%)]"
      />

      <header className="fixed inset-x-0 top-0 z-30 border-b border-electric/10 bg-abyss/55 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <LandingEmblem />
            <div className="flex items-baseline gap-2">
              <span className="font-display text-base font-bold tracking-[0.04em] text-ice">
                JALRAKSHA
              </span>
              <span className="font-mono text-[11px] font-medium text-electric/80">
                // v2.4
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-electric/15 bg-surface-1/75 px-3 py-1.5 font-mono text-[11px] text-slate-blue backdrop-blur-md md:inline-flex">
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
              className="inline-flex items-center gap-2 rounded-lg border border-electric/30 bg-surface-1/80 px-3.5 py-1.5 font-mono text-xs font-medium text-ice backdrop-blur-xl transition-all duration-300 ease-noomo hover:border-electric hover:bg-surface-2 hover:shadow-electric-glow"
            >
              <span>Enter Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 text-electric" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-5 left-8 z-20 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-muted-blue xl:block"
      >
        SYS.GRID // WARD-05 BENGALURU
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-8 bottom-5 z-20 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-muted-blue xl:block"
      >
        SCROLL TO INSPECT ARCHITECTURE ↓
      </div>

      <main className="relative z-10">
        <section className="mx-auto flex min-h-screen w-full max-w-[1320px] flex-col items-center justify-center px-5 pt-24 pb-16 text-center sm:px-8">
          <div
            className="reveal-fade-up inline-flex items-center gap-2 rounded-full border border-electric/20 bg-surface-1/75 px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-electric backdrop-blur-xl"
            style={{ animationDelay: '60ms' }}
          >
            <span>[ IOT URBAN HYDRO-SAFETY &amp; TAMPER INTELLIGENCE ]</span>
          </div>

          <h1
            className="mt-7 max-w-5xl font-display font-bold uppercase leading-[1.02] tracking-[-0.03em] text-ice"
            style={{ fontSize: 'clamp(2.75rem, 6vw, 5.5rem)' }}
          >
            <span className="block overflow-hidden py-1">
              <span className="reveal-line" style={{ animationDelay: '140ms' }}>
                PREDICT URBAN{' '}
                <span className="bg-gradient-to-r from-electric via-sky-300 to-cobalt bg-clip-text text-transparent">
                  FLOODING.
                </span>
              </span>
            </span>
            <span className="block overflow-hidden py-1">
              <span className="reveal-line" style={{ animationDelay: '260ms' }}>
                PREVENT BOREWELL{' '}
                <span className="bg-gradient-to-r from-cobalt via-electric to-sky-200 bg-clip-text text-transparent">
                  TRAGEDIES.
                </span>
              </span>
            </span>
          </h1>

          <p
            className="reveal-fade-up mt-6 max-w-2xl text-sm leading-relaxed text-slate-blue sm:text-base md:text-lg"
            style={{ animationDelay: '380ms' }}
          >
            Real-time ultrasonic storm-drain rate-of-rise (Δh / Δt) analytics and
            magnetic reed-switch borewell cover protection engineered for Ward 5,
            Yelahanka, Bengaluru.
          </p>

          <div
            className="reveal-fade-up mt-7 inline-flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-2xl border border-electric/20 bg-surface-1/80 px-4 py-2.5 font-mono text-[11px] backdrop-blur-xl shadow-glass-inner"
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
                  ? `WARD 5 MESH: ${nodesOnline}/2 NODES ONLINE`
                  : previewError
                    ? 'WARD 5 MESH: API STANDBY'
                    : 'WARD 5 MESH: SYNCING TELEMETRY...'}
              </span>
            </span>

            {livePreview && (
              <>
                <span className="text-electric/30" aria-hidden="true">
                  •
                </span>
                <span className="tabular-telemetry text-slate-blue">
                  DRAIN-01:{' '}
                  <strong className="text-electric">
                    {drainNode?.latest?.water_level_pct !== null &&
                    drainNode?.latest?.water_level_pct !== undefined
                      ? `${drainNode.latest.water_level_pct.toFixed(1)}%`
                      : '—'}
                  </strong>
                </span>
                <span className="text-electric/30" aria-hidden="true">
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

          <div
            className="reveal-fade-up mt-9 flex flex-wrap items-center justify-center gap-4"
            style={{ animationDelay: '540ms' }}
          >
            <MagneticButton
              onClick={() => onEnterDashboard()}
              className="group inline-flex items-center gap-3 rounded-full border border-electric/45 bg-cobalt px-7 py-3.5 font-display text-sm font-semibold uppercase tracking-[0.08em] text-ice shadow-electric-glow hover:border-electric hover:bg-cobalt/90"
            >
              <span>LAUNCH MISSION CONTROL</span>
              <ArrowRight
                className="h-4 w-4 text-electric transition-transform duration-300 ease-noomo group-hover:translate-x-1"
                aria-hidden="true"
              />
            </MagneticButton>

            <MagneticButton
              strength={0.18}
              onClick={() => onEnterDashboard({ openSimulator: true })}
              className="group inline-flex items-center gap-2.5 rounded-full border border-electric/25 bg-surface-1/80 px-6 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-ice backdrop-blur-xl hover:border-electric/60 hover:bg-surface-2"
            >
              <Cpu className="h-4 w-4 text-electric" aria-hidden="true" />
              <span>OPEN ESP32 SIMULATOR</span>
            </MagneticButton>
          </div>
        </section>

        <section
          ref={showcaseRef}
          aria-label="JalRaksha System Architecture"
          className="mx-auto w-full max-w-[1320px] px-5 py-20 sm:px-8"
        >
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-electric/15 pb-6">
            <div>
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-electric">
                SYSTEM ARCHITECTURE // WARD 5 DEPLOYMENT
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-ice sm:text-4xl">
                Three-Layer Civic Telemetry Defense
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-blue">
              From ultrasonic water-column telemetry to magnetic reed-switch
              tamper detection, every signal is classified and mapped in real
              time.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {ARCHITECTURE_CARDS.map((card, idx) => {
              const Icon = card.icon
              return (
                <article
                  key={card.index}
                  style={{
                    transitionDelay: `${idx * 120}ms`,
                  }}
                  className={[
                    'glass-panel flex flex-col justify-between p-7 transition-all duration-700 ease-noomo',
                    cardsVisible
                      ? 'translate-y-0 opacity-100'
                      : 'translate-y-8 opacity-0',
                  ].join(' ')}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-semibold tracking-[0.16em] text-electric">
                        {card.index} // {card.nodeTag}
                      </span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-electric/25 bg-cobalt/15 text-electric">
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

                  <div className="mt-7 border-t border-electric/12 pt-4 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-electric/85">
                    {card.metricHighlight}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <footer className="border-t border-electric/15 bg-surface-1/55 backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-8">
            <div className="flex items-center gap-3">
              <LandingEmblem />
              <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-slate-blue">
                BENGALURU CIVIC INFRASTRUCTURE PROTOTYPE • WARD 5 YELAHANKA
              </p>
            </div>

            <button
              type="button"
              onClick={() => onEnterDashboard()}
              className="group inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-electric transition-colors duration-300 ease-noomo hover:text-ice"
            >
              <span>Launch Live Dashboard</span>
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

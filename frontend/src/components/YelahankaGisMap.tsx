import { useMemo } from 'react'
import L from 'leaflet'
import { MapPin } from 'lucide-react'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import type { NodeStatus, NodeSummary } from '../types/telemetry'
import {
  formatISTDateTime,
  statusBadgeClasses,
  statusColorVar,
} from '../utils/formatters'

interface YelahankaGisMapProps {
  nodes: NodeSummary[]
  expanded?: boolean
}

const YELAHANKA_CENTER: [number, number] = [13.134, 77.568]

const maptilerKey = (import.meta.env.VITE_MAPTILER_API_KEY as string | undefined)?.trim()
const hasMaptilerKey = Boolean(maptilerKey)

const TILE_URL = hasMaptilerKey
  ? `https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png?key=${maptilerKey}`
  : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

const TILE_ATTRIBUTION = hasMaptilerKey
  ? '&copy; <a href="https://www.maptiler.com/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const FALLBACK_NODES: NodeSummary[] = [
  {
    id: 'DRAIN-01',
    type: 'drainage',
    name: 'Ward 5 Storm Drain',
    latitude: 13.1335,
    longitude: 77.5674,
    status: 'NORMAL',
    last_seen: null,
    latest: null,
  },
  {
    id: 'BORE-01',
    type: 'borewell',
    name: 'Community Borewell #3',
    latitude: 13.1352,
    longitude: 77.5691,
    status: 'SECURE',
    last_seen: null,
    latest: {
      water_level_pct: null,
      rainfall: null,
      cover_open: false,
      rate_of_rise: null,
    },
  },
]

function createRadarDivIcon(status: NodeStatus): L.DivIcon {
  const colorVar = statusColorVar(status)
  return L.divIcon({
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -16],
    html: `
      <div class="gis-radar-wrapper">
        <span class="gis-radar-ring" style="background:color-mix(in srgb, ${colorVar} 24%, transparent);border:1.5px solid ${colorVar};"></span>
        <span class="gis-radar-core" style="background:${colorVar};box-shadow:0 0 16px ${colorVar};"></span>
      </div>
    `,
  })
}

export function YelahankaGisMap({
  nodes,
  expanded = false,
}: YelahankaGisMapProps) {
  const displayNodes = nodes.length > 0 ? nodes : FALLBACK_NODES

  const iconByStatus = useMemo(() => {
    const statuses: NodeStatus[] = [
      'NORMAL',
      'WARNING',
      'CRITICAL',
      'SECURE',
      'UNSAFE',
    ]
    const map = new Map<NodeStatus, L.DivIcon>()
    for (const s of statuses) {
      map.set(s, createRadarDivIcon(s))
    }
    return map
  }, [])

  return (
    <article className="glass-panel flex flex-col justify-between overflow-hidden p-6">
      <span
        aria-hidden="true"
        className="kpi-accent-line bg-gradient-to-r from-transparent via-teal-core/70 to-transparent"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-teal-core/30 bg-teal-core/15 text-cyan-glow">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold tracking-[-0.025em] text-ice sm:text-lg">
              Node Map
            </h2>
            <p className="font-mono text-[11px] text-muted-blue">
              13.134° N, 77.568° E • YELAHANKA WARD 5 GIS
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5 text-safe">
            <span className="h-2 w-2 rounded-full bg-safe shadow-[0_0_8px_var(--color-safe)]" />
            SAFE
          </span>
          <span className="inline-flex items-center gap-1.5 text-warn">
            <span className="h-2 w-2 rounded-full bg-warn shadow-[0_0_8px_var(--color-warn)]" />
            WARN
          </span>
          <span className="inline-flex items-center gap-1.5 text-crit">
            <span className="h-2 w-2 rounded-full bg-crit shadow-[0_0_8px_var(--color-crit)]" />
            CRIT
          </span>
        </div>
      </div>

      <div
        className={[
          'relative mt-4 w-full overflow-hidden rounded-xl border border-teal-core/25',
          expanded ? 'h-[560px]' : 'h-[340px]',
        ].join(' ')}
      >
        <MapContainer
          center={YELAHANKA_CENTER}
          zoom={15}
          scrollWheelZoom={true}
          className="z-0 h-full w-full"
        >
          <TileLayer
            attribution={TILE_ATTRIBUTION}
            url={TILE_URL}
            tileSize={hasMaptilerKey ? 512 : 256}
            zoomOffset={hasMaptilerKey ? -1 : 0}
            className={hasMaptilerKey ? undefined : 'jalraksha-map-tiles-osm'}
          />

          {displayNodes.map((node) => {
            const icon =
              iconByStatus.get(node.status) ?? iconByStatus.get('NORMAL')!
            return (
              <Marker
                key={node.id}
                position={[node.latitude, node.longitude]}
                icon={icon}
              >
                <Popup>
                  <div className="min-w-[220px] space-y-2 py-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-cyan-glow">
                        {node.id}
                      </span>
                      <span
                        className={[
                          'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
                          statusBadgeClasses(node.status),
                        ].join(' ')}
                      >
                        {node.status}
                      </span>
                    </div>

                    <div>
                      <p className="font-display text-sm font-semibold text-ice">
                        {node.name}
                      </p>
                      <p className="text-[11px] text-slate-blue">
                        Ward 5, Yelahanka, Bengaluru
                      </p>
                    </div>

                    <div className="border-t border-teal-core/20 pt-2 font-mono text-[11px] text-slate-blue">
                      {node.type === 'drainage' ? (
                        <div className="space-y-1">
                          <div className="flex justify-between">
                            <span>Water Level</span>
                            <span className="tabular-telemetry text-ice">
                              {node.latest?.water_level_pct !== null &&
                              node.latest?.water_level_pct !== undefined
                                ? `${node.latest.water_level_pct.toFixed(1)}%`
                                : '—'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Rise Rate</span>
                            <span className="tabular-telemetry text-ice">
                              {node.latest?.rate_of_rise !== null &&
                              node.latest?.rate_of_rise !== undefined
                                ? `${node.latest.rate_of_rise > 0 ? '+' : ''}${node.latest.rate_of_rise.toFixed(2)} %/min`
                                : '0.00 %/min'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Rainfall</span>
                            <span className="uppercase text-cyan-glow">
                              {node.latest?.rainfall ?? 'none'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-between">
                          <span>Reed Cover</span>
                          <span
                            className={
                              node.latest?.cover_open ? 'text-crit' : 'text-safe'
                            }
                          >
                            {node.latest?.cover_open
                              ? 'OPEN (UNSAFE)'
                              : 'SEALED (SAFE)'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-teal-core/20 pt-1.5 font-mono text-[10px] text-muted-blue">
                      <div className="tabular-telemetry">
                        {node.latitude.toFixed(4)}° N, {node.longitude.toFixed(4)}° E
                      </div>
                      <div className="tabular-telemetry">
                        {node.last_seen
                          ? formatISTDateTime(node.last_seen)
                          : 'Awaiting telemetry'}
                      </div>
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>

        <div className="pointer-events-none absolute right-3 bottom-7 z-[400] rounded-full border border-teal-core/25 bg-surface-2/90 px-3 py-1 font-mono text-[10px] text-slate-blue backdrop-blur-md">
          {hasMaptilerKey ? 'MAPTILER DARK' : 'OSM DARK'} • ZOOM 15
        </div>
      </div>
    </article>
  )
}

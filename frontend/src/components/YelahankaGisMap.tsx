import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import { MapPin } from 'lucide-react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import type { NodeStatus, NodeSummary } from '../types/telemetry'
import {
  formatISTDateTime,
  statusBadgeClasses,
  statusColorVar,
} from '../utils/formatters'

interface YelahankaGisMapProps {
  nodes: NodeSummary[]
  expanded?: boolean
  focusedNodeId?: string | null
  focusNonce?: number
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
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -14],
    html: `
      <div class="gis-radar-wrapper">
        <span class="gis-radar-ring" style="background:color-mix(in srgb, ${colorVar} 22%, transparent);border:1.5px solid ${colorVar};"></span>
        <span class="gis-radar-core" style="background:${colorVar};box-shadow:0 0 10px ${colorVar};"></span>
      </div>
    `,
  })
}

function MapFocusController({
  focusedNode,
  focusNonce,
  markerRefs,
}: {
  focusedNode: NodeSummary | undefined
  focusNonce: number
  markerRefs: React.RefObject<Record<string, L.Marker | null>>
}) {
  const map = useMap()

  useEffect(() => {
    if (!focusedNode || focusNonce <= 0) return
    map.setView([focusedNode.latitude, focusedNode.longitude], 16, {
      animate: true,
    })
    const marker = markerRefs.current[focusedNode.id]
    if (marker) {
      marker.openPopup()
    }
  }, [focusedNode, focusNonce, map, markerRefs])

  return null
}

export function YelahankaGisMap({
  nodes,
  expanded = false,
  focusedNodeId = null,
  focusNonce = 0,
}: YelahankaGisMapProps) {
  const displayNodes = nodes.length > 0 ? nodes : FALLBACK_NODES
  const markerRefs = useRef<Record<string, L.Marker | null>>({})
  const focusedNode = focusedNodeId
    ? displayNodes.find((n) => n.id === focusedNodeId)
    : undefined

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
    <article className="glass-panel flex flex-col justify-between p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-blue/15 bg-surface-3 text-cyan-glow">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-ice">
              Node Map
            </h2>
            <p className="font-mono text-[11px] text-slate-blue">
              13.134°N, 77.568°E · Ward 5 GIS
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-safe" />
            Safe
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="h-2 w-2 rounded-full bg-warn" />
            Warn
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-300">
            <span className="h-2 w-2 rounded-full bg-crit" />
            Crit
          </span>
        </div>
      </div>

      <div
        className={[
          'relative mt-3.5 w-full overflow-hidden rounded-xl border border-slate-blue/20',
          expanded ? 'h-[540px]' : 'h-[310px]',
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

          <MapFocusController
            focusedNode={focusedNode}
            focusNonce={focusNonce}
            markerRefs={markerRefs}
          />

          {displayNodes.map((node) => {
            const icon =
              iconByStatus.get(node.status) ?? iconByStatus.get('NORMAL')!
            return (
              <Marker
                key={node.id}
                ref={(instance) => {
                  markerRefs.current[node.id] = instance
                }}
                position={[node.latitude, node.longitude]}
                icon={icon}
              >
                <Popup>
                  <div className="min-w-[210px] space-y-2 py-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-cyan-glow">
                        {node.id}
                      </span>
                      <span
                        className={[
                          'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase',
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

                    <div className="border-t border-slate-blue/15 pt-2 font-mono text-[11px] text-slate-blue">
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
                              node.latest?.cover_open
                                ? 'text-rose-300'
                                : 'text-emerald-300'
                            }
                          >
                            {node.latest?.cover_open
                              ? 'OPEN (UNSAFE)'
                              : 'SEALED (SECURE)'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-slate-blue/15 pt-1.5 font-mono text-[10px] text-muted-blue">
                      <div className="tabular-telemetry">
                        {node.latitude.toFixed(4)}°N, {node.longitude.toFixed(4)}°E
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

        <div className="pointer-events-none absolute right-2.5 bottom-6 z-[400] rounded-md border border-slate-blue/20 bg-surface-1/90 px-2.5 py-0.5 font-mono text-[10px] text-slate-blue">
          {hasMaptilerKey ? 'MapTiler Dark' : 'OSM Dark'} · Z15
        </div>
      </div>
    </article>
  )
}

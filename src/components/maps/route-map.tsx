'use client'

import { divIcon, latLngBounds, Map as LeafletMap, marker as leafletMarker, polyline as leafletPolyline, tileLayer } from 'leaflet'
import { useEffect, useRef } from 'react'

import { formatTime } from '@/lib/formatters'

type RouteMapStop = {
  id: string
  name: string
  sequenceNumber: number
  latitude: number | null
  longitude: number | null
  scheduledArrivalTime: string | null
}

type RouteMapProps = {
  stops: RouteMapStop[]
  geometry: Array<[number, number]>
}

type Coordinate = [number, number]

function isCoordinate(value: unknown): value is Coordinate {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  )
}

function RouteMapCanvas({ routePath, mappedStops }: { routePath: Coordinate[]; mappedStops: Array<RouteMapStop & { latitude: number; longitude: number }> }) {
  const mapHostRef = useRef<HTMLDivElement | null>(null)
  const statusRef = useRef<HTMLDivElement | null>(null)
  const routePathKey = routePath.map(([latitude, longitude]) => `${latitude}:${longitude}`).join('|')
  const stopsKey = mappedStops.map((stop) => `${stop.id}:${stop.latitude}:${stop.longitude}`).join('|')

  useEffect(() => {
    const host = mapHostRef.current
    const status = statusRef.current
    if (!host || !status || !routePath.length) return
    status.textContent = ''

    let map: LeafletMap | null = null
    let frameId = 0

    try {
      host.replaceChildren()
      map = new LeafletMap(host, { scrollWheelZoom: false, zoomControl: true })
      map.setView(routePath[0], 14, { animate: false })

      tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).on('tileerror', () => {
        status.textContent = 'Street map unavailable. Route and stops are still shown.'
      }).addTo(map)

      leafletPolyline(routePath, { color: '#F4C542', weight: 5 }).addTo(map)

      leafletMarker(routePath[0], {
        icon: divIcon({
          className: 'route-bus-marker',
          html: '<span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 17h14V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2zM5 10h14M8 17v3m8-3v3M5 13h.01M19 13h.01"/></svg></span>',
          iconAnchor: [16, 16],
          iconSize: [32, 32],
        }),
      }).addTo(map).bindPopup('Scheduled shuttle start')

      mappedStops.forEach((stop) => {
        const popup = document.createElement('div')
        const title = document.createElement('strong')
        title.textContent = stop.name
        popup.append(title, document.createElement('br'), 'Stop ' + stop.sequenceNumber,
          document.createElement('br'), 'Arrival: ' + formatTime(stop.scheduledArrivalTime))
        leafletMarker([stop.latitude, stop.longitude], {
          icon: divIcon({
            className: 'route-stop-marker',
            html: `<span>${stop.sequenceNumber}</span>`,
            iconAnchor: [15, 15],
            iconSize: [30, 30],
          }),
        })
          .addTo(map as LeafletMap)
          .bindPopup(popup)
      })

      frameId = window.requestAnimationFrame(() => {
        if (!map) return
        map.invalidateSize({ pan: false })
        if (routePath.length > 1) {
          const bounds = latLngBounds(routePath)
          if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], animate: false })
        }
      })
    } catch {
      status.textContent = 'Map unavailable. See the scheduled stops below.'
      map?.remove()
      map = null
      host.replaceChildren()
    }

    return () => {
      window.cancelAnimationFrame(frameId)
      map?.remove()
      host.replaceChildren()
    }
  }, [mappedStops, routePath, routePathKey, stopsKey])

  return (
    <>
      <div className="rb-leaflet" ref={mapHostRef} />
      <div role="status" className="absolute inset-x-2 bottom-6 z-[500] rounded bg-white p-2 text-center text-sm text-black empty:hidden" ref={statusRef} />
    </>
  )
}

export function RouteMap({ stops, geometry }: RouteMapProps) {
  const mappedStops = stops.filter(
    (stop): stop is RouteMapStop & { latitude: number; longitude: number } =>
      typeof stop.latitude === 'number' &&
      typeof stop.longitude === 'number' &&
      Number.isFinite(stop.latitude) &&
      Number.isFinite(stop.longitude),
  )

  if (!mappedStops.length) {
    return (
      <div className="rb-map-loading">
        Map coordinates are not available for this route yet.
      </div>
    )
  }

  const geometryPath = geometry.filter(isCoordinate)
  const routePath = geometryPath.length > 1 ? geometryPath : mappedStops.map((stop) => [stop.latitude, stop.longitude] as Coordinate)
  const firstStop = mappedStops[0]
  const lastStop = mappedStops[mappedStops.length - 1]

  return (
    <div className="rb-map-shell">
      <div className="rb-map-canvas">
        <RouteMapCanvas mappedStops={mappedStops} routePath={routePath} />
      </div>
      <div className="rb-map-info">
        <div className="rb-map-label">
          <span className="rb-live-dot" aria-hidden="true" />
          <span>Scheduled corridor · {mappedStops.length} mapped stops</span>
        </div>
        <div className="rb-map-route-line">
          <strong>{firstStop.name} → {lastStop.name}</strong>
          <span>{formatTime(firstStop.scheduledArrivalTime)} – {formatTime(lastStop.scheduledArrivalTime)}</span>
        </div>
        <div className="rb-map-legend">
          <span><i className="vehicle-key" aria-hidden="true" /> Shuttle origin</span>
          <span><i className="stop-key" aria-hidden="true" /> Scheduled stops</span>
        </div>
      </div>
    </div>
  )
}

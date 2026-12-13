'use client'

import { divIcon, latLngBounds } from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'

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

function MapViewport({ positions }: { positions: Coordinate[] }) {
  const map = useMap()

  useEffect(() => {
    if (positions.length > 1) {
      map.fitBounds(latLngBounds(positions), { padding: [24, 24] })
    } else if (positions.length === 1) {
      map.setView(positions[0], 14)
    }
  }, [map, positions])

  return null
}

function formatTime(time: string | null) {
  if (!time) {
    return 'Not scheduled'
  }

  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(`1970-01-01T${time}`))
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
  const center: [number, number] = [
    routePath.reduce((total, point) => total + point[0], 0) / routePath.length,
    routePath.reduce((total, point) => total + point[1], 0) / routePath.length,
  ]

  return (
    <div className="rb-map-shell">
      <MapContainer
        center={center}
        className="rb-map-canvas rb-leaflet"
        scrollWheelZoom={false}
        style={{ height: '100%', minHeight: '300px', width: '100%' }}
        zoom={14}
      >
        <MapViewport positions={routePath} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline pathOptions={{ color: '#F4C542', weight: 5 }} positions={routePath} />
        <Marker
          icon={divIcon({
            className: 'route-bus-marker',
            html: '<span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 17h14V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2zM5 10h14M8 17v3m8-3v3M5 13h.01M19 13h.01"/></svg></span>',
            iconAnchor: [16, 16],
            iconSize: [32, 32],
          })}
          position={routePath[0]}
        >
          <Popup>Scheduled shuttle start</Popup>
        </Marker>
        {mappedStops.map((stop) => (
          <Marker
            icon={divIcon({
              className: 'route-stop-marker',
              html: `<span>${stop.sequenceNumber}</span>`,
              iconAnchor: [15, 15],
              iconSize: [30, 30],
            })}
            key={stop.id}
            position={[stop.latitude, stop.longitude]}
          >
            <Popup>
              <strong>{stop.name}</strong>
              <br />
              Stop {stop.sequenceNumber}
              <br />
              Arrival: {formatTime(stop.scheduledArrivalTime)}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}

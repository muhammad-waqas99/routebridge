'use client'

import { divIcon } from 'leaflet'
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet'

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
      stop.latitude !== null && stop.longitude !== null,
  )

  if (!mappedStops.length) {
    return (
      <div className="flex min-h-80 items-center justify-center border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
        Map coordinates are not available for this route yet.
      </div>
    )
  }

  const routePath = geometry.length ? geometry : mappedStops.map((stop) => [stop.latitude, stop.longitude] as [number, number])
  const center: [number, number] = [
    routePath.reduce((total, point) => total + point[0], 0) / routePath.length,
    routePath.reduce((total, point) => total + point[1], 0) / routePath.length,
  ]

  return (
    <div className="overflow-hidden border border-slate-200">
      <MapContainer center={center} className="h-96 w-full" scrollWheelZoom={false} zoom={14}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline pathOptions={{ color: '#111827', weight: 4 }} positions={routePath} />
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

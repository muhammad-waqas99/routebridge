'use client'

import { useEffect, useRef, useState } from 'react'
import { circleMarker, latLngBounds, Map as LeafletMap, polyline, tileLayer, type CircleMarker } from 'leaflet'
import type { ManagedRoute } from './managed-routes'

type LocationProps = {
  route: Pick<ManagedRoute, 'stops' | 'geometry'>
  initial?: { latitude: number | null; longitude: number | null }
}

export function StopLocation({ route, initial }: LocationProps) {
  const host = useRef<HTMLDivElement>(null)
  const pin = useRef<CircleMarker | null>(null)
  const [latitude, setLatitude] = useState(String(initial?.latitude ?? ''))
  const [longitude, setLongitude] = useState(String(initial?.longitude ?? ''))
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!host.current) return
    const map = new LeafletMap(host.current, { scrollWheelZoom: false })
    const points: [number, number][] = []
    for (const stop of route.stops) {
      if (stop.latitude != null && stop.longitude != null) points.push([stop.latitude, stop.longitude])
    }
    const path = route.geometry.length > 1 ? route.geometry : points
    const bounds = latLngBounds([...points, ...path])
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 })
    else map.setView([30.4, 69.3], 5)
    tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on('tileerror', () => setFailed(true)).addTo(map)
    polyline(path, { weight: 4, interactive: false }).addTo(map)
    points.forEach((point) => circleMarker(point, { radius: 5, color: '#1675f7', fillColor: 'white', fillOpacity: 1, interactive: false }).addTo(map))
    pin.current = circleMarker(map.getCenter(), { radius: 0, stroke: false, fillColor: '#ff3a73', fillOpacity: 1, interactive: false }).addTo(map)
    map.on('click', ({ latlng }) => {
      const point = latlng.wrap()
      setLatitude(point.lat.toFixed(6))
      setLongitude(point.lng.toFixed(6))
    })
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(host.current)
    return () => {
      observer.disconnect()
      map.remove()
      pin.current = null
    }
  }, [route])

  useEffect(() => {
    const lat = Number(latitude)
    const lng = Number(longitude)
    if (!latitude || !longitude || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      pin.current?.setRadius(0)
      return
    }
    pin.current?.setLatLng([lat, lng]).setRadius(9)
  }, [latitude, longitude])

  return (
    <>
      <div className="mr-location">
        <p>{failed ? 'Street map unavailable. Enter coordinates below.' : 'Tap the map to place a stop or enter coordinates below.'}</p>
        <div className="finder-map"><div className="rb-leaflet" ref={host} /></div>
      </div>
      <label className="field">Latitude (optional)
        <input className="input" name="latitude" value={latitude} onChange={(event) => setLatitude(event.target.value)}
          type="number" step="any" min="-90" max="90" required={Boolean(longitude)} />
      </label>
      <label className="field">Longitude (optional)
        <input className="input" name="longitude" value={longitude} onChange={(event) => setLongitude(event.target.value)}
          type="number" step="any" min="-180" max="180" required={Boolean(latitude)} />
      </label>
    </>
  )
}

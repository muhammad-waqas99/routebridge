'use client'

import { useState, memo } from 'react'
import { ArrowUp, ArrowUpRight, Clock3, LocateFixed, MapPin, Route } from 'lucide-react'
import Link from 'next/link'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import type { RouteMapControls } from '@/components/maps/route-map'
import type { RouteListItem } from '@/lib/supabase/routes'
import { formatTime } from '@/lib/formatters'

const FinderMap = memo(RouteMapLoader)

export function RoutePreview({ route }: { route: RouteListItem }) {
  const [map, setMap] = useState<RouteMapControls | null>(null)
  const [stopId, setStopId] = useState('')
  return (
    <>
      <div className="preview-heading-row">
        <div aria-live="polite">
          <h2>{route.name}</h2>
          <p>{route.operatorName}</p>
        </div>
        <button
          type="button"
          aria-label="Fit route on map"
          title="Fit route on map"
          disabled={!map}
          onClick={() => map?.fit()}
        >
          <LocateFixed size={19} />
        </button>
      </div>
      <div className="finder-map">
        <FinderMap
          fitContainer
          stops={route.stops}
          geometry={route.geometry}
          onMapReady={setMap}
          onStopChange={setStopId}
        />
      </div>
      <div className="preview-heading-row">
        <h3>
          <Route size={18} />
          Stop times <span>{route.stopCount}</span>
        </h3>
        <span>
          <Clock3 size={15} />
          {route.estimatedDurationMinutes} min
        </span>
      </div>
      <ol className="finder-stops">
        {route.stops.map((stop) => (
          <li key={stop.id}>
            <button
              type="button"
              aria-pressed={stopId === stop.id}
              disabled={!map || stop.latitude == null || stop.longitude == null}
              onClick={() => map?.focusStop(stop.id)}
            >
              <span>{stop.sequenceNumber}</span>
              <strong>{stop.name}</strong>
              <time>{formatTime(stop.scheduledArrivalTime)}</time>
              <MapPin size={15} />
            </button>
          </li>
        ))}
      </ol>
      {!route.stops.length && <p>No scheduled stops available.</p>}
      <div className="preview-actions">
        <p>Approval and capacity checked at booking.</p>
        <Link href={'/routes/' + route.id}>
          Route details <ArrowUpRight size={17} />
        </Link>
      </div>
      <a href="#route-results" className="back-to-routes">
        <ArrowUp size={16} />
        Back to results
      </a>
    </>
  )
}

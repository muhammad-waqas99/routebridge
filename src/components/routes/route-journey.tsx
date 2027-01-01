'use client'

import { Check, Clock3, LocateFixed, MapPin, Maximize2, Minimize2, Route } from 'lucide-react'
import { memo, useState } from 'react'

import { DirectBookingForm, useSeatRequest } from '@/components/bookings/direct-booking-form'
import type { RouteMapControls } from '@/components/maps/route-map'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { formatTime } from '@/lib/formatters'
import type { RouteDetails } from '@/lib/supabase/routes'

const JourneyMap = memo(RouteMapLoader)

export function RouteJourney({ route }: { route: RouteDetails }) {
  const { stops, trips } = route
  const [map, setMap] = useState<RouteMapControls | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [activeId, setActiveId] = useState('')
  const [pickupId, setPickupId] = useState(stops[0]?.id)
  const pickups = stops.slice(0, -1)
  const pickup = pickups.find((stop) => stop.id === pickupId) ?? pickups[0]
  const request = useSeatRequest(trips)
  const canBook = trips.length > 0 && Boolean(pickup)

  function selectPickup(id: string) {
    setPickupId(id)
    if (stops.some((stop) => stop.id === id && stop.latitude != null && stop.longitude != null)) {
      map?.focusStop(id)
    } else {
      map?.fit()
    }
  }

  return (
    <div className="journey-layout">
      <section className="journey-panel" aria-labelledby="journey-map-title" id="route-map">
        <div className="preview-heading-row">
          <div>
            <h2 id="journey-map-title">Route map</h2>
            <p>
              {route.originName} → {route.destinationName}
            </p>
          </div>
          <div className="journey-tools">
            <button
              type="button"
              disabled={!map}
              aria-label="Fit route on map"
              title="Fit route on map"
              onClick={() => map?.fit()}
            >
              <LocateFixed size={19} />
            </button>
            <button
              type="button"
              disabled={!map}
              aria-label={expanded ? 'Shrink map' : 'Expand map'}
              title={expanded ? 'Shrink map' : 'Expand map'}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          </div>
        </div>
        <div className="finder-map" data-expanded={expanded}>
          <JourneyMap
            fitContainer
            stops={stops}
            geometry={route.geometry}
            onMapReady={setMap}
            onStopChange={setActiveId}
          />
        </div>
        <div className="preview-heading-row">
          <h3>
            <Route size={18} />
            Stop times <span>{stops.length}</span>
          </h3>
          <span>
            <Clock3 size={16} />
            {route.estimatedDurationMinutes} min
          </span>
        </div>
        <ol className="journey-stops">
          {stops.map((stop, index) => {
            const destination = index === stops.length - 1
            const chosen = pickup?.id === stop.id
            const mapped = map && stop.latitude != null && stop.longitude != null
            return (
              <li key={stop.id} data-active={activeId === stop.id}>
                <button
                  className="journey-stop"
                  type="button"
                  disabled={!mapped}
                  aria-pressed={activeId === stop.id}
                  onClick={() => map?.focusStop(stop.id)}
                >
                  <span>{stop.sequenceNumber}</span>
                  <strong>{stop.name}</strong>
                  <time>{formatTime(stop.scheduledArrivalTime)}</time>
                  {mapped && <MapPin size={15} />}
                </button>
                {destination ? (
                  <span>Destination</span>
                ) : (
                  canBook && (
                    <button
                      className="journey-pick"
                      disabled={request.isPending || request.submitted}
                      type="button"
                      aria-pressed={chosen}
                      aria-label={'Set pickup at ' + stop.name}
                      onClick={() => selectPickup(stop.id)}
                    >
                      {chosen && <Check size={15} />} {chosen ? 'Pickup' : 'Pick up here'}
                    </button>
                  )
                )}
              </li>
            )
          })}
        </ol>
        {!stops.length && <p>No scheduled stops available.</p>}
      </section>
      <DirectBookingForm request={request} route={route} pickup={pickup} onPickupChange={selectPickup} />
    </div>
  )
}

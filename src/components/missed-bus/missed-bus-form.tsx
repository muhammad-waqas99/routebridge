'use client'

import {
  ArrowRight,
  BusFront,
  CalendarX2,
  Check,
  Clock3,
  LocateFixed,
  MapPin,
  MapPinned,
  Undo2,
} from 'lucide-react'
import Link from 'next/link'
import { memo, useActionState, useCallback, useState } from 'react'

import { createMissedBusRequest } from '@/app/actions/missedBus'
import type { RouteMapControls } from '@/components/maps/route-map'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatTime } from '@/lib/formatters'
import type { MissedBusTripOption } from '@/lib/supabase/missedBus'

const PickupMap = memo(RouteMapLoader)
const reasons = [
  { label: 'Traffic', text: 'Traffic delayed me on my way to the stop.' },
  { label: 'Late arrival', text: 'I reached the stop after the bus left.' },
  { label: 'Missed connection', text: 'My connecting ride arrived late.' },
]

export function MissedBusForm({ trips }: { trips: MissedBusTripOption[] }) {
  const [tripId, setTripId] = useState(trips[0]?.id)
  const [pickupId, setPickupId] = useState('')
  const [reason, setReason] = useState('')
  const [map, setMap] = useState<RouteMapControls | null>(null)
  const [state, formAction, pending] = useActionState(createMissedBusRequest, { success: false, message: '' })
  const trip = trips.find((item) => item.id === tripId) ?? trips[0]
  const pickups = trip?.stops.slice(0, -1) ?? []
  const pickup = pickups.find((stop) => stop.id === pickupId)
  const customReason = Boolean(reason && !reasons.some((option) => option.text === reason))
  const shortReason = reason.trim().length < 5
  const selectMarker = useCallback(
    (id: string) => {
      if (id && trip?.stops.slice(0, -1).some((stop) => stop.id === id)) setPickupId(id)
    },
    [trip],
  )

  if (!trip) {
    return (
      <section className="miss-panel miss-empty">
        <CalendarX2 size={32} />
        <h2>No active trips today</h2>
        <p>There are no trips you can report right now.</p>
        <Link href="/routes">
          Find routes <ArrowRight size={16} />
        </Link>
      </section>
    )
  }

  function choosePickup(id: string) {
    setPickupId(id)
    const stop = pickups.find((stop) => stop.id === id)
    if (stop?.latitude != null && stop.longitude != null) map?.focusStop(id)
    else map?.fit()
  }

  return (
    <div className="miss-grid">
      <section className="miss-panel" id="miss-report" aria-labelledby="report-title">
        <div className="miss-title">
          <i>
            <BusFront size={22} />
          </i>
          <h2 id="report-title">Submit a missed-bus request</h2>
        </div>
        <form className="miss-form" action={formAction} aria-busy={pending}>
          <div>
            <label htmlFor="tripId">Original trip</label>
            <CustomSelect
              id="tripId"
              label="Original trip"
              name="tripId"
              value={trip.id}
              disabled={pending}
              onValueChange={(value) => {
                if (trip.id === value) return
                setTripId(value)
                setPickupId('')
              }}
              options={trips.map((item) => ({
                value: item.id,
                label: item.routeName + ' · ' + formatTime(item.departureTime),
              }))}
            />
          </div>
          <div>
            <div className="miss-label">
              <label htmlFor="pickupStopId">Pickup stop</label>
              <a href="#miss-map">
                <MapPinned size={15} />
                View map
              </a>
            </div>
            <CustomSelect
              key={trip.id}
              id="pickupStopId"
              label="Pickup stop"
              name="pickupStopId"
              value={pickup?.id ?? ''}
              onValueChange={choosePickup}
              disabled={pending || !pickups.length}
              options={pickups.map((stop) => ({
                value: stop.id,
                label: stop.sequenceNumber + '. ' + stop.name,
              }))}
              placeholder="Select a pickup stop"
              required
            />
            {!pickups.length && (
              <p className="miss-note">
                This trip has no pickup stops. Check your original trip or contact your college.
              </p>
            )}
          </div>
          <div>
            <div className="miss-label">
              <label htmlFor="reason">What happened?</label>
              <span>{reason.length} / 500</span>
            </div>
            <div className="miss-reasons" role="group" aria-label="Suggested reasons">
              {reasons.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={reason === item.text}
                  disabled={pending || customReason}
                  onClick={() => setReason(reason === item.text ? '' : item.text)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <textarea
              id="reason"
              name="reason"
              maxLength={500}
              minLength={5}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              readOnly={pending}
              placeholder="Choose a reason above or write your own."
              required
              aria-describedby="reason-hint"
            />
            <div id="reason-hint" className="miss-hint">
              <span>
                {reason && shortReason ? 'Enter at least 5 characters.' : 'One active request at a time.'}
              </span>
              {reason && (
                <button type="button" disabled={pending} onClick={() => setReason('')}>
                  <Undo2 size={14} />
                  Clear
                </button>
              )}
            </div>
          </div>
          {state.message && !pending && (
            <p
              role={state.success ? 'status' : 'alert'}
              className={state.success ? 'notice success' : 'notice warning'}
            >
              {state.message}
            </p>
          )}
          <button className="miss-primary" disabled={pending || !pickup || shortReason} type="submit">
            {pending ? 'Finding alternatives…' : 'Submit missed-bus request'} <ArrowRight size={18} />
          </button>
        </form>
      </section>
      <section className="miss-panel miss-map" id="miss-map" aria-labelledby="map-title">
        <div className="preview-heading-row">
          <div>
            <h2 id="map-title">{trip.routeName}</h2>
            <p>
              {trip.originName} → {trip.destinationName}
            </p>
          </div>
          <button
            type="button"
            title="Fit route on map"
            aria-label="Fit route on map"
            disabled={!map}
            onClick={() => map?.fit()}
          >
            <LocateFixed size={19} />
          </button>
        </div>
        <div className="finder-map" inert={pending}>
          <PickupMap
            key={trip.id}
            stops={trip.stops}
            geometry={trip.geometry}
            fitContainer
            onMapReady={setMap}
            onStopChange={selectMarker}
          />
        </div>
        <div className="preview-heading-row">
          <h3>
            <MapPin size={18} />
            Choose your pickup
          </h3>
          <span>
            <Clock3 size={15} />
            {formatTime(trip.departureTime)}
          </span>
        </div>
        <ol className="miss-stops-list">
          {trip.stops.map((stop, index) => {
            const last = index === trip.stops.length - 1
            const selected = pickup?.id === stop.id
            return (
              <li key={stop.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={last || pending}
                  onClick={() => choosePickup(stop.id)}
                >
                  <span>{selected ? <Check size={16} /> : stop.sequenceNumber}</span>
                  <strong>
                    {stop.name}
                    {last && <small>Destination</small>}
                  </strong>
                  <time>{formatTime(stop.scheduledArrivalTime)}</time>
                </button>
              </li>
            )
          })}
        </ol>
        <a className="miss-return" href="#miss-report">
          Back to request <ArrowRight size={16} />
        </a>
      </section>
    </div>
  )
}

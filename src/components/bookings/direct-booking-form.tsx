'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'

import { createDirectBookingRequest, type BookingActionState } from '@/app/actions/bookings'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatDate, formatTime } from '@/lib/formatters'

type DirectBookingFormProps = {
  routeId: string
  stops: Array<{
    id: string
    name: string
    sequenceNumber: number
  }>
  trips: Array<{
    id: string
    serviceDate: string
    departureTime: string
    status: string
    vehicleName: string
    availableSeats: number | null
  }>
}

const initialState: BookingActionState = {
  success: false,
  message: '',
}

export function DirectBookingForm({ routeId, stops, trips }: DirectBookingFormProps) {
  const [state, formAction, isPending] = useActionState(createDirectBookingRequest, initialState)
  const [tripId, setTripId] = useState(trips[0]?.id ?? '')
  const [pickupStopId, setPickupStopId] = useState(stops[0]?.id ?? '')

  const selectedTrip = trips.find((trip) => trip.id === tripId) ?? trips[0]
  const canRequest = Boolean(selectedTrip && pickupStopId)

  if (!trips.length || !stops.length) {
    return (
      <div className="divider-form">
        <p className="notice warning">
          {!trips.length
            ? 'No active trip is open for seat reservation on this route right now.'
            : 'Pickup stops are not configured for this route yet.'}
        </p>
      </div>
    )
  }

  return (
    <form action={formAction} className="divider-form">
      <input name="routeId" type="hidden" value={routeId} />
      <div className="form-grid">
        <div>
          <label className="field" htmlFor={`direct-trip-${routeId}`}>
            Scheduled trip
          </label>
          <CustomSelect
            id={`direct-trip-${routeId}`}
            name="tripId"
            value={tripId}
            onValueChange={setTripId}
            options={trips.map((trip) => ({
              value: trip.id,
              label: `${formatTime(trip.departureTime)} · ${formatDate(trip.serviceDate)} · ${
                trip.availableSeats === null ? 'Seats unknown' : `${trip.availableSeats} seats left`
              }`,
            }))}
            required
          />
        </div>

        <div>
          <label className="field" htmlFor={`direct-stop-${routeId}`}>
            Pickup stop
          </label>
          <CustomSelect
            id={`direct-stop-${routeId}`}
            name="pickupStopId"
            value={pickupStopId}
            onValueChange={setPickupStopId}
            options={stops.map((stop) => ({
              value: stop.id,
              label: `${stop.sequenceNumber}. ${stop.name}`,
            }))}
            required
          />
        </div>
      </div>

      {selectedTrip ? (
        <p className="panel-sub">
          Vehicle {selectedTrip.vehicleName} ·{' '}
          {selectedTrip.availableSeats && selectedTrip.availableSeats > 0
            ? `${selectedTrip.availableSeats} seats currently available`
            : 'No open seats — request will be added to waitlist'}
        </p>
      ) : null}

      {state.message ? (
        <div className={state.success ? 'notice success' : 'notice warning'}>
          <p>{state.message}</p>
          {state.success ? (
            <div className="actions mt-2">
              <Link className="btn btn-secondary btn-small" href="/bookings">
                Open My bookings
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <button className="btn btn-primary" disabled={isPending || !canRequest} type="submit">
        {isPending ? 'Submitting...' : 'Request shuttle seat'}
      </button>
    </form>
  )
}

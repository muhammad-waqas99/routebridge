'use client'

import {
  ArrowRight,
  ArrowUp,
  Armchair,
  BusFront,
  CalendarX2,
  CheckCircle2,
  Clock3,
  Ticket,
} from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState } from 'react'

import { createDirectBookingRequest, type BookingActionState } from '@/app/actions/bookings'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatTime } from '@/lib/formatters'
import type { RouteDetails } from '@/lib/supabase/routes'

type DirectBookingFormProps = {
  request: ReturnType<typeof useSeatRequest>
  route: RouteDetails
  pickup?: RouteDetails['stops'][number]
  onPickupChange: (id: string) => void
}

type SeatRequestState = BookingActionState & {
  tripId?: string
  pickupId?: string
}

async function submitSeatRequest(previous: SeatRequestState, data: FormData): Promise<SeatRequestState> {
  const result = await createDirectBookingRequest(previous, data)
  return { ...result, tripId: String(data.get('tripId')), pickupId: String(data.get('pickupStopId')) }
}

function SeatAvailability({ trip }: { trip: RouteDetails['trips'][number] }) {
  const { availableSeats, totalSeats } = trip
  return (
    <div className="trip-capacity">
      <div>
        <Armchair size={18} />
        {availableSeats === null ? (
          'Seat availability unknown'
        ) : availableSeats === 0 ? (
          'Waitlist only'
        ) : (
          <>
            {availableSeats}
            {totalSeats != null && ' of ' + totalSeats} seats available
          </>
        )}
        <span>{trip.status.replaceAll('_', ' ')}</span>
      </div>
      {availableSeats !== null && totalSeats !== null && totalSeats > 0 && (
        <meter aria-label="Available seats" min={0} max={totalSeats} value={availableSeats} />
      )}
    </div>
  )
}

export function useSeatRequest(trips: RouteDetails['trips']) {
  const [state, formAction, isPending] = useActionState(submitSeatRequest, { success: false, message: '' })
  const [tripId, setTripId] = useState(trips[0]?.id)
  const trip = trips.find((item) => item.id === tripId) ?? trips[0]
  const submitted = state.success && state.tripId === trip?.id
  return { trip, setTripId, submitted, state, formAction, isPending }
}

export function DirectBookingForm({ route, pickup, onPickupChange, request }: DirectBookingFormProps) {
  const { stops, trips, fare } = route
  const { trip, setTripId, submitted, state, formAction, isPending } = request
  const destination = stops.at(-1)
  const showError =
    !state.success && state.tripId === trip?.id && state.pickupId === pickup?.id && state.message
  const waitlist = trip?.availableSeats === 0

  return (
    <section
      className="journey-panel journey-booking"
      id="seat-request"
      aria-labelledby="seat-title"
      tabIndex={-1}
    >
      <div className="preview-heading-row">
        <h2 id="seat-title">Book a seat</h2>
        <span>
          <Ticket size={17} />
          {fare === null ? 'Fare unavailable' : 'Fare ' + fare}
        </span>
      </div>
      {!trip || !pickup ? (
        <div className="journey-unavailable">
          <CalendarX2 size={28} />
          <h3>{!trip ? 'No departures available' : 'No pickup stops'}</h3>
          <p>
            {!trip
              ? 'There are no trips open for booking on this route today.'
              : 'This route needs a pickup stop before you can request a seat.'}
          </p>
          <Link href="/routes">
            Find another route <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <form action={formAction}>
          <input name="routeId" type="hidden" value={route.id} />
          <div>
            <label htmlFor="direct-trip">
              Scheduled trip <span>{trip.registrationNumber}</span>
            </label>
            <CustomSelect
              id="direct-trip"
              label="Scheduled trip"
              name="tripId"
              value={trip.id}
              onValueChange={setTripId}
              disabled={isPending}
              options={trips.map((item) => ({
                value: item.id,
                label:
                  formatTime(item.departureTime) +
                  ' · ' +
                  item.vehicleName +
                  (trips.length > 1 ? ' · ' + item.registrationNumber : ''),
              }))}
              required
            />
          </div>
          <SeatAvailability trip={trip} />
          <div>
            <label htmlFor="direct-stop">Pickup stop</label>
            <CustomSelect
              id="direct-stop"
              label="Pickup stop"
              name="pickupStopId"
              value={pickup.id}
              onValueChange={onPickupChange}
              disabled={isPending || submitted}
              options={stops.slice(0, -1).map((stop) => ({
                value: stop.id,
                label: stop.sequenceNumber + '. ' + stop.name,
              }))}
              required
            />
          </div>
          <div className="journey-ticket" aria-live="polite">
            <div>
              <span>Pickup</span>
              <span>Arrival</span>
            </div>
            <div>
              <time>{formatTime(pickup.scheduledArrivalTime)}</time>
              <i>
                <BusFront size={19} />
              </i>
              <time>{formatTime(destination?.scheduledArrivalTime)}</time>
            </div>
            <div>
              <strong>{pickup.name}</strong>
              <strong>{destination?.name ?? route.destinationName}</strong>
            </div>
          </div>
          {submitted ? (
            <div className="journey-confirmation" role="status">
              <CheckCircle2 size={23} />
              <p>{state.message}</p>
              <Link href="/bookings">
                Open My bookings <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <>
              {showError && !isPending && (
                <p role="alert" className="notice warning">
                  {state.message}
                </p>
              )}
              <div>
                <button className="journey-submit" type="submit" disabled={isPending}>
                  {isPending ? 'Submitting…' : waitlist ? 'Join waitlist' : 'Request shuttle seat'}
                  <ArrowRight size={18} />
                </button>
                <p className="journey-policy">
                  <Clock3 size={15} />
                  {waitlist
                    ? 'This trip is full. A seat may open later.'
                    : 'Your seat is confirmed after approval.'}
                </p>
              </div>
            </>
          )}
        </form>
      )}
      <a className="journey-return" href="#route-map">
        <ArrowUp size={16} />
        Back to map
      </a>
    </section>
  )
}

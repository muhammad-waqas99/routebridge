'use client'

import { useActionState } from 'react'
import { useState } from 'react'

import { createBookingRequest, type BookingActionState } from '@/app/actions/bookings'
import type { Recommendation } from '@/lib/supabase/recommendations'

type RecommendationBookingFormProps = {
  recommendation: Recommendation
}

const initialState: BookingActionState = {
  success: false,
  message: '',
}

export function RecommendationBookingForm({ recommendation }: RecommendationBookingFormProps) {
  const [state, formAction, isPending] = useActionState(createBookingRequest, initialState)
  const stops = recommendation.trip?.stops ?? []
  const [pickupStopId, setPickupStopId] = useState(stops[0]?.id ?? '')
  const isEmergency = recommendation.type === 'emergency_transport'
  const canRequest = isEmergency || Boolean(pickupStopId)
  const showStateMessage = state.message && !(state.message === 'Select a pickup stop before requesting this seat.' && pickupStopId)

  return (
    <form action={formAction} className="mt-4 border-t border-slate-200 pt-4">
      <input name="recommendationId" type="hidden" value={recommendation.id} />

      {!isEmergency ? (
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-500" htmlFor={`pickup-${recommendation.id}`}>
            Pickup stop
          </label>
          <select
            className="mt-2 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            id={`pickup-${recommendation.id}`}
            value={pickupStopId}
            onChange={(event) => setPickupStopId(event.target.value)}
            disabled={!stops.length}
            required
          >
            <option value="">Select a pickup stop</option>
            {stops.map((stop) => (
              <option key={stop.id} value={stop.id}>
                {stop.sequenceNumber}. {stop.name}
              </option>
            ))}
          </select>
          <input name="pickupStopId" type="hidden" value={pickupStopId} />
          {!stops.length ? (
            <p className="mt-3 border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Pickup stops are not available for this route yet. Ask the operator to complete the route stop data.
            </p>
          ) : null}
        </div>
      ) : (
        <input name="pickupStopId" type="hidden" value="" />
      )}

      {showStateMessage ? (
        <p className={state.success ? 'mt-3 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800' : 'mt-3 border border-red-200 bg-red-50 p-3 text-sm text-red-800'}>
          {state.message}
        </p>
      ) : null}

      <button className="mt-3 bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={isPending || !canRequest} type="submit">
        {isPending ? 'Submitting...' : isEmergency ? 'Request admin approval' : 'Request this seat'}
      </button>
    </form>
  )
}

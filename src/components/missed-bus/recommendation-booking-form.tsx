'use client'

import { useActionState } from 'react'
import { useState } from 'react'

import { createBookingRequest, type BookingActionState } from '@/app/actions/bookings'
import { CustomSelect } from '@/components/ui/custom-select'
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
    <form action={formAction} className="divider-form">
      <input name="recommendationId" type="hidden" value={recommendation.id} />

      {!isEmergency ? (
        <div>
          <label className="field" htmlFor={`pickup-${recommendation.id}`}>
            Pickup stop
          </label>
          <CustomSelect
            id={`pickup-${recommendation.id}`}
            name="pickupStopId"
            value={pickupStopId}
            onValueChange={setPickupStopId}
            disabled={!stops.length}
            options={stops.map((stop) => ({
              value: stop.id,
              label: `${stop.sequenceNumber}. ${stop.name}`,
            }))}
            placeholder="Select a pickup stop"
            required
          />
          {!stops.length ? (
            <p className="notice warning">
              Pickup stops are not available for this route yet. Ask the operator to complete the route stop data.
            </p>
          ) : null}
        </div>
      ) : (
        <input name="pickupStopId" type="hidden" value="" />
      )}

      {showStateMessage ? (
        <p className={state.success ? 'notice success mt-2' : 'notice warning mt-2'}>
          {state.message}
        </p>
      ) : null}

      <button className="btn btn-primary" disabled={isPending || !canRequest} type="submit">
        {isPending ? 'Submitting...' : isEmergency ? 'Request admin approval' : 'Request this seat'}
      </button>
    </form>
  )
}

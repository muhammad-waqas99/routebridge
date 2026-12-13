'use client'

import { useActionState, useMemo, useState } from 'react'

import { createMissedBusRequest, type MissedBusActionState } from '@/app/actions/missedBus'
import { CustomSelect } from '@/components/ui/custom-select'
import type { MissedBusTripOption } from '@/lib/supabase/missedBus'

type MissedBusFormProps = {
  trips: MissedBusTripOption[]
}

const initialState: MissedBusActionState = {
  success: false,
  message: '',
}

function formatTime(time: string) {
  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(`1970-01-01T${time}`))
}

export function MissedBusForm({ trips }: MissedBusFormProps) {
  const [selectedTripId, setSelectedTripId] = useState(trips[0]?.id ?? '')
  const [state, formAction, isPending] = useActionState(createMissedBusRequest, initialState)
  const selectedTrip = useMemo(
    () => trips.find((trip) => trip.id === selectedTripId) ?? trips[0],
    [selectedTripId, trips],
  )

  if (!trips.length) {
    return (
      <p className="notice">
        No active trips are available for a missed-bus request today.
      </p>
    )
  }

  return (
    <form action={formAction} className="auth-form missed-bus-form">
      <div className="field">
        <label htmlFor="tripId">
          Original trip
        </label>
        <CustomSelect
          id="tripId"
          name="tripId"
          onValueChange={setSelectedTripId}
          options={trips.map((trip) => ({
            value: trip.id,
            label: `${trip.routeName} · ${formatTime(trip.departureTime)}`,
          }))}
          value={selectedTripId}
        />
      </div>

      <div className="field">
        <label htmlFor="pickupStopId">
          Pickup stop
        </label>
        <CustomSelect
          id="pickupStopId"
          name="pickupStopId"
          options={(selectedTrip?.stops ?? []).map((stop) => ({
            value: stop.id,
            label: `${stop.sequenceNumber}. ${stop.name}`,
          }))}
          placeholder="Select a pickup stop"
          required
        />
      </div>

      <div className="field">
        <label htmlFor="reason">
          What happened?
        </label>
        <textarea
          className="textarea"
          id="reason"
          maxLength={500}
          name="reason"
          placeholder="Briefly explain why you missed the bus."
          required
        />
      </div>

      {state.message ? (
        <p className={state.success ? 'notice success' : 'notice warning'}>
          {state.message}
        </p>
      ) : null}

      <button className="btn btn-primary" disabled={isPending} type="submit">
        {isPending ? 'Submitting request...' : 'Submit missed-bus request'}
      </button>
    </form>
  )
}

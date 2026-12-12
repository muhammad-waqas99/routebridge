'use client'

import { useActionState, useMemo, useState } from 'react'

import { createMissedBusRequest, type MissedBusActionState } from '@/app/actions/missedBus'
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
      <p className="border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
        No active trips are available for a missed-bus request today.
      </p>
    )
  }

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-slate-700" htmlFor="tripId">
          Original trip
        </label>
        <select
          className="mt-2 w-full border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-900"
          id="tripId"
          name="tripId"
          onChange={(event) => setSelectedTripId(event.target.value)}
          value={selectedTripId}
        >
          {trips.map((trip) => (
            <option key={trip.id} value={trip.id}>
              {trip.routeName} · {formatTime(trip.departureTime)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700" htmlFor="pickupStopId">
          Pickup stop
        </label>
        <select
          className="mt-2 w-full border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-900"
          id="pickupStopId"
          name="pickupStopId"
          required
        >
          {selectedTrip?.stops.map((stop) => (
            <option key={stop.id} value={stop.id}>
              {stop.sequenceNumber}. {stop.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700" htmlFor="reason">
          What happened?
        </label>
        <textarea
          className="mt-2 min-h-28 w-full border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-900"
          id="reason"
          maxLength={500}
          name="reason"
          placeholder="Briefly explain why you missed the bus."
          required
        />
      </div>

      {state.message ? (
        <p className={state.success ? 'border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800' : 'border border-red-200 bg-red-50 p-4 text-sm text-red-800'}>
          {state.message}
        </p>
      ) : null}

      <button className="bg-slate-900 px-4 py-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={isPending} type="submit">
        {isPending ? 'Submitting request...' : 'Submit missed-bus request'}
      </button>
    </form>
  )
}

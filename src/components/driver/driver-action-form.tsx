'use client'

import { useActionState } from 'react'

import { performDriverAction, type DriverActionState } from '@/app/actions/driver'

const initialState: DriverActionState = { success: false, message: '' }

type DriverActionFormProps = {
  action: 'start' | 'complete' | 'boarded' | 'completed' | 'no_show'
  tripId?: string
  bookingId?: string
  label: string
  variant?: 'dark' | 'light' | 'danger'
}

export function DriverActionForm({ action, tripId, bookingId, label, variant = 'dark' }: DriverActionFormProps) {
  const [state, formAction, isPending] = useActionState(performDriverAction, initialState)
  const buttonClass = variant === 'danger' ? 'btn btn-danger' : variant === 'light' ? 'btn btn-secondary' : 'btn btn-primary'

  return (
    <form action={formAction}>
      <input name="action" type="hidden" value={action} />
      {tripId ? <input name="tripId" type="hidden" value={tripId} /> : null}
      {bookingId ? <input name="bookingId" type="hidden" value={bookingId} /> : null}
      <button className={`${buttonClass} btn-small`} disabled={isPending} type="submit">
        {isPending ? 'Saving...' : label}
      </button>
      {state.message ? (
        <p className={state.success ? 'notice success' : 'notice warning'}>{state.message}</p>
      ) : null}
    </form>
  )
}

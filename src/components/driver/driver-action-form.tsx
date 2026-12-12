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
  const buttonClass = variant === 'danger'
    ? 'border border-red-200 bg-white text-red-700'
    : variant === 'light'
      ? 'border border-slate-300 bg-white text-slate-700'
      : 'bg-slate-900 text-white'

  return (
    <form action={formAction}>
      <input name="action" type="hidden" value={action} />
      {tripId ? <input name="tripId" type="hidden" value={tripId} /> : null}
      {bookingId ? <input name="bookingId" type="hidden" value={bookingId} /> : null}
      <button className={`${buttonClass} px-3 py-2 text-sm font-medium disabled:opacity-60`} disabled={isPending} type="submit">
        {isPending ? 'Saving...' : label}
      </button>
      {state.message ? (
        <p className={state.success ? 'mt-2 text-xs text-emerald-700' : 'mt-2 text-xs text-red-700'}>{state.message}</p>
      ) : null}
    </form>
  )
}

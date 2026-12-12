'use client'

import { useActionState } from 'react'

import { cancelStudentBooking, type BookingReviewActionState } from '@/app/actions/bookingOperations'

const initialState: BookingReviewActionState = { success: false, message: '' }

export function CancelBookingForm({ bookingId }: { bookingId: string }) {
  const [state, formAction, isPending] = useActionState(cancelStudentBooking, initialState)

  return (
    <form action={formAction} className="mt-3">
      <input name="bookingId" type="hidden" value={bookingId} />
      <button className="border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-60" disabled={isPending} type="submit">
        {isPending ? 'Cancelling...' : 'Cancel booking'}
      </button>
      {state.message ? (
        <p className={state.success ? 'mt-3 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800' : 'mt-3 border border-red-200 bg-red-50 p-3 text-sm text-red-800'}>
          {state.message}
        </p>
      ) : null}
    </form>
  )
}

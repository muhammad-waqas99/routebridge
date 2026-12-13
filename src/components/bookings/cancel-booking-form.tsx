'use client'

import { useActionState } from 'react'

import { cancelStudentBooking, type BookingReviewActionState } from '@/app/actions/bookingOperations'

const initialState: BookingReviewActionState = { success: false, message: '' }

export function CancelBookingForm({ bookingId }: { bookingId: string }) {
  const [state, formAction, isPending] = useActionState(cancelStudentBooking, initialState)

  return (
    <form action={formAction} className="actions">
      <input name="bookingId" type="hidden" value={bookingId} />
      <button className="btn btn-secondary btn-small" disabled={isPending} type="submit">
        {isPending ? 'Cancelling...' : 'Cancel booking'}
      </button>
      {state.message ? (
        <p className={state.success ? 'notice success mt-2' : 'notice warning mt-2'}>
          {state.message}
        </p>
      ) : null}
    </form>
  )
}

'use client'

import { useActionState } from 'react'

import { reviewBookingRequestAction, type BookingReviewActionState } from '@/app/actions/bookingOperations'

type BookingReviewFormProps = {
  bookingId: string
}

const initialState: BookingReviewActionState = { success: false, message: '' }

export function BookingReviewForm({ bookingId }: BookingReviewFormProps) {
  const [state, formAction, isPending] = useActionState(reviewBookingRequestAction, initialState)

  return (
    <form action={formAction} className="divider-form">
      <input name="bookingId" type="hidden" value={bookingId} />
      <label className="field" htmlFor={`reason-${bookingId}`}>
        Rejection reason (required only when rejecting)
      </label>
      <input
        className="input"
        id={`reason-${bookingId}`}
        maxLength={500}
        name="rejectionReason"
        placeholder="Reason for rejection"
        type="text"
      />
      <div className="actions">
        <button
          className="btn btn-primary btn-small"
          disabled={isPending}
          name="decision"
          type="submit"
          value="approved"
        >
          Approve and reserve seat
        </button>
        <button
          className="btn btn-danger btn-small"
          disabled={isPending}
          name="decision"
          type="submit"
          value="rejected"
        >
          Reject request
        </button>
      </div>
      {state.message ? (
        <p className={state.success ? 'notice success mt-2' : 'notice warning mt-2'}>
          {state.message}
        </p>
      ) : null}
    </form>
  )
}

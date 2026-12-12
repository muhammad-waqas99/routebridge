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
    <form action={formAction} className="mt-4 border-t border-slate-200 pt-4">
      <input name="bookingId" type="hidden" value={bookingId} />
      <label className="block text-xs font-medium uppercase tracking-wide text-slate-500" htmlFor={`reason-${bookingId}`}>
        Rejection reason (required only when rejecting)
      </label>
      <input
        className="mt-2 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
        id={`reason-${bookingId}`}
        maxLength={500}
        name="rejectionReason"
        placeholder="Reason for rejection"
        type="text"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className="bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isPending}
          name="decision"
          type="submit"
          value="approved"
        >
          Approve and reserve seat
        </button>
        <button
          className="border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isPending}
          name="decision"
          type="submit"
          value="rejected"
        >
          Reject request
        </button>
      </div>
      {state.message ? (
        <p className={state.success ? 'mt-3 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800' : 'mt-3 border border-red-200 bg-red-50 p-3 text-sm text-red-800'}>
          {state.message}
        </p>
      ) : null}
    </form>
  )
}

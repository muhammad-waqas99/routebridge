import { BookingReviewForm } from './booking-review-form'
import type { BookingRequest } from '@/lib/supabase/bookings'
import { formatDateTime, formatTime } from '@/lib/formatters'

export function BookingRequestPanel({ requests }: { requests: BookingRequest[] }) {
  return (
    <section className="mt-6 border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-semibold text-slate-900">Booking requests</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Approve eligible requests to reserve a seat, or reject them with a clear reason.
      </p>
      <div className="mt-6 space-y-4">
        {requests.length ? requests.map((request) => (
          <article className="border border-slate-200 p-4" key={request.bookingId}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{request.bookingCode}</p>
                <h3 className="mt-2 font-medium text-slate-900">{request.studentName}</h3>
                <p className="mt-1 text-sm text-slate-600">{request.studentEmail ?? 'Email unavailable'} · Student {request.studentNumber}</p>
              </div>
              <span className="border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium capitalize text-amber-800">
                {request.status.replaceAll('_', ' ')}
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {request.routeName} · {request.originName} to {request.destinationName} · Pickup {request.pickupStopName} · Departure {formatTime(request.departureTime)}
            </p>
            <p className="mt-2 text-sm text-slate-600">Seats: {request.availableSeats} available of {request.totalSeats} total · {request.reservedSeats} reserved</p>
            <p className="mt-1 text-xs text-slate-500">Requested {formatDateTime(request.requestedAt)}</p>
            <BookingReviewForm bookingId={request.bookingId} />
          </article>
        )) : (
          <p className="border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">No booking requests are waiting for review.</p>
        )}
      </div>
    </section>
  )
}

import { BookingReviewForm } from './booking-review-form'
import type { BookingRequest } from '@/lib/supabase/bookings'
import { formatDateTime, formatTime } from '@/lib/formatters'

export function BookingRequestPanel({ requests }: { requests: BookingRequest[] }) {
  return (
    <section className="panel panel-pad">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Booking requests</h2>
          <p className="panel-sub">Approve eligible requests to reserve a seat, or reject them with a clear reason.</p>
        </div>
      </div>
      <div className="grid">
        {requests.length ? requests.map((request) => (
          <article className="route-card" key={request.bookingId}>
            <div className="route-top">
              <div>
                <p className="eyebrow">{request.bookingCode}</p>
                <h3 className="route-title">{request.studentName}</h3>
                <p className="route-org">{request.studentEmail ?? 'Email unavailable'} · Student {request.studentNumber}</p>
              </div>
              <span className="badge warning">
                {request.status.replaceAll('_', ' ')}
              </span>
            </div>
            <p className="timeline-desc">
              {request.routeName} · {request.originName} to {request.destinationName} · Pickup {request.pickupStopName} · Departure {formatTime(request.departureTime)}
            </p>
            <div className="route-meta"><span className="meta-pill">{request.availableSeats} available of {request.totalSeats} seats</span><span className="meta-pill">{request.reservedSeats} reserved</span><span className="meta-pill">Requested {formatDateTime(request.requestedAt)}</span></div>
            <BookingReviewForm bookingId={request.bookingId} />
          </article>
        )) : (
          <div className="empty"><h3>No booking requests are waiting for review.</h3></div>
        )}
      </div>
    </section>
  )
}

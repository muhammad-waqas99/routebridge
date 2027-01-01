import { RecordList } from '@/components/layout/record-list'
import { BookingReviewForm } from './booking-review-form'
import type { BookingRequest } from '@/lib/supabase/bookings'
import { formatDateTime, formatTime } from '@/lib/formatters'

export function BookingRequestPanel({ requests }: { requests: BookingRequest[] }) {
  return (
    <section className="panel panel-pad">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Booking requests</h2>
          <p className="panel-sub">
            Approve eligible requests to reserve a seat, or reject them with a clear reason.
          </p>
        </div>
      </div>
      <div className="grid">
        {requests.length ? (
          <RecordList
            label="requests"
            entries={requests.map((request) => ({
              id: request.bookingId,
              group: request.status,
                sort: {'Fewest seats': request.availableSeats,'Oldest request': Date.parse(request.requestedAt)},
              keywords: [
                request.studentName,
                request.studentEmail,
                request.studentNumber,
                request.bookingCode,
                request.routeName,
              ].join(' '),
              content: (
                <article className="route-card">
                  <div className="route-top">
                    <div>
                      <p className="eyebrow">{request.bookingCode}</p>
                      <h3 className="route-title">{request.studentName}</h3>
                      <p className="route-org">
                        {request.studentEmail ?? 'Email unavailable'} · Student {request.studentNumber}
                      </p>
                    </div>
                    <span className="badge warning">{request.status.replaceAll('_', ' ')}</span>
                  </div>
                  <p className="timeline-desc">
                    {request.routeName} · {request.originName} to {request.destinationName} · Pickup{' '}
                    {request.pickupStopName} · Departure {formatTime(request.departureTime)}
                  </p>
                  <div className="route-meta">
                    <span className="meta-pill">
                      {request.availableSeats} available of {request.totalSeats} seats
                    </span>
                    <span className="meta-pill">{request.reservedSeats} reserved</span>
                    <span className="meta-pill">Requested {formatDateTime(request.requestedAt)}</span>
                  </div>
                  <div className="capacity-row">
                    <span>Reserved seats</span><progress max={Math.max(1,request.totalSeats ?? 0)} value={request.reservedSeats ?? 0} aria-label="Reserved seats" />
                  </div>
                  <BookingReviewForm bookingId={request.bookingId} />
                </article>
              ),
            }))}
          />
        ) : (
          <div className="empty">
            <h3>No booking requests are waiting for review.</h3>
          </div>
        )}
      </div>
    </section>
  )
}

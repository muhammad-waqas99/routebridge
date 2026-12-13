import Link from 'next/link'
import { connection } from 'next/server'

import { CancelBookingForm } from '@/components/bookings/cancel-booking-form'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { AppShell } from '@/components/layout/app-shell'
import { getStudentBookings } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'

export const instant = false

export default async function BookingsPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const { bookings, error } = await getStudentBookings(supabase, profile.id)

  return (
    <AppShell profile={profile} activePath="/bookings" title="My bookings" description="Track every request, approval decision and reserved seat.">
      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Booking history</h2>
            <p className="panel-sub">Only your requests are visible here.</p>
          </div>
          <div className="actions">
            <span className="badge info">{bookings.length} requests</span>
            <Link className="btn btn-secondary btn-small" href="/routes">Find shuttle</Link>
          </div>
        </div>
        {error ? (
          <div className="notice warning">Bookings could not be loaded right now.</div>
        ) : bookings.length ? (
          <div className="grid">
            {bookings.map((booking) => (
              <article className="route-card" key={booking.id}>
                <div className="route-top">
                  <div>
                    <p className="eyebrow">{booking.bookingCode}</p>
                    <h3 className="route-title">{booking.routeName}</h3>
                    <p className="route-org">
                      {booking.originName} → {booking.destinationName} · Requested {formatDateTime(booking.requestedAt)}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      booking.status === 'approved' || booking.status === 'boarded' || booking.status === 'completed'
                        ? 'success'
                        : booking.status === 'rejected' || booking.status === 'cancelled' || booking.status === 'no_show'
                          ? 'danger'
                          : 'warning'
                    }`}
                  >
                    {booking.status.replaceAll('_', ' ')}
                  </span>
                </div>
                <div className="route-meta">
                  <span className="meta-pill">Pickup · {booking.pickupStopName}</span>
                  <span className="meta-pill">
                    {booking.departureTime ? `Departure ${formatTime(booking.departureTime)}` : 'Schedule pending'}
                    {booking.serviceDate ? ` (${formatDate(booking.serviceDate)})` : ''}
                  </span>
                  {booking.dropoffStopName ? <span className="meta-pill">Drop-off · {booking.dropoffStopName}</span> : null}
                </div>
                {booking.rejectionReason ? <p className="notice warning">Reason: {booking.rejectionReason}</p> : null}
                <div className="actions">
                  {booking.routeId ? (
                    <Link className="btn btn-secondary btn-small" href={`/routes/${booking.routeId}`}>
                      View route
                    </Link>
                  ) : null}
                  {['requested', 'approved', 'waitlisted'].includes(booking.status) ? (
                    <CancelBookingForm bookingId={booking.id} />
                  ) : null}
                </div>
                {['approved', 'boarded', 'completed'].includes(booking.status) ? (
                  <IncidentReportForm bookingId={booking.id} tripId={booking.tripId} />
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            <div className="empty-mark">▣</div>
            <h3>No bookings yet</h3>
            <p>Reserve a seat from Find shuttle or request an alternative from Missed My Bus.</p>
            <div className="actions mt-3">
              <Link className="btn btn-primary btn-small" href="/routes">Browse verified routes</Link>
              <Link className="btn btn-secondary btn-small" href="/missed-bus">Missed My Bus</Link>
            </div>
          </div>
        )}
      </section>
    </AppShell>
  )
}

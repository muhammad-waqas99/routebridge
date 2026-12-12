import { connection } from 'next/server'

import { CancelBookingForm } from '@/components/bookings/cancel-booking-form'
import { AppShell } from '@/components/layout/app-shell'
import { getStudentBookings } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDateTime } from '@/lib/formatters'

export const instant = false

export default async function BookingsPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const { bookings, error } = await getStudentBookings(supabase, profile.id)

  return (
    <AppShell profile={profile} activePath="/bookings" title="My bookings" description="Track every request, approval decision and reserved seat.">
      <section className="panel panel-pad">
        <div className="panel-head"><div><h2 className="panel-title">Booking history</h2><p className="panel-sub">Only your requests are visible here.</p></div><span className="badge info">{bookings.length} requests</span></div>
        {error ? <div className="notice warning">Bookings could not be loaded right now.</div> : bookings.length ? <div className="grid">{bookings.map((booking) => <article className="route-card" key={booking.id}><div className="route-top"><div><p className="eyebrow">{booking.bookingCode}</p><h3 className="route-title">Transport booking</h3><p className="route-org">Requested {formatDateTime(booking.requestedAt)}</p></div><span className={`badge ${booking.status === 'approved' || booking.status === 'boarded' ? 'success' : booking.status === 'rejected' || booking.status === 'cancelled' ? 'danger' : 'warning'}`}>{booking.status.replaceAll('_', ' ')}</span></div><div className="route-meta"><span className="meta-pill">Booking code {booking.bookingCode}</span><span className="meta-pill">Trip reserved</span><span className="meta-pill">Pickup stop linked</span></div>{booking.rejectionReason ? <p className="notice warning">Reason: {booking.rejectionReason}</p> : null}{['requested', 'approved', 'boarded'].includes(booking.status) ? <CancelBookingForm bookingId={booking.id} /> : null}</article>)}</div> : <div className="empty"><div className="empty-mark">▣</div><h3>No bookings yet</h3><p>Approved alternative transport requests will appear here.</p></div>}
      </section>
    </AppShell>
  )
}

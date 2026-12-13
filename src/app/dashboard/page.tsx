import Link from 'next/link'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { AppIcon } from '@/components/layout/app-icon'
import { NotificationList } from '@/components/notifications/notification-list'
import { getStudentBookings } from '@/lib/supabase/bookings'
import { getNotifications } from '@/lib/supabase/operations'
import { getStudentRoutes } from '@/lib/supabase/routes'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'

export const instant = false

function relation<T>(value: T | T[] | null | undefined) {
  return Array.isArray(value) ? value[0] ?? null : value
}

export default async function DashboardPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const [{ bookings }, notificationsResult, studentRoutesResult, { data: resolvedRequests }] = await Promise.all([
    getStudentBookings(supabase, profile.id),
    getNotifications(supabase),
    getStudentRoutes(),
    supabase.from('missed_bus_requests').select('resolved_booking_id').eq('student_user_id', profile.id).eq('status', 'resolved').order('resolved_at', { ascending: false }).limit(10),
  ])
  const emergencyBookingId = resolvedRequests?.find((request) => request.resolved_booking_id)?.resolved_booking_id ?? null
  const { data: emergencyBookingDetails } = emergencyBookingId
    ? await supabase.from('bookings').select('id, booking_code, pickup_stop_id, status, trips(service_date, departure_time, routes(name, origin_name, destination_name)), pickup_stops(name)').eq('id', emergencyBookingId).maybeSingle()
    : { data: null }
  const { data: activeBooking } = await supabase
    .from('bookings')
    .select('trip_id, status, trips(id, status, service_date, departure_time, routes(name, origin_name, destination_name), seat_capacity(total_seats, available_seats))')
    .eq('student_user_id', profile.id)
    .in('status', ['approved', 'boarded'])
    .order('requested_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const activeTripId = activeBooking?.trip_id ?? null
  const { data: tripProgress } = activeTripId
    ? await supabase.from('trip_progress').select('progress_percent, delay_minutes, current_stop_id').eq('trip_id', activeTripId).maybeSingle()
    : { data: null }
  const activeTrip = relation(activeBooking?.trips)
  const activeRoute = relation(activeTrip?.routes)
  const activeCapacity = relation(activeTrip?.seat_capacity)
  const fallbackRoute = studentRoutesResult.routes.find((route) => route.nextDeparture)
  const nextTripTime = activeTrip?.departure_time ?? fallbackRoute?.nextDeparture ?? null
  const availableSeats = activeCapacity?.available_seats ?? fallbackRoute?.availableSeats ?? null
  const emergencyTrip = relation(emergencyBookingDetails?.trips)
  const emergencyRoute = relation(emergencyTrip?.routes)
  const emergencyPickupStop = relation(emergencyBookingDetails?.pickup_stops)

  return (
    <AppShell profile={profile} activePath="/dashboard" title="Student dashboard" description="Your regular shuttle, approved routes and fallback transport options.">
      <div className="grid stats-grid">
        <section className="panel stat"><div className="stat-top"><span className="stat-label">Verification</span><span className="stat-icon"><AppIcon name="shield" size={16} /></span></div><div className="stat-value">Verified</div><div className="stat-foot">College access is active</div></section>
        <section className="panel stat"><div className="stat-top"><span className="stat-label">Next trip</span><span className="stat-icon"><AppIcon name="activity" size={16} /></span></div><div className="stat-value">{nextTripTime ? formatTime(nextTripTime) : '—'}</div><div className="stat-foot">{activeTrip ? 'Approved transport' : fallbackRoute?.name ?? 'No trip scheduled'}</div></section>
        <section className="panel stat"><div className="stat-top"><span className="stat-label">Seats available</span><span className="stat-icon"><AppIcon name="bus" size={16} /></span></div><div className="stat-value">{availableSeats ?? '—'}</div><div className="stat-foot">Checked before approval</div></section>
        <section className="panel stat"><div className="stat-top"><span className="stat-label">My requests</span><span className="stat-icon"><AppIcon name="ticket" size={16} /></span></div><div className="stat-value">{bookings.length}</div><div className="stat-foot">Booking history</div></section>
      </div>

      {emergencyBookingDetails ? <section className="panel panel-pad emergency-confirmation-panel"><div className="panel-head"><div><h2 className="panel-title">Emergency transport approved</h2><p className="panel-sub">Your replacement seat has been confirmed by the college admin.</p></div><span className="badge success">Seat confirmed</span></div><div className="emergency-confirmation"><strong>{emergencyRoute?.name ?? 'Emergency transport'}</strong><span>Booking {emergencyBookingDetails.booking_code} · {emergencyBookingDetails.status}</span><span>Pickup: {emergencyPickupStop?.name ?? 'Pickup stop confirmed'}</span><span>Route: {emergencyRoute?.origin_name ?? 'Origin unavailable'} → {emergencyRoute?.destination_name ?? 'Destination unavailable'}</span><span>Departure: {formatTime(emergencyTrip?.departure_time)}</span></div></section> : null}

      <div className="grid split">
        <div className="grid">
          <section className="panel panel-pad">
            <div className="panel-head"><div><h2 className="panel-title">Your transport overview</h2><p className="panel-sub">Find approved routes and request help when your regular shuttle is missed.</p></div><span className="badge success">Verified student</span></div>
            <div className="keyval"><span>Name</span><b>{profile.full_name}</b></div>
            <div className="keyval"><span>College</span><b>{profile.email}</b></div>
            <div className="actions action-row-spaced"><Link className="btn btn-primary" href="/routes">Find approved routes <span aria-hidden="true">→</span></Link><Link className="btn btn-secondary" href="/missed-bus">Missed my bus</Link></div>
          </section>
          {activeTrip ? <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Active trip</h2><p className="panel-sub">{activeRoute?.name ?? 'Approved route'} · {formatDate(activeTrip.service_date)} · {formatTime(activeTrip.departure_time)}</p></div><span className="badge success">{activeTrip.status}</span></div><div className="route-meta"><span className="meta-pill">{activeRoute?.origin_name ?? 'Origin'} → {activeRoute?.destination_name ?? 'Destination'}</span><span className="meta-pill">Progress {tripProgress?.progress_percent ?? 0}%</span><span className="meta-pill">Delay {tripProgress?.delay_minutes ?? 0} min</span></div><div className="metric-line metric-line-offset"><i style={{ width: `${Math.min(100, Math.max(0, tripProgress?.progress_percent ?? 0))}%` }} /></div></section> : null}
        </div>

        <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">My bookings</h2><p className="panel-sub">Requests from review through boarding.</p></div><span className="badge info">{bookings.length} total</span></div>{bookings.length ? <div className="timeline-list">{bookings.slice(0, 4).map((booking) => <div className="timeline-row" key={booking.id}><span className="timeline-mark">✓</span><div className="timeline-copy"><div className="timeline-title">{booking.bookingCode} · {booking.status}</div><div className="timeline-desc">Requested {formatDateTime(booking.requestedAt)}</div></div></div>)}</div> : <div className="empty"><div className="empty-mark">▣</div><h3>No booking requests yet</h3><p>Approved alternatives will appear after you submit a missed-bus request.</p></div>}</section>
      </div>

      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

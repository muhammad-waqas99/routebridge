import { connection } from 'next/server'

import { NotificationList } from '@/components/notifications/notification-list'
import { formatDateTime, formatDate, formatTime } from '@/lib/formatters'
import { AppShell } from '@/components/layout/app-shell'
import { getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function ParentPage() {
  await connection()
  const { user, profile } = await requireRole(['parent_guardian'])
  const supabase = await createClient()
  const { data: parent } = await supabase.from('parents').select('student_user_id, relationship').eq('user_id', user.id).maybeSingle()
  const studentId = parent?.student_user_id
  const [{ data: student }, { data: bookings }, { data: requests }, notificationsResult] = await Promise.all([
    studentId ? supabase.from('students').select('student_number, verification_status, colleges(name), users(full_name, email)').eq('user_id', studentId).maybeSingle() : Promise.resolve({ data: null }),
    studentId ? supabase.from('bookings').select('id, booking_code, trip_id, status, pickup_stop_id, requested_at, trips(service_date, departure_time, status, routes(name, origin_name, destination_name))').eq('student_user_id', studentId).order('requested_at', { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
    studentId ? supabase.from('missed_bus_requests').select('id, original_trip_id, pickup_stop_id, status, reason, requested_at, resolved_booking_id').eq('student_user_id', studentId).order('requested_at', { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
    getNotifications(supabase),
  ])
  const bookingRows = bookings ?? []
  const bookingIds = bookingRows.map((booking) => booking.id)
  const tripIds = bookingRows.map((booking) => booking.trip_id)
  const [{ data: progressRows }, { data: incidentRows }] = await Promise.all([
    tripIds.length ? supabase.from('trip_progress').select('trip_id, current_stop_id, progress_percent, delay_minutes').in('trip_id', tripIds) : Promise.resolve({ data: [] }),
    tripIds.length || bookingIds.length
      ? supabase.from('incidents').select('id, trip_id, booking_id, incident_type, severity, description, status, created_at').order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
  ])
  const currentStopIds = (progressRows ?? []).map((progress) => progress.current_stop_id).filter((stopId): stopId is string => Boolean(stopId))
  const pickupStopIds = bookingRows.map((booking) => booking.pickup_stop_id).filter((stopId): stopId is string => Boolean(stopId))
  const stopIds = [...new Set([...currentStopIds, ...pickupStopIds])]
  const { data: stopRows } = stopIds.length
    ? await supabase.from('stops').select('id, name').in('id', stopIds)
    : { data: [] }
  const progressByTripId = new Map((progressRows ?? []).map((progress) => [progress.trip_id, progress]))
  const stopNames = new Map((stopRows ?? []).map((stop) => [stop.id, stop.name]))
  const pickupStopNames = stopNames
  const linkedIncidents = (incidentRows ?? []).filter((incident) => tripIds.includes(incident.trip_id) || bookingIds.includes(incident.booking_id))
  const requestTripIds = (requests ?? []).map((request) => request.original_trip_id)
  const requestStopIds = (requests ?? []).map((request) => request.pickup_stop_id).filter((stopId): stopId is string => Boolean(stopId))
  const [{ data: requestTrips }, { data: requestStops }] = await Promise.all([
    requestTripIds.length ? supabase.from('trips').select('id, service_date, departure_time, route_id').in('id', requestTripIds) : Promise.resolve({ data: [] }),
    requestStopIds.length ? supabase.from('stops').select('id, name').in('id', requestStopIds) : Promise.resolve({ data: [] }),
  ])
  const requestRouteIds = (requestTrips ?? []).map((trip) => trip.route_id)
  const { data: requestRoutes } = requestRouteIds.length
    ? await supabase.from('routes').select('id, name, origin_name, destination_name').in('id', requestRouteIds)
    : { data: [] }
  const requestTripById = new Map((requestTrips ?? []).map((trip) => [trip.id, trip]))
  const requestStopById = new Map((requestStops ?? []).map((stop) => [stop.id, stop.name]))
  const requestRouteById = new Map((requestRoutes ?? []).map((route) => [route.id, route]))
  const studentRecord = student as { student_number: string; verification_status: string; users: { full_name: string; email: string } | { full_name: string; email: string }[] | null; colleges: { name: string } | { name: string }[] | null } | null
  const studentUser = studentRecord && (Array.isArray(studentRecord.users) ? studentRecord.users[0] : studentRecord.users)
  const studentCollege = studentRecord && (Array.isArray(studentRecord.colleges) ? studentRecord.colleges[0] : studentRecord.colleges)
  const activeBooking = bookingRows[0]
  const activeTrip = activeBooking ? (Array.isArray(activeBooking.trips) ? activeBooking.trips[0] : activeBooking.trips) : null
  const activeRoute = activeTrip && (Array.isArray(activeTrip.routes) ? activeTrip.routes[0] : activeTrip.routes)
  const activeProgress = activeBooking ? progressByTripId.get(activeBooking.trip_id) : null
  const emergencyBookings = bookingRows.filter((booking) => (requests ?? []).some((request) => request.resolved_booking_id === booking.id))

  return (
    <AppShell profile={profile} activePath="/parent" title="Parent or guardian dashboard" description="Monitor the linked student's approved trips, missed-bus requests, boarding and incidents.">
      <div className="grid stats-grid">
        <section className="panel stat"><div className="stat-top"><span className="stat-label">Linked student</span><span className="stat-icon">●</span></div><div className="stat-value">{studentUser?.full_name ?? 'Unavailable'}</div><div className="stat-foot">{studentRecord?.student_number ?? 'No student linked'}</div></section>
        <section className="panel stat"><div className="stat-top"><span className="stat-label">Regular shuttle</span><span className="stat-icon">↗</span></div><div className="stat-value">{activeTrip ? formatTime(activeTrip.departure_time) : '—'}</div><div className="stat-foot">{activeRoute?.name ?? 'No active trip'}</div></section>
        <section className="panel stat"><div className="stat-top"><span className="stat-label">Current request</span><span className="stat-icon">□</span></div><div className="stat-value capitalize">{activeBooking?.status ?? 'None'}</div><div className="stat-foot">{activeBooking?.booking_code ?? 'No booking yet'}</div></section>
        <section className="panel stat"><div className="stat-top"><span className="stat-label">Trip progress</span><span className="stat-icon">●</span></div><div className="stat-value">{activeProgress?.progress_percent ?? 0}%</div><div className="stat-foot">{activeProgress?.current_stop_id ? stopNames.get(activeProgress.current_stop_id) ?? 'Current stop' : 'No live trip update'}</div></section>
      </div>

      {studentRecord ? <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Linked student</h2><p className="panel-sub">Only this student&apos;s transport activity is visible.</p></div><span className="badge success">{studentRecord.verification_status}</span></div><div className="keyval"><span>Name</span><b>{studentUser?.full_name ?? 'Student name unavailable'}</b></div><div className="keyval"><span>Email</span><b>{studentUser?.email ?? 'Email unavailable'}</b></div><div className="keyval"><span>College</span><b>{studentCollege?.name ?? 'College unavailable'}</b></div></section> : <p className="notice warning">No linked student is available.</p>}

      {emergencyBookings.length ? <section className="panel panel-pad emergency-confirmation-panel"><div className="panel-head"><div><h2 className="panel-title">Emergency transport confirmed</h2><p className="panel-sub">The linked student has an approved replacement seat.</p></div><span className="badge success">Seat confirmed</span></div>{emergencyBookings.map((booking) => { const trip = Array.isArray(booking.trips) ? booking.trips[0] : booking.trips; const route = trip && (Array.isArray(trip.routes) ? trip.routes[0] : trip.routes); return <article className="emergency-confirmation" key={booking.id}><strong>{route?.name ?? 'Emergency transport'}</strong><span>Booking {booking.booking_code} · {booking.status}</span><span>Pickup: {pickupStopNames.get(booking.pickup_stop_id) ?? 'Pickup stop confirmed'}</span><span>Route: {route?.origin_name ?? 'Origin unavailable'} → {route?.destination_name ?? 'Destination unavailable'}</span><span>Departure: {formatTime(trip?.departure_time)}</span></article>})}</section> : null}

      <div className="grid split">
        <div className="grid">
          <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Booking and trip status</h2><p className="panel-sub">Approved trips, current stop and simulated progress.</p></div><span className="badge info">No live GPS</span></div>{bookingRows.length ? bookingRows.map((booking) => { const trip = Array.isArray(booking.trips) ? booking.trips[0] : booking.trips; const route = trip && (Array.isArray(trip.routes) ? trip.routes[0] : trip.routes); const progress = progressByTripId.get(booking.trip_id); return <article className="timeline-row" key={booking.id}><span className="timeline-mark">□</span><div className="timeline-copy"><div className="timeline-title">{route?.name ?? 'Trip'} · <span className="capitalize">{booking.status}</span></div><div className="timeline-desc">{booking.booking_code} · {formatDate(trip?.service_date)} at {formatTime(trip?.departure_time)} · {trip?.status ?? 'Status unavailable'}</div>{progress ? <div className="timeline-desc">Current stop: {stopNames.get(progress.current_stop_id) ?? 'Route in progress'} · Progress {progress.progress_percent}% · Delay {progress.delay_minutes} minutes</div> : null}</div></article> }) : <div className="empty"><div className="empty-mark">□</div><h3>No bookings are available</h3><p>The linked student has no booking activity yet.</p></div>}</section>
          <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Missed-bus requests</h2><p className="panel-sub">Reason, pickup stop and scheduled trip details.</p></div></div>{(requests ?? []).length ? (requests ?? []).map((request) => { const trip = requestTripById.get(request.original_trip_id); const route = trip ? requestRouteById.get(trip.route_id) : null; return <article className="route-card" key={request.id}><div className="route-top"><div><h3 className="route-title">{route?.name ?? 'Route unavailable'}</h3><p className="route-org">{route?.origin_name ?? 'Origin unavailable'} to {route?.destination_name ?? 'Destination unavailable'}</p></div><span className="badge warning capitalize">{request.status}</span></div><div className="route-meta"><span className="meta-pill">Pickup: {requestStopById.get(request.pickup_stop_id) ?? 'Stop unavailable'}</span><span className="meta-pill">Scheduled {formatDate(trip?.service_date)} at {formatTime(trip?.departure_time)}</span><span className="meta-pill">Requested {formatDateTime(request.requested_at)}</span></div><p className="timeline-desc">Reason: {request.reason ?? 'No reason provided'}</p></article> }) : <div className="empty"><h3>No missed-bus requests</h3><p>No requests are available for the linked student.</p></div>}</section>
        </div>
        <div className="grid">
          <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Linked trip incidents</h2><p className="panel-sub">Safety updates related to the student&apos;s trips.</p></div></div>{linkedIncidents.length ? linkedIncidents.map((incident) => <article className="route-card" key={incident.id}><div className="route-top"><strong>{incident.incident_type}</strong><span className="badge danger">{incident.severity} · {incident.status}</span></div><p className="timeline-desc">{incident.description}</p></article>) : <div className="empty"><h3>No linked incidents</h3><p>No incidents have been reported for the linked student&apos;s trips.</p></div>}</section>
          <NotificationList notifications={notificationsResult.notifications} />
        </div>
      </div>
    </AppShell>
  )
}

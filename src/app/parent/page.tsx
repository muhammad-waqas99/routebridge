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
  const { data: stopRows } = currentStopIds.length
    ? await supabase.from('stops').select('id, name').in('id', currentStopIds)
    : { data: [] }
  const progressByTripId = new Map((progressRows ?? []).map((progress) => [progress.trip_id, progress]))
  const stopNames = new Map((stopRows ?? []).map((stop) => [stop.id, stop.name]))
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

  return (
    <AppShell profile={profile} activePath="/parent" title="Parent or guardian dashboard" description="Monitor the linked student's approved trips, missed-bus requests, boarding and incidents.">
      {studentRecord ? <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Linked student</h2><p className="mt-2 font-medium text-slate-900">{studentUser?.full_name ?? 'Student name unavailable'}</p><p className="mt-1 text-sm text-slate-600">{studentUser?.email ?? 'Email unavailable'} · {studentRecord.student_number}</p><p className="mt-1 text-sm text-slate-600">{Array.isArray(studentRecord.colleges) ? studentRecord.colleges[0]?.name : studentRecord.colleges?.name} · {studentRecord.verification_status}</p></section> : <p className="mt-6 border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">No linked student is available.</p>}
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Booking and trip status</h2>{bookingRows.length ? bookingRows.map((booking) => { const trip = Array.isArray(booking.trips) ? booking.trips[0] : booking.trips; const route = trip && (Array.isArray(trip.routes) ? trip.routes[0] : trip.routes); const progress = progressByTripId.get(booking.trip_id); return <article className="mt-3 border border-slate-200 p-4" key={booking.id}><p className="font-medium">{booking.booking_code} · {booking.status}</p><p className="mt-1 text-sm text-slate-600">{route?.name ?? 'Trip'} · {formatDate(trip?.service_date)} at {formatTime(trip?.departure_time)} · {trip?.status}</p>{progress ? <p className="mt-2 text-sm text-slate-600">Current stop: {stopNames.get(progress.current_stop_id) ?? 'Route in progress'} · Progress: {progress.progress_percent}% · Delay: {progress.delay_minutes} minutes</p> : null}</article> }) : <p className="mt-3 text-sm text-slate-600">No bookings are available for the linked student.</p>}</section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Missed-bus requests</h2>{(requests ?? []).length ? (requests ?? []).map((request) => { const trip = requestTripById.get(request.original_trip_id); const route = trip ? requestRouteById.get(trip.route_id) : null; return <article className="mt-3 border border-slate-200 p-4 text-sm" key={request.id}><p className="font-medium capitalize">{request.status} · {formatDateTime(request.requested_at)}</p><p className="mt-1 text-slate-600">{route?.name ?? 'Route unavailable'} · {route?.origin_name ?? 'Origin unavailable'} to {route?.destination_name ?? 'Destination unavailable'}</p><p className="mt-1 text-slate-600">Missed pickup: {requestStopById.get(request.pickup_stop_id) ?? 'Stop unavailable'} · Scheduled {formatDate(trip?.service_date)} at {formatTime(trip?.departure_time)}</p><p className="mt-1 text-slate-600">Reason: {request.reason ?? 'No reason provided'}</p></article> }) : <p className="mt-3 text-sm text-slate-600">No missed-bus requests are available.</p>}</section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Linked trip incidents</h2>{linkedIncidents.length ? linkedIncidents.map((incident) => <article className="mt-3 border border-slate-200 p-4 text-sm" key={incident.id}><p className="font-medium">{incident.incident_type} · {incident.severity} · {incident.status}</p><p className="mt-1 text-slate-600">{incident.description}</p></article>) : <p className="mt-3 text-sm text-slate-600">No incidents have been reported for the linked student&apos;s trips.</p>}</section>
      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

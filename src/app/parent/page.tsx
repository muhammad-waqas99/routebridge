import { NotificationList } from '@/components/notifications/notification-list'
import { AppShell } from '@/components/layout/app-shell'
import { getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function ParentPage() {
  const { user, profile } = await requireRole(['parent_guardian'])
  const supabase = await createClient()
  const { data: parent } = await supabase.from('parents').select('student_user_id, relationship').eq('user_id', user.id).maybeSingle()
  const studentId = parent?.student_user_id
  const [{ data: student }, { data: bookings }, { data: requests }, notificationsResult] = await Promise.all([
    studentId ? supabase.from('students').select('student_number, verification_status, colleges(name)').eq('user_id', studentId).maybeSingle() : Promise.resolve({ data: null }),
    studentId ? supabase.from('bookings').select('id, booking_code, trip_id, status, pickup_stop_id, requested_at, trips(service_date, departure_time, status, routes(name, origin_name, destination_name))').eq('student_user_id', studentId).order('requested_at', { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
    studentId ? supabase.from('missed_bus_requests').select('id, original_trip_id, status, reason, requested_at, resolved_booking_id').eq('student_user_id', studentId).order('requested_at', { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
    getNotifications(supabase),
  ])
  const studentRecord = student as { student_number: string; verification_status: string; colleges: { name: string } | { name: string }[] | null } | null

  return (
    <AppShell profile={profile} activePath="/parent" title="Parent or guardian dashboard" description="Monitor the linked student's approved trips, missed-bus requests, boarding and incidents.">
      {studentRecord ? <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Linked student</h2><p className="mt-2 text-sm text-slate-600">{studentRecord.student_number} · {Array.isArray(studentRecord.colleges) ? studentRecord.colleges[0]?.name : studentRecord.colleges?.name} · {studentRecord.verification_status}</p></section> : <p className="mt-6 border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">No linked student is available.</p>}
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Booking and trip status</h2>{(bookings ?? []).length ? (bookings ?? []).map((booking) => { const trip = Array.isArray(booking.trips) ? booking.trips[0] : booking.trips; const route = trip && (Array.isArray(trip.routes) ? trip.routes[0] : trip.routes); return <article className="mt-3 border border-slate-200 p-4" key={booking.id}><p className="font-medium">{booking.booking_code} · {booking.status}</p><p className="mt-1 text-sm text-slate-600">{route?.name ?? 'Trip'} · {trip?.service_date} {trip?.departure_time} · {trip?.status}</p></article> }) : <p className="mt-3 text-sm text-slate-600">No bookings are available for the linked student.</p>}</section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Missed-bus requests</h2>{(requests ?? []).length ? (requests ?? []).map((request) => <article className="mt-3 border border-slate-200 p-4 text-sm" key={request.id}><p>{request.status} · {request.requested_at}</p><p className="mt-1 text-slate-600">{request.reason ?? 'No reason provided'}</p></article>) : <p className="mt-3 text-sm text-slate-600">No missed-bus requests are available.</p>}</section>
      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

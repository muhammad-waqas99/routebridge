import Link from 'next/link'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { getStudentBookings } from '@/lib/supabase/bookings'
import { getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'

export const instant = false

export default async function DashboardPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const [{ bookings }, notificationsResult] = await Promise.all([
    getStudentBookings(supabase, profile.id),
    getNotifications(supabase),
  ])
  const { data: activeBooking } = await supabase
    .from('bookings')
    .select('trip_id, status, trips(id, status, service_date, departure_time, routes(name))')
    .eq('student_user_id', profile.id)
    .in('status', ['approved', 'boarded'])
    .order('requested_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const activeTripId = activeBooking?.trip_id ?? null
  const { data: tripProgress } = activeTripId
    ? await supabase.from('trip_progress').select('progress_percent, delay_minutes, current_stop_id').eq('trip_id', activeTripId).maybeSingle()
    : { data: null }
  const activeTrip = activeBooking?.trips ? (Array.isArray(activeBooking.trips) ? activeBooking.trips[0] : activeBooking.trips) : null
  const activeRoute = activeTrip?.routes ? (Array.isArray(activeTrip.routes) ? activeTrip.routes[0] : activeTrip.routes) : null

  return (
    <AppShell profile={profile} activePath="/dashboard" title="Student dashboard" description="Your regular shuttle, approved routes and fallback transport options.">
        <section className="panel panel-pad">
          <p className="text-sm font-medium text-slate-500">Signed-in account</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Name</dt>
              <dd className="mt-1 text-base text-slate-900">{profile.full_name}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Email</dt>
              <dd className="mt-1 text-base text-slate-900">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Role</dt>
              <dd className="mt-1 text-base capitalize text-slate-900">
                {profile.role.replaceAll('_', ' ')}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Account status</dt>
              <dd className="mt-1 text-base text-slate-900">{profile.is_active ? 'Active' : 'Inactive'}</dd>
            </div>
          </dl>
        </section>

        <section className="panel panel-pad" style={{ marginTop: 15 }}>
          <p className="text-sm font-medium text-slate-500">Next workflow</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">Find an approved transport route</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Browse active routes for your verified college, review scheduled stops and check today&apos;s seat availability.
          </p>
          <div className="mt-5 flex flex-wrap gap-4">
            <Link className="inline-block bg-slate-900 px-4 py-3 text-sm font-medium text-white" href="/routes">
              Search available routes
            </Link>
            <Link className="inline-block border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700" href="/missed-bus">
              Missed my bus
            </Link>
            <Link className="inline-block border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700" href="/">
              Return to home
            </Link>
          </div>
        </section>

        <section className="panel panel-pad" style={{ marginTop: 15 }}>
          <h2 className="text-xl font-semibold text-slate-900">My bookings</h2>
          {bookings.length ? bookings.map((booking) => <article className="mt-3 border border-slate-200 p-3 text-sm" key={booking.id}><p className="font-medium">{booking.bookingCode} · {booking.status}</p><p className="mt-1 text-slate-600">Requested {formatDateTime(booking.requestedAt)}</p></article>) : <p className="mt-3 text-sm text-slate-600">No booking requests yet.</p>}
        </section>

        {activeTrip ? <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold text-slate-900">Active trip</h2><p className="mt-2 text-sm text-slate-600">{activeRoute?.name ?? 'Route'} · {formatDate(activeTrip.service_date)} · {formatTime(activeTrip.departure_time)} · {activeTrip.status}</p><p className="mt-2 text-sm text-slate-600">Progress: {tripProgress?.progress_percent ?? 0}% · Delay: {tripProgress?.delay_minutes ?? 0} minutes</p></section> : null}

        <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

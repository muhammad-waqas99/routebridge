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
  <AppShell
    profile={profile}
    activePath="/dashboard"
    title="Student dashboard"
    description="Your regular shuttle, approved routes and fallback transport options."
  >
    <div className="student-dashboard relative isolate space-y-7">

      {/* WELCOME SECTION */}
      <section className="sd-hero relative overflow-hidden rounded-[1.75rem] border border-white/10 p-7 text-white shadow-xl shadow-slate-900/10 sm:p-9">

        {/* Decorative background */}
        <div className="pointer-events-none absolute -right-16 -top-32 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-4 -top-20 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute bottom-0 right-1/3 h-40 w-40 rounded-full bg-[var(--brand-yellow)]/10 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-center">

          <div className="max-w-xl">

            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-[var(--paper)]/5 px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--brand-yellow)]" />
              <span className="text-[10px] font-semibold uppercase tracking-[1.5px] text-white/70">
                Student workspace
              </span>
            </div>

            <h2 className="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">
              Welcome back,
              <span className="text-[#f7c943]"> {profile.full_name.split(' ')[0]}.</span>
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-white/60">
              Your journey starts here. Manage your shuttle bookings,
              explore approved routes and stay updated.
            </p>

          </div>

          <div className="flex flex-wrap gap-3">

            <Link
              href="/routes"
              className="sd-button-primary inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand-yellow)] px-5 py-3 text-sm font-bold text-[#111111] transition"
            >
              Find a route
              <span>→</span>
            </Link>

            <Link
              href="/missed-bus"
              className="sd-button-ghost inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-[var(--paper)]/5 px-5 py-3 text-sm font-semibold text-white transition"
            >
              <AppIcon name="alert" size={16} />
              Missed my bus
            </Link>

          </div>

        </div>

        <div className="relative z-10 mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-xs text-white/45">
          <span className="flex items-center gap-2">
            <AppIcon name="shield" size={14} />
            Verified transport network
          </span>

          <span className="flex items-center gap-2">
            <AppIcon name="route" size={14} />
            Approved routes only
          </span>
        </div>

      </section>


      {/* EMERGENCY BOOKING CONFIRMATION */}
      {emergencyBookingDetails && (
        <section className="sd-card sd-status-card overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--green-bg)]">

          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex items-start gap-4">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--green-bg)] text-[var(--green)]">
                <AppIcon name="shield" size={23} />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-[var(--green)]">
                    Emergency transport arranged
                  </h3>

                  <span className="rounded-full bg-[var(--green-bg)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--green)]">
                    {emergencyBookingDetails.status}
                  </span>
                </div>

                <p className="mt-1 text-sm text-[var(--green)]/80">
                  Your missed-bus request has been resolved.
                </p>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--green)]">
                  <span>
                    Booking: {emergencyBookingDetails.booking_code}
                  </span>

                  <span>
                    Pickup: {emergencyPickupStop?.name ?? 'Not specified'}
                  </span>

                  <span>
                    Route: {emergencyRoute?.name ?? 'Confirmed route'}
                  </span>
                </div>
              </div>

            </div>

            <div className="shrink-0">
              <span className="text-xs font-semibold text-[var(--green)]">
                Departure
              </span>

              <p className="mt-1 text-lg font-bold text-[var(--green)]">
                {emergencyTrip?.departure_time
                  ? formatTime(emergencyTrip.departure_time)
                  : 'Pending'}
              </p>
            </div>

          </div>
        </section>
      )}


      {/* MAIN JOURNEY + ACCOUNT STATUS */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.65fr_0.85fr]">

        {/* JOURNEY FEATURE */}
        <div className="sd-card overflow-hidden sd-card rounded-2xl border border-[var(--line)] bg-[var(--paper)]">

          <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-5">

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-[var(--muted)]">
                Your transport
              </p>

              <h3 className="mt-1 text-lg font-bold text-[var(--ink)]">
                {activeTrip ? 'Your active journey' : 'Next journey'}
              </h3>
            </div>

            <span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${
              activeTrip
                ? 'bg-[var(--green-bg)] text-[var(--green)]'
                : 'bg-[var(--amber-bg)] text-[var(--amber)]'
            }`}>
              {activeTrip ? 'ACTIVE BOOKING' : 'PLAN YOUR JOURNEY'}
            </span>

          </div>


          {activeTrip ? (

            <div className="p-6">

              {/* Route header */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Origin
                  </p>

                  <h4 className="mt-2 text-lg font-bold text-[var(--ink)] sm:text-2xl">
                    {activeRoute?.origin_name ?? 'Starting point'}
                  </h4>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--amber-bg)] text-[var(--amber)]">
                  <AppIcon name="route" size={21} />
                </div>

                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Destination
                  </p>

                  <h4 className="mt-2 text-lg font-bold text-[var(--ink)] sm:text-2xl">
                    {activeRoute?.destination_name ?? 'Destination'}
                  </h4>
                </div>

              </div>


              {/* Route line */}
              <div className="my-7 flex items-center gap-2">
                <span className="h-3 w-3 rounded-full border-[3px] border-[#e5b62d] bg-[var(--paper)]" />
                <div className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-[var(--line)]">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[var(--brand-yellow)]"
                    style={{
                      width: `${tripProgress?.progress_percent ?? 0}%`,
                    }}
                  />
                </div>
                <span className="h-3 w-3 rounded-full bg-[var(--brand-yellow)]" />
              </div>


              {/* Trip details */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">

                <div className="sd-inset rounded-xl bg-[var(--surface-soft)] p-3.5">
                  <p className="text-[10px] text-[var(--muted)]">Departure</p>
                  <p className="mt-2 text-sm font-bold text-[var(--ink)]">
                    {activeTrip.departure_time
                      ? formatTime(activeTrip.departure_time)
                      : 'Not available'}
                  </p>
                </div>

                <div className="sd-inset rounded-xl bg-[var(--surface-soft)] p-3.5">
                  <p className="text-[10px] text-[var(--muted)]">Travel date</p>
                  <p className="mt-2 text-sm font-bold text-[var(--ink)]">
                    {formatDate(activeTrip.service_date)}
                  </p>
                </div>

                <div className="sd-inset rounded-xl bg-[var(--surface-soft)] p-3.5">
                  <p className="text-[10px] text-[var(--muted)]">Trip progress</p>
                  <p className="mt-2 text-sm font-bold text-[var(--ink)]">
                    {tripProgress?.progress_percent ?? 0}%
                  </p>
                </div>

                <div className="sd-inset rounded-xl bg-[var(--surface-soft)] p-3.5">
                  <p className="text-[10px] text-[var(--muted)]">Delay</p>
                  <p className="mt-2 text-sm font-bold text-[var(--ink)]">
                    {tripProgress?.delay_minutes ?? 0} min
                  </p>
                </div>

              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-5">

                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <AppIcon name="shield" size={15} />
                  Approved transport booking
                </div>

                <Link
                  href="/bookings"
                  className="sd-text-action text-xs font-bold text-[var(--amber)] transition"
                >
                  View booking details →
                </Link>

              </div>

            </div>

          ) : (

            <div className="relative overflow-hidden p-6 sm:p-8">

              <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-[var(--amber-bg)] blur-2xl" />

              <div className="relative">

                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--amber-bg)] text-[var(--amber)]">
                  <AppIcon name="bus" size={27} />
                </div>

                <h4 className="mt-5 text-xl font-bold text-[var(--ink)]">
                  No active trip
                </h4>

                <p className="mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">
                  You don't currently have an approved active journey.
                  Explore available routes to plan your transport.
                </p>

                {fallbackRoute && (
                  <div className="mt-5 max-w-md rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-4">

                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--amber)]">
                      Available route
                    </p>

                    <p className="mt-2 font-bold text-[var(--ink)]">
                      {fallbackRoute.name}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-4 text-xs text-[var(--muted)]">
                      <span>
                        Departure: {formatTime(fallbackRoute.nextDeparture)}
                      </span>

                      <span>
                        Seats: {fallbackRoute.availableSeats}
                      </span>
                    </div>

                  </div>
                )}

                <Link
                  href="/routes"
                  className="mt-6 sd-button-primary inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand-yellow)] px-5 py-3 text-sm font-bold text-[#111111] transition"
                >
                  Explore approved routes
                  <span>→</span>
                </Link>

              </div>

            </div>

          )}

        </div>


        {/* ACCOUNT STATUS */}
        <div className="flex flex-col sd-card overflow-hidden sd-card rounded-2xl border border-[var(--line)] bg-[var(--paper)]">

          <div className="border-b border-[var(--line)] px-5 py-5">
            <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-[var(--muted)]">
              Account overview
            </p>

            <h3 className="mt-1 text-lg font-bold text-[var(--ink)]">
              Student verification
            </h3>
          </div>

          <div className="flex flex-1 flex-col justify-between p-5">

            <div>

              <div className="flex items-center justify-between">

                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--green-bg)] text-[var(--green)]">
                  <AppIcon name="shield" size={24} />
                </div>

                <span className="rounded-full bg-[var(--green-bg)] px-3 py-1.5 text-[10px] font-bold text-[var(--green)]">
                  VERIFIED
                </span>

              </div>

              <h4 className="mt-5 text-2xl font-bold text-[var(--ink)]">
                You're verified
              </h4>

              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                Your college access is active. You can explore approved
                transport routes and submit eligible booking requests.
              </p>

            </div>

            <div className="mt-7 space-y-3 border-t border-[var(--line)] pt-5">

              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--muted)]">Account</span>
                <span className="font-semibold text-[var(--ink)]">Active</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--muted)]">Transport access</span>
                <span className="font-semibold text-[var(--green)]">Approved</span>
              </div>

              <Link
                href="/profile"
                className="sd-button-secondary flex w-full items-center justify-center rounded-xl border border-[var(--line)] px-4 py-3 text-xs font-bold text-[var(--ink)] transition"
              >
                View my profile →
              </Link>

            </div>

          </div>
        </div>

      </section>


      {/* STATISTICS */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

        {/* Verification */}
        <div className="sd-card sd-stat-card rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--muted)]">Verification</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--green-bg)] text-[var(--green)]">
              <AppIcon name="shield" size={18} />
            </span>
          </div>

          <h3 className="mt-4 text-2xl font-bold text-[var(--ink)]">
            Verified
          </h3>

          <p className="mt-1 text-[11px] text-[var(--muted)]">
            College access is active
          </p>

          <div className="mt-5 h-1 rounded-full bg-[var(--green-bg)]">
            <div className="h-1 w-full rounded-full bg-[var(--green)]" />
          </div>
        </div>


        {/* Next departure */}
        <div className="sd-card sd-stat-card rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--muted)]">Next departure</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--amber-bg)] text-[var(--amber)]">
              <AppIcon name="route" size={18} />
            </span>
          </div>

          <h3 className="mt-4 text-2xl font-bold text-[var(--ink)]">
            {nextTripTime ? formatTime(nextTripTime) : '—'}
          </h3>

          <p className="mt-1 truncate text-[11px] text-[var(--muted)]">
            {activeRoute?.name ?? fallbackRoute?.name ?? 'No upcoming route'}
          </p>

          <div className="mt-5 h-1 rounded-full bg-[var(--amber-bg)]">
            <div className="h-1 w-2/3 rounded-full bg-[var(--brand-yellow)]" />
          </div>
        </div>


        {/* Seats */}
        <div className="sd-card sd-stat-card rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--muted)]">Available seats</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-soft)] text-[var(--muted)]">
              <AppIcon name="bus" size={18} />
            </span>
          </div>

          <h3 className="mt-4 text-2xl font-bold text-[var(--ink)]">
            {availableSeats ?? '—'}
          </h3>

          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Current route availability
          </p>

          <div className="mt-5 h-1 rounded-full bg-[var(--surface-soft)]">
            <div className="h-1 w-1/2 rounded-full bg-[var(--muted)]" />
          </div>
        </div>


        {/* Requests */}
        <div className="sd-card sd-stat-card rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--muted)]">My requests</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-soft)] text-[var(--muted)]">
              <AppIcon name="ticket" size={18} />
            </span>
          </div>

          <h3 className="mt-4 text-2xl font-bold text-[var(--ink)]">
            {bookings.length}
          </h3>

          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Total booking requests
          </p>

          <div className="mt-5 h-1 rounded-full bg-[var(--surface-soft)]">
            <div className="h-1 w-1/2 rounded-full bg-[var(--surface-soft)]0" />
          </div>
        </div>

      </section>


      {/* BOOKINGS + PROFILE */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.2fr_0.8fr]">

        {/* RECENT BOOKINGS */}
        <div className="sd-card overflow-hidden sd-card rounded-2xl border border-[var(--line)] bg-[var(--paper)]">

          <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-5">

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-[var(--muted)]">
                Recent activity
              </p>

              <h3 className="mt-1 text-lg font-bold text-[var(--ink)]">
                My bookings
              </h3>
            </div>

            <Link
              href="/bookings"
              className="sd-text-action text-xs font-bold text-[var(--amber)]"
            >
              View all →
            </Link>

          </div>


          <div className="divide-y divide-[var(--line)] px-5">

            {bookings.length > 0 ? (

              bookings.slice(0, 4).map((booking) => (

                <div
                  key={booking.id}
                  className="flex items-center justify-between gap-4 py-5"
                >

                  <div className="flex min-w-0 items-center gap-3">

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--amber-bg)] text-[var(--amber)]">
                      <AppIcon name="ticket" size={18} />
                    </div>

                    <div className="min-w-0">

<p className="truncate text-sm font-bold text-[var(--ink)]">
  {booking.bookingCode}
</p>

<p className="mt-1 text-[11px] text-[var(--muted)]">
  Requested {formatDateTime(booking.requestedAt)}
</p>

                    </div>

                  </div>


                  <span className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold capitalize ${
                    booking.status === 'approved' || booking.status === 'boarded' || booking.status === 'completed'
                      ? 'bg-[var(--green-bg)] text-[var(--green)]'
                      : booking.status === 'cancelled' || booking.status === 'rejected'
                        ? 'bg-[var(--red-bg)] text-[var(--red)]'
                        : 'bg-[var(--amber-bg)] text-[var(--amber)]'
                  }`}>
                    {booking.status}
                  </span>

                </div>

              ))

            ) : (

              <div className="py-12 text-center">

                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface-soft)] text-[var(--muted)]">
                  <AppIcon name="ticket" size={22} />
                </div>

                <h4 className="mt-4 text-sm font-bold text-[var(--ink)]">
                  No bookings yet
                </h4>

                <p className="mt-1 text-xs text-[var(--muted)]">
                  Your transport requests will appear here.
                </p>

                <Link
                  href="/routes"
                  className="sd-text-action mt-4 inline-flex text-xs font-bold text-[var(--amber)]"
                >
                  Explore routes →
                </Link>

              </div>

            )}

          </div>

        </div>


        {/* TRANSPORT PROFILE */}
        <div className="sd-card rounded-2xl border border-[var(--line)] bg-[var(--paper)]">

          <div className="border-b border-[var(--line)] px-5 py-5">

            <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-[var(--muted)]">
              Personal information
            </p>

            <h3 className="mt-1 text-lg font-bold text-[var(--ink)]">
              Transport profile
            </h3>

          </div>


          <div className="p-5">

            <div className="flex items-center gap-4">

              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-yellow)] text-lg font-bold text-[var(--ink)]">
                {profile.full_name
                  .split(' ')
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>

              <div className="min-w-0">
                <h4 className="truncate text-base font-bold text-[var(--ink)]">
                  {profile.full_name}
                </h4>

                <p className="mt-1 text-xs text-[var(--muted)]">
                  Verified student
                </p>
              </div>

            </div>


            <div className="mt-6 space-y-4">

              <div className="sd-inset rounded-xl bg-[var(--surface-soft)] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Full name
                </p>

                <p className="mt-2 break-words text-sm font-semibold text-[var(--ink)]">
                  {profile.full_name}
                </p>
              </div>

              <div className="sd-inset rounded-xl bg-[var(--surface-soft)] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  College email
                </p>

                <p className="mt-2 break-all text-sm font-semibold text-[var(--ink)]">
                  {profile.email}
                </p>
              </div>

            </div>


            <Link
              href="/profile"
              className="sd-button-secondary mt-5 flex w-full items-center justify-center rounded-xl border border-[var(--line)] px-4 py-3 text-xs font-bold text-[var(--ink)] transition"
            >
              Manage profile →
            </Link>

          </div>

        </div>

      </section>


      {/* NOTIFICATIONS */}
      <section className="sd-card overflow-hidden sd-card rounded-2xl border border-[var(--line)] bg-[var(--paper)]">

        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-5">

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[1.5px] text-[var(--muted)]">
              Stay informed
            </p>

            <h3 className="mt-1 text-lg font-bold text-[var(--ink)]">
              Recent notifications
            </h3>
          </div>

          <Link
            href="/notifications"
            className="sd-text-action text-xs font-bold text-[var(--amber)]"
          >
            View all →
          </Link>

        </div>

<div className="px-5 pb-4 sm:px-6">
  <NotificationList
    notifications={notificationsResult.notifications}
    showHeader={false}
  />
</div>

      </section>

    </div>
  </AppShell>
)
}

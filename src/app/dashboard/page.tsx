import { RouteExplorer } from '@/components/routes/route-explorer'
import { StatusOverview } from '@/components/layout/status-overview'
import Link from 'next/link'
import { connection } from 'next/server'

import { AlternativeConfirmation, BookingStatus } from '@/components/bookings/booking-status'
import { AppShell } from '@/components/layout/app-shell'
import {
  ArrowUpRight,
  BadgeCheck,
  BusFront,
  CalendarDays,
  MapPinned,
  TicketCheck,
  TriangleAlert,
} from 'lucide-react'
import { BookingHistory, RefreshDashboard } from './student-activity'
import '../student-shell.css'
import './dashboard.css'
import { NotificationList } from '@/components/notifications/notification-list'
import { getStudentBookings } from '@/lib/supabase/bookings'
import { getServiceClock } from '@/lib/serviceClock'
import { getNotifications } from '@/lib/supabase/operations'
import { getStudentRoutes } from '@/lib/supabase/routes'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

function relation<T>(value: T | T[] | null | undefined) {
  return Array.isArray(value) ? (value[0] ?? null) : value
}

export default async function DashboardPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const [{ bookings }, notificationsResult, studentRoutesResult, { data: resolvedRequests }] =
    await Promise.all([
      getStudentBookings(supabase, profile.id),
      getNotifications(supabase, 4),
      getStudentRoutes(),
      supabase
        .from('missed_bus_requests')
        .select('resolved_booking_id')
        .eq('student_user_id', profile.id)
        .eq('status', 'resolved')
        .order('resolved_at', { ascending: false })
        .limit(10),
    ])
  const clock = getServiceClock()
  const serviceDate = clock.date
  const alternative = bookings.find(
    (booking) =>
      booking.serviceDate === serviceDate &&
      ['approved', 'boarded'].includes(booking.status) &&
      resolvedRequests?.some((request) => request.resolved_booking_id === booking.id),
  )
  const { data: activeBooking } = await supabase
    .from('bookings')
    .select(
      'trip_id, status, trips!inner(id, status, service_date, departure_time, routes(name, origin_name, destination_name), seat_capacity(total_seats, available_seats))',
    )
    .eq('trips.service_date', serviceDate)
    .in('trips.status', ['scheduled', 'boarding', 'in_progress'])
    .eq('student_user_id', profile.id)
    .in('status', ['approved', 'boarded'])
    .order('requested_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const pendingBooking = bookings.find(
    (booking) => booking.serviceDate === serviceDate && ['requested', 'waitlisted'].includes(booking.status),
  )
  const activeTripId = activeBooking?.trip_id ?? null
  const { data: tripProgress } = activeTripId
    ? await supabase
        .from('trip_progress')
        .select('progress_percent, delay_minutes, current_stop_id')
        .eq('trip_id', activeTripId)
        .maybeSingle()
    : { data: null }
  const activeTrip = relation(activeBooking?.trips)
  const activeRoute = relation(activeTrip?.routes)
  const activeCapacity = relation(activeTrip?.seat_capacity)
  const routes = [...studentRoutesResult.routes].sort((a, b) =>
    (a.nextDeparture ?? '99').localeCompare(b.nextDeparture ?? '99'),
  )
  const college = routes[0]?.collegeName
  const progress = tripProgress?.progress_percent ?? 0

  return (
    <AppShell profile={profile} activePath="/dashboard" title="Student dashboard">
      <div className="student-hub">
        {/* WELCOME SECTION */}
        <header className="hub-heading">
          <div>
            <h1>Student dashboard</h1>
            <div className="service-date">
              <CalendarDays size={16} />
              {formatDate(serviceDate)}
              <span>
                {clock.simulated && 'Demo · '}
                {clock.time} PKT
              </span>
              <RefreshDashboard />
            </div>
          </div>
          <div className="hub-links">
            <Link href="/routes">
              <MapPinned size={18} />
              Find a route
            </Link>
            <Link href="/missed-bus">
              <TriangleAlert size={17} />
              Missed my bus
            </Link>
          </div>
        </header>

        {/* EMERGENCY BOOKING CONFIRMATION */}
        {alternative && <AlternativeConfirmation booking={alternative} />}

        {/* MAIN JOURNEY + ACCOUNT STATUS */}
        {activeTrip && (
          <section className="hub-panel booked-ride">
            {/* JOURNEY FEATURE */}
            <div className="hub-row">
              <h2>
                <BusFront size={22} />
                Your active journey
              </h2>
              <Link href="/bookings">
                Booking details <ArrowUpRight size={17} />
              </Link>
            </div>
            {/* Route header */}
            <p>
              {activeRoute?.origin_name ?? 'Starting point'} →{' '}
              {activeRoute?.destination_name ?? 'Destination'}
            </p>
            {/* Route line */}
            <progress max="100" value={progress} aria-label="Journey progress" />
            {/* Trip details */}
            <dl>
              <div>
                <dt>Departure</dt>
                <dd>{formatTime(activeTrip.departure_time)}</dd>
              </div>
              <div>
                <dt>Trip date</dt>
                <dd>{formatDate(activeTrip.service_date)}</dd>
              </div>
              <div>
                <dt>Progress</dt>
                <dd>{progress}%</dd>
              </div>
              <div>
                <dt>Delay</dt>
                <dd>{tripProgress?.delay_minutes ?? 0} min</dd>
              </div>
              <div>
                <dt>Seats left</dt>
                <dd>{activeCapacity?.available_seats ?? '—'}</dd>
              </div>
            </dl>
          </section>
        )}
        {/* ACCOUNT STATUS */}
        {pendingBooking && <BookingStatus pendingBooking={pendingBooking} />}

        {/* STATISTICS */}
        <RouteExplorer
          routes={routes}
          bookings={bookings.length}
          pending={pendingBooking?.status}
          active={Boolean(activeTrip)}
          error={studentRoutesResult.error}
        />

        {/* BOOKINGS + PROFILE */}
        <div className="hub-grid hub-history">
          {/* RECENT BOOKINGS */}
          <section className="hub-panel" id="my-bookings">
            <div className="hub-row">
              <h2>
                <TicketCheck size={21} />
                My bookings
              </h2>
              <Link href="/bookings">
                View all <ArrowUpRight size={16} />
              </Link>
            </div>
            <BookingHistory bookings={bookings} />
          </section>
          <StatusOverview
            series={[
              { label: 'Bookings', values: bookings.map((item) => item.status) },
              {
                label: 'Routes',
                values: routes.map((item) => (item.nextDeparture ? 'Upcoming' : 'No departures')),
              },
            ]}
          />
        </div>
        <div className="hub-grid hub-account">
          {/* NOTIFICATIONS */}
          <section className="hub-panel hub-inbox" id="updates">
            <div className="hub-row">
              <h2>Recent notifications</h2>
              <Link href="/notifications">
                View all <ArrowUpRight size={16} />
              </Link>
            </div>
            <NotificationList notifications={notificationsResult.notifications} showHeader={false} preview />
          </section>

          {/* TRANSPORT PROFILE */}
          <section className="hub-panel student-pass" id="student-pass">
            <div className="hub-row">
              <h2>Student pass</h2>
              <Link href="/profile">
                Manage profile <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="pass-visual">
              <div className="pass-title">
                <BusFront size={22} />
                RouteBridge<span>Student</span>
              </div>
              <svg className="pass-track" viewBox="0 0 360 70" aria-hidden="true">
                <path
                  d="M0 48H82Q98 48 108 36L118 24Q128 12 144 12H220Q233 12 243 24L256 38Q264 48 278 48H360"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                {[44, 180, 315].map((x) => (
                  <circle
                    key={x}
                    cx={x}
                    cy={x === 180 ? 12 : 48}
                    r="7"
                    fill="white"
                    stroke="currentColor"
                    strokeWidth="3"
                  />
                ))}
              </svg>
              <h3>{profile.full_name}</h3>
              {college && <p>{college}</p>}
              {/* Verification */}
              <div className="pass-number">
                Verified college access
                <BadgeCheck size={21} />
              </div>
            </div>
            <p>{profile.email}</p>
          </section>
        </div>
      </div>
    </AppShell>
  )
}

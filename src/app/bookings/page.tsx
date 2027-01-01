import { CalendarDays, Ticket } from 'lucide-react'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getStudentBookings } from '@/lib/supabase/bookings'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { BookingWorkspace } from './booking-workspace'
import '../student-shell.css'
import '../routes/finder.css'
import './bookings.css'

export const instant = false

export default async function BookingsPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const supabase = await createClient()
  const [{ bookings, error }, { data: student }] = await Promise.all([
    getStudentBookings(supabase, profile.id),
    supabase.from('students').select('college_id').eq('user_id', profile.id).maybeSingle(),
  ])
  const routeIds = [...new Set(bookings.flatMap((booking) => (booking.routeId ? [booking.routeId] : [])))]
  const { data: routes } =
    student && routeIds.length
      ? await supabase
          .from('routes')
          .select('id')
          .eq('college_id', student.college_id)
          .eq('status', 'active')
          .eq('is_emergency', false)
          .in('id', routeIds)
      : { data: [] }
  const clock = getServiceClock()
  return (
    <AppShell profile={profile} activePath="/bookings" title="My bookings" routeFinder>
      <div className="route-finder booking-workspace">
        <header className="finder-heading">
          <div>
            <h1>My bookings</h1>
            <p>
              <Ticket size={18} />
              Track your seat requests and past rides.
            </p>
          </div>
          <span>
            <CalendarDays size={17} />
            {formatDate(clock.date)}
            <i />
            {clock.simulated && 'Demo · '}
            {clock.time} PKT
          </span>
        </header>
        <BookingWorkspace
          bookings={bookings}
          availableRoutes={(routes ?? []).map((route) => route.id)}
          failed={Boolean(error)}
        />
      </div>
    </AppShell>
  )
}

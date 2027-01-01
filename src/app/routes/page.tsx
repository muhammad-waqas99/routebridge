import { connection } from 'next/server'
import { BadgeCheck, CalendarDays } from 'lucide-react'

import { AppShell } from '@/components/layout/app-shell'
import { RouteList } from '@/components/routes/route-list'
import { getStudentRoutes } from '@/lib/supabase/routes'
import { requireRole } from '@/lib/supabase/roleAccess'
import { getServiceClock } from '@/lib/serviceClock'
import { formatDate } from '@/lib/formatters'
import '../student-shell.css'
import './finder.css'

export const instant = false

export default async function RoutesPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const { routes, error } = await getStudentRoutes()
  const clock = getServiceClock()

  return (
    <AppShell profile={profile} activePath="/routes" title="Find routes" routeFinder>
      <div className="route-finder">
        <header className="finder-heading">
          <div>
            <h1>Find routes</h1>
            <p>
              <BadgeCheck size={17} />
              {routes[0]?.collegeName ?? 'Your college'} · Approved routes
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
        {error ? (
          <p className="notice warning" role="alert">
            {error}
          </p>
        ) : (
          <RouteList routes={routes} />
        )}
      </div>
    </AppShell>
  )
}

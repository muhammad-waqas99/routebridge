import { ArrowDown, ArrowLeft, BadgeCheck, CalendarDays } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { RouteJourney } from '@/components/routes/route-journey'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getStudentRoute } from '@/lib/supabase/routes'
import { requireRole } from '@/lib/supabase/roleAccess'
import '../../student-shell.css'
import '../finder.css'
import './details.css'

export const instant = false

export default async function RouteDetailsPage({ params }: PageProps<'/routes/[routeId]'>) {
  await connection()
  const { profile } = await requireRole(['student'])
  const { route, error } = await getStudentRoute((await params).routeId)
  if (!route) notFound()
  const clock = getServiceClock()

  return (
    <AppShell profile={profile} activePath="/routes" title={route.name} routeFinder>
      <div className="route-finder route-details">
        <div className="journey-links">
          <Link href="/routes">
            <ArrowLeft size={17} />
            Back to routes
          </Link>
          <a href="#seat-request">
            Booking <ArrowDown size={16} />
          </a>
        </div>
        <header className="finder-heading">
          <div>
            <h1>{route.name}</h1>
            <p>
              <BadgeCheck size={18} aria-label="Verified route" />
              {route.collegeName}
              {route.collegeCode && ' (' + route.collegeCode + ')'} · {route.operatorName}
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
        {error && (
          <p className="notice warning" role="alert">
            {error}
          </p>
        )}
        <RouteJourney key={route.id} route={route} />
      </div>
    </AppShell>
  )
}

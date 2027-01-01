import { ArrowLeft, CalendarDays, Route } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { Alternatives } from '@/components/missed-bus/alternatives'
import { MissedBusForm } from '@/components/missed-bus/missed-bus-form'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getMissedBusOptions } from '@/lib/supabase/missedBus'
import { requireRole } from '@/lib/supabase/roleAccess'
import '../student-shell.css'
import '../routes/finder.css'
import './missed-bus.css'

export const instant = false

export default async function MissedBusPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const { trips, request, error } = await getMissedBusOptions()
  const original = trips.find((trip) => trip.id === request?.tripId)
  const clock = getServiceClock()

  return (
    <AppShell profile={profile} activePath="/missed-bus" title="Missed my bus" routeFinder>
      <div className="route-finder missed-page">
        <header className="finder-heading">
          <div>
            <h1>Missed my bus</h1>
            <p>
              <Route size={18} />
              {request
                ? 'Review your transport options and track your request.'
                : 'Find another way to get to college today.'}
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
          <p role="alert" className="notice warning">
            {error}
          </p>
        ) : request ? (
          <Alternatives key={request.id} request={request} original={original} />
        ) : (
          <MissedBusForm trips={trips} />
        )}
        <Link className="miss-back" href="/dashboard">
          <ArrowLeft size={16} />
          Back to dashboard
        </Link>
      </div>
    </AppShell>
  )
}

import { BusFront, CalendarDays, ClipboardList, TriangleAlert } from 'lucide-react'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { RefreshDashboard } from '../dashboard/student-activity'
import { getAssignments } from './assignments'
import { DriverBoard } from './driver-board'
import '../student-shell.css'
import '../dashboard/dashboard.css'
import './driver.css'

export const instant = false

export default async function DriverPage() {
  await connection()
  const { profile } = await requireRole(['driver'])
  const clock = getServiceClock()
  const { trips, failed, partial } = await getAssignments(await createClient(), clock.date)

  return (
    <AppShell profile={profile} activePath="/driver" title="Driver dashboard">
      <div className="student-hub driver-hub">
        <header className="hub-heading">
          <div>
            <h1>Driver dashboard</h1>
            <div className="service-date">
              <CalendarDays size={16} />{formatDate(clock.date)}
              <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span>
              <RefreshDashboard />
            </div>
          </div>
          {trips.length > 0 && (
            <div className="hub-links">
              <a href="#driver-report"><TriangleAlert size={17} /> Report issue</a>
              <a href="#driver-passengers"><ClipboardList size={18} /> Passengers</a>
            </div>
          )}
        </header>
        {partial && <p role="alert">Some stop, passenger or progress information is unavailable. Refresh to retry.</p>}
        {failed ? (
          <p role="alert">Assigned trips could not be loaded. Refresh to try again.</p>
        ) : trips.length ? (
          <DriverBoard trips={trips} />
        ) : (
          <section className="hub-empty hub-panel">
            <BusFront size={32} />
            <h2>No assigned trips</h2>
            <p>Refresh after your operator assigns a departure.</p>
          </section>
        )}
      </div>
    </AppShell>
  )
}

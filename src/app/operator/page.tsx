import { ArrowUpRight, Bell, CalendarDays, Ticket, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'

import { BookingRequestPanel } from '@/components/bookings/booking-request-panel'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { RefreshDashboard } from '../dashboard/student-activity'
import { Incidents, NetworkMetrics } from './transport-panels'
import { Dispatch } from './dispatch'
import { getFleet } from './fleet'
import { Setup } from './setup'
import '../student-shell.css'
import '../dashboard/dashboard.css'
import '../driver/driver.css'
import './operator.css'

export const instant = false

export default async function OperatorPage() {
  await connection()
  const { user, profile } = await requireRole(['operator'])
  const db = await createClient()
  const clock = getServiceClock()
  const { data: operator, error } = await db.from('operators').select('id, name')
    .eq('owner_user_id', user.id).order('created_at').limit(1).maybeSingle()
  const [data, bookings, incidents, updates, analytics] = await Promise.all([
    operator ? getFleet(db, operator.id) : null,
    getBookingRequests(db),
    getIncidents(db),
    getNotifications(db, 50),
    getAnalytics(db),
  ])
  const open = incidents.incidents.filter((item) => ['open', 'investigating'].includes(item.status))
  const metrics = [
    { name: 'Booking requests', id: 'requests', Icon: Ticket, count: bookings.requests.length,
      detail: 'Waiting for review', error: bookings.error },
    { name: 'Open incidents', id: 'incidents', Icon: TriangleAlert, count: open.length,
      detail: 'Open or investigating', error: incidents.error },
    { name: 'Unread updates', id: 'updates', Icon: Bell, count: updates.notifications.filter((item) => !item.readAt).length,
      detail: 'Recent notifications', error: updates.error },
  ]

  return (
    <AppShell profile={profile} activePath="/operator" title="Operator dashboard">
      <div className="student-hub driver-hub op-hub">
        <header className="hub-heading">
          <div>
            <h1>Operator dashboard</h1>
            <div className="service-date">
              <CalendarDays size={16} />{formatDate(clock.date)}
              <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span>
              <RefreshDashboard />
            </div>
          </div>
          {data && <Setup fleet={data.fleet} accounts={data.accounts} colleges={data.colleges} today={clock.date} />}
        </header>
        {!data ? <p role="alert">{error ? 'Unable to load your fleet. Refresh to retry.' : 'No operator account linked.'}</p> :
          data.partial && <p role="alert">Some fleet data is unavailable. Refresh before making changes.</p>}
        <div className="hub-metrics">
          {metrics.map(({ name, id, Icon, count, detail, error: unavailable }) => (
            <a href={'#' + id} key={id}>
              <span className="metric-head"><i><Icon size={19} /></i>{name}<ArrowUpRight size={16} /></span>
              <strong>{unavailable ? '—' : count}</strong>
              <small>{unavailable ? 'Unavailable' : detail}</small>
            </a>
          ))}
        </div>
        {data && <Dispatch fleet={data.fleet} today={clock.date} />}
        {analytics.analytics ? <NetworkMetrics analytics={analytics.analytics} /> : <p>Transport metrics unavailable.</p>}
        <div id="requests" className="hub-panel op-queue">
          {bookings.error ? <p role="alert">Booking requests unavailable.</p> : <BookingRequestPanel requests={bookings.requests} />}
        </div>
        <div className="hub-grid op-bottom">
          <Incidents items={incidents.incidents} failed={Boolean(incidents.error)} />
          <section className="hub-panel op-queue hub-inbox" id="updates">
            <div className="hub-row">
              <h2>Recent notifications</h2>
              <Link href="/notifications">View all <ArrowUpRight size={16} /></Link>
            </div>
            {updates.error ? <p role="alert">Notifications unavailable.</p> :
              <NotificationList notifications={updates.notifications} preview showHeader={false} />}
          </section>
        </div>
      </div>
    </AppShell>
  )
}

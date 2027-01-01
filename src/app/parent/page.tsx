import Link from 'next/link'
import { connection } from 'next/server'
import { ArrowUpRight, Bell, CalendarDays, History } from 'lucide-react'

import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getNotifications } from '@/lib/supabase/operations'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { RefreshDashboard } from '../dashboard/student-activity'
import { getFamilyData } from './family-data'
import { FamilyDashboard } from './family-dashboard'
import '../student-shell.css'
import '../dashboard/dashboard.css'
import './parent.css'

export const instant = false

export default async function ParentPage() {
  await connection()
  const { profile } = await requireRole(['parent_guardian'])
  const db = await createClient()
  const [family, inbox] = await Promise.all([getFamilyData(db, profile.id), getNotifications(db)])
  const clock = getServiceClock()

  return (
    <AppShell profile={profile} activePath="/parent" title="Parent dashboard">
      <div className="student-hub family-hub">
        <header className="hub-heading">
          <div>
            <h1>Parent dashboard</h1>
            <div className="service-date">
              <CalendarDays size={16} /> {formatDate(clock.date)}
              <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span>
              <RefreshDashboard />
            </div>
          </div>
          <div className="hub-links">
            {family && <a href="#family-activity"><History size={17} /> Trip activity</a>}
            <a href="#family-alerts"><Bell size={17} /> View alerts</a>
          </div>
        </header>
        {family?.partial && <p role="alert">Some trip records could not load. Refresh the dashboard to try again.</p>}
        {!family && (
          <div id="family-journeys">
            <p id="family-activity" role="alert">Linked student unavailable. Refresh or contact your college to check the link.</p>
          </div>
        )}
        <FamilyDashboard family={family} today={clock.date}>
          <section className="hub-panel hub-inbox" id="family-alerts">
            <div className="hub-row">
              <h2>Recent alerts</h2>
              <Link href="/notifications">View all <ArrowUpRight size={16} /></Link>
            </div>
            {inbox.error ? <p role="alert">Alerts unavailable. Refresh to try again.</p> : (
              <NotificationList notifications={inbox.notifications} showHeader={false} preview />
            )}
          </section>
        </FamilyDashboard>
      </div>
    </AppShell>
  )
}

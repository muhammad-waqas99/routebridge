import { ArrowUpRight, History, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'
import { ResetDemoDataForm } from '@/components/admin/reset-demo-data-form'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { isLocalDataMode } from '@/lib/dataMode'
import { formatDateTime } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { NetworkMetrics } from '../../operator/transport-panels'
import { OperatorWorkspace } from '../../operator/workspace'
import { getAudit } from '../audit/records'
import { getDirectory } from './directory'
import { SystemDirectory } from './system-directory'
import './system.css'

export const instant = false

export default async function SuperAdminPage({ searchParams }: PageProps<'/admin/system'>) {
  await connection()
  const { profile } = await requireRole(['super_admin'])
  const db = await createClient()
  const [directory, events, reports, updates, metrics, { accountId }] = await Promise.all([
    getDirectory(db), getAudit(db, 4), getIncidents(db), getNotifications(db), getAnalytics(db), searchParams,
  ])
  const selected = typeof accountId === 'string' ? accountId : ''
  const open = reports.incidents.filter((item) => ['open', 'investigating'].includes(item.status))
  return (
    <AppShell profile={profile} activePath="/admin/system" title="System overview">
      <OperatorWorkspace title="System overview" clock={getServiceClock()} className="system-admin"
        actions={<div className="op-buttons"><Link href="/admin/audit"><History size={17} />Audit activity</Link></div>}>
        <SystemDirectory key={selected} initial={selected} directory={directory} viewer={profile.id}
          incidents={reports.error ? null : open.length} />
        {metrics.analytics ? <NetworkMetrics analytics={metrics.analytics} /> : <p role="alert">Transport metrics unavailable.</p>}
        <div className="hub-grid system-feed">
          <section className="hub-panel ow-list">
            <div className="hub-row">
              <h2>Incident control</h2>
              <Link href="/admin/incidents">All reports <ArrowUpRight size={16} /></Link>
            </div>
            {reports.error ? <p role="alert">Could not load incidents.</p> : !open.length ? <p>No outstanding reports.</p> :
              open.slice(0, 3).map((item) => (
                <Link className="system-event" key={item.id} href={'/admin/incidents?incidentId=' + item.id}>
                  <ShieldAlert size={18} />
                  <span>{item.incidentType}<small>{item.routeName ?? 'General report'} · {formatDateTime(item.createdAt)}</small></span>
                  <span className="ow-badge" data-tone={item.severity}>{item.severity}</span>
                </Link>
              ))}
            <Link className="ow-link" href="/admin/incidents?compose=1">Report an incident <ArrowUpRight size={16} /></Link>
          </section>
          <section className="hub-panel ow-list">
            <div className="hub-row">
              <h2>Recent activity</h2>
              <Link href="/admin/audit">View all <ArrowUpRight size={16} /></Link>
            </div>
            {!events ? <p role="alert">Activity unavailable.</p> : !events.length ? <p>No recorded activity yet.</p> :
              events.map((event) => (
                <Link key={event.id} className="system-event" href={'/admin/audit?eventId=' + event.id}>
                  <History size={18} /><span>{event.action}<small>{event.actor} · {formatDateTime(event.time)}</small></span>
                  <ArrowUpRight size={16} />
                </Link>
              ))}
          </section>
        </div>
        <section className="hub-panel op-queue hub-inbox">
          <div className="hub-row"><h2>Recent notifications</h2>
            <Link href="/notifications">View all <ArrowUpRight size={16} /></Link>
          </div>
          {updates.error ? <p role="alert">Notifications unavailable.</p> :
            <NotificationList notifications={updates.notifications} preview showHeader={false} />}
        </section>
        {isLocalDataMode() && <section className="hub-panel system-reset">
          <div><h2>Demo controls</h2><p>Reset replaces local accounts, trips, bookings, incidents, notifications and audit history with demo data.</p></div>
          <ResetDemoDataForm />
        </section>}
      </OperatorWorkspace>
    </AppShell>
  )
}

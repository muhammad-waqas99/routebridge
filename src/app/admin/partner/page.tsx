import { ArrowUpRight, Bell, CheckCircle2, ChevronDown, Handshake, Route, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { RecordList } from '@/components/layout/record-list'
import { StatusOverview } from '@/components/layout/status-overview'
import { NotificationList } from '@/components/notifications/notification-list'
import { isLocalDataMode } from '@/lib/dataMode'
import { formatDateTime } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { NetworkMetrics } from '../../operator/transport-panels'
import { OperatorWorkspace } from '../../operator/workspace'
import { ServicePanel } from '../college/service-panel'
import type { Agreements } from '../college/records'
import { IncidentComposer } from '../incidents/incident-board'
import { PartnerDecision } from '../partnerships/partnership-board'
import { Capacity } from './capacity'
import { getPartnerAgreements, getPartnerSchedule, sharedWith } from './network'
import '../college/college.css'
import './partner.css'

export const instant = false

function AgreementsPanel({ data }: { data: Agreements }) {
  const records = [...data.records].sort((a, b) => Number(b.pending) - Number(a.pending))
  return (
    <section className="hub-panel op-queue campus-queue">
      <div className="hub-row">
        <h2>College agreements</h2>
        <Link href="/admin/partner/partnership">View all <ArrowUpRight size={16} /></Link>
      </div>
      {records.length ? <RecordList label="agreements" pageSize={1} entries={records.map((item) => ({
        id: item.id, group: item.status, keywords: [item.name, item.direction].join(' '),
        content: (
          <article>
            <div className="hub-row">
              <h3>{item.name}</h3>
              <span className="ow-badge" data-tone={item.status}>{item.status}</span>
            </div>
            <p>{item.direction} request · {formatDateTime(item.requested)}</p>
            <Link className="ow-link" href={'/admin/partner/partnership?agreementId=' + item.id}>
              Agreement details <ArrowUpRight size={16} />
            </Link>
            <PartnerDecision key={item.status} item={item} />
          </article>
        ),
      }))} /> : <p>Incoming requests will appear here.</p>}
    </section>
  )
}

export default async function PartnerAdminPage() {
  await connection()
  const { user, profile } = await requireRole(['partner_admin'])
  const db = await createClient()
  const clock = getServiceClock()
  const agreementsPromise = getPartnerAgreements(db, user.id)
  const [agreements, schedule, reports, updates, analytics] = await Promise.all([
    agreementsPromise,
    agreementsPromise.then((data) => data && getPartnerSchedule(db, data.collegeId)),
    getIncidents(db), getNotifications(db, 50), getAnalytics(db),
  ])
  const records = agreements?.records ?? []
  const shared = schedule?.routes.filter((route) => sharedWith(route, records).length).map((route) => route.id)
  const today = schedule?.trips.filter((row) => row.date === clock.date) ?? null
  const pending = records.filter((row) => row.pending && row.direction === 'Incoming')
  const ongoing = reports.incidents.filter((row) => ['open', 'investigating'].includes(row.status))
  const metrics = [
    { name: 'Shared routes', Icon: Route, count: shared?.length, detail: 'Available to partners', href: '/admin/partner/shared-transport' },
    { name: 'Partnerships', Icon: Handshake, count: agreements ? records.length : null, detail: pending.length + ' pending review',
      href: '/admin/partner/partnership' },
    { name: 'Open incidents', Icon: TriangleAlert, count: reports.error ? null : ongoing.length,
      detail: 'Open or investigating', href: '/admin/incidents' },
  ]
  const title = 'Partner admin dashboard'
  return (
    <AppShell profile={profile} activePath="/admin/partner" title={title}>
      <OperatorWorkspace title={title} className="campus partner-home" clock={clock} actions={
        <div className="op-buttons"><Link href="/admin/partner/shared-transport"><Route size={17} />Shared transport</Link></div>
      }>
        <div className="hub-metrics">
          {metrics.map(({ name, href, Icon, count, detail }) => (
            <Link key={href} href={href}>
              <span className="metric-head"><i><Icon size={19} /></i>{name}<ArrowUpRight size={16} /></span>
              <strong>{count ?? '—'}</strong><small>{count == null ? 'Unavailable' : detail}</small>
            </Link>
          ))}
        </div>
        {!schedule || !agreements ? <p role="alert">Could not load college routes or agreements. Check your college assignment and refresh.</p> :
          <div className="hub-grid op-dispatch">
            <ServicePanel services={today} time={clock.time} />
            <div className="op-breakdown">
              <StatusOverview series={[
                { label: 'Trips', values: schedule.trips.map((item) => item.status) },
                { label: 'Routes', values: schedule.routes.map((item) => item.status) },
                { label: 'Agreements', values: records.map((item) => item.status) },
              ]} />
              <div className="hub-panel op-links">
                <a href="#shared-capacity"><Route size={18} />Seat capacity<ArrowUpRight size={16} /></a>
                <Link href="/notifications"><Bell size={18} />Notifications<ArrowUpRight size={16} /></Link>
              </div>
            </div>
          </div>}
        <div className="hub-grid op-bottom partner-columns">
          {schedule && <Capacity schedule={schedule} today={clock.date} shared={shared ?? []} />}
          {agreements && <AgreementsPanel data={agreements} />}
          <section className="hub-panel op-queue campus-queue">
            <div className="hub-row">
              <h2>Partner incidents</h2>
              <Link href="/admin/incidents">View reports <ArrowUpRight size={16} /></Link>
            </div>
            {reports.error ? <p role="alert">Incidents unavailable.</p> : !ongoing.length ?
              <p className="campus-empty"><CheckCircle2 size={18} />No open incidents.</p> :
              ongoing.slice(0, 3).map((item) => (
                <Link className="partner-report" key={item.id} href={'/admin/incidents?incidentId=' + item.id}>
                  <div className="hub-row"><strong>{item.incidentType}</strong>
                    <span className="ow-badge" data-tone={item.severity}>{item.severity}</span>
                  </div>
                  <small>{item.routeName ?? 'General report'} · {formatDateTime(item.createdAt)}</small>
                </Link>
              ))}
            {isLocalDataMode() && <details className="op-report">
              <summary>Report an incident <ChevronDown size={17} /></summary>
              <IncidentComposer services={today} />
            </details>}
          </section>
          <section className="hub-panel op-queue hub-inbox" id="updates">
            <div className="hub-row">
              <h2>Recent notifications</h2>
              <Link href="/notifications">View all <ArrowUpRight size={16} /></Link>
            </div>
            {updates.error ? <p role="alert">Notifications unavailable.</p> :
              <NotificationList notifications={updates.notifications} preview showHeader={false} />}
          </section>
        </div>
        {analytics.analytics ? <NetworkMetrics analytics={analytics.analytics} /> : <p>Transport metrics unavailable.</p>}
      </OperatorWorkspace>
    </AppShell>
  )
}

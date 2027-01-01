import { ArrowUpRight, CheckCircle2, GraduationCap, Route, Siren, Ticket, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'
import { reviewEmergencyTransportAction } from '@/app/actions/operations'
import { BookingRequestPanel } from '@/components/bookings/booking-request-panel'
import { AppShell } from '@/components/layout/app-shell'
import { RecordList } from '@/components/layout/record-list'
import { StatusOverview } from '@/components/layout/status-overview'
import { NotificationList } from '@/components/notifications/notification-list'
import { OperationForm } from '@/components/ui/operation-form'
import { formatDate, formatTime } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { getTodayServices } from '../../operator/services'
import { Incidents, NetworkMetrics } from '../../operator/transport-panels'
import { OperatorWorkspace, SeatLoad } from '../../operator/workspace'
import { AgreementDecision, RequestPartnership } from '../partnerships/partnership-board'
import { StudentDecision } from '../verification/verification-board'
import { getEmergencyRequests } from './emergency'
import { getAgreements, getStudents, type Agreements, type Student } from './records'
import { ServicePanel } from './service-panel'
import './college.css'

export const instant = false

function EmergencyQueue({ items }: { items: Awaited<ReturnType<typeof getEmergencyRequests>> }) {
  return (
    <section id="emergency-queue" className="hub-panel op-queue campus-queue">
      <div className="hub-row"><h2>Emergency transport</h2><span>{items?.length ?? '—'} pending</span></div>
      {!items ? <p role="alert">Emergency requests unavailable. Refresh to retry.</p> :
        !items.length ? <p className="campus-empty"><CheckCircle2 size={19} />No emergency transport approvals are pending.</p> :
          items.map(({ id, student, route, request, trip, vehicle, pickupStopName, reservedSeats, totalSeats }) => (
            <article key={id} id={'approval-' + id} className="emergency-card">
              <div className="campus-context">
                <div><h3>{student?.name ?? 'Student unavailable'}</h3><p>{student?.email}</p></div>
                <div className="ow-itinerary">
                  <h3>{route?.name ?? 'Route unavailable'}</h3>
                  <div className="station-pair"><span>{route?.origin_name}</span><span>{route?.destination_name}</span></div>
                  <p>Pickup · {pickupStopName ?? 'Stop unavailable'}</p>
                  <p>{vehicle?.name} · {formatDate(trip?.service_date)} · {formatTime(trip?.departure_time)}</p>
                </div>
              </div>
              <div className="campus-context">
                {totalSeats ? <SeatLoad reserved={reservedSeats} total={totalSeats} /> : <p>Capacity unavailable</p>}
                <p>Reason · {request?.reason ?? 'No reason provided'}</p>
                <OperationForm action={reviewEmergencyTransportAction} className="ow-form">
                  <input name="approvalId" type="hidden" value={id} />
                  <input className="input" name="notes" maxLength={500} aria-label="Decision notes" placeholder="Decision notes" />
                  <div className="ow-actions">
                    <button className="btn btn-primary" name="decision" value="approve">Approve</button>
                    <button className="btn btn-danger" name="decision" value="reject">Reject</button>
                  </div>
                </OperationForm>
              </div>
            </article>
          ))}
    </section>
  )
}

function CollegeReviews({ students, agreements }: { students: Student[] | null; agreements: Agreements | null }) {
  const queue = students?.filter((item) => ['pending', 'rejected'].includes(item.status))
  return (
    <div className="hub-grid op-bottom">
      <section className="hub-panel op-queue campus-queue">
        <div className="hub-row">
          <h2>Student verification</h2>
          <Link href="/admin/verification">All students <ArrowUpRight size={16} /></Link>
        </div>
        {!queue ? <p role="alert">Student records unavailable.</p> : !queue.length ?
          <p className="campus-empty"><CheckCircle2 size={19} />No student records waiting for review.</p> :
          <RecordList label="students" pageSize={3} entries={queue.map((row) => ({
            id: row.id, group: row.status, keywords: [row.name, row.email, row.number].join(' '),
            content: (
              <article>
                <div className="hub-row"><h3>{row.name}</h3><span className="ow-badge" data-tone={row.status}>{row.status}</span></div>
                <p>{row.email} · {row.number}</p>
                <StudentDecision student={row} />
              </article>
            ),
          }))} />}
      </section>
      <section className="hub-panel op-queue campus-queue">
        <div className="hub-row">
          <h2>Partnerships</h2>
          <Link href="/admin/partnerships">View all <ArrowUpRight size={16} /></Link>
        </div>
        {!agreements ? <p role="alert">Agreements unavailable.</p> : !agreements.records.length ? <p>No agreements yet.</p> :
          <RecordList label="agreements" pageSize={3} entries={agreements.records.map((row) => ({
            id: row.id, group: row.status, keywords: [row.name, row.direction].join(' '),
            content: (
              <article>
                <div className="hub-row"><h3>{row.name}</h3><span className="badge ow-badge" data-tone={row.status}>{row.status}</span></div>
                <AgreementDecision item={row} />
              </article>
            ),
          }))} />}
      </section>
    </div>
  )
}

export default async function CollegeAdminPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const db = await createClient()
  const clock = getServiceClock()
  const { data: account } = await db.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const studentsPromise = getStudents(db, account?.college_id)
  const [students, agreements, services, bookings, incidents, updates, analytics, emergency] = await Promise.all([
    studentsPromise, getAgreements(db, account?.college_id), getTodayServices(db, user.id, clock.date, true),
    getBookingRequests(db), getIncidents(db), getNotifications(db, 50), getAnalytics(db),
    studentsPromise.then((rows) => getEmergencyRequests(db, rows)),
  ])
  const metrics = [
    { name: 'Verification', href: '/admin/verification', Icon: GraduationCap, detail: 'Pending students',
      count: students?.filter((row) => row.status === 'pending').length },
    { name: 'Booking requests', href: '/admin/requests', Icon: Ticket, detail: 'Awaiting review',
      count: bookings.error ? null : bookings.requests.length },
    { name: 'Emergency trips', href: '#emergency-queue', Icon: Siren, detail: 'Need approval', count: emergency?.length },
  ]
  const title = 'College admin dashboard'
  return (
    <AppShell profile={profile} activePath="/admin/college" title={title}>
      <OperatorWorkspace title={title} className="campus" clock={clock} actions={agreements && <RequestPartnership data={agreements} />}>
        {!account?.college_id && <p role="alert">No college assignment found for your account.</p>}
        <div className="hub-metrics">
          {metrics.map(({ name, href, Icon, count, detail }) => (
            <Link href={href} key={href}>
              <span className="metric-head"><i><Icon size={19} /></i>{name}<ArrowUpRight size={16} /></span>
              <strong>{count ?? '—'}</strong><small>{count == null ? 'Unavailable' : detail}</small>
            </Link>
          ))}
        </div>
        <div className="hub-grid op-dispatch">
          <ServicePanel services={services} time={clock.time} />
          <div className="op-breakdown">
            <StatusOverview series={[
              { label: 'Enrollment', values: students?.map((item) => item.status) ?? [] },
              { label: 'Partnerships', values: agreements?.records.map((item) => item.status) ?? [] },
              { label: 'Incidents', values: incidents.incidents.map((item) => item.status) },
            ]} />
            <div className="hub-panel op-links">
              <Link href="/admin/routes"><Route size={18} />College routes<ArrowUpRight size={16} /></Link>
              <Link href="/admin/incidents"><TriangleAlert size={18} />Incidents<ArrowUpRight size={16} /></Link>
            </div>
          </div>
        </div>
        <EmergencyQueue items={emergency} />
        <CollegeReviews students={students} agreements={agreements} />
        <div id="requests" className="hub-panel op-queue">
          {bookings.error ? <p role="alert">Booking requests unavailable.</p> : <BookingRequestPanel requests={bookings.requests} />}
        </div>
        <div className="hub-grid op-bottom">
          <Incidents items={incidents.incidents} failed={Boolean(incidents.error)} />
          <section className="hub-panel op-queue hub-inbox" id="updates">
            <div className="hub-row"><h2>Recent notifications</h2>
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

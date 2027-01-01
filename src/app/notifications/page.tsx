import { CalendarDays, Inbox as InboxIcon } from 'lucide-react'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { formatDate } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { getIncidents, getNotifications } from '@/lib/supabase/operations'
import { requireRole, userRoles } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { getPartnerAgreements } from '../admin/partner/network'
import { pendingEmergencyIds } from '../admin/college/emergency'
import { DriverInbox } from './driver-inbox'
import { getDriverUpdates } from './driver-updates'
import { Inbox } from './inbox'
import { SystemInbox } from './system-inbox'
import { TransitInbox } from './transit-inbox'
import { OperatorInbox } from './operator-inbox'
import '../student-shell.css'
import '../dashboard/dashboard.css'
import '../driver/driver.css'
import '../routes/finder.css'
import './notifications.css'
import './driver-notices.css'

export const instant = false

export default async function NotificationsPage() {
  await connection()
  const { profile } = await requireRole(userRoles)
  const db = await createClient()
  const { notifications, error } = await getNotifications(db, 51)
  const clock = getServiceClock()
  const student = profile.role === 'student'
  const parent = profile.role === 'parent_guardian'

  if (profile.role === 'super_admin') {
    const reports = await getIncidents(db)
    const byId = new Map(reports.incidents.map((item) => [item.id, item]))
    const items = notifications.slice(0, 50).map((item) => {
      const report = byId.get(String(item.data.incidentId))
      if (!report) return item
      return { ...item, data: {
        ...item.data, reportId: report.id, reportType: report.incidentType, reportSeverity: report.severity,
        reportStatus: report.status, routeName: report.routeName ?? item.data.routeName,
      } }
    })
    return (
      <AppShell profile={profile} activePath="/notifications" title="Notifications">
        <SystemInbox clock={clock} failed={Boolean(error)} items={items} hasOlder={notifications.length > 50}
          ongoing={reports.error ? null : reports.incidents.filter((row) => ['open', 'investigating'].includes(row.status)).length} />
      </AppShell>
    )
  }

  if (profile.role === 'public_transport_admin') {
    return (
      <AppShell profile={profile} activePath="/notifications" title="Notifications">
        <TransitInbox clock={clock} items={notifications} failed={Boolean(error)} />
      </AppShell>
    )
  }

  const partner = profile.role === 'partner_admin'
  if (profile.role === 'operator' || profile.role === 'college_admin' || profile.role === 'partner_admin') {
    const [bookings, reports, agreements, approvals] = await Promise.all([
      partner ? { requests: [], error: null } : getBookingRequests(db), getIncidents(db),
      partner ? getPartnerAgreements(db, profile.id) : null,
      profile.role === 'college_admin' ? pendingEmergencyIds(db, notifications) : new Set<string>(),
    ])
    const requests = new Map(bookings.requests.map((item) => [item.bookingId, item]))
    const incidents = new Map(reports.incidents.map((item) => [item.id, item]))
    const pending = agreements?.records.filter((row) => row.pending && row.direction === 'Incoming')
    const count = partner ? pending?.length ?? null : bookings.error ? null : requests.size
    const items = notifications.slice(0, 50).map((item) => {
      const agreement = agreements?.records.find((row) => row.id === item.data.partnershipId)
      const review = item.type === 'partnership_requested' && agreement?.pending && agreement.direction === 'Incoming'
      const approval = approvals?.has(String(item.data.approvalId)) ? item.data.approvalId : undefined
      const request = requests.get(String(item.data.bookingId))
      const report = incidents.get(String(item.data.incidentId))
      return {
        ...item,
        data: {
          ...item.data,
          agreementId: agreement?.id,
          pendingApprovalId: approval,
          queueId: request?.bookingId,
          reportId: report?.id,
          reportType: report?.incidentType,
          reportStatus: report?.status,
          reportSeverity: report?.severity,
          bookingCode: request?.bookingCode ?? item.data.bookingCode,
          routeName: report?.routeName ?? request?.routeName ?? item.data.routeName,
          studentName: request?.studentName ?? item.data.studentName,
          departureTime: report?.departureTime ?? request?.departureTime ?? item.data.departureTime,
          needsAction: Boolean(review || approval || request || (report && ['open', 'investigating'].includes(report.status))),
        },
      }
    })
    return (
      <AppShell profile={profile} activePath="/notifications" title="Notifications">
        {!approvals && <p role="alert">Emergency approval status unavailable.</p>}
        <OperatorInbox role={profile.role} items={items} failed={Boolean(error)} clock={clock} hasOlder={notifications.length > 50}
          requests={count}
          incidents={reports.error ? null : reports.incidents.filter((item) => ['open', 'investigating'].includes(item.status)).length} />
      </AppShell>
    )
  }

  if (profile.role === 'driver') {
    const data = await getDriverUpdates(db, profile.id, notifications.slice(0, 50))
    return (
      <AppShell profile={profile} activePath="/notifications" title="Notifications">
        <DriverInbox key={profile.id} {...data} clock={clock} failed={Boolean(error)} hasOlder={notifications.length > 50} />
      </AppShell>
    )
  }

  return (
    <AppShell profile={profile} activePath="/notifications" title="Notifications" routeFinder={student}>
      <div className="route-finder notification-center">
        {(student || parent) && (
          <header className="finder-heading">
            <div>
              <h1>Notifications</h1>
              <p>
                <InboxIcon size={18} />
                {parent ? 'Booking, boarding and trip updates for your student.' : 'Booking decisions, trip updates and alerts.'}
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
        )}
        <Inbox
          key={profile.id}
          items={notifications.slice(0, 50)}
          role={profile.role}
          failed={Boolean(error)}
          hasOlder={notifications.length > 50}
        />
      </div>
    </AppShell>
  )
}

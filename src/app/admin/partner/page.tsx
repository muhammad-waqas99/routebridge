import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { decidePartnershipAction, updateIncidentAction } from '@/app/actions/operations'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { CustomSelect } from '@/components/ui/custom-select'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

export default async function PartnerAdminPage() {
  await connection()
  const { user, profile } = await requireRole(['partner_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const partnerCollegeId = account?.college_id
  const [{ data: partnerships }, { data: routes }, { data: colleges }, incidentsResult, notificationsResult, analyticsResult] = await Promise.all([
    supabase.from('college_partnerships').select('id, source_college_id, partner_college_id, status, requested_at').order('requested_at', { ascending: false }),
    partnerCollegeId
      ? supabase.from('routes').select('id, name, college_id, status, origin_name, destination_name').eq('college_id', partnerCollegeId).order('name')
      : Promise.resolve({ data: [] }),
    supabase.from('colleges').select('id, name').order('name'),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])
  const collegeNames = new Map((colleges ?? []).map((college) => [college.id, college.name]))
  const relevantPartnerships = (partnerships ?? []).filter((partnership) => [partnership.source_college_id, partnership.partner_college_id].includes(partnerCollegeId))
  const partnerRoutes = routes ?? []
  const partnerRouteIds = partnerRoutes.map((route) => route.id)
  const { data: trips } = partnerRouteIds.length
    ? await supabase.from('trips').select('id, route_id, service_date, departure_time, status, seat_capacity(available_seats)').in('route_id', partnerRouteIds).order('service_date', { ascending: false })
    : { data: [] }
  const partnerTrips = trips ?? []

  return (
    <AppShell profile={profile} activePath="/admin/partner" title="Partner admin dashboard" description="Review partnership requests and monitor shared routes, capacity and incidents.">
      {analyticsResult.analytics ? <section className="grid stats-grid">{Object.entries(analyticsResult.analytics).slice(0, 4).map(([label, value]) => <div className="panel stat" key={label}><div className="stat-top"><span className="stat-label">{label.replaceAll(/([A-Z])/g, ' $1')}</span><span className="stat-icon">●</span></div><div className="stat-value">{value}</div><div className="stat-foot">Partner transport view</div></div>)}</section> : null}
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Partnership requests</h2><p className="panel-sub">Review agreements involving your college.</p></div></div><div className="grid">{relevantPartnerships.map((partnership) => <article className="route-card" key={partnership.id}><div className="route-top"><strong>{collegeNames.get(partnership.source_college_id) ?? 'Source college'} → {collegeNames.get(partnership.partner_college_id) ?? 'Partner college'}</strong><span className="badge">{partnership.status}</span></div>{partnership.partner_college_id === partnerCollegeId && partnership.status === 'requested' ? <OperationForm action={decidePartnershipAction} className="actions"><input name="partnershipId" type="hidden" value={partnership.id} /><button className="btn btn-primary btn-small" name="decision" type="submit" value="approve">Approve</button><button className="btn btn-danger btn-small" name="decision" type="submit" value="reject">Reject</button></OperationForm> : null}{partnership.partner_college_id === partnerCollegeId && partnership.status === 'active' ? <OperationForm action={decidePartnershipAction} className="actions"><input name="partnershipId" type="hidden" value={partnership.id} /><button className="btn btn-secondary btn-small" name="decision" type="submit" value="suspend">Suspend partnership</button></OperationForm> : null}</article>)}</div></section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Shared routes and capacity</h2><p className="panel-sub">Shared service availability for partner students.</p></div></div><div className="grid">{partnerRoutes.map((route) => { const routeTrips = partnerTrips.filter((trip) => trip.route_id === route.id); return <article className="route-card" key={route.id}><div className="route-top"><div><h3 className="route-title">{route.name}</h3><p className="route-org">{route.origin_name} to {route.destination_name}</p></div><span className="badge success">{route.status}</span></div>{routeTrips.map((trip) => { const seats = Array.isArray(trip.seat_capacity) ? trip.seat_capacity[0] : trip.seat_capacity; return <div className="route-meta" key={trip.id}><span className="meta-pill">{formatDate(trip.service_date)} at {formatTime(trip.departure_time)}</span><span className="meta-pill">{trip.status}</span><span className="meta-pill">{seats?.available_seats ?? 'Unknown'} seats available</span></div> })}</article> })}</div></section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Partner incidents</h2><p className="panel-sub">Shared service reports and status updates.</p></div></div><div className="grid">{incidentsResult.incidents.map((incident) => <article className="route-card" key={incident.id}><IncidentDetails incident={incident} /><OperationForm action={updateIncidentAction} className="actions"><input name="incidentId" type="hidden" value={incident.id} /><CustomSelect name="status" defaultValue={incident.status} className="compact-select" options={[{ value: 'investigating', label: 'Investigating' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }]} /><button className="btn btn-secondary btn-small" type="submit">Update</button></OperationForm></article>)}</div><IncidentReportForm /></section>
      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

import { connection } from 'next/server'

import { decidePartnershipAction, updateIncidentAction } from '@/app/actions/operations'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

export default async function PartnerAdminPage() {
  await connection()
  const { user, profile } = await requireRole(['partner_admin'])
  const supabase = await createClient()
  const [{ data: account }, { data: partnerships }, { data: routes }, { data: trips }, { data: colleges }, incidentsResult, notificationsResult, analyticsResult] = await Promise.all([
    supabase.from('users').select('college_id').eq('id', user.id).maybeSingle(),
    supabase.from('college_partnerships').select('id, source_college_id, partner_college_id, status, requested_at').order('requested_at', { ascending: false }),
    supabase.from('routes').select('id, name, college_id, status, origin_name, destination_name').order('name'),
    supabase.from('trips').select('id, route_id, service_date, departure_time, status, seat_capacity(available_seats)').order('service_date', { ascending: false }),
    supabase.from('colleges').select('id, name').order('name'),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])
  const partnerCollegeId = account?.college_id
  const collegeNames = new Map((colleges ?? []).map((college) => [college.id, college.name]))
  const relevantPartnerships = (partnerships ?? []).filter((partnership) => [partnership.source_college_id, partnership.partner_college_id].includes(partnerCollegeId))
  const partnerRoutes = (routes ?? []).filter((route) => route.college_id === partnerCollegeId)
  const partnerTrips = (trips ?? []).filter((trip) => partnerRoutes.some((route) => route.id === trip.route_id))

  return (
    <AppShell profile={profile} activePath="/admin/partner" title="Partner admin dashboard" description="Review partnership requests and monitor shared routes, capacity and incidents.">
      {analyticsResult.analytics ? <section className="mt-6 grid gap-3 sm:grid-cols-4">{Object.entries(analyticsResult.analytics).slice(0, 4).map(([label, value]) => <div className="border border-slate-200 bg-white p-4" key={label}><p className="text-xs uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</section> : null}
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Partnership requests</h2>{relevantPartnerships.map((partnership) => <article className="mt-3 border border-slate-200 p-3 text-sm" key={partnership.id}><p>{collegeNames.get(partnership.source_college_id) ?? 'Source college'} → {collegeNames.get(partnership.partner_college_id) ?? 'Partner college'} · {partnership.status}</p>{partnership.partner_college_id === partnerCollegeId && partnership.status === 'requested' ? <form action={decidePartnershipAction} className="mt-2 flex gap-2"><input name="partnershipId" type="hidden" value={partnership.id} /><button className="bg-slate-900 px-3 py-1 text-white" name="decision" type="submit" value="approve">Approve</button><button className="border border-red-200 px-3 py-1 text-red-700" name="decision" type="submit" value="reject">Reject</button></form> : null}{partnership.partner_college_id === partnerCollegeId && partnership.status === 'active' ? <form action={decidePartnershipAction} className="mt-2"><input name="partnershipId" type="hidden" value={partnership.id} /><button className="border border-slate-300 px-3 py-1" name="decision" type="submit" value="suspend">Suspend partnership</button></form> : null}</article>)}</section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Shared routes and capacity</h2>{partnerRoutes.map((route) => { const routeTrips = partnerTrips.filter((trip) => trip.route_id === route.id); return <article className="mt-3 border border-slate-200 p-3 text-sm" key={route.id}><p className="font-medium">{route.name} · {route.origin_name} to {route.destination_name}</p>{routeTrips.map((trip) => { const seats = Array.isArray(trip.seat_capacity) ? trip.seat_capacity[0] : trip.seat_capacity; return <p className="mt-1 text-slate-600" key={trip.id}>{formatDate(trip.service_date)} {formatTime(trip.departure_time)} · {trip.status} · {seats?.available_seats ?? 'Unknown'} seats available</p> })}</article> })}</section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Partner incidents</h2>{incidentsResult.incidents.map((incident) => <article className="mt-3 border border-slate-200 p-3" key={incident.id}><IncidentDetails incident={incident} /><form action={updateIncidentAction} className="mt-2"><input name="incidentId" type="hidden" value={incident.id} /><select className="border border-slate-300 px-2 py-1" defaultValue={incident.status} name="status"><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><button className="ml-2 underline" type="submit">Update</button></form></article>)}<IncidentReportForm /></section>
      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

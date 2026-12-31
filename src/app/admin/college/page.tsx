import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { reviewStudentVerification } from '@/app/actions/verification'
import { BookingRequestPanel } from '@/components/bookings/booking-request-panel'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { AppShell } from '@/components/layout/app-shell'
import { AppIcon } from '@/components/layout/app-icon'
import { NotificationList } from '@/components/notifications/notification-list'
import { decidePartnershipAction, requestPartnershipAction, reviewEmergencyTransportAction, updateIncidentAction } from '@/app/actions/operations'
import { CustomSelect } from '@/components/ui/custom-select'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

function getMetricIcon(label: string) {
  const normalized = label.toLowerCase()
  if (normalized.includes('route')) return 'route'
  if (normalized.includes('approval')) return 'check'
  if (normalized.includes('booking')) return 'ticket'
  if (normalized.includes('incident')) return 'alert'
  if (normalized.includes('seat')) return 'bus'
  return 'activity'
}

export default async function CollegeAdminPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const [{ data: students }, { data: collegeStudentRows }, { requests, error: bookingError }, { data: colleges }, { data: partnerships }, { data: approvals }, incidentsResult, notificationsResult, analyticsResult] = await Promise.all([
    account?.college_id
      ? supabase
          .from('students')
          .select('user_id, college_id, student_number, verification_status, users(full_name, email), colleges(name)')
          .eq('college_id', account.college_id)
          .in('verification_status', ['pending', 'rejected'])
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [] }),
    account?.college_id
      ? supabase.from('students').select('user_id').eq('college_id', account.college_id)
      : Promise.resolve({ data: [] }),
    getBookingRequests(supabase),
    supabase.from('colleges').select('id, name').eq('verification_status', 'verified').order('name'),
    supabase.from('college_partnerships').select('id, source_college_id, partner_college_id, status, requested_at').order('requested_at', { ascending: false }),
    supabase.from('approvals').select('id, requested_by, entity_id, entity_type, status, notes, requested_at').eq('entity_type', 'emergency_transport').eq('status', 'pending').order('requested_at'),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])
  const collegeNames = new Map((colleges ?? []).map((college) => [college.id, college.name]))
  const collegeStudents = students ?? []
  const collegeStudentIds = new Set((collegeStudentRows ?? []).map((student) => student.user_id))
  const collegePartnerships = (partnerships ?? []).filter((partnership) => [partnership.source_college_id, partnership.partner_college_id].includes(account?.college_id))
  const collegeApprovals = [...new Map((approvals ?? []).filter((approval) => collegeStudentIds.has(approval.requested_by)).map((approval) => [`${approval.requested_by}:${approval.entity_id}`, approval])).values()]
  const recommendationIds = collegeApprovals.map((approval) => approval.entity_id)
  const { data: emergencyRecommendations } = recommendationIds.length
    ? await supabase.from('alternative_recommendations').select('id, missed_bus_request_id, trip_id').in('id', recommendationIds)
    : { data: [] }
  const requestIds = (emergencyRecommendations ?? []).map((recommendation) => recommendation.missed_bus_request_id)
  const { data: emergencyRequests } = requestIds.length
    ? await supabase.from('missed_bus_requests').select('id, student_user_id, original_trip_id, pickup_stop_id, reason, requested_at').in('id', requestIds)
    : { data: [] }
  const emergencyTripIds = (emergencyRecommendations ?? []).map((item) => item.trip_id).filter(Boolean)
  const emergencyStopIds = (emergencyRequests ?? []).map((request) => request.pickup_stop_id).filter((stopId): stopId is string => Boolean(stopId))
  const [{ data: emergencyTrips }, { data: emergencyStops }, { data: emergencyUsers }] = await Promise.all([
    emergencyTripIds.length ? supabase.from('trips').select('id, route_id, vehicle_id, service_date, departure_time').in('id', emergencyTripIds) : Promise.resolve({ data: [] }),
    emergencyStopIds.length ? supabase.from('stops').select('id, name').in('id', emergencyStopIds) : Promise.resolve({ data: [] }),
    collegeApprovals.length ? supabase.from('users').select('id, full_name, email').in('id', collegeApprovals.map((approval) => approval.requested_by)) : Promise.resolve({ data: [] }),
  ])
  const emergencyRouteIds = (emergencyTrips ?? []).map((trip) => trip.route_id)
  const emergencyVehicleIds = (emergencyTrips ?? []).map((trip) => trip.vehicle_id)
  const [{ data: emergencyRoutes }, { data: emergencyVehicles }, { data: emergencyBookings }] = await Promise.all([
    emergencyRouteIds.length ? supabase.from('routes').select('id, name, origin_name, destination_name').in('id', emergencyRouteIds) : Promise.resolve({ data: [] }),
    emergencyVehicleIds.length ? supabase.from('vehicles').select('id, name, seat_capacity').in('id', emergencyVehicleIds) : Promise.resolve({ data: [] }),
    emergencyTripIds.length ? supabase.from('bookings').select('trip_id, status').in('trip_id', emergencyTripIds) : Promise.resolve({ data: [] }),
  ])
  const recommendationById = new Map((emergencyRecommendations ?? []).map((recommendation) => [recommendation.id, recommendation]))
  const requestById = new Map((emergencyRequests ?? []).map((request) => [request.id, request]))
  const tripById = new Map((emergencyTrips ?? []).map((trip) => [trip.id, trip]))
  const routeById = new Map((emergencyRoutes ?? []).map((route) => [route.id, route]))
  const stopById = new Map((emergencyStops ?? []).map((stop) => [stop.id, stop.name]))
  const vehicleById = new Map((emergencyVehicles ?? []).map((vehicle) => [vehicle.id, vehicle]))
  const userById = new Map((emergencyUsers ?? []).map((account) => [account.id, account]))
  const emergencyDetailsByApprovalId = new Map(collegeApprovals.map((approval) => {
    const recommendation = recommendationById.get(approval.entity_id)
    const request = recommendation ? requestById.get(recommendation.missed_bus_request_id) : null
    const trip = recommendation ? tripById.get(recommendation.trip_id) : null
    const route = trip ? routeById.get(trip.route_id) : null
    const vehicle = trip ? vehicleById.get(trip.vehicle_id) : null
    const reservedSeats = (emergencyBookings ?? []).filter((booking) => booking.trip_id === trip?.id && ['requested', 'approved', 'boarded'].includes(booking.status)).length
    const totalSeats = vehicle?.seat_capacity ?? 0
    const pickupStopName = trip && request && trip.id === request.original_trip_id ? stopById.get(request.pickup_stop_id) : route?.origin_name
    return [approval.id, { student: userById.get(approval.requested_by), request, trip, route, vehicle, pickupStopName, totalSeats, reservedSeats, availableSeats: Math.max(0, totalSeats - reservedSeats) }]
  }))

  return (
    <AppShell profile={profile} activePath="/admin/college" title="College admin dashboard" description="Review student verification, booking requests, routes, partnerships and incidents.">
        {analyticsResult.analytics ? <section className="grid stats-grid">{Object.entries(analyticsResult.analytics).slice(0, 4).map(([label, value]) => <div className="panel stat" key={label}><div className="stat-top"><span className="stat-label">{label.replaceAll('_', ' ')}</span><span className="stat-icon"><AppIcon name={getMetricIcon(label)} size={16} /></span></div><div className="stat-value">{value}</div><div className="stat-foot">College transport view</div></div>)}</section> : null}

        <section className="panel panel-pad">
          <div className="panel-head"><div><h2 className="panel-title">Student verification</h2><p className="panel-sub">Approve verified students or reject records that need correction.</p></div><span className="badge warning">{collegeStudents.length} to review</span></div>
          <div className="grid">
            {collegeStudents.length ? (
              collegeStudents.map((student) => {
                const studentUser = Array.isArray(student.users) ? student.users[0] : student.users
                const college = Array.isArray(student.colleges) ? student.colleges[0] : student.colleges

                return (
                  <article className="route-card" key={student.user_id}>
                    <div className="route-top">
                      <div>
                        <h3 className="route-title">{studentUser?.full_name ?? 'Student'}</h3>
                        <p className="route-org">{studentUser?.email ?? 'No email available'}</p>
                        <p className="route-org">
                          {college?.name ?? 'College'} · {student.student_number}
                        </p>
                        <span className="badge warning capitalize">{student.verification_status}</span>
                      </div>
                      <div className="actions">
                        <form action={reviewStudentVerification}>
                          <input name="studentUserId" type="hidden" value={student.user_id} />
                          <input name="status" type="hidden" value="verified" />
                          <button className="btn btn-primary btn-small" type="submit">
                            <AppIcon name="check" size={15} /> Approve
                          </button>
                        </form>
                        <form action={reviewStudentVerification}>
                          <input name="studentUserId" type="hidden" value={student.user_id} />
                          <input name="status" type="hidden" value="rejected" />
                          <button className="btn btn-secondary btn-small" type="submit">
                            <AppIcon name="alert" size={15} /> Reject
                          </button>
                        </form>
                      </div>
                    </div>
                  </article>
                )
              })
            ) : (
              <div className="empty">
                No pending student verification requests.
              </div>
            )}
          </div>
        </section>

        <section className="grid two">
          <OperationForm action={requestPartnershipAction} className="panel panel-pad stacked-form">
            <div className="panel-head"><div><h2 className="panel-title">Request college partnership</h2><p className="panel-sub">Connect an approved partner college.</p></div></div>
            <input name="sourceCollegeId" type="hidden" value={account?.college_id ?? ''} />
            <CustomSelect name="partnerCollegeId" options={(colleges ?? []).filter((college) => college.id !== account?.college_id).map((college) => ({ value: college.id, label: college.name }))} placeholder="Select partner college" required />
            <button className="btn btn-primary action-button" type="submit"><AppIcon name="link" size={16} /> Request</button>
          </OperationForm>
          <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Partnerships</h2><p className="panel-sub">Approved relationships determine shared routes.</p></div></div>{collegePartnerships.map((partnership) => <article className="route-card" key={partnership.id}><div className="route-top"><strong>{collegeNames.get(partnership.source_college_id) ?? 'Source college'} → {collegeNames.get(partnership.partner_college_id) ?? 'Partner college'}</strong><span className="badge">{partnership.status}</span></div>{['requested', 'pending', 'active', 'suspended'].includes(partnership.status) ? <OperationForm action={decidePartnershipAction} className="actions"><input name="partnershipId" type="hidden" value={partnership.id} /><CustomSelect name="decision" defaultValue="approve" className="compact-select" options={[{ value: 'approve', label: 'Approve' }, { value: 'reject', label: 'Reject' }, { value: 'suspend', label: 'Suspend' }]} /><button className="btn btn-secondary btn-small" type="submit">Update</button></OperationForm> : null}</article>)}</section>
        </section>

        <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Emergency transport approvals</h2><p className="panel-sub">Review student, route, pickup, reason and seat capacity before deciding.</p></div><span className="badge warning">{collegeApprovals.length} pending</span></div><div className="grid">{collegeApprovals.length ? collegeApprovals.map((approval) => { const details = emergencyDetailsByApprovalId.get(approval.id); return <article className="route-card emergency-card" key={approval.id}><div className="route-top"><div><h3 className="route-title">Emergency transport request</h3><p className="route-org">{details?.student?.full_name ?? 'Student unavailable'} · {details?.student?.email ?? 'Email unavailable'}</p></div><span className="badge warning">{approval.status}</span></div><div className="route-meta emergency-meta"><span className="meta-pill">{details?.route?.name ?? 'Route unavailable'}</span><span className="meta-pill">{details?.route?.origin_name ?? 'Origin unavailable'} → {details?.route?.destination_name ?? 'Destination unavailable'}</span><span className="meta-pill">Pickup {details?.pickupStopName ?? 'Stop unavailable'}</span><span className="meta-pill">Scheduled {formatDate(details?.trip?.service_date)} at {formatTime(details?.trip?.departure_time)}</span><span className="meta-pill">{details?.vehicle?.name ?? 'Vehicle unavailable'}</span><span className="meta-pill">{details?.reservedSeats ?? 0} reserved · {details?.availableSeats ?? 0} available of {details?.totalSeats ?? 0}</span></div><p className="timeline-desc emergency-reason">Reason: {details?.request?.reason ?? 'No reason provided'}</p><OperationForm action={reviewEmergencyTransportAction} className="actions emergency-actions"><input name="approvalId" type="hidden" value={approval.id} /><input className="input compact-input" name="notes" placeholder="Decision notes" /><button className="btn btn-primary btn-small action-button" name="decision" type="submit" value="approve"><AppIcon name="check" size={15} /> Approve</button><button className="btn btn-danger btn-small action-button" name="decision" type="submit" value="reject"><AppIcon name="alert" size={15} /> Reject</button></OperationForm></article> }) : <div className="empty"><h3>No emergency transport approvals</h3><p>No emergency transport approvals are pending.</p></div>}</div>
        </section>

        <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Incidents</h2><p className="panel-sub">Operational safety and service notes.</p></div></div><div className="grid">{incidentsResult.incidents.map((incident) => <article className="route-card" key={incident.id}><IncidentDetails incident={incident} /><OperationForm action={updateIncidentAction} className="actions"><input name="incidentId" type="hidden" value={incident.id} /><input className="input compact-input" name="notes" placeholder="Action note" /><CustomSelect name="status" defaultValue={incident.status} className="compact-select" options={[{ value: 'investigating', label: 'Investigating' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }]} /><button className="btn btn-secondary btn-small" type="submit">Update</button></OperationForm></article>)}</div><IncidentReportForm /></section>

        {bookingError ? (
          <p className="notice warning">Booking requests could not be loaded.</p>
        ) : (
          <BookingRequestPanel requests={requests} />
        )}

        <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

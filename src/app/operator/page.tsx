import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { BookingRequestPanel } from '@/components/bookings/booking-request-panel'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { CustomSelect } from '@/components/ui/custom-select'
import { createDriver, createRoute, createStop, createTrip, createVehicle, updateDriverVerification, updateIncidentAction, updateVehicleStatus } from '@/app/actions/operations'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

export default async function OperatorPage() {
  await connection()
  const { user, profile } = await requireRole(['operator'])
  const supabase = await createClient()
  const { data: operator } = await supabase
    .from('operators')
    .select('id, name, contact_email, contact_phone')
    .eq('owner_user_id', user.id)
    .order('created_at')
    .limit(1)
    .maybeSingle()

  const [{ data: vehicles }, { data: drivers }, { data: driverAccounts }, { data: routes }, { data: colleges }, bookingResult, incidentsResult, notificationsResult, analyticsResult] = await Promise.all([
    operator?.id
      ? supabase.from('vehicles').select('id, name, registration_number, seat_capacity, status, operator_id').eq('operator_id', operator.id).order('name')
      : Promise.resolve({ data: [] }),
    operator?.id
      ? supabase.from('drivers').select('user_id, license_number, verification_status, operator_id, users(full_name, email)').eq('operator_id', operator.id).order('created_at')
      : Promise.resolve({ data: [] }),
    supabase.from('users').select('id, full_name, email').eq('role', 'driver').eq('is_active', true).order('full_name'),
    operator?.id
      ? supabase.from('routes').select('id, name, college_id, operator_id, origin_name, destination_name, status, colleges(name)').eq('operator_id', operator.id).order('name')
      : Promise.resolve({ data: [] }),
    supabase.from('colleges').select('id, name').eq('verification_status', 'verified').order('name'),
    getBookingRequests(supabase),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])

  const operatorVehicles = vehicles ?? []
  const operatorDrivers = drivers ?? []
  const operatorRoutes = routes ?? []
  const operatorRouteIds = operatorRoutes.map((route) => route.id)
  const { data: trips } = operatorRouteIds.length
    ? await supabase.from('trips').select('id, route_id, vehicle_id, driver_user_id, service_date, departure_time, status, routes(name), vehicles(name)').in('route_id', operatorRouteIds).order('service_date', { ascending: false }).order('departure_time')
    : { data: [] }
  const operatorTrips = trips ?? []

  return (
    <AppShell profile={profile} activePath="/operator" title="Operator dashboard" description="Manage vehicles, drivers, routes, stops, trips, bookings, incidents and capacity.">
        {analyticsResult.analytics ? <section className="grid stats-grid">{Object.entries(analyticsResult.analytics).map(([label, value]) => <div className="panel stat" key={label}><div className="stat-top"><span className="stat-label">{label.replaceAll(/([A-Z])/g, ' $1')}</span><span className="stat-icon">●</span></div><div className="stat-value">{value}</div><div className="stat-foot">Operator view</div></div>)}</section> : null}

        <div className="grid split">
          <div className="grid">
            <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Fleet and driver setup</h2><p className="panel-sub">Keep vehicles and assigned driver records ready for service.</p></div></div><div className="grid two">
              <form action={createVehicle} className="route-card"><h3 className="route-title">Add vehicle</h3><div className="form-grid"><input className="input" name="name" placeholder="Vehicle name" required /><input className="input" name="registrationNumber" placeholder="Registration number" required /><input className="input" min="1" name="seatCapacity" placeholder="Seat capacity" required type="number" /><CustomSelect name="status" defaultValue="active" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'maintenance', label: 'Maintenance' }]} /></div><button className="btn btn-primary" type="submit">Save vehicle</button></form>
              <form action={createDriver} className="route-card"><h3 className="route-title">Add or link driver</h3><div className="form-grid"><CustomSelect name="driverUserId" required options={(driverAccounts ?? []).map((driver) => ({ value: driver.id, label: driver.full_name + ' · ' + driver.email }))} placeholder="Driver account" /><input className="input" name="licenseNumber" placeholder="License number" required /></div><button className="btn btn-primary" type="submit">Save driver</button></form>
            </div></section>

            <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Route and stop setup</h2><p className="panel-sub">Create the approved route, then add its ordered road stops.</p></div></div><div className="grid two">
              <form action={createRoute} className="route-card"><h3 className="route-title">Create route</h3><div className="form-grid"><CustomSelect name="collegeId" required options={(colleges ?? []).map((college) => ({ value: college.id, label: college.name }))} placeholder="College" /><input className="input" name="name" placeholder="Route name" required /><input className="input" name="originName" placeholder="Origin" required /><input className="input" name="destinationName" placeholder="Destination" required /><input className="input" name="estimatedDurationMinutes" placeholder="Duration minutes" required type="number" /><input className="input" name="fare" placeholder="Fare" required type="number" /></div><button className="btn btn-primary" type="submit">Save route</button></form>
              <form action={createStop} className="route-card"><h3 className="route-title">Add route stop</h3><div className="form-grid"><CustomSelect name="routeId" required options={operatorRoutes.map((route) => ({ value: route.id, label: route.name }))} placeholder="Route" /><input className="input" name="name" placeholder="Stop name" required /><input className="input" name="sequenceNumber" placeholder="Sequence" required type="number" /><input className="input" name="scheduledArrivalTime" placeholder="Arrival HH:MM" required /><input className="input" name="latitude" placeholder="Latitude" type="number" step="any" /><input className="input" name="longitude" placeholder="Longitude" type="number" step="any" /></div><button className="btn btn-primary" type="submit">Save stop</button></form>
            </div></section>

            <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Schedule trip</h2><p className="panel-sub">Attach a route, vehicle and verified driver to a service date.</p></div></div><form action={createTrip} className="form-grid"><CustomSelect name="routeId" required options={operatorRoutes.map((route) => ({ value: route.id, label: route.name }))} placeholder="Route" /><CustomSelect name="vehicleId" required options={operatorVehicles.map((vehicle) => ({ value: vehicle.id, label: vehicle.name + ' · ' + vehicle.registration_number }))} placeholder="Vehicle" /><CustomSelect name="driverUserId" required options={operatorDrivers.filter((driver) => driver.verification_status === 'verified').map((driver) => { const driverUser = Array.isArray(driver.users) ? driver.users[0] : driver.users; return { value: driver.user_id, label: (driverUser?.full_name ?? 'Driver') + ' · ' + (driverUser?.email ?? 'No email') } })} placeholder="Driver" /><input className="input" aria-label="Service date" name="serviceDate" required type="date" /><input className="input" name="departureTime" placeholder="HH:MM" required /><button className="btn btn-primary" type="submit">Schedule trip</button></form></section>
          </div>
          <div className="grid">
            <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Today&apos;s fleet</h2><p className="panel-sub">Vehicles, drivers and scheduled trips.</p></div></div>{operatorVehicles.map((vehicle) => <article className="driver-action" key={vehicle.id}><span><strong>{vehicle.name}</strong><small>{vehicle.registration_number} · {vehicle.seat_capacity} seats</small></span><form action={updateVehicleStatus} className="inline"><input name="vehicleId" type="hidden" value={vehicle.id} /><CustomSelect name="status" defaultValue={vehicle.status} className="compact-select" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'maintenance', label: 'Maintenance' }]} /><button className="btn btn-quiet btn-small" type="submit">Update</button></form></article>)}</section>
            <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Drivers and trips</h2><p className="panel-sub">Verification and assignment overview.</p></div></div>{operatorDrivers.map((driver) => { const driverUser = Array.isArray(driver.users) ? driver.users[0] : driver.users; return <article className="timeline-row" key={driver.user_id}><span className="timeline-mark">●</span><div className="timeline-copy"><div className="timeline-title">{driverUser?.full_name ?? 'Driver'}</div><div className="timeline-desc">{driverUser?.email ?? 'No email'} · {driver.license_number}</div></div><form action={updateDriverVerification}><input name="driverUserId" type="hidden" value={driver.user_id} /><CustomSelect name="status" defaultValue={driver.verification_status} className="compact-select" options={[{ value: 'pending', label: 'Pending' }, { value: 'verified', label: 'Verified' }, { value: 'rejected', label: 'Rejected' }]} /><button className="btn btn-quiet btn-small" type="submit">Update</button></form></article> })}{operatorTrips.map((trip) => { const route = Array.isArray(trip.routes) ? trip.routes[0] : trip.routes; const vehicle = Array.isArray(trip.vehicles) ? trip.vehicles[0] : trip.vehicles; return <article className="route-card" key={trip.id}><strong>{route?.name ?? 'Route'}</strong><p className="route-org">{vehicle?.name ?? 'Vehicle'} · {formatDate(trip.service_date)} at {formatTime(trip.departure_time)} · {trip.status}</p></article> })}</section>
          </div>
        </div>

        <BookingRequestPanel requests={bookingResult.requests} />

        <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Incidents</h2><p className="panel-sub">Operational reports and their current state.</p></div></div>{incidentsResult.incidents.map((incident) => <article className="route-card" key={incident.id}><IncidentDetails incident={incident} /><OperationForm action={updateIncidentAction} className="actions"><input name="incidentId" type="hidden" value={incident.id} /><input className="input compact-input" name="notes" placeholder="Action note" /><CustomSelect name="status" defaultValue={incident.status} className="compact-select" options={[{ value: 'open', label: 'Open' }, { value: 'investigating', label: 'Investigating' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }]} /><button className="btn btn-secondary btn-small" type="submit">Update</button></OperationForm></article>)}<IncidentReportForm /></section>

        <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

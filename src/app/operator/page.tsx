import { connection } from 'next/server'

import { BookingRequestPanel } from '@/components/bookings/booking-request-panel'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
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
  const [{ data: operator }, { data: vehicles }, { data: drivers }, { data: driverAccounts }, { data: routes }, { data: trips }, { data: colleges }, bookingResult, incidentsResult, notificationsResult, analyticsResult] = await Promise.all([
    supabase.from('operators').select('id, name, contact_email, contact_phone').eq('owner_user_id', user.id).order('created_at').limit(1).maybeSingle(),
    supabase.from('vehicles').select('id, name, registration_number, seat_capacity, status, operator_id').order('name'),
    supabase.from('drivers').select('user_id, license_number, verification_status, operator_id, users(full_name, email)').order('created_at'),
    supabase.from('users').select('id, full_name, email').eq('role', 'driver').order('full_name'),
    supabase.from('routes').select('id, name, college_id, operator_id, origin_name, destination_name, status, colleges(name)').order('name'),
    supabase.from('trips').select('id, route_id, vehicle_id, driver_user_id, service_date, departure_time, status, routes(name), vehicles(name)').order('service_date', { ascending: false }).order('departure_time'),
    supabase.from('colleges').select('id, name').eq('verification_status', 'verified').order('name'),
    getBookingRequests(supabase),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])

  const operatorVehicles = (vehicles ?? []).filter((vehicle) => !operator || vehicle.operator_id === operator.id)
  const operatorDrivers = (drivers ?? []).filter((driver) => !operator || driver.operator_id === operator.id)
  const operatorRoutes = (routes ?? []).filter((route) => !operator || route.operator_id === operator.id)
  const operatorTrips = (trips ?? []).filter((trip) => operatorRoutes.some((route) => route.id === trip.route_id))

  return (
    <AppShell profile={profile} activePath="/operator" title="Operator dashboard" description="Manage vehicles, drivers, routes, stops, trips, bookings, incidents and capacity.">
        {analyticsResult.analytics ? (
          <section className="mt-6 grid gap-3 sm:grid-cols-4">
            {Object.entries(analyticsResult.analytics).map(([label, value]) => <div className="border border-slate-200 bg-white p-4" key={label}><p className="text-xs uppercase tracking-wide text-slate-500">{label.replaceAll(/([A-Z])/g, ' $1')}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p></div>)}
          </section>
        ) : null}

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <form action={createVehicle} className="border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Add vehicle</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input className="border border-slate-300 px-3 py-2 text-sm" name="name" placeholder="Vehicle name" required />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="registrationNumber" placeholder="Registration number" required />
              <input className="border border-slate-300 px-3 py-2 text-sm" min="1" name="seatCapacity" placeholder="Seat capacity" required type="number" />
              <select className="border border-slate-300 px-3 py-2 text-sm" defaultValue="active" name="status"><option value="active">Active</option><option value="inactive">Inactive</option><option value="maintenance">Maintenance</option></select>
            </div>
            <button className="mt-4 bg-slate-900 px-3 py-2 text-sm font-medium text-white" type="submit">Save vehicle</button>
          </form>
          <form action={createDriver} className="border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Add or link driver</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <select className="border border-slate-300 px-3 py-2 text-sm" name="driverUserId" required><option value="">Driver account</option>{(driverAccounts ?? []).map((driver) => <option key={driver.id} value={driver.id}>{driver.full_name} · {driver.email}</option>)}</select>
              <input className="border border-slate-300 px-3 py-2 text-sm" name="licenseNumber" placeholder="License number" required />
            </div>
            <button className="mt-4 bg-slate-900 px-3 py-2 text-sm font-medium text-white" type="submit">Save driver</button>
          </form>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <form action={createRoute} className="border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Create route</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <select className="border border-slate-300 px-3 py-2 text-sm" name="collegeId" required><option value="">College</option>{(colleges ?? []).map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}</select>
              <input className="border border-slate-300 px-3 py-2 text-sm" name="name" placeholder="Route name" required />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="originName" placeholder="Origin" required />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="destinationName" placeholder="Destination" required />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="estimatedDurationMinutes" placeholder="Duration minutes" required type="number" />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="fare" placeholder="Fare" required type="number" />
            </div>
            <button className="mt-4 bg-slate-900 px-3 py-2 text-sm font-medium text-white" type="submit">Save route</button>
          </form>
          <form action={createStop} className="border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Add route stop</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <select className="border border-slate-300 px-3 py-2 text-sm" name="routeId" required><option value="">Route</option>{operatorRoutes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</select>
              <input className="border border-slate-300 px-3 py-2 text-sm" name="name" placeholder="Stop name" required />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="sequenceNumber" placeholder="Sequence" required type="number" />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="scheduledArrivalTime" placeholder="Arrival HH:MM" required />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="latitude" placeholder="Latitude" type="number" step="any" />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="longitude" placeholder="Longitude" type="number" step="any" />
            </div>
            <button className="mt-4 bg-slate-900 px-3 py-2 text-sm font-medium text-white" type="submit">Save stop</button>
          </form>
        </section>

        <section className="mt-6 border border-slate-200 bg-white p-5">
          <form action={createTrip}>
            <h2 className="text-lg font-semibold text-slate-900">Schedule trip</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <select className="border border-slate-300 px-3 py-2 text-sm" name="routeId" required><option value="">Route</option>{operatorRoutes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</select>
              <select className="border border-slate-300 px-3 py-2 text-sm" name="vehicleId" required><option value="">Vehicle</option>{operatorVehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.name} · {vehicle.registration_number}</option>)}</select>
              <select className="border border-slate-300 px-3 py-2 text-sm" name="driverUserId" required><option value="">Driver</option>{operatorDrivers.filter((driver) => driver.verification_status === 'verified').map((driver) => { const driverUser = Array.isArray(driver.users) ? driver.users[0] : driver.users; return <option key={driver.user_id} value={driver.user_id}>{driverUser?.full_name ?? 'Driver'} · {driverUser?.email ?? 'No email'}</option> })}</select>
              <input className="border border-slate-300 px-3 py-2 text-sm" name="serviceDate" required type="date" />
              <input className="border border-slate-300 px-3 py-2 text-sm" name="departureTime" placeholder="HH:MM" required />
            </div>
            <button className="mt-4 bg-slate-900 px-3 py-2 text-sm font-medium text-white" type="submit">Schedule trip</button>
          </form>
        </section>

        <section className="mt-6 border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Fleet, routes and trips</h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div><h3 className="font-medium text-slate-900">Vehicles</h3>{operatorVehicles.map((vehicle) => <div className="mt-2 border border-slate-200 p-3 text-sm" key={vehicle.id}><p>{vehicle.name} · {vehicle.registration_number} · {vehicle.seat_capacity} seats</p><form action={updateVehicleStatus} className="mt-2 flex gap-2"><input name="vehicleId" type="hidden" value={vehicle.id} /><select className="border border-slate-300 px-2 py-1" defaultValue={vehicle.status} name="status"><option value="active">Active</option><option value="inactive">Inactive</option><option value="maintenance">Maintenance</option></select><button className="text-sm underline" type="submit">Update</button></form></div>)}</div>
            <div><h3 className="font-medium text-slate-900">Drivers</h3>{operatorDrivers.map((driver) => { const driverUser = Array.isArray(driver.users) ? driver.users[0] : driver.users; return <div className="mt-2 border border-slate-200 p-3 text-sm" key={driver.user_id}><p>{driverUser?.full_name ?? 'Driver'} · {driverUser?.email ?? 'No email'} · {driver.license_number}</p><form action={updateDriverVerification} className="mt-2 flex gap-2"><input name="driverUserId" type="hidden" value={driver.user_id} /><select className="border border-slate-300 px-2 py-1" defaultValue={driver.verification_status} name="status"><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select><button className="text-sm underline" type="submit">Update</button></form></div> })}</div>
            <div><h3 className="font-medium text-slate-900">Trips</h3>{operatorTrips.map((trip) => { const route = Array.isArray(trip.routes) ? trip.routes[0] : trip.routes; const vehicle = Array.isArray(trip.vehicles) ? trip.vehicles[0] : trip.vehicles; return <div className="mt-2 border border-slate-200 p-3 text-sm" key={trip.id}>{route?.name ?? 'Route'} · {vehicle?.name ?? 'Vehicle'} · {formatDate(trip.service_date)} {formatTime(trip.departure_time)} · {trip.status}</div> })}</div>
          </div>
        </section>

        <BookingRequestPanel requests={bookingResult.requests} />

        <section className="mt-6 border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Incidents</h2>
          {incidentsResult.incidents.map((incident) => <article className="mt-3 border border-slate-200 p-3" key={incident.id}><IncidentDetails incident={incident} /><form action={updateIncidentAction} className="mt-2 flex gap-2"><input name="incidentId" type="hidden" value={incident.id} /><input name="notes" placeholder="Action note" /><select className="border border-slate-300 px-2 py-1" defaultValue={incident.status} name="status"><option value="open">Open</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><button className="underline" type="submit">Update</button></form></article>)}
          <IncidentReportForm />
        </section>

        <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}

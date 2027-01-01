import type { SupabaseClient } from '@supabase/supabase-js'
import { relation } from '@/lib/supabase/operations'

export type Vehicle = { id: string; name: string; registration: string; seats: number; status: string }
export type Driver = { id: string; name: string; email: string; license: string; status: string }
export type Service = {
  id: string
  name: string
  origin: string
  destination: string
  status: string
  stops: { id: string; name: string; time: string | null }[]
}
export type Departure = {
  id: string
  date: string
  time: string
  status: string
  routeId: string
  vehicleId: string
  driverId: string | null
  vehicle: string
  driver: string
  seats: number | null
  reserved: number | null
}
export type Fleet = {
  vehicles: Vehicle[]
  drivers: Driver[]
  routes: Service[]
  trips: Departure[]
}
type Profile = { full_name: string; email: string }
type Capacity = { total_seats: number; reserved_seats: number }

export async function getFleet(db: SupabaseClient, operatorId: string) {
  const [vehicleRows, driverRows, routeRows, accounts, colleges] = await Promise.all([
    db.from('vehicles').select('id, name, registration_number, seat_capacity, status').eq('operator_id', operatorId).order('name'),
    db.from('drivers').select('user_id, license_number, verification_status, users(full_name, email)').eq('operator_id', operatorId).order('created_at'),
    db.from('routes').select('id, name, origin_name, destination_name, status').eq('operator_id', operatorId).order('name'),
    db.from('users').select('id, full_name, email').eq('role', 'driver').eq('is_active', true).order('full_name'),
    db.from('colleges').select('id, name').eq('verification_status', 'verified').order('name'),
  ])
  const ids = (routeRows.data ?? []).map((route) => route.id)
  const [tripRows, stopRows] = ids.length ? await Promise.all([
    db.from('trips').select('id, route_id, vehicle_id, driver_user_id, service_date, departure_time, status, seat_capacity(total_seats, reserved_seats)')
      .in('route_id', ids),
    db.from('stops').select('id, route_id, name, scheduled_arrival_time').in('route_id', ids).order('sequence_number'),
  ]) : [null, null]
  const vehicles: Vehicle[] = (vehicleRows.data ?? []).map((row) => ({
    id: row.id, name: row.name, seats: row.seat_capacity, registration: row.registration_number, status: row.status,
  }))
  const drivers: Driver[] = (driverRows.data ?? []).map((row) => {
    const person = relation<Profile>(row.users)
    return {
      id: row.user_id, license: row.license_number, status: row.verification_status,
      name: person?.full_name ?? 'Driver', email: person?.email ?? 'Email unavailable',
    }
  })
  const routes: Service[] = (routeRows.data ?? []).map((row) => ({
    id: row.id, name: row.name, status: row.status, origin: row.origin_name, destination: row.destination_name,
    stops: (stopRows?.data ?? []).filter((stop) => stop.route_id === row.id)
      .map((stop) => ({ id: stop.id, name: stop.name, time: stop.scheduled_arrival_time })),
  }))
  const vehicleMap = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.name]))
  const driverMap = new Map(drivers.map((driver) => [driver.id, driver.name]))
  const trips: Departure[] = (tripRows?.data ?? []).map((row) => {
    const capacity = relation<Capacity>(row.seat_capacity)
    return {
      id: row.id, routeId: row.route_id, date: row.service_date, time: row.departure_time, status: row.status,
      vehicleId: row.vehicle_id, driverId: row.driver_user_id,
      vehicle: vehicleMap.get(row.vehicle_id) ?? 'No vehicle', driver: driverMap.get(row.driver_user_id) ?? 'No driver',
      seats: capacity?.total_seats ?? null, reserved: capacity?.reserved_seats ?? null,
    }
  })
  trips.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  return {
    fleet: { vehicles, drivers, routes, trips },
    accounts: (accounts.data ?? []).map((row) => ({ value: row.id, label: row.full_name + ' · ' + row.email })),
    colleges: (colleges.data ?? []).map((row) => ({ value: row.id, label: row.name })),
    partial: [vehicleRows, driverRows, routeRows, accounts, colleges, tripRows, stopRows].some((result) => result?.error),
  }
}

import type { SupabaseClient } from '@supabase/supabase-js'
import { canReserveTrip, type getServiceClock } from '@/lib/serviceClock'
import { relation } from '@/lib/supabase/operations'
import type { RouteListItem } from '@/lib/supabase/routes'

type Clock = ReturnType<typeof getServiceClock>
type TripRow = {
  id: string
  service_date: string
  departure_time: string
  status: string
  vehicles: { name: string } | null
  seat_capacity: { available_seats: number; total_seats: number } | null
}
type StopRow = {
  id: string
  name: string
  sequence_number: number
  scheduled_arrival_time: string | null
  latitude: number | null
  longitude: number | null
}
type RouteRow = {
  id: string
  name: string
  operators: { name: string } | null
  colleges: { name: string } | null
  origin_name: string
  destination_name: string
  estimated_duration_minutes: number
  status: string
  fare: number | null
  geometry: RouteListItem['geometry'] | null
  stops: StopRow[]
  trips: TripRow[]
}

function describeRoute(row: RouteRow, clock: Clock) {
  const trips = row.trips.filter((trip) => trip.service_date >= clock.date)
    .sort((a, b) => a.service_date.localeCompare(b.service_date) || a.departure_time.localeCompare(b.departure_time))
    .map((trip) => ({
      id: trip.id, date: trip.service_date, time: trip.departure_time, status: trip.status,
      vehicle: relation(trip.vehicles)?.name, seats: relation(trip.seat_capacity)?.total_seats,
      available: relation(trip.seat_capacity)?.available_seats,
      current: canReserveTrip(trip, clock) || (trip.service_date === clock.date && ['boarding', 'in_progress'].includes(trip.status)),
    }))
  const stops = row.stops.sort((a, b) => a.sequence_number - b.sequence_number).map((stop) => ({
    id: stop.id, name: stop.name, sequenceNumber: stop.sequence_number, scheduledArrivalTime: stop.scheduled_arrival_time,
    latitude: stop.latitude ?? null, longitude: stop.longitude ?? null,
  }))
  return {
    id: row.id, name: row.name, college: relation(row.colleges)?.name ?? 'College unavailable',
    operator: relation(row.operators)?.name,
    origin: row.origin_name, destination: row.destination_name, duration: row.estimated_duration_minutes,
    fare: row.fare, status: row.status, geometry: row.geometry ?? [], stops, trips,
    runsToday: trips.some((trip) => trip.date === clock.date && trip.status !== 'cancelled'),
    next: trips.find((trip) => trip.current),
  }
}

export type ManagedRoute = ReturnType<typeof describeRoute>
type RouteAgreement = { id: string; name: string }

export type RouteBoardProps = NonNullable<Awaited<ReturnType<typeof getManagedRoutes>>> & {
  clock: Clock
  college?: boolean
  partner?: { access: Record<string, RouteAgreement[]>; routeId?: string; agreement?: RouteAgreement }
}

function routeQuery(db: SupabaseClient) {
  return db.from('routes').select(`
      id, name, origin_name, destination_name, estimated_duration_minutes, fare, status, geometry, colleges(name), operators(name),
      stops(id, name, sequence_number, scheduled_arrival_time, latitude, longitude),
      trips(id, service_date, departure_time, status, vehicles(name), seat_capacity(available_seats, total_seats))
    `)
}

export async function getCollegeRoutes(db: SupabaseClient, collegeId: string, clock: Clock) {
  const { data, error } = await routeQuery(db).eq('college_id', collegeId).order('name')
  if (error) return null
  return {
    routes: (data as unknown as RouteRow[]).map((row) => describeRoute(row, clock)),
    colleges: [], vehicles: [], drivers: [], partial: false,
  }
}

export async function getManagedRoutes(db: SupabaseClient, operatorId: string, clock: Clock) {
  const [routes, colleges, drivers, vehicles] = await Promise.all([
    routeQuery(db).eq('operator_id', operatorId).order('name'),
    db.from('colleges').select('id, name').eq('verification_status', 'verified').order('name'),
    db.from('drivers').select('user_id, license_number, users(full_name)').eq('operator_id', operatorId).eq('verification_status', 'verified'),
    db.from('vehicles').select('id, name, registration_number').eq('operator_id', operatorId).eq('status', 'active').order('name'),
  ])
  if (routes.error) return null
  return {
    routes: (routes.data as unknown as RouteRow[]).map((row) => describeRoute(row, clock)),
    colleges: (colleges.data ?? []).map((row) => ({ value: row.id, label: row.name })),
    vehicles: (vehicles.data ?? []).map((row) => ({ value: row.id, label: row.name + ' · ' + row.registration_number })),
    drivers: (drivers.data ?? []).map((row) => ({
      value: row.user_id, label: (relation<{ full_name: string }>(row.users)?.full_name ?? 'Driver') + ' · ' + row.license_number,
    })),
    partial: Boolean(colleges.error || drivers.error || vehicles.error),
  }
}

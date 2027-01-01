import { createClient } from './server'
import { canReserveTrip, getServiceClock } from '../serviceClock'

type RouteRow = {
  id: string
  name: string
  college_id: string
  operator_id: string
  origin_name: string
  destination_name: string
  estimated_duration_minutes: number
  fare: number | null
  geometry: Array<[number, number]>
}

type CollegeRow = { name: string; code: string }
type OperatorRow = { name: string }

type StopRow = {
  id: string
  route_id: string
  name: string
  sequence_number: number
  latitude: number | null
  longitude: number | null
  scheduled_arrival_time: string | null
}

type TripRow = {
  id: string
  route_id: string
  service_date: string
  departure_time: string
  status: string
  vehicles: { name: string; registration_number: string } | { name: string; registration_number: string }[] | null
  seat_capacity: {
    total_seats: number
    available_seats: number
    reserved_seats: number
    boarded_seats: number
  } | {
    total_seats: number
    available_seats: number
    reserved_seats: number
    boarded_seats: number
  }[] | null
}

export type RouteListItem = {
  id: string
  name: string
  originName: string
  destinationName: string
  estimatedDurationMinutes: number
  fare: number | null
  collegeName: string
  operatorName: string
  stops: Array<{
    id: string
    name: string
    sequenceNumber: number
    latitude: number | null
    longitude: number | null
    scheduledArrivalTime: string | null
  }>
  stopCount: number
  nextDeparture: string | null
  availableSeats: number | null
  totalSeats: number | null
  geometry: Array<[number, number]>
}

export type RouteDetails = RouteListItem & {
  collegeCode: string
  geometry: Array<[number, number]>
  trips: Array<{
    id: string
    serviceDate: string
    departureTime: string
    status: string
    vehicleName: string
    registrationNumber: string
    totalSeats: number | null
    availableSeats: number | null
    reservedSeats: number | null
    boardedSeats: number | null
  }>
}

function getRelation<T>(relation: T | T[] | null) {
  return Array.isArray(relation) ? relation[0] ?? null : relation
}

function formatRouteListItem(
  route: RouteRow,
  stops: StopRow[],
  trips: TripRow[],
  college: CollegeRow | null,
  operator: OperatorRow | null,
): RouteListItem {
  const nextTrip = trips
    .filter((trip) => trip.route_id === route.id)
    .sort((first, second) => `${first.service_date}T${first.departure_time}`.localeCompare(`${second.service_date}T${second.departure_time}`))[0]
  const seats = getRelation(nextTrip?.seat_capacity ?? null)
  const routeStops = stops.filter(stop => stop.route_id === route.id).sort((a, b) => a.sequence_number - b.sequence_number)

  return {
    id: route.id,
    name: route.name,
    originName: route.origin_name,
    destinationName: route.destination_name,
    estimatedDurationMinutes: route.estimated_duration_minutes,
    fare: route.fare,
    geometry: route.geometry ?? [],
    collegeName: college?.name ?? 'Verified college',
    operatorName: operator?.name ?? 'Verified operator',
    stops: routeStops.map((stop) => ({
      id: stop.id,
      name: stop.name,
      sequenceNumber: stop.sequence_number,
      latitude: stop.latitude,
      longitude: stop.longitude,
      scheduledArrivalTime: stop.scheduled_arrival_time,
    })),
    stopCount: routeStops.length,
    nextDeparture: nextTrip?.departure_time ?? null,
    availableSeats: seats?.available_seats ?? null,
    totalSeats: seats?.total_seats ?? null,
  }
}

export async function getStudentRoutes() {
  const supabase = await createClient()
  const { data: userData, error: userError } = await supabase.auth.getUser()

  if (userError || !userData.user) {
    return { routes: [], error: 'Your session has expired. Please sign in again.' }
  }

  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('college_id, verification_status')
    .eq('user_id', userData.user.id)
    .maybeSingle()

  if (studentError || !student || student.verification_status !== 'verified') {
    return { routes: [], error: 'Only verified students can view available routes.' }
  }

  const { data: routes, error: routesError } = await supabase
    .from('routes')
    .select('id, name, college_id, operator_id, origin_name, destination_name, estimated_duration_minutes, fare, geometry')
    .eq('college_id', student.college_id)
    .eq('is_emergency', false)
    .eq('status', 'active')
    .order('name')

  if (routesError) {
    console.error('Student routes query failed', routesError.message, routesError.code, routesError.details, routesError.hint)
    return { routes: [], error: 'Routes could not be loaded right now.' }
  }

  const routeIds = (routes as RouteRow[]).map((route) => route.id)
  const operatorIds = [...new Set((routes as RouteRow[]).map((route) => route.operator_id))]
  const [{ data: college, error: collegeError }, { data: operators, error: operatorsError }] = await Promise.all([
    supabase.from('colleges').select('name, code').eq('id', student.college_id).maybeSingle(),
    operatorIds.length ? supabase.from('operators').select('id, name').in('id', operatorIds) : Promise.resolve({ data: [], error: null }),
  ])

  if (collegeError || operatorsError) {
    console.error('Student route relations query failed', collegeError?.message, operatorsError?.message)
    return { routes: [], error: 'Routes could not be loaded right now.' }
  }

  const operatorById = new Map((operators ?? []).map((operator) => [operator.id, operator]))

  if (!routeIds.length) {
    return { routes: [], error: null }
  }

  const clock = getServiceClock()
  const tripsQuery = supabase
    .from('trips')
    .select('id, route_id, service_date, departure_time, status, seat_capacity(total_seats, available_seats, reserved_seats, boarded_seats)')
    .in('route_id', routeIds)
    .in('status', ['scheduled', 'boarding', 'in_progress'])

  const [{ data: stops, error: stopsError }, { data: trips, error: tripsError }] = await Promise.all([
    supabase
      .from('stops')
      .select('id, route_id, name, sequence_number, latitude, longitude, scheduled_arrival_time')
      .in('route_id', routeIds)
      .order('sequence_number'),
    tripsQuery.eq('service_date', clock.date).order('departure_time'),
  ])

  if (stopsError || tripsError) {
    console.error('Student route details query failed', stopsError?.message, tripsError?.message)
    return { routes: [], error: 'Routes could not be loaded right now.' }
  }

  const upcomingTrips = ((trips ?? []) as TripRow[]).filter((trip) => canReserveTrip(trip, clock))
  return {
    routes: (routes as RouteRow[]).map((route) =>
      formatRouteListItem(route, (stops ?? []) as StopRow[], upcomingTrips, college, operatorById.get(route.operator_id) ?? null),
    ),
    error: null,
  }
}

export async function getStudentRoute(routeId: string) {
  const supabase = await createClient()
  const { data: userData, error: userError } = await supabase.auth.getUser()

  if (userError || !userData.user) {
    return { route: null, error: 'Your session has expired. Please sign in again.' }
  }

  const { data: student } = await supabase
    .from('students')
    .select('college_id, verification_status')
    .eq('user_id', userData.user.id)
    .maybeSingle()

  if (!student || student.verification_status !== 'verified') {
    return { route: null, error: 'Only verified students can view route details.' }
  }

  const { data: route, error: routeError } = await supabase
    .from('routes')
    .select('id, name, college_id, operator_id, origin_name, destination_name, estimated_duration_minutes, fare, geometry')
    .eq('id', routeId)
    .eq('college_id', student.college_id)
    .eq('is_emergency', false)
    .eq('status', 'active')
    .maybeSingle()

  if (routeError || !route) {
    return { route: null, error: 'This route is not available for your college.' }
  }

  const clock = getServiceClock()
  const tripsQuery = supabase
    .from('trips')
    .select('id, route_id, service_date, departure_time, status, vehicles(name, registration_number), seat_capacity(total_seats, available_seats, reserved_seats, boarded_seats)')
    .eq('route_id', routeId)
    .in('status', ['scheduled', 'boarding', 'in_progress'])

  const [{ data: stops, error: stopsError }, { data: trips, error: tripsError }, { data: college, error: collegeError }, { data: operator, error: operatorError }] = await Promise.all([
    supabase
      .from('stops')
      .select('id, route_id, name, sequence_number, latitude, longitude, scheduled_arrival_time')
      .eq('route_id', routeId)
      .order('sequence_number'),
    tripsQuery.eq('service_date', clock.date).order('departure_time'),
    supabase.from('colleges').select('name, code').eq('id', student.college_id).maybeSingle(),
    supabase.from('operators').select('name').eq('id', route.operator_id).maybeSingle(),
  ])

  if (stopsError || tripsError || collegeError || operatorError) {
    console.error('Student route detail relations query failed', stopsError?.message, tripsError?.message, collegeError?.message, operatorError?.message)
    return { route: null, error: 'This route could not be loaded right now.' }
  }

  const typedRoute = route as RouteRow
  const typedStops = (stops ?? []) as StopRow[]
  const typedTrips = ((trips ?? []) as TripRow[]).filter((trip) => canReserveTrip(trip, clock))

  return {
    route: {
      ...formatRouteListItem(typedRoute, typedStops, typedTrips, college, operator),
      collegeCode: college?.code ?? '',
      trips: typedTrips.map((trip) => {
        const vehicle = getRelation(trip.vehicles)
        const seats = getRelation(trip.seat_capacity)

        return {
          id: trip.id,
          serviceDate: trip.service_date,
          departureTime: trip.departure_time,
          status: trip.status,
          vehicleName: vehicle?.name ?? 'Assigned vehicle',
          registrationNumber: vehicle?.registration_number ?? 'Not available',
          totalSeats: seats?.total_seats ?? null,
          availableSeats: seats?.available_seats ?? null,
          reservedSeats: seats?.reserved_seats ?? null,
          boardedSeats: seats?.boarded_seats ?? null,
        }
      }),
    } satisfies RouteDetails,
    error: null,
  }
}

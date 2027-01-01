import { createClient } from './server'
import type { RouteListItem } from './routes'
import { getStudentBookings } from './bookings'
import { createRecommendationsForRequest, getRecommendationsForRequest, type Recommendation } from './recommendations'
import { getServiceClock } from '../serviceClock'
import { isLocalDataMode } from '../dataMode'

type RouteRow = {
  id: string
  name: string
  origin_name: string
  destination_name: string
  geometry: RouteListItem['geometry'] | null
}

type TripRow = {
  id: string
  route_id: string
  service_date: string
  departure_time: string
  status: string
}

type StopRow = {
  id: string
  route_id: string
  name: string
  sequence_number: number
  scheduled_arrival_time: string | null
  latitude: number | null
  longitude: number | null
}

export type MissedBusTripOption = {
  id: string
  routeName: string
  originName: string
  destinationName: string
  departureTime: string
  status: string
  stops: RouteListItem['stops']
  geometry: RouteListItem['geometry']
}

export type MissedBusRequestSummary = {
  id: string
  tripId: string
  pickupStopId: string | null
  status: string
  reason: string | null
  requestedAt: string
  recommendations: Recommendation[]
}

export async function getMissedBusOptions() {
  const supabase = await createClient()
  const { data: userData, error: userError } = await supabase.auth.getUser()

  if (userError || !userData.user) {
    return { trips: [], request: null, recommendations: [], error: 'Your session has expired. Please sign in again.' }
  }

  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('college_id, verification_status')
    .eq('user_id', userData.user.id)
    .maybeSingle()

  if (studentError || !student || student.verification_status !== 'verified') {
    return { trips: [], request: null, recommendations: [], error: 'Only verified students can create a missed-bus request.' }
  }

  const { data: routes, error: routesError } = await supabase
    .from('routes')
    .select('id, name, origin_name, destination_name, geometry')
    .eq('college_id', student.college_id)
    .eq('is_emergency', false)
    .eq('status', 'active')

  if (routesError) {
    return { trips: [], request: null, recommendations: [], error: 'Available routes could not be loaded.' }
  }

  const routeRows = (routes ?? []) as RouteRow[]
  const routeIds = routeRows.map((route) => route.id)

  const tripsQuery = routeIds.length
    ? supabase
        .from('trips')
        .select('id, route_id, service_date, departure_time, status')
        .in('route_id', routeIds)
        .in('status', ['scheduled', 'boarding', 'in_progress'])
        .order('service_date')
        .order('departure_time')
    : null

  const activeRequests = supabase
    .from('missed_bus_requests')
    .select('id, original_trip_id, pickup_stop_id, status, reason, requested_at')
    .eq('student_user_id', userData.user.id)
    .in('status', ['open', 'matching'])
    .order('requested_at', { ascending: false })
    .limit(1)

  if (!isLocalDataMode()) {
    const { error } = await supabase.rpc('expire_my_missed_requests')
    if (error) return { trips: [], request: null, recommendations: [], error: 'Could not refresh missed-bus requests.' }
  }

  const [{ data: trips, error: tripsError }, { data: requests, error: requestError }] = await Promise.all([
    tripsQuery
      ? tripsQuery.eq('service_date', getServiceClock().date)
      : Promise.resolve({ data: [], error: null }),
    activeRequests,
  ])

  if (tripsError || requestError) {
    return { trips: [], request: null, recommendations: [], error: 'Missed-bus information could not be loaded.' }
  }

  const tripRows = (trips ?? []) as TripRow[]
  const tripIds = tripRows.map((trip) => trip.id)
  const { data: stops, error: stopsError } = tripIds.length
    ? await supabase
        .from('stops')
        .select('id, route_id, name, sequence_number, scheduled_arrival_time, latitude, longitude')
        .in('route_id', [...new Set(tripRows.map((trip) => trip.route_id))])
        .order('sequence_number')
    : { data: [], error: null }

  if (stopsError) {
    return { trips: [], request: null, recommendations: [], error: 'Route stops could not be loaded.' }
  }

  const routeById = new Map(routeRows.map((route) => [route.id, route]))
  const stopsByRouteId = new Map<string, StopRow[]>()

  for (const stop of (stops ?? []) as StopRow[]) {
    const routeStops = stopsByRouteId.get(stop.route_id) ?? []
    routeStops.push(stop)
    stopsByRouteId.set(stop.route_id, routeStops)
  }

  const requestSummary = requests?.[0]
    ? {
        id: requests[0].id,
        tripId: requests[0].original_trip_id,
        pickupStopId: requests[0].pickup_stop_id,
        status: requests[0].status,
        reason: requests[0].reason,
        requestedAt: requests[0].requested_at,
      }
    : null
  let recommendationResult = requestSummary
    ? await getRecommendationsForRequest(supabase, requestSummary)
    : { recommendations: [], error: null }

  if (requestSummary && requestSummary.status === 'open' && !recommendationResult.error && !recommendationResult.recommendations.length) {
    const retryResult = await createRecommendationsForRequest(supabase, requestSummary)

    if (retryResult.error) {
      return {
        trips: [],
        request: null,
        recommendations: [],
        error: 'Recommendations could not be generated. Please refresh and try again.',
      }
    }

    recommendationResult = await getRecommendationsForRequest(supabase, requestSummary)
  }

  if (recommendationResult.error) {
    return {
      trips: [],
      request: null,
      recommendations: [],
      error: 'Recommendations could not be loaded. Please refresh and try again.',
    }
  }

  const bookingsResult = requestSummary
    ? await getStudentBookings(supabase, userData.user.id)
    : { bookings: [], error: null }

  if (bookingsResult.error) {
    return { trips: [], request: null, recommendations: [], error: 'Booking information could not be loaded.' }
  }

  const activeBookingStatuses = new Set(['requested', 'approved', 'boarded', 'waitlisted'])
  const bookingsByTripId = new Map(
    bookingsResult.bookings
      .filter((booking) => activeBookingStatuses.has(booking.status))
      .map((booking) => [booking.tripId, booking]),
  )
  const recommendationsWithBookings = recommendationResult.recommendations.map((recommendation) => ({
    ...recommendation,
    booking: recommendation.trip ? bookingsByTripId.get(recommendation.trip.id) ?? null : null,
  }))

  return {
    trips: tripRows.flatMap((trip) => {
      const route = routeById.get(trip.route_id)

      if (!route) {
        return []
      }

      return [{
        id: trip.id,
        routeName: route.name,
        originName: route.origin_name,
        destinationName: route.destination_name,
        departureTime: trip.departure_time,
        status: trip.status,
        geometry: route.geometry ?? [],
        stops: (stopsByRouteId.get(trip.route_id) ?? []).map((stop) => ({
          id: stop.id,
          name: stop.name,
          sequenceNumber: stop.sequence_number,
          scheduledArrivalTime: stop.scheduled_arrival_time,
          latitude: stop.latitude,
          longitude: stop.longitude,
        })),
      }]
    }),
    request: requestSummary
      ? { ...requestSummary, recommendations: recommendationsWithBookings }
      : null,
    recommendations: recommendationsWithBookings,
    error: null,
  }
}

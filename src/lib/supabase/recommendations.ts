import type { SupabaseClient } from '@supabase/supabase-js'

import type { BookingSummary } from './bookings'

type PublicTransportRoute = {
  id: string
  name: string
  provider_name: string
  mode: string
  fare_min: number | null
  fare_max: number | null
  service_notes: string | null
  crowd_level: string | null
  safety_notes: string | null
  transfer_count: number | null
  average_wait_minutes: number | null
}

export type Recommendation = {
  id: string
  type: string
  score: number | null
  rank: number
  reason: string
  status: string
  booking: BookingSummary | null
  trip: {
    id: string
    routeName: string
    originName: string
    destinationName: string
    departureTime: string
    status: string
    availableSeats: number | null
    totalSeats: number | null
    stops: Array<{
      id: string
      name: string
      sequenceNumber: number
    }>
  } | null
  publicTransport: {
    id: string
    name: string
    providerName: string
    mode: string
    fareMin: number | null
    fareMax: number | null
    serviceNotes: string | null
    crowdLevel: string | null
    safetyNotes: string | null
    transferCount: number | null
    averageWaitMinutes: number | null
  } | null
}

type VerifiedCandidateTrip = {
  trip_id: string
  recommendation_type: 'same_college' | 'partner_college'
  route_name: string
  origin_name: string
  destination_name: string
  departure_time: string
  trip_status: string
  available_seats: number
  total_seats: number
}

function getRelation<T>(relation: T | T[] | null) {
  return Array.isArray(relation) ? relation[0] ?? null : relation
}

function calculateScore(
  institutionPriority: number,
  routeSimilarity: number,
  pickupDistance: number,
  timeCompatibility: number,
  seatAvailability: number,
  vehicleReliability: number,
  fareFit: number,
) {
  return Number((
    0.25 * institutionPriority
    + 0.2 * routeSimilarity
    + 0.15 * pickupDistance
    + 0.15 * timeCompatibility
    + 0.1 * seatAvailability
    + 0.1 * vehicleReliability
    + 0.05 * fareFit
  ).toFixed(4))
}

export async function createRecommendationsForRequest(
  supabase: SupabaseClient,
  input: {
    requestId: string
    originalTripId: string
    collegeId: string
  },
) {
  const [candidateTripsResult, publicRoutesResult] = await Promise.all([
    supabase.rpc('get_verified_candidate_trips', { excluded_trip_id: input.originalTripId }),
    supabase
      .from('public_transport_routes')
      .select('id, name, provider_name, mode, fare_min, fare_max, service_notes, crowd_level, safety_notes, transfer_count, average_wait_minutes')
      .eq('status', 'active')
      .order('name')
      .limit(2),
  ])

  const queryError = candidateTripsResult.error ?? publicRoutesResult.error

  if (queryError) {
    return { error: queryError }
  }

  const recommendations: Array<Record<string, unknown>> = []
  const candidateTrips = (candidateTripsResult.data ?? []) as VerifiedCandidateTrip[]

  for (const candidate of candidateTrips.filter((trip) => trip.recommendation_type === 'same_college')) {
    recommendations.push({
      missed_bus_request_id: input.requestId,
      recommendation_type: 'same_college',
      trip_id: candidate.trip_id,
      score: calculateScore(1, 1, 1, 1, candidate.total_seats > 0 ? candidate.available_seats / candidate.total_seats : 0, 1, 1),
      rank: recommendations.length + 1,
      reason: `Verified same-college route with ${candidate.available_seats} available seats.`,
      status: 'available',
    })
  }

  for (const candidate of candidateTrips.filter((trip) => trip.recommendation_type === 'partner_college')) {
    recommendations.push({
      missed_bus_request_id: input.requestId,
      recommendation_type: 'partner_college',
      trip_id: candidate.trip_id,
      score: calculateScore(0.75, 0.8, 0.8, 0.8, candidate.total_seats > 0 ? candidate.available_seats / candidate.total_seats : 0, 0.8, 0.8),
      rank: recommendations.length + 1,
      reason: `Verified route inside an active partnership with ${candidate.available_seats} available seats.`,
      status: 'available',
    })
  }

  for (const route of (publicRoutesResult.data ?? []) as PublicTransportRoute[]) {
    recommendations.push({
      missed_bus_request_id: input.requestId,
      recommendation_type: 'public_transport',
      public_transport_route_id: route.id,
      score: calculateScore(0.35, 0.45, 0.6, 0.6, 1, 0.6, 0.8),
      rank: recommendations.length + 1,
      reason: `${route.provider_name} ${route.mode} fallback information is available.`,
      status: 'available',
    })
  }

  recommendations.push({
    missed_bus_request_id: input.requestId,
    recommendation_type: 'emergency_transport',
    trip_id: input.originalTripId,
    score: calculateScore(0.55, 0.5, 0.7, 0.7, 0.5, 0.7, 0.4),
    rank: recommendations.length + 1,
    reason: 'College-approved emergency transport requires admin review before confirmation.',
    status: 'available',
  })

  recommendations.push({
    missed_bus_request_id: input.requestId,
    recommendation_type: 'admin_help',
    score: calculateScore(0.2, 0.2, 0.5, 0.5, 0, 0.5, 0.5),
    rank: recommendations.length + 1,
    reason: 'Contact your college admin if no approved transport option meets your needs.',
    status: 'available',
  })

  const { error } = await supabase.from('alternative_recommendations').insert(recommendations)

  if (error) {
    return { error }
  }

  await supabase
    .from('missed_bus_requests')
    .update({ status: 'matching' })
    .eq('id', input.requestId)

  return { error: null }
}

export async function getRecommendationsForRequest(
  supabase: SupabaseClient,
  requestId: string,
) {
  const { data, error } = await supabase
    .from('alternative_recommendations')
    .select('id, recommendation_type, score, rank, reason, status, trip_id, public_transport_route_id, trips(id, departure_time, status, routes(id, name, origin_name, destination_name), seat_capacity(total_seats, available_seats)), public_transport_routes(id, name, provider_name, mode, fare_min, fare_max, service_notes, crowd_level, safety_notes, transfer_count, average_wait_minutes)')
    .eq('missed_bus_request_id', requestId)
    .order('rank')

  if (error) {
    return { recommendations: [], error }
  }

  const routeIds = (data ?? [])
    .map((recommendation) => {
      const trip = getRelation(recommendation.trips)
      const route = trip ? getRelation(trip.routes) : null
      return route?.id ?? null
    })
    .filter((routeId): routeId is string => Boolean(routeId))

  const { data: stopRows, error: stopsError } = routeIds.length
    ? await supabase
        .from('stops')
        .select('id, route_id, name, sequence_number')
        .in('route_id', [...new Set(routeIds)])
        .order('sequence_number')
    : { data: [], error: null }

  if (stopsError) {
    return { recommendations: [], error: stopsError }
  }

  const recommendationIds = (data ?? []).map((recommendation) => recommendation.id)
  const { data: approvals } = recommendationIds.length
    ? await supabase.from('approvals').select('entity_id, status, notes').eq('entity_type', 'emergency_transport').in('entity_id', recommendationIds).order('requested_at', { ascending: false })
    : { data: [] }
  const approvalByRecommendationId = new Map((approvals ?? []).map((approval) => [approval.entity_id, approval]))

  const stopsByRouteId = new Map<string, Array<{ id: string; name: string; sequence_number: number }>>()

  for (const stop of stopRows ?? []) {
    const routeStops = stopsByRouteId.get(stop.route_id) ?? []
    routeStops.push(stop)
    stopsByRouteId.set(stop.route_id, routeStops)
  }

  return {
    recommendations: (data ?? []).map((recommendation) => {
      const trip = getRelation(recommendation.trips)
      const route = trip ? getRelation(trip.routes) : null
      const seats = trip ? getRelation(trip.seat_capacity) : null
      const stops = route ? stopsByRouteId.get(route.id) ?? [] : []
      const publicTransport = getRelation(recommendation.public_transport_routes)

      const approval = approvalByRecommendationId.get(recommendation.id)
      return {
        id: recommendation.id,
        type: recommendation.recommendation_type,
        score: recommendation.score,
        rank: recommendation.rank,
        reason: recommendation.reason,
        status: approval?.status === 'approved' || approval?.status === 'rejected' ? approval.status : recommendation.status,
        booking: null,
        trip: trip && route ? {
          id: trip.id,
          routeName: route.name,
          originName: route.origin_name,
          destinationName: route.destination_name,
          departureTime: trip.departure_time,
          status: trip.status,
          availableSeats: seats?.available_seats ?? null,
          totalSeats: seats?.total_seats ?? null,
          stops: stops.map((stop) => ({
            id: stop.id,
            name: stop.name,
            sequenceNumber: stop.sequence_number,
          })),
        } : null,
        publicTransport: publicTransport ? {
          id: publicTransport.id,
          name: publicTransport.name,
          providerName: publicTransport.provider_name,
          mode: publicTransport.mode,
          fareMin: publicTransport.fare_min,
          fareMax: publicTransport.fare_max,
          serviceNotes: publicTransport.service_notes,
          crowdLevel: publicTransport.crowd_level,
          safetyNotes: publicTransport.safety_notes,
          transferCount: publicTransport.transfer_count,
          averageWaitMinutes: publicTransport.average_wait_minutes,
        } : null,
      } satisfies Recommendation
    }),
    error: null,
  }
}

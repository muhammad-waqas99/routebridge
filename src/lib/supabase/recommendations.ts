import type { SupabaseClient } from '@supabase/supabase-js'

type CandidateTrip = {
  id: string
  departure_time: string
  status: string
  routes: {
    id: string
    name: string
    origin_name: string
    destination_name: string
    college_id: string
  } | {
    id: string
    name: string
    origin_name: string
    destination_name: string
    college_id: string
  }[] | null
  seat_capacity: {
    total_seats: number
    available_seats: number
  } | {
    total_seats: number
    available_seats: number
  }[] | null
}

type PublicTransportRoute = {
  id: string
  name: string
  provider_name: string
  mode: string
  fare_min: number | null
  fare_max: number | null
}

export type Recommendation = {
  id: string
  type: string
  score: number | null
  rank: number
  reason: string
  status: string
  trip: {
    id: string
    routeName: string
    originName: string
    destinationName: string
    departureTime: string
    status: string
    availableSeats: number | null
  } | null
  publicTransport: {
    id: string
    name: string
    providerName: string
    mode: string
    fareMin: number | null
    fareMax: number | null
  } | null
}

function getRelation<T>(relation: T | T[] | null) {
  return Array.isArray(relation) ? relation[0] ?? null : relation
}

function getToday() {
  return new Date().toISOString().slice(0, 10)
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

function getCandidateTripValues(trip: CandidateTrip) {
  const route = getRelation(trip.routes)
  const seats = getRelation(trip.seat_capacity)

  if (!route) {
    return null
  }

  return {
    tripId: trip.id,
    routeName: route.name,
    originName: route.origin_name,
    destinationName: route.destination_name,
    departureTime: trip.departure_time,
    status: trip.status,
    availableSeats: seats?.available_seats ?? null,
    seatRatio: seats && seats.total_seats > 0 ? seats.available_seats / seats.total_seats : 0,
  }
}

export async function createRecommendationsForRequest(
  supabase: SupabaseClient,
  input: {
    requestId: string
    originalTripId: string
    collegeId: string
  },
) {
  const activeStatuses = ['scheduled', 'boarding', 'in_progress']
  const [sameCollegeResult, partnershipsResult, publicRoutesResult] = await Promise.all([
    supabase
      .from('trips')
      .select('id, departure_time, status, routes!inner(id, name, origin_name, destination_name, college_id), seat_capacity(total_seats, available_seats)')
      .neq('id', input.originalTripId)
      .eq('service_date', getToday())
      .in('status', activeStatuses)
      .eq('routes.college_id', input.collegeId)
      .eq('routes.status', 'active')
      .order('departure_time')
      .limit(3),
    supabase
      .from('college_partnerships')
      .select('partner_college_id')
      .eq('source_college_id', input.collegeId)
      .eq('status', 'active'),
    supabase
      .from('public_transport_routes')
      .select('id, name, provider_name, mode, fare_min, fare_max')
      .eq('status', 'active')
      .order('name')
      .limit(2),
  ])

  const queryError = sameCollegeResult.error ?? partnershipsResult.error ?? publicRoutesResult.error

  if (queryError) {
    return { error: queryError }
  }

  const recommendations: Array<Record<string, unknown>> = []
  const sameCollegeCandidates = ((sameCollegeResult.data ?? []) as CandidateTrip[])
    .map(getCandidateTripValues)
    .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null && candidate.availableSeats !== null && candidate.availableSeats > 0)

  for (const candidate of sameCollegeCandidates) {
    recommendations.push({
      missed_bus_request_id: input.requestId,
      recommendation_type: 'same_college',
      trip_id: candidate.tripId,
      score: calculateScore(1, 1, 1, 1, candidate.seatRatio, 1, 1),
      rank: recommendations.length + 1,
      reason: `Same-college route with ${candidate.availableSeats ?? 'unknown'} available seats.`,
      status: 'available',
    })
  }

  const partnerCollegeIds = (partnershipsResult.data ?? []).map((partnership) => partnership.partner_college_id)

  if (partnerCollegeIds.length) {
    const { data: partnerTrips, error: partnerTripsError } = await supabase
      .from('trips')
      .select('id, departure_time, status, routes!inner(id, name, origin_name, destination_name, college_id), seat_capacity(total_seats, available_seats)')
      .eq('service_date', getToday())
      .in('status', activeStatuses)
      .in('routes.college_id', partnerCollegeIds)
      .eq('routes.status', 'active')
      .order('departure_time')
      .limit(3)

    if (partnerTripsError) {
      return { error: partnerTripsError }
    }

    for (const candidate of ((partnerTrips ?? []) as CandidateTrip[])
      .map(getCandidateTripValues)
      .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null && candidate.availableSeats !== null && candidate.availableSeats > 0)) {
      recommendations.push({
        missed_bus_request_id: input.requestId,
        recommendation_type: 'partner_college',
        trip_id: candidate.tripId,
        score: calculateScore(0.75, 0.8, 0.8, 0.8, candidate.seatRatio, 0.8, 0.8),
        rank: recommendations.length + 1,
        reason: `Approved partner-college route with ${candidate.availableSeats ?? 'unknown'} available seats.`,
        status: 'available',
      })
    }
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
    .select('id, recommendation_type, score, rank, reason, status, trip_id, public_transport_route_id, trips(id, departure_time, status, routes(name, origin_name, destination_name), seat_capacity(available_seats)), public_transport_routes(id, name, provider_name, mode, fare_min, fare_max)')
    .eq('missed_bus_request_id', requestId)
    .order('rank')

  if (error) {
    return { recommendations: [], error }
  }

  return {
    recommendations: (data ?? []).map((recommendation) => {
      const trip = getRelation(recommendation.trips)
      const route = trip ? getRelation(trip.routes) : null
      const seats = trip ? getRelation(trip.seat_capacity) : null
      const publicTransport = getRelation(recommendation.public_transport_routes)

      return {
        id: recommendation.id,
        type: recommendation.recommendation_type,
        score: recommendation.score,
        rank: recommendation.rank,
        reason: recommendation.reason,
        status: recommendation.status,
        trip: trip && route ? {
          id: trip.id,
          routeName: route.name,
          originName: route.origin_name,
          destinationName: route.destination_name,
          departureTime: trip.departure_time,
          status: trip.status,
          availableSeats: seats?.available_seats ?? null,
        } : null,
        publicTransport: publicTransport ? {
          id: publicTransport.id,
          name: publicTransport.name,
          providerName: publicTransport.provider_name,
          mode: publicTransport.mode,
          fareMin: publicTransport.fare_min,
          fareMax: publicTransport.fare_max,
        } : null,
      } satisfies Recommendation
    }),
    error: null,
  }
}

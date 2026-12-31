import type { SupabaseClient } from '@supabase/supabase-js'

import type { BookingSummary } from './bookings'
import { getServiceClock } from '../serviceClock'
import { rankShuttles, type Candidate, type Pickup } from '../transportRanking'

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

type RequestContext = {
  id: string
  tripId: string
  pickupStopId: string | null
}

function getRelation<T>(relation: T | T[] | null) {
  return Array.isArray(relation) ? relation[0] ?? null : relation
}

async function getRankedShuttles(supabase: SupabaseClient, request: RequestContext) {
  const candidates = await supabase.rpc('get_verified_candidate_trips', { excluded_trip_id: request.tripId })
  if (candidates.error) return { error: candidates.error, ranked: [] }
  const options = (candidates.data ?? []) as Candidate[]
  const { data: trips, error } = await supabase.from('trips')
    .select('id, route_id, routes(destination_name)')
    .in('id', [request.tripId, ...options.map((trip) => trip.trip_id)])
  if (error) return { error, ranked: [] }
  const original = trips.find((trip) => trip.id === request.tripId)
  const destination = getRelation(original?.routes)?.destination_name
  if (!original || !destination) return { error: { message: 'Original route unavailable.' }, ranked: [] }

  const stops = await supabase.from('stops')
    .select('id, name, route_id, sequence_number, latitude, longitude')
    .in('route_id', [...new Set(trips.map((trip) => trip.route_id))])
    .order('sequence_number')
  if (stops.error) return { error: stops.error, ranked: [] }
  const byTrip = new Map<string, Pickup[]>()
  for (const trip of trips) {
    byTrip.set(trip.id, stops.data.filter((stop) => stop.route_id === trip.route_id))
  }
  const pickup = stops.data.find((stop) => stop.route_id === original.route_id && stop.id === request.pickupStopId) ?? null
  const ranked = rankShuttles(options, byTrip, { id: original.id, destination, pickup }, getServiceClock().time)
  return { ranked, error: null }
}

export async function createRecommendationsForRequest(supabase: SupabaseClient, input: RequestContext) {
  const [candidateTripsResult, publicRoutesResult] = await Promise.all([
    getRankedShuttles(supabase, input),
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
  for (const { trip: candidate, reason } of candidateTripsResult.ranked) {
    recommendations.push({
      missed_bus_request_id: input.id,
      recommendation_type: candidate.recommendation_type,
      trip_id: candidate.trip_id,
      score: null,
      rank: recommendations.length + 1,
      reason,
      status: 'available',
    })
  }

  for (const route of (publicRoutesResult.data ?? []) as PublicTransportRoute[]) {
    recommendations.push({
      missed_bus_request_id: input.id,
      recommendation_type: 'public_transport',
      public_transport_route_id: route.id,
      score: null,
      rank: recommendations.length + 1,
      reason: `${route.provider_name} ${route.mode} fallback information is available.`,
      status: 'available',
    })
  }

  recommendations.push({
    missed_bus_request_id: input.id,
    recommendation_type: 'admin_help',
    score: null,
    rank: recommendations.length + 1,
    reason: 'Contact your college admin if no approved transport option meets your needs.',
    status: 'available',
  })

  const { error } = await supabase.from('alternative_recommendations').insert(recommendations)

  if (error) {
    return { error }
  }

  const { error: updateError } = await supabase
    .from('missed_bus_requests')
    .update({ status: 'matching' })
    .eq('id', input.id)

  return { error: updateError }
}

export async function getRecommendationsForRequest(
  supabase: SupabaseClient,
  request: RequestContext,
) {
  const { data, error } = await supabase
    .from('alternative_recommendations')
    .select('id, recommendation_type, score, rank, reason, status, trip_id, public_transport_route_id, trips(id, service_date, departure_time, status, routes(id, name, origin_name, destination_name), seat_capacity(total_seats, available_seats)), public_transport_routes(id, name, provider_name, mode, fare_min, fare_max, service_notes, crowd_level, safety_notes, transfer_count, average_wait_minutes)')
    .eq('missed_bus_request_id', request.id)
    .order('rank')

  if (error) {
    return { recommendations: [], error }
  }

  const { ranked, error: rankingError } = await getRankedShuttles(supabase, request)
  if (rankingError) return { recommendations: [], error: rankingError }
  const matches = new Map(ranked.map((match) => [match.trip.trip_id, match]))

  const recommendationIds = (data ?? []).map((recommendation) => recommendation.id)
  const { data: approvals } = recommendationIds.length
    ? await supabase.from('approvals').select('entity_id, status, notes').eq('entity_type', 'emergency_transport').in('entity_id', recommendationIds).order('requested_at', { ascending: false })
    : { data: [] }
  const approvalByRecommendationId = new Map([...(approvals ?? [])].reverse().map((approval) => [approval.entity_id, approval]))

  return {
    recommendations: (data ?? []).map((recommendation) => {
      const trip = getRelation(recommendation.trips)
      const route = trip ? getRelation(trip.routes) : null
      const seats = trip ? getRelation(trip.seat_capacity) : null
      const match = matches.get(recommendation.trip_id)
      const publicTransport = getRelation(recommendation.public_transport_routes)

      const approval = approvalByRecommendationId.get(recommendation.id)
      const unavailable = recommendation.trip_id && !match
      return {
        id: recommendation.id,
        type: recommendation.recommendation_type,
        score: recommendation.score,
        rank: recommendation.rank,
        reason: match?.reason ?? recommendation.reason,
        status: approval?.status ?? (unavailable ? 'unavailable' : recommendation.status),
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
          stops: (match?.pickups ?? []).map((stop) => ({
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

import type { SupabaseClient } from '@supabase/supabase-js'
import { relation, type NotificationItem } from '@/lib/supabase/operations'
import type { Student } from './records'

type Route = { name: string; origin_name: string; destination_name: string }
type Capacity = { total_seats: number; reserved_seats: number }

export async function pendingEmergencyIds(db: SupabaseClient, notices: NotificationItem[]) {
  const ids = notices.flatMap(({ type, data }) =>
    type.includes('emergency') && typeof data.approvalId === 'string' ? [data.approvalId] : [])
  if (!ids.length) return new Set<string>()
  const { data, error } = await db.from('approvals').select('id').in('id', ids)
    .eq('entity_type', 'emergency_transport').eq('status', 'pending')
  if (error) return null
  return new Set(data.map((item) => String(item.id)))
}

export async function getEmergencyRequests(db: SupabaseClient, students: Student[] | null) {
  if (!students) return null
  if (!students.length) return []
  const directory = new Map(students.map((student) => [student.id, student]))
  const { data, error } = await db.from('approvals').select('id, requested_by, entity_id')
    .eq('entity_type', 'emergency_transport').eq('status', 'pending').order('requested_at')
  if (error) return null
  const approvals = data.filter((row) => directory.has(row.requested_by))
  if (!approvals.length) return []
  const unique = new Map(approvals.map((row) => [row.requested_by + ':' + row.entity_id, row]))
  const offers = await db.from('alternative_recommendations')
    .select('id, missed_bus_request_id, trip_id').in('id', approvals.map((row) => row.entity_id))
  if (offers.error || !offers.data.length) return null
  const [requests, trips] = await Promise.all([
    db.from('missed_bus_requests').select('id, original_trip_id, pickup_stop_id, reason')
      .in('id', offers.data.map((row) => row.missed_bus_request_id)),
    db.from('trips').select(`
      id, service_date, departure_time, routes(name, origin_name, destination_name),
      vehicles(name), seat_capacity(total_seats, reserved_seats)
    `).in('id', offers.data.map((row) => row.trip_id)),
  ])
  if (requests.error || trips.error) return null
  const stopIds = requests.data.flatMap((row) => row.pickup_stop_id ? [row.pickup_stop_id] : [])
  const stops = stopIds.length ? await db.from('stops').select('id, name').in('id', stopIds) : { data: [], error: null }
  if (stops.error) return null
  const stopNames = new Map(stops.data.map((row) => [row.id, row.name]))
  const offerById = new Map(offers.data.map((row) => [row.id, row]))
  const requestById = new Map(requests.data.map((row) => [row.id, row]))
  const tripById = new Map(trips.data.map((row) => [row.id, row]))

  return [...unique.values()].map((approval) => {
    const offer = offerById.get(approval.entity_id)
    const request = requestById.get(offer?.missed_bus_request_id)
    const trip = tripById.get(offer?.trip_id)
    const route = relation<Route>(trip?.routes ?? null)
    const seats = relation<Capacity>(trip?.seat_capacity ?? null)
    return {
      id: String(approval.id), student: directory.get(approval.requested_by), request, trip, route,
      vehicle: relation<{ name: string }>(trip?.vehicles ?? null),
      pickupStopName: trip && request && trip.id === request.original_trip_id
        ? stopNames.get(request.pickup_stop_id) : route?.origin_name,
      totalSeats: seats?.total_seats ?? 0, reservedSeats: seats?.reserved_seats ?? 0,
    }
  })
}

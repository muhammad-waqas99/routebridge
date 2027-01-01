import type { createClient } from '@/lib/supabase/server'
import type { RouteDetails } from '@/lib/supabase/routes'

export type PublicStop = RouteDetails['stops'][number] & { walk: number | null }

export type PublicService = {
  id: string
  name: string
  provider: string
  mode: string
  status: string
  fareMin: number | null
  fareMax: number | null
  transfers: number
  wait: number
  crowd: string
  serviceNotes: string
  safetyNotes: string
  geometry: [number, number][]
  stops: PublicStop[]
}

function coordinates(value: unknown): [number, number][] {
  if (!Array.isArray(value)) return []
  return value.filter((point): point is [number, number] =>
    Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
    Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180)
}

export async function getPublicServices(db: Awaited<ReturnType<typeof createClient>>, activeOnly = false): Promise<PublicService[] | null> {
  const query = db.from('public_transport_routes').select(
    'id, name, provider_name, mode, fare_min, fare_max, status, service_notes, crowd_level, safety_notes, transfer_count, average_wait_minutes, geometry',
  )
  const [services, stops] = await Promise.all([
    (activeOnly ? query.eq('status', 'active') : query).order('name'),
    db.from('public_transport_stops').select(
      'id, route_id, name, sequence_number, estimated_arrival_time, walking_distance_minutes, latitude, longitude',
    ).order('sequence_number'),
  ])
  if (services.error || stops.error) return null
  const schedules = new Map<string, PublicStop[]>()
  for (const stop of stops.data ?? []) {
    const rows = schedules.get(stop.route_id) ?? []
    rows.push({
      id: stop.id, name: stop.name, sequenceNumber: stop.sequence_number,
      latitude: stop.latitude ?? null, longitude: stop.longitude ?? null,
      scheduledArrivalTime: stop.estimated_arrival_time ?? null, walk: stop.walking_distance_minutes ?? null,
    })
    schedules.set(stop.route_id, rows)
  }
  return (services.data ?? []).map((route) => ({
    id: route.id, name: route.name, provider: route.provider_name, mode: route.mode, status: route.status,
    fareMin: route.fare_min, fareMax: route.fare_max, transfers: route.transfer_count, wait: route.average_wait_minutes,
    crowd: route.crowd_level, serviceNotes: route.service_notes ?? '', safetyNotes: route.safety_notes ?? '',
    geometry: coordinates(route.geometry),
    stops: (schedules.get(route.id) ?? []).sort((a, b) => a.sequenceNumber - b.sequenceNumber),
  }))
}

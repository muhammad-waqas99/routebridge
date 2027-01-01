import type { SupabaseClient } from '@supabase/supabase-js'
import { getDriverManifest, getDriverTrips, type DriverManifestEntry, type DriverTrip } from '@/lib/supabase/bookings'

export interface Assignment extends DriverTrip {
  stops: { id: string; name: string; time: string | null }[]
  passengers: DriverManifestEntry[]
  manifestFailed: boolean
  progressFailed: boolean
  percent: number
  delay: number
  stopId: string
}

export function isRunning(trip: DriverTrip) {
  return trip.status === 'boarding' || trip.status === 'in_progress'
}

export async function getAssignments(db: SupabaseClient, today: string) {
  const { trips, error } = await getDriverTrips(db)
  if (error || !trips.length) return { trips: [], failed: Boolean(error), partial: false }

  const ids = trips.map((trip) => trip.tripId)
  const [progress, routes, manifests] = await Promise.all([
    db.from('trip_progress').select('trip_id, current_stop_id, progress_percent, delay_minutes').in('trip_id', ids),
    db.from('trips').select('id, route_id').in('id', ids),
    Promise.all(trips.map((trip) => getDriverManifest(db, trip.tripId))),
  ])
  const routeMap = new Map(routes.data?.map((row) => [row.id, row.route_id]))
  const routeIds = [...new Set(routeMap.values())]
  const stops = routeIds.length ? await db.from('stops')
    .select('id, route_id, name, sequence_number, scheduled_arrival_time')
    .in('route_id', routeIds).order('sequence_number') : { data: [], error: null }
  const updates = new Map(progress.data?.map((row) => [row.trip_id, row]))
  const assignments = trips.map((trip, index): Assignment => {
    const saved = updates.get(trip.tripId)
    const routeId = routeMap.get(trip.tripId)
    return {
      ...trip,
      passengers: manifests[index].manifest,
      manifestFailed: Boolean(manifests[index].error),
      progressFailed: Boolean(progress.error || routes.error || stops.error),
      percent: saved?.progress_percent ?? 0,
      delay: saved?.delay_minutes ?? 0,
      stopId: saved?.current_stop_id ?? '',
      stops: (stops.data ?? []).filter((stop) => stop.route_id === routeId)
        .map((stop) => ({ id: stop.id, name: stop.name, time: stop.scheduled_arrival_time })),
    }
  })
  assignments.sort((a, b) => {
    if (a.serviceDate === b.serviceDate) return a.departureTime.localeCompare(b.departureTime)
    if (a.serviceDate < today && b.serviceDate < today) return b.serviceDate.localeCompare(a.serviceDate)
    if (a.serviceDate < today) return 1
    if (b.serviceDate < today) return -1
    return a.serviceDate.localeCompare(b.serviceDate)
  })
  return {
    trips: assignments,
    failed: false,
    partial: assignments.some((trip) => trip.manifestFailed || trip.progressFailed),
  }
}

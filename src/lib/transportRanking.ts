type Coordinates = {
  latitude: number | null
  longitude: number | null
}

export type Pickup = Coordinates & {
  id: string
  name: string
  sequence_number: number
}

export type Candidate = {
  trip_id: string
  recommendation_type: 'same_college' | 'partner_college' | 'emergency_transport'
  destination_name: string
  departure_time: string
  trip_status: string
  available_seats: number
}

const priority = { same_college: 0, partner_college: 1, emergency_transport: 2 }

function minutes(time: string) {
  const [hours, mins] = time.split(':').map(Number)
  return hours * 60 + mins
}

function distanceMeters(from: Coordinates, to: Coordinates) {
  if (from.latitude == null || from.longitude == null || to.latitude == null || to.longitude == null) return null
  const radians = Math.PI / 180
  const north = (to.latitude - from.latitude) * radians
  const east = (to.longitude - from.longitude) * radians * Math.cos((to.latitude + from.latitude) * radians / 2)
  return Math.round(6371000 * Math.hypot(north, east))
}

export function rankShuttles(
  candidates: Candidate[],
  stopsByTrip: Map<string, Pickup[]>,
  original: { id: string; destination: string; pickup: Coordinates | null },
  time: string,
) {
  const destination = original.destination.trim().toLowerCase()
  return candidates.flatMap((trip) => {
    const remaining = minutes(trip.departure_time) - minutes(time)
    if (trip.trip_id === original.id || trip.available_seats <= 0 || !(remaining > 0)
      || !['scheduled', 'boarding'].includes(trip.trip_status)
      || !destination || trip.destination_name.trim().toLowerCase() !== destination) return []

    const stops = stopsByTrip.get(trip.trip_id) ?? []
    const pickups = stops.slice(0, -1)
      .filter((stop) => trip.recommendation_type !== 'emergency_transport' || stop.sequence_number === 1)
      .map((stop) => ({ stop, distance: original.pickup ? distanceMeters(original.pickup, stop) : null }))
      .filter(({ distance }) => distance === null || Math.ceil(distance / 70) + 2 <= remaining)
      .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || a.stop.sequence_number - b.stop.sequence_number)
    if (!pickups.length) return []

    const { stop, distance } = pickups[0]
    const detail = distance === null
      ? 'Distance unknown. Check the pickup before requesting.'
      : distance < 30 ? 'Near your reported stop.' : `About ${Math.round(distance / 10) * 10} m straight-line distance from your reported stop. Check the walking route.`
    const approval = trip.recommendation_type === 'emergency_transport' ? 'Admin approval required. ' : ''
    return [{ trip, distance, reason: `${approval}Pickup at ${stop.name}. ${detail}`, pickups: pickups.map((item) => item.stop) }]
  }).sort((a, b) => priority[a.trip.recommendation_type] - priority[b.trip.recommendation_type]
    || (a.distance ?? Infinity) - (b.distance ?? Infinity)
    || a.trip.departure_time.localeCompare(b.trip.departure_time)
    || b.trip.available_seats - a.trip.available_seats
    || a.trip.trip_id.localeCompare(b.trip.trip_id))
}

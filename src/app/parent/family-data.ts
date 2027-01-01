import type { SupabaseClient } from '@supabase/supabase-js'

import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'

export interface Journey {
  id: string
  code: string
  status: string
  route: string
  origin: string
  destination: string
  pickup: string
  pickupId: string
  departure: string
  date: string
  boardedAt: string | null
  tripStatus: string
  progress: number | null
  delay: number | null
  lastStop: string | null
  stops: { id: string; name: string; time: string }[]
  replacement: boolean
}

export interface Activity {
  id: string
  title: string
  subtitle: string
  status: string
  details: [string, string][]
  bookingId?: string
}

interface Trip {
  id: string
  route_id: string
  service_date: string
  departure_time: string
  status: string
  routes: Route | Route[] | null
}

interface Route {
  name: string
  origin_name: string
  destination_name: string
}

function first<T>(value: T | T[] | null) {
  return Array.isArray(value) ? value[0] : value
}

function humanize(status: string) {
  return status.replaceAll('_', ' ')
}

export async function getFamilyData(db: SupabaseClient, parentId: string) {
  const { data: link, error } = await db.from('parents').select('student_user_id, relationship')
    .eq('user_id', parentId).maybeSingle()
  if (error || !link?.student_user_id) return null

  const id = link.student_user_id
  const [studentResult, bookingResult, requestResult] = await Promise.all([
    db.from('students').select('student_number, verification_status, colleges(name), users(full_name, email)')
      .eq('user_id', id).maybeSingle(),
    db.from('bookings').select('id, booking_code, trip_id, status, pickup_stop_id, requested_at, boarded_at, rejection_reason')
      .eq('student_user_id', id).order('requested_at', { ascending: false }).limit(20),
    db.from('missed_bus_requests').select('id, original_trip_id, pickup_stop_id, status, reason, requested_at, created_at, resolved_booking_id')
      .eq('student_user_id', id).order('requested_at', { ascending: false }).limit(10),
  ])
  const student = studentResult.data
  if (!student) return null
  const user = first(student.users)
  const bookings = bookingResult.data ?? []
  const requests = requestResult.data ?? []
  const bookingIds = bookings.map((row) => row.id)
  const bookedTrips = bookings.map((row) => row.trip_id)
  const tripIds = [...new Set([...bookedTrips, ...requests.map((row) => row.original_trip_id)])]
  const incidentFields = 'id, booking_id, trip_id, incident_type, severity, description, status, created_at'
  const empty = { data: [], error: null }
  const [tripResult, progressResult, tripReports, bookingReports] = await Promise.all([
    tripIds.length ? db.from('trips').select('id, route_id, service_date, departure_time, status, routes(name, origin_name, destination_name)')
      .in('id', tripIds) : empty,
    bookedTrips.length ? db.from('trip_progress').select('trip_id, current_stop_id, progress_percent, delay_minutes')
      .in('trip_id', bookedTrips) : empty,
    bookedTrips.length ? db.from('incidents').select(incidentFields).in('trip_id', bookedTrips) : empty,
    bookingIds.length ? db.from('incidents').select(incidentFields).in('booking_id', bookingIds) : empty,
  ])
  const trips = new Map<string, Trip>((tripResult.data ?? []).map((row) => [row.id, row]))
  const routeIds = [...new Set([...trips.values()].map((trip) => trip.route_id))]
  const stopResult = routeIds.length ? await db.from('stops')
    .select('id, route_id, name, scheduled_arrival_time, sequence_number')
    .in('route_id', routeIds).order('sequence_number') : empty
  const stops = stopResult.data ?? []
  const stopName = (stopId: string) => stops.find((stop) => stop.id === stopId)?.name
  const journeys = bookings.map((booking): Journey => {
    const trip = trips.get(booking.trip_id)
    const route = first(trip?.routes ?? null)
    const progress = progressResult.data?.find((row) => row.trip_id === booking.trip_id)
    return {
      id: booking.id,
      code: booking.booking_code,
      status: booking.status,
      route: route?.name ?? 'Route unavailable',
      origin: route?.origin_name ?? 'Origin unavailable',
      destination: route?.destination_name ?? 'Destination unavailable',
      pickup: stopName(booking.pickup_stop_id) ?? 'Pickup unavailable',
      pickupId: booking.pickup_stop_id,
      date: trip?.service_date ?? '',
      boardedAt: booking.boarded_at ? formatDateTime(booking.boarded_at) : null,
      departure: formatTime(trip?.departure_time),
      tripStatus: trip?.status ?? 'unavailable',
      progress: progress?.progress_percent ?? null,
      delay: progress?.delay_minutes ?? null,
      lastStop: progress?.current_stop_id ? stopName(progress.current_stop_id) ?? null : null,
      stops: stops.filter((stop) => stop.route_id === trip?.route_id).map((stop) => ({
        id: stop.id, name: stop.name, time: formatTime(stop.scheduled_arrival_time),
      })),
      replacement: requests.some((request) => request.resolved_booking_id === booking.id),
    }
  })

  const history = journeys.map((journey, index): Activity => {
    const booking = bookings[index]
    const details: Activity['details'] = [
      ['Pickup', journey.pickup],
      ['Destination', journey.destination],
      ['Departure', journey.departure],
      ['Trip status', humanize(journey.tripStatus)],
      ['Requested', formatDateTime(booking.requested_at)],
    ]
    if (journey.boardedAt) details.push(['Boarded', journey.boardedAt])
    if (booking.rejection_reason) details.push(['Reason', booking.rejection_reason])
    return {
      id: journey.id, title: journey.route, status: journey.status, bookingId: journey.id,
      subtitle: [journey.code, formatDate(journey.date || null), journey.replacement && 'Replacement'].filter(Boolean).join(' · '),
      details,
    }
  })

  const misses = requests.map((request): Activity => {
    const trip = trips.get(request.original_trip_id)
    const route = first(trip?.routes ?? null)
    const replacement = journeys.find((journey) => journey.id === request.resolved_booking_id)
    const details: Activity['details'] = [
      ['Route', route ? route.origin_name + ' → ' + route.destination_name : 'Unavailable'],
      ['Pickup', stopName(request.pickup_stop_id) ?? 'Stop unavailable'],
      ['Scheduled', formatDate(trip?.service_date) + ' · ' + formatTime(trip?.departure_time)],
      ['Reason', request.reason || 'No reason provided'],
    ]
    if (replacement) details.push(['Replacement', replacement.code + ' · ' + humanize(replacement.status)])
    return {
      id: request.id, title: route?.name ?? 'Missed bus', status: request.status,
      subtitle: formatDateTime(request.requested_at ?? request.created_at), details, bookingId: replacement?.id,
    }
  })

  const reports = [...(tripReports.data ?? []), ...(bookingReports.data ?? [])]
    .filter((report) => !report.booking_id || bookingIds.includes(report.booking_id))
  const incidents = [...new Map(reports.map((report) => [report.id, report])).values()]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((report): Activity => {
      const booking = bookings.find((row) => report.booking_id ? row.id === report.booking_id : row.trip_id === report.trip_id)
      const journey = journeys.find((row) => row.id === booking?.id)
      return {
        id: report.id, title: humanize(report.incident_type), status: report.status, bookingId: journey?.id,
        subtitle: report.severity + ' · ' + formatDateTime(report.created_at),
        details: [['Route', journey?.route ?? 'Unavailable'], ['Report', report.description]],
      }
    })

  return {
    student: {
      name: user?.full_name ?? 'Student name unavailable',
      email: user?.email ?? 'Email unavailable',
      number: student.student_number,
      college: first(student.colleges)?.name ?? 'College unavailable',
      verification: student.verification_status,
      relationship: link.relationship ?? 'Guardian',
    },
    journeys,
    groups: [
      { label: 'Bookings', items: history },
      { label: 'Missed buses', items: misses },
      { label: 'Incidents', items: incidents },
    ],
    partial: [bookingResult, requestResult, tripResult, progressResult, stopResult, tripReports, bookingReports]
      .some((result) => result.error),
  }
}

export type FamilyData = NonNullable<Awaited<ReturnType<typeof getFamilyData>>>

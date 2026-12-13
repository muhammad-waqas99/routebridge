import type { SupabaseClient } from '@supabase/supabase-js'

export type BookingSummary = {
  id: string
  bookingCode: string
  tripId: string
  pickupStopId: string
  status: string
  rejectionReason: string | null
  requestedAt: string
}

type BookingRow = {
  id: string
  booking_code: string
  trip_id: string
  pickup_stop_id: string
  status: string
  rejection_reason: string | null
  requested_at: string
}

export type RequestBookingResult = {
  result_type: 'booking' | 'approval'
  booking_id: string | null
  booking_code: string | null
  booking_status: string | null
  approval_id: string | null
}

export type BookingRequest = {
  bookingId: string
  bookingCode: string
  studentName: string
  studentEmail: string | null
  studentNumber: string
  tripId: string
  routeName: string
  originName: string
  destinationName: string
  pickupStopName: string
  departureTime: string
  status: string
  requestedAt: string
  totalSeats: number
  reservedSeats: number
  availableSeats: number
}

export type DriverTrip = {
  tripId: string
  routeName: string
  originName: string
  destinationName: string
  vehicleName: string
  registrationNumber: string
  serviceDate: string
  departureTime: string
  status: string
  startedAt: string | null
  completedAt: string | null
}

export type DriverManifestEntry = {
  bookingId: string
  bookingCode: string
  studentName: string
  studentNumber: string
  pickupStopName: string
  dropoffStopName: string | null
  status: string
}

export async function getStudentBookings(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('bookings')
    .select('id, booking_code, trip_id, pickup_stop_id, status, rejection_reason, requested_at')
    .eq('student_user_id', userId)
    .order('requested_at', { ascending: false })
    .limit(10)

  return {
    bookings: ((data ?? []) as BookingRow[]).map((booking) => ({
      id: booking.id,
      bookingCode: booking.booking_code,
      tripId: booking.trip_id,
      pickupStopId: booking.pickup_stop_id,
      status: booking.status,
      rejectionReason: booking.rejection_reason,
      requestedAt: booking.requested_at,
    } satisfies BookingSummary)),
    error,
  }
}

export async function requestBooking(
  supabase: SupabaseClient,
  input: { recommendationId: string; pickupStopId: string | null },
) {
  const { data, error } = await supabase
    .rpc('request_booking', {
      p_recommendation_id: input.recommendationId,
      p_pickup_stop_id: input.pickupStopId,
    })
    .single()

  return {
    result: data as RequestBookingResult | null,
    error,
  }
}

export async function getBookingRequests(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc('get_booking_requests')
  const rows = (data ?? []) as Array<{
    booking_id: string
    booking_code: string
    student_name: string
    student_email?: string
    student_number: string
    trip_id: string
    route_name: string
    origin_name?: string
    destination_name?: string
    pickup_stop_name: string
    departure_time: string
    booking_status: string
    requested_at: string
    total_seats?: number
    reserved_seats?: number
    available_seats: number
  }>
  const tripIds = [...new Set(rows.map((row) => row.trip_id))]
  const { data: capacityRows } = tripIds.length
    ? await supabase.from('trips').select('id, seat_capacity(total_seats, reserved_seats, available_seats)').in('id', tripIds)
    : { data: [] }
  const capacityByTripId = new Map((capacityRows ?? []).map((trip) => {
    const capacity = Array.isArray(trip.seat_capacity) ? trip.seat_capacity[0] : trip.seat_capacity
    return [trip.id, capacity]
  }))

  return {
    requests: rows.map((row) => {
      const capacity = capacityByTripId.get(row.trip_id)
      return {
        bookingId: row.booking_id,
        bookingCode: row.booking_code,
        studentName: row.student_name,
        studentEmail: row.student_email ?? null,
        studentNumber: row.student_number,
        tripId: row.trip_id,
        routeName: row.route_name,
        originName: row.origin_name ?? row.route_name,
        destinationName: row.destination_name ?? row.route_name,
        pickupStopName: row.pickup_stop_name,
        departureTime: row.departure_time,
        status: row.booking_status,
        requestedAt: row.requested_at,
        totalSeats: capacity?.total_seats ?? row.total_seats ?? row.available_seats,
        reservedSeats: capacity?.reserved_seats ?? row.reserved_seats ?? 0,
        availableSeats: capacity?.available_seats ?? row.available_seats,
      } satisfies BookingRequest
    }),
    error,
  }
}

export async function reviewBookingRequest(
  supabase: SupabaseClient,
  input: { bookingId: string; decision: 'approved' | 'rejected'; rejectionReason: string | null },
) {
  const { data, error } = await supabase
    .rpc('review_booking_request', {
      p_booking_id: input.bookingId,
      p_decision: input.decision,
      p_rejection_reason: input.rejectionReason,
    })
    .single()

  return {
    result: data as { booking_status: string; available_seats: number | null } | null,
    error,
  }
}

export async function cancelBooking(supabase: SupabaseClient, bookingId: string) {
  const { data, error } = await supabase.rpc('cancel_booking', { p_booking_id: bookingId })

  return { status: data as string | null, error }
}

export async function getDriverTrips(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc('get_driver_trips')
  const rows = (data ?? []) as Array<{
    trip_id: string
    route_name: string
    origin_name: string
    destination_name: string
    vehicle_name: string
    registration_number: string
    service_date: string
    departure_time: string
    trip_status: string
    started_at: string | null
    completed_at: string | null
  }>

  return {
    trips: rows.map((row) => ({
      tripId: row.trip_id,
      routeName: row.route_name,
      originName: row.origin_name,
      destinationName: row.destination_name,
      vehicleName: row.vehicle_name,
      registrationNumber: row.registration_number,
      serviceDate: row.service_date,
      departureTime: row.departure_time,
      status: row.trip_status,
      startedAt: row.started_at,
      completedAt: row.completed_at,
    } satisfies DriverTrip)),
    error,
  }
}

export async function getDriverManifest(supabase: SupabaseClient, tripId: string) {
  const { data, error } = await supabase.rpc('get_driver_manifest', { p_trip_id: tripId })
  const rows = (data ?? []) as Array<{
    booking_id: string
    booking_code: string
    student_name: string
    student_number: string
    pickup_stop_name: string
    dropoff_stop_name: string | null
    booking_status: string
  }>

  return {
    manifest: rows.map((row) => ({
      bookingId: row.booking_id,
      bookingCode: row.booking_code,
      studentName: row.student_name,
      studentNumber: row.student_number,
      pickupStopName: row.pickup_stop_name,
      dropoffStopName: row.dropoff_stop_name,
      status: row.booking_status,
    } satisfies DriverManifestEntry)),
    error,
  }
}

export async function runDriverAction(
  supabase: SupabaseClient,
  input:
    | { action: 'start' | 'complete'; tripId: string }
    | { action: 'boarded' | 'completed' | 'no_show'; bookingId: string },
) {
  if ('tripId' in input) {
    const functionName = input.action === 'start' ? 'start_driver_trip' : 'complete_driver_trip'
    const { data, error } = await supabase.rpc(functionName, { p_trip_id: input.tripId })
    return { status: data as string | null, error }
  }

  const functionName = {
    boarded: 'mark_booking_boarded',
    completed: 'mark_booking_completed',
    no_show: 'mark_booking_no_show',
  }[input.action]
  const { data, error } = await supabase.rpc(functionName, { p_booking_id: input.bookingId })

  return { status: data as string | null, error }
}

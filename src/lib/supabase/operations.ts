import type { SupabaseClient } from '@supabase/supabase-js'

export type NotificationItem = {
  id: string
  type: string
  title: string
  message: string
  readAt: string | null
  createdAt: string
  data: Record<string, unknown>
}

export type IncidentItem = {
  id: string
  incidentType: string
  severity: string
  description: string
  status: string
  reportedByUserId: string
  tripId: string | null
  bookingId: string | null
  createdAt: string
  reportedByName: string | null
  reportedByEmail: string | null
  routeName: string | null
  originName: string | null
  destinationName: string | null
  serviceDate: string | null
  departureTime: string | null
  bookingCode: string | null
  studentName: string | null
  studentNumber: string | null
}

export async function getNotifications(supabase: SupabaseClient, limit = 20) {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return { notifications: [], error: authError ?? { message: 'Not authenticated' } }
  }

  const { data, error } = await supabase
    .from('notifications')
    .select('id, notification_type, title, message, read_at, created_at, data')
    .eq('recipient_user_id', authData.user.id)
    .order('created_at', { ascending: false })
    .limit(limit)

  return {
    notifications: (data ?? []).map((row) => ({
      id: row.id,
      type: row.notification_type,
      title: row.title,
      message: row.message,
      readAt: row.read_at,
      createdAt: row.created_at,
      data: (row.data ?? {}) as Record<string, unknown>,
    } satisfies NotificationItem)),
    error,
  }
}

export async function getIncidents(supabase: SupabaseClient, limit = 50) {
  const { data, error } = await supabase
    .from('incidents')
    .select('id, incident_type, severity, description, status, reported_by_user_id, trip_id, booking_id, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)

  let visibleData = data ?? []
  const { data: authData } = await supabase.auth.getUser()
  const viewerId = authData.user?.id

  if (viewerId && !error) {
    const { data: viewer } = await supabase.from('users').select('role, college_id').eq('id', viewerId).maybeSingle()
    const tripIds = new Set<string>()
    const bookingIds = new Set<string>()

    if (viewer?.role === 'driver') {
      const { data: trips } = await supabase.from('trips').select('id').eq('driver_user_id', viewerId)
      ;(trips ?? []).forEach((trip) => tripIds.add(trip.id))
    } else if (viewer?.role === 'student') {
      const { data: bookings } = await supabase.from('bookings').select('id, trip_id').eq('student_user_id', viewerId)
      ;(bookings ?? []).forEach((booking) => { bookingIds.add(booking.id); tripIds.add(booking.trip_id) })
    } else if (viewer?.role === 'parent_guardian') {
      const { data: parent } = await supabase.from('parents').select('student_user_id').eq('user_id', viewerId).maybeSingle()
      if (parent?.student_user_id) {
        const { data: bookings } = await supabase.from('bookings').select('id, trip_id').eq('student_user_id', parent.student_user_id)
        ;(bookings ?? []).forEach((booking) => { bookingIds.add(booking.id); tripIds.add(booking.trip_id) })
      }
    } else if (viewer?.role === 'college_admin' || viewer?.role === 'partner_admin') {
      const { data: routes } = await supabase.from('routes').select('id').eq('college_id', viewer.college_id)
      const routeIds = (routes ?? []).map((route) => route.id)
      if (routeIds.length) {
        const { data: trips } = await supabase.from('trips').select('id').in('route_id', routeIds)
        ;(trips ?? []).forEach((trip) => tripIds.add(trip.id))
      }
    } else if (viewer?.role === 'operator') {
      const { data: operator } = await supabase.from('operators').select('id').eq('owner_user_id', viewerId).maybeSingle()
      if (operator?.id) {
        const { data: routes } = await supabase.from('routes').select('id').eq('operator_id', operator.id)
        const routeIds = (routes ?? []).map((route) => route.id)
        if (routeIds.length) {
          const { data: trips } = await supabase.from('trips').select('id').in('route_id', routeIds)
          ;(trips ?? []).forEach((trip) => tripIds.add(trip.id))
        }
      }
    }

    if (!['super_admin', 'public_transport_admin'].includes(viewer?.role ?? '')) {
      visibleData = visibleData.filter((incident) => incident.reported_by_user_id === viewerId || (incident.trip_id && tripIds.has(incident.trip_id)) || (incident.booking_id && bookingIds.has(incident.booking_id)))
    }
  }

  const reporterIds = [...new Set(visibleData.map((row) => row.reported_by_user_id).filter(Boolean))]
  const tripIds = [...new Set(visibleData.map((row) => row.trip_id).filter(Boolean))]
  const bookingIds = [...new Set(visibleData.map((row) => row.booking_id).filter(Boolean))]
  const [{ data: reporterRows }, { data: tripRows }, { data: bookingRows }] = await Promise.all([
    reporterIds.length ? supabase.from('users').select('id, full_name, email').in('id', reporterIds) : Promise.resolve({ data: [] }),
    tripIds.length ? supabase.from('trips').select('id, route_id, service_date, departure_time').in('id', tripIds) : Promise.resolve({ data: [] }),
    bookingIds.length ? supabase.from('bookings').select('id, booking_code, student_user_id').in('id', bookingIds) : Promise.resolve({ data: [] }),
  ])
  const routeIds = [...new Set((tripRows ?? []).map((trip) => trip.route_id).filter(Boolean))]
  const studentIds = [...new Set((bookingRows ?? []).map((booking) => booking.student_user_id).filter(Boolean))]
  const [{ data: routeRows }, { data: studentRows }, { data: studentUserRows }] = await Promise.all([
    routeIds.length ? supabase.from('routes').select('id, name, origin_name, destination_name').in('id', routeIds) : Promise.resolve({ data: [] }),
    studentIds.length ? supabase.from('students').select('user_id, student_number').in('user_id', studentIds) : Promise.resolve({ data: [] }),
    studentIds.length ? supabase.from('users').select('id, full_name').in('id', studentIds) : Promise.resolve({ data: [] }),
  ])
  const reporters = new Map((reporterRows ?? []).map((row) => [row.id, row]))
  const trips = new Map((tripRows ?? []).map((row) => [row.id, row]))
  const routes = new Map((routeRows ?? []).map((row) => [row.id, row]))
  const bookings = new Map((bookingRows ?? []).map((row) => [row.id, row]))
  const students = new Map((studentRows ?? []).map((row) => [row.user_id, row]))
  const studentsByUserId = new Map((studentUserRows ?? []).map((row) => [row.id, row]))

  return {
    incidents: visibleData.map((row) => ({
      id: row.id,
      incidentType: row.incident_type,
      severity: row.severity,
      description: row.description,
      status: row.status,
      reportedByUserId: row.reported_by_user_id,
      tripId: row.trip_id,
      bookingId: row.booking_id,
      createdAt: row.created_at,
      reportedByName: reporters.get(row.reported_by_user_id)?.full_name ?? null,
      reportedByEmail: reporters.get(row.reported_by_user_id)?.email ?? null,
      routeName: row.trip_id ? routes.get(trips.get(row.trip_id)?.route_id)?.name ?? null : null,
      originName: row.trip_id ? routes.get(trips.get(row.trip_id)?.route_id)?.origin_name ?? null : null,
      destinationName: row.trip_id ? routes.get(trips.get(row.trip_id)?.route_id)?.destination_name ?? null : null,
      serviceDate: row.trip_id ? trips.get(row.trip_id)?.service_date ?? null : null,
      departureTime: row.trip_id ? trips.get(row.trip_id)?.departure_time ?? null : null,
      bookingCode: row.booking_id ? bookings.get(row.booking_id)?.booking_code ?? null : null,
      studentName: row.booking_id ? studentsByUserId.get(bookings.get(row.booking_id)?.student_user_id)?.full_name ?? null : null,
      studentNumber: row.booking_id ? students.get(bookings.get(row.booking_id)?.student_user_id)?.student_number ?? null : null,
    } satisfies IncidentItem)),
    error,
  }
}

export async function getAnalytics(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc('get_routebridge_analytics')
  return { analytics: (data ?? null) as Record<string, number> | null, error }
}

export function relation<T>(value: T | T[] | null) {
  return Array.isArray(value) ? value[0] ?? null : value
}

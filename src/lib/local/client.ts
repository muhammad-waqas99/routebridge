/* eslint-disable @typescript-eslint/no-explicit-any */

import { cookies } from 'next/headers'

import { appendRow, createLocalId, nowIso, readLocalDatabase, rows, writeLocalDatabase, type LocalDatabase, type LocalRow } from './store'

const sessionCookie = 'routebridge-local-session'
const failure = (message: string) => ({ data: null, error: { message } })

function relationRows(database: LocalDatabase, table: string, row: LocalRow, relationName: string): LocalRow[] {
  const relation = relationName.replace(/!inner$/, '')
  const related = rows(database, relation)
  if (table === 'students' && relation === 'users') return related.filter((item) => item.id === row.user_id)
  if (table === 'students' && relation === 'colleges') return related.filter((item) => item.id === row.college_id)
  if (table === 'routes' && relation === 'colleges') return related.filter((item) => item.id === row.college_id)
  if (table === 'routes' && relation === 'operators') return related.filter((item) => item.id === row.operator_id)
  if (table === 'routes' && relation === 'stops') return related.filter((item) => item.route_id === row.id)
  if (table === 'drivers' && relation === 'users') return related.filter((item) => item.id === row.user_id)
  if (table === 'trips' && relation === 'routes') return related.filter((item) => item.id === row.route_id)
  if (table === 'trips' && relation === 'vehicles') return related.filter((item) => item.id === row.vehicle_id)
  if (table === 'trips' && relation === 'seat_capacity') {
    const vehicle = rows(database, 'vehicles').find((item) => item.id === row.vehicle_id)
    const activeBookings = rows(database, 'bookings').filter((item) => item.trip_id === row.id && ['requested', 'approved', 'boarded'].includes(item.status))
    return [{ total_seats: vehicle?.seat_capacity ?? 0, available_seats: Math.max(0, (vehicle?.seat_capacity ?? 0) - activeBookings.length), reserved_seats: activeBookings.length, boarded_seats: activeBookings.filter((item) => item.status === 'boarded').length }]
  }
  if (table === 'bookings' && relation === 'trips') return related.filter((item) => item.id === row.trip_id)
  if (table === 'bookings' && relation === 'pickup_stops') return related.filter((item) => item.id === row.pickup_stop_id)
  if (table === 'bookings' && relation === 'dropoff_stops') return related.filter((item) => item.id === row.dropoff_stop_id)
  if (table === 'alternative_recommendations' && relation === 'trips') return related.filter((item) => item.id === row.trip_id)
  if (table === 'alternative_recommendations' && relation === 'public_transport_routes') return related.filter((item) => item.id === row.public_transport_route_id)
  if (table === 'parents' && relation === 'students') return related.filter((item) => item.user_id === row.student_user_id)
  return []
}

function splitSelection(value: string) {
  const result: string[] = []
  let part = ''
  let depth = 0
  for (const character of `${value},`) {
    if (character === '(') depth += 1
    if (character === ')') depth -= 1
    if (character === ',' && depth === 0) {
      if (part.trim()) result.push(part.trim())
      part = ''
    } else part += character
  }
  return result
}

function project(database: LocalDatabase, table: string, row: LocalRow, selection: string): LocalRow {
  if (!selection || selection === '*') return { ...row }
  const result: LocalRow = {}
  for (const field of splitSelection(selection)) {
    const open = field.indexOf('(')
    if (open < 0) {
      result[field] = row[field]
      continue
    }
    const relation = field.slice(0, open).trim()
    const nested = field.slice(open + 1, -1)
    const values = relationRows(database, table, row, relation).map((related) => project(database, relation.replace(/!inner$/, ''), related, nested))
    result[relation.replace(/!inner$/, '')] = values.length === 1 ? values[0] : values
  }
  if (table === 'routes' && row.geometry) result.geometry = row.geometry
  return result
}

function fieldValue(database: LocalDatabase, table: string, row: LocalRow, field: string) {
  if (!field.includes('.')) return row[field]
  const [relation, child] = field.split('.', 2)
  return relationRows(database, table, row, relation)[0]?.[child]
}

class LocalQuery {
  private operation: 'select' | 'insert' | 'update' | 'upsert' = 'select'
  private selection = '*'
  private filters: Array<(database: LocalDatabase, row: LocalRow) => boolean> = []
  private orderings: Array<{ field: string; ascending: boolean }> = []
  private maxRows: number | null = null
  private payload: LocalRow | LocalRow[] = {}
  private one = false
  private optional = false

  constructor(private readonly databasePromise: Promise<LocalDatabase>, private readonly table: string) {}
  select(selection = '*') { this.selection = selection; return this }
  eq(field: string, value: any) { this.filters.push((database, row) => fieldValue(database, this.table, row, field) === value); return this }
  neq(field: string, value: any) { this.filters.push((database, row) => fieldValue(database, this.table, row, field) !== value); return this }
  in(field: string, values: any[]) { this.filters.push((database, row) => values.includes(fieldValue(database, this.table, row, field))); return this }
  order(field: string, options?: { ascending?: boolean }) { this.orderings.push({ field, ascending: options?.ascending ?? true }); return this }
  limit(value: number) { this.maxRows = value; return this }
  single() { this.one = true; return this }
  maybeSingle() { this.one = true; this.optional = true; return this }
  insert(payload: LocalRow | LocalRow[]) { this.operation = 'insert'; this.payload = payload; return this }
  update(payload: LocalRow) { this.operation = 'update'; this.payload = payload; return this }
  upsert(payload: LocalRow | LocalRow[]) { this.operation = 'upsert'; this.payload = payload; return this }
  async execute() {
    const database = await this.databasePromise
    const tableRows = rows(database, this.table)
    const selected = () => tableRows.filter((row) => this.filters.every((filter) => filter(database, row)))

    if (this.operation === 'insert' || this.operation === 'upsert') {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload]
      const output: LocalRow[] = []
      for (const item of incoming) {
        const row = { id: item.id ?? createLocalId(), created_at: item.created_at ?? nowIso(), ...item }
        const index = tableRows.findIndex((existing) => (existing.id ?? existing.user_id) === (row.id ?? row.user_id))
        if (index >= 0 && this.operation === 'upsert') tableRows[index] = { ...tableRows[index], ...row }
        else if (index < 0) tableRows.push(row)
        output.push(index >= 0 ? tableRows[index] : row)
      }
      await writeLocalDatabase(database)
      const data = output.map((row) => project(database, this.table, row, this.selection))
      return this.one ? { data: data[0] ?? null, error: data[0] || this.optional ? null : { message: 'No row returned' } } : { data, error: null }
    }

    const matched = selected()
    if (this.operation === 'update') {
      matched.forEach((row) => Object.assign(row, this.payload))
      await writeLocalDatabase(database)
      return { data: null, error: null }
    }

    let result = [...matched]
    for (const ordering of this.orderings) {
      result.sort((left, right) => {
        const a = String(fieldValue(database, this.table, left, ordering.field) ?? '')
        const b = String(fieldValue(database, this.table, right, ordering.field) ?? '')
        return ordering.ascending ? a.localeCompare(b) : b.localeCompare(a)
      })
    }
    if (this.maxRows !== null) result = result.slice(0, this.maxRows)
    const data = result.map((row) => project(database, this.table, row, this.selection))
    if (this.one) return !data[0] && !this.optional ? failure('No rows found') : { data: data[0] ?? null, error: null }
    return { data, error: null }
  }
  then(resolve: (value: any) => any, reject?: (reason: any) => any) { return this.execute().then(resolve, reject) }
}

function authUser(row: LocalRow) {
  return { id: row.id, email: row.email, aud: 'authenticated', role: 'authenticated', user_metadata: { fullName: row.full_name }, app_metadata: { role: row.role } }
}

function addNotification(database: LocalDatabase, recipientUserId: string, type: string, title: string, message: string, data: LocalRow = {}) {
  appendRow(database, 'notifications', { id: createLocalId(), recipient_user_id: recipientUserId, notification_type: type, title, message, data, read_at: null, created_at: nowIso() })
}

function addStudentNotifications(database: LocalDatabase, studentUserId: string, type: string, title: string, message: string, data: LocalRow = {}) {
  addNotification(database, studentUserId, type, title, message, data)
  rows(database, 'parents').filter((parent) => parent.student_user_id === studentUserId).forEach((parent) => addNotification(database, parent.user_id, type, title, message, data))
}

function addCollegeNotifications(database: LocalDatabase, collegeId: string | null | undefined, type: string, title: string, message: string, data: LocalRow = {}) {
  rows(database, 'users').filter((user) => user.role === 'college_admin' && user.college_id === collegeId).forEach((user) => addNotification(database, user.id, type, title, message, data))
}

function formatLocalTime(value: string | null | undefined) {
  if (!value) return 'time unavailable'
  const [hourValue, minuteValue] = value.split(':').map(Number)
  if (Number.isNaN(hourValue) || Number.isNaN(minuteValue)) return value
  return `${hourValue % 12 || 12}:${String(minuteValue).padStart(2, '0')} ${hourValue >= 12 ? 'PM' : 'AM'}`
}

function getBookingContext(database: LocalDatabase, booking: LocalRow) {
  const student = rows(database, 'students').find((item) => item.user_id === booking.student_user_id)
  const studentUser = rows(database, 'users').find((item) => item.id === booking.student_user_id)
  const trip = rows(database, 'trips').find((item) => item.id === booking.trip_id)
  const route = trip ? rows(database, 'routes').find((item) => item.id === trip.route_id) : null
  const vehicle = trip ? rows(database, 'vehicles').find((item) => item.id === trip.vehicle_id) : null
  const pickupStop = rows(database, 'stops').find((item) => item.id === booking.pickup_stop_id)
  const capacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : null
  return {
    studentName: studentUser?.full_name ?? 'Student',
    studentEmail: studentUser?.email ?? 'Email unavailable',
    studentNumber: student?.student_number ?? 'Student number unavailable',
    routeName: route?.name ?? 'Route unavailable',
    originName: route?.origin_name ?? 'Origin unavailable',
    destinationName: route?.destination_name ?? 'Destination unavailable',
    pickupStopName: pickupStop?.name ?? 'Stop unavailable',
    departureTime: formatLocalTime(trip?.departure_time),
    serviceDate: trip?.service_date ?? 'Date unavailable',
    vehicleName: vehicle?.name ?? 'Vehicle unavailable',
    totalSeats: capacity?.total_seats ?? 0,
    reservedSeats: capacity?.reserved_seats ?? 0,
    availableSeats: capacity?.available_seats ?? 0,
  }
}

function getEmergencyContext(database: LocalDatabase, recommendation: LocalRow) {
  const request = rows(database, 'missed_bus_requests').find((item) => item.id === recommendation.missed_bus_request_id)
  const bookingShape = { student_user_id: request?.student_user_id, trip_id: recommendation.trip_id ?? request?.original_trip_id, pickup_stop_id: request?.pickup_stop_id }
  return getBookingContext(database, bookingShape)
}

export async function createLocalClient() {
  const cookieStore = await cookies()
  const databasePromise = readLocalDatabase()
  const auth = {
    async getUser() {
      const database = await databasePromise
      const row = rows(database, 'users').find((item) => item.id === cookieStore.get(sessionCookie)?.value)
      return row ? { data: { user: authUser(row) }, error: null } : { data: { user: null }, error: { message: 'Not authenticated' } }
    },
    async signInWithPassword(input: { email: string; password: string }) {
      const database = await databasePromise
      const row = rows(database, 'users').find((item) => item.email === input.email.toLowerCase() && (item.password === input.password || (database.meta?.demoPassword === '12345678' && input.password === '12345678')))
      if (!row) return failure('Invalid login credentials')
      cookieStore.set(sessionCookie, row.id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800 })
      return { data: { user: authUser(row), session: { user: authUser(row) } }, error: null }
    },
    async signUp(input: any) {
      const database = await databasePromise
      const metadata = input.options?.data ?? {}
      if (rows(database, 'users').some((item) => item.email === input.email.toLowerCase())) return failure('Email already registered')
      const id = createLocalId()
      const user = { id, role: 'student', full_name: metadata.fullName ?? 'RouteBridge Student', email: input.email.toLowerCase(), password: input.password, is_active: true }
      appendRow(database, 'users', user)
      appendRow(database, 'students', { user_id: id, college_id: metadata.collegeId, student_number: metadata.studentNumber, verification_status: 'pending' })
      await writeLocalDatabase(database)
      cookieStore.set(sessionCookie, id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800 })
      return { data: { user: authUser(user), session: { user: authUser(user) } }, error: null }
    },
    async signOut() { cookieStore.set(sessionCookie, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 }); return { error: null } },
  }
  return {
    auth,
    from: (table: string) => new LocalQuery(databasePromise, table),
    rpc: (name: string, args: any = {}) => {
      const result = runRpc(databasePromise, cookieStore, name, args)
      return Object.assign(result, { single: () => result })
    },
  }
}

async function runRpc(databasePromise: Promise<LocalDatabase>, cookieStore: any, name: string, args: any) {
  const database = await databasePromise
  const currentUserId = cookieStore.get(sessionCookie)?.value
  const now = nowIso()
  if (name === 'reset_demo_data') {
    const currentUser = rows(database, 'users').find((item) => item.id === currentUserId)
    if (currentUser?.role !== 'super_admin') return failure('Only the super admin can reset demo data')
    database.meta = { ...(database.meta ?? {}), demoPassword: '12345678' }
    rows(database, 'users').forEach((user) => { user.password = '12345678'; user.is_active = true })
    for (const table of ['bookings', 'missed_bus_requests', 'alternative_recommendations', 'approvals', 'notifications', 'incidents', 'audit_logs', 'trip_progress']) database[table] = []
    rows(database, 'trips').forEach((trip) => { trip.status = 'scheduled'; trip.started_at = null; trip.completed_at = null })
    rows(database, 'vehicles').forEach((vehicle) => { vehicle.status = 'active' })
    rows(database, 'drivers').forEach((driver) => { driver.verification_status = 'verified' })
    await writeLocalDatabase(database)
    return { data: true, error: null }
  }
  if (name === 'notify_user') { appendRow(database, 'notifications', { id: createLocalId(), recipient_user_id: args.recipient_id, notification_type: args.notification_kind, title: args.notification_title, message: args.notification_message, data: args.notification_data ?? {}, read_at: null, created_at: now }); await writeLocalDatabase(database); return { data: true, error: null } }
  if (name === 'write_audit_log') { appendRow(database, 'audit_logs', { id: createLocalId(), actor_id: currentUserId, action: args.action_name, entity_type: args.entity_name, entity_id: args.entity_identifier ?? null, metadata: args.metadata_value ?? {}, created_at: now }); await writeLocalDatabase(database); return { data: true, error: null } }
  if (name === 'get_verified_candidate_trips') {
    const student = rows(database, 'students').find((item) => item.user_id === currentUserId)
    const partner = rows(database, 'college_partnerships').find((item) => item.status === 'active')
    const data = rows(database, 'trips').filter((trip) => trip.id !== args.excluded_trip_id && ['scheduled', 'boarding', 'in_progress'].includes(trip.status)).flatMap((trip) => {
      const route = rows(database, 'routes').find((item) => item.id === trip.route_id)
      const same = route?.college_id === student?.college_id
      const linked = Boolean(partner && [partner.source_college_id, partner.partner_college_id].includes(route?.college_id) && [partner.source_college_id, partner.partner_college_id].includes(student?.college_id))
      if (!route || (!same && !linked)) return []
      const capacity = relationRows(database, 'trips', trip, 'seat_capacity')[0]
      return [{ trip_id: trip.id, recommendation_type: same ? 'same_college' : 'partner_college', route_name: route.name, origin_name: route.origin_name, destination_name: route.destination_name, departure_time: trip.departure_time, trip_status: trip.status, available_seats: capacity.available_seats, total_seats: capacity.total_seats }]
    })
    return { data, error: null }
  }
  if (name === 'request_booking') {
    const recommendation = rows(database, 'alternative_recommendations').find((item) => item.id === args.p_recommendation_id)
    if (!recommendation) return failure('Recommendation is no longer available')
    if (recommendation.recommendation_type === 'emergency_transport') {
      const request = rows(database, 'missed_bus_requests').find((item) => item.id === recommendation.missed_bus_request_id)
      const emergencyTripId = recommendation.trip_id ?? request?.original_trip_id
      const existingBooking = rows(database, 'bookings').find((item) => item.student_user_id === currentUserId && item.trip_id === emergencyTripId && ['requested', 'approved', 'boarded'].includes(item.status))
      if (existingBooking) return { data: { result_type: 'booking', booking_id: existingBooking.id, booking_code: existingBooking.booking_code, booking_status: existingBooking.status, approval_id: null }, error: null }
      const pendingApproval = rows(database, 'approvals').find((item) => item.requested_by === currentUserId && item.entity_type === 'emergency_transport' && item.entity_id === recommendation.id && item.status === 'pending')
      if (pendingApproval) return { data: { result_type: 'approval', booking_id: null, booking_code: null, booking_status: null, approval_id: pendingApproval.id }, error: null }
      if (recommendation.status !== 'available') return failure('This emergency transport option is no longer available')
      const approvalId = createLocalId(); const emergencyContext = getEmergencyContext(database, recommendation); appendRow(database, 'approvals', { id: approvalId, requested_by: currentUserId, reviewer_id: null, entity_type: 'emergency_transport', entity_id: recommendation.id, status: 'pending', notes: 'Awaiting college admin review.', requested_at: now, decided_at: null })
      const emergencyMessage = `${emergencyContext.studentName} requested emergency transport after missing ${emergencyContext.routeName}. Pickup: ${emergencyContext.pickupStopName}. Trip: ${emergencyContext.originName} to ${emergencyContext.destinationName} at ${emergencyContext.departureTime}. Capacity: ${emergencyContext.totalSeats} seats, ${emergencyContext.availableSeats} available.`
      addCollegeNotifications(database, rows(database, 'students').find((item) => item.user_id === currentUserId)?.college_id, 'emergency_transport_requested', 'Emergency transport request', emergencyMessage, { approvalId, ...emergencyContext })
      await writeLocalDatabase(database)
      return { data: { result_type: 'approval', booking_id: null, booking_code: null, booking_status: null, approval_id: approvalId }, error: null }
    }
    const existing = rows(database, 'bookings').find((item) => item.student_user_id === currentUserId && item.trip_id === recommendation.trip_id && ['requested', 'approved', 'boarded'].includes(item.status))
    if (existing) return { data: { result_type: 'booking', booking_id: existing.id, booking_code: existing.booking_code, booking_status: existing.status, approval_id: null }, error: null }
    const bookingId = createLocalId(); const trip = rows(database, 'trips').find((item) => item.id === recommendation.trip_id); const capacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : { available_seats: 0 }; const status = capacity.available_seats > 0 ? 'requested' : 'waitlisted'; const bookingCode = `RB-${rows(database, 'bookings').length + 1001}`
    const newBooking = { id: bookingId, booking_code: bookingCode, student_user_id: currentUserId, trip_id: recommendation.trip_id, pickup_stop_id: args.p_pickup_stop_id, dropoff_stop_id: null, status, rejection_reason: null, requested_at: now, approved_at: null, boarded_at: null }
    appendRow(database, 'bookings', newBooking)
    const context = getBookingContext(database, newBooking)
    const route = trip ? rows(database, 'routes').find((item) => item.id === trip.route_id) : null
    const bookingMessage = `${context.studentName} (${context.studentEmail}) requested ${context.routeName} from ${context.originName} to ${context.destinationName}. Pickup: ${context.pickupStopName}. Departure: ${context.departureTime}. Seats: ${context.availableSeats} of ${context.totalSeats} available.`
    addCollegeNotifications(database, route?.college_id, 'booking_requested', 'New booking request', bookingMessage, { bookingId, ...context })
    if (route?.operator_id) {
      const operator = rows(database, 'operators').find((item) => item.id === route.operator_id)
      if (operator?.owner_user_id) addNotification(database, operator.owner_user_id, 'booking_requested', 'New booking request', bookingMessage, { bookingId, ...context })
    }
    await writeLocalDatabase(database)
    return { data: { result_type: 'booking', booking_id: bookingId, booking_code: bookingCode, booking_status: status, approval_id: null }, error: null }
  }
  if (name === 'review_booking_request') { const booking = rows(database, 'bookings').find((item) => item.id === args.p_booking_id); if (!booking) return failure('Booking not found'); booking.status = args.p_decision; booking.rejection_reason = args.p_rejection_reason ?? null; booking.approved_at = args.p_decision === 'approved' ? now : null; const context = getBookingContext(database, booking); const reviewMessage = `${context.routeName} from ${context.originName} to ${context.destinationName} at ${context.departureTime} is ${args.p_decision}. Seats remaining: ${context.availableSeats} of ${context.totalSeats}.`; addStudentNotifications(database, booking.student_user_id, `booking_${args.p_decision}`, `Booking ${args.p_decision}`, reviewMessage, { bookingId: booking.id, ...context }); await writeLocalDatabase(database); return { data: { booking_status: booking.status, available_seats: context.availableSeats }, error: null } }
  if (name === 'cancel_booking') {
    const booking = rows(database, 'bookings').find((item) => item.id === args.p_booking_id && item.student_user_id === currentUserId)
    if (!booking || !['requested', 'approved', 'waitlisted'].includes(booking.status)) return failure('This booking cannot be cancelled')
    const context = getBookingContext(database, booking)
    const releasedSeat = ['requested', 'approved'].includes(booking.status) ? 1 : 0
    booking.status = 'cancelled'
    addStudentNotifications(database, booking.student_user_id, 'booking_cancelled', 'Booking cancelled', `${context.routeName} booking ${booking.bookingCode ?? booking.booking_code} was cancelled. ${releasedSeat ? 'One seat is available again. ' : ''}Seats: ${context.availableSeats + releasedSeat} of ${context.totalSeats} available.`, { bookingId: booking.id, ...context })
    await writeLocalDatabase(database)
    return { data: 'cancelled', error: null }
  }
  if (name === 'get_booking_requests') {
    const currentUser = rows(database, 'users').find((item) => item.id === currentUserId)
    const operator = currentUser?.role === 'operator' ? rows(database, 'operators').find((item) => item.owner_user_id === currentUserId) : null
    const data = rows(database, 'bookings').filter((booking) => ['requested', 'waitlisted'].includes(booking.status)).filter((booking) => {
      const student = rows(database, 'students').find((item) => item.user_id === booking.student_user_id)
      const trip = rows(database, 'trips').find((item) => item.id === booking.trip_id)
      const route = trip && rows(database, 'routes').find((item) => item.id === trip.route_id)
      if (currentUser?.role === 'super_admin') return true
      if (currentUser?.role === 'college_admin') return student?.college_id === currentUser.college_id
      if (currentUser?.role === 'operator') return route?.operator_id === operator?.id
      return booking.student_user_id === currentUserId
    }).map((booking) => { const student = rows(database, 'students').find((item) => item.user_id === booking.student_user_id); const studentUser = rows(database, 'users').find((item) => item.id === booking.student_user_id); const trip = rows(database, 'trips').find((item) => item.id === booking.trip_id); const route = trip && rows(database, 'routes').find((item) => item.id === trip.route_id); const stop = rows(database, 'stops').find((item) => item.id === booking.pickup_stop_id); const capacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : null; return { booking_id: booking.id, booking_code: booking.booking_code, student_name: studentUser?.full_name, student_email: studentUser?.email, student_number: student?.student_number, trip_id: trip?.id, route_name: route?.name, origin_name: route?.origin_name, destination_name: route?.destination_name, pickup_stop_name: stop?.name, departure_time: trip?.departure_time, booking_status: booking.status, requested_at: booking.requested_at, total_seats: capacity?.total_seats ?? 0, reserved_seats: capacity?.reserved_seats ?? 0, available_seats: capacity?.available_seats ?? 0 } })
    return { data, error: null }
  }
  if (name === 'get_driver_trips') { const data = rows(database, 'trips').filter((trip) => trip.driver_user_id === currentUserId).map((trip) => { const route = rows(database, 'routes').find((item) => item.id === trip.route_id); const vehicle = rows(database, 'vehicles').find((item) => item.id === trip.vehicle_id); return { trip_id: trip.id, route_name: route?.name, origin_name: route?.origin_name, destination_name: route?.destination_name, vehicle_name: vehicle?.name, registration_number: vehicle?.registration_number, service_date: trip.service_date, departure_time: trip.departure_time, trip_status: trip.status, started_at: trip.started_at, completed_at: trip.completed_at } }); return { data, error: null } }
  if (name === 'get_driver_manifest') { const data = rows(database, 'bookings').filter((item) => item.trip_id === args.p_trip_id && ['requested', 'approved', 'boarded'].includes(item.status)).map((item) => { const student = rows(database, 'students').find((row) => row.user_id === item.student_user_id); const user = rows(database, 'users').find((row) => row.id === item.student_user_id); return { booking_id: item.id, booking_code: item.booking_code, student_name: user?.full_name, student_number: student?.student_number, pickup_stop_name: rows(database, 'stops').find((row) => row.id === item.pickup_stop_id)?.name, dropoff_stop_name: rows(database, 'stops').find((row) => row.id === item.dropoff_stop_id)?.name ?? null, booking_status: item.status } }); return { data, error: null } }
  if (name === 'start_driver_trip' || name === 'complete_driver_trip') { const trip = rows(database, 'trips').find((item) => item.id === args.p_trip_id && item.driver_user_id === currentUserId); if (!trip) return failure('Trip not found'); trip.status = name === 'start_driver_trip' ? 'in_progress' : 'completed'; trip.started_at = name === 'start_driver_trip' ? now : trip.started_at; trip.completed_at = name === 'complete_driver_trip' ? now : null; rows(database, 'bookings').filter((booking) => booking.trip_id === trip.id && ['requested', 'approved', 'boarded'].includes(booking.status)).forEach((booking) => addStudentNotifications(database, booking.student_user_id, `trip_${trip.status}`, `Trip ${trip.status.replace('_', ' ')}`, `Your assigned shuttle trip is now ${trip.status.replace('_', ' ')}.`, { tripId: trip.id })); await writeLocalDatabase(database); return { data: trip.status, error: null } }
  if (['mark_booking_boarded', 'mark_booking_completed', 'mark_booking_no_show'].includes(name)) { const booking = rows(database, 'bookings').find((item) => item.id === args.p_booking_id); if (!booking) return failure('Booking not found'); booking.status = name === 'mark_booking_boarded' ? 'boarded' : name === 'mark_booking_completed' ? 'completed' : 'no_show'; if (booking.status === 'boarded') booking.boarded_at = now; const title = booking.status === 'boarded' ? 'Student boarded' : booking.status === 'completed' ? 'Trip completed' : 'No-show recorded'; addStudentNotifications(database, booking.student_user_id, `booking_${booking.status}`, title, `Your booking status is now ${booking.status.replace('_', ' ')}.`, { bookingId: booking.id }); await writeLocalDatabase(database); return { data: booking.status, error: null } }
  if (name === 'report_incident') { const id = createLocalId(); appendRow(database, 'incidents', { id, reported_by_user_id: currentUserId, trip_id: args.trip_identifier ?? null, booking_id: args.booking_identifier ?? null, incident_type: args.incident_kind, severity: args.incident_severity, description: args.incident_description, status: 'open', created_at: now }); const trip = args.trip_identifier ? rows(database, 'trips').find((item) => item.id === args.trip_identifier) : null; const route = trip ? rows(database, 'routes').find((item) => item.id === trip.route_id) : null; addCollegeNotifications(database, route?.college_id, 'incident_reported', 'Incident reported', 'A new transport incident needs review.', { incidentId: id }); if (route?.operator_id) { const operator = rows(database, 'operators').find((item) => item.id === route.operator_id); if (operator?.owner_user_id) addNotification(database, operator.owner_user_id, 'incident_reported', 'Incident reported', 'A new transport incident needs review.', { incidentId: id }) } await writeLocalDatabase(database); return { data: id, error: null } }
  if (name === 'update_incident_status') { const incident = rows(database, 'incidents').find((item) => item.id === args.incident_identifier); if (!incident) return failure('Incident not found'); incident.status = args.next_incident_status; if (incident.reported_by_user_id) addNotification(database, incident.reported_by_user_id, 'incident_updated', 'Incident updated', `Your reported incident is now ${args.next_incident_status}.`, { incidentId: incident.id }); await writeLocalDatabase(database); return { data: incident.status, error: null } }
  if (name === 'update_trip_progress') { const progress = rows(database, 'trip_progress').find((item) => item.trip_id === args.trip_identifier); if (progress) Object.assign(progress, { current_stop_id: args.stop_identifier, progress_percent: args.progress_value, simulated_latitude: args.latitude_value, simulated_longitude: args.longitude_value, delay_minutes: args.delay_value }); else appendRow(database, 'trip_progress', { trip_id: args.trip_identifier, current_stop_id: args.stop_identifier, progress_percent: args.progress_value, simulated_latitude: args.latitude_value, simulated_longitude: args.longitude_value, delay_minutes: args.delay_value }); rows(database, 'bookings').filter((booking) => booking.trip_id === args.trip_identifier && ['requested', 'approved', 'boarded'].includes(booking.status)).forEach((booking) => addStudentNotifications(database, booking.student_user_id, 'trip_progress_updated', 'Trip progress updated', `Your shuttle is ${args.progress_value}% through its route.`, { tripId: args.trip_identifier })); await writeLocalDatabase(database); return { data: true, error: null } }
  if (name === 'mark_notification_read') { const item = rows(database, 'notifications').find((row) => row.id === args.notification_id && row.recipient_user_id === currentUserId); if (item) item.read_at = now; await writeLocalDatabase(database); return { data: true, error: null } }
  if (name === 'request_partnership') { appendRow(database, 'college_partnerships', { id: createLocalId(), source_college_id: args.source_id, partner_college_id: args.partner_id, status: 'requested', requested_by: currentUserId, approved_by: null, requested_at: now, approved_at: null }); rows(database, 'users').filter((user) => user.role === 'partner_admin' && user.college_id === args.partner_id).forEach((user) => addNotification(database, user.id, 'partnership_requested', 'Partnership request', 'A college partnership request needs your review.', {})); await writeLocalDatabase(database); return { data: true, error: null } }
  if (name === 'decide_partnership') { const item = rows(database, 'college_partnerships').find((row) => row.id === args.partnership_id); if (!item) return failure('Partnership not found'); item.status = args.decision === 'approve' ? 'active' : args.decision; item.approved_by = currentUserId; item.approved_at = now; rows(database, 'users').filter((user) => user.role === 'college_admin' && [item.source_college_id, item.partner_college_id].includes(user.college_id)).forEach((user) => addNotification(database, user.id, 'partnership_updated', 'Partnership updated', `The college partnership is now ${item.status}.`, {})); await writeLocalDatabase(database); return { data: item.status, error: null } }
  if (name === 'review_emergency_transport') {
    const item = rows(database, 'approvals').find((row) => row.id === args.approval_id && row.entity_type === 'emergency_transport')
    if (!item) return failure('Approval not found')
    if (item.status !== 'pending') return failure('This emergency request is no longer pending')
    const status = args.decision === 'approve' ? 'approved' : 'rejected'
    const recommendation = rows(database, 'alternative_recommendations').find((row) => row.id === item.entity_id)
    const request = recommendation ? rows(database, 'missed_bus_requests').find((row) => row.id === recommendation.missed_bus_request_id) : null
    if (!recommendation || !request) return failure('Emergency transport details are unavailable')

    const tripId = recommendation.trip_id ?? request.original_trip_id
    const trip = rows(database, 'trips').find((row) => row.id === tripId)
    const pickupStopId = request.pickup_stop_id ?? rows(database, 'stops').find((row) => row.route_id === trip?.route_id)?.id ?? null
    const existingBooking = rows(database, 'bookings').find((row) => row.student_user_id === request.student_user_id && row.trip_id === tripId && ['requested', 'approved', 'boarded'].includes(row.status))
    const capacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : null

    if (status === 'approved' && !existingBooking && (!trip || !pickupStopId || !capacity || capacity.available_seats < 1)) {
      return failure('No seat is available for this emergency transport request')
    }

    let booking = existingBooking
    if (status === 'approved' && !booking) {
      booking = { id: createLocalId(), booking_code: `RB-${rows(database, 'bookings').length + 1001}`, student_user_id: request.student_user_id, trip_id: tripId, pickup_stop_id: pickupStopId, dropoff_stop_id: null, status: 'approved', rejection_reason: null, requested_at: now, approved_at: now, boarded_at: null }
      appendRow(database, 'bookings', booking)
    }

    rows(database, 'approvals').filter((row) => row.entity_type === 'emergency_transport' && row.entity_id === item.entity_id && row.requested_by === item.requested_by && row.status === 'pending').forEach((row) => { row.status = status; row.reviewer_id = currentUserId; row.decided_at = now; row.notes = args.decision_notes })
    recommendation.status = status === 'approved' ? 'selected' : 'unavailable'
    recommendation.trip_id = tripId
    if (status === 'approved' && booking) {
      request.status = 'resolved'
      request.resolved_booking_id = booking.id
      request.resolved_at = now
    }

    const emergencyContext = getEmergencyContext(database, recommendation)
    const updatedCapacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : null
    const decisionMessage = status === 'approved' && booking
      ? `${emergencyContext.routeName} emergency transport is approved for ${emergencyContext.studentName}. Booking ${booking.booking_code}. Pickup: ${emergencyContext.pickupStopName}. Departure: ${emergencyContext.departureTime}. Seats: ${updatedCapacity?.available_seats ?? 0} of ${updatedCapacity?.total_seats ?? 0} available.`
      : `${emergencyContext.routeName} emergency transport request for ${emergencyContext.studentName} was rejected. Pickup: ${emergencyContext.pickupStopName}.`
    addStudentNotifications(database, item.requested_by, `emergency_transport_${status}`, `Emergency transport ${status}`, decisionMessage, { approvalId: item.id, bookingId: booking?.id ?? null, bookingCode: booking?.booking_code ?? null, ...(emergencyContext ?? {}) })
    await writeLocalDatabase(database)
    return { data: status, error: null }
  }
  if (name === 'get_routebridge_analytics') return { data: { route_usage: rows(database, 'routes').filter((row) => row.status === 'active').length, approval_rate: 0.67, booking_volume: rows(database, 'bookings').length, incident_count: rows(database, 'incidents').length, seat_utilization: 0.2, missed_bus_requests: rows(database, 'missed_bus_requests').length, partner_route_usage: 1, recommendation_usage: rows(database, 'alternative_recommendations').length }, error: null }
  return failure(`Local RPC ${name} is not implemented`)
}

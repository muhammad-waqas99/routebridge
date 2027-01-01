/* eslint-disable @typescript-eslint/no-explicit-any */

import { cookies, headers } from 'next/headers'
import { addCollegeNotifications, addNotification, addStudentNotifications } from './notifications'
import { allowsPartnerRoute } from './partnershipRules'
import { handlePartnership } from './partnership'
import { canReserveTrip, getServiceClock } from '../serviceClock'

import { buildCleanSeedDatabase } from '@/lib/security/localSeed'
import { hashPassword, verifyPassword } from '@/lib/security/password'
import {
  createSignedSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  shouldRefreshSession,
  verifySignedSessionToken,
} from '@/lib/security/session'
import { appendRow, createLocalId, nowIso, rows, withLocalDatabase, writeLocalDatabase, type LocalDatabase, type LocalRow } from './store'

const failure = (message: string) => ({ data: null, error: { message } })
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function relationRows(database: LocalDatabase, table: string, row: LocalRow, relationName: string): LocalRow[] {
  const relation = relationName.replace(/!inner$/, '')
  const targetTable = relation === 'pickup_stops' || relation === 'dropoff_stops' ? 'stops' : relation
  const related = rows(database, targetTable)
  if (table === 'students' && relation === 'users') return related.filter((item) => item.id === row.user_id)
  if (table === 'students' && relation === 'colleges') return related.filter((item) => item.id === row.college_id)
  if (table === 'routes' && relation === 'colleges') return related.filter((item) => item.id === row.college_id)
  if (table === 'routes' && relation === 'operators') return related.filter((item) => item.id === row.operator_id)
  if (table === 'routes' && relation === 'trips') return related.filter((item) => item.route_id === row.id)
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

const REDACTED_USER_FIELDS = new Set(['password', 'passwordHash', 'session_version'])

function project(database: LocalDatabase, table: string, row: LocalRow, selection: string): LocalRow {
  if (!selection || selection === '*') {
    if (table !== 'users') return { ...row }
    const safe: LocalRow = {}
    for (const [k, v] of Object.entries(row)) {
      if (!REDACTED_USER_FIELDS.has(k)) safe[k] = v
    }
    return safe
  }
  const result: LocalRow = {}
  for (const field of splitSelection(selection)) {
    const open = field.indexOf('(')
    if (open < 0) {
      if (table === 'users' && REDACTED_USER_FIELDS.has(field)) continue
      result[field] = row[field]
      continue
    }
    const relation = field.slice(0, open).trim()
    const cleanRelation = relation.replace(/!inner$/, '')
    const targetTable = cleanRelation === 'pickup_stops' || cleanRelation === 'dropoff_stops' ? 'stops' : cleanRelation
    const nested = field.slice(open + 1, -1)
    const values = relationRows(database, table, row, relation).map((related) => project(database, targetTable, related, nested))
    const isRouteList = table === 'routes' && (cleanRelation === 'stops' || cleanRelation === 'trips')
    result[cleanRelation] = !isRouteList && values.length === 1 ? values[0] : values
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

  constructor(private readonly table: string) {}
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
  execute() {
    return withLocalDatabase((database) => this.run(database))
  }

  private async run(database: LocalDatabase) {
    const tableRows = rows(database, this.table)
    const selected = () => tableRows.filter((row) => this.filters.every((filter) => filter(database, row)))

    if (this.operation === 'insert' || this.operation === 'upsert') {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload]
      const output: LocalRow[] = []
      for (const item of incoming) {
        const row: LocalRow = { id: item.id ?? createLocalId(), created_at: item.created_at ?? nowIso(), ...item }
        if (this.table === 'missed_bus_requests') {
          if (tableRows.some((existing) => existing.student_user_id === row.student_user_id
            && ['open', 'matching'].includes(existing.status))) return failure('You already have an active missed-bus request.')
          row.requested_at ??= row.created_at
        }
        if (this.table === 'vehicles' && tableRows.some((vehicle) => vehicle.registration_number === row.registration_number))
          return failure('Registration number already in use')
        if (['stops', 'public_transport_stops'].includes(this.table) && tableRows.some((stop) => stop.route_id === row.route_id && stop.sequence_number === row.sequence_number))
          return failure('Stop sequence already in use')
        if (this.table === 'trips' && tableRows.some((trip) => trip.route_id === row.route_id && trip.service_date === row.service_date &&
          trip.departure_time.slice(0, 5) === row.departure_time.slice(0, 5)))
          return failure('Route already scheduled at that time')
        if (this.table === 'drivers' && tableRows.some((driver) => driver.user_id !== row.user_id && driver.license_number === row.license_number))
          return failure('License already in use')
        const index = tableRows.findIndex((existing) => this.table === 'drivers'
          ? existing.user_id === row.user_id
          : (existing.id ?? existing.user_id) === (row.id ?? row.user_id))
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
      const change = this.payload
      if (this.table === 'public_transport_stops' && !Array.isArray(change) && change.sequence_number != null &&
        matched.some((row) => tableRows.some((stop) => stop.id !== row.id && stop.route_id === row.route_id &&
          stop.sequence_number === change.sequence_number))) return failure('Stop sequence already in use')
      matched.forEach((row) => Object.assign(row, this.payload))
      await writeLocalDatabase(database)
      if (!this.one) return { data: null, error: null }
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
  return {
    id: row.id,
    email: row.email,
    aud: 'authenticated',
    role: 'authenticated',
    user_metadata: { fullName: row.full_name },
    app_metadata: { role: row.role },
  }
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

function getEmergencyPickup(database: LocalDatabase, tripId: string) {
  const trip = rows(database, 'trips').find((item) => item.id === tripId)
  return rows(database, 'stops').find((stop) => stop.route_id === trip?.route_id && stop.sequence_number === 1)
}

function getEmergencyContext(database: LocalDatabase, recommendation: LocalRow) {
  const request = rows(database, 'missed_bus_requests').find((item) => item.id === recommendation.missed_bus_request_id)
  const bookingShape = { student_user_id: request?.student_user_id, trip_id: recommendation.trip_id, pickup_stop_id: getEmergencyPickup(database, recommendation.trip_id)?.id }
  return getBookingContext(database, bookingShape)
}

export async function getSessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  try {
    const headerStore = await headers()
    const proto = (headerStore.get('x-forwarded-proto') ?? '').split(',')[0]?.trim().toLowerCase()
    const origin = headerStore.get('origin') ?? ''
    const referer = headerStore.get('referer') ?? ''
    const forwardedHost = headerStore.get('x-forwarded-host') ?? ''
    const host = headerStore.get('host') ?? ''
    const activeHost = forwardedHost || host
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(activeHost)
    const isHostedIframe = activeHost.includes('.run.app')
    const isHttps =
      proto === 'https' ||
      origin.startsWith('https://') ||
      referer.startsWith('https://') ||
      isHostedIframe ||
      (process.env.NODE_ENV === 'production' && !isLocalHost)

    if (isHttps && isHostedIframe) {
      return {
        httpOnly: true,
        sameSite: 'none' as const,
        secure: true,
        partitioned: true,
        path: '/',
        maxAge,
      }
    }

    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: isHttps,
      path: '/',
      maxAge,
    }
  } catch {
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: false,
      path: '/',
      maxAge,
    }
  }
}

function resolveSessionUser(database: LocalDatabase, cookieStore: any) {
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value
  const payload = verifySignedSessionToken(rawToken)
  if (!payload) return null

  const row = rows(database, 'users').find((item) => item.id === payload.sub)
  if (!row) return null
  if ((row.session_version ?? 1) !== payload.ver) return null
  return { row, payload }
}

export async function issueLocalUserSession(userRow: LocalRow, cookieStore?: any) {
  const store = cookieStore ?? (await cookies())
  const token = createSignedSessionToken(userRow.id, userRow.session_version ?? 1)
  store.set(SESSION_COOKIE_NAME, token, await getSessionCookieOptions())
}

export async function createLocalClient() {
  const cookieStore = await cookies()
  const readSnapshot = () => withLocalDatabase(async (database) => database)
  const auth = {
    async getUser() {
      const database = await readSnapshot()
      const session = resolveSessionUser(database, cookieStore)
      if (!session) {
        return { data: { user: null }, error: { message: 'Not authenticated' } }
      }
      if (shouldRefreshSession(session.payload)) {
        try {
          await issueLocalUserSession(session.row, cookieStore)
        } catch {
          // Ignore cookie writes during RSC static/render phases
        }
      }
      return { data: { user: authUser(session.row) }, error: null }
    },
    async signInWithPassword(input: { email: string; password: string }) {
      const database = await readSnapshot()
      const normalizedEmail = input.email.trim().toLowerCase()
      const row = rows(database, 'users').find((item) => item.email.toLowerCase() === normalizedEmail)
      if (!row) return failure('Invalid login credentials')
      const valid = await verifyPassword(input.password, row.passwordHash)
      if (!valid) return failure('Invalid login credentials')
      await issueLocalUserSession(row, cookieStore)
      return { data: { user: authUser(row), session: { user: authUser(row) } }, error: null }
    },
    async signUp(input: any) {
      return withLocalDatabase(async (database) => {
        const metadata = input.options?.data ?? {}
        const normalizedEmail = String(input.email ?? '').trim().toLowerCase()
        const studentNumber = String(metadata.studentNumber ?? '').trim()
        const collegeId = String(metadata.collegeId ?? '')

        if (!normalizedEmail || !String(input.password ?? '') || String(input.password).length < 8) {
          return failure('Valid email and password (8+ characters) are required')
        }
        if (rows(database, 'users').some((item) => item.email.toLowerCase() === normalizedEmail)) {
          return failure('Email already registered')
        }
        const verifiedCollege = rows(database, 'colleges').find(
          (college) => college.id === collegeId && college.verification_status === 'verified',
        )
        if (!verifiedCollege) {
          return failure('Select a verified college')
        }
        if (
          rows(database, 'students').some(
            (student) =>
              student.college_id === collegeId &&
              String(student.student_number ?? '').trim().toLowerCase() === studentNumber.toLowerCase(),
          )
        ) {
          return failure('This student number is already registered for the selected college')
        }

        const id = createLocalId()
        const passwordHash = await hashPassword(String(input.password))
        const user = {
          id,
          role: 'student',
          full_name: String(metadata.fullName ?? 'RouteBridge Student').trim() || 'RouteBridge Student',
          email: normalizedEmail,
          passwordHash,
          is_active: true,
          college_id: collegeId,
          session_version: 1,
        }
        appendRow(database, 'users', user)
        appendRow(database, 'students', {
          user_id: id,
          college_id: collegeId,
          student_number: studentNumber,
          verification_status: 'pending',
        })
        await writeLocalDatabase(database)
        await issueLocalUserSession(user, cookieStore)
        return { data: { user: authUser(user), session: { user: authUser(user) } }, error: null }
      })
    },
    async signOut() {
      return withLocalDatabase(async (database) => {
        const session = resolveSessionUser(database, cookieStore)
        if (session) {
          session.row.session_version = (session.row.session_version ?? 1) + 1
          await writeLocalDatabase(database)
        }
        cookieStore.set(SESSION_COOKIE_NAME, '', await getSessionCookieOptions(0))
        return { error: null }
      })
    },
  }
  return {
    auth,
    from: (table: string) => new LocalQuery(table),
    rpc: (name: string, args: any = {}) => {
      const result = withLocalDatabase((database) => runRpc(database, cookieStore, name, args))
      return Object.assign(result, { single: () => result })
    },
  }
}

function hasActivePartnership(database: LocalDatabase, collegeA: string, collegeB: string, routeId: string) {
  return rows(database, 'college_partnerships').some((item) => allowsPartnerRoute(item, collegeA, collegeB, routeId))
}

function isEmergencyTripAvailable(database: LocalDatabase, trip: LocalRow, originalTripId: string, student: LocalRow) {
  const original = rows(database, 'trips').find((row) => row.id === originalTripId)
  const route = rows(database, 'routes').find((row) => row.id === trip.route_id)
  return original && route?.is_emergency && trip.id !== original.id && trip.vehicle_id !== original.vehicle_id
    && canReserveTrip(trip) && route?.status === 'active' && route.college_id === student.college_id
    && student.verification_status === 'verified' && getEmergencyPickup(database, trip.id)
    && rows(database, 'vehicles').some((row) => row.id === trip.vehicle_id && row.status === 'active')
    && rows(database, 'drivers').some((row) => row.user_id === trip.driver_user_id && row.verification_status === 'verified')
    && relationRows(database, 'trips', trip, 'seat_capacity')[0].available_seats > 0
}

async function runRpc(database: LocalDatabase, cookieStore: any, name: string, args: any) {
  const session = resolveSessionUser(database, cookieStore)
  const currentUser = session?.row ?? null
  if (!currentUser || !currentUser.is_active) {
    return failure('Authentication required')
  }
  const currentUserId = currentUser.id
  const now = nowIso()
  const clock = getServiceClock()

  if (name === 'reset_demo_data') {
    if (currentUser.role !== 'super_admin') return failure('Only the super admin can reset demo data')
    const nextVersion = (currentUser.session_version ?? 1) + 1
    const cleanSeed = await buildCleanSeedDatabase({
      userId: currentUser.id,
      sessionVersion: nextVersion,
    })
    cleanSeed.audit_logs.push({
      id: createLocalId(),
      actor_id: currentUser.id,
      action: 'demo_reset',
      entity_type: 'system',
      entity_id: currentUser.id,
      metadata: { scope: 'local_demo' },
      created_at: now,
    })
    await writeLocalDatabase(cleanSeed)
    const updatedAdmin = cleanSeed.users.find((u: LocalRow) => u.id === currentUser.id)
    if (updatedAdmin) {
      await issueLocalUserSession(updatedAdmin, cookieStore)
    }
    return { data: true, error: null }
  }

  if (name === 'notify_user') {
    if (!['college_admin', 'partner_admin', 'operator', 'driver', 'public_transport_admin', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized notification action')
    }
    if (!UUID_PATTERN.test(String(args.recipient_id ?? ''))) {
      return failure('Invalid notification recipient')
    }
    appendRow(database, 'notifications', {
      id: createLocalId(),
      recipient_user_id: args.recipient_id,
      notification_type: String(args.notification_kind ?? 'notice'),
      title: String(args.notification_title ?? 'RouteBridge notification'),
      message: String(args.notification_message ?? ''),
      data: args.notification_data ?? {},
      read_at: null,
      created_at: now,
    })
    await writeLocalDatabase(database)
    return { data: true, error: null }
  }

  if (name === 'write_audit_log') {
    appendRow(database, 'audit_logs', {
      id: createLocalId(),
      actor_id: currentUserId,
      action: String(args.action_name ?? 'action'),
      entity_type: String(args.entity_name ?? 'entity'),
      entity_id: args.entity_identifier ?? null,
      metadata: args.metadata_value ?? {},
      created_at: now,
    })
    await writeLocalDatabase(database)
    return { data: true, error: null }
  }

  if (name === 'get_verified_candidate_trips') {
    if (currentUser.role !== 'student') return failure('Student access required')
    const student = rows(database, 'students').find(
      (item) => item.user_id === currentUserId && item.verification_status === 'verified',
    )
    if (!student) return failure('Only verified students can view fallback candidates')
    const data = rows(database, 'trips')
      .filter((trip) => trip.id !== args.excluded_trip_id && canReserveTrip(trip, clock))
      .flatMap((trip) => {
        const route = rows(database, 'routes').find((item) => item.id === trip.route_id && item.status === 'active')
        if (!route) return []
        const same = route.college_id === student.college_id
        const linked = !same && hasActivePartnership(database, student.college_id, route.college_id, route.id)
        if (!same && !linked) return []
        const emergency = route.is_emergency
        if (emergency && !isEmergencyTripAvailable(database, trip, args.excluded_trip_id, student)) return []
        const capacity = relationRows(database, 'trips', trip, 'seat_capacity')[0]
        return [{
          trip_id: trip.id,
          recommendation_type: emergency ? 'emergency_transport' : same ? 'same_college' : 'partner_college',
          route_name: route.name,
          origin_name: route.origin_name,
          destination_name: route.destination_name,
          departure_time: trip.departure_time,
          trip_status: trip.status,
          available_seats: capacity.available_seats,
          total_seats: capacity.total_seats,
        }]
      })
    return { data, error: null }
  }

  if (name === 'close_missed_request') {
    const request = rows(database, 'missed_bus_requests').find((item) =>
      item.id === args.request_id && item.student_user_id === currentUserId)
    if (!request || currentUser.role !== 'student') return failure('Request not found')
    if (request.status === 'cancelled') return { data: true, error: null }
    const hasBooking = rows(database, 'bookings').some((booking) =>
      booking.missed_bus_request_id === request.id && ['requested', 'waitlisted', 'approved', 'boarded'].includes(booking.status))
    const offerIds = new Set(rows(database, 'alternative_recommendations')
      .filter((offer) => offer.missed_bus_request_id === request.id).map((offer) => offer.id))
    const hasApproval = rows(database, 'approvals').some((approval) =>
      approval.entity_type === 'emergency_transport' && approval.status === 'pending' && offerIds.has(approval.entity_id))
    if (hasBooking || hasApproval || !['open', 'matching'].includes(request.status)) return { data: false, error: null }

    request.status = 'cancelled'
    request.updated_at = nowIso()
    await writeLocalDatabase(database)
    return { data: true, error: null }
  }

  if (name === 'request_booking') {
    if (currentUser.role !== 'student') return failure('Student access required')
    const student = rows(database, 'students').find(
      (item) => item.user_id === currentUserId && item.verification_status === 'verified',
    )
    if (!student) return failure('Only verified students can request transport')

    const recommendation = rows(database, 'alternative_recommendations').find(
      (item) => item.id === args.p_recommendation_id,
    )
    if (!recommendation) return failure('Recommendation is no longer available')

    const missedRequest = rows(database, 'missed_bus_requests').find(
      (item) => item.id === recommendation.missed_bus_request_id && item.student_user_id === currentUserId,
    )
    if (!missedRequest || !['open', 'matching'].includes(missedRequest.status)) return failure('Recommendation is outside your request scope')

    if (recommendation.recommendation_type === 'emergency_transport') {
      const emergencyTripId = recommendation.trip_id
      const emergencyTrip = rows(database, 'trips').find((row) => row.id === emergencyTripId)
      if (!emergencyTrip || !isEmergencyTripAvailable(database, emergencyTrip, missedRequest.original_trip_id, student)) {
        return failure('Emergency transport is no longer available')
      }
      const existingBooking = rows(database, 'bookings').find(
        (item) => item.student_user_id === currentUserId && item.trip_id === emergencyTripId && ['requested', 'approved', 'boarded'].includes(item.status),
      )
      if (existingBooking) {
        return {
          data: { result_type: 'booking', booking_id: existingBooking.id, booking_code: existingBooking.booking_code, booking_status: existingBooking.status, approval_id: null },
          error: null,
        }
      }
      const pendingApproval = rows(database, 'approvals').find(
        (item) => item.requested_by === currentUserId && item.entity_type === 'emergency_transport' && item.entity_id === recommendation.id && item.status === 'pending',
      )
      if (pendingApproval) {
        return {
          data: { result_type: 'approval', booking_id: null, booking_code: null, booking_status: null, approval_id: pendingApproval.id },
          error: null,
        }
      }
      if (recommendation.status !== 'available') return failure('This emergency transport option is no longer available')
      const approvalId = createLocalId()
      const emergencyContext = getEmergencyContext(database, recommendation)
      appendRow(database, 'approvals', {
        id: approvalId,
        requested_by: currentUserId,
        reviewer_id: null,
        entity_type: 'emergency_transport',
        entity_id: recommendation.id,
        status: 'pending',
        notes: 'Awaiting college admin review.',
        requested_at: now,
        decided_at: null,
      })
      const emergencyMessage = `${emergencyContext.studentName} requested emergency transport after missing ${emergencyContext.routeName}. Pickup: ${emergencyContext.pickupStopName}. Trip: ${emergencyContext.originName} to ${emergencyContext.destinationName} at ${emergencyContext.departureTime}. Capacity: ${emergencyContext.totalSeats} seats, ${emergencyContext.availableSeats} available.`
      addCollegeNotifications(database, student.college_id, 'emergency_transport_requested', 'Emergency transport request', emergencyMessage, { approvalId, ...emergencyContext })
      await writeLocalDatabase(database)
      return { data: { result_type: 'approval', booking_id: null, booking_code: null, booking_status: null, approval_id: approvalId }, error: null }
    }

    if (!['same_college', 'partner_college'].includes(recommendation.recommendation_type)) {
      return failure('This option is not directly bookable')
    }

    const trip = rows(database, 'trips').find(
      (item) => item.id === recommendation.trip_id && canReserveTrip(item, clock),
    )
    if (!trip) return failure('The selected trip is no longer active')

    const route = rows(database, 'routes').find((item) => item.id === trip.route_id && item.status === 'active')
    if (!route || route.is_emergency || (route.college_id !== student.college_id && !hasActivePartnership(database, student.college_id, route.college_id, route.id))) {
      return failure('This route is outside your verified college scope')
    }

    const stop = rows(database, 'stops').find(
      (item) => item.id === args.p_pickup_stop_id && item.route_id === route.id,
    )
    if (!stop) return failure('Select a pickup stop from this route')

    const existing = rows(database, 'bookings').find(
      (item) => item.student_user_id === currentUserId && item.trip_id === trip.id && ['requested', 'approved', 'boarded', 'waitlisted'].includes(item.status),
    )
    if (existing) {
      return {
        data: { result_type: 'booking', booking_id: existing.id, booking_code: existing.booking_code, booking_status: existing.status, approval_id: null },
        error: null,
      }
    }

    const bookingId = createLocalId()
    const capacity = relationRows(database, 'trips', trip, 'seat_capacity')[0] ?? { available_seats: 0 }
    const status = capacity.available_seats > 0 ? 'requested' : 'waitlisted'
    const bookingCode = `RB-${rows(database, 'bookings').length + 1001}`
    const newBooking = {
      id: bookingId,
      booking_code: bookingCode,
      student_user_id: currentUserId,
      trip_id: trip.id,
      pickup_stop_id: stop.id,
      missed_bus_request_id: missedRequest.id,
      dropoff_stop_id: null,
      status,
      rejection_reason: null,
      requested_at: now,
      approved_at: null,
      boarded_at: null,
    }
    appendRow(database, 'bookings', newBooking)
    const context = getBookingContext(database, newBooking)
    const bookingMessage = `${context.studentName} (${context.studentEmail}) requested ${context.routeName} from ${context.originName} to ${context.destinationName}. Pickup: ${context.pickupStopName}. Departure: ${context.departureTime}. Seats: ${context.availableSeats} of ${context.totalSeats} available.`
    addCollegeNotifications(database, route.college_id, 'booking_requested', 'New booking request', bookingMessage, { bookingId, ...context })
    if (route.operator_id) {
      const operator = rows(database, 'operators').find((item) => item.id === route.operator_id)
      if (operator?.owner_user_id) addNotification(database, operator.owner_user_id, 'booking_requested', 'New booking request', bookingMessage, { bookingId, ...context })
    }
    await writeLocalDatabase(database)
    return { data: { result_type: 'booking', booking_id: bookingId, booking_code: bookingCode, booking_status: status, approval_id: null }, error: null }
  }

  if (name === 'request_direct_booking') {
    if (currentUser.role !== 'student') return failure('Only verified students can request transport')
    const student = rows(database, 'students').find(
      (item) => item.user_id === currentUserId && item.verification_status === 'verified',
    )
    if (!student) return failure('Only verified students can request transport')
    const trip = rows(database, 'trips').find(
      (item) => item.id === args.p_trip_id && canReserveTrip(item, clock),
    )
    if (!trip) return failure('The selected trip is not active')
    const route = rows(database, 'routes').find((item) => item.id === trip.route_id && item.status === 'active')
    if (!route || route.is_emergency || (route.college_id !== student.college_id && !hasActivePartnership(database, student.college_id, route.college_id, route.id))) {
      return failure('This route is outside your verified college scope')
    }
    const stop = rows(database, 'stops').find((item) => item.id === args.p_pickup_stop_id && item.route_id === route.id)
    if (!stop) return failure('Select a pickup stop from this route')
    const existing = rows(database, 'bookings').find(
      (item) => item.student_user_id === currentUserId && item.trip_id === trip.id && ['requested', 'approved', 'boarded', 'waitlisted'].includes(item.status),
    )
    if (existing) return failure('You already have an active booking request for this trip')
    const capacity = relationRows(database, 'trips', trip, 'seat_capacity')[0] ?? { available_seats: 0 }
    const status = capacity.available_seats > 0 ? 'requested' : 'waitlisted'
    const bookingId = createLocalId()
    const bookingCode = `RB-${rows(database, 'bookings').length + 1001}`
    const newBooking = {
      id: bookingId,
      booking_code: bookingCode,
      student_user_id: currentUserId,
      trip_id: trip.id,
      pickup_stop_id: stop.id,
      dropoff_stop_id: null,
      status,
      rejection_reason: null,
      requested_at: now,
      approved_at: null,
      boarded_at: null,
    }
    appendRow(database, 'bookings', newBooking)
    const context = getBookingContext(database, newBooking)
    const bookingMessage = `${context.studentName} (${context.studentEmail}) requested ${context.routeName} from ${context.originName} to ${context.destinationName}. Pickup: ${context.pickupStopName}. Departure: ${context.departureTime}. Seats: ${context.availableSeats} of ${context.totalSeats} available.`
    addCollegeNotifications(database, route.college_id, 'booking_requested', 'New booking request', bookingMessage, { bookingId, ...context })
    if (route.operator_id) {
      const operator = rows(database, 'operators').find((item) => item.id === route.operator_id)
      if (operator?.owner_user_id) addNotification(database, operator.owner_user_id, 'booking_requested', 'New booking request', bookingMessage, { bookingId, ...context })
    }
    await writeLocalDatabase(database)
    return { data: { result_type: 'booking', booking_id: bookingId, booking_code: bookingCode, booking_status: status, approval_id: null }, error: null }
  }

  if (name === 'review_booking_request') {
    if (!['college_admin', 'operator', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized booking review')
    }
    const booking = rows(database, 'bookings').find((item) => item.id === args.p_booking_id)
    if (!booking) return failure('Booking not found')
    if (!['requested', 'waitlisted'].includes(booking.status)) {
      return failure('This booking is no longer awaiting review')
    }
    const student = rows(database, 'students').find((item) => item.user_id === booking.student_user_id)
    const trip = rows(database, 'trips').find((item) => item.id === booking.trip_id)
    const route = trip ? rows(database, 'routes').find((item) => item.id === trip.route_id) : null
    if (currentUser.role === 'college_admin') {
      const sameCollege = student?.college_id === currentUser.college_id || route?.college_id === currentUser.college_id
      if (!sameCollege) return failure('Booking is outside your college scope')
    } else if (currentUser.role === 'operator') {
      const operator = rows(database, 'operators').find((item) => item.owner_user_id === currentUserId)
      if (!operator || route?.operator_id !== operator.id) return failure('Booking is outside your operator scope')
    }

    if (args.p_decision === 'rejected') {
      const reason = String(args.p_rejection_reason ?? '').trim()
      if (!reason) return failure('A rejection reason is required')
      booking.status = 'rejected'
      booking.rejection_reason = reason
      booking.approved_at = null
    } else if (args.p_decision === 'approved') {
      if (!trip || !canReserveTrip(trip, clock) || route?.status !== 'active' || student?.verification_status !== 'verified') {
        return failure('This departure is no longer available')
      }
      if (route.college_id !== student.college_id && !hasActivePartnership(database, student.college_id, route.college_id, route.id)) {
        return failure('This partnership is no longer active')
      }
      const request = rows(database, 'missed_bus_requests').find((row) => row.id === booking.missed_bus_request_id)
      if (request && !['open', 'matching'].includes(request.status)) return failure('This missed-bus request is closed')
      const capacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : null
      // Waitlisted requests do not yet hold a seat; verify capacity before promoting.
      if (booking.status === 'waitlisted' && (!capacity || capacity.available_seats < 1)) {
        const context = getBookingContext(database, booking)
        return { data: { booking_status: 'waitlisted', available_seats: context.availableSeats }, error: null }
      }
      if (request) {
        request.status = 'resolved'
        request.resolved_booking_id = booking.id
        request.resolved_at = now
      }
      booking.status = 'approved'
      booking.rejection_reason = null
      booking.approved_at = now
    } else {
      return failure('Invalid booking decision')
    }

    const context = getBookingContext(database, booking)
    const reviewMessage = `${context.routeName} from ${context.originName} to ${context.destinationName} at ${context.departureTime} is ${booking.status}. Seats remaining: ${context.availableSeats} of ${context.totalSeats}.`
    addStudentNotifications(database, booking.student_user_id, `booking_${booking.status}`, `Booking ${booking.status}`, reviewMessage, { bookingId: booking.id, ...context })
    appendRow(database, 'audit_logs', { id: createLocalId(), actor_id: currentUserId, action: `booking_${booking.status}`, entity_type: 'booking', entity_id: booking.id, metadata: {}, created_at: now })
    await writeLocalDatabase(database)
    return { data: { booking_status: booking.status, available_seats: context.availableSeats }, error: null }
  }

  if (name === 'cancel_booking') {
    if (currentUser.role !== 'student') return failure('Only students can cancel their booking')
    const booking = rows(database, 'bookings').find(
      (item) => item.id === args.p_booking_id && item.student_user_id === currentUserId,
    )
    if (!booking || !['requested', 'approved', 'waitlisted'].includes(booking.status)) {
      return failure('This booking cannot be cancelled')
    }
    const context = getBookingContext(database, booking)
    const releasedSeat = ['requested', 'approved'].includes(booking.status) ? 1 : 0
    booking.status = 'cancelled'
    addStudentNotifications(
      database,
      booking.student_user_id,
      'booking_cancelled',
      'Booking cancelled',
      `${context.routeName} booking ${booking.booking_code} was cancelled. ${releasedSeat ? 'One seat is available again. ' : ''}Seats: ${context.availableSeats + releasedSeat} of ${context.totalSeats} available.`,
      { bookingId: booking.id, ...context },
    )
    await writeLocalDatabase(database)
    return { data: 'cancelled', error: null }
  }

  if (name === 'get_booking_requests') {
    if (!['college_admin', 'operator', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized booking request access')
    }
    const operator = currentUser.role === 'operator'
      ? rows(database, 'operators').find((item) => item.owner_user_id === currentUserId)
      : null
    const data = rows(database, 'bookings')
      .filter((booking) => ['requested', 'waitlisted'].includes(booking.status))
      .filter((booking) => {
        const student = rows(database, 'students').find((item) => item.user_id === booking.student_user_id)
        const trip = rows(database, 'trips').find((item) => item.id === booking.trip_id)
        const route = trip && rows(database, 'routes').find((item) => item.id === trip.route_id)
        if (currentUser.role === 'super_admin') return true
        if (currentUser.role === 'college_admin') return student?.college_id === currentUser.college_id || route?.college_id === currentUser.college_id
        if (currentUser.role === 'operator') return Boolean(operator && route?.operator_id === operator.id)
        return false
      })
      .map((booking) => {
        const student = rows(database, 'students').find((item) => item.user_id === booking.student_user_id)
        const studentUser = rows(database, 'users').find((item) => item.id === booking.student_user_id)
        const trip = rows(database, 'trips').find((item) => item.id === booking.trip_id)
        const route = trip && rows(database, 'routes').find((item) => item.id === trip.route_id)
        const stop = rows(database, 'stops').find((item) => item.id === booking.pickup_stop_id)
        const capacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : null
        return {
          booking_id: booking.id,
          booking_code: booking.booking_code,
          student_name: studentUser?.full_name,
          student_email: studentUser?.email,
          student_number: student?.student_number,
          trip_id: trip?.id,
          route_name: route?.name,
          origin_name: route?.origin_name,
          destination_name: route?.destination_name,
          pickup_stop_name: stop?.name,
          departure_time: trip?.departure_time,
          booking_status: booking.status,
          requested_at: booking.requested_at,
          total_seats: capacity?.total_seats ?? 0,
          reserved_seats: capacity?.reserved_seats ?? 0,
          available_seats: capacity?.available_seats ?? 0,
        }
      })
    return { data, error: null }
  }

  if (name === 'get_driver_trips') {
    if (currentUser.role !== 'driver') return failure('Driver access required')
    const driver = rows(database, 'drivers').find(
      (item) => item.user_id === currentUserId && item.verification_status === 'verified',
    )
    if (!driver) return failure('Only verified drivers can view assigned trips')
    const data = rows(database, 'trips')
      .filter((trip) => trip.driver_user_id === currentUserId && trip.service_date === clock.date)
      .map((trip) => {
        const route = rows(database, 'routes').find((item) => item.id === trip.route_id)
        const vehicle = rows(database, 'vehicles').find((item) => item.id === trip.vehicle_id)
        return {
          trip_id: trip.id,
          route_name: route?.name,
          origin_name: route?.origin_name,
          destination_name: route?.destination_name,
          vehicle_name: vehicle?.name,
          registration_number: vehicle?.registration_number,
          service_date: trip.service_date,
          departure_time: trip.departure_time,
          trip_status: trip.status,
          started_at: trip.started_at,
          completed_at: trip.completed_at,
        }
      })
    return { data, error: null }
  }

  if (name === 'get_driver_manifest') {
    if (currentUser.role !== 'driver') return failure('Driver access required')
    const trip = rows(database, 'trips').find((item) => item.id === args.p_trip_id && item.driver_user_id === currentUserId)
    if (!trip) return failure('This trip is outside your assigned schedule')
    const data = rows(database, 'bookings')
      .filter((item) => item.trip_id === trip.id && ['approved', 'boarded', 'completed', 'no_show'].includes(item.status))
      .map((item) => {
        const student = rows(database, 'students').find((row) => row.user_id === item.student_user_id)
        const user = rows(database, 'users').find((row) => row.id === item.student_user_id)
        return {
          booking_id: item.id,
          booking_code: item.booking_code,
          student_name: user?.full_name,
          student_number: student?.student_number,
          pickup_stop_name: rows(database, 'stops').find((row) => row.id === item.pickup_stop_id)?.name,
          dropoff_stop_name: rows(database, 'stops').find((row) => row.id === item.dropoff_stop_id)?.name ?? null,
          booking_status: item.status,
        }
      })
    return { data, error: null }
  }

  if (name === 'start_driver_trip' || name === 'complete_driver_trip') {
    if (currentUser.role !== 'driver') return failure('Driver access required')
    const trip = rows(database, 'trips').find(
      (item) => item.id === args.p_trip_id && item.driver_user_id === currentUserId,
    )
    if (!trip) return failure('Trip not found')
    if (name === 'start_driver_trip' && !['scheduled', 'boarding'].includes(trip.status)) {
      return failure('Only scheduled trips can be started')
    }
    if (name === 'complete_driver_trip' && !['boarding', 'in_progress'].includes(trip.status)) {
      return failure('Only active trips can be completed')
    }
    trip.status = name === 'start_driver_trip' ? 'in_progress' : 'completed'
    trip.started_at = name === 'start_driver_trip' ? now : trip.started_at
    trip.completed_at = name === 'complete_driver_trip' ? now : null
    rows(database, 'bookings')
      .filter((booking) => booking.trip_id === trip.id && ['requested', 'approved', 'boarded'].includes(booking.status))
      .forEach((booking) =>
        addStudentNotifications(
          database,
          booking.student_user_id,
          `trip_${trip.status}`,
          `Trip ${trip.status.replace('_', ' ')}`,
          `Your assigned shuttle trip is now ${trip.status.replace('_', ' ')}.`,
          { tripId: trip.id },
        ),
      )
    await writeLocalDatabase(database)
    return { data: trip.status, error: null }
  }

  if (['mark_booking_boarded', 'mark_booking_completed', 'mark_booking_no_show'].includes(name)) {
    if (currentUser.role !== 'driver') return failure('Driver access required')
    const booking = rows(database, 'bookings').find((item) => item.id === args.p_booking_id)
    if (!booking) return failure('Booking not found')
    const trip = rows(database, 'trips').find(
      (item) => item.id === booking.trip_id && item.driver_user_id === currentUserId,
    )
    if (!trip) return failure('This passenger is outside your assigned trip')

    if (name === 'mark_booking_boarded' || name === 'mark_booking_no_show') {
      if (booking.status !== 'approved') return failure('Only approved bookings can be marked boarded or no-show')
      if (!['boarding', 'in_progress'].includes(trip.status)) return failure('Start the trip before updating boarding')
    } else if (name === 'mark_booking_completed') {
      if (booking.status !== 'boarded') return failure('Only boarded passengers can be marked dropped off')
      if (!['boarding', 'in_progress', 'completed'].includes(trip.status)) return failure('Trip state does not permit drop-off')
    }

    booking.status = name === 'mark_booking_boarded' ? 'boarded' : name === 'mark_booking_completed' ? 'completed' : 'no_show'
    if (booking.status === 'boarded') booking.boarded_at = now
    const title = booking.status === 'boarded' ? 'Student boarded' : booking.status === 'completed' ? 'Trip completed' : 'No-show recorded'
    addStudentNotifications(
      database,
      booking.student_user_id,
      `booking_${booking.status}`,
      title,
      `Your booking status is now ${booking.status.replace('_', ' ')}.`,
      { bookingId: booking.id },
    )
    await writeLocalDatabase(database)
    return { data: booking.status, error: null }
  }

  if (name === 'report_incident') {
    if (!['student', 'driver', 'operator', 'college_admin', 'partner_admin', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized incident report')
    }
    let resolvedTripId: string | null = args.trip_identifier ?? null
    const resolvedBookingId: string | null = args.booking_identifier ?? null
    let booking: LocalRow | undefined
    if (resolvedBookingId) {
      booking = rows(database, 'bookings').find((item) => item.id === resolvedBookingId)
      if (!booking) return failure('Referenced booking was not found')
      if (currentUser.role === 'student' && booking.student_user_id !== currentUserId) {
        return failure('Booking is outside your account')
      }
      if (!resolvedTripId) resolvedTripId = booking.trip_id
    }
    const trip = resolvedTripId ? rows(database, 'trips').find((item) => item.id === resolvedTripId) : null
    if (resolvedTripId && !trip) return failure('Referenced trip was not found')
    if (currentUser.role === 'driver' && trip && trip.driver_user_id !== currentUserId) {
      return failure('Referenced trip is outside your assigned schedule')
    }

    const id = createLocalId()
    appendRow(database, 'incidents', {
      id,
      reported_by_user_id: currentUserId,
      trip_id: resolvedTripId,
      booking_id: resolvedBookingId,
      incident_type: String(args.incident_kind ?? '').trim(),
      severity: String(args.incident_severity ?? 'low'),
      description: String(args.incident_description ?? '').trim(),
      status: 'open',
      created_at: now,
    })
    appendRow(database, 'audit_logs', {
      id: createLocalId(), actor_id: currentUserId, action: 'incident_reported', entity_type: 'incident',
      entity_id: id, metadata: { severity: args.incident_severity }, created_at: now,
    })
    const route = trip ? rows(database, 'routes').find((item) => item.id === trip.route_id) : null
    addCollegeNotifications(database, route?.college_id, 'incident_reported', 'Incident reported', 'A new transport incident needs review.', { incidentId: id })
    if (route?.college_id) {
      const recipients = rows(database, 'users').filter((user) =>
        user.role === 'partner_admin' && user.is_active && user.college_id === route.college_id)
      for (const recipient of recipients) {
        addNotification(database, recipient.id, 'incident_reported', 'Incident reported',
          'A new incident was reported on ' + route.name + '.', { incidentId: id, routeName: route.name })
      }
    }
    if (route?.operator_id) {
      const operator = rows(database, 'operators').find((item) => item.id === route.operator_id)
      if (operator?.owner_user_id) addNotification(database, operator.owner_user_id, 'incident_reported', 'Incident reported', 'A new transport incident needs review.', { incidentId: id })
    }
    await writeLocalDatabase(database)
    return { data: id, error: null }
  }

  if (name === 'update_incident_status') {
    if (!['college_admin', 'partner_admin', 'operator', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized incident update')
    }
    const incident = rows(database, 'incidents').find((item) => item.id === args.incident_identifier)
    if (!incident) return failure('Incident not found')
    const trip = incident.trip_id ? rows(database, 'trips').find((item) => item.id === incident.trip_id) : null
    const route = trip ? rows(database, 'routes').find((item) => item.id === trip.route_id) : null
    if (currentUser.role === 'operator') {
      const operator = rows(database, 'operators').find((item) => item.owner_user_id === currentUserId)
      if (!operator || (route && route.operator_id !== operator.id && incident.reported_by_user_id !== currentUserId)) {
        return failure('Incident is outside your operator scope')
      }
    } else if (currentUser.role === 'college_admin' || currentUser.role === 'partner_admin') {
      if (route && route.college_id !== currentUser.college_id && incident.reported_by_user_id !== currentUserId) {
        return failure('Incident is outside your college scope')
      }
    }
    incident.status = args.next_incident_status
    const note = typeof args.action_notes === 'string' ? args.action_notes.trim() : ''
    if (note) incident.description += '\nAction: ' + note
    if (incident.status === 'resolved' || incident.status === 'closed') {
      incident.resolved_by = currentUserId
      incident.resolved_at = nowIso()
    }
    appendRow(database, 'audit_logs', {
      id: createLocalId(), actor_id: currentUserId, action: 'incident_' + incident.status, entity_type: 'incident',
      entity_id: incident.id, metadata: { notes: note }, created_at: now,
    })
    if (incident.reported_by_user_id) {
      addNotification(database, incident.reported_by_user_id, 'incident_updated', 'Incident updated', `Your reported incident is now ${args.next_incident_status}.`, { incidentId: incident.id })
    }
    await writeLocalDatabase(database)
    return { data: incident.status, error: null }
  }

  if (name === 'update_trip_progress') {
    if (!['driver', 'operator', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized trip progress update')
    }
    const trip = rows(database, 'trips').find((item) => item.id === args.trip_identifier)
    if (!trip) return failure('Trip not found')
    if (currentUser.role === 'driver' && trip.driver_user_id !== currentUserId) {
      return failure('Trip is outside your assigned schedule')
    }
    if (currentUser.role === 'operator') {
      const operator = rows(database, 'operators').find((item) => item.owner_user_id === currentUserId)
      const route = rows(database, 'routes').find((item) => item.id === trip.route_id)
      if (!operator || route?.operator_id !== operator.id) return failure('Trip is outside your operator scope')
    }
    if (args.stop_identifier) {
      const validStop = rows(database, 'stops').find(
        (item) => item.id === args.stop_identifier && item.route_id === trip.route_id,
      )
      if (!validStop) return failure('Stop does not belong to this route')
    }
    const progressValue = Math.min(100, Math.max(0, Number(args.progress_value ?? 0)))
    const delayValue = Math.min(600, Math.max(0, Number(args.delay_value ?? 0)))
    const rawLat = args.latitude_value === null || args.latitude_value === undefined ? null : Number(args.latitude_value)
    const rawLng = args.longitude_value === null || args.longitude_value === undefined ? null : Number(args.longitude_value)
    if (rawLat !== null && (!Number.isFinite(rawLat) || rawLat < -90 || rawLat > 90)) {
      return failure('Invalid latitude value')
    }
    if (rawLng !== null && (!Number.isFinite(rawLng) || rawLng < -180 || rawLng > 180)) {
      return failure('Invalid longitude value')
    }
    const progress = rows(database, 'trip_progress').find((item) => item.trip_id === trip.id)
    if (progress) {
      Object.assign(progress, {
        current_stop_id: args.stop_identifier,
        progress_percent: progressValue,
        simulated_latitude: rawLat,
        simulated_longitude: rawLng,
        delay_minutes: delayValue,
      })
    } else {
      appendRow(database, 'trip_progress', {
        trip_id: trip.id,
        current_stop_id: args.stop_identifier,
        progress_percent: progressValue,
        simulated_latitude: rawLat,
        simulated_longitude: rawLng,
        delay_minutes: delayValue,
      })
    }
    rows(database, 'bookings')
      .filter((booking) => booking.trip_id === trip.id && ['requested', 'approved', 'boarded'].includes(booking.status))
      .forEach((booking) =>
        addStudentNotifications(
          database,
          booking.student_user_id,
          'trip_progress_updated',
          'Trip progress updated',
          `Your shuttle is ${progressValue}% through its route.`,
          { tripId: trip.id },
        ),
      )
    await writeLocalDatabase(database)
    return { data: true, error: null }
  }

  if (name === 'mark_notification_read') {
    const item = rows(database, 'notifications').find(
      (row) => row.id === args.notification_id && row.recipient_user_id === currentUserId,
    )
    if (!item) return failure('Notification not found')
    item.read_at = now
    await writeLocalDatabase(database)
    return { data: true, error: null }
  }

  if (name === 'request_partnership' || name === 'decide_partnership') {
    return handlePartnership(database, currentUser, name, args)
  }

  if (name === 'review_emergency_transport') {
    if (!['college_admin', 'operator', 'super_admin'].includes(currentUser.role)) {
      return failure('Unauthorized emergency review')
    }
    const item = rows(database, 'approvals').find((row) => row.id === args.approval_id && row.entity_type === 'emergency_transport')
    if (!item) return failure('Approval not found')
    if (item.status !== 'pending') return failure('This emergency request is no longer pending')
    if (item.requested_by === currentUserId && currentUser.role !== 'super_admin') {
      return failure('Cannot review your own emergency transport request')
    }

    const status = args.decision === 'approve' ? 'approved' : 'rejected'
    const recommendation = rows(database, 'alternative_recommendations').find((row) => row.id === item.entity_id)
    const request = recommendation ? rows(database, 'missed_bus_requests').find((row) => row.id === recommendation.missed_bus_request_id) : null
    if (!recommendation || !request) return failure('Emergency transport details are unavailable')

    const tripId = recommendation.trip_id
    const trip = rows(database, 'trips').find((row) => row.id === tripId)
    const route = trip ? rows(database, 'routes').find((row) => row.id === trip.route_id) : null
    const student = rows(database, 'students').find((row) => row.user_id === request.student_user_id)

    if (currentUser.role === 'college_admin' && student?.college_id !== currentUser.college_id && route?.college_id !== currentUser.college_id) {
      return failure('Emergency request is outside your college scope')
    }
    if (currentUser.role === 'operator') {
      const operator = rows(database, 'operators').find((op) => op.owner_user_id === currentUserId)
      if (!operator || route?.operator_id !== operator.id) return failure('Emergency request is outside your operator scope')
    }

    if (status === 'approved' && (!['open', 'matching'].includes(request.status) || !trip || !student
      || !isEmergencyTripAvailable(database, trip, request.original_trip_id, student))) {
      return failure('Emergency transport is no longer available')
    }
    const pickupStopId = getEmergencyPickup(database, tripId)?.id
    const existingBooking = rows(database, 'bookings').find(
      (row) => row.student_user_id === request.student_user_id && row.trip_id === tripId && ['requested', 'approved', 'boarded'].includes(row.status),
    )
    const capacity = trip ? relationRows(database, 'trips', trip, 'seat_capacity')[0] : null

    if (status === 'approved' && existingBooking) return failure('The student already has a booking for this trip')
    if (status === 'approved' && (!trip || !pickupStopId || !capacity || capacity.available_seats < 1)) {
      return failure('No seat is available for this emergency transport request')
    }

    let booking = existingBooking
    if (status === 'approved' && !booking) {
      booking = {
        id: createLocalId(),
        booking_code: `RB-${rows(database, 'bookings').length + 1001}`,
        student_user_id: request.student_user_id,
        trip_id: tripId,
        pickup_stop_id: pickupStopId,
        dropoff_stop_id: null,
        status: 'approved',
        rejection_reason: null,
        requested_at: now,
        approved_at: now,
        boarded_at: null,
      }
      appendRow(database, 'bookings', booking)
    }

    rows(database, 'approvals')
      .filter((row) => row.entity_type === 'emergency_transport' && row.entity_id === item.entity_id && row.requested_by === item.requested_by && row.status === 'pending')
      .forEach((row) => {
        row.status = status
        row.reviewer_id = currentUserId
        row.decided_at = now
        row.notes = args.decision_notes
      })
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
    addStudentNotifications(
      database,
      item.requested_by,
      `emergency_transport_${status}`,
      `Emergency transport ${status}`,
      decisionMessage,
      { approvalId: item.id, bookingId: booking?.id ?? null, bookingCode: booking?.booking_code ?? null, ...(emergencyContext ?? {}) },
    )
    appendRow(database, 'audit_logs', { id: createLocalId(), actor_id: currentUserId, action: `emergency_transport_${status}`, entity_type: 'approval', entity_id: item.id, metadata: {}, created_at: now })
    await writeLocalDatabase(database)
    return { data: status, error: null }
  }

  if (name === 'get_routebridge_analytics') {
    const allBookings = rows(database, 'bookings')
    const decided = allBookings.filter((b) => ['approved', 'boarded', 'completed', 'rejected'].includes(b.status))
    const approvedCount = allBookings.filter((b) => ['approved', 'boarded', 'completed'].includes(b.status)).length
    const approvalRate = decided.length ? Number((approvedCount / decided.length).toFixed(2)) : 0
    const allTrips = rows(database, 'trips')
    let totalSeats = 0
    let reservedSeats = 0
    for (const trip of allTrips) {
      const cap = relationRows(database, 'trips', trip, 'seat_capacity')[0]
      totalSeats += cap?.total_seats ?? 0
      reservedSeats += cap?.reserved_seats ?? 0
    }
    const seatUtilization = totalSeats > 0 ? Number((reservedSeats / totalSeats).toFixed(2)) : 0
    return {
      data: {
        route_usage: rows(database, 'routes').filter((row) => row.status === 'active').length,
        approval_rate: approvalRate,
        booking_volume: allBookings.length,
        incident_count: rows(database, 'incidents').length,
        seat_utilization: seatUtilization,
        missed_bus_requests: rows(database, 'missed_bus_requests').length,
        partner_route_usage: rows(database, 'college_partnerships').filter((p) => p.status === 'active').length,
        recommendation_usage: rows(database, 'alternative_recommendations').length,
      },
      error: null,
    }
  }

  return failure(`Local RPC ${name} is not implemented`)
}

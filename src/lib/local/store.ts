/* eslint-disable @typescript-eslint/no-explicit-any */

import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getServiceClock } from '../serviceClock'
import { emergencyRouteId } from '../security/localSeed'

import { hashPassword, isPasswordHash } from '@/lib/security/password'

export type LocalRow = Record<string, any>
type LocalMetadata = {
  mode: string
  timezone: string
  mapArea: string
  demoPassword?: string
}

export interface LocalDatabase {
  meta: LocalMetadata
  [table: string]: LocalRow[] | LocalMetadata
}

const dataPath = path.join(process.cwd(), 'data', 'routebridge.local.json')
const REMOVED_LEGACY_PII_IDS = new Set(['15ab66ee-3892-49bb-bc0d-f432a33954d4'])
const REMOVED_LEGACY_EMAILS = new Set(['muhammadwaqas.dev99@gmail.com'])

const localState = globalThis as typeof globalThis & { routeBridgeQueue?: Promise<void> }

export function withLocalDatabase<T>(operation: (database: LocalDatabase) => Promise<T>) {
  const previous = localState.routeBridgeQueue ?? Promise.resolve()
  const result = previous.then(readLocalDatabase).then(operation)
  localState.routeBridgeQueue = result.then(() => undefined, () => undefined)
  return result
}

function formatStoredTime(value: string | null | undefined) {
  if (!value) return 'time unavailable'
  const [hourValue, minuteValue] = value.split(':').map(Number)
  if (Number.isNaN(hourValue) || Number.isNaN(minuteValue)) return value
  return `${hourValue % 12 || 12}:${String(minuteValue).padStart(2, '0')} ${hourValue >= 12 ? 'PM' : 'AM'}`
}

interface NotificationTables {
  notifications: { notification_type: string; data?: Record<string, unknown>; message: string }
  bookings: { id: string; student_user_id: string; trip_id: string; pickup_stop_id: string; status: string }
  users: { id: string; full_name: string; email: string }
  students: { user_id: string; student_number: string }
  trips: { id: string; route_id: string; vehicle_id: string; departure_time: string }
  routes: { id: string; name: string; origin_name: string; destination_name: string }
  stops: { id: string; route_id: string; sequence_number: number; name: string }
  vehicles: { id: string; seat_capacity: number }
  approvals: { id: string; entity_id: string; status: string }
  alternative_recommendations: { id: string; missed_bus_request_id: string; trip_id: string | null }
  missed_bus_requests: { id: string; student_user_id: string }
}

function notificationRows<K extends keyof NotificationTables>(database: LocalDatabase, table: K) {
  return rows(database, table) as NotificationTables[K][]
}

function enrichNotifications(database: LocalDatabase) {
  const notifications = notificationRows(database, 'notifications')
  const bookings = notificationRows(database, 'bookings')
  const users = notificationRows(database, 'users')
  const students = notificationRows(database, 'students')
  const trips = notificationRows(database, 'trips')
  const routes = notificationRows(database, 'routes')
  const stops = notificationRows(database, 'stops')
  const vehicles = notificationRows(database, 'vehicles')
  const approvals = notificationRows(database, 'approvals')
  const recommendations = notificationRows(database, 'alternative_recommendations')
  const missedBusRequests = notificationRows(database, 'missed_bus_requests')

  notifications.forEach((notification) => {
    const data = notification.data ?? {}
    const booking = typeof data.bookingId === 'string' ? bookings.find((row) => row.id === data.bookingId) : null
    if (booking) {
      const student = students.find((row) => row.user_id === booking.student_user_id)
      const studentUser = users.find((row) => row.id === booking.student_user_id)
      const trip = trips.find((row) => row.id === booking.trip_id)
      const route = trip ? routes.find((row) => row.id === trip.route_id) : null
      const stop = stops.find((row) => row.id === booking.pickup_stop_id)
      const vehicle = trip ? vehicles.find((row) => row.id === trip.vehicle_id) : null
      const activeBookings = bookings.filter((row) => row.trip_id === booking.trip_id && ['requested', 'approved', 'boarded'].includes(row.status))
      const totalSeats = vehicle?.seat_capacity ?? 0
      const readableData = {
        ...data,
        studentName: studentUser?.full_name,
        studentEmail: studentUser?.email,
        studentNumber: student?.student_number,
        routeName: route?.name,
        originName: route?.origin_name,
        destinationName: route?.destination_name,
        pickupStopName: stop?.name,
        departureTime: trip?.departure_time,
        totalSeats,
        reservedSeats: activeBookings.length,
        availableSeats: Math.max(0, totalSeats - activeBookings.length),
      }
      const action = notification.notification_type.startsWith('booking_')
        ? notification.notification_type.slice('booking_'.length).replaceAll('_', ' ')
        : booking.status.replaceAll('_', ' ')
      notification.data = readableData
      notification.message = `${studentUser?.full_name ?? 'Student'}'s booking for ${route?.name ?? 'the shuttle'} from ${route?.origin_name ?? 'origin'} to ${route?.destination_name ?? 'destination'} at ${formatStoredTime(trip?.departure_time)} is ${action}. Seats: ${Math.max(0, totalSeats - activeBookings.length)} of ${totalSeats} available.`
    }

    const approval = typeof data.approvalId === 'string' ? approvals.find((row) => row.id === data.approvalId) : null
    const recommendation = approval ? recommendations.find((row) => row.id === approval.entity_id) : null
    const request = recommendation ? missedBusRequests.find((row) => row.id === recommendation.missed_bus_request_id) : null
    if (approval && request) {
      const studentUser = users.find((row) => row.id === request.student_user_id)
      const trip = trips.find((row) => row.id === recommendation?.trip_id)
      const route = trip ? routes.find((row) => row.id === trip.route_id) : null
      const stop = stops.find((row) => row.route_id === trip?.route_id && row.sequence_number === 1)
      const vehicle = trip ? vehicles.find((row) => row.id === trip.vehicle_id) : null
      const activeBookings = bookings.filter((row) => row.trip_id === trip?.id && ['requested', 'approved', 'boarded'].includes(row.status))
      const totalSeats = vehicle?.seat_capacity ?? 0
      notification.data = {
        ...data,
        studentName: studentUser?.full_name,
        routeName: route?.name,
        originName: route?.origin_name,
        destinationName: route?.destination_name,
        pickupStopName: stop?.name,
        totalSeats,
        reservedSeats: activeBookings.length,
        availableSeats: Math.max(0, totalSeats - activeBookings.length),
      }
      notification.message = `${studentUser?.full_name ?? 'Student'} emergency transport request for ${route?.name ?? 'the shuttle'} from ${route?.origin_name ?? 'origin'} to ${route?.destination_name ?? 'destination'} at ${formatStoredTime(trip?.departure_time)} is ${approval.status}. Pickup: ${stop?.name ?? 'stop unavailable'}. Seats: ${Math.max(0, totalSeats - activeBookings.length)} of ${totalSeats} available.`
    }
  })
}

async function migrateLocalDatabase(database: LocalDatabase): Promise<boolean> {
  let changed = false

  if (database.meta && 'demoPassword' in database.meta) {
    delete database.meta.demoPassword
    changed = true
  }

  if (Array.isArray(database.users)) {
    const filteredUsers = database.users.filter((user: LocalRow) => {
      const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : ''
      if (REMOVED_LEGACY_PII_IDS.has(user.id) || REMOVED_LEGACY_EMAILS.has(email)) {
        changed = true
        return false
      }
      return true
    })
    database.users = filteredUsers

    for (const user of database.users) {
      if (typeof user.password === 'string' && !isPasswordHash(user.passwordHash)) {
        user.passwordHash = await hashPassword(user.password)
        changed = true
      }
      if ('password' in user) {
        delete user.password
        changed = true
      }
      if (typeof user.session_version !== 'number' || user.session_version < 1) {
        user.session_version = 1
        changed = true
      }
    }
  }

  if (Array.isArray(database.students)) {
    const before = database.students.length
    database.students = database.students.filter(
      (student: LocalRow) => !REMOVED_LEGACY_PII_IDS.has(student.user_id),
    )
    if (database.students.length !== before) {
      changed = true
    }
  }

  if (Array.isArray(database.missed_bus_requests)) {
    for (const req of database.missed_bus_requests) {
      if (req.reason === 'rgt afa adfaf afdas fdaf a df') {
        req.reason = 'Traffic delay on connector road caused missed morning shuttle.'
        changed = true
      }
    }
  }

  return changed
}

function prepareDemoService(database: LocalDatabase, today: string) {
  for (const route of rows(database, 'routes')) {
    route.is_emergency ??= route.id === emergencyRouteId
  }
  const trips = rows(database, 'trips')
  for (const trip of trips) {
    if (trip.service_date === 'today') trip.service_date = today
  }
  if (database.meta?.mode !== 'local-demo') return

  const templates = trips.filter((trip) =>
    /^60000000-0000-0000-0000-00000000000[123467]$/.test(trip.id) && trip.service_date < today,
  )
  for (const template of templates) {
    const id = today.replaceAll('-', '') + template.id.slice(8)
    if (trips.some((trip) => trip.id === id)) continue
    trips.push({
      ...template,
      id,
      service_date: today,
      status: 'scheduled',
      started_at: null,
      completed_at: null,
    })
  }

  for (const request of rows(database, 'missed_bus_requests')) {
    if (!['open', 'matching'].includes(request.status)) continue
    const original = trips.find((trip) => trip.id === request.original_trip_id)
    if (original && original.service_date < today) request.status = 'expired'
  }
}

export async function readLocalDatabase(): Promise<LocalDatabase> {
  const database = JSON.parse(await readFile(dataPath, 'utf8')) as LocalDatabase
  const migrated = await migrateLocalDatabase(database)
  prepareDemoService(database, getServiceClock().date)
  enrichNotifications(database)
  if (migrated) {
    await writeLocalDatabase(database)
  }
  return database
}

export async function writeLocalDatabase(database: LocalDatabase) {
  const payload = `${JSON.stringify(database, null, 2)}\n`
  await writeFile(dataPath, payload, 'utf8')
}

export function rows(database: LocalDatabase, table: string): LocalRow[] {
  const value = database[table]
  return Array.isArray(value) ? value : []
}

export function appendRow(database: LocalDatabase, table: string, row: LocalRow) {
  if (!Array.isArray(database[table])) {
    database[table] = []
  }
  rows(database, table).push(row)
}

export function createLocalId() {
  return randomUUID()
}

export function nowIso() {
  return new Date().toISOString()
}

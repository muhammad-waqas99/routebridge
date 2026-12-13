/* eslint-disable @typescript-eslint/no-explicit-any */

import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { hashPassword, isPasswordHash } from '@/lib/security/password'

export type LocalRow = Record<string, any>
export type LocalDatabase = Record<string, any>

const dataPath = path.join(process.cwd(), 'data', 'routebridge.local.json')
const REMOVED_LEGACY_PII_IDS = new Set(['15ab66ee-3892-49bb-bc0d-f432a33954d4'])
const REMOVED_LEGACY_EMAILS = new Set(['muhammadwaqas.dev99@gmail.com'])

let writeQueue: Promise<void> = Promise.resolve()

function formatStoredTime(value: string | null | undefined) {
  if (!value) return 'time unavailable'
  const [hourValue, minuteValue] = value.split(':').map(Number)
  if (Number.isNaN(hourValue) || Number.isNaN(minuteValue)) return value
  return `${hourValue % 12 || 12}:${String(minuteValue).padStart(2, '0')} ${hourValue >= 12 ? 'PM' : 'AM'}`
}

function enrichNotifications(database: LocalDatabase) {
  const notifications = Array.isArray(database.notifications) ? database.notifications : []
  const bookings = Array.isArray(database.bookings) ? database.bookings : []
  const users = Array.isArray(database.users) ? database.users : []
  const students = Array.isArray(database.students) ? database.students : []
  const trips = Array.isArray(database.trips) ? database.trips : []
  const routes = Array.isArray(database.routes) ? database.routes : []
  const stops = Array.isArray(database.stops) ? database.stops : []
  const vehicles = Array.isArray(database.vehicles) ? database.vehicles : []
  const approvals = Array.isArray(database.approvals) ? database.approvals : []
  const recommendations = Array.isArray(database.alternative_recommendations) ? database.alternative_recommendations : []
  const missedBusRequests = Array.isArray(database.missed_bus_requests) ? database.missed_bus_requests : []

  notifications.forEach((notification: LocalRow) => {
    const data = notification.data ?? {}
    const booking = typeof data.bookingId === 'string' ? bookings.find((row: LocalRow) => row.id === data.bookingId) : null
    if (booking) {
      const student = students.find((row: LocalRow) => row.user_id === booking.student_user_id)
      const studentUser = users.find((row: LocalRow) => row.id === booking.student_user_id)
      const trip = trips.find((row: LocalRow) => row.id === booking.trip_id)
      const route = trip ? routes.find((row: LocalRow) => row.id === trip.route_id) : null
      const stop = stops.find((row: LocalRow) => row.id === booking.pickup_stop_id)
      const vehicle = trip ? vehicles.find((row: LocalRow) => row.id === trip.vehicle_id) : null
      const activeBookings = bookings.filter((row: LocalRow) => row.trip_id === booking.trip_id && ['requested', 'approved', 'boarded'].includes(row.status))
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
      const action = notification.notification_type.includes('approved')
        ? 'approved'
        : notification.notification_type.includes('rejected')
          ? 'rejected'
          : booking.status.replace('_', ' ')
      notification.data = readableData
      notification.message = `${studentUser?.full_name ?? 'Student'}'s booking for ${route?.name ?? 'the shuttle'} from ${route?.origin_name ?? 'origin'} to ${route?.destination_name ?? 'destination'} at ${formatStoredTime(trip?.departure_time)} is ${action}. Seats: ${Math.max(0, totalSeats - activeBookings.length)} of ${totalSeats} available.`
    }

    const approval = typeof data.approvalId === 'string' ? approvals.find((row: LocalRow) => row.id === data.approvalId) : null
    const recommendation = approval ? recommendations.find((row: LocalRow) => row.id === approval.entity_id) : null
    const request = recommendation ? missedBusRequests.find((row: LocalRow) => row.id === recommendation.missed_bus_request_id) : null
    if (approval && request) {
      const studentUser = users.find((row: LocalRow) => row.id === request.student_user_id)
      const trip = trips.find((row: LocalRow) => row.id === request.original_trip_id)
      const route = trip ? routes.find((row: LocalRow) => row.id === trip.route_id) : null
      const stop = stops.find((row: LocalRow) => row.id === request.pickup_stop_id)
      const vehicle = trip ? vehicles.find((row: LocalRow) => row.id === trip.vehicle_id) : null
      const activeBookings = bookings.filter((row: LocalRow) => row.trip_id === request.original_trip_id && ['requested', 'approved', 'boarded'].includes(row.status))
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

export async function readLocalDatabase(): Promise<LocalDatabase> {
  const database = JSON.parse(await readFile(dataPath, 'utf8')) as LocalDatabase
  const migrated = await migrateLocalDatabase(database)
  const today = new Date().toISOString().slice(0, 10)
  for (const trip of database.trips ?? []) {
    if (trip.service_date === 'today') trip.service_date = today
  }
  enrichNotifications(database)
  if (migrated) {
    await writeLocalDatabase(database)
  }
  return database
}

export async function writeLocalDatabase(database: LocalDatabase) {
  const payload = `${JSON.stringify(database, null, 2)}\n`
  const nextWrite = writeQueue.then(() => writeFile(dataPath, payload, 'utf8'))
  writeQueue = nextWrite.catch(() => {})
  await nextWrite
}

export function rows(database: LocalDatabase, table: string): LocalRow[] {
  return Array.isArray(database[table]) ? database[table] : []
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

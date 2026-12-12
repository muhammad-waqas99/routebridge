/* eslint-disable @typescript-eslint/no-explicit-any */

import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

export type LocalRow = Record<string, any>
export type LocalDatabase = Record<string, any>

const dataPath = path.join(process.cwd(), 'data', 'routebridge.local.json')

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
      const readableData = { ...data, studentName: studentUser?.full_name, studentEmail: studentUser?.email, studentNumber: student?.student_number, routeName: route?.name, originName: route?.origin_name, destinationName: route?.destination_name, pickupStopName: stop?.name, departureTime: trip?.departure_time, totalSeats, reservedSeats: activeBookings.length, availableSeats: Math.max(0, totalSeats - activeBookings.length) }
      const action = notification.notification_type.includes('approved') ? 'approved' : notification.notification_type.includes('rejected') ? 'rejected' : booking.status.replace('_', ' ')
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
      notification.data = { ...data, studentName: studentUser?.full_name, routeName: route?.name, originName: route?.origin_name, destinationName: route?.destination_name, pickupStopName: stop?.name, totalSeats, reservedSeats: activeBookings.length, availableSeats: Math.max(0, totalSeats - activeBookings.length) }
      notification.message = `${studentUser?.full_name ?? 'Student'} emergency transport request for ${route?.name ?? 'the shuttle'} from ${route?.origin_name ?? 'origin'} to ${route?.destination_name ?? 'destination'} at ${formatStoredTime(trip?.departure_time)} is ${approval.status}. Pickup: ${stop?.name ?? 'stop unavailable'}. Seats: ${Math.max(0, totalSeats - activeBookings.length)} of ${totalSeats} available.`
    }
  })
}

export async function readLocalDatabase(): Promise<LocalDatabase> {
  const database = JSON.parse(await readFile(dataPath, 'utf8')) as LocalDatabase
  const today = new Date().toISOString().slice(0, 10)
  for (const trip of database.trips ?? []) if (trip.service_date === 'today') trip.service_date = today
  enrichNotifications(database)
  return database
}

export async function writeLocalDatabase(database: LocalDatabase) {
  await writeFile(dataPath, `${JSON.stringify(database, null, 2)}\n`, 'utf8')
}

export function rows(database: LocalDatabase, table: string): LocalRow[] {
  return Array.isArray(database[table]) ? database[table] : []
}

export function appendRow(database: LocalDatabase, table: string, row: LocalRow) {
  rows(database, table).push(row)
}

export function createLocalId() {
  return randomUUID()
}

export function nowIso() {
  return new Date().toISOString()
}

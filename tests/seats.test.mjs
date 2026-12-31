import assert from 'node:assert/strict'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
import test from 'node:test'

let snapshot
let session

export const readFile = async () => snapshot
export const writeFile = async (_, payload) => { snapshot = payload }
export const headers = async () => new Headers()
export const cookies = async () => session

const source = new URL('../src/', import.meta.url)
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!context.parentURL?.startsWith(source.href)) return next(name, context)
    if (name === 'next/headers' || name === 'node:fs/promises') {
      return { url: import.meta.url, shortCircuit: true }
    }
    if (name.startsWith('@/') || name.startsWith('.')) {
      const url = name.startsWith('@/') ? new URL(name.slice(2), source) : new URL(name, context.parentURL)
      return { url: url.href + '.ts', shortCircuit: true }
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (!url.startsWith(source.href) || !url.endsWith('.ts')) return next(url, context)
    const code = readFileSync(new URL(url), 'utf8')
    return { format: 'module', source: stripTypeScriptTypes(code, { mode: 'transform' }), shortCircuit: true }
  },
})

test('concurrent requests for one seat require manual waitlist approval after cancellation', async (t) => {
  t.after(() => hooks.deregister())
  process.env.ROUTEBRIDGE_DATA_MODE = 'local'
  process.env.ROUTEBRIDGE_DEMO_TIME = '07:15'
  const { buildCleanSeedDatabase } = await import('../src/lib/security/localSeed.ts')
  const { issueLocalUserSession, createLocalClient } = await import('../src/lib/local/client.ts')
  const db = await buildCleanSeedDatabase()
  const route = db.routes.find(item => item.name === 'Northbridge Express Corridor')
  const trip = db.trips.find(item => item.route_id === route.id)
  const pickup = db.stops.find(item => item.route_id === route.id && item.sequence_number === 1)
  db.vehicles.find(item => item.id === trip.vehicle_id).seat_capacity = 1
  snapshot = JSON.stringify(db)

  async function login(id) {
    const jar = new Map()
    session = { get: key => ({ value: jar.get(key) }), set: (key, value) => jar.set(key, value) }
    await issueLocalUserSession(db.users.find(user => user.id === id))
    return createLocalClient()
  }

  const students = db.students.filter(item => item.college_id === route.college_id && item.verification_status === 'verified')
  const first = await login(students[0].user_id)
  const second = await login(students[1].user_id)
  const book = client => client.rpc('request_direct_booking', { p_trip_id: trip.id, p_pickup_stop_id: pickup.id })
  const [held, waiting, duplicate] = await Promise.all([book(first), book(second), book(first)])
  assert.equal(held.data?.booking_status, 'requested', held.error?.message)
  assert.equal(waiting.data?.booking_status, 'waitlisted', waiting.error?.message)
  assert.ok(duplicate.error)
  assert.notEqual(held.data.booking_code, waiting.data.booking_code)
  assert.equal(JSON.parse(snapshot).bookings.filter(item => item.trip_id === trip.id).length, 2)

  const admin = await login(db.users.find(user => user.role === 'college_admin' && user.college_id === route.college_id).id)
  const approve = () => admin.rpc('review_booking_request', { p_booking_id: waiting.data.booking_id, p_decision: 'approved' })
  assert.equal((await approve()).data.booking_status, 'waitlisted')
  await first.rpc('cancel_booking', { p_booking_id: held.data.booking_id })
  assert.equal(JSON.parse(snapshot).bookings.find(item => item.id === waiting.data.booking_id).status, 'waitlisted')
  assert.equal((await approve()).data.booking_status, 'approved')

  const report = () => first.from('missed_bus_requests').insert({
    student_user_id: students[0].user_id, original_trip_id: trip.id, pickup_stop_id: pickup.id, status: 'open',
  }).select('id').single()
  const results = await Promise.all([report(), report()])
  assert.equal(results.filter(result => result.error).length, 1)
})

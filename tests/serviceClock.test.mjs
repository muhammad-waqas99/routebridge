import assert from 'node:assert/strict'
import test from 'node:test'
import { canReserveTrip, getServiceClock } from '../src/lib/serviceClock.ts'

const clock = { date: '2026-12-31', time: '07:15', simulated: false }
const trip = { service_date: clock.date, departure_time: '07:25', status: 'scheduled' }

test('service date rolls over at midnight in Karachi', () => {
  assert.equal(getServiceClock(new Date('2026-12-31T18:59:00Z')).date, '2026-12-31')
  assert.equal(getServiceClock(new Date('2026-12-31T19:00:00Z')).date, '2027-01-01')
})

test('only today’s future scheduled and boarding departures are offered', () => {
  assert.equal(canReserveTrip(trip, clock), true)
  assert.equal(canReserveTrip({ ...trip, status: 'boarding', departure_time: '07:16:00' }, clock), true)
  for (const status of ['in_progress', 'completed', 'cancelled']) {
    assert.equal(canReserveTrip({ ...trip, status }, clock), false)
  }
  for (const departureTime of ['07:10', '07:15', '25:00', '', 'invalid']) {
    assert.equal(canReserveTrip({ ...trip, departure_time: departureTime }, clock), false)
  }
  for (const date of ['2026-12-12', '2027-01-01']) {
    assert.equal(canReserveTrip({ ...trip, service_date: date }, clock), false)
  }
})

test('the optional demo clock cannot change Supabase time', () => {
  const now = new Date('2026-12-31T12:00:00Z')
  process.env.ROUTEBRIDGE_DATA_MODE = 'local'
  process.env.ROUTEBRIDGE_DEMO_TIME = '07:15'
  assert.deepEqual(getServiceClock(now), { ...clock, simulated: true })
  process.env.ROUTEBRIDGE_DATA_MODE = 'supabase'
  assert.deepEqual(getServiceClock(now), { ...clock, time: '17:00' })
})

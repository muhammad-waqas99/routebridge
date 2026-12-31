import test from 'node:test'
import assert from 'node:assert/strict'
import { rankShuttles } from '../src/lib/transportRanking.ts'

const pickup = { id: 'gate', name: 'Gate', latitude: 24.86, longitude: 67, sequence_number: 1 }
const terminal = { ...pickup, id: 'campus', name: 'Campus', sequence_number: 3 }
const original = { id: 'missed', pickup, destination: 'Northbridge' }
const shuttle = {
  recommendation_type: 'same_college',
  trip_status: 'scheduled',
  destination_name: 'Northbridge',
  available_seats: 4,
  departure_time: '08:00',
}

function rank(items, stops = [pickup, terminal]) {
  const candidates = items.map((item, index) => ({ ...shuttle, trip_id: String(index), ...item }))
  return rankShuttles(candidates, new Map(candidates.map((item) => [item.trip_id, stops])), original, '07:15')
}

test('excludes missed, departed, full, incompatible and unreachable options', () => {
  assert.deepEqual(rank([{ trip_id: 'missed' }, { departure_time: '07:14' }, { available_seats: 0 },
    { destination_name: 'Eastfield' }, { trip_status: 'in_progress' }]), [])
  assert.deepEqual(rank([{}], [{ ...pickup, latitude: 25 }, terminal]), [])
  assert.deepEqual(rank([{}], [terminal]), [])
})

test('ranks by group then departure, seats and stable identifier for equal distances', () => {
  const result = rank([{ recommendation_type: 'emergency_transport' }, { recommendation_type: 'partner_college' },
    { trip_id: 'b' }, { trip_id: 'a' }, { available_seats: 6 }, { departure_time: '07:50' }])
  assert.deepEqual(result.map((item) => item.trip.trip_id), ['5', '4', 'a', 'b', '1', '0'])
})

test('nearest reachable stop comes first and emergency pickup stays fixed', () => {
  const stops = [{ ...pickup, latitude: 24.865 }, { ...pickup, id: 'near', sequence_number: 2 }, terminal]
  const [regular, emergency] = rank([{}, { recommendation_type: 'emergency_transport' }], stops)
  assert.equal(regular.pickups[0].id, 'near')
  assert.deepEqual(emergency.pickups.map((stop) => stop.id), ['gate'])
  assert.match(rank([{}], [{ ...pickup, latitude: null }, terminal])[0].reason, /unknown/)
})

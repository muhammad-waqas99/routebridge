import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { Client } from 'pg'

assert.ok(['localhost', '127.0.0.1'].includes(process.env.PGHOST))
assert.equal(process.env.PGDATABASE, 'routebridge_test')
const sessions = [new Client(), new Client(), new Client()]
const [setup, first, second] = sessions
const students = ['10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002']
const admin = '10000000-0000-0000-0000-000000000004'
const trip = '60000000-0000-0000-0000-000000000099'
const stop = '52000000-0000-0000-0000-000000000001'

async function asUser(client, id) {
  await client.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
}

async function request(client) {
  const result = await client.query('select * from public.request_direct_booking($1, $2)', [trip, stop])
  return result.rows[0]
}

async function approve(client, booking) {
  const result = await client.query("select * from public.review_booking_request($1, 'approved')", [booking.booking_id])
  return result.rows[0].booking_status
}

async function checkSeats() {
  const result = await setup.query('select available_seats, reserved_seats from public.seat_capacity where trip_id = $1', [trip])
  assert.deepEqual(result.rows, [{ available_seats: 0, reserved_seats: 1 }])
}

try {
  await Promise.all(sessions.map(client => client.connect()))
  const migrations = (await readdir('supabase/migrations')).filter(name => name.endsWith('.sql')).sort()
  for (const file of ['tests/postgres-auth.sql', ...migrations.map(name => 'supabase/migrations/' + name), 'supabase/seed.sql', 'tests/transport.sql']) {
    await setup.query(await readFile(file, 'utf8'))
  }
  console.log('Migrations, seed and SQL transport regression passed')
  await setup.query(`create or replace function public.service_now() returns timestamp
    language sql stable as $$ select (now() at time zone 'Asia/Karachi')::date + time '07:26' $$`)
  await setup.query('update public.students set college_id = (select college_id from public.students where user_id = $1) where user_id = $2', students)
  await setup.query(`insert into public.trips (id, route_id, vehicle_id, driver_user_id, service_date, departure_time)
    select $1, route_id, vehicle_id, driver_user_id, public.service_now()::date, time '09:30'
    from public.trips where id = '60000000-0000-0000-0000-000000000002'`, [trip])
  await setup.query('update public.seat_capacity set available_seats = 1, total_seats = 1 where trip_id = $1', [trip])
  const clients = [first, second]
  await Promise.all(clients.map(async (client, index) => {
    await client.query("set statement_timeout = '10s'; set role authenticated")
    await asUser(client, students[index])
  }))
  const bookings = await Promise.all(clients.map(request))
  assert.notEqual(bookings[0].booking_code, bookings[1].booking_code)
  await assert.rejects(request(first), /active booking request/)
  await Promise.all(clients.map(client => asUser(client, admin)))
  const decisions = await Promise.all(clients.map((client, index) => approve(client, bookings[index])))
  assert.deepEqual([...decisions].sort(), ['approved', 'waitlisted'])
  await checkSeats()
  const winner = decisions.indexOf('approved')
  const waiting = 1 - winner
  await asUser(clients[winner], students[winner])
  await clients[winner].query('select public.cancel_booking($1)', [bookings[winner].booking_id])
  const status = await setup.query('select status from public.bookings where id = $1', [bookings[waiting].booking_id])
  assert.equal(status.rows[0].status, 'waitlisted')
  assert.equal(await approve(clients[waiting], bookings[waiting]), 'approved')
  await checkSeats()
  console.log('Concurrent requests, duplicate prevention, final seat, cancellation and manual approval passed')
} finally {
  await Promise.all(sessions.map(client => client.end()))
}

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { Client } from 'pg'

assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Only run in the disposable Supabase CI job')
const config = JSON.parse(execFileSync('supabase', ['status', '-o', 'json'], {
  cwd: process.env.RUNNER_TEMP, encoding: 'utf8',
}))
for (const url of [config.API_URL, config.DB_URL]) {
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(url).hostname))
}
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
const admin = createClient(config.API_URL, config.SERVICE_ROLE_KEY, options)
const db = new Client({ connectionString: config.DB_URL })
const password = randomBytes(24).toString('hex') + 'Aa1!'
const original = '60000000-0000-0000-0000-000000000001'
const pickup = '51000000-0000-0000-0000-000000000001'

async function result(query) {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

async function seed() {
  const source = await readFile('supabase/seed.sql', 'utf8')
  let fixture = source.slice(source.indexOf('insert into public.users'))
  const users = [...fixture.matchAll(/\('(10000000-[a-f0-9-]+)', '[a-z_]+', '[^']+', '([^']+)'\)/g)]
  assert.equal(users.length, 9)
  for (const [, id, email] of users) {
    const { user } = await result(admin.auth.admin.createUser({ email, password, email_confirm: true }))
    fixture = fixture.replaceAll(id, user.id)
  }
  await db.query("begin; set local timezone = 'Asia/Karachi'; " + fixture)
  await db.query(`create or replace function public.service_now() returns timestamp
    language sql stable as $$ select (now() at time zone 'Asia/Karachi')::date + time '07:26' $$`)
  await db.query("update public.trips set departure_time = '07:45' where id = '60000000-0000-0000-0000-000000000003'")
}

async function login(account) {
  const client = createClient(config.API_URL, config.ANON_KEY, options)
  const { user } = await result(client.auth.signInWithPassword({ email: account + '@routebridge.demo', password }))
  return { client, id: user.id }
}

async function checkJourney(student, reviewer, driver, emergency) {
  const type = emergency ? 'emergency_transport' : 'same_college'
  const client = student.client
  const report = await result(client.from('missed_bus_requests').insert({
    student_user_id: student.id, original_trip_id: original, pickup_stop_id: pickup,
  }).select('id').single())
  const candidates = await result(client.rpc('get_verified_candidate_trips', { excluded_trip_id: original }))
  const trip = candidates.find(row => row.recommendation_type === type && (emergency || row.trip_id.endsWith('003')))
  assert.ok(trip, 'Expected eligible ' + type)
  assert.notEqual(trip.trip_id, original)
  const offer = await result(client.from('alternative_recommendations').insert({
    missed_bus_request_id: report.id, recommendation_type: type, trip_id: trip.trip_id, rank: 1, reason: 'Alternate pickup',
  }).select('id').single())
  await result(client.from('missed_bus_requests').update({ status: 'matching' }).eq('id', report.id))
  const request = await result(client.rpc('request_booking', {
    p_recommendation_id: offer.id,
    p_pickup_stop_id: emergency ? null : '53000000-0000-0000-0000-000000000001',
  }).single())
  if (emergency) {
    const approve = () => reviewer.rpc('review_emergency_transport', { approval_id: request.approval_id, decision: 'approve' })
    assert.equal(await result(approve()), 'approved')
    assert.match((await approve()).error?.message ?? '', /no longer pending/)
  } else {
    const decision = await result(reviewer.rpc('review_booking_request', {
      p_booking_id: request.booking_id, p_decision: 'approved',
    }).single())
    assert.equal(decision.booking_status, 'approved')
  }
  const resolved = await result(client.from('missed_bus_requests').select('status, resolved_booking_id').eq('id', report.id).single())
  assert.equal(resolved.status, 'resolved')
  const manifest = await result(driver.rpc('get_driver_manifest', { p_trip_id: trip.trip_id }))
  const assigned = manifest.filter(row => row.booking_id === resolved.resolved_booking_id)
  assert.equal(assigned.length, 1)
  assert.equal(assigned[0].booking_status, 'approved')
  if (emergency) assert.equal(assigned[0].pickup_stop_name, 'Civic Center Stop')
  console.log(type + ' booking, approval and driver manifest passed')
}

await db.connect()
try {
  await seed()
  const student = await login('student.one')
  const reviewer = await login('admin.northbridge')
  const driver = await login('driver.one')
  const parent = await login('parent.one')
  for (const emergency of [false, true]) {
    await checkJourney(student, reviewer.client, driver.client, emergency)
  }
  const notices = await result(parent.client.from('notifications').select('id')
    .eq('recipient_user_id', parent.id).eq('notification_type', 'emergency_transport_approved'))
  assert.equal(notices.length, 1)
  console.log('Linked parent received emergency notification')
} finally {
  await db.end()
}

'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { uuidShape } from '@/lib/validation/uuid'

const name = z.string().trim().min(2).max(100)
const fare = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/).transform(Number)
const minutes = z.coerce.number().int().min(0).max(240)
const notes = z.string().trim().max(500)
const status = z.enum(['active', 'inactive'])
const routeSchema = z.object({
  routeId: uuidShape.optional(), name, providerName: name, mode: name.max(50),
  fareMin: fare, fareMax: fare, transferCount: z.coerce.number().int().min(0).max(20),
  averageWaitMinutes: minutes, crowdLevel: z.enum(['low', 'medium', 'moderate', 'high', 'unknown']),
  serviceNotes: notes, safetyNotes: notes, status,
})

function nullableNumber(schema: z.ZodType<number>) {
  return z.preprocess((value) => value === '' ? null : value, schema.nullable())
}

const stopSchema = z.object({
  routeId: uuidShape, stopId: uuidShape.optional(), name, sequence: z.coerce.number().int().positive().max(9999),
  arrival: z.string().regex(/^(?:([01]\d|2[0-3]):[0-5]\d)?$/),
  walk: nullableNumber(minutes),
  latitude: nullableNumber(z.coerce.number().min(-90).max(90)),
  longitude: nullableNumber(z.coerce.number().min(-180).max(180)),
})

async function adminContext() {
  const { user } = await requireRole(['public_transport_admin', 'super_admin'])
  return { db: await createClient(), userId: user.id }
}

async function finish({ db, userId }: Awaited<ReturnType<typeof adminContext>>, route: { id: string; name: string },
  kind: 'public_route' | 'public_stop', title: string, detail: string) {
  const result = await db.rpc('notify_user', {
    recipient_id: userId, notification_kind: kind, notification_title: title,
    notification_message: route.name + ' · ' + detail,
    notification_data: { publicRouteId: route.id, routeName: route.name },
  })
  for (const path of ['/admin/public-transport', '/public-transport', '/notifications', '/missed-bus']) revalidatePath(path)
  return { routeId: route.id, message: title + (result.error ? ' · Inbox update unavailable.' : ' · ' + route.name) }
}

export async function saveService(form: FormData) {
  const admin = await adminContext()
  const parsed = routeSchema.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: 'Check the route details, fares and timings.' }
  const row = parsed.data
  if (row.fareMax < row.fareMin) return { error: 'Maximum fare must be at least the minimum fare.' }
  const changes = {
    name: row.name, provider_name: row.providerName, mode: row.mode, status: row.status,
    fare_min: row.fareMin, fare_max: row.fareMax, average_wait_minutes: row.averageWaitMinutes,
    transfer_count: row.transferCount, crowd_level: row.crowdLevel,
    service_notes: row.serviceNotes || null, safety_notes: row.safetyNotes || null,
  }
  const table = admin.db.from('public_transport_routes')
  const query = row.routeId ? table.update(changes).eq('id', row.routeId) : table.insert(changes)
  const { data, error } = await query.select('id, name').maybeSingle()
  if (error || !data) return { error: 'Route could not be saved. Refresh and try again.' }
  return finish(admin, data, 'public_route', row.routeId ? 'Route updated' : 'Route added', row.providerName + ' · ' + row.status +
    ' · PKR ' + row.fareMin + '–' + row.fareMax + ' · ' + row.averageWaitMinutes + ' min wait')
}

export async function changeAvailability(id: string, next: string) {
  const admin = await adminContext()
  const target = status.safeParse(next)
  if (!uuidShape.safeParse(id).success || !target.success) return { error: 'Invalid service or status.' }
  const active = target.data === 'active'
  const { data, error } = await admin.db.from('public_transport_routes').update({ status: target.data })
    .eq('id', id).eq('status', active ? 'inactive' : 'active').select('id, name').maybeSingle()
  if (error || !data) return { error: 'Status could not be changed. Refresh and try again.' }
  return finish(admin, data, 'public_route', active ? 'Route activated' : 'Route deactivated',
    active ? 'Visible in public information.' : 'Hidden from public information.')
}

export async function savePublicStop(form: FormData) {
  const admin = await adminContext()
  const parsed = stopSchema.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: 'Check the stop name, order, arrival and coordinates.' }
  const row = parsed.data
  if ((row.latitude == null) !== (row.longitude == null)) return { error: 'Enter both coordinates or clear both.' }
  const { data: route, error: lookup } = await admin.db.from('public_transport_routes')
    .select('id, name').eq('id', row.routeId).maybeSingle()
  if (lookup || !route) return { error: 'Route unavailable. Refresh the dashboard.' }
  const changes = {
    name: row.name, sequence_number: row.sequence, estimated_arrival_time: row.arrival || null,
    walking_distance_minutes: row.walk, latitude: row.latitude, longitude: row.longitude,
  }
  const table = admin.db.from('public_transport_stops')
  const query = row.stopId ? table.update(changes).eq('id', row.stopId).eq('route_id', row.routeId)
    : table.insert({ ...changes, route_id: row.routeId })
  const { data, error } = await query.select('id').maybeSingle()
  if (error?.code === '23505' || error?.message.includes('Stop sequence already in use'))
    return { error: 'This stop number is already in use. Choose a different number.' }
  if (error || !data) return { error: 'Stop could not be saved. Refresh and try again.' }
  return finish(admin, route, 'public_stop', row.stopId ? 'Stop updated' : 'Stop added', row.sequence + '. ' + row.name)
}

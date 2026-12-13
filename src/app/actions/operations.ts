'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { isLocalDataMode } from '@/lib/dataMode'
import { uuidShape } from '@/lib/validation/uuid'

const uuid = uuidShape

async function getOperatorId(userId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from('operators').select('id').eq('owner_user_id', userId).order('created_at').limit(1).maybeSingle()
  if (error) {
    console.error('Operator lookup failed', error.message, error.code, error.details, error.hint)
  }
  if (error || !data) throw new Error('The operator account is not linked to an operator record.')
  return { supabase, operatorId: data.id }
}

export async function createVehicle(formData: FormData) {
  const { user } = await requireRole(['operator', 'super_admin'])
  const name = z.string().trim().min(2).max(100).parse(formData.get('name'))
  const registrationNumber = z.string().trim().min(2).max(30).parse(formData.get('registrationNumber'))
  const seatCapacity = z.coerce.number().int().positive().max(200).parse(formData.get('seatCapacity'))
  const status = z.enum(['active', 'inactive', 'maintenance']).parse(formData.get('status') ?? 'active')
  const supabase = await createClient()
  const operatorId = formData.get('operatorId') && user ? uuid.parse(formData.get('operatorId')) : (await getOperatorId(user.id)).operatorId
  await supabase.from('vehicles').insert({ operator_id: operatorId, name, registration_number: registrationNumber, seat_capacity: seatCapacity, status })
  revalidatePath('/operator')
}

export async function updateVehicleStatus(formData: FormData) {
  const { user } = await requireRole(['operator', 'super_admin'])
  const vehicleId = uuid.parse(formData.get('vehicleId'))
  const status = z.enum(['active', 'inactive', 'maintenance']).parse(formData.get('status'))
  const supabase = await createClient()
  const query = supabase.from('vehicles').update({ status }).eq('id', vehicleId)
  if (user) {
    const operator = await supabase.from('operators').select('id').eq('owner_user_id', user.id).maybeSingle()
    if (operator.data) query.eq('operator_id', operator.data.id)
  }
  await query
  revalidatePath('/operator')
}

export async function createDriver(formData: FormData) {
  const { user } = await requireRole(['operator', 'super_admin'])
  const driverUserId = uuid.parse(formData.get('driverUserId'))
  const licenseNumber = z.string().trim().min(2).max(50).parse(formData.get('licenseNumber'))
  const supabase = await createClient()
  const operatorId = formData.get('operatorId') ? uuid.parse(formData.get('operatorId')) : (await getOperatorId(user.id)).operatorId
  await supabase.from('drivers').upsert({ user_id: driverUserId, operator_id: operatorId, license_number: licenseNumber, verification_status: 'pending' })
  revalidatePath('/operator')
}

export async function updateDriverVerification(formData: FormData) {
  await requireRole(['operator', 'super_admin'])
  const driverUserId = uuid.parse(formData.get('driverUserId'))
  const status = z.enum(['pending', 'verified', 'rejected']).parse(formData.get('status'))
  const supabase = await createClient()
  await supabase.from('drivers').update({ verification_status: status }).eq('user_id', driverUserId)
  revalidatePath('/operator')
  revalidatePath('/driver')
}

export async function createRoute(formData: FormData) {
  const { user } = await requireRole(['operator', 'super_admin'])
  const collegeId = uuid.parse(formData.get('collegeId'))
  const name = z.string().trim().min(2).max(100).parse(formData.get('name'))
  const originName = z.string().trim().min(2).max(100).parse(formData.get('originName'))
  const destinationName = z.string().trim().min(2).max(100).parse(formData.get('destinationName'))
  const estimatedDurationMinutes = z.coerce.number().int().positive().max(600).parse(formData.get('estimatedDurationMinutes'))
  const fare = z.coerce.number().nonnegative().max(100000).parse(formData.get('fare'))
  const status = z.enum(['active', 'inactive']).parse(formData.get('status') ?? 'active')
  const { supabase, operatorId } = user ? await getOperatorId(user.id) : { supabase: await createClient(), operatorId: uuid.parse(formData.get('operatorId')) }
  await supabase.from('routes').insert({ college_id: collegeId, operator_id: operatorId, name, origin_name: originName, destination_name: destinationName, estimated_duration_minutes: estimatedDurationMinutes, fare, status })
  revalidatePath('/operator')
  revalidatePath('/routes')
}

export async function createStop(formData: FormData) {
  await requireRole(['operator', 'super_admin'])
  const routeId = uuid.parse(formData.get('routeId'))
  const name = z.string().trim().min(2).max(100).parse(formData.get('name'))
  const sequenceNumber = z.coerce.number().int().positive().parse(formData.get('sequenceNumber'))
  const scheduledArrivalTime = z.string().regex(/^\d{2}:\d{2}$/).parse(formData.get('scheduledArrivalTime'))
  const latitude = z.coerce.number().min(-90).max(90).optional().parse(formData.get('latitude') || undefined)
  const longitude = z.coerce.number().min(-180).max(180).optional().parse(formData.get('longitude') || undefined)
  const supabase = await createClient()
  await supabase.from('stops').insert({ route_id: routeId, name, sequence_number: sequenceNumber, scheduled_arrival_time: scheduledArrivalTime, latitude: latitude ?? null, longitude: longitude ?? null })
  revalidatePath('/operator')
  revalidatePath(`/routes/${routeId}`)
}

export async function createTrip(formData: FormData) {
  const { user } = await requireRole(['operator', 'super_admin'])
  const routeId = uuid.parse(formData.get('routeId'))
  const vehicleId = uuid.parse(formData.get('vehicleId'))
  const driverUserId = uuid.parse(formData.get('driverUserId'))
  const serviceDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get('serviceDate'))
  const departureTime = z.string().regex(/^\d{2}:\d{2}$/).parse(formData.get('departureTime'))
  const status = z.enum(['scheduled', 'boarding', 'in_progress', 'completed', 'cancelled']).parse(formData.get('status') ?? 'scheduled')
  const supabase = await createClient()
  const operatorId = user.role === 'operator'
    ? (await getOperatorId(user.id)).operatorId
    : uuid.parse(formData.get('operatorId'))
  const [{ data: route }, { data: vehicle }, { data: driver }] = await Promise.all([
    supabase.from('routes').select('id, operator_id, status').eq('id', routeId).maybeSingle(),
    supabase.from('vehicles').select('id, operator_id, status').eq('id', vehicleId).maybeSingle(),
    supabase.from('drivers').select('user_id, operator_id, verification_status').eq('user_id', driverUserId).maybeSingle(),
  ])
  if (!route || route.operator_id !== operatorId || route.status !== 'active') throw new Error('The route is outside the active operator scope.')
  if (!vehicle || vehicle.operator_id !== operatorId || vehicle.status !== 'active') throw new Error('The selected vehicle is not active for this operator.')
  if (!driver || driver.operator_id !== operatorId || driver.verification_status !== 'verified') throw new Error('The selected driver is not verified for this operator.')
  await supabase.from('trips').insert({ route_id: routeId, vehicle_id: vehicleId, driver_user_id: driverUserId, service_date: serviceDate, departure_time: departureTime, status })
  revalidatePath('/operator')
  revalidatePath('/driver')
  revalidatePath('/routes')
}

export async function requestPartnershipAction(formData: FormData) {
  await requireRole(['college_admin', 'operator', 'super_admin'])
  await (await createClient()).rpc('request_partnership', { source_id: uuid.parse(formData.get('sourceCollegeId')), partner_id: uuid.parse(formData.get('partnerCollegeId')) })
  revalidatePath('/admin/college')
  revalidatePath('/admin/partner')
  revalidatePath('/operator')
}

export async function decidePartnershipAction(formData: FormData) {
  await requireRole(['college_admin', 'partner_admin', 'operator', 'super_admin'])
  await (await createClient()).rpc('decide_partnership', { partnership_id: uuid.parse(formData.get('partnershipId')), decision: z.enum(['approve', 'reject', 'suspend', 'expire']).parse(formData.get('decision')) })
  revalidatePath('/admin/college')
  revalidatePath('/admin/partner')
  revalidatePath('/operator')
  revalidatePath('/missed-bus')
}

export async function reviewEmergencyTransportAction(formData: FormData) {
  await requireRole(['college_admin', 'operator', 'super_admin'])
  await (await createClient()).rpc('review_emergency_transport', { approval_id: uuid.parse(formData.get('approvalId')), decision: z.enum(['approve', 'reject']).parse(formData.get('decision')), decision_notes: z.string().trim().max(500).parse(formData.get('notes') ?? '') })
  revalidatePath('/admin/college')
  revalidatePath('/operator')
  revalidatePath('/missed-bus')
  revalidatePath('/parent')
}

export async function reportIncidentAction(formData: FormData) {
  await requireRole(['driver', 'operator', 'college_admin', 'super_admin'])
  await (await createClient()).rpc('report_incident', { trip_identifier: formData.get('tripId') ? uuid.parse(formData.get('tripId')) : null, booking_identifier: formData.get('bookingId') ? uuid.parse(formData.get('bookingId')) : null, incident_kind: z.string().trim().min(2).max(80).parse(formData.get('incidentType')), incident_severity: z.enum(['low', 'medium', 'high', 'critical']).parse(formData.get('severity')), incident_description: z.string().trim().min(5).max(1000).parse(formData.get('description')) })
  revalidatePath('/driver')
  revalidatePath('/operator')
  revalidatePath('/admin/college')
  revalidatePath('/admin/system')
  revalidatePath('/parent')
}

export async function updateIncidentAction(formData: FormData) {
  await requireRole(['college_admin', 'operator', 'super_admin'])
  await (await createClient()).rpc('update_incident_status', { incident_identifier: uuid.parse(formData.get('incidentId')), next_incident_status: z.enum(['open', 'investigating', 'resolved', 'closed']).parse(formData.get('status')), action_notes: z.string().trim().max(500).parse(formData.get('notes') ?? '') })
  revalidatePath('/admin/college')
  revalidatePath('/operator')
  revalidatePath('/admin/system')
}

export async function updateTripProgressAction(formData: FormData) {
  await requireRole(['driver', 'operator', 'super_admin'])
  const tripId = uuid.parse(formData.get('tripId'))
  await (await createClient()).rpc('update_trip_progress', { trip_identifier: tripId, stop_identifier: formData.get('stopId') ? uuid.parse(formData.get('stopId')) : null, progress_value: z.coerce.number().int().min(0).max(100).parse(formData.get('progressPercent')), latitude_value: formData.get('latitude') ? z.coerce.number().parse(formData.get('latitude')) : null, longitude_value: formData.get('longitude') ? z.coerce.number().parse(formData.get('longitude')) : null, delay_value: z.coerce.number().int().min(0).max(600).parse(formData.get('delayMinutes')) })
  revalidatePath('/driver')
  revalidatePath('/parent')
}

export async function markNotificationReadAction(formData: FormData) {
  await requireRole(['student', 'parent_guardian', 'operator', 'driver', 'college_admin', 'partner_admin', 'public_transport_admin', 'super_admin'])
  await (await createClient()).rpc('mark_notification_read', { notification_id: uuid.parse(formData.get('notificationId')) })
  revalidatePath('/dashboard')
  revalidatePath('/parent')
  revalidatePath('/operator')
  revalidatePath('/driver')
  revalidatePath('/admin/college')
  revalidatePath('/admin/partner')
  revalidatePath('/admin/public-transport')
  revalidatePath('/admin/system')
}

export async function createPublicTransportRoute(formData: FormData) {
  await requireRole(['public_transport_admin', 'super_admin'])
  const supabase = await createClient()
  await supabase.from('public_transport_routes').insert({
    name: z.string().trim().min(2).max(100).parse(formData.get('name')),
    provider_name: z.string().trim().min(2).max(100).parse(formData.get('providerName')),
    mode: z.string().trim().min(2).max(50).parse(formData.get('mode')),
    fare_min: z.coerce.number().nonnegative().parse(formData.get('fareMin')),
    fare_max: z.coerce.number().nonnegative().parse(formData.get('fareMax')),
    service_notes: z.string().trim().max(500).parse(formData.get('serviceNotes') ?? ''),
    crowd_level: z.enum(['low', 'medium', 'high', 'unknown']).parse(formData.get('crowdLevel') ?? 'unknown'),
    safety_notes: z.string().trim().max(500).parse(formData.get('safetyNotes') ?? ''),
    transfer_count: z.coerce.number().int().min(0).max(20).parse(formData.get('transferCount') ?? 0),
    average_wait_minutes: z.coerce.number().int().min(0).max(240).parse(formData.get('averageWaitMinutes') ?? 0),
    status: 'active',
  })
  revalidatePath('/admin/public-transport')
  revalidatePath('/missed-bus')
}

export async function createPublicTransportStop(formData: FormData) {
  await requireRole(['public_transport_admin', 'super_admin'])
  const routeId = uuid.parse(formData.get('routeId'))
  const supabase = await createClient()
  await supabase.from('public_transport_stops').insert({ route_id: routeId, name: z.string().trim().min(2).max(100).parse(formData.get('name')), sequence_number: z.coerce.number().int().positive().parse(formData.get('sequenceNumber')), estimated_arrival_time: formData.get('estimatedArrivalTime') ? z.string().regex(/^\d{2}:\d{2}$/).parse(formData.get('estimatedArrivalTime')) : null, walking_distance_minutes: formData.get('walkingDistanceMinutes') ? z.coerce.number().int().min(0).max(240).parse(formData.get('walkingDistanceMinutes')) : null, latitude: formData.get('latitude') ? z.coerce.number().min(-90).max(90).parse(formData.get('latitude')) : null, longitude: formData.get('longitude') ? z.coerce.number().min(-180).max(180).parse(formData.get('longitude')) : null })
  revalidatePath('/admin/public-transport')
}

export async function updatePublicTransportRouteStatus(formData: FormData) {
  await requireRole(['public_transport_admin', 'super_admin'])
  await (await createClient()).from('public_transport_routes').update({ status: z.enum(['active', 'inactive']).parse(formData.get('status')) }).eq('id', uuid.parse(formData.get('routeId')))
  revalidatePath('/admin/public-transport')
  revalidatePath('/missed-bus')
}

export async function updateAccountStatus(formData: FormData) {
  await requireRole(['super_admin'])
  const isActive = z.enum(['true', 'false']).parse(formData.get('isActive')) === 'true'
  await (await createClient()).from('users').update({ is_active: isActive }).eq('id', uuid.parse(formData.get('userId')))
  revalidatePath('/admin/system')
}

export async function resetDemoDataAction() {
  await requireRole(['super_admin'])
  if (!isLocalDataMode()) {
    throw new Error('Demo reset is only available in local data mode.')
  }
  const { error } = await (await createClient()).rpc('reset_demo_data')
  if (error) throw new Error(error.message)
  for (const path of ['/admin/system', '/dashboard', '/parent', '/missed-bus', '/routes', '/bookings', '/notifications', '/driver', '/operator', '/admin/college']) revalidatePath(path)
}

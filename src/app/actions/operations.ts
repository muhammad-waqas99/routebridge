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
  if (error || !data) throw new Error('The operator account is not linked to an operator record.')
  return { supabase, operatorId: data.id }
}

export async function createVehicle(formData: FormData) {
  const { user, profile } = await requireRole(['operator', 'super_admin'])
  const name = z.string().trim().min(2).max(100).parse(formData.get('name'))
  const registrationNumber = z.string().trim().min(2).max(30).parse(formData.get('registrationNumber'))
  const seatCapacity = z.coerce.number().int().positive().max(200).parse(formData.get('seatCapacity'))
  const status = z.enum(['active', 'inactive', 'maintenance']).parse(formData.get('status') ?? 'active')
  const supabase = await createClient()
  const operatorId = profile.role === 'operator'
    ? (await getOperatorId(user.id)).operatorId
    : uuid.parse(formData.get('operatorId'))
  await supabase.from('vehicles').insert({ operator_id: operatorId, name, registration_number: registrationNumber, seat_capacity: seatCapacity, status })
  revalidatePath('/operator')
  revalidatePath('/operator/vehicles')
}

export async function updateVehicleStatus(formData: FormData) {
  const { user, profile } = await requireRole(['operator', 'super_admin'])
  const vehicleId = uuid.parse(formData.get('vehicleId'))
  const status = z.enum(['active', 'inactive', 'maintenance']).parse(formData.get('status'))
  const supabase = await createClient()
  const query = supabase.from('vehicles').update({ status }).eq('id', vehicleId)
  if (profile.role === 'operator') {
    const { operatorId } = await getOperatorId(user.id)
    query.eq('operator_id', operatorId)
  }
  await query
  revalidatePath('/operator')
  revalidatePath('/operator/vehicles')
}

export async function createDriver(formData: FormData) {
  const { user, profile } = await requireRole(['operator', 'super_admin'])
  const driverUserId = uuid.parse(formData.get('driverUserId'))
  const licenseNumber = z.string().trim().min(2).max(50).parse(formData.get('licenseNumber'))
  const supabase = await createClient()
  const operatorId = profile.role === 'operator'
    ? (await getOperatorId(user.id)).operatorId
    : uuid.parse(formData.get('operatorId'))
  const { data: driverUser } = await supabase
    .from('users')
    .select('id, role')
    .eq('id', driverUserId)
    .eq('role', 'driver')
    .maybeSingle()
  if (!driverUser) return
  await supabase.from('drivers').upsert({ user_id: driverUserId, operator_id: operatorId, license_number: licenseNumber, verification_status: 'pending' })
  revalidatePath('/operator')
}

export async function updateDriverVerification(formData: FormData) {
  const { user, profile } = await requireRole(['operator', 'super_admin'])
  const driverUserId = uuid.parse(formData.get('driverUserId'))
  const status = z.enum(['pending', 'verified', 'rejected']).parse(formData.get('status'))
  const supabase = await createClient()
  const query = supabase.from('drivers').update({ verification_status: status }).eq('user_id', driverUserId)
  if (profile.role === 'operator') {
    const { operatorId } = await getOperatorId(user.id)
    query.eq('operator_id', operatorId)
  }
  await query
  revalidatePath('/operator')
  revalidatePath('/driver')
}

export async function createRoute(formData: FormData) {
  const { user, profile } = await requireRole(['operator', 'super_admin'])
  const collegeId = uuid.parse(formData.get('collegeId'))
  const name = z.string().trim().min(2).max(100).parse(formData.get('name'))
  const originName = z.string().trim().min(2).max(100).parse(formData.get('originName'))
  const destinationName = z.string().trim().min(2).max(100).parse(formData.get('destinationName'))
  const estimatedDurationMinutes = z.coerce.number().int().positive().max(600).parse(formData.get('estimatedDurationMinutes'))
  const fare = z.coerce.number().nonnegative().max(100000).parse(formData.get('fare'))
  const status = z.enum(['active', 'inactive']).parse(formData.get('status') ?? 'active')
  const supabase = await createClient()
  const { data: college } = await supabase
    .from('colleges')
    .select('id')
    .eq('id', collegeId)
    .eq('verification_status', 'verified')
    .maybeSingle()
  if (!college) return
  const operatorId = profile.role === 'operator'
    ? (await getOperatorId(user.id)).operatorId
    : uuid.parse(formData.get('operatorId'))
  await supabase.from('routes').insert({ college_id: collegeId, operator_id: operatorId, name, origin_name: originName, destination_name: destinationName, estimated_duration_minutes: estimatedDurationMinutes, fare, status })
  revalidatePath('/operator')
  revalidatePath('/operator/routes')
  revalidatePath('/routes')
}

export async function createStop(formData: FormData) {
  const { user, profile } = await requireRole(['operator', 'super_admin'])
  const routeId = uuid.parse(formData.get('routeId'))
  const name = z.string().trim().min(2).max(100).parse(formData.get('name'))
  const sequenceNumber = z.coerce.number().int().positive().parse(formData.get('sequenceNumber'))
  const scheduledArrivalTime = z.string().regex(/^\d{2}:\d{2}$/).parse(formData.get('scheduledArrivalTime'))
  const latitude = z.coerce.number().min(-90).max(90).optional().parse(formData.get('latitude') || undefined)
  const longitude = z.coerce.number().min(-180).max(180).optional().parse(formData.get('longitude') || undefined)
  const supabase = await createClient()
  if (profile.role === 'operator') {
    const { operatorId } = await getOperatorId(user.id)
    const { data: ownedRoute } = await supabase.from('routes').select('id').eq('id', routeId).eq('operator_id', operatorId).maybeSingle()
    if (!ownedRoute) return
  }
  await supabase.from('stops').insert({ route_id: routeId, name, sequence_number: sequenceNumber, scheduled_arrival_time: scheduledArrivalTime, latitude: latitude ?? null, longitude: longitude ?? null })
  revalidatePath('/operator')
  revalidatePath('/operator/routes')
  revalidatePath(`/routes/${routeId}`)
}

export async function createTrip(formData: FormData) {
  const { user, profile } = await requireRole(['operator', 'super_admin'])
  const routeId = uuid.parse(formData.get('routeId'))
  const vehicleId = uuid.parse(formData.get('vehicleId'))
  const driverUserId = uuid.parse(formData.get('driverUserId'))
  const serviceDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(formData.get('serviceDate'))
  const departureTime = z.string().regex(/^\d{2}:\d{2}$/).parse(formData.get('departureTime'))
  const status = z.enum(['scheduled', 'boarding', 'in_progress', 'completed', 'cancelled']).parse(formData.get('status') ?? 'scheduled')
  const supabase = await createClient()
  const operatorId = profile.role === 'operator'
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
  const sourceId = uuid.safeParse(formData.get('sourceCollegeId'))
  const partnerId = uuid.safeParse(formData.get('partnerCollegeId'))
  if (!sourceId.success || !partnerId.success) return 'Choose both colleges.'
  const { error } = await (await createClient()).rpc('request_partnership', { source_id: sourceId.data, partner_id: partnerId.data })
  if (error) return 'Could not request the partnership. Check for an existing request.'
  revalidatePath('/admin/college')
  revalidatePath('/admin/partnerships')
  revalidatePath('/admin/partner')
  revalidatePath('/admin/partner/partnership')
  revalidatePath('/operator')
}

export async function decidePartnershipAction(formData: FormData) {
  await requireRole(['college_admin', 'partner_admin', 'operator', 'super_admin'])
  const partnershipId = uuid.safeParse(formData.get('partnershipId'))
  const decision = z.enum(['approve', 'reject', 'suspend', 'expire']).safeParse(formData.get('decision'))
  if (!partnershipId.success || !decision.success) return 'Select a valid partnership and decision.'
  const { error } = await (await createClient()).rpc('decide_partnership', { partnership_id: partnershipId.data, decision: decision.data })
  if (error) return 'Could not update the partnership. Refresh to check its current status.'
  revalidatePath('/admin/college')
  revalidatePath('/admin/partnerships')
  revalidatePath('/admin/partner')
  revalidatePath('/admin/partner/partnership')
  revalidatePath('/admin/partner/shared-transport')
  revalidatePath('/operator')
  revalidatePath('/missed-bus')
}

export async function reviewEmergencyTransportAction(formData: FormData) {
  await requireRole(['college_admin', 'operator', 'super_admin'])
  const approvalId = uuid.safeParse(formData.get('approvalId'))
  const decision = z.enum(['approve', 'reject']).safeParse(formData.get('decision'))
  const notes = z.string().trim().max(500).safeParse(formData.get('notes') ?? '')
  if (!approvalId.success || !decision.success || !notes.success) return 'Choose a decision and keep notes under 501 characters.'
  const { error } = await (await createClient()).rpc('review_emergency_transport', {
    approval_id: approvalId.data,
    decision: decision.data,
    decision_notes: notes.data,
  })
  if (error) return 'Could not save the decision. Check the trip, remaining seats and approval status.'
  revalidatePath('/admin/college')
  revalidatePath('/operator')
  revalidatePath('/missed-bus')
  revalidatePath('/dashboard')
  revalidatePath('/bookings')
  revalidatePath('/parent')
  revalidatePath('/notifications')
}

export async function reportIncidentAction(formData: FormData) {
  await requireRole(['student', 'driver', 'operator', 'college_admin', 'partner_admin', 'super_admin'])
  const tripParsed = formData.get('tripId') ? uuid.safeParse(formData.get('tripId')) : { success: true as const, data: null }
  const bookingParsed = formData.get('bookingId') ? uuid.safeParse(formData.get('bookingId')) : { success: true as const, data: null }
  const kindParsed = z.string().trim().min(2).max(80).safeParse(formData.get('incidentType'))
  const severityParsed = z.enum(['low', 'medium', 'high', 'critical']).safeParse(formData.get('severity'))
  const descriptionParsed = z.string().trim().min(5).max(1000).safeParse(formData.get('description'))
  if (!tripParsed.success || !bookingParsed.success || !kindParsed.success || !severityParsed.success || !descriptionParsed.success) return 'Enter an incident type (2–80 characters) and description (5–1000 characters).'
  const { error } = await (await createClient()).rpc('report_incident', {
    trip_identifier: tripParsed.data,
    booking_identifier: bookingParsed.data,
    incident_kind: kindParsed.data,
    incident_severity: severityParsed.data,
    incident_description: descriptionParsed.data,
  })
  if (error) return 'Incident could not be submitted. Check the trip or booking and try again.'
  revalidatePath('/bookings')
  revalidatePath('/driver')
  revalidatePath('/operator')
  revalidatePath('/admin/college')
  revalidatePath('/admin/partner')
  revalidatePath('/admin/incidents')
  revalidatePath('/admin/system')
  revalidatePath('/parent')
  revalidatePath('/notifications')
}

export async function updateIncidentAction(formData: FormData) {
  await requireRole(['college_admin', 'operator', 'super_admin'])
  const incidentId = uuid.safeParse(formData.get('incidentId'))
  const nextStatus = z.enum(['open', 'investigating', 'resolved', 'closed']).safeParse(formData.get('status'))
  const notes = z.string().trim().max(500).safeParse(formData.get('notes') ?? '')
  if (!incidentId.success || !nextStatus.success || !notes.success) return 'Choose an incident status and keep notes under 501 characters.'
  const { error } = await (await createClient()).rpc('update_incident_status', {
    incident_identifier: incidentId.data,
    next_incident_status: nextStatus.data,
    action_notes: notes.data,
  })
  if (error) return 'Could not update the incident. Refresh to check its status.'
  revalidatePath('/admin/college')
  revalidatePath('/admin/incidents')
  revalidatePath('/operator')
  revalidatePath('/admin/system')
  revalidatePath('/parent')
  revalidatePath('/notifications')
}

export async function updateTripProgressAction(formData: FormData) {
  await requireRole(['driver', 'operator', 'super_admin'])
  const tripId = uuid.safeParse(formData.get('tripId'))
  const stopId = formData.get('stopId') ? uuid.safeParse(formData.get('stopId')) : { success: true as const, data: null }
  const progress = z.coerce.number().int().min(0).max(100).safeParse(formData.get('progressPercent'))
  const delay = z.coerce.number().int().min(0).max(600).safeParse(formData.get('delayMinutes'))
  const lat = formData.get('latitude') ? z.coerce.number().min(-90).max(90).safeParse(formData.get('latitude')) : { success: true as const, data: null }
  const lng = formData.get('longitude') ? z.coerce.number().min(-180).max(180).safeParse(formData.get('longitude')) : { success: true as const, data: null }
  if (!tripId.success || !stopId.success || !progress.success || !delay.success || !lat.success || !lng.success) return 'Check the stop, progress (0–100%) and delay (0–600 minutes).'
  const { error } = await (await createClient()).rpc('update_trip_progress', {
    trip_identifier: tripId.data,
    stop_identifier: stopId.data,
    progress_value: progress.data,
    latitude_value: lat.data,
    longitude_value: lng.data,
    delay_value: delay.data,
  })
  if (error) return 'Could not update progress. Check that the trip is active and try again.'
  revalidatePath('/driver')
  revalidatePath('/driver/active')
  revalidatePath('/dashboard')
  revalidatePath('/parent')
  revalidatePath('/notifications')
}

export async function markNotificationReadAction(formData: FormData) {
  await requireRole(['student', 'parent_guardian', 'operator', 'driver', 'college_admin', 'partner_admin', 'public_transport_admin', 'super_admin'])
  const notificationId = uuid.safeParse(formData.get('notificationId'))
  if (!notificationId.success) return 'Select a valid notification.'
  const { error } = await (await createClient()).rpc('mark_notification_read', { notification_id: notificationId.data })
  if (error) return 'Could not mark the notification as read. Try again.'
  revalidatePath('/notifications')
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
  const { user } = await requireRole(['super_admin'])
  const targetUserId = uuid.parse(formData.get('userId'))
  const isActive = z.enum(['true', 'false']).parse(formData.get('isActive')) === 'true'
  if (targetUserId === user.id && !isActive) {
    return
  }
  await (await createClient()).from('users').update({ is_active: isActive }).eq('id', targetUserId)
  revalidatePath('/admin/system')
}

export type DemoResetState = {
  success: boolean
  message: string
}

export async function resetDemoDataAction(
  _previousState?: DemoResetState,
  _formData?: FormData,
): Promise<DemoResetState> {
  void _previousState
  void _formData
  await requireRole(['super_admin'])
  if (!isLocalDataMode()) {
    return { success: false, message: 'Demo reset is only available in local data mode.' }
  }
  const { error } = await (await createClient()).rpc('reset_demo_data')
  if (error) {
    return { success: false, message: 'Demo data reset could not be completed.' }
  }
  for (const path of ['/admin/system', '/dashboard', '/parent', '/missed-bus', '/routes', '/bookings', '/notifications', '/driver', '/operator', '/admin/college']) {
    revalidatePath(path)
  }
  return { success: true, message: 'Demo data restored.' }
}

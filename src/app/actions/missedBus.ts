'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getServiceClock } from '@/lib/serviceClock'

import { createRecommendationsForRequest } from '@/lib/supabase/recommendations'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'

const missedBusSchema = z.object({
  tripId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  pickupStopId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  reason: z.string().trim().min(5, 'Please provide a short reason.').max(500, 'Reason must be 500 characters or less.'),
})

export async function closeMissedBusRequest(formData: FormData) {
  await requireRole(['student'])
  const id = missedBusSchema.shape.tripId.safeParse(formData.get('requestId'))
  if (!id.success) return 'Invalid request. Refresh the page and try again.'

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('close_missed_request', { request_id: id.data })
  if (error) return 'Could not close this request. Refresh the page and try again.'
  if (!data) return 'Cancel any pending booking or wait for emergency review before closing this request.'
  revalidatePath('/missed-bus')
  revalidatePath('/dashboard')
}

export type MissedBusActionState = {
  success: boolean
  message: string
}

export async function createMissedBusRequest(
  _previousState: MissedBusActionState,
  formData: FormData,
): Promise<MissedBusActionState> {
  const { user } = await requireRole(['student'])
  const result = missedBusSchema.safeParse({
    tripId: formData.get('tripId'),
    pickupStopId: formData.get('pickupStopId'),
    reason: formData.get('reason'),
  })

  if (!result.success) {
    return { success: false, message: result.error.issues[0]?.message ?? 'Please complete the form.' }
  }

  const supabase = await createClient()
  const { data: student } = await supabase
    .from('students')
    .select('college_id, verification_status')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!student || student.verification_status !== 'verified') {
    return { success: false, message: 'Your student verification is not active.' }
  }

  const { data: trip } = await supabase
    .from('trips')
    .select('id, route_id, status, routes!inner(college_id, status)')
    .eq('id', result.data.tripId)
    .eq('service_date', getServiceClock().date)
    .in('status', ['scheduled', 'boarding', 'in_progress'])
    .eq('routes.college_id', student.college_id)
    .eq('routes.status', 'active')
    .eq('routes.is_emergency', false)
    .maybeSingle()

  if (!trip) {
    return { success: false, message: 'The selected trip is not available for your college.' }
  }

  const { data: stop } = await supabase
    .from('stops')
    .select('id')
    .eq('id', result.data.pickupStopId)
    .eq('route_id', trip.route_id)
    .maybeSingle()

  if (!stop) {
    return { success: false, message: 'Select a pickup stop from the selected route.' }
  }

  const { data: existingRequest } = await supabase
    .from('missed_bus_requests')
    .select('id')
    .eq('student_user_id', user.id)
    .in('status', ['open', 'matching'])
    .maybeSingle()

  if (existingRequest) {
    return { success: false, message: 'You already have an active missed-bus request.' }
  }

  const { data: request, error } = await supabase
    .from('missed_bus_requests')
    .insert({
      student_user_id: user.id,
      original_trip_id: result.data.tripId,
      pickup_stop_id: result.data.pickupStopId,
      status: 'open',
      reason: result.data.reason,
    })
    .select('id')
    .single()

  if (error || !request) {
    return { success: false, message: 'The request could not be created. Please try again.' }
  }

  const recommendationResult = await createRecommendationsForRequest(supabase, {
    id: request.id,
    tripId: result.data.tripId,
    pickupStopId: result.data.pickupStopId,
  })

  revalidatePath('/missed-bus')

  if (recommendationResult.error) {
    return {
      success: false,
      message: 'Your missed-bus request was saved, but approved alternatives could not be generated yet. Please refresh the page.',
    }
  }

  return { success: true, message: 'Missed-bus request submitted. Approved alternatives are ready to review.' }
}

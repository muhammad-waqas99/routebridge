'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requestBooking, requestDirectBooking } from '@/lib/supabase/bookings'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { uuidShape } from '@/lib/validation/uuid'

const bookingRequestSchema = z.object({
  recommendationId: uuidShape,
  pickupStopId: z.union([uuidShape, z.literal('')]),
})

const directBookingSchema = z.object({
  routeId: uuidShape,
  tripId: uuidShape,
  pickupStopId: uuidShape,
})

export type BookingActionState = {
  success: boolean
  message: string
}

export async function createBookingRequest(
  _previousState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  await requireRole(['student'])

  const parsed = bookingRequestSchema.safeParse({
    recommendationId: formData.get('recommendationId'),
    pickupStopId: formData.get('pickupStopId') ?? '',
  })

  if (!parsed.success) {
    const recommendationId = uuidShape.safeParse(formData.get('recommendationId'))
    if (!recommendationId.success) {
      return { success: false, message: 'This transport option is no longer valid. Refresh the page and try again.' }
    }

    return { success: false, message: 'Select a pickup stop before requesting this seat.' }
  }

  const supabase = await createClient()
  const { result, error } = await requestBooking(supabase, {
    recommendationId: parsed.data.recommendationId,
    pickupStopId: parsed.data.pickupStopId || null,
  })

  if (error || !result) {
    return {
      success: false,
      message: 'The booking request could not be created. Please try again.',
    }
  }

  revalidatePath('/missed-bus')
  revalidatePath('/bookings')
  revalidatePath('/dashboard')
  revalidatePath('/admin/college')
  revalidatePath('/admin/requests')
  revalidatePath('/operator')
  revalidatePath('/notifications')
  revalidatePath('/parent')

  if (result.result_type === 'approval') {
    return { success: true, message: 'Emergency transport request sent for college admin approval.' }
  }

  if (result.booking_status === 'waitlisted') {
    return { success: true, message: 'No seats are currently available. You have been added to the waitlist.' }
  }

  return {
    success: true,
    message: `Seat request created${result.booking_code ? ` (${result.booking_code})` : ''}. Awaiting approval.`,
  }
}

export async function createDirectBookingRequest(
  _previousState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  await requireRole(['student'])

  const parsed = directBookingSchema.safeParse({
    routeId: formData.get('routeId'),
    tripId: formData.get('tripId'),
    pickupStopId: formData.get('pickupStopId'),
  })

  if (!parsed.success) {
    return { success: false, message: 'Select an active trip and pickup stop before submitting.' }
  }

  const supabase = await createClient()
  const { result, error } = await requestDirectBooking(supabase, {
    tripId: parsed.data.tripId,
    pickupStopId: parsed.data.pickupStopId,
  })

  if (error || !result) {
    const safeMessages = new Set([
      'Only verified students can request transport',
      'The selected trip is not active',
      'This route is outside your verified college scope',
      'Select a pickup stop from this route',
      'You already have an active booking request for this trip',
    ])
    const rawMessage = error?.message ?? ''
    return {
      success: false,
      message: safeMessages.has(rawMessage)
        ? rawMessage
        : 'The seat request could not be created. Please try again.',
    }
  }

  revalidatePath('/routes')
  revalidatePath(`/routes/${parsed.data.routeId}`)
  revalidatePath('/bookings')
  revalidatePath('/dashboard')
  revalidatePath('/admin/college')
  revalidatePath('/admin/requests')
  revalidatePath('/operator')
  revalidatePath('/driver')
  revalidatePath('/notifications')
  revalidatePath('/parent')

  if (result.booking_status === 'waitlisted') {
    return { success: true, message: `All seats are currently reserved. You have been added to the waitlist${result.booking_code ? ` (${result.booking_code})` : ''}.` }
  }

  return {
    success: true,
    message: `Seat reservation requested${result.booking_code ? ` (${result.booking_code})` : ''}. Track approval status in My bookings.`,
  }
}

'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requestBooking } from '@/lib/supabase/bookings'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { uuidShape } from '@/lib/validation/uuid'

const bookingRequestSchema = z.object({
  recommendationId: uuidShape,
  pickupStopId: z.union([uuidShape, z.literal('')]),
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

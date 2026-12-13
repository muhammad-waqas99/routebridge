'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { cancelBooking, reviewBookingRequest } from '@/lib/supabase/bookings'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { uuidShape } from '@/lib/validation/uuid'

const reviewSchema = z.object({
  bookingId: uuidShape,
  decision: z.enum(['approved', 'rejected']),
  rejectionReason: z.string().trim().max(500),
})

const bookingIdSchema = uuidShape

export type BookingReviewActionState = {
  success: boolean
  message: string
}

export async function reviewBookingRequestAction(
  _previousState: BookingReviewActionState,
  formData: FormData,
): Promise<BookingReviewActionState> {
  await requireRole(['college_admin', 'operator'])

  const parsed = reviewSchema.safeParse({
    bookingId: formData.get('bookingId'),
    decision: formData.get('decision'),
    rejectionReason: formData.get('rejectionReason') ?? '',
  })

  if (!parsed.success) {
    return { success: false, message: 'Enter a valid booking decision.' }
  }

  if (parsed.data.decision === 'rejected' && !parsed.data.rejectionReason) {
    return { success: false, message: 'A rejection reason is required.' }
  }

  const supabase = await createClient()
  const { result, error } = await reviewBookingRequest(supabase, {
    bookingId: parsed.data.bookingId,
    decision: parsed.data.decision,
    rejectionReason: parsed.data.rejectionReason || null,
  })

  if (error || !result) {
    return { success: false, message: 'The booking review could not be completed.' }
  }

  revalidatePath('/admin/college')
  revalidatePath('/admin/requests')
  revalidatePath('/operator')
  revalidatePath('/driver')
  revalidatePath('/driver/manifest')
  revalidatePath('/bookings')
  revalidatePath('/dashboard')
  revalidatePath('/parent')
  revalidatePath('/notifications')
  revalidatePath('/missed-bus')

  if (result.booking_status === 'waitlisted') {
    return { success: true, message: 'The request remains waitlisted because no seat is available.' }
  }

  return {
    success: true,
    message: parsed.data.decision === 'approved' ? 'Booking approved and seat reserved.' : 'Booking rejected.',
  }
}

export async function cancelStudentBooking(
  _previousState: BookingReviewActionState,
  formData: FormData,
): Promise<BookingReviewActionState> {
  await requireRole(['student'])

  const parsed = bookingIdSchema.safeParse(formData.get('bookingId'))
  if (!parsed.success) {
    return { success: false, message: 'The booking could not be identified.' }
  }

  const supabase = await createClient()
  const { error } = await cancelBooking(supabase, parsed.data)

  if (error) {
    return { success: false, message: 'This booking cannot be cancelled now.' }
  }

  revalidatePath('/bookings')
  revalidatePath('/routes')
  revalidatePath('/missed-bus')
  revalidatePath('/dashboard')
  revalidatePath('/admin/college')
  revalidatePath('/admin/requests')
  revalidatePath('/operator')
  revalidatePath('/driver/manifest')
  revalidatePath('/parent')
  revalidatePath('/notifications')
  return { success: true, message: 'Booking cancelled. Any reserved seat is available again.' }
}

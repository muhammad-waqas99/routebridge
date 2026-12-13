'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { runDriverAction } from '@/lib/supabase/bookings'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { uuidShape } from '@/lib/validation/uuid'

const driverActionSchema = z.object({
  action: z.enum(['start', 'complete', 'boarded', 'completed', 'no_show']),
  tripId: uuidShape.optional(),
  bookingId: uuidShape.optional(),
})

export type DriverActionState = {
  success: boolean
  message: string
}

export async function performDriverAction(
  _previousState: DriverActionState,
  formData: FormData,
): Promise<DriverActionState> {
  await requireRole(['driver'])

  const parsed = driverActionSchema.safeParse({
    action: formData.get('action'),
    tripId: formData.get('tripId') || undefined,
    bookingId: formData.get('bookingId') || undefined,
  })

  if (!parsed.success) {
    return { success: false, message: 'The driver action could not be understood.' }
  }

  const { action, tripId, bookingId } = parsed.data
  const isTripAction = action === 'start' || action === 'complete'

  if ((isTripAction && !tripId) || (!isTripAction && !bookingId)) {
    return { success: false, message: 'The selected trip or passenger is missing.' }
  }

  const supabase = await createClient()
  const result = isTripAction
    ? await runDriverAction(supabase, { action, tripId: tripId as string })
    : await runDriverAction(supabase, { action, bookingId: bookingId as string })

  if (result.error) {
    return { success: false, message: 'The driver action could not be completed.' }
  }

  revalidatePath('/driver')
  revalidatePath('/driver/active')
  revalidatePath('/driver/manifest')
  revalidatePath('/bookings')
  revalidatePath('/dashboard')
  revalidatePath('/parent')
  revalidatePath('/notifications')
  revalidatePath('/missed-bus')

  const messages: Record<typeof action, string> = {
    start: 'Trip started. Boarding is now active.',
    complete: 'Trip completed.',
    boarded: 'Passenger marked as boarded.',
    completed: 'Passenger marked as dropped off.',
    no_show: 'Passenger marked as no-show.',
  }

  return { success: true, message: messages[action] }
}

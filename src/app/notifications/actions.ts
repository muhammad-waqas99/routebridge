'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireRole, userRoles } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { uuidShape } from '@/lib/validation/uuid'

const selection = z.object({
  ids: z.array(uuidShape).min(1).max(50),
  read: z.boolean(),
})

export async function updateReadStatus(ids: string[], read: boolean) {
  const { profile } = await requireRole(userRoles)
  const parsed = selection.safeParse({ ids, read })
  if (!parsed.success) return 'Select a valid notification.'
  const supabase = await createClient()
  const requested = [...new Set(parsed.data.ids)]
  const failure = read
    ? 'Could not mark the notification as read. Try again.'
    : 'Could not mark the notification as unread. Try again.'
  const { data, error } = await supabase
    .from('notifications')
    .select('id, read_at')
    .eq('recipient_user_id', profile.id)
    .in('id', requested)
  if (error || !data || data.length !== requested.length) return failure
  const changes = data.filter((row) => Boolean(row.read_at) !== read).map((row) => row.id)
  if (changes.length) {
    const { error: saveError } = await supabase
      .from('notifications')
      .update({ read_at: read ? new Date().toISOString() : null })
      .eq('recipient_user_id', profile.id)
      .in('id', changes)
    if (saveError) return failure
  }
  revalidatePath('/notifications')
  if (profile.role === 'super_admin') revalidatePath('/admin/system')
  if (profile.role === 'college_admin') revalidatePath('/admin/college')
  if (profile.role === 'operator') revalidatePath('/operator')
  if (profile.role === 'partner_admin') revalidatePath('/admin/partner')
  if (profile.role === 'public_transport_admin') revalidatePath('/admin/public-transport')
  return null
}

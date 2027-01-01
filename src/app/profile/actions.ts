'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'

const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(100).regex(/\p{L}/u),
  phone: z.string().trim().max(30).refine((value) => {
    if (!value) return true
    const digits = value.replace(/\D/g, '')
    return /^\+?[\d ()-]+$/.test(value) && digits.length >= 7 && digits.length <= 15
  }),
})

export async function saveContact(form: FormData) {
  const { profile } = await requireRole(['student'])
  const result = contactSchema.safeParse({
    fullName: form.get('fullName'),
    phone: form.get('phone'),
  })
  if (!result.success) {
    return result.error.issues[0].path[0] === 'fullName'
      ? { field: 'fullName', error: 'Enter a name with at least one letter and 2 to 100 characters.' }
      : { field: 'phone', error: 'Use 7 to 15 digits, or leave the phone number blank.' }
  }

  const { fullName, phone } = result.data
  const supabase = await createClient()
  const failure = { field: '', error: 'Could not save your details. Please try again.' }
  const { error } = await supabase.from('users')
    .update({ full_name: fullName, phone: phone || null })
    .eq('id', profile.id)
    .eq('role', 'student')
    .eq('is_active', true)
  if (error) return failure

  const { data } = await supabase.from('users').select('full_name, phone').eq('id', profile.id).single()
  if (data?.full_name !== fullName || data.phone !== (phone || null)) return failure

  revalidatePath('/profile')
  revalidatePath('/dashboard')
  return null
}
